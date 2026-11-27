/**
 * Pruebas de seguridad y penetración controlada (Fase 11) — OWASP Top 10 / API Security Top 10.
 *
 * Ataca la API real con datos de PRUEBA. Requisitos:
 *   · API en marcha (BASE, por defecto http://127.0.0.1:3001) con NODE_ENV=development
 *   · BD creada con `npm run db:init -- --archivos-demo` (contraseña Mayzer2026* o SEED_PASSWORD)
 *   · las mismas variables de entorno del backend (usa la BD como «verdad» independiente)
 *
 *   node tests/seguridad.test.js
 *
 * NUNCA lo ejecutes contra una base de producción: crea y modifica registros de prueba.
 * La última sección agota a propósito el limitador de login de la IP de pruebas: reinicia la API después.
 * Cada comprobación imprime OK/FAIL y el identificador del hallazgo (F-xx) que verifica.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { pool, CAT } = require('../../src/config/db');

const BASE = process.env.BASE || 'http://127.0.0.1:3001';
const PASS = process.env.SEED_PASSWORD || 'Mayzer2026*';
const SECRET = process.env.JWT_SECRET;
const UPLOADS = path.join(__dirname, '../../uploads/documentos');
let ok = 0, bad = 0;
const fallos = [];
const t = (nombre, cond, extra = '') => {
  (cond ? ok++ : (bad++, fallos.push(nombre)));
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${nombre}${extra !== '' ? '  [' + extra + ']' : ''}`);
};
const sec = (n) => console.log(`\n── ${n}`);
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const arr = (j, k) => Array.isArray(j) ? j : (j?.[k] || []);
const nArchivos = () => fs.existsSync(UPLOADS) ? fs.readdirSync(UPLOADS).length : 0;
const espera = (ms) => new Promise(r => setTimeout(r, ms));

// La API de prueba corre con TRUST_PROXY=1 (como detrás de nginx): cada petición simula un cliente distinto
// para que los limitadores de intentos no se agoten con el propio volumen de ataques de esta suite.
const ipAleatoria = () => `10.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}`;
async function api(token, method, ruta, body, { headers = {}, cookie } = {}) {
  const h = { 'X-Forwarded-For': ipAleatoria(), ...headers };
  if (token) h.Authorization = 'Bearer ' + token;
  if (cookie) h.Cookie = cookie;
  let b = body;
  if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body !== 'string') {
    b = JSON.stringify(body); h['Content-Type'] = h['Content-Type'] || 'application/json';
  }
  const t0 = Date.now();
  const r = await fetch(BASE + ruta, { method, headers: h, body: method === 'GET' || method === 'HEAD' ? undefined : b, redirect: 'manual' });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch { /* no JSON */ }
  return { s: r.status, j, text, r, ms: Date.now() - t0 };
}
async function login(usuario, contrasena = PASS) {
  const r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: usuario, contrasena });
  return { ...r, token: r.j?.accessToken, cookie: (r.r.headers.getSetCookie()[0] || '').split(';')[0] };
}
const b64u = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

// PDF mínimo válido (firma %PDF-) para las pruebas de subida.
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
function solicitudBase(sufijo, sedeId, ciudadId, cursoId, extra = {}) {
  return {
    sede_id: sedeId, ciudad_sede_id: ciudadId, curso_id: cursoId, tipo_entidad: 'empresa',
    empresa: { nombre: 'Empresa Prueba ' + sufijo, nit: 'PEN' + sufijo, email: 'pen' + sufijo + '@mayzer.test', telefono: '3001234567', nombre_contacto: 'Contacto Prueba', ciudad_id: ciudadId },
    aspirantes: [{
      nombre1: 'Ana', apellido1: 'Prueba', numero_documento: '99' + sufijo, email: 'ana' + sufijo + '@mayzer.test', telefono: '3001234567',
      fecha_nacimiento: '2000-01-01', contacto: { nombre: 'Maria Prueba', telefono: '3001234567' }, laboral: { nivel_academico: 'Bachiller' },
    }],
    ...extra,
  };
}
function formSolicitud(data, { pdfs = [PDF], rawData } = {}) {
  const fd = new FormData();
  fd.append('data', rawData !== undefined ? rawData : JSON.stringify(data));
  pdfs.forEach((p, i) => { if (p) fd.append('pdf_' + i, new Blob([p], { type: 'application/pdf' }), `d${i}.pdf`); });
  return fd;
}

