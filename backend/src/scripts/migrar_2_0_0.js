/**
 * Migración 1.0.0.0 → 2.0.0.0 (modelo comercial B2C + B2B).
 *
 *   npm run db:migrar                 aplica la migración
 *   npm run db:migrar -- --verificar  solo informa qué falta, sin cambiar nada
 *
 * ¿Cuándo usarla? En una base que YA existe (producción). En una base nueva no hace falta:
 * schema.sql ya trae el estado final.
 *
 * Qué hace (todo con ALTER/CREATE aditivos; no borra ni reescribe datos):
 *   1. Crea la tabla `compania`.
 *   2. Agrega `sede.compania_id` y vincula cada sede existente a una compañía NUEVA propia
 *      (tipo EMPRESARIAL, plan INSTITUCIONAL, 1 cuenta, mismo nombre de la sede). No se agrupan sedes
 *      por su cuenta: unirlas daría a un gerente visibilidad sobre ellas. El SUPERVISOR las reagrupa
 *      después desde «Compañías». Ningún plan INSTITUCIONAL limita instructores ni cursos, así que
 *      las cuentas actuales siguen operando igual.
 *   3. Agrega `usuario.compania_id` y la columna generada `gerente_compania_id` (un gerente por compañía)
 *      y reemplaza la restricción `chk_usuario_sede` para admitir el rol 4 (GERENTE).
 *   4. Inserta el rol GERENTE (id 4) en el catálogo `rol`.
 *   5. Crea la tabla `contacto_solicitud`.
 *
 * Es idempotente: se puede ejecutar varias veces. HAGA UN RESPALDO ANTES (ver DOKPLOY.md).
 * Conexión: las mismas variables DB_* del backend (el usuario necesita permiso ALTER/CREATE).
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'mayzer_db';
const SOLO_VERIFICAR = process.argv.includes('--verificar');

async function conectar() {
  return mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: DB_NAME,
    charset: 'utf8mb4',
  });
}

const existeTabla = async (c, t) => (await c.query(
  'SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?', [DB_NAME, t]))[0].length > 0;
const existeColumna = async (c, t, col) => (await c.query(
  'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?', [DB_NAME, t, col]))[0].length > 0;
const existeRestriccion = async (c, t, n) => (await c.query(
  'SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?', [DB_NAME, t, n]))[0].length > 0;
const existeIndice = async (c, t, n) => (await c.query(
  'SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?', [DB_NAME, t, n]))[0].length > 0;

const SQL_COMPANIA = `
CREATE TABLE compania (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre              VARCHAR(150) NOT NULL,
  tipo                ENUM('PROFESIONAL','EMPRESARIAL') NOT NULL DEFAULT 'EMPRESARIAL',
  plan                ENUM('PROFESIONAL','INSTITUCIONAL','EMPRESARIAL','EMPRESARIAL_PLUS','CORPORATIVO') NOT NULL DEFAULT 'INSTITUCIONAL',
  cuentas_contratadas SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Cuentas institucionales (sedes) que el plan permite vincular',
  activo              BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_compania_tipo_plan CHECK (
    (tipo = 'PROFESIONAL' AND plan = 'PROFESIONAL' AND cuentas_contratadas = 1)
    OR (tipo = 'EMPRESARIAL' AND plan <> 'PROFESIONAL' AND cuentas_contratadas >= 1)),
  INDEX idx_compania_nombre (nombre),
  INDEX idx_compania_tipo_activo (tipo, activo)
) ENGINE=InnoDB COMMENT='Clientes de MAYZER (B2C profesional o B2B empresarial); agrupa cuentas institucionales (sedes)'`;

const SQL_CONTACTO = `
CREATE TABLE contacto_solicitud (
  id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo                  ENUM('COMERCIAL','SOPORTE') NOT NULL,
  nombre                VARCHAR(150)    NOT NULL,
  organizacion          VARCHAR(150)    NULL COMMENT 'Empresa o institución (comercial)',
  email                 VARBINARY(512)  NOT NULL COMMENT 'Cifrado',
  telefono              VARBINARY(512)  NULL     COMMENT 'Cifrado',
  tipo_cliente          ENUM('PROFESIONAL','EMPRESARIAL') NOT NULL,
  cuentas_requeridas    SMALLINT UNSIGNED NULL COMMENT 'Solo comercial',
  categoria             VARCHAR(60)     NOT NULL COMMENT 'Motivo de contacto (comercial) o categoría del problema (soporte)',
  mensaje               TEXT            NOT NULL,
  informacion_adicional TEXT            NULL COMMENT 'Solo soporte: datos para identificar el incidente',
  estado                ENUM('NUEVA','EN_GESTION','CERRADA') NOT NULL DEFAULT 'NUEVA',
  atendido_por          BIGINT UNSIGNED NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (atendido_por) REFERENCES usuario(id) ON DELETE SET NULL,
  INDEX idx_contacto_tipo_estado (tipo, estado, created_at)
) ENGINE=InnoDB COMMENT='Solicitudes de contacto comercial y de soporte enviadas desde la web pública'`;

async function main() {
  const c = await conectar();
  const log = (m) => console.log(`[migrar 2.0.0] ${m}`);
  const pasos = [];   // { titulo, pendiente, aplicar }

  // ── 1. compañía ────────────────────────────────────────────────────────────
  pasos.push({
    titulo: 'tabla compania',
    pendiente: async () => !(await existeTabla(c, 'compania')),
    aplicar: async () => { await c.query(SQL_COMPANIA); },
  });

  // ── 2. sede.compania_id (con relleno) ──────────────────────────────────────
  pasos.push({
    titulo: 'columna sede.compania_id',
    pendiente: async () => !(await existeColumna(c, 'sede', 'compania_id')),
    aplicar: async () => { await c.query('ALTER TABLE sede ADD COLUMN compania_id INT UNSIGNED NULL AFTER id'); },
  });
  pasos.push({
    titulo: 'relleno: una compañía por cada sede sin compañía',
    pendiente: async () => !(await existeColumna(c, 'sede', 'compania_id'))
      || (await c.query('SELECT 1 FROM sede WHERE compania_id IS NULL LIMIT 1'))[0].length > 0,
    aplicar: async () => {
      await c.beginTransaction();
      try {
        const [sedes] = await c.query('SELECT id, nombre FROM sede WHERE compania_id IS NULL ORDER BY id FOR UPDATE');
        for (const s of sedes) {
          const [r] = await c.execute(
            "INSERT INTO compania (nombre, tipo, plan, cuentas_contratadas) VALUES (?, 'EMPRESARIAL', 'INSTITUCIONAL', 1)", [s.nombre]);
          await c.execute('UPDATE sede SET compania_id = ? WHERE id = ?', [r.insertId, s.id]);
        }
        await c.commit();
        log(`   ${sedes.length} sede(s) vinculada(s) a una compañía nueva`);
      } catch (e) { await c.rollback(); throw e; }
    },
  });
  pasos.push({
    titulo: 'sede.compania_id NOT NULL + clave foránea',
    pendiente: async () => !(await existeColumna(c, 'sede', 'compania_id'))
      || ((await c.query("SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME='sede' AND COLUMN_NAME='compania_id'", [DB_NAME]))[0][0]?.IS_NULLABLE === 'YES'
          || !(await existeRestriccion(c, 'sede', 'fk_sede_compania'))),
    aplicar: async () => {
      const [[nulos]] = await c.query('SELECT COUNT(*) AS n FROM sede WHERE compania_id IS NULL');
      if (nulos.n) throw new Error('Hay sedes sin compañía; no se puede exigir NOT NULL');
      await c.query('ALTER TABLE sede MODIFY compania_id INT UNSIGNED NOT NULL COMMENT \'Compañía contratante; la sede es una de sus cuentas institucionales\'');
      if (!(await existeRestriccion(c, 'sede', 'fk_sede_compania'))) {
        await c.query('ALTER TABLE sede ADD CONSTRAINT fk_sede_compania FOREIGN KEY (compania_id) REFERENCES compania(id)');
      }
      if (!(await existeIndice(c, 'sede', 'idx_sede_compania'))) {
        await c.query('ALTER TABLE sede ADD INDEX idx_sede_compania (compania_id)');
      }
    },
  });

  // ── 3. usuario: compania_id, gerente único, CHECK ──────────────────────────
  pasos.push({
    titulo: 'columna usuario.compania_id',
    pendiente: async () => !(await existeColumna(c, 'usuario', 'compania_id')),
    aplicar: async () => {
      await c.query("ALTER TABLE usuario ADD COLUMN compania_id INT UNSIGNED NULL COMMENT 'Solo para GERENTE (rol 4): compañía que supervisa. NULL en los demás roles' AFTER sede_id");
      await c.query('ALTER TABLE usuario ADD CONSTRAINT fk_usuario_compania FOREIGN KEY (compania_id) REFERENCES compania(id)');
    },
  });
  pasos.push({
    titulo: 'columna generada usuario.gerente_compania_id (único)',
    pendiente: async () => !(await existeColumna(c, 'usuario', 'gerente_compania_id')),
    aplicar: async () => {
      await c.query('ALTER TABLE usuario ADD COLUMN gerente_compania_id INT UNSIGNED GENERATED ALWAYS AS (CASE WHEN rol_id = 4 THEN compania_id END) STORED');
      await c.query('ALTER TABLE usuario ADD UNIQUE KEY uq_usuario_gerente_compania (gerente_compania_id)');
    },
  });
  pasos.push({
    titulo: 'restricciones chk_usuario_sede / chk_usuario_gerente',
    pendiente: async () => !(await existeRestriccion(c, 'usuario', 'chk_usuario_gerente')),
    aplicar: async () => {
      if (await existeRestriccion(c, 'usuario', 'chk_usuario_sede')) {
        await c.query('ALTER TABLE usuario DROP CONSTRAINT chk_usuario_sede');
      }
      await c.query('ALTER TABLE usuario ADD CONSTRAINT chk_usuario_sede CHECK (sede_id IS NOT NULL OR rol_id IN (3, 4))');
      await c.query('ALTER TABLE usuario ADD CONSTRAINT chk_usuario_gerente CHECK ((rol_id = 4 AND compania_id IS NOT NULL AND sede_id IS NULL) OR (rol_id <> 4 AND compania_id IS NULL))');
    },
  });

  // ── 4. rol GERENTE ─────────────────────────────────────────────────────────
  pasos.push({
    titulo: 'rol GERENTE (id 4)',
    pendiente: async () => (await c.query("SELECT 1 FROM rol WHERE id = 4 AND nombre = 'GERENTE'"))[0].length === 0,
    aplicar: async () => { await c.query("INSERT INTO rol (id, nombre) VALUES (4, 'GERENTE') ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)"); },
  });

  // ── 5. contacto ────────────────────────────────────────────────────────────
  pasos.push({
    titulo: 'tabla contacto_solicitud',
    pendiente: async () => !(await existeTabla(c, 'contacto_solicitud')),
    aplicar: async () => { await c.query(SQL_CONTACTO); },
  });

  let aplicados = 0;
  for (const p of pasos) {
    const falta = await p.pendiente();
    if (!falta) { log(`✔ ya aplicado: ${p.titulo}`); continue; }
    if (SOLO_VERIFICAR) { log(`✘ PENDIENTE: ${p.titulo}`); aplicados++; continue; }
    log(`→ aplicando: ${p.titulo}`);
    await p.aplicar();
    aplicados++;
  }
  await c.end();
  log(SOLO_VERIFICAR
    ? (aplicados ? `Faltan ${aplicados} paso(s).` : 'La base ya está en 2.0.0.')
    : (aplicados ? `Migración completada (${aplicados} paso(s)).` : 'Nada que migrar: la base ya está en 2.0.0.'));
  return aplicados;
}

module.exports = { main };

// Ejecución directa: `node src/scripts/migrar_2_0_0.js [--verificar]`. Normalmente se usa `npm run db:migrar` (migrar.js).
if (require.main === module) {
  main().then((n) => { process.exitCode = SOLO_VERIFICAR && n ? 1 : 0; })
    .catch((e) => { console.error('[migrar 2.0.0] ERROR:', e.message); process.exit(1); });
}
