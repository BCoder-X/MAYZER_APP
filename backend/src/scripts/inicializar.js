/**
 * Inicialización SEGURA E IDEMPOTENTE de una instalación (se ejecuta sola en cada arranque del contenedor
 * «backend», vía arranque.js, y también se puede lanzar a mano: `npm run db:inicializar`).
 *
 * NUNCA borra ni sobrescribe datos. En cada arranque, y solo si hace falta:
 *   1. Espera a que MySQL responda y toma un cerrojo (GET_LOCK) para que dos instancias no choquen.
 *   2. Comprueba que el esquema exista (lo crea MySQL la primera vez con schema.sql) y avisa si hay migraciones
 *      pendientes; las aplica solo si MAYZER_AUTOMIGRAR=true (aditivas e idempotentes; haz respaldo antes).
 *   3. Carga los catálogos (roles, estados, planes, ciudades) SOLO si faltan los roles, es decir, en una base
 *      nueva; en una base con información no se vuelve a sembrar nada (no resucita datos eliminados).
 *   4. Crea la cuenta inicial de SUPERADMINISTRADOR (rol SUPERVISOR) SOLO si no existe ningún SUPERVISOR.
 *      Si ya hay uno, no se toca ni su usuario ni su contraseña, aunque cambien las variables de entorno.
 *
 * Variables del superadministrador inicial (Dokploy → Environment):
 *   SUPERADMIN_USUARIO, SUPERADMIN_EMAIL, SUPERADMIN_NOMBRE, SUPERADMIN_PASSWORD
 * Nota: el rol más alto del sistema se llama SUPERVISOR (alcance global); no existe un rol «SUPER_ADMIN» aparte.
 * Después del primer arranque puedes borrar SUPERADMIN_PASSWORD del entorno: ya no se usa.
 *
 * Otras variables: MAYZER_AUTOMIGRAR (true/false, por defecto false), MAYZER_SALTAR_INIT=true (omite todo esto).
 * La conexión usa DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME del backend.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { errorPasswordNueva, RE_USUARIO_CUENTA, RE_EMAIL_CUENTA } = require('../utils/validacion.reglas');

const ROL_SUPERVISOR = 3;
const NOMBRES_ROL = ['ADMIN', 'INSTRUCTOR', 'SUPERVISOR', 'GERENTE'];   // ids 1..4
const CERROJO = 'mayzer_inicializacion';

/**
 * Valida las variables SUPERADMIN_* (función pura, sin acceso a la BD).
 * estado: 'omitido' (ninguna definida) | 'incompleto' | 'invalido' | 'ok'
 */
