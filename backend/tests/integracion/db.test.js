/**
 * Pruebas de base de datos sobre una BD AISLADA y desechable (mayzer_test_<aleatorio>):
 * schema.sql → seed.sql, idempotencia, integridad, catálogos, cifrado de la semilla, UTF-8,
 * migración controlada de datos heredados y ausencia de referencias a migraciones.
 *   npm run test:db      (usa DB_HOST/DB_PORT/DB_USER/DB_PASSWORD o DB_SOCKET del entorno)
 * La BD de prueba se elimina al terminar. Nunca toca la base definida en DB_NAME.
 */
const BD = 'mayzer_test_' + require('crypto').randomBytes(4).toString('hex');
process.env.DB_NAME = BD;
process.env.NODE_ENV = 'test';
delete process.env.ENCRYPTION_KEY;                    // la semilla usa la clave de DEMOSTRACIÓN
require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), quiet: true });
process.env.DB_NAME = BD;
delete process.env.ENCRYPTION_KEY;

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const mysql = require('mysql2/promise');
const { descifrarDetallado, hashBusqueda, CLAVE_DEMO } = require('../../src/utils/crypto.utils');
const { CAT } = require('../../src/config/db');

const RAIZ = path.join(__dirname, '../../..');
const run = (script, ...args) => execFileSync('node', [path.join(__dirname, '../../src/scripts', script), ...args],
  { env: process.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let c;                                                // conexión a la BD de prueba
const q = async (sql, p = []) => (await c.query(sql, p))[0];
const conteos = async () => Object.fromEntries(await Promise.all(
  ['sede', 'usuario', 'aspirante', 'grupo', 'inscripcion', 'evento', 'solicitud', 'curso', 'empresa', 'correo_log', 'auditoria_log']
    .map(async (t) => [t, (await q(`SELECT COUNT(*) n FROM ${t}`))[0].n])));

test.before(async () => {
  run('db_init.js');                                  // schema.sql + seed.sql (bloque demo incluido)
  c = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306, socketPath: process.env.DB_SOCKET || undefined,
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD, database: BD, charset: 'utf8mb4',
  });
});
test.after(async () => {
  await c?.end();
  const a = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306,
    socketPath: process.env.DB_SOCKET || undefined, user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD });
  await a.query(`DROP DATABASE IF EXISTS \`${BD}\``); await a.end();
  require('../../src/config/db').pool.end();
});

test('schema.sql crea todas las tablas, triggers y la BD en utf8mb4', async () => {
  const tablas = (await q('SELECT table_name n FROM information_schema.tables WHERE table_schema = DATABASE()')).map(r => r.n);
  for (const t of ['ciudad', 'rol', 'solicitud_estado', 'aspirante_estado', 'grupo_estado', 'inscripcion_estado', 'correo_tipo', 'sede', 'usuario',
    'refresh_tokens', 'lugar', 'empresa', 'instructor', 'curso', 'solicitud', 'aspirante', 'aspirante_medico', 'aspirante_contacto_emergencia',
    'aspirante_laboral', 'grupo', 'instructor_grupo_historial', 'inscripcion', 'evento', 'correo_log', 'auditoria_log']) assert.ok(tablas.includes(t), 'falta ' + t);
  assert.equal((await q('SELECT COUNT(*) n FROM information_schema.triggers WHERE trigger_schema = DATABASE()'))[0].n, 6);
  assert.equal((await q('SELECT @@character_set_database cs'))[0].cs, 'utf8mb4');
  const noUtf8 = await q(`SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = DATABASE()
                          AND character_set_name IS NOT NULL AND character_set_name <> 'utf8mb4'`);
  assert.deepEqual(noUtf8, []);
});

test('los catálogos del seed coinciden con CAT de config/db.js (ids y nombres)', async () => {
  const esperado = {
    rol: CAT.rol, solicitud_estado: CAT.solEstado, aspirante_estado: CAT.aspEstado,
    grupo_estado: CAT.grpEstado, inscripcion_estado: CAT.insEstado, correo_tipo: CAT.correoTipo,
  };
  for (const [tabla, mapa] of Object.entries(esperado)) {
    const filas = await q(`SELECT id, nombre FROM ${tabla}`);
    assert.deepEqual(Object.fromEntries(filas.map(f => [f.nombre, f.id])), mapa, tabla);
  }
});

