/**
 * Pruebas de integración de la inicialización automática (inicializar.js / arranque.js): idempotencia, conservación
 * de datos y creación única del superadministrador inicial (rol SUPERVISOR). Usa bases temporales propias
 * (mayzer_init_*) que crea y elimina; no toca la base de pruebas principal. No necesita la API en marcha.
 *
 *   node tests/integracion/inicializacion.test.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const path = require('path');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { dividirSentencias } = require('../../src/scripts/db_init');

const RAIZ = path.join(__dirname, '../..');
let ok = 0, bad = 0;
const t = (nombre, cond, extra = '') => { (cond ? ok++ : bad++); console.log(`${cond ? 'OK  ' : 'FAIL'} ${nombre}${extra !== '' ? '  [' + extra + ']' : ''}`); };
const sec = (n) => console.log(`\n── ${n}`);

const cfg = { host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 3306, user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD, charset: 'utf8mb4' };
const ENV_SA = { SUPERADMIN_USUARIO: 'superadmin_inicial', SUPERADMIN_EMAIL: 'Dueno@Empresa.co', SUPERADMIN_NOMBRE: 'Dueña de la Plataforma', SUPERADMIN_PASSWORD: 'UnaClave-Fuerte-2026' };
const BASES = [];

async function admin() { return mysql.createConnection(cfg); }
async function nuevaBase(nombre, { esquema = 'actual', demo = false } = {}) {
  BASES.push(nombre);
  const c = await admin();
  await c.query(`DROP DATABASE IF EXISTS \`${nombre}\``);
  await c.query(`CREATE DATABASE \`${nombre}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  if (esquema === 'v1') {   // esquema de la versión 1.0.0.0 (sin compañías, planes ni reportes)
    await c.query(`USE \`${nombre}\``);
    const sql = fs.readFileSync(path.join(__dirname, '../fixtures/esquema_1_0_0_0.sql'), 'utf8').replace(/mayzer_db/g, nombre);
    for (const s of dividirSentencias(sql)) await c.query(s);
  }
  await c.end();
  const env = { ...process.env, ...cfg, DB_HOST: cfg.host, DB_PORT: String(cfg.port), DB_USER: cfg.user, DB_PASSWORD: cfg.password, DB_NAME: nombre, NODE_ENV: 'test' };
  if (esquema === 'actual' && esquema !== 'vacia') {
    const args = ['src/scripts/db_init.js', ...(demo ? [] : ['--solo-esquema'])];
    const r = spawnSync(process.execPath, args, { cwd: RAIZ, env, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`db_init falló: ${r.stderr || r.stdout}`);
  }
  return nombre;
}
async function conBase(nombre) { return mysql.createConnection({ ...cfg, database: nombre }); }
const entorno = (base, extra = {}) => ({ ...process.env, DB_HOST: cfg.host, DB_PORT: String(cfg.port), DB_USER: cfg.user, DB_PASSWORD: cfg.password, DB_NAME: base,
  NODE_ENV: 'test', MAYZER_INIT_INTENTOS: '2', SUPERADMIN_USUARIO: '', SUPERADMIN_EMAIL: '', SUPERADMIN_NOMBRE: '', SUPERADMIN_PASSWORD: '', MAYZER_AUTOMIGRAR: '', ...extra });
function inicializar(base, extra = {}) {
  const r = spawnSync(process.execPath, ['src/scripts/inicializar.js'], { cwd: RAIZ, env: entorno(base, extra), encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}
async function foto(base) {   // filas por tabla (sirve para comprobar que no cambió nada)
  const c = await conBase(base);
  const [tablas] = await c.query('SELECT TABLE_NAME n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = "BASE TABLE" ORDER BY 1');
  const out = {};
  for (const { n } of tablas) out[n] = (await c.query(`SELECT COUNT(*) c FROM \`${n}\``))[0][0].c;
  await c.end();
  return JSON.stringify(out);
}
const uno = async (base, sql, p = []) => { const c = await conBase(base); try { return (await c.query(sql, p))[0]; } finally { await c.end(); } };
function resumenDe(out) { const m = out.match(/\[init\] Resumen: (\{.*\})/); return m ? JSON.parse(m[1]) : null; }

(async () => {
  // ───────────────── BASE NUEVA ─────────────────
  sec('BASE NUEVA (solo el esquema, como la deja MySQL con schema.sql)');
  const A = await nuevaBase('mayzer_init_a');
  let r = inicializar(A);
  let res = resumenDe(r.out);
  t('1. sin variables SUPERADMIN_*: termina bien, avisa y no crea ninguna cuenta', r.code === 0 && /No hay ningún SUPERVISOR/.test(r.out) && (await uno(A, 'SELECT COUNT(*) n FROM usuario'))[0].n === 0, r.code);
  const roles = await uno(A, 'SELECT id, nombre FROM rol ORDER BY id');
  t('2. carga los catálogos de una base nueva (4 roles, planes, ciudades) y NINGÚN dato de demostración', roles.map(x => x.nombre).join() === 'ADMIN,INSTRUCTOR,SUPERVISOR,GERENTE'
    && (await uno(A, 'SELECT COUNT(*) n FROM plan'))[0].n === 5 && (await uno(A, 'SELECT COUNT(*) n FROM ciudad'))[0].n > 0
    && (await uno(A, 'SELECT COUNT(*) n FROM sede'))[0].n === 0 && (await uno(A, "SELECT COUNT(*) n FROM usuario WHERE email LIKE '%@mayzer.test'"))[0].n === 0 && res?.catalogos.startsWith('cargados'));

  r = inicializar(A, ENV_SA);
  const sup = (await uno(A, 'SELECT * FROM usuario WHERE rol_id = 3'));
  t('3. con variables válidas crea UN superadministrador con rol SUPERVISOR, global y activo', r.code === 0 && sup.length === 1 && sup[0].nombre_usuario === 'superadmin_inicial'
    && sup[0].sede_id === null && !!sup[0].activo && sup[0].nombre_completo === 'Dueña de la Plataforma', sup.length);
  t('3. el correo se guarda normalizado y la contraseña con bcrypt (nunca en claro)', sup[0].email === 'dueno@empresa.co' && sup[0].contrasena_hash.startsWith('$2') && await bcrypt.compare(ENV_SA.SUPERADMIN_PASSWORD, sup[0].contrasena_hash));
  t('3. la contraseña no aparece en la salida', !r.out.includes(ENV_SA.SUPERADMIN_PASSWORD));
  const hash1 = sup[0].contrasena_hash;
  const fotoAntes = await foto(A);

  r = inicializar(A, ENV_SA);
  const sup2 = await uno(A, 'SELECT id, contrasena_hash FROM usuario WHERE rol_id = 3');
  t('4. repetir el arranque con las mismas variables NO duplica ni cambia nada', r.code === 0 && sup2.length === 1 && sup2[0].id === sup[0].id && sup2[0].contrasena_hash === hash1 && await foto(A) === fotoAntes);
  r = inicializar(A, { SUPERADMIN_USUARIO: 'otro_nombre', SUPERADMIN_EMAIL: 'otro@empresa.co', SUPERADMIN_NOMBRE: 'Otra Persona', SUPERADMIN_PASSWORD: 'OtraClave-Distinta-2027' });
  const sup3 = await uno(A, 'SELECT nombre_usuario, email, contrasena_hash FROM usuario WHERE rol_id = 3');
  t('5. cambiar las variables en un despliegue posterior NO crea otro usuario ni sobrescribe las credenciales', sup3.length === 1 && sup3[0].nombre_usuario === 'superadmin_inicial' && sup3[0].contrasena_hash === hash1 && /Ya existe un SUPERVISOR/.test(r.out));
  // el catálogo no se vuelve a sembrar: lo eliminado/editado se respeta
  const cA = await conBase(A);
  await cA.query("DELETE FROM ciudad WHERE nombre = 'Buga'");
  await cA.query("UPDATE plan SET precio_mensual = 123456, nombre = 'Empresarial Editado' WHERE codigo = 'EMPRESARIAL'");
  await cA.end();
  inicializar(A, ENV_SA);
  t('6. no se vuelve a sembrar una base con información (lo eliminado sigue eliminado y los planes editados se conservan)',
    (await uno(A, "SELECT COUNT(*) n FROM ciudad WHERE nombre = 'Buga'"))[0].n === 0 && (await uno(A, "SELECT precio_mensual p, nombre n FROM plan WHERE codigo = 'EMPRESARIAL'"))[0].p === 123456);

  // ───────────────── CONCURRENCIA ─────────────────
  sec('ARRANQUES SIMULTÁNEOS (varias réplicas a la vez)');
  const B = await nuevaBase('mayzer_init_b');
  const lanzar = () => new Promise((res2) => { const p = spawn(process.execPath, ['src/scripts/inicializar.js'], { cwd: RAIZ, env: entorno(B, ENV_SA) }); let o = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', c => res2({ c, o })); });
  const rs = await Promise.all([lanzar(), lanzar(), lanzar(), lanzar()]);
  t('7. cuatro procesos simultáneos terminan bien y crean exactamente UN superadministrador', rs.every(x => x.c === 0) && (await uno(B, 'SELECT COUNT(*) n FROM usuario WHERE rol_id = 3'))[0].n === 1 && (await uno(B, 'SELECT COUNT(*) n FROM rol'))[0].n === 4 && (await uno(B, 'SELECT COUNT(*) n FROM plan'))[0].n === 5);

  // ───────────────── CONFIGURACIÓN INVÁLIDA ─────────────────
  sec('VARIABLES INVÁLIDAS (no crean nada y no bloquean el arranque)');
  for (const [nombre, extra, patron] of [
    ['contraseña débil', { ...ENV_SA, SUPERADMIN_PASSWORD: '123' }, /SUPERADMIN_PASSWORD/],
    ['correo de demostración (@mayzer.test)', { ...ENV_SA, SUPERADMIN_EMAIL: 'x@mayzer.test' }, /demostración/],
    ['correo inválido', { ...ENV_SA, SUPERADMIN_EMAIL: 'no-es-correo' }, /SUPERADMIN_EMAIL/],
    ['usuario inválido', { ...ENV_SA, SUPERADMIN_USUARIO: 'a b' }, /SUPERADMIN_USUARIO/],
    ['variables incompletas', { SUPERADMIN_USUARIO: 'solo_usuario' }, /Faltan variables/],
  ]) {
    const C = await nuevaBase('mayzer_init_c');
    r = inicializar(C, extra);
    t(`8. ${nombre}: avisa, termina con código 0 y no crea cuentas`, r.code === 0 && patron.test(r.out) && (await uno(C, 'SELECT COUNT(*) n FROM usuario'))[0].n === 0, r.code);
  }

  // ───────────────── BASE CON DATOS (demostración como ejemplo de «base con información») ─────────────────
  sec('BASE CON INFORMACIÓN EXISTENTE');
  const D = await nuevaBase('mayzer_init_d', { demo: true });
  const antes = await foto(D);
  const hashAdmin = (await uno(D, "SELECT contrasena_hash h FROM usuario WHERE nombre_usuario = 'admin_centro1'"))[0].h;
  r = inicializar(D, ENV_SA);
  t('9. una base con información y SUPERVISOR existente queda EXACTAMENTE igual (mismas filas en todas las tablas)', r.code === 0 && await foto(D) === antes && /Ya existe un SUPERVISOR/.test(r.out));
  const cD = await conBase(D); await cD.query('DELETE FROM usuario WHERE rol_id = 3'); await cD.end();
  const antes2 = await foto(D);
  r = inicializar(D, { ...ENV_SA, SUPERADMIN_USUARIO: 'admin_centro1', SUPERADMIN_EMAIL: 'otro@empresa.co' });
  t('10. si el usuario pedido ya existe con OTRO rol, no se modifica ni se eleva (conflicto)', r.code === 0 && /NO es SUPERVISOR/.test(r.out)
    && (await uno(D, "SELECT contrasena_hash h, rol_id FROM usuario WHERE nombre_usuario = 'admin_centro1'"))[0].h === hashAdmin
    && (await uno(D, "SELECT rol_id FROM usuario WHERE nombre_usuario = 'admin_centro1'"))[0].rol_id === 1 && await foto(D) === antes2);
  r = inicializar(D, ENV_SA);
  t('11. si no queda ningún SUPERVISOR en una base con datos, solo se agrega la cuenta nueva y el resto se conserva',
    (await uno(D, 'SELECT COUNT(*) n FROM usuario WHERE rol_id = 3'))[0].n === 1 && (await uno(D, 'SELECT COUNT(*) n FROM sede'))[0].n === 3
    && (await uno(D, 'SELECT COUNT(*) n FROM aspirante'))[0].n === 24 && (await uno(D, 'SELECT COUNT(*) n FROM usuario'))[0].n === (JSON.parse(antes2).usuario + 1));

  // ───────────────── ESQUEMA ANTERIOR (1.0.0.0) ─────────────────
  sec('BASE EXISTENTE CON ESQUEMA 1.0.0.0 (producción antigua)');
  const E = await nuevaBase('mayzer_init_e', { esquema: 'v1' });
  const cE = await conBase(E);
  await cE.query("INSERT INTO rol (id, nombre) VALUES (1,'ADMIN'),(2,'INSTRUCTOR'),(3,'SUPERVISOR')");
  await cE.query("INSERT INTO pais (nombre) VALUES ('Colombia')");
  await cE.query("INSERT INTO ciudad (nombre, departamento, pais) VALUES ('Palmira','Valle del Cauca','Colombia')");
  await cE.query("INSERT INTO sede (ciudad_id, nombre, direccion, telefono, email) VALUES (1,'Sede Vieja','Calle 1','6020000000','v@x.co')");
  await cE.query("INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id) VALUES ('Admin Viejo','admin_viejo','av@x.co','$2b$12$hashdeprueba',1,1),('Super Viejo','super_viejo','sv@x.co','$2b$12$otrohash',3,NULL)");
  await cE.query("INSERT INTO empresa (nombre, nit, tipo_entidad, email, ciudad_id) VALUES ('Grupo Aprendices','900111222','grupo SENA','g@x.co',1),('Empresa Vieja','900333444','empresa','e@x.co',1)");
  await cE.end();
  const usuariosAntes = JSON.stringify(await uno(E, 'SELECT id, nombre_usuario, email, contrasena_hash, rol_id FROM usuario ORDER BY id'));
  r = inicializar(E, ENV_SA);
  res = resumenDe(r.out);
  t('12. detecta el esquema anterior, avisa de las migraciones pendientes y NO toca los datos', r.code === 0 && res?.pendientes.join() === '2.0.0,2.1.0' && /faltan migraciones/.test(r.out)
    && JSON.stringify(await uno(E, 'SELECT id, nombre_usuario, email, contrasena_hash, rol_id FROM usuario ORDER BY id')) === usuariosAntes
    && (await uno(E, "SELECT tipo_entidad t FROM empresa WHERE nit='900111222'"))[0].t === 'grupo SENA');
  r = inicializar(E, { ...ENV_SA, MAYZER_AUTOMIGRAR: 'true' });
  res = resumenDe(r.out);
  t('13. con MAYZER_AUTOMIGRAR=true migra el esquema sin perder información', r.code === 0 && res?.pendientes.length === 0
    && (await uno(E, 'SELECT COUNT(*) n FROM sede'))[0].n === 1 && (await uno(E, 'SELECT COUNT(*) n FROM compania'))[0].n === 1
    && (await uno(E, 'SELECT COUNT(*) n FROM plan'))[0].n === 5 && (await uno(E, 'SELECT COUNT(*) n FROM rol'))[0].n === 4
    && JSON.stringify(await uno(E, 'SELECT id, nombre_usuario, email, contrasena_hash, rol_id FROM usuario ORDER BY id')) === usuariosAntes, r.out.slice(-300));
  t('13. «grupo SENA» se convirtió en «institucion» (sin perder la fila)', (await uno(E, "SELECT tipo_entidad t FROM empresa WHERE nit='900111222'"))[0].t === 'institucion' && (await uno(E, 'SELECT COUNT(*) n FROM empresa'))[0].n === 2);
  t('13. el SUPERVISOR existente se respeta (no se creó otro)', (await uno(E, 'SELECT COUNT(*) n FROM usuario WHERE rol_id = 3'))[0].n === 1);
  const fotoE = await foto(E);
  r = inicializar(E, { ...ENV_SA, MAYZER_AUTOMIGRAR: 'true' });
  t('14. repetir con la migración ya aplicada no cambia nada', r.code === 0 && await foto(E) === fotoE);

  // ───────────────── ESQUEMA AUSENTE ─────────────────
  sec('BASE VACÍA (sin esquema)');
  const F = await nuevaBase('mayzer_init_f', { esquema: 'vacia' });
  r = inicializar(F, ENV_SA);
  t('15. sin esquema avisa y no crea ni modifica nada', r.code === 0 && /no tiene el esquema/.test(r.out) && (await uno(F, 'SELECT COUNT(*) n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()'))[0].n === 0);

  // ───────────────── ARRANQUE DEL CONTENEDOR ─────────────────
  sec('ARRANQUE COMPLETO (arranque.js: inicializa y levanta la API)');
  const G = await nuevaBase('mayzer_init_g');
  const envG = { ...entorno(G, ENV_SA), PORT: '3059', JWT_SECRET: 'secreto_de_pruebas_local_largo_y_aleatorio_0123456789', ENCRYPTION_KEY: 'mayzer-demo-key-solo-pruebas-0001' };
  const proc = spawn(process.execPath, ['src/scripts/arranque.js'], { cwd: RAIZ, env: envG });
  let salida = ''; proc.stdout.on('data', d => { salida += d; }); proc.stderr.on('data', d => { salida += d; });
  let sano = false;
  for (let i = 0; i < 60 && !sano; i++) { await new Promise(r2 => setTimeout(r2, 500)); try { sano = (await fetch('http://127.0.0.1:3059/api/health')).ok; } catch { /* aún no */ } }
  let login = null;
  if (sano) login = await fetch('http://127.0.0.1:3059/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre_usuario: 'superadmin_inicial', contrasena: ENV_SA.SUPERADMIN_PASSWORD }) }).then(async x => ({ s: x.status, j: await x.json() }));
  proc.kill('SIGTERM');
  t('16. el contenedor inicializa y luego levanta la API', sano && /Superadministrador \(SUPERVISOR\)/.test(salida), sano);
  t('16. y el superadministrador inicial puede iniciar sesión con la contraseña indicada', login?.s === 200 && login.j.usuario.rol === 'SUPERVISOR', login?.s);
  const proc2 = spawn(process.execPath, ['src/scripts/arranque.js'], { cwd: RAIZ, env: { ...envG, MAYZER_SALTAR_INIT: 'true', PORT: '3058', SUPERADMIN_USUARIO: 'nuevo_intento' } });
  let sano2 = false;
  for (let i = 0; i < 40 && !sano2; i++) { await new Promise(r2 => setTimeout(r2, 500)); try { sano2 = (await fetch('http://127.0.0.1:3058/api/health')).ok; } catch { /* aún no */ } }
  proc2.kill('SIGTERM');
  t('17. MAYZER_SALTAR_INIT=true omite la inicialización y la API arranca igual', sano2 && (await uno(G, 'SELECT COUNT(*) n FROM usuario WHERE rol_id = 3'))[0].n === 1);
  await new Promise(r2 => setTimeout(r2, 500));

  // limpieza
  const c = await admin();
  for (const b of BASES) await c.query(`DROP DATABASE IF EXISTS \`${b}\``);
  await c.end();
  console.log(`\n${ok} correctas, ${bad} fallidas`);
  process.exit(bad ? 1 : 0);
})().catch(async (e) => {
  console.error('ERROR en la ejecución de pruebas:', e);
  try { const c = await admin(); for (const b of BASES) await c.query(`DROP DATABASE IF EXISTS \`${b}\``); await c.end(); } catch { /* ignorar */ }
  process.exit(2);
});