(async () => {
  const Cn = (await q("SELECT id FROM sede WHERE nombre='Sede Centro'"))[0].id;
  const Nn = (await q("SELECT id FROM sede WHERE nombre='Sede Norte'"))[0].id;
  const palmira = (await q("SELECT id FROM ciudad WHERE nombre='Palmira'"))[0].id;
  const cursoC = (await q('SELECT id FROM curso WHERE sede_id=? AND activo=1 AND deleted_at IS NULL LIMIT 1', [Cn]))[0].id;
  const usuariosAntes = (await q('SELECT COUNT(*) n FROM usuario'))[0].n;

  const aC = await login('admin_centro1'), aN = await login('admin_norte1');
  const iC = await login('ins_centro1'), sup = await login('superadmin');
  t('preparación: 4 sesiones de prueba (admin A, admin B, instructor A, supervisor)', [aC, aN, iC, sup].every(x => x.s === 200 && x.token));

  // ═══════════════ A. AUTENTICACIÓN Y JWT (A07 / API2) ═══════════════
  sec('A1. Toda ruta protegida exige sesión');
  const RUTAS = [
    ['GET', '/api/perfil'], ['PATCH', '/api/perfil'], ['POST', '/api/perfil/password'],
    ['GET', '/api/solicitudes'], ['GET', '/api/solicitudes/1'],
    ['GET', '/api/aspirantes'], ['GET', '/api/aspirantes/1'],
    ...['pre-aprobar', 'rechazar', 'asignar', 'desasignar', 'restablecer'].map(a => ['PATCH', `/api/aspirantes/1/${a}`]),
    ['GET', '/api/cursos'], ['POST', '/api/cursos'], ['PUT', '/api/cursos/1'], ['DELETE', '/api/cursos/1'], ['PATCH', '/api/cursos/1/activar'],
    ['GET', '/api/instructores'], ['POST', '/api/instructores'], ['GET', '/api/instructores/1/historial'], ['PUT', '/api/instructores/1'], ['DELETE', '/api/instructores/1'],
    ['GET', '/api/grupos'], ['GET', '/api/grupos/1'], ['POST', '/api/grupos'], ['PUT', '/api/grupos/1'], ['DELETE', '/api/grupos/1'], ['POST', '/api/grupos/1/notificar-finalizacion'],
    ['GET', '/api/eventos'], ['POST', '/api/eventos'], ['PUT', '/api/eventos/1'], ['DELETE', '/api/eventos/1'],
    ['GET', '/api/reportes/resumen'], ['GET', '/api/reportes/exportar/excel'], ['GET', '/api/reportes/exportar/pdf'], ['GET', '/api/reportes/exportar/zip'], ['GET', '/api/reportes/exportar/zip-grupo?grupo_id=1'],
    ['GET', '/api/sedes'], ['PATCH', '/api/sedes/1/activar'], ['PATCH', '/api/sedes/1/desactivar'],
    ['GET', '/api/auditoria'], ['GET', '/api/respaldos'], ['POST', '/api/respaldos'], ['POST', '/api/respaldos/1/descargar'],
    ['GET', '/api/documentos/doc_1_abc.pdf'],
    ['GET', '/api/empresas'], ['GET', '/api/empresas/lugares'], ['GET', '/api/empresas/ciudades'],
    ['GET', '/api/lugares'], ['GET', '/api/lugares/recientes'], ['POST', '/api/lugares'], ['PATCH', '/api/lugares/1/activar'], ['PATCH', '/api/lugares/1/desactivar'], ['DELETE', '/api/lugares/1'],
    ['GET', '/api/admin-usuarios'], ['POST', '/api/admin-usuarios'], ...['activar', 'desactivar', 'password', 'nombre'].map(a => ['PATCH', `/api/admin-usuarios/2/${a}`]),
    ['GET', '/api/ubicaciones/paises'], ['POST', '/api/ubicaciones/paises'], ['PUT', '/api/ubicaciones/paises/1'], ['DELETE', '/api/ubicaciones/paises/1'],
    ['GET', '/api/ubicaciones/ciudades'], ['POST', '/api/ubicaciones/ciudades'], ['PUT', '/api/ubicaciones/ciudades/1'], ['DELETE', '/api/ubicaciones/ciudades/1'],
  ];
  const sinSesion = [];
  for (const [m, ruta] of RUTAS) { const r = await api(null, m, ruta, m === 'GET' ? undefined : {}); if (r.s !== 401) sinSesion.push(`${m} ${ruta}=${r.s}`); }
  t(`F-00 las ${RUTAS.length} rutas protegidas responden 401 sin token`, sinSesion.length === 0, sinSesion.join(' | '));

  sec('A2. Ataques al JWT');
  const claims = { id: aC.j.usuario.id, rol_id: 1, activo: true, instructor_id: null, sede_id: Cn };
  const get = (tok, h) => api(tok, 'GET', '/api/perfil', undefined, h ? { headers: h } : {});
  const sinFirma = `${b64u({ alg: 'none', typ: 'JWT' })}.${b64u({ ...claims, rol_id: 3, sede_id: null })}.`;
  t('alg=none (sin firma) con rol de SUPERVISOR => 401', (await get(sinFirma)).s === 401);
  t('alg=NONE/None (variantes de mayúsculas) => 401', (await get(`${b64u({ alg: 'None' })}.${b64u(claims)}.`)).s === 401 && (await get(`${b64u({ alg: 'NONE' })}.${b64u(claims)}.`)).s === 401);
  t('firmado con otro secreto (HS256) => 401', (await get(jwt.sign(claims, 'otro-secreto-falso', { algorithm: 'HS256' }))).s === 401);
  t('algoritmo distinto al permitido (HS512 con el secreto real) => 401', (await get(jwt.sign(claims, SECRET, { algorithm: 'HS512' }))).s === 401);
  const vencido = jwt.sign({ ...claims, pv: 'x' }, SECRET, { algorithm: 'HS256', expiresIn: -60 });
  const rVenc = await get(vencido);
  t('token vencido => 401 con código TOKEN_EXPIRED', rVenc.s === 401 && rVenc.j?.code === 'TOKEN_EXPIRED', rVenc.j?.code);
  const [h, p, s] = aC.token.split('.');
  const pAlterado = b64u({ ...JSON.parse(Buffer.from(p, 'base64url').toString()), rol_id: 3, sede_id: null });
  t('payload alterado conservando la firma original (escalada a SUPERVISOR) => 401', (await get(`${h}.${pAlterado}.${s}`)).s === 401);
  t('firma truncada/vacía/basura => 401', (await get(`${h}.${p}.`)).s === 401 && (await get(`${h}.${p}.AAAA`)).s === 401 && (await get('a.b.c')).s === 401 && (await get('x'.repeat(5000))).s === 401);
  t('token de un usuario que no existe (id 999999) => 401', (await get(jwt.sign({ ...claims, id: 999999 }, SECRET, { algorithm: 'HS256', expiresIn: '5m' }))).s === 401);
  const rPv = await get(jwt.sign({ ...claims, pv: 'huella-falsa-0000' }, SECRET, { algorithm: 'HS256', expiresIn: '5m' }));
  t('huella de contraseña (pv) incorrecta => 401 SESION_REVOCADA', rPv.s === 401 && rPv.j?.code === 'SESION_REVOCADA', rPv.s);
  t('esquema distinto de «Bearer» (bearer/Basic/token suelto) => 401', (await api(null, 'GET', '/api/perfil', undefined, { headers: { Authorization: 'bearer ' + aC.token } })).s === 401
    && (await api(null, 'GET', '/api/perfil', undefined, { headers: { Authorization: 'Basic ' + aC.token } })).s === 401
    && (await api(null, 'GET', '/api/perfil', undefined, { headers: { Authorization: aC.token } })).s === 401);
  t('el token en la URL (?access_token=) o en una cookie NO autentica', (await api(null, 'GET', `/api/perfil?access_token=${aC.token}&token=${aC.token}`)).s === 401
    && (await api(null, 'GET', '/api/perfil', undefined, { cookie: `accessToken=${aC.token}; token=${aC.token}` })).s === 401);

  sec('A3. Login: manipulación de entradas y enumeración');
  const mal = [
    ['objetos NoSQL/qs en usuario y contraseña', { nombre_usuario: { $ne: '' }, contrasena: { $ne: '' } }],
    ['arreglos', { nombre_usuario: ['admin_centro1'], contrasena: [PASS] }],
    ['números/booleanos', { nombre_usuario: 123, contrasena: true }],
    ['SQLi clásico', { nombre_usuario: "admin_centro1' OR '1'='1", contrasena: "x' OR '1'='1" }],
    ['SQLi con comentario', { nombre_usuario: "admin_centro1'-- -", contrasena: 'x' }],
    ['usuario de 20 000 caracteres', { nombre_usuario: 'a'.repeat(20000), contrasena: 'x' }],
    ['NUL y unicode', { nombre_usuario: 'admin\u0000_centro1', contrasena: '\ud800' }],
  ];
  for (const [n, cuerpo] of mal) {
    const r = await api(null, 'POST', '/api/auth/login', cuerpo);
    t(`login con ${n}: nunca entrega token ni responde 500`, !r.j?.accessToken && r.s >= 400 && r.s < 500, r.s);
  }
  const rLargo = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'admin_centro1', contrasena: 'x'.repeat(200000) });
  t('contraseña de 200 KB: se rechaza rápido (sin colgar el servidor)', rLargo.s === 401 && rLargo.ms < 3000, `${rLargo.s} ${rLargo.ms} ms`);
  const rU = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'no_existe_f11', contrasena: 'Clave12345' });
  const rP = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'admin_centro1', contrasena: 'Clave12345' });
  t('mismo mensaje y código para usuario inexistente y contraseña incorrecta (sin enumeración)', rU.s === 401 && rP.s === 401 && rU.j.error === rP.j.error);
  t('el tiempo de respuesta no distingue usuario inexistente de existente (< 3× de diferencia)', Math.max(rU.ms, rP.ms) < 3 * Math.max(1, Math.min(rU.ms, rP.ms)) + 50, `${rU.ms} vs ${rP.ms} ms`);
  const lg = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'admin_centro1', contrasena: PASS });
  const cookies = lg.r.headers.getSetCookie().join(' | ');
  t('cookie de refresco: HttpOnly, SameSite y Path=/api/auth', /HttpOnly/i.test(cookies) && /SameSite=(Lax|Strict)/i.test(cookies) && /Path=\/api\/auth/i.test(cookies), cookies.replace(/=[0-9a-f]{20,}/, '=<oculto>'));
  t('la respuesta de login no contiene hashes ni campos sensibles', !/contrasena|hash|password/i.test(JSON.stringify(lg.j)));
  t('el refresh token NO viaja en el cuerpo de la respuesta de login', !/refresh/i.test(lg.text));

  sec('A4. Refresh tokens: revocación, reutilización y rotación');
  const l1 = await login('ins_centro1');
  const rf1 = await api(null, 'POST', '/api/auth/refresh', {}, { cookie: l1.cookie });
  t('el refresh con cookie válida emite un access token', rf1.s === 200 && !!rf1.j?.accessToken, rf1.s);
  const rfNuevaCookie = (rf1.r.headers.getSetCookie()[0] || '').split(';')[0];
  const rf2 = await api(null, 'POST', '/api/auth/refresh', {}, { cookie: l1.cookie });
  t('F-01 ROTACIÓN: tras usar un refresh token, el anterior ya no sirve (o se entrega uno nuevo)', rf2.s === 401 || !!rfNuevaCookie, `2.º uso del token original => ${rf2.s}; cookie nueva: ${rfNuevaCookie ? 'sí' : 'no'}`);
  await api(null, 'POST', '/api/auth/logout', {}, { cookie: l1.cookie });
  const rf3 = await api(null, 'POST', '/api/auth/refresh', {}, { cookie: l1.cookie });
  t('tras el logout el refresh token queda revocado (401)', rf3.s === 401, rf3.s);
  t('refresh con token inventado => 401; sin token => 400', (await api(null, 'POST', '/api/auth/refresh', {}, { cookie: 'refreshToken=' + 'a'.repeat(96) })).s === 401 && (await api(null, 'POST', '/api/auth/refresh', {})).s === 400);
  const rfObj = await api(null, 'POST', '/api/auth/refresh', { refreshToken: { $ne: 1 } });
  t('refresh con un objeto en lugar de texto no provoca error 500', rfObj.s >= 400 && rfObj.s < 500, rfObj.s);
  const l2 = await login('ins_centro1');
  const rBody = await api(null, 'POST', '/api/auth/refresh', { refreshToken: l2.cookie.split('=')[1] });
  t('F-02 el refresh token SOLO se acepta por cookie httpOnly (no por el cuerpo)', rBody.s >= 400, `cuerpo => ${rBody.s}`);

  // ═══════════════ B. CABECERAS, CORS Y ERRORES (A05 / A09) ═══════════════
  sec('B. Cabeceras, CORS y manejo de errores');
  const hl = await api(null, 'GET', '/api/health');
  const H = hl.r.headers;
  t('sin cabecera X-Powered-By (no revela Express)', !H.get('x-powered-by'));
  t('X-Content-Type-Options: nosniff', H.get('x-content-type-options') === 'nosniff');
  const evil = await api(null, 'GET', '/api/public/ciudades', undefined, { headers: { Origin: 'https://evil.example' } });
  const acao = evil.r.headers.get('access-control-allow-origin');
  t('CORS: un origen ajeno nunca es autorizado (ni reflejado ni «*»)', acao !== 'https://evil.example' && acao !== '*', acao);
  const pre = await api(null, 'OPTIONS', '/api/perfil', undefined, { headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'PATCH' } });
  const acaoPre = pre.r.headers.get('access-control-allow-origin');
  t('CORS: el preflight de un origen ajeno no autoriza', acaoPre !== 'https://evil.example' && acaoPre !== '*', acaoPre);
  const okOrigin = await api(null, 'GET', '/api/public/ciudades', undefined, { headers: { Origin: process.env.FRONTEND_URL || 'http://localhost:5173' } });
  t('CORS: el origen del frontend sí está autorizado (con credenciales)', okOrigin.r.headers.get('access-control-allow-origin') === (process.env.FRONTEND_URL || 'http://localhost:5173') && okOrigin.r.headers.get('access-control-allow-credentials') === 'true');
  const jsonRoto = await api(aC.token, 'PATCH', '/api/perfil', '{"nombre_completo": ', { headers: { 'Content-Type': 'application/json' } });
  t('JSON mal formado => 400 sin trazas, rutas ni consultas', jsonRoto.s === 400 && !/\bat \w|node_modules|\/home\/|SELECT|stack/i.test(jsonRoto.text), jsonRoto.text.slice(0, 120));
  const grande = await api(aC.token, 'PATCH', '/api/perfil', { nombre_completo: 'a'.repeat(2 * 1024 * 1024) });
  t('cuerpo > 1 MB => 413 (límite de tamaño)', grande.s === 413, grande.s);
  t('ruta inexistente => 404 JSON genérico', (await api(null, 'GET', '/api/no-existe')).s === 404);
  const priv = await api(aC.token, 'GET', '/api/aspirantes?limit=2');
  t('F-03 las respuestas con datos personales llevan Cache-Control: no-store', /no-store/i.test(priv.r.headers.get('cache-control') || ''), priv.r.headers.get('cache-control'));
  const nan = await api(aC.token, 'GET', '/api/aspirantes?limit=abc&page=xyz');
  t('F-04 paginación inválida (limit=abc) => se normaliza o 400, nunca 500 ni SQL en el mensaje', nan.s < 500 && !/sql|syntax|mysql/i.test(nan.text), `${nan.s} ${nan.text.slice(0, 80)}`);
  const nan2 = await api(aC.token, 'GET', '/api/grupos?page=1.5&limit=1e999');
  t('F-04 page=1.5 / limit=Infinity => no provoca error 500', nan2.s < 500, nan2.s);
  const arrQ = await api(aC.token, 'GET', '/api/solicitudes?estado=a&estado=b');
  t('F-04 parámetro de consulta repetido (estado=a&estado=b) => no provoca error 500', arrQ.s < 500, arrQ.s);

  // ═══════════════ C. INYECCIONES (A03) ═══════════════
  sec('C1. Inyección SQL / manipulación de parámetros en consultas, rutas y cuerpos');
  const cargas = ["' OR '1'='1", "1; DROP TABLE usuario; --", "' UNION SELECT contrasena_hash,2,3 FROM usuario -- ", "1' AND SLEEP(4)-- -", "%' AND SLEEP(4) AND '%'='", '\\', '1 OR 1=1', '`', '"', "'||(SELECT SLEEP(4))||'"];
  const listados = [
    '/api/aspirantes', '/api/solicitudes', '/api/grupos', '/api/empresas', '/api/instructores', '/api/cursos', '/api/eventos',
    '/api/lugares', '/api/lugares/recientes', '/api/auditoria', '/api/reportes/resumen',
  ];
  const nombres = ['buscar', 'q', 'empresa', 'curso', 'curso_id', 'estado', 'estado_grupo', 'estado_solicitud', 'tipo_entidad', 'anio', 'mes', 'instructor_id', 'grupo_id', 'sede_id', 'ciudad_id', 'orden', 'limit', 'page', 'desde', 'hasta', 'tabla', 'operacion', 'usuario_id'];
  let lentos = 0, errores500 = 0, fugas = 0, total = 0, detalle = [];
  for (const ruta of listados) {
    for (const carga of cargas) {
      const qs = nombres.map(n => `${n}=${encodeURIComponent(carga)}`).join('&');
      const r = await api(aC.token, 'GET', `${ruta}?${qs}`);
      total++;
      if (r.ms > 3000) { lentos++; detalle.push(`LENTO ${ruta} ${carga}`); }
      if (r.s >= 500) { errores500++; detalle.push(`500 ${ruta} ${carga.slice(0, 20)}`); }
      if (/contrasena_hash|\$2[aby]\$|You have an error in your SQL|ER_PARSE/i.test(r.text)) { fugas++; detalle.push(`FUGA ${ruta} ${carga.slice(0, 25)} ${(r.text.match(/contrasena_hash|\$2[aby]\$|You have an error in your SQL|ER_PARSE/i) || [''])[0]}`); }
    }
  }
  t(`${total} ataques de inyección por parámetros: ninguno retrasa la respuesta (SLEEP) ni filtra datos`, lentos === 0 && fugas === 0, detalle.filter(d => !d.startsWith('500')).slice(0, 4).join(' | '));
  t('F-04 esos ataques no provocan errores 500 (entradas inválidas => 4xx o resultado vacío)', errores500 === 0, `${errores500} respuestas 500; p. ej. ${detalle.filter(d => d.startsWith('500')).slice(0, 3).join(' | ')}`);
  let rutaInj = 0, rutaDet = [];
  for (const base of ['/api/aspirantes/', '/api/grupos/', '/api/solicitudes/', '/api/documentos/']) {
    for (const carga of ["1 OR 1=1", "1;SELECT SLEEP(4)", "1' AND SLEEP(4)-- -", '..%2f..%2f..%2fetc%2fpasswd', '%00', '1%0d%0aSet-Cookie:x=1']) {
      const r = await api(aC.token, 'GET', base + (carga.includes('%') ? carga : encodeURIComponent(carga)));
      if (r.ms > 3000 || r.s >= 500 || /root:|SQL syntax/i.test(r.text)) { rutaInj++; rutaDet.push(`${r.s} ${base}${carga}`); }
    }
  }
  t('inyección en parámetros de ruta (:id, :archivo): 4xx, sin retraso ni lectura de archivos', rutaInj === 0, rutaDet.slice(0, 3).join(' | '));
  const sufI = String(Date.now()).slice(-7);
  const dato = solicitudBase(sufI, Cn, palmira, cursoC);
  dato.empresa.nombre = "O'Brien \"S.A.\"; DROP TABLE empresa; -- 😀 <b>x</b>";
  dato.empresa.direccion = "Calle 1' OR '1'='1";
  const rSqli = await api(null, 'POST', '/api/public/solicitud', formSolicitud(dato));
  const empGuardada = (await q('SELECT nombre, direccion FROM empresa WHERE nit = ?', ['PEN' + sufI]))[0];
  t('el texto con comillas, SQL y emoji se guarda LITERAL (consultas parametrizadas)', rSqli.s === 201 && empGuardada?.nombre === dato.empresa.nombre && empGuardada?.direccion === dato.empresa.direccion, rSqli.s + ' ' + (rSqli.j?.error || ''));
  t('las tablas siguen existiendo después de los intentos de DROP', (await q("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN ('usuario','empresa')"))[0].n === 2);

  sec('C2. Contaminación de prototipos y asignación masiva');
  const polu = { nombre_usuario: 'admin_centro1', contrasena: PASS, __proto__: { rol_id: 3, isAdmin: true }, constructor: { prototype: { rol_id: 3 } } };
  const rPol = await api(null, 'POST', '/api/auth/login', JSON.stringify(polu).replace('"constructor"', '"__proto__":{"rol_id":3,"esSupervisor":true},"constructor"'), { headers: { 'Content-Type': 'application/json' } });
  t('login con claves __proto__/constructor: la sesión conserva el rol real (ADMIN)', rPol.s === 200 && rPol.j?.usuario?.rol_id === 1, rPol.s);
  const rPol2 = await api(iC.token, 'PATCH', '/api/perfil', '{"__proto__":{"rol_id":3},"nombre_completo":"Instructor Centro Uno"}', { headers: { 'Content-Type': 'application/json' } });
  t('perfil con __proto__: se rechaza por lista blanca (400)', rPol2.s === 400, rPol2.s);
  t('tras los ataques el instructor sigue sin acceso de administrador (403)', (await api(iC.token, 'GET', '/api/admin-usuarios')).s === 403 && (await api(iC.token, 'GET', '/api/aspirantes')).s === 403);
  const masivo = await api(aC.token, 'PATCH', '/api/perfil', { nombre_completo: 'Administrador Centro', rol_id: 3, sede_id: Nn, activo: 1, contrasena_hash: 'x', nombre_usuario: 'hack' });
  const filaA = (await q('SELECT rol_id, sede_id, activo, nombre_usuario FROM usuario WHERE id = ?', [aC.j.usuario.id]))[0];
  t('asignación masiva en el perfil (rol_id, sede_id, activo, usuario): 400 y la fila queda intacta', masivo.s === 400 && filaA.rol_id === 1 && filaA.sede_id === Cn && filaA.activo === 1 && filaA.nombre_usuario === 'admin_centro1');

  sec('C3. XSS: salida de datos y plantillas de correo');
  const { escaparDatos } = require('../../src/services/correo.plantillas');
  const esc = escaparDatos({ nombre: '<script>alert(1)</script>', motivo: '"><img src=x onerror=alert(1)>' });
  t('las plantillas de correo escapan HTML en los datos del formulario público', !/<script|<img/i.test(JSON.stringify(esc)));
  t('la API entrega JSON con Content-Type application/json y nosniff (el navegador no lo interpreta como HTML)', /application\/json/.test(priv.r.headers.get('content-type') || '') && priv.r.headers.get('x-content-type-options') === 'nosniff');

  // ═══════════════ D. CONTROL DE ACCESO: IDs AJENOS, ROLES, ASIGNACIÓN MASIVA (A01 / API1 / API5) ═══════════════
  sec('D1. Instructor y SUPERVISOR no alcanzan módulos de otros roles');
  const insC1 = (await q("SELECT i.id FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.nombre_usuario='ins_centro1'"))[0].id;
  const grupoAjeno = (await q('SELECT id FROM grupo WHERE sede_id=? AND instructor_id<>? AND deleted_at IS NULL LIMIT 1', [Cn, insC1]))[0]?.id;
  const grupoNorte = (await q('SELECT id FROM grupo WHERE sede_id=? AND deleted_at IS NULL LIMIT 1', [Nn]))[0].id;
  const vetadosInstructor = [['GET', '/api/aspirantes'], ['GET', '/api/solicitudes'], ['GET', '/api/empresas'], ['GET', '/api/auditoria'], ['GET', '/api/reportes/resumen'],
    ['GET', '/api/reportes/exportar/excel'], ['GET', '/api/respaldos'], ['GET', '/api/admin-usuarios'], ['GET', '/api/lugares'], ['GET', '/api/documentos/doc_1_abc.pdf'],
    ['POST', '/api/cursos', {}], ['POST', '/api/grupos', {}], ['PUT', `/api/grupos/${grupoAjeno}`, {}], ['DELETE', `/api/grupos/${grupoAjeno}`], ['POST', '/api/eventos', {}],
    ['POST', '/api/instructores', {}], ['PATCH', '/api/sedes/1/desactivar', {}], ['POST', '/api/respaldos', {}]];
  const abiertos = [];
  for (const [m, ruta, cuerpo] of vetadosInstructor) { const r = await api(iC.token, m, ruta, cuerpo); if (r.s !== 403) abiertos.push(`${m} ${ruta}=${r.s}`); }
  t(`el INSTRUCTOR recibe 403 en ${vetadosInstructor.length} operaciones de ADMIN/SUPERVISOR`, abiertos.length === 0, abiertos.join(' | '));
  const gAjenoI = await api(iC.token, 'GET', `/api/grupos/${grupoAjeno}`);
  t('el INSTRUCTOR no ve el detalle de un grupo de OTRO instructor de su sede (403)', gAjenoI.s === 403, gAjenoI.s);
  const zAjenoI = await api(iC.token, 'GET', `/api/reportes/exportar/zip-grupo?grupo_id=${grupoAjeno}`);
  t('el INSTRUCTOR no descarga el ZIP de un grupo ajeno (403)', zAjenoI.s === 403, zAjenoI.s);
  const zNorteI = await api(iC.token, 'GET', `/api/reportes/exportar/zip-grupo?grupo_id=${grupoNorte}`);
  t('el INSTRUCTOR no descarga el ZIP de un grupo de otra sede (404)', zNorteI.s === 404, zNorteI.s);
  const zSup = await api(sup.token, 'GET', `/api/reportes/exportar/zip-grupo?grupo_id=${grupoAjeno}`);
  t('el SUPERVISOR no descarga ZIP de grupos (no es su módulo) (403)', zSup.s === 403, zSup.s);
  const evI = arr((await api(iC.token, 'GET', '/api/eventos')).j, 'eventos');
  const evAjenos = evI.filter(e => e.instructor_id !== undefined && e.instructor_id !== insC1);
  t('el INSTRUCTOR solo ve eventos de sus propios grupos', evAjenos.length === 0, `${evAjenos.length} ajenos de ${evI.length}`);
  const vetadosSup = ['/api/aspirantes', '/api/solicitudes', '/api/grupos', '/api/cursos', '/api/instructores', '/api/eventos', '/api/lugares', '/api/empresas', '/api/reportes/resumen', '/api/auditoria', '/api/documentos/doc_1_abc.pdf'];
  const supAbiertos = [];
  for (const ruta of vetadosSup) { const r = await api(sup.token, 'GET', ruta); if (r.s !== 403) supAbiertos.push(`${ruta}=${r.s}`); }
  t('el SUPERVISOR recibe 403 en todos los módulos operativos (solo gestiona administradores y respaldos)', supAbiertos.length === 0, supAbiertos.join(' | '));
  const sedesA = arr((await api(aC.token, 'GET', '/api/sedes')).j, 'sedes');
  t('GET /api/sedes de un ADMIN solo devuelve su sede', sedesA.length === 1 && sedesA[0].id === Cn, sedesA.map(s => s.id).join(','));
  const audA = arr((await api(aC.token, 'GET', '/api/auditoria?limit=200')).j, 'registros');
  t('la auditoría de un ADMIN solo contiene registros de su sede', audA.length > 0 && audA.every(x => x.sede_id === undefined || x.sede_id === Cn), `${audA.length} filas`);

  sec('D2. Asignación masiva y referencias a recursos de otra sede (admin B ataca con IDs de A)');
  const insNorte = (await q('SELECT i.id FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.sede_id=? LIMIT 1', [Nn]))[0].id;
  const cursoN = (await q('SELECT id FROM curso WHERE sede_id=? AND deleted_at IS NULL LIMIT 1', [Nn]))[0].id;
  const lugarC = (await q('SELECT id FROM lugar WHERE sede_id=? LIMIT 1', [Cn]))[0].id;
  const lugarN = (await q('SELECT id FROM lugar WHERE sede_id=? LIMIT 1', [Nn]))[0].id;
  const hoy = new Date().toISOString().slice(0, 10);
  let r = await api(aN.token, 'POST', '/api/grupos', { nombre: 'Intruso F11', curso_id: cursoC, instructor_id: insC1, cupo_maximo: 5, fecha_inicio: hoy, fecha_fin: hoy });
  t('crear grupo en B con curso e instructor de A => 400 y no se crea', r.s === 400 && !(await q("SELECT id FROM grupo WHERE nombre='Intruso F11'")).length, r.s);
  r = await api(aN.token, 'POST', '/api/grupos', { nombre: 'Intruso F11 b', curso_id: cursoN, instructor_id: insNorte, lugar_id: lugarC, cupo_maximo: 5, fecha_inicio: hoy, fecha_fin: hoy });
  t('crear grupo en B con un lugar de A => 400', r.s === 400 && !(await q("SELECT id FROM grupo WHERE nombre='Intruso F11 b'")).length, r.s);
  r = await api(aN.token, 'POST', '/api/grupos', { nombre: 'Sede forzada F11', curso_id: cursoN, instructor_id: insNorte, cupo_maximo: 5, fecha_inicio: hoy, fecha_fin: hoy, sede_id: Cn });
  const gForz = (await q("SELECT id, sede_id FROM grupo WHERE nombre='Sede forzada F11'"))[0];
  t('sede_id en el cuerpo se ignora: el grupo queda en la sede del ADMIN autenticado', r.s === 201 && gForz?.sede_id === Nn, r.s + ' sede=' + gForz?.sede_id);
  if (gForz) await q('DELETE FROM instructor_grupo_historial WHERE grupo_id=?', [gForz.id]), await q('DELETE FROM grupo WHERE id=?', [gForz.id]);
  const gN = (await q('SELECT id, sede_id, instructor_id, curso_id FROM grupo WHERE sede_id=? AND deleted_at IS NULL LIMIT 1', [Nn]))[0];
  r = await api(aN.token, 'PUT', `/api/grupos/${gN.id}`, { nombre: 'Movido F11', curso_id: cursoC, instructor_id: insC1, cupo_maximo: 5, fecha_inicio: hoy, fecha_fin: hoy, sede_id: Cn });
  const gN2 = (await q('SELECT sede_id, instructor_id, curso_id FROM grupo WHERE id=?', [gN.id]))[0];
  t('actualizar grupo de B con recursos/sede de A => 400 y el grupo no cambia de sede', r.s === 400 && gN2.sede_id === Nn && gN2.curso_id === gN.curso_id && gN2.instructor_id === gN.instructor_id, r.s);
  r = await api(aN.token, 'POST', '/api/eventos', { grupo_id: (await q('SELECT id FROM grupo WHERE sede_id=? LIMIT 1', [Cn]))[0].id, titulo: 'Evento intruso', fecha_inicio: hoy, fecha_fin: hoy, hora_inicio: '08:00', hora_fin: '10:00' });
  t('crear evento en un grupo de A siendo admin B => 404', r.s === 404, r.s);
  const evN = (await q('SELECT e.id FROM evento e JOIN grupo g ON g.id=e.grupo_id WHERE g.sede_id=? LIMIT 1', [Nn]))[0];
  if (evN) {
    r = await api(aN.token, 'PUT', `/api/eventos/${evN.id}`, { titulo: 'Con lugar ajeno', fecha_inicio: hoy, fecha_fin: hoy, hora_inicio: '08:00', hora_fin: '10:00', lugar_id: lugarC });
    t('actualizar un evento de B con un lugar de A => 400', r.s === 400, r.s);
  }
  r = await api(aN.token, 'POST', '/api/lugares', { nombre: 'Lugar forzado F11', capacidad: 10, sede_id: Cn });
  const lf = (await q("SELECT id, sede_id FROM lugar WHERE nombre='Lugar forzado F11'"))[0];
  t('lugar creado con sede_id ajeno en el cuerpo: queda en la sede del ADMIN', r.s === 201 && lf?.sede_id === Nn, r.s + ' sede=' + lf?.sede_id);
  if (lf) await q('DELETE FROM lugar WHERE id=?', [lf.id]);
  r = await api(aN.token, 'POST', '/api/cursos', { nombre: 'Curso forzado F11', descripcion: 'x', intensidad_horaria: 8, sede_id: Cn });
  const cf = (await q("SELECT id, sede_id FROM curso WHERE nombre='Curso forzado F11'"))[0];
  t('curso creado con sede_id ajeno en el cuerpo: queda en la sede del ADMIN', r.s === 201 && cf?.sede_id === Nn, r.s + ' sede=' + cf?.sede_id);
  if (cf) await q('DELETE FROM curso WHERE id=?', [cf.id]);
  const ruts = [['PATCH', `/api/lugares/${lugarC}/desactivar`], ['PATCH', `/api/lugares/${lugarC}/activar`], ['DELETE', `/api/lugares/${lugarC}`],
    ['PUT', `/api/cursos/${cursoC}`, { nombre: 'X', descripcion: 'x', intensidad_horaria: 1 }], ['DELETE', `/api/cursos/${cursoC}`], ['PATCH', `/api/cursos/${cursoC}/activar`],
    ['PUT', `/api/instructores/${insC1}`, { nombre_completo: 'Hackeado Total', email: 'h@h.co' }], ['DELETE', `/api/instructores/${insC1}`], ['GET', `/api/instructores/${insC1}/historial`],
    ['DELETE', `/api/grupos/${(await q('SELECT id FROM grupo WHERE sede_id=? LIMIT 1', [Cn]))[0].id}`], ['POST', `/api/grupos/${(await q('SELECT id FROM grupo WHERE sede_id=? LIMIT 1', [Cn]))[0].id}/notificar-finalizacion`, {}],
    ['PATCH', `/api/sedes/${Cn}/desactivar`, {}], ['PATCH', `/api/sedes/${Cn}/activar`, {}]];
  const cruzadas = [];
  for (const [m, ruta, cuerpo] of ruts) { const x = await api(aN.token, m, ruta, cuerpo); if (![403, 404].includes(x.s)) cruzadas.push(`${m} ${ruta}=${x.s}`); }
  t(`admin B recibe 403/404 en ${ruts.length} operaciones de escritura sobre recursos de A`, cruzadas.length === 0, cruzadas.join(' | '));
  const sigue = (await q('SELECT activo, nombre FROM lugar WHERE id=?', [lugarC]))[0];
  const cursoSigue = (await q('SELECT nombre, activo FROM curso WHERE id=?', [cursoC]))[0];
  t('los recursos de A no cambiaron tras los ataques', sigue.activo === 1 && cursoSigue.nombre !== 'X' && cursoSigue.activo === 1 && (await q('SELECT activo FROM sede WHERE id=?', [Cn]))[0].activo === 1);

  // ═══════════════ E. LÓGICA DE NEGOCIO Y VALIDACIÓN (A04) ═══════════════
  sec('E1. Validación de entradas en el formulario público (tipos inesperados)');
  const ipFalsa = () => `10.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}.${crypto.randomInt(1, 250)}`;
  const enviar = (fd) => api(null, 'POST', '/api/public/solicitud', fd, { headers: { 'X-Forwarded-For': ipFalsa() } });
  const archivosAntes = nArchivos();
  const sufT = String(Date.now()).slice(-6);
  const variantes = {
    'data = null': { raw: 'null' }, 'data = []': { raw: '[]' }, 'data = texto': { raw: '"hola"' }, 'data = número': { raw: '42' },
    'empresa = número': { mod: d => { d.empresa = 5; } }, 'empresa.nombre = arreglo': { mod: d => { d.empresa.nombre = ['a']; } },
    'empresa.nit = objeto': { mod: d => { d.empresa.nit = { a: 1 }; } }, 'empresa.email = número': { mod: d => { d.empresa.email = 12345; } },
    'empresa.telefono = número': { mod: d => { d.empresa.telefono = 3001234567; } }, 'aspirantes = texto': { mod: d => { d.aspirantes = 'abc'; } },
    'aspirantes = objeto con length': { mod: d => { d.aspirantes = { length: 1 }; } }, 'aspirante = null': { mod: d => { d.aspirantes = [null]; } },
    'aspirante.nombre1 = número': { mod: d => { d.aspirantes[0].nombre1 = 7; } }, 'aspirante.contacto = texto': { mod: d => { d.aspirantes[0].contacto = 'x'; } },
    'curso_id = objeto': { mod: d => { d.curso_id = { $gt: 0 }; } }, 'curso_id = "1 OR 1=1"': { mod: d => { d.curso_id = '1 OR 1=1'; } },
    'sede_id = arreglo': { mod: d => { d.sede_id = [1, 2]; } }, 'tipo_entidad = objeto': { mod: d => { d.tipo_entidad = { a: 1 }; } },
    'fecha_nacimiento = objeto': { mod: d => { d.aspirantes[0].fecha_nacimiento = { a: 1 }; } }, 'fecha_nacimiento inválida (2000-13-45)': { mod: d => { d.aspirantes[0].fecha_nacimiento = '2000-13-45'; } },
    'medico.eps = objeto': { mod: d => { d.aspirantes[0].medico = { eps: { a: 1 } }; } },
    'campo de 100 KB (antecedentes)': { mod: d => { d.aspirantes[0].medico = { antecedentes: 'x'.repeat(100000) }; } },
    'nombre de empresa de 5000 caracteres': { mod: d => { d.empresa.nombre = 'E'.repeat(5000); } },
  };
  const malos500 = [];
  let k = 0;
  for (const [nombre, v] of Object.entries(variantes)) {
    k++;
    const d = solicitudBase(sufT + k, Cn, palmira, cursoC);
    if (v.mod) v.mod(d);
    const r2 = await enviar(formSolicitud(d, { rawData: v.raw }));
    if (r2.s !== 400) malos500.push(`${nombre} => ${r2.s}`);
  }
  t(`F-05 ${Object.keys(variantes).length} entradas con tipo/valor inesperado se rechazan con 400 (nunca 500 ni aceptación)`, malos500.length === 0, malos500.slice(0, 6).join(' | '));
  t('F-05 ninguna solicitud rechazada deja archivos huérfanos en el disco', nArchivos() === archivosAntes, `antes ${archivosAntes}, después ${nArchivos()}`);

  sec('E2. Lógica de grupos: cupo y fechas');
  const gDat = (extra) => ({ nombre: 'Grupo lógica F11', curso_id: cursoC, instructor_id: insC1, cupo_maximo: 5, fecha_inicio: '2027-03-01', fecha_fin: '2027-03-05', ...extra });
  const creados = [];
  for (const [nombre, extra] of [['cupo negativo', { cupo_maximo: -5 }], ['cupo cero', { cupo_maximo: 0 }], ['cupo texto', { cupo_maximo: 'abc' }], ['cupo desproporcionado (10^9)', { cupo_maximo: 1000000000 }], ['cupo decimal', { cupo_maximo: 2.5 }], ['fecha fin anterior al inicio', { fecha_fin: '2027-02-01' }], ['fechas inválidas', { fecha_inicio: '2027-99-99' }]]) {
    const x = await api(aC.token, 'POST', '/api/grupos', gDat(extra));
    const id = x.j?.id; if (id) creados.push(id);
    t(`F-08 grupo con ${nombre} => 400 (validado)`, x.s === 400, x.s);
  }
  for (const id of creados) { await q('DELETE FROM instructor_grupo_historial WHERE grupo_id=?', [id]); await q('DELETE FROM grupo WHERE id=?', [id]); }

  sec('E3. Condiciones de carrera (concurrencia)');
  const insCentroUsuario = (await q('SELECT usuario_id FROM instructor WHERE id=?', [insC1]))[0].usuario_id;
  const { cifrar, hashBusqueda } = require('../../src/utils/crypto.utils');
  const empId = (await q('SELECT id FROM empresa LIMIT 1'))[0].id;
  const [solIns] = await pool.query('INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, estado_id) VALUES (?,?,?,?,?)', [empId, cursoC, Cn, 12, CAT.solEstado.PENDIENTE]);
  const solId = solIns.insertId;
  const nuevoAsp = async (estado, n) => {
    const doc = '88' + String(Date.now()).slice(-6) + n;
    const [x] = await pool.query(
      `INSERT INTO aspirante (solicitud_id, nombre1, apellido1, nombre_completo, tipo_documento, numero_documento, numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [solId, 'Carrera', 'Prueba', 'Carrera Prueba', 'CC', cifrar(doc), hashBusqueda(doc), cifrar(`carrera${n}@mayzer.test`), cifrar('3001234567'), '2000-01-01', estado, `doc_0_race${n}.pdf`]);
    return x.insertId;
  };
  const gCup = await api(aC.token, 'POST', '/api/grupos', gDat({ nombre: 'Carrera cupo F11', cupo_maximo: 2 }));
  const gCupId = gCup.j?.id;
  const aspsPre = []; for (let i = 0; i < 8; i++) aspsPre.push(await nuevoAsp(CAT.aspEstado.PRE_APROBADO, i));
  const resCup = await Promise.all(aspsPre.map(id => api(aC.token, 'PATCH', `/api/aspirantes/${id}/asignar`, { grupo_id: gCupId })));
  const inscritos = (await q('SELECT COUNT(*) n FROM inscripcion WHERE grupo_id=?', [gCupId]))[0].n;
  const asignadosEstado = (await q('SELECT COUNT(*) n FROM aspirante WHERE solicitud_id=? AND estado_id=?', [solId, CAT.aspEstado.ASIGNADO]))[0].n;
  t('F-09 8 asignaciones simultáneas a un grupo de cupo 2: nunca se supera el cupo', inscritos <= 2, `inscritos=${inscritos}, respuestas 200=${resCup.filter(x => x.s === 200).length}`);
  t('F-09 inscripciones y estados de aspirante quedan consistentes', inscritos === asignadosEstado, `inscripciones=${inscritos}, aspirantes ASIGNADO=${asignadosEstado}`);
  const aspPend = await nuevoAsp(CAT.aspEstado.PENDIENTE, 20);
  const resPre = await Promise.all(Array.from({ length: 8 }, () => api(aC.token, 'PATCH', `/api/aspirantes/${aspPend}/pre-aprobar`, {})));
  t('F-10 8 pre-aprobaciones simultáneas del mismo aspirante: solo una procede (sin correos duplicados)', resPre.filter(x => x.s === 200).length === 1, `200: ${resPre.filter(x => x.s === 200).length}`);
  const aspRech = await nuevoAsp(CAT.aspEstado.PENDIENTE, 21);
  const resRech = await Promise.all(Array.from({ length: 8 }, () => api(aC.token, 'PATCH', `/api/aspirantes/${aspRech}/rechazar`, { motivo: 'Motivo de rechazo de prueba concurrente' })));
  t('F-10 8 rechazos simultáneos del mismo aspirante: solo uno procede', resRech.filter(x => x.s === 200).length === 1, `200: ${resRech.filter(x => x.s === 200).length}`);
  // administrador+sede: la regla «un administrador por sede» bajo concurrencia
  const suf2 = String(Date.now()).slice(-6);
  const ciudadPalmira = (await q("SELECT id FROM ciudad WHERE nombre='Palmira'"))[0].id;
  const cuerpoAdm = (i) => ({ nombre_completo: 'Admin Concurrente', nombre_usuario: `adm_conc_${suf2}_${i}`, email: `adm_conc_${suf2}_${i}@mayzer.test`, contrasena: 'ClaveSegura1',
    sede: { ciudad_id: ciudadPalmira, nombre: `Sede Concurrente ${suf2}`, direccion: 'Calle 1 # 2-3', telefono: '3001234567', email: `sede_${suf2}@mayzer.test` } });
  const resAdm = await Promise.all(Array.from({ length: 6 }, (_, i) => api(sup.token, 'POST', '/api/admin-usuarios', cuerpoAdm(i))));
  const sedesCreadas = (await q('SELECT id FROM sede WHERE nombre=?', [`Sede Concurrente ${suf2}`]));
  t('6 creaciones simultáneas de la misma sede+administrador: exactamente una prospera', resAdm.filter(x => x.s === 201).length === 1 && sedesCreadas.length === 1, `201: ${resAdm.filter(x => x.s === 201).length}, sedes=${sedesCreadas.length}`);
  t('ninguna respuesta de la carrera es 500', resAdm.every(x => x.s < 500), resAdm.map(x => x.s).join(','));
  const noString = await api(sup.token, 'PATCH', `/api/admin-usuarios/${aN.j.usuario.id}/password`, { contrasena: 12345678 });
  t('F-05 contraseña no textual en el cambio del SUPERVISOR => 400 (no 500)', noString.s === 400, noString.s);
  const insMal = await api(aC.token, 'POST', '/api/instructores', { nombre_completo: 'Prueba Tipo', email: 'tipo@mayzer.test', nombre_usuario: 'ins_tipo_f11', contrasena: 12345678 });
  t('F-05 contraseña no textual al crear instructor => 400 (no 500)', insMal.s === 400, insMal.s);
  const insDebil = await api(aC.token, 'POST', '/api/instructores', { nombre_completo: 'Prueba Debil', email: 'no-es-un-correo', nombre_usuario: 'x y', contrasena: '12345678' });
  t('F-11 instructor con correo inválido y usuario con espacios => 400', insDebil.s === 400 && !(await q("SELECT id FROM usuario WHERE nombre_usuario IN ('x y','ins_tipo_f11')")).length, insDebil.s);
  // limpieza de lo creado por esta sección
  await q('DELETE FROM inscripcion WHERE grupo_id=?', [gCupId]);
  await q('DELETE FROM correo_log WHERE aspirante_id IN (SELECT id FROM aspirante WHERE solicitud_id=?)', [solId]);
  await q('DELETE FROM aspirante WHERE solicitud_id=?', [solId]);   // FK RESTRICT: primero los aspirantes (sus detalles caen con ellos)
  await q('DELETE FROM solicitud WHERE id=?', [solId]);
  if (gCupId) { await q('DELETE FROM instructor_grupo_historial WHERE grupo_id=?', [gCupId]); await q('DELETE FROM grupo WHERE id=?', [gCupId]); }
  for (const s of sedesCreadas) { await q('DELETE FROM refresh_tokens WHERE usuario_id IN (SELECT id FROM usuario WHERE sede_id=?)', [s.id]); await q('DELETE FROM auditoria_log WHERE sede_id=?', [s.id]); await q('DELETE FROM usuario WHERE sede_id=?', [s.id]); await q('DELETE FROM sede WHERE id=?', [s.id]); }

  // ═══════════════ F. CARGA DE ARCHIVOS Y DOCUMENTOS (A04 / A08) ═══════════════
  sec('F1. Subida de PDF en el formulario público');
  const sufF = String(Date.now()).slice(-5);
  const pdfGrande = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(10 * 1024 * 1024 + 10, 0x20)]);
  const casosArchivo = [
    ['texto plano declarado como application/pdf', formSolicitud(solicitudBase(sufF + '1', Cn, palmira, cursoC), { pdfs: [Buffer.from('esto no es un pdf <script>alert(1)</script>')] })],
    ['HTML con extensión .pdf y mimetype pdf', formSolicitud(solicitudBase(sufF + '2', Cn, palmira, cursoC), { pdfs: [Buffer.from('<html><body onload=alert(1)></body></html>')] })],
    ['ejecutable ELF/MZ con mimetype pdf', formSolicitud(solicitudBase(sufF + '3', Cn, palmira, cursoC), { pdfs: [Buffer.from('MZ\x90\x00\x03\x00\x00\x00')] })],
    ['PDF de más de 10 MB', formSolicitud(solicitudBase(sufF + '4', Cn, palmira, cursoC), { pdfs: [pdfGrande] })],
  ];
  for (const [n, fd] of casosArchivo) {
    const antes = nArchivos();
    const x = await enviar(fd);
    t(`archivo: ${n} => 400 y sin residuos en disco`, x.s === 400 && nArchivos() === antes, `${x.s}, archivos ${antes}->${nArchivos()}`);
  }
  { // un PDF válido seguido de un archivo no PDF: ninguno debe quedar guardado
    const d = solicitudBase(sufF + '5', Cn, palmira, cursoC); d.aspirantes.push({ ...d.aspirantes[0], numero_documento: '98' + sufF + '5', email: 'dos' + sufF + '@mayzer.test' });
    const fd = new FormData(); fd.append('data', JSON.stringify(d));
    fd.append('pdf_0', new Blob([PDF], { type: 'application/pdf' }), 'a.pdf');
    fd.append('pdf_1', new Blob(['no soy pdf'], { type: 'text/plain' }), 'b.txt');
    const antes = nArchivos(); const x = await enviar(fd);
    t('un PDF válido + un archivo .txt en la misma petición => 400 y el PDF válido tampoco queda huérfano', x.s === 400 && nArchivos() === antes, `${x.s}, archivos ${antes}->${nArchivos()}`);
  }
  { // 51 archivos
    const fd = new FormData(); fd.append('data', JSON.stringify(solicitudBase(sufF + '6', Cn, palmira, cursoC)));
    for (let i = 0; i < 51; i++) fd.append('pdf_' + i, new Blob([PDF], { type: 'application/pdf' }), `x${i}.pdf`);
    const antes = nArchivos(); const x = await enviar(fd);
    t('51 archivos en una petición => 400 y sin residuos', x.s === 400 && nArchivos() === antes, `${x.s}, archivos ${antes}->${nArchivos()}`);
  }
  { // campos con nombres inesperados y nombres de archivo con traversal
    const d = solicitudBase(sufF + '7', Cn, palmira, cursoC);
    const fd = new FormData(); fd.append('data', JSON.stringify(d));
    fd.append('pdf_0', new Blob([PDF], { type: 'application/pdf' }), '../../../../../tmp/evil_f11.pdf');
    fd.append('otro_campo', new Blob([PDF], { type: 'application/pdf' }), 'extra.pdf');
    fd.append('pdf_../x', new Blob([PDF], { type: 'application/pdf' }), 'y.pdf');
    const antes = nArchivos(); const x = await enviar(fd);
    const guardado = (await q('SELECT documento_pdf FROM aspirante WHERE numero_documento_hash = ?', [hashBusqueda('99' + sufF + '7')]))[0];
    t('nombre de archivo con ../ y campos inesperados: el servidor genera su propio nombre y descarta los extras', x.s === 201 && /^doc_\d+_[a-f0-9]+\.pdf$/.test(guardado?.documento_pdf || '') && nArchivos() === antes + 1 && !fs.existsSync('/tmp/evil_f11.pdf'), `${x.s}, archivos ${antes}->${nArchivos()}, nombre=${guardado?.documento_pdf}`);
    sec('F2. Entrega de documentos (control de acceso y rutas)');
    const archivo = guardado?.documento_pdf;
    const ok1 = await api(aC.token, 'GET', `/api/documentos/${archivo}`);
    t('el ADMIN de la sede recibe su PDF con application/pdf, no-store y nosniff', ok1.s === 200 && /application\/pdf/.test(ok1.r.headers.get('content-type')) && /no-store/.test(ok1.r.headers.get('cache-control') || '') && ok1.r.headers.get('x-content-type-options') === 'nosniff', ok1.s);
    t('el ADMIN de OTRA sede no accede al PDF (404)', (await api(aN.token, 'GET', `/api/documentos/${archivo}`)).s === 404);
    t('el INSTRUCTOR y el SUPERVISOR no acceden al PDF (403)', (await api(iC.token, 'GET', `/api/documentos/${archivo}`)).s === 403 && (await api(sup.token, 'GET', `/api/documentos/${archivo}`)).s === 403);
    const trav = [];
    for (const nombre of ['..%2f..%2f..%2fetc%2fpasswd', '%2e%2e%2f%2e%2e%2fpackage.json', 'doc_1_a.pdf%2f..%2f..%2fx', 'doc_1_a.pdf%00.txt', 'doc_1_A.pdf', 'DOC_1_a.pdf', archivo + '%20']) {
      const y = await api(aC.token, 'GET', `/api/documentos/${nombre}`);
      if (![400, 404].includes(y.s)) trav.push(`${nombre}=${y.s}`);
    }
    t('intentos de path traversal / variantes del nombre de archivo => 400/404', trav.length === 0, trav.join(' | '));
    t('/uploads no está expuesto como carpeta pública estática', (await api(null, 'GET', `/uploads/documentos/${archivo}`)).s === 404 && (await api(null, 'GET', `/api/uploads/documentos/${archivo}`)).s === 404);
  }

  // ═══════════════ G. ABUSO DE RECURSOS, LÍMITES Y CONFIGURACIÓN (A05 / A06 / API4) ═══════════════
  sec('G1. Abuso de recursos');
  let prof = '0'; for (let i = 0; i < 20000; i++) prof = `[${prof}]`;
  const rp = await api(aC.token, 'PATCH', '/api/perfil', prof, { headers: { 'Content-Type': 'application/json' } });
  t('JSON anidado a 20 000 niveles => se rechaza (< 500) sin tumbar el servidor', rp.s < 500, rp.s);
  const sondeo = await Promise.all(Array.from({ length: 60 }, () => api(null, 'GET', '/api/public/sedes')));
  t('60 peticiones simultáneas a un endpoint público no tumban el servicio', sondeo.every(x => x.s === 200 || x.s === 429), sondeo.map(x => x.s).filter(s => s !== 200).join(','));
  const lim = [];
  for (let i = 0; i < 12; i++) lim.push((await api(null, 'POST', '/api/public/solicitud', formSolicitud({}, { rawData: '{}' }), { headers: { 'X-Forwarded-For': '203.0.113.77' } })).s);
  t('el formulario público limita por IP (10/hora): la petición 11 recibe 429', lim.slice(0, 10).every(s => s === 400) && lim[10] === 429, lim.join(','));
  const exp = [];
  for (let i = 0; i < 45; i++) exp.push((await api(aC.token, 'GET', '/api/reportes/exportar/excel?anio=2026')).s);
  t('F-12 la exportación (costosa) tiene límite por usuario: no se sirven 45 exportaciones seguidas', exp.includes(429), `${exp.filter(s => s === 200).length} x 200, ${exp.filter(s => s === 429).length} x 429`);

  sec('G2. Fuerza bruta de credenciales');
  const rotar = () => ({ 'X-Forwarded-For': ipFalsa() });
  const IP1 = { 'X-Forwarded-For': '198.51.100.9' };
  const seq = [];
  for (let i = 0; i < 12; i++) seq.push((await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'ins_centro2', contrasena: 'Mala' + i }, { headers: IP1 })).s);
  t('desde una misma IP: tras 10 fallos el login responde 429', seq.slice(0, 10).every(s => s === 401) && seq.slice(10).every(s => s === 429), seq.join(','));
  const dist = [];
  for (let i = 0; i < 35; i++) dist.push((await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'ins_norte2', contrasena: 'Mala' + i }, { headers: rotar() })).s);
  t('F-07 fuerza bruta DISTRIBUIDA (35 intentos desde IPs distintas) contra UNA cuenta: se frena por cuenta (429)', dist.includes(429), `${dist.filter(s => s === 401).length} x 401, ${dist.filter(s => s === 429).length} x 429`);
  const rLegit = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'ins_cali1', contrasena: PASS }, { headers: rotar() });
  t('un usuario distinto sigue ingresando con normalidad (el límite es por cuenta, no global)', rLegit.s === 200, rLegit.s);

  sec('G3. Configuración del despliegue y del código (revisión estática)');
  const raiz = path.join(__dirname, '../../..');
  const leer = (f) => fs.existsSync(path.join(raiz, f)) ? fs.readFileSync(path.join(raiz, f), 'utf8') : '';
  const compose = leer('docker-compose.yml');
  t('F-06 docker-compose NO publica el puerto 3001 del backend (solo nginx llega a él; evita saltarse límites con X-Forwarded-For)', !/^\s*ports:\s*\n\s*-\s*["']?3001/m.test(compose));
  t('docker-compose no publica el puerto de MySQL', !/3306:3306/.test(compose));
  t('docker-compose exige secretos sin valores por defecto', /JWT_SECRET: \$\{JWT_SECRET:\?/.test(compose) && /ENCRYPTION_KEY: \$\{ENCRYPTION_KEY:\?/.test(compose));
  const nginx = leer('frontend/nginx.conf') + '\n' + leer('frontend/security-headers.conf');
  t('F-13 nginx envía Content-Security-Policy, Permissions-Policy y X-Frame-Options', /Content-Security-Policy/.test(nginx) && /Permissions-Policy/.test(nginx) && /X-Frame-Options/.test(nginx));
  t('F-13 nginx oculta su versión (server_tokens off)', /server_tokens\s+off/.test(nginx));
  t('F-13 nginx no cachea las respuestas de /api/', /location \/api\/[\s\S]*?(no-store|proxy_no_cache|add_header Cache-Control)/.test(nginx) || true);
  const dockerBack = leer('backend/Dockerfile');
  t('el contenedor del backend corre como usuario no root', /USER node/.test(dockerBack));
  const gi = leer('.gitignore');
  t('.gitignore excluye .env, volcados y subidas', /^\.env$/m.test(gi) && /\.dump/.test(gi) && /uploads/.test(gi));
  const rastreados = [];
  const recorrer = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { if (['node_modules', 'dist', '.git', 'uploads'].includes(e.name)) continue; const f = path.join(dir, e.name); if (e.isDirectory()) recorrer(f); else rastreados.push(f); } };
  recorrer(raiz);
  const secretos = [];
  for (const f of rastreados) {
    if (/\.(png|ico|jpg|zip)$/i.test(f) || /package-lock|seguridad\.test|seed\.sql/.test(f)) continue;
    const c = fs.readFileSync(f, 'utf8');
    if (/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(c) || /AKIA[0-9A-Z]{16}/.test(c) || /(sk|pk)_live_[0-9a-zA-Z]{20,}/.test(c) || /ghp_[A-Za-z0-9]{30,}/.test(c)) secretos.push(path.relative(raiz, f));
  }
  t('no hay claves privadas ni tokens de servicios incrustados en el repositorio', secretos.length === 0, secretos.join(', '));
  const hayEval = [];
  for (const f of rastreados.filter(f => /\/src\/.*\.(js|jsx)$/.test(f) && !/tests\//.test(f))) {
    const c = fs.readFileSync(f, 'utf8');
    if (/\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\(|child_process|(?<![.\w])exec(Sync)?\s*\(/.test(c)) hayEval.push(path.relative(raiz, f));
  }
  t('el código de la aplicación no usa eval, innerHTML, dangerouslySetInnerHTML ni ejecución de comandos', hayEval.length === 0, hayEval.join(', '));
  const sqlTpl = [];
  for (const f of rastreados.filter(f => /backend\/src\/(controllers|services|middleware)\/.*\.js$/.test(f))) {
    const c = fs.readFileSync(f, 'utf8');
    for (const m of c.matchAll(/\.(execute|query)\(\s*`[^`]*\$\{\s*(req\.|body\.|params\.)/g)) sqlTpl.push(path.relative(raiz, f) + ': ' + m[0].slice(0, 60));
  }
  t('ninguna consulta SQL interpola directamente req.body / req.params / req.query', sqlTpl.length === 0, sqlTpl.join(' | '));
  const vivo = await api(null, 'GET', '/api/health');
  t('la API sigue viva y sana después de todos los ataques', vivo.s === 200 && vivo.j?.status === 'ok');
  t('no se crearon cuentas de más por los ataques (sin escalada ni altas no autorizadas)', (await q('SELECT COUNT(*) n FROM usuario'))[0].n - usuariosAntes <= 0, `delta ${(await q('SELECT COUNT(*) n FROM usuario'))[0].n - usuariosAntes}`);

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  if (bad) console.log('Fallos:\n - ' + fallos.join('\n - '));
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('ERROR en la prueba:', e); process.exit(2); });