test('seed.sql es re-ejecutable: no duplica ni modifica datos', async () => {
  const antes = await conteos();
  assert.ok(antes.aspirante >= 20 && antes.sede === 3 && antes.grupo === 9);
  run('db_init.js', '--solo-seed');
  run('db_init.js', '--solo-esquema');                 // el esquema tampoco destruye datos
  assert.deepEqual(await conteos(), antes);
});

test('integridad referencial: sin huérfanos y las claves foráneas se hacen cumplir', async () => {
  assert.equal((await q('SELECT @@foreign_key_checks fk'))[0].fk, 1);
  await assert.rejects(q("INSERT INTO lugar (nombre, sede_id) VALUES ('x', 999999)"), /foreign key/i);
  const huerfanos = await q(`SELECT COUNT(*) n FROM aspirante a LEFT JOIN solicitud s ON s.id = a.solicitud_id WHERE s.id IS NULL`);
  assert.equal(huerfanos[0].n, 0);
});

test('multisede: un administrador por sede y triggers contra mezcla de sedes', async () => {
  await assert.rejects(q(`INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id)
                          SELECT 'Otro Admin', 'otro_admin', 'otro@x.test', 'x', 1, id FROM sede LIMIT 1`), /Duplicate/i);
  const [g] = await q(`SELECT g.id, g.sede_id FROM grupo g LIMIT 1`);
  const [ajeno] = await q(`SELECT i.id FROM instructor i JOIN usuario u ON u.id = i.usuario_id WHERE u.sede_id <> ? LIMIT 1`, [g.sede_id]);
  await assert.rejects(q('UPDATE grupo SET instructor_id = ? WHERE id = ?', [ajeno.id, g.id]), /no pertenece a la sede/);
});

test('inscripción: el trigger exige sede Y curso de la solicitud (insertar y reasignar)', async () => {
  // Aspirante sin inscripción + grupo de su MISMO curso y sede (caso válido) y de OTRO curso en la misma sede (inválido).
  const [bueno] = await q(`SELECT a.id aspirante_id, g.id grupo_id, s.sede_id, s.curso_id
                           FROM aspirante a JOIN solicitud s ON s.id = a.solicitud_id
                           JOIN grupo g ON g.curso_id = s.curso_id AND g.sede_id = s.sede_id AND g.deleted_at IS NULL
                           WHERE NOT EXISTS (SELECT 1 FROM inscripcion i WHERE i.aspirante_id = a.id) LIMIT 1`);
  assert.ok(bueno, 'la semilla debe ofrecer un aspirante libre con grupo de su curso');
  const [otroCurso] = await q('SELECT id FROM grupo WHERE sede_id = ? AND curso_id <> ? AND deleted_at IS NULL LIMIT 1', [bueno.sede_id, bueno.curso_id]);
  const [otraSede] = await q('SELECT id FROM grupo WHERE sede_id <> ? LIMIT 1', [bueno.sede_id]);
  assert.ok(otroCurso && otraSede);
  const est = CAT.insEstado.INSCRITO;

  // INSERT: grupo de otro curso → rechazado con su mensaje; otra sede → rechazado con el suyo.
  await assert.rejects(q('INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id) VALUES (?,?,?)', [bueno.aspirante_id, otroCurso.id, est]), /no corresponde al curso/);
  await assert.rejects(q('INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id) VALUES (?,?,?)', [bueno.aspirante_id, otraSede.id, est]), /sedes distintas/);
  // Control positivo: el trigger no bloquea lo válido.
  await q('INSERT INTO inscripcion (aspirante_id, grupo_id, estado_id) VALUES (?,?,?)', [bueno.aspirante_id, bueno.grupo_id, est]);
  const [{ id: insId }] = await q('SELECT id FROM inscripcion WHERE aspirante_id = ? AND grupo_id = ?', [bueno.aspirante_id, bueno.grupo_id]);

  // UPDATE: mover la inscripción a otro curso / otra sede → rechazado; cambiar solo el estado → permitido.
  await assert.rejects(q('UPDATE inscripcion SET grupo_id = ? WHERE id = ?', [otroCurso.id, insId]), /no corresponde al curso/);
  await assert.rejects(q('UPDATE inscripcion SET grupo_id = ? WHERE id = ?', [otraSede.id, insId]), /sedes distintas/);
  await q('UPDATE inscripcion SET estado_id = ? WHERE id = ?', [CAT.insEstado.RETIRADO, insId]);
  assert.equal((await q('SELECT grupo_id g FROM inscripcion WHERE id = ?', [insId]))[0].g, bueno.grupo_id);
  await q('DELETE FROM inscripcion WHERE id = ?', [insId]);                          // limpieza (tabla hija)
});

