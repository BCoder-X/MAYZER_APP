/**
 * Pruebas del perfil propio y el cambio de contraseña (Fase 4):
 * lectura/edición del perfil, validaciones, lista blanca de campos, autorización,
 * política de sesiones tras cambiar la contraseña, login y refresh.
 *
 * Requisitos: BD creada con `npm run db:init -- --archivos-demo`, API en marcha y las
 * mismas variables de entorno del backend. Opcional: SERVER_LOG=<archivo con la salida del
 * servidor> para comprobar que ninguna contraseña aparece en los logs.
 *   node tests/perfil.test.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { pool } = require('../../src/config/db');

const BASE = process.env.BASE || 'http://127.0.0.1:3001';
const PASS = process.env.SEED_PASSWORD || 'Mayzer2026*';
let ok = 0, bad = 0;
const t = (n, c, x = '') => { (c ? ok++ : bad++); console.log(`${c ? 'OK  ' : 'FAIL'} ${n}${x !== '' ? '  [' + x + ']' : ''}`); };
const sec = (n) => console.log(`\n── ${n}`);
const q = async (sql, p = []) => (await pool.query(sql, p))[0];

async function api(token, method, ruta, body, cookie) {
  const h = {}; if (token) h.Authorization = 'Bearer ' + token; if (cookie) h.Cookie = cookie;
  let b; if (body !== undefined && method !== 'GET') { b = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + ruta, { method, headers: h, body: b });
  let j = null; if ((r.headers.get('content-type') || '').includes('json')) j = await r.json().catch(() => null);
  return { s: r.status, j, r };
}
async function login(usuario, contrasena = PASS) {
  const r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: usuario, contrasena });
  return { s: r.s, token: r.j?.accessToken, cookie: (r.r.headers.getSetCookie()[0] || '').split(';')[0], j: r.j };
}
const uid = async (u) => (await q('SELECT id FROM usuario WHERE nombre_usuario = ?', [u]))[0].id;

(async () => {
  const A = await login('admin_centro1');
  const INS = await login('ins_centro1');
  const SUP = await login('superadmin');
  const idA = await uid('admin_centro1'), idB = await uid('admin_norte1'), idIns = await uid('ins_centro1');
  const antesB = (await q('SELECT nombre_completo, email, rol_id, sede_id, activo, nombre_usuario FROM usuario WHERE id = ?', [idB]))[0];

  // ═════════ 1. Consulta ═════════
  sec('1. Consultar el perfil propio');
  let r = await api(A.token, 'GET', '/api/perfil');
  t('GET /perfil devuelve los datos del usuario autenticado', r.s === 200 && r.j.id === idA && r.j.nombre_usuario === 'admin_centro1' && !!r.j.email && !!r.j.sede_nombre, r.s);
  t('no expone hash de contraseña ni datos internos', !JSON.stringify(r.j).match(/contrasena|hash|\$2[aby]\$/i));
  t('ADMIN: teléfono no editable (el modelo no lo tiene)', r.j.telefono === null && r.j.telefono_editable === false);
  r = await api(INS.token, 'GET', '/api/perfil');
  t('INSTRUCTOR: teléfono editable y cargado', r.j.telefono_editable === true && typeof r.j.telefono === 'string', r.j.telefono);
  r = await api(SUP.token, 'GET', '/api/perfil');
  t('SUPERVISOR: sin sede (alcance global)', r.s === 200 && r.j.sede_id === null && r.j.rol === 'SUPERVISOR');
  for (const [m, ruta] of [['GET', '/api/perfil'], ['PATCH', '/api/perfil'], ['POST', '/api/perfil/password']]) {
    r = await api(null, m, ruta, {}); t(`sin sesión ${m} ${ruta} => 401`, r.s === 401, r.s);
  }
  r = await api(A.token, 'GET', `/api/perfil/${idB}`); t('no existe ninguna ruta para consultar el perfil de otro usuario (404)', r.s === 404, r.s);

  // ═════════ 2. Edición ═════════
  sec('2. Editar datos propios');
  r = await api(A.token, 'PATCH', '/api/perfil', { nombre_completo: '  María   Fernanda  Gómez ', email: '  Mariaf.Gomez@Mayzer.TEST ' });
  const filaA = (await q('SELECT nombre_completo, email, rol_id, sede_id FROM usuario WHERE id = ?', [idA]))[0];
  t('actualiza nombre y correo con normalización (espacios y minúsculas)', r.s === 200 && filaA.nombre_completo === 'María Fernanda Gómez' && filaA.email === 'mariaf.gomez@mayzer.test', r.s);
  t('la respuesta trae el perfil actualizado', r.j.perfil.nombre_completo === 'María Fernanda Gómez' && r.j.perfil.email === 'mariaf.gomez@mayzer.test');
  const aud = (await q("SELECT dato_despues FROM auditoria_log WHERE operacion = 'PERFIL_ACTUALIZADO' AND usuario_id = ? ORDER BY id DESC LIMIT 1", [idA]))[0];
  t('auditoría: registra los campos cambiados, sin copiar datos personales', !!aud && JSON.stringify(aud.dato_despues).includes('campos') && !JSON.stringify(aud.dato_despues).includes('mayzer.test'));
  r = await api(A.token, 'PATCH', '/api/perfil', { nombre_completo: 'María Fernanda Gómez', email: 'mariaf.gomez@mayzer.test' });
  t('sin cambios reales: 200 y se indica que no hay nada que guardar', r.s === 200 && r.j.sinCambios === true);
  const relog = await login('admin_centro1');
  t('el login por usuario sigue funcionando tras editar el perfil', relog.s === 200 && relog.j.usuario.sede_id === filaA.sede_id);

  r = await api(INS.token, 'PATCH', '/api/perfil', { telefono: '+57 300 123-4567' });
  t('INSTRUCTOR: teléfono normalizado a 10 dígitos', r.s === 200 && (await q('SELECT telefono FROM instructor WHERE usuario_id = ?', [idIns]))[0].telefono === '3001234567', r.s);
  r = await api(A.token, 'PATCH', '/api/perfil', { telefono: '3001234567' });
  t('ADMIN: no puede fijar un teléfono (no existe en su modelo) => 400', r.s === 400, r.s);

  // ═════════ 3. Datos inválidos ═════════
  sec('3. Validación de datos inválidos (backend)');
  const invalidos = [
    ['nombre de 1 letra', { nombre_completo: 'A' }, 'nombre_completo'],
    ['nombre con números', { nombre_completo: 'Juan123' }, 'nombre_completo'],
    ['nombre vacío', { nombre_completo: '   ' }, 'nombre_completo'],
    ['nombre de 151 caracteres', { nombre_completo: 'a'.repeat(151) }, 'nombre_completo'],
    ['correo sin @', { email: 'sin-arroba' }, 'email'],
    ['correo vacío', { email: '' }, 'email'],
    ['correo con espacios internos', { email: 'a b@x.co' }, 'email'],
    ['correo de 160 caracteres', { email: 'a'.repeat(150) + '@x.co' }, 'email'],
  ];
  for (const [nombre, cuerpo, campo] of invalidos) {
    r = await api(A.token, 'PATCH', '/api/perfil', cuerpo);
    t(`rechaza ${nombre}`, r.s === 400 && !!r.j?.errores?.[campo], r.s);
  }
  r = await api(INS.token, 'PATCH', '/api/perfil', { telefono: '12345' }); t('INSTRUCTOR: teléfono de 5 dígitos => 400', r.s === 400 && !!r.j?.errores?.telefono, r.s);
  r = await api(INS.token, 'PATCH', '/api/perfil', { telefono: 'abc1234567' }); t('INSTRUCTOR: teléfono con letras => 400', r.s === 400, r.s);
  r = await api(A.token, 'PATCH', '/api/perfil', { nombre_completo: 12345 }); t('tipo de dato incorrecto (número) => 400', r.s === 400, r.s);
  r = await api(A.token, 'PATCH', '/api/perfil', []); t('cuerpo en forma de arreglo => 400', r.s === 400, r.s);
  r = await api(A.token, 'PATCH', '/api/perfil', {}); t('cuerpo vacío => 400', r.s === 400, r.s);
  const otro = (await q("SELECT email FROM usuario WHERE id = ?", [idB]))[0].email;
  r = await api(A.token, 'PATCH', '/api/perfil', { email: otro.toUpperCase() });
  t('correo ya usado por otra cuenta => 409 y no se modifica', r.s === 409 && (await q('SELECT email FROM usuario WHERE id = ?', [idA]))[0].email === 'mariaf.gomez@mayzer.test', r.s);
  const fallidoA = (await q('SELECT nombre_completo FROM usuario WHERE id = ?', [idA]))[0].nombre_completo;
  t('los intentos inválidos no alteraron el perfil', fallidoA === 'María Fernanda Gómez');

  // ═════════ 4. Campos privilegiados y otros usuarios ═════════
  sec('4. Campos privilegiados y edición de otro usuario');
  const privilegiados = [
    { rol_id: 3 }, { rol: 'SUPERVISOR' }, { sede_id: 999 }, { activo: false }, { nombre_usuario: 'otro_nombre' },
    { usuario_id: idB, nombre_completo: 'Hackeado Total' }, { id: idB, email: 'hack@x.co' }, { contrasena_hash: 'x' },
    { instructor_id: 1 }, { nombre_completo: 'Nombre Valido', rol_id: 3 },
  ];
  for (const cuerpo of privilegiados) {
    r = await api(A.token, 'PATCH', '/api/perfil', cuerpo);
    t(`rechaza ${Object.keys(cuerpo).join('+')}`, r.s === 400 && Array.isArray(r.j?.campos_no_permitidos), r.s);
  }
  const trasA = (await q('SELECT nombre_completo, rol_id, sede_id, activo, nombre_usuario FROM usuario WHERE id = ?', [idA]))[0];
  const trasB = (await q('SELECT nombre_completo, email, rol_id, sede_id, activo, nombre_usuario FROM usuario WHERE id = ?', [idB]))[0];
  t('el rol, la sede, el estado y el usuario propios no cambiaron', trasA.rol_id === 1 && trasA.sede_id === filaA.sede_id && trasA.activo === 1 && trasA.nombre_usuario === 'admin_centro1' && trasA.nombre_completo === 'María Fernanda Gómez');
  t('el usuario de otra sede NO fue modificado (BOLA)', JSON.stringify(trasB) === JSON.stringify(antesB));
  r = await api(A.token, 'GET', '/api/aspirantes?limit=1'); t('el rol ADMIN conserva su alcance (sigue viendo su sede)', r.s === 200, r.s);
  r = await api(INS.token, 'GET', '/api/aspirantes'); t('el INSTRUCTOR sigue sin acceso a aspirantes (403)', r.s === 403, r.s);
  r = await api(SUP.token, 'PATCH', '/api/perfil', { nombre_completo: 'Supervisor Global' }); t('SUPERVISOR puede editar su propio perfil', r.s === 200, r.s);
  r = await api(SUP.token, 'PATCH', '/api/aspirantes/1/rechazar', { motivo: 'motivo de prueba largo' }); t('…y sigue siendo de solo lectura en el resto (403)', r.s === 403, r.s);

  // ═════════ 5. Cambio de contraseña ═════════
  sec('5. Cambio de contraseña');
  const NUEVA = 'ClaveNueva2026x';
  // Dos "dispositivos" con sesión activa antes del cambio
  const dev1 = await login('ins_norte1'), dev2 = await login('ins_norte1');
  const idN = await uid('ins_norte1');
  const hashAntes = (await q('SELECT contrasena_hash FROM usuario WHERE id = ?', [idN]))[0].contrasena_hash;
  const body = (a, n, c) => ({ contrasena_actual: a, contrasena_nueva: n, confirmacion: c });

  r = await api(dev1.token, 'POST', '/api/perfil/password', body('incorrecta', NUEVA, NUEVA));
  t('contraseña actual incorrecta => 400 y no se cambia', r.s === 400 && (await q('SELECT contrasena_hash FROM usuario WHERE id = ?', [idN]))[0].contrasena_hash === hashAntes, r.s);
  t('…el intento fallido queda en auditoría', (await q("SELECT COUNT(*) n FROM auditoria_log WHERE operacion = 'PASSWORD_INCORRECTA' AND usuario_id = ?", [idN]))[0].n >= 1);
  r = await api(dev1.token, 'POST', '/api/perfil/password', body(PASS, NUEVA, NUEVA + 'x'));
  t('confirmación distinta => 400', r.s === 400 && /confirmaci/i.test(r.j.error), r.s);
  const debiles = [
    ['demasiado corta', 'Ab1'], ['sin número', 'SoloLetrasAqui'], ['sin letras', '123456789012'],
    ['igual a la actual', PASS], ['igual al usuario', 'INS_NORTE1'], ['más de 72 bytes', 'Aa1' + 'x'.repeat(75)], ['con espacios en los extremos', ' Clave2026abc '],
  ];
  for (const [nombre, valor] of debiles) {
    r = await api(dev1.token, 'POST', '/api/perfil/password', body(PASS, valor, valor));
    t(`rechaza contraseña nueva ${nombre}`, r.s === 400 && (await q('SELECT contrasena_hash FROM usuario WHERE id = ?', [idN]))[0].contrasena_hash === hashAntes, r.s);
  }
  r = await api(dev1.token, 'POST', '/api/perfil/password', { contrasena_actual: PASS });
  t('faltan campos => 400', r.s === 400, r.s);

  r = await api(dev1.token, 'POST', '/api/perfil/password', body(PASS, NUEVA, NUEVA));
  const cookieNueva = (r.r.headers.getSetCookie()[0] || '').split(';')[0];
  t('cambio correcto => 200 con nuevo access token y nueva cookie de refresh', r.s === 200 && !!r.j.accessToken && cookieNueva.startsWith('refreshToken=') && cookieNueva !== dev1.cookie, r.s);
  const fila = (await q('SELECT contrasena_hash FROM usuario WHERE id = ?', [idN]))[0];
  const tokensTras = await q('SELECT revocado FROM refresh_tokens WHERE usuario_id = ?', [idN]);
  t('en BD: los 2 refresh tokens previos (2 dispositivos) quedaron revocados y solo hay 1 activo (la sesión actual)', tokensTras.filter(x => x.revocado === 1).length === 2 && tokensTras.filter(x => x.revocado === 0).length === 1, JSON.stringify(tokensTras.map(x => x.revocado)));
  t('se guarda con bcrypt (coste 12), nunca en texto plano', /^\$2[aby]\$12\$/.test(fila.contrasena_hash) && !fila.contrasena_hash.includes(NUEVA));
  t('el login con la contraseña ANTERIOR ya no funciona', (await login('ins_norte1', PASS)).s === 401);
  const lnuevo = await login('ins_norte1', NUEVA);
  t('el login con la contraseña NUEVA funciona', lnuevo.s === 200 && !!lnuevo.token);

  r = await api(dev1.token, 'GET', '/api/perfil');
  t('el access token ANTERIOR (mismo dispositivo) queda invalidado de inmediato (SESION_REVOCADA)', r.s === 401 && r.j.code === 'SESION_REVOCADA', `${r.s} ${r.j?.code}`);
  r = await api(dev2.token, 'GET', '/api/perfil');
  t('el access token de OTRO dispositivo queda invalidado de inmediato', r.s === 401 && r.j.code === 'SESION_REVOCADA', `${r.s} ${r.j?.code}`);
  r = await api(null, 'POST', '/api/auth/refresh', undefined, dev1.cookie);
  t('el refresh token anterior fue revocado (401)', r.s === 401, r.s);
  r = await api(null, 'POST', '/api/auth/refresh', undefined, dev2.cookie);
  t('el refresh token del otro dispositivo fue revocado (401)', r.s === 401, r.s);
  r = await api(null, 'POST', '/api/auth/refresh', undefined, cookieNueva);
  t('la sesión renovada del dispositivo actual sí puede hacer refresh (200)', r.s === 200 && !!r.j.accessToken, r.s);
  const nuevoAcc = r.j.accessToken;
  r = await api(nuevoAcc, 'GET', '/api/perfil');
  t('el access token emitido tras el refresh funciona', r.s === 200, r.s);

  // ═════════ 6. Tokens heredados y huella ═════════
  sec('6. Compatibilidad de tokens');
  const legado = jwt.sign({ id: idA, rol_id: 1, activo: true, sede_id: filaA.sede_id, instructor_id: null }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '5m' });
  r = await api(legado, 'GET', '/api/perfil'); t('token anterior a la política (sin huella) sigue válido hasta expirar', r.s === 200, r.s);
  const falso = jwt.sign({ id: idA, rol_id: 1, activo: true, sede_id: filaA.sede_id, instructor_id: null, pv: '0000000000000000' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '5m' });
  r = await api(falso, 'GET', '/api/perfil'); t('token con huella de contraseña incorrecta => 401 SESION_REVOCADA', r.s === 401 && r.j.code === 'SESION_REVOCADA', r.s);
  r = await api(null, 'POST', '/api/auth/logout', undefined, cookieNueva);
  r = await api(null, 'POST', '/api/auth/refresh', undefined, cookieNueva); t('logout sigue revocando el refresh token (401 después)', r.s === 401, r.s);

  // Cambio de contraseña hecho por la administración (comportamiento adicional de la misma política)
  const adminN2 = await login('admin_cali1');
  r = await api(SUP.token, 'PATCH', `/api/admin-usuarios/${await uid('admin_cali1')}/password`, { contrasena: 'OtraClave2026z' });
  t('contraseña cambiada por el SUPERVISOR a un admin => 200', r.s === 200, r.s);
  r = await api(adminN2.token, 'GET', '/api/perfil'); t('…y el access token previo de ese admin también se invalida', r.s === 401 && r.j.code === 'SESION_REVOCADA', `${r.s} ${r.j?.code}`);

  // ═════════ 7. Secretos en logs y límite de intentos ═════════
  sec('7. Secretos y límite de intentos');
  const logSrv = process.env.SERVER_LOG && fs.existsSync(process.env.SERVER_LOG) ? fs.readFileSync(process.env.SERVER_LOG, 'utf8') : null;
  if (logSrv !== null) t('ninguna contraseña (actual ni nueva) aparece en el log del servidor', !logSrv.includes(NUEVA) && !logSrv.includes(PASS) && !logSrv.includes('incorrecta'));
  const audTxt = JSON.stringify(await q('SELECT dato_antes, dato_despues FROM auditoria_log'));
  t('ninguna contraseña aparece en auditoria_log', !audTxt.includes(NUEVA) && !audTxt.includes(PASS));
  const L = await login('ins_cali1');
  let ultimo = 0;
  for (let i = 0; i < 10; i++) ultimo = (await api(L.token, 'POST', '/api/perfil/password', body('mal' + i, NUEVA, NUEVA))).s;
  t('tras varios intentos fallidos se limita por cuenta (429)', ultimo === 429, ultimo);
  r = await api(A.token, 'POST', '/api/perfil/password', body('mal', NUEVA, NUEVA)); t('el límite es por cuenta: otro usuario no queda bloqueado', r.s === 400, r.s);

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error('ERROR en la ejecución de pruebas:', e); try { await pool.end(); } catch {} process.exit(2); });
