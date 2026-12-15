/**
 * Inicializa la base de datos de MAYZER con EXACTAMENTE dos archivos:
 *     database/schema.sql  →  database/seed.sql
 * No existen migraciones.
 *
 *   npm run db:init                      schema + seed completo (catálogos + demostración)
 *   npm run db:init -- --sin-demo        schema + solo catálogos (recomendado en producción)
 *   npm run db:schema                    solo schema.sql
 *   npm run db:seed                      solo seed.sql
 *   npm run db:init -- --archivos-demo   además crea los PDF ficticios de los aspirantes de demostración
 *   npm run db:init -- --recrear --confirmar=<DB_NAME>
 *                                        BORRA y recrea la base (solo desarrollo/pruebas; se niega en producción)
 *
 * Conexión por variables de entorno del backend: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
 * (y DB_SOCKET opcional). El usuario necesita permiso para CREATE (tablas, triggers) y, si la
 * base no existe, para crear la base de datos.
 *
 * schema.sql no es destructivo; seed.sql se puede ejecutar varias veces sin duplicar datos.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const DIR_DB = path.join(__dirname, '../../../database');
const MARCADOR_DEMO = '-- @@DEMO_INICIO@@';
const DB_NAME = process.env.DB_NAME || 'mayzer_db';

/** Divide un script SQL en sentencias. Respeta cadenas, comentarios y la directiva DELIMITER. */
function dividirSentencias(sql) {
  const sentencias = [];
  let delim = ';';
  let actual = '';
  let i = 0;
  const n = sql.length;
  const alInicioDeLinea = () => i === 0 || sql[i - 1] === '\n';
  const cierra = () => { const t = actual.trim(); if (t) sentencias.push(t); actual = ''; };

  while (i < n) {
    const c = sql[i];
    if (alInicioDeLinea() && actual.trim() === '' && /^DELIMITER[ \t]/i.test(sql.slice(i, i + 11))) {
      const fin = sql.indexOf('\n', i);
      const linea = sql.slice(i, fin === -1 ? n : fin);
      delim = linea.replace(/^DELIMITER[ \t]+/i, '').trim();
      i = fin === -1 ? n : fin + 1;
      continue;
    }
    if (c === '-' && sql[i + 1] === '-' && (i + 2 >= n || /\s/.test(sql[i + 2]))) {       // comentario de línea
      const fin = sql.indexOf('\n', i);
      i = fin === -1 ? n : fin;
      continue;
    }
    if (c === '#') { const fin = sql.indexOf('\n', i); i = fin === -1 ? n : fin; continue; }
    if (c === '/' && sql[i + 1] === '*') {                                                    // comentario de bloque
      const fin = sql.indexOf('*/', i + 2);
      i = fin === -1 ? n : fin + 2;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {                                                // cadena o identificador
      let j = i + 1;
      while (j < n) {
        if (sql[j] === '\\' && c !== '`') { j += 2; continue; }
        if (sql[j] === c) { if (sql[j + 1] === c) { j += 2; continue; } break; }
        j++;
      }
      actual += sql.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (sql.startsWith(delim, i)) { cierra(); i += delim.length; continue; }
    actual += c;
    i++;
  }
  cierra();
  return sentencias;
}

function aplicarNombreBd(sentencia) {
  if (DB_NAME === 'mayzer_db') return sentencia;
  return sentencia.replace(/^(CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS\s+|USE\s+)mayzer_db\b/i, `$1\`${DB_NAME}\``);
}

async function ejecutarArchivo(conn, archivo, { sinDemo = false } = {}) {
  let sql = fs.readFileSync(path.join(DIR_DB, archivo), 'utf8');
  if (sinDemo && sql.includes(MARCADOR_DEMO)) sql = sql.slice(0, sql.indexOf(MARCADOR_DEMO));
  const sentencias = dividirSentencias(sql);
  for (const [k, s] of sentencias.entries()) {
    try {
      await conn.query(aplicarNombreBd(s));
    } catch (e) {
      throw new Error(`${archivo}, sentencia ${k + 1}: ${e.message}\n   ${s.slice(0, 160).replace(/\s+/g, ' ')}…`);
    }
  }
  console.info(`[db] ${archivo}: ${sentencias.length} sentencias ejecutadas${sinDemo ? ' (sin bloque de demostración)' : ''}`);
}

const PDF_MINIMO = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

async function crearArchivosDemo(conn) {
  const destino = path.join(__dirname, '../../uploads/documentos');
  fs.mkdirSync(destino, { recursive: true });
  const [filas] = await conn.query("SELECT DISTINCT documento_pdf FROM aspirante WHERE documento_pdf LIKE 'doc\\_0\\_demo%'");
  for (const { documento_pdf } of filas) fs.writeFileSync(path.join(destino, documento_pdf), PDF_MINIMO);
  console.info(`[db] ${filas.length} PDF ficticios de demostración creados en uploads/documentos`);
}

async function main() {
  const args = process.argv.slice(2);
  const tiene = (f) => args.includes(f);
  const valor = (f) => (args.find(a => a.startsWith(f + '=')) || '').split('=')[1];
  const soloEsquema = tiene('--solo-esquema');
  const soloSeed = tiene('--solo-seed');

  if (!/^[A-Za-z0-9_]+$/.test(DB_NAME)) throw new Error('DB_NAME inválido');
  if (tiene('--recrear')) {
    if (process.env.NODE_ENV === 'production') throw new Error('--recrear está prohibido con NODE_ENV=production.');
    if (valor('--confirmar') !== DB_NAME) throw new Error(`--recrear borra la base "${DB_NAME}". Repite el comando con --confirmar=${DB_NAME}`);
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    charset: 'utf8mb4',
  });
  try {
    await conn.query("SET NAMES utf8mb4");
    if (tiene('--recrear')) {
      await conn.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
      console.info(`[db] Base "${DB_NAME}" eliminada (--recrear)`);
    }
    if (!soloSeed)   await ejecutarArchivo(conn, 'schema.sql');
    if (!soloEsquema) {
      await conn.query(`USE \`${DB_NAME}\``);
      await ejecutarArchivo(conn, 'seed.sql', { sinDemo: tiene('--sin-demo') });
    }
    if (tiene('--archivos-demo') && !tiene('--sin-demo')) { await conn.query(`USE \`${DB_NAME}\``); await crearArchivosDemo(conn); }
    console.info('[db] Inicialización completada.');
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  main().catch((e) => { console.error('[db] ERROR:', e.message); process.exit(1); });
}

module.exports = { dividirSentencias, ejecutarArchivo };