test('claves foráneas RESTRICT: no se borra de golpe lo que tiene historial', async () => {
  const [{ id: solId }] = await q('SELECT solicitud_id id FROM aspirante LIMIT 1');
  const [{ id: aspId, g: grpId }] = await q('SELECT aspirante_id id, grupo_id g FROM inscripcion LIMIT 1');
  const [{ id: instId }] = await q('SELECT instructor_id id FROM instructor_grupo_historial LIMIT 1');
  const [{ id: evGrp }] = await q('SELECT grupo_id id FROM evento LIMIT 1');
  const antes = await conteos();
  await assert.rejects(q('DELETE FROM solicitud WHERE id = ?', [solId]), /foreign key/i);            // tiene aspirantes
  await assert.rejects(q('DELETE FROM aspirante WHERE id = ?', [aspId]), /foreign key/i);            // tiene inscripción
  await assert.rejects(q('DELETE FROM grupo WHERE id = ?', [grpId]), /foreign key/i);                // inscripciones, eventos, historial
  await assert.rejects(q('DELETE FROM grupo WHERE id = ?', [evGrp]), /foreign key/i);                // eventos
  await assert.rejects(q('DELETE FROM instructor WHERE id = ?', [instId]), /foreign key/i);          // historial y grupos
  assert.deepEqual(await conteos(), antes);                                                          // nada se perdió
  // Los datos de detalle sí forman parte del aspirante (siguen en CASCADE): sin huérfanos posibles.
  const reglas = await q(`SELECT table_name t, referenced_table_name r, delete_rule d FROM information_schema.referential_constraints
                          WHERE constraint_schema = DATABASE() AND referenced_table_name IN ('aspirante','solicitud','grupo','instructor')
                          ORDER BY 1, 2`);
  const cascade = reglas.filter(x => x.d === 'CASCADE').map(x => `${x.t}→${x.r}`).sort();
  assert.deepEqual(cascade, ['aspirante_contacto_emergencia→aspirante', 'aspirante_laboral→aspirante', 'aspirante_medico→aspirante']);
});

test('sin índices redundantes: ninguno es prefijo (o copia) de otro, y las FK siguen cubiertas', async () => {
  const filas = await q(`SELECT table_name t, index_name i, MAX(non_unique) nu, GROUP_CONCAT(column_name ORDER BY seq_in_index) cols
                         FROM information_schema.statistics WHERE table_schema = DATABASE() GROUP BY table_name, index_name`);
  const redundantes = [];
  for (const a of filas) {
    if (a.i === 'PRIMARY' || !a.nu) continue;                                  // los únicos/PK sí aportan una restricción
    const cubierto = filas.find(b => b.t === a.t && b.i !== a.i && (b.cols === a.cols || b.cols.startsWith(a.cols + ',')));
    if (cubierto) redundantes.push(`${a.t}.${a.i} ⊂ ${cubierto.i}`);
  }
  assert.deepEqual(redundantes, []);
  // Toda clave foránea tiene un índice que empieza por sus columnas (si no, borrar/actualizar el padre escanea la tabla).
  const fks = await q(`SELECT table_name t, constraint_name c, GROUP_CONCAT(column_name ORDER BY ordinal_position) cols
                       FROM information_schema.key_column_usage WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL
                       GROUP BY table_name, constraint_name`);
  const sinIndice = fks.filter(f => !filas.some(i => i.t === f.t && (i.cols === f.cols || i.cols.startsWith(f.cols + ',')))).map(f => `${f.t}.${f.c}`);
  assert.deepEqual(sinIndice, []);
});

