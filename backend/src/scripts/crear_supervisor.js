/**
 * Crea (una sola vez) la cuenta SUPERVISOR inicial de una instalación de producción.
 * El SUPERVISOR tiene alcance global (sede_id NULL) y desde la aplicación crea a los administradores de cada sede.
 *
 * Uso (dentro del contenedor «backend», p. ej. en la pestaña Terminal de Dokploy):
 *   SUP_USUARIO=supervisor SUP_EMAIL=correo@tudominio.com SUP_NOMBRE="Nombre Apellido" \
 *   SUP_PASSWORD='UnaClave-Fuerte-2026' node src/scripts/crear_supervisor.js
 *
 * - Usa DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME del entorno del backend.
 * - Aplica la misma política que la aplicación: 8–72 caracteres con al menos una letra y un número.
 * - Rechaza correos @mayzer.test (cuentas de demostración, bloqueadas en producción).
 * - No sobrescribe nada: si el usuario o el correo ya existen, termina con error.
 */
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { errorPasswordNueva, RE_USUARIO_CUENTA, RE_EMAIL_CUENTA } = require('../utils/validacion.reglas');

async function main() {
  const usuario = (process.env.SUP_USUARIO || '').trim();
  const email = (process.env.SUP_EMAIL || '').trim().toLowerCase();
  const nombre = (process.env.SUP_NOMBRE || '').trim();
  const password = process.env.SUP_PASSWORD || '';

  if (!usuario || !email || !nombre || !password) {
    throw new Error('Define SUP_USUARIO, SUP_EMAIL, SUP_NOMBRE y SUP_PASSWORD.');
  }
  if (!RE_USUARIO_CUENTA.test(usuario)) throw new Error('SUP_USUARIO: 3–50 caracteres (letras, números, . _ -).');
  if (!RE_EMAIL_CUENTA.test(email)) throw new Error('SUP_EMAIL no es un correo válido.');
  if (email.endsWith('@mayzer.test')) throw new Error('SUP_EMAIL: los correos @mayzer.test son de demostración y se bloquean en producción.');
  if (nombre.length > 150) throw new Error('SUP_NOMBRE: máximo 150 caracteres.');
  const errPass = errorPasswordNueva(password);
  if (errPass) throw new Error(`SUP_PASSWORD: ${errPass}`);

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'mayzer_db',
    charset: 'utf8mb4',
  });
  try {
    const [[rol]] = await conn.query("SELECT id FROM rol WHERE id = 3 AND nombre = 'SUPERVISOR'");
    if (!rol) throw new Error('No existe el rol SUPERVISOR: carga antes los catálogos (db_init.js --solo-seed --sin-demo).');

    const [dup] = await conn.query('SELECT id FROM usuario WHERE nombre_usuario = ? OR email = ?', [usuario, email]);
    if (dup.length) throw new Error('Ya existe un usuario con ese nombre de usuario o correo. No se modificó nada.');

    const hash = await bcrypt.hash(password, 12);
    const [r] = await conn.query(
      'INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id, activo) VALUES (?, ?, ?, ?, 3, NULL, TRUE)',
      [nombre, usuario, email, hash],
    );
    console.info(`[supervisor] Cuenta creada (id ${r.insertId}). Inicia sesión como «${usuario}» y cambia la contraseña desde tu perfil si la compartiste.`);
  } finally {
    await conn.end();
  }
}

main().catch((e) => { console.error('[supervisor] ERROR:', e.message); process.exit(1); });