function leerSuperAdmin(env = process.env) {
  const usuario = (env.SUPERADMIN_USUARIO || '').trim();
  const email = (env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const nombre = (env.SUPERADMIN_NOMBRE || '').trim();
  const password = env.SUPERADMIN_PASSWORD || '';
  const definidas = [usuario, email, nombre, password].filter(Boolean).length;
  if (definidas === 0) return { estado: 'omitido', errores: [] };
  if (definidas < 4) {
    const faltan = [['SUPERADMIN_USUARIO', usuario], ['SUPERADMIN_EMAIL', email], ['SUPERADMIN_NOMBRE', nombre], ['SUPERADMIN_PASSWORD', password]]
      .filter(([, v]) => !v).map(([k]) => k);
    return { estado: 'incompleto', errores: [`Faltan variables: ${faltan.join(', ')}`] };
  }
  const errores = [];
  if (!RE_USUARIO_CUENTA.test(usuario)) errores.push('SUPERADMIN_USUARIO: 3–50 caracteres (letras, números, . _ -).');
  if (!RE_EMAIL_CUENTA.test(email) || email.length > 150) errores.push('SUPERADMIN_EMAIL no es un correo válido.');
  else if (email.endsWith('@mayzer.test')) errores.push('SUPERADMIN_EMAIL: los correos @mayzer.test son de demostración y se bloquean en producción.');
  if (nombre.length > 150) errores.push('SUPERADMIN_NOMBRE: máximo 150 caracteres.');
  const errPass = errorPasswordNueva(password);
  if (errPass) errores.push(`SUPERADMIN_PASSWORD: ${errPass}`);
  return errores.length ? { estado: 'invalido', errores } : { estado: 'ok', errores: [], datos: { usuario, email, nombre, password } };
}

const existeTabla = async (c, t) => (await c.query('SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [t]))[0].length > 0;

/** Migraciones que faltan según el esquema real: ['2.0.0', '2.1.0']. */
async function migracionesPendientes(conn) {
  const p = [];
  if (!(await existeTabla(conn, 'compania'))) p.push('2.0.0');
  if (!(await existeTabla(conn, 'plan')) || !(await existeTabla(conn, 'reporte_problema'))) p.push('2.1.0');
  return p;
}

async function conectar(env, intentos = 30, esperaMs = 2000) {
  let ultimo;
  for (let i = 1; i <= intentos; i++) {
    try {
      return await mysql.createConnection({
        host: env.DB_HOST || 'localhost', port: Number(env.DB_PORT) || 3306, socketPath: env.DB_SOCKET || undefined,
        user: env.DB_USER || 'root', password: env.DB_PASSWORD, database: env.DB_NAME || 'mayzer_db', charset: 'utf8mb4',
      });
    } catch (e) {
      ultimo = e;
      if (i < intentos) await new Promise((r) => setTimeout(r, esperaMs));
    }
  }
  throw new Error(`No se pudo conectar a MySQL: ${ultimo?.message}`);
}

/**
 * Ejecuta la inicialización. Devuelve un resumen { esquema, pendientes, catalogos, superadmin } y NO lanza error
 * por situaciones previstas (configuración incompleta, conflictos): las informa por consola.
 */
async function inicializar({ env = process.env, intentosConexion = Number(env.MAYZER_INIT_INTENTOS) || 30 } = {}) {
  const info = (m) => console.info(`[init] ${m}`);
  const aviso = (m) => console.warn(`[init] ⚠️  ${m}`);
  const resumen = { esquema: false, pendientes: [], catalogos: 'sin cambios', superadmin: 'sin cambios' };
  const conn = await conectar(env, intentosConexion);
  let cerrojo = false;
  try {
    const [[{ ok }]] = await conn.query('SELECT GET_LOCK(?, 60) AS ok', [CERROJO]);
    cerrojo = ok === 1;
    if (!cerrojo) { aviso('Otra instancia está inicializando; se omite este arranque.'); return resumen; }

    // 1) Esquema
    if (!(await existeTabla(conn, 'usuario')) || !(await existeTabla(conn, 'rol'))) {
      aviso('La base no tiene el esquema (tablas usuario/rol). MySQL lo crea con schema.sql solo cuando el volumen está VACÍO; '
        + 'si el volumen ya tenía datos de otra base, créalo con «node src/scripts/db_init.js --solo-esquema». No se modificó nada.');
      return resumen;
    }
    resumen.esquema = true;

    // 2) Migraciones
    resumen.pendientes = await migracionesPendientes(conn);
    if (resumen.pendientes.length && env.MAYZER_AUTOMIGRAR === 'true') {
      info(`Migraciones pendientes (${resumen.pendientes.join(', ')}): MAYZER_AUTOMIGRAR=true → se aplican (aditivas e idempotentes).`);
      await require('./migrar').ejecutarTodas({ verificar: false });
      resumen.pendientes = await migracionesPendientes(conn);
    }
    if (resumen.pendientes.length) {
      aviso(`La base tiene un esquema anterior (faltan migraciones ${resumen.pendientes.join(', ')}). Haz un respaldo y ejecuta «npm run db:migrar» `
        + '(o define MAYZER_AUTOMIGRAR=true para aplicarlas al arrancar). Hasta entonces la aplicación puede fallar en pantallas nuevas.');
    }

    // 3) Catálogos: solo en una base nueva (faltan los roles). No se vuelve a sembrar una base con información.
    const [[{ n: roles }]] = await conn.query('SELECT COUNT(*) AS n FROM rol WHERE id IN (1, 2, 3, 4)');
    if (roles < NOMBRES_ROL.length) {
      if (resumen.pendientes.length) {
        aviso('Faltan roles/catálogos, pero hay migraciones pendientes: primero migra la base. No se cargó nada.');
      } else {
        const { ejecutarArchivo } = require('./db_init');
        await conn.query('SET NAMES utf8mb4');
        await ejecutarArchivo(conn, 'seed.sql', { sinDemo: true });   // catálogos + planes + ciudades, SIN datos de demostración
        resumen.catalogos = 'cargados (base nueva)';
        info('Catálogos cargados (base nueva).');
      }
    }

    // 4) Superadministrador inicial (rol SUPERVISOR): solo si no existe ninguno
    const [[sup]] = await conn.query('SELECT id FROM usuario WHERE rol_id = ? LIMIT 1', [ROL_SUPERVISOR]);
    if (sup) {
      resumen.superadmin = 'ya existe';
      info('Ya existe un SUPERVISOR: no se crea ni se modifica ninguna cuenta.');
    } else {
      const cfg = leerSuperAdmin(env);
      if (cfg.estado === 'omitido') {
        resumen.superadmin = 'pendiente (sin variables)';
        aviso('No hay ningún SUPERVISOR y no se definieron SUPERADMIN_USUARIO / _EMAIL / _NOMBRE / _PASSWORD. Defínelas y reinicia, o usa «npm run db:supervisor».');
      } else if (cfg.estado !== 'ok') {
        resumen.superadmin = `no creado (${cfg.estado})`;
        for (const e of cfg.errores) aviso(e);
      } else {
        const { usuario, email, nombre, password } = cfg.datos;
        const [[rolSup]] = await conn.query("SELECT id FROM rol WHERE id = ? AND nombre = 'SUPERVISOR'", [ROL_SUPERVISOR]);
        if (!rolSup) {
          resumen.superadmin = 'no creado (falta el rol)';
          aviso('No existe el rol SUPERVISOR en la base: no se pudo crear la cuenta inicial.');
        } else {
          const [choque] = await conn.query('SELECT id, rol_id FROM usuario WHERE nombre_usuario = ? OR email = ?', [usuario, email]);
          if (choque.length) {
            resumen.superadmin = 'no creado (conflicto)';
            aviso('Ya existe un usuario con ese nombre de usuario o correo y NO es SUPERVISOR. No se modificó nada; elige otros valores.');
          } else {
            const hash = await bcrypt.hash(password, 12);
            try {
              const [r] = await conn.query(
                'INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id, activo) VALUES (?, ?, ?, ?, ?, NULL, TRUE)',
                [nombre, usuario, email, hash, ROL_SUPERVISOR]);
              resumen.superadmin = 'creado';
              info(`Superadministrador (SUPERVISOR) «${usuario}» creado (id ${r.insertId}). Cambia la contraseña desde tu perfil y quita SUPERADMIN_PASSWORD del entorno.`);
            } catch (e) {
              if (e.code !== 'ER_DUP_ENTRY') throw e;
              resumen.superadmin = 'ya existe';   // otra instancia lo creó entre la comprobación y el INSERT
              info('La cuenta ya había sido creada: no se modifica.');
            }
          }
        }
      }
    }
    return resumen;
  } finally {
    if (cerrojo) { try { await conn.query('SELECT RELEASE_LOCK(?)', [CERROJO]); } catch { /* conexión cerrada */ } }
    await conn.end();
  }
}

module.exports = { inicializar, leerSuperAdmin, migracionesPendientes };

if (require.main === module) {
  inicializar().then((r) => { console.info('[init] Resumen:', JSON.stringify(r)); })
    .catch((e) => { console.error('[init] ERROR:', e.message); process.exit(1); });
}