test('instructor ya no tiene la columna activo (el estado es deleted_at + usuario.activo)', async () => {
  const cols = (await q(`SELECT column_name c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'instructor'`)).map(r => r.c);
  assert.ok(!cols.includes('activo') && cols.includes('deleted_at'));
});

test('privacidad: correo_log guarda el correo enmascarado (también el de la semilla) y registro_id es UNSIGNED', async () => {
  const filas = await q('SELECT destinatario d, error_msg e FROM correo_log');
  assert.ok(filas.length >= 3);
  for (const f of filas) {
    assert.match(f.d, /^.\*\*\*@[^@\s]+$|^\(sin correo válido\)$/, 'destinatario sin enmascarar: ' + f.d);
    assert.ok(!/[^\s*@<>]{2,}@/.test(f.e || ''), 'error_msg con dirección completa');
  }
  const [{ t }] = await q(`SELECT column_type t FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'auditoria_log' AND column_name = 'registro_id'`);
  assert.match(t, /bigint.*unsigned/i);
});

test('la semilla cifra TODOS los datos sensibles en formato v2 y se descifran sin errores', async () => {
  const cols = { aspirante: ['numero_documento', 'email', 'telefono'], aspirante_medico: ['eps', 'arl', 'antecedentes', 'medicamentos'] };
  for (const [t, lista] of Object.entries(cols)) {
    for (const f of await q(`SELECT ${lista.join(',')} FROM ${t}`)) {
      for (const col of lista) { const r = descifrarDetallado(f[col], col); assert.equal(r.estado, 'ok_v2', `${t}.${col}`); assert.ok(r.valor.length > 0); }
    }
  }
  for (const f of await q('SELECT numero_documento, numero_documento_hash h FROM aspirante'))
    assert.equal(f.h, hashBusqueda(descifrarDetallado(f.numero_documento).valor));          // hash = HMAC del documento
});

test('UTF-8: acentos y eñes se conservan y no hay mojibake en ninguna columna de texto', async () => {
  assert.equal((await q("SELECT nombre_completo n FROM usuario WHERE nombre_usuario = 'admin_centro1'"))[0].n, 'Marta Lucía Ortiz');
  assert.ok((await q("SELECT 1 FROM aspirante WHERE apellido2 = 'Ñañez' LIMIT 1")).length);
  const cols = await q(`SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema = DATABASE()
                        AND data_type IN ('varchar','text','char') AND table_name NOT LIKE 'respaldo%'`);
  for (const { t, c } of cols) {
    const mal = await q(`SELECT COUNT(*) n FROM \`${t}\` WHERE \`${c}\` REGEXP 'Ã[¡-¿]|Â[ -¿]'`);
    assert.equal(mal[0].n, 0, `${t}.${c}`);
  }
});

test('contraseñas de la semilla: bcrypt válido; no hay secretos ni claves reales', async () => {
  const bcrypt = require('bcryptjs');
  const [u] = await q("SELECT contrasena_hash h FROM usuario WHERE nombre_usuario = 'superadmin'");
  assert.ok(await bcrypt.compare('Mayzer2026*', u.h));
  const sql = fs.readFileSync(path.join(RAIZ, 'database/seed.sql'), 'utf8');
  assert.ok(!/JWT_SECRET|BEGIN (RSA|PRIVATE)|api[_-]?key/i.test(sql));
});

test('--sin-demo carga solo catálogos', async () => {
  await c.query('SET FOREIGN_KEY_CHECKS=0'); await c.query('SET FOREIGN_KEY_CHECKS=1');
  const BD2 = BD + '_b'; process.env.DB_NAME = BD2;
  try {
    run('db_init.js', '--sin-demo');
    const x = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306,
      socketPath: process.env.DB_SOCKET || undefined, user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD, database: BD2 });
    const [[a]] = await x.query('SELECT COUNT(*) n FROM usuario'); const [[b]] = await x.query('SELECT COUNT(*) n FROM rol');
    const [[d]] = await x.query('SELECT COUNT(*) n FROM sede');
    assert.deepEqual([a.n, b.n, d.n], [0, 4, 0]);   // 4 roles: ADMIN, INSTRUCTOR, SUPERVISOR, GERENTE
    await x.query(`DROP DATABASE \`${BD2}\``); await x.end();
  } finally { process.env.DB_NAME = BD; }
});

test('migración controlada de datos heredados: simulación, aplicación y reversión', async () => {
  const crypto = require('crypto');
  const [{ id: solId }] = await q('SELECT id FROM solicitud LIMIT 1');
  const k = Buffer.alloc(32); Buffer.from(CLAVE_DEMO).copy(k);
  const iv = crypto.randomBytes(16); const ci = crypto.createCipheriv('aes-256-cbc', k, iv);
  const cbc = iv.toString('hex') + ':' + Buffer.concat([ci.update('cbc.heredado@mayzer.test'), ci.final()]).toString('hex');
  await q(`INSERT INTO aspirante (solicitud_id, nombre1, apellido1, nombre_completo, numero_documento, email, telefono, fecha_nacimiento, estado_id, documento_pdf)
           VALUES (?, 'Pedro', 'Plano', 'Pedro Plano', ?, ?, ?, '1990-01-01', 1, 'doc_0_demoplano.pdf')`,
    [solId, '555000111', 'santiago.rodríguez9@mayzer.test', '3107375043']);
  const [{ id: plano }] = await q("SELECT id FROM aspirante WHERE documento_pdf = 'doc_0_demoplano.pdf'");
  await q('UPDATE aspirante SET telefono = ? WHERE id = ?', [Buffer.from(cbc), plano]);   // teléfono en formato CBC heredado

  const antes = await q('SELECT numero_documento d, email e, telefono t FROM aspirante WHERE id = ?', [plano]);
  run('cifrar_legado.js');                                                         // simulación
  assert.deepEqual(await q('SELECT numero_documento d, email e, telefono t FROM aspirante WHERE id = ?', [plano]), antes);
  assert.throws(() => run('cifrar_legado.js', '--aplicar'), /confirmo-respaldo/);   // exige confirmación

  const salida = run('cifrar_legado.js', '--aplicar', '--confirmo-respaldo', '--incluir-cbc');
  const respaldo = /respaldo_cifrado_\d{14}/.exec(salida)[0];
  const [d] = await q('SELECT numero_documento d, email e, telefono t, numero_documento_hash h FROM aspirante WHERE id = ?', [plano]);
  assert.equal(descifrarDetallado(d.d).estado, 'ok_v2'); assert.equal(descifrarDetallado(d.d).valor, '555000111');
  assert.equal(descifrarDetallado(d.e).valor, 'santiago.rodríguez9@mayzer.test');
  assert.equal(descifrarDetallado(d.t).estado, 'ok_v2'); assert.equal(descifrarDetallado(d.t).valor, 'cbc.heredado@mayzer.test');
  assert.equal(d.h, hashBusqueda('555000111'));
  const [seg] = await q('SELECT COUNT(*) n FROM aspirante WHERE id <> ? AND numero_documento NOT LIKE ?', [plano, 'enc:v2:%']);
  assert.equal(seg.n, 0);                                                          // los v2 existentes no se re-cifraron

  run('cifrar_legado.js', `--revertir=${respaldo}`);
  assert.deepEqual(await q('SELECT numero_documento d, email e, telefono t FROM aspirante WHERE id = ?', [plano]), antes);
  assert.throws(() => run('cifrar_legado.js', '--revertir=tabla_cualquiera; DROP'), /inválido/);
});

test('el repositorio no contiene migraciones ni referencias a ellas', () => {
  assert.ok(!fs.existsSync(path.join(RAIZ, 'database/migrations')));
  for (const f of ['database/schema.sql', 'database/seed.sql']) assert.ok(fs.existsSync(path.join(RAIZ, f)));
  const resto = [];
  (function recorrer(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git', 'uploads'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) recorrer(p);
      else if (/\.(js|jsx|json|md|yml|yaml|sql|conf|example)$/.test(e.name) && e.name !== 'package-lock.json' && e.name !== 'db.test.js') {
        const t = fs.readFileSync(p, 'utf8');
        if (/migrations\/|seed_base|seed_demo|mayzer_seed_v4|migraci[óo]n(es)? (001|002)/i.test(t)) resto.push(path.relative(RAIZ, p));
      }
    }
  })(RAIZ);
  assert.deepEqual(resto, []);
});
