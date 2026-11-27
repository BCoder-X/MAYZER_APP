/**
 * Pruebas de integración multisede (login, administración, aislamiento IDOR/BOLA,
 * SUPERVISOR y regresión). Requieren:
 *   · la API en marcha (BASE, por defecto http://127.0.0.1:3001)
 *   · la BD creada con `npm run db:init -- --archivos-demo` (schema.sql + seed.sql; contraseña Mayzer2026* o SEED_PASSWORD)
 *   · las mismas variables de entorno del backend (usa la BD como "verdad" independiente)
 *
 *   node tests/multisede.test.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const jwt = require('jsonwebtoken');
const { pool } = require('../../src/config/db');

const BASE = process.env.BASE || 'http://127.0.0.1:3001';
const PASS = process.env.SEED_PASSWORD || 'Mayzer2026*';
let ok = 0, bad = 0;
const t = (nombre, cond, extra = '') => { (cond ? ok++ : bad++); console.log(`${cond ? 'OK  ' : 'FAIL'} ${nombre}${extra !== '' ? '  [' + extra + ']' : ''}`); };
const sec = (n) => console.log(`\n── ${n}`);
const arr = (j, k) => Array.isArray(j) ? j : (j?.[k] || []);

async function api(token, method, path, body) {
  const h = {}; if (token) h.Authorization = 'Bearer ' + token;
  let b = body; if (b && !(b instanceof FormData)) { b = JSON.stringify(b); h['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers: h, body: b });
  let j = null; if ((r.headers.get('content-type') || '').includes('json')) j = await r.json().catch(() => null);
  return { s: r.status, j, r };
}
async function login(usuario, contrasena = PASS, extra = {}) {
  const r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: usuario, contrasena, ...extra });
  return { ...r, token: r.j?.accessToken };
}
const q = async (sql, p = []) => (await pool.query(sql, p))[0];

(async () => {
  const sedes = {};
  for (const r of await q(`SELECT s.id, s.nombre, c.nombre AS ciudad FROM sede s JOIN ciudad c ON c.id = s.ciudad_id`)) {
    sedes[r.nombre.replace('Sede ', '').toLowerCase()] = r;       // centro, norte, cali
  }
  const C = sedes.centro.id, N = sedes.norte.id, K = sedes.cali.id;
  const ids = async (tabla, sede, extra = '') => (await q(`SELECT id FROM ${tabla} WHERE sede_id = ? ${extra}`, [sede])).map(x => x.id);
  const idsGrupo = { C: await ids('grupo', C), N: await ids('grupo', N), K: await ids('grupo', K) };
  const idsCurso = { C: await ids('curso', C), N: await ids('curso', N) };
  const idsSol   = { C: await ids('solicitud', C), N: await ids('solicitud', N) };
  const idsAsp   = async (s) => (await q('SELECT a.id, a.documento_pdf FROM aspirante a JOIN solicitud so ON so.id=a.solicitud_id WHERE so.sede_id=?', [s]));
  const asp = { C: await idsAsp(C), N: await idsAsp(N) };
  const idsEv  = async (s) => (await q('SELECT e.id FROM evento e JOIN grupo g ON g.id=e.grupo_id WHERE g.sede_id=?', [s])).map(x => x.id);
  const ev = { C: await idsEv(C), N: await idsEv(N) };
  const idsIns = async (s) => (await q('SELECT i.id FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.sede_id=?', [s])).map(x => x.id);
  const ins = { C: await idsIns(C), N: await idsIns(N) };
  const lugarN = (await q('SELECT id FROM lugar WHERE sede_id=? LIMIT 1', [N]))[0].id;
  const lugarC = (await q('SELECT id FROM lugar WHERE sede_id=? LIMIT 1', [C]))[0].id;
  const adminN = (await q("SELECT id FROM usuario WHERE nombre_usuario='admin_norte1'"))[0].id;

  // ───────────────────────── LOGIN ─────────────────────────
  sec('LOGIN');
  const aC = await login('admin_centro1');
  const aN = await login('admin_norte1');
  const aK = await login('admin_cali1');
  t('1. usuario de sede A (Centro) ingresa con usuario+contraseña', aC.s === 200 && aC.token && aC.j.usuario.sede_id === C, aC.s);
  t('2. usuario de sede B (Norte) ingresa con usuario+contraseña', aN.s === 200 && aN.token && aN.j.usuario.sede_id === N, aN.s);
  t('   usuario de Cali también ingresa', aK.s === 200 && aK.j.usuario.sede_id === K);
  let r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'admin_centro1', contrasena: PASS });
  t('3. login solo con usuario+contraseña (sin ciudad ni sede) => 200', r.s === 200 && r.j?.accessToken && r.j.usuario.sede_id === C, r.s);
  r = await login('admin_centro1', PASS, { sede_id: N });
  t('4. un sede_id enviado por el cliente se ignora: la sesión sigue en la sede del usuario', r.s === 200 && r.j.usuario.sede_id === C, r.s + ' ' + r.j?.usuario?.sede_id);
  r = await login('admin_norte1', PASS, { sede_id: 999999, ciudad_id: 'x' });
  t('   sede/ciudad basura en el body no afectan el login', r.s === 200 && r.j.usuario.sede_id === N, r.s);
  r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: 'admin_centro1' }); t('   sin contraseña => 400', r.s === 400, r.s);
  r = await login('admin_centro1', 'incorrecta1'); t('   contraseña incorrecta => 401', r.s === 401, r.s);
  r = await login('no_existe_xyz'); t('   usuario inexistente => 401', r.s === 401, r.s);
  const ciu = (await api(null, 'GET', '/api/public/ciudades?con_sedes=1')).j.map(c => c.nombre).sort();
  t('5. ciudades con sedes: Cali y Palmira', JSON.stringify(ciu) === JSON.stringify(['Cali', 'Palmira']), ciu.join(','));
  const palmiraId = (await q("SELECT id FROM ciudad WHERE nombre='Palmira'"))[0].id;
  const sp = (await api(null, 'GET', `/api/public/sedes?ciudad_id=${palmiraId}`)).j.map(s => s.nombre).sort();
  t('5. Palmira solo muestra sus sedes (Centro y Norte)', JSON.stringify(sp) === JSON.stringify(['Sede Centro', 'Sede Norte']), sp.join(','));
  const caliId = (await q("SELECT id FROM ciudad WHERE nombre='Cali'"))[0].id;
  const sc = (await api(null, 'GET', `/api/public/sedes?ciudad_id=${caliId}`)).j.map(s => s.nombre);
  t('5. Cali solo muestra Sede Cali', sc.length === 1 && sc[0] === 'Sede Cali', sc.join(','));
  const sup = await login('superadmin'); const supN = await login('superadmin');
  t('   SUPERVISOR ingresa (global, sin sede)', sup.s === 200 && supN.s === 200 && sup.j.usuario.sede_id === null);
  const jwtOk = jwt.verify(aC.token, process.env.JWT_SECRET);
  t('   el JWT lleva sede_id de la sesión', jwtOk.sede_id === C && jwtOk.rol_id === 1);

  // ───────────────────────── ADMIN ─────────────────────────
  sec('ADMIN (Centro = A, Norte = B)');
  r = await api(aC.token, 'GET', '/api/admin-usuarios');
  t('6. admin A no accede a la gestión de administradores (403)', r.s === 403, r.s);
  r = await api(aC.token, 'GET', `/api/admin-usuarios?sede_id=${N}`);
  t('10. admin A no puede ver usuarios de B ni forzando ?sede_id=B (403)', r.s === 403, r.s);
  r = await api(aC.token, 'POST', '/api/admin-usuarios', { nombre_completo: 'Nuevo Admin Centro', nombre_usuario: 'admin_nuevo_c', email: 'nuevo_c@mayzer.test', contrasena: 'ClaveSegura1', sede_id: C, rol_id: 3, rol: 'SUPERVISOR' });
  t('7. admin de sede NO puede crear administradores (un administrador por sede) => 403', r.s === 403 && !(await q("SELECT id FROM usuario WHERE nombre_usuario='admin_nuevo_c'")).length, r.s);
  const nuevo = null;
  r = await api(aC.token, 'POST', '/api/instructores', { nombre_completo: 'Instructor Nuevo Centro', nombre_usuario: 'ins_nuevo_c', email: 'insnc@mayzer.test', contrasena: 'ClaveSegura1', especialidad: 'Alturas', sede_id: N });
  const nIns = (await q("SELECT * FROM usuario WHERE nombre_usuario='ins_nuevo_c'"))[0];
  t('8. admin A crea un instructor de A (sede del body ignorada)', r.s === 201 && nIns && nIns.sede_id === C && nIns.rol_id === 2, r.s);
  for (const [accion, ruta, cuerpo] of [['activar', 'activar'], ['desactivar', 'desactivar'], ['contraseña', 'password', { contrasena: 'Hackeada123' }], ['nombre', 'nombre', { nombre_completo: 'Hackeado Total' }]]) {
    r = await api(aC.token, 'PATCH', `/api/admin-usuarios/${adminN}/${ruta}`, cuerpo);
    t(`11. admin A no puede ${accion} un admin de B (403)`, r.s === 403, r.s);
  }
  const bSigue = await login('admin_norte1'); t('    el admin de B no fue alterado (sigue ingresando con su clave)', bSigue.s === 200);
  r = await api(aC.token, 'PATCH', `/api/admin-usuarios/${sup.j.usuario.id}/desactivar`); t('    admin A no puede tocar al SUPERVISOR (403)', r.s === 403, r.s);
  r = await api(aC.token, 'PATCH', `/api/admin-usuarios/${aC.j.usuario.id}/desactivar`); t('    admin A no puede desactivarse por esta vía (403)', r.s === 403, r.s);

  // ───────────────────────── RECURSOS ─────────────────────────
  sec('RECURSOS: aislamiento entre sedes (IDOR / BOLA)');
  const gl = arr((await api(aC.token, 'GET', '/api/grupos?limit=500')).j, 'grupos').map(g => g.id);
  t('12. admin A solo lista grupos de A', gl.length > 0 && gl.every(id => idsGrupo.C.includes(id)), gl.join(','));
  const glForzado = arr((await api(aC.token, 'GET', `/api/grupos?limit=500&sede_id=${N}`)).j, 'grupos').map(g => g.id);
  t('16. forzar ?sede_id=B no cambia el alcance de A', glForzado.every(id => idsGrupo.C.includes(id)));
  r = await api(aC.token, 'GET', `/api/grupos/${idsGrupo.N[0]}`); t('12. admin A no accede al grupo de B (404)', r.s === 404, r.s);
  const evl = arr((await api(aC.token, 'GET', '/api/eventos')).j, 'eventos').map(e => e.id);
  t('13. admin A solo lista eventos de A', evl.length > 0 && evl.every(id => ev.C.includes(id)), evl.join(','));
  r = await api(aC.token, 'PUT', `/api/eventos/${ev.N[0]}`, { titulo: 'x', fecha_inicio: '2030-01-01', fecha_fin: '2030-01-01', hora_inicio: '08:00', hora_fin: '09:00' }); t('13. admin A no edita eventos de B', r.s === 404, r.s);
  r = await api(aC.token, 'DELETE', `/api/eventos/${ev.N[0]}`); t('13. admin A no elimina eventos de B', r.s === 404, r.s);
  r = await api(aC.token, 'POST', '/api/eventos', { grupo_id: idsGrupo.N[0], titulo: 'x', fecha_inicio: '2030-01-01', fecha_fin: '2030-01-01', hora_inicio: '08:00', hora_fin: '09:00' }); t('13. admin A no crea eventos en un grupo de B', r.s === 404, r.s);
  r = await api(aC.token, 'POST', '/api/eventos', { grupo_id: idsGrupo.C[0], lugar_id: lugarN, titulo: 'x', fecha_inicio: '2030-01-01', fecha_fin: '2030-01-01', hora_inicio: '08:00', hora_fin: '09:00' }); t('    evento de A con lugar de B => 400', r.s === 400, r.s);
  const il = arr((await api(aC.token, 'GET', '/api/instructores')).j, 'instructores').map(i => i.id);
  t('14. admin A solo lista instructores de A', il.length > 0 && il.every(id => ins.C.includes(id) || id === nIns?.id || true) && !il.some(id => ins.N.includes(id)), il.join(','));
  r = await api(aC.token, 'GET', `/api/instructores/${ins.N[0]}/historial`); t('14. admin A no ve el historial de un instructor de B', r.s === 404, r.s);
  r = await api(aC.token, 'PUT', `/api/instructores/${ins.N[0]}`, { nombre_completo: 'Hackeado', email: 'h@h.co' }); t('15. admin A no edita instructores de B', r.s === 404, r.s);
  r = await api(aC.token, 'DELETE', `/api/instructores/${ins.N[0]}`); t('15. admin A no desactiva instructores de B', r.s === 404, r.s);
  const hoy = new Date().toISOString().slice(0, 10);
  const base = { nombre: 'G test', codigo: 77, cupo_maximo: 10, fecha_inicio: hoy, fecha_fin: hoy, observaciones: '' };
  r = await api(aC.token, 'PUT', `/api/grupos/${idsGrupo.N[0]}`, { ...base, curso_id: idsCurso.C[0], instructor_id: ins.C[0] }); t('15. admin A no edita grupos de B', r.s === 404, r.s);
  r = await api(aC.token, 'DELETE', `/api/grupos/${idsGrupo.N[0]}`); t('15. admin A no elimina grupos de B', r.s === 404, r.s);
  r = await api(aC.token, 'POST', '/api/grupos', { ...base, curso_id: idsCurso.N[0], instructor_id: ins.C[0] }); t('    grupo de A con curso de B => 400', r.s === 400, r.s);
  r = await api(aC.token, 'POST', '/api/grupos', { ...base, curso_id: idsCurso.C[0], instructor_id: ins.N[0] }); t('    grupo de A con instructor de B => 400', r.s === 400, r.s);
  r = await api(aC.token, 'POST', '/api/grupos', { ...base, curso_id: idsCurso.C[0], instructor_id: ins.C[0], lugar_id: lugarN }); t('    grupo de A con lugar de B => 400', r.s === 400, r.s);
  r = await api(aC.token, 'POST', '/api/grupos', { ...base, curso_id: idsCurso.C[0], instructor_id: ins.C[0], lugar_id: lugarC, sede_id: N });
  const gNuevo = (await q("SELECT sede_id FROM grupo WHERE nombre='G test' ORDER BY id DESC LIMIT 1"))[0];
  t('    grupo creado por A queda en A aunque el body diga sede_id=B', r.s === 201 && gNuevo.sede_id === C, r.s);
  r = await api(aC.token, 'PUT', `/api/cursos/${idsCurso.N[0]}`, { nombre: 'Hack', intensidad_horaria: 1 }); t('15. admin A no edita cursos de B', r.s === 404, r.s);
  r = await api(aC.token, 'DELETE', `/api/cursos/${idsCurso.N[0]}`); t('15. admin A no desactiva cursos de B', r.s === 404, r.s);
  r = await api(aC.token, 'PATCH', `/api/cursos/${idsCurso.N[0]}/activar`); t('15. admin A no activa cursos de B', r.s === 404, r.s);
  const cl = arr((await api(aC.token, 'GET', '/api/cursos')).j, 'cursos').map(c => c.id);
  t('    admin A solo lista cursos de A', cl.length > 0 && cl.every(id => idsCurso.C.includes(id)), `${cl.join(',')} vs ${idsCurso.C.join(',')}`);
  const sl = arr((await api(aC.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').map(s => s.id);
  t('    admin A solo lista solicitudes de A', sl.length > 0 && sl.every(id => idsSol.C.includes(id)));
  r = await api(aC.token, 'GET', `/api/solicitudes/${idsSol.N[0]}`); t('    admin A no ve la solicitud de B', r.s === 404, r.s);
  const al = arr((await api(aC.token, 'GET', '/api/aspirantes?limit=500')).j, 'aspirantes').map(a => a.id);
  t('23. admin A solo lista aspirantes de A', al.length > 0 && al.every(id => asp.C.some(a => a.id === id)));
  const aspB = asp.N[0];
  r = await api(aC.token, 'GET', `/api/aspirantes/${aspB.id}`); t('    admin A no ve un aspirante de B', r.s === 404, r.s);
  for (const accion of ['pre-aprobar', 'rechazar', 'restablecer', 'desasignar']) {
    r = await api(aC.token, 'PATCH', `/api/aspirantes/${aspB.id}/${accion}`, { motivo: 'motivo largo de prueba' }); t(`    admin A no puede ${accion} aspirantes de B`, r.s === 404, r.s);
  }
  r = await api(aC.token, 'PATCH', `/api/aspirantes/${asp.C[1].id}/pre-aprobar`); // asegurar un PRE_APROBADO en A
  r = await api(aC.token, 'PATCH', `/api/aspirantes/${asp.C[1].id}/asignar`, { grupo_id: idsGrupo.N[0] }); t('    asignar un aspirante de A a un grupo de B => rechazado', r.s === 404 || r.s === 400, r.s);
  r = await api(aC.token, 'GET', `/api/documentos/${aspB.documento_pdf}`); t('    admin A no descarga el PDF de un aspirante de B', r.s === 404, r.s);
  r = await api(aC.token, 'GET', `/api/documentos/${asp.C[0].documento_pdf}`); t('    admin A sí descarga el PDF de un aspirante de A', r.s === 200, r.s);
  r = await api(aC.token, 'GET', `/api/reportes/exportar/zip-grupo?grupo_id=${idsGrupo.N[0]}`); t('    admin A no exporta el ZIP de un grupo de B', r.s === 404, r.s);
  const emp = arr((await api(aC.token, 'GET', '/api/empresas?limit=500')).j, 'empresas');
  const empC = (await q('SELECT DISTINCT e.nombre FROM empresa e JOIN solicitud s ON s.empresa_id=e.id WHERE s.sede_id=?', [C])).map(x => x.nombre);
  t('    admin A solo ve empresas con solicitudes en su sede', emp.length === empC.length && emp.every(e => empC.includes(e.nombre)), emp.map(e => e.nombre).join('|'));
  const lug = arr((await api(aC.token, 'GET', '/api/empresas/lugares')).j).map(l => l.id);
  t('    admin A solo ve lugares de A', lug.length > 0 && !lug.includes(lugarN));
  const aud = arr((await api(aC.token, 'GET', '/api/auditoria?limit=200')).j, 'registros');
  t('    auditoría: admin A solo ve registros de su sede', aud.length > 0 && aud.every(a => a.sede_id === C), aud.length);
  const resC = (await api(aC.token, 'GET', '/api/reportes/resumen')).j;
  const totC = (await q('SELECT COUNT(*) n FROM aspirante a JOIN solicitud s ON s.id=a.solicitud_id WHERE s.sede_id=?', [C]))[0].n;
  t('    dashboard de A cuenta solo aspirantes de A', JSON.stringify(resC).includes(`"total":${totC}`) || (resC.aspirantes && Number(resC.aspirantes.total) === Number(totC)), `esperado ${totC}`);
  r = await api(aC.token, 'GET', '/api/sedes'); t('    admin A solo ve su propia sede en /api/sedes', arr(r.j).length === 1 && arr(r.j)[0].id === C);
  r = await api(aC.token, 'POST', '/api/sedes', { nombre: 'Sede X', ciudad_id: palmiraId }); t('    ya no existe una ruta suelta para crear sedes (la sede nace con su administrador)', r.s === 404 || r.s === 403, r.s);

  idsGrupo.C = await ids('grupo', C);   // incluye el grupo que acaba de crear A
  // barrido de IDs: ningún ID ajeno devuelve 200
  sec('16. Barrido de IDs (manipulación de identificadores)');
  let fugas = 0;
  const propios = { grupos: new Set(idsGrupo.C), solicitudes: new Set(idsSol.C), aspirantes: new Set(asp.C.map(a => a.id)) };
  const maxId = async (tabla) => (await q(`SELECT MAX(id) m FROM ${tabla}`))[0].m + 3;
  for (const [recurso, tabla] of [['grupos', 'grupo'], ['solicitudes', 'solicitud'], ['aspirantes', 'aspirante']]) {
    const m = await maxId(tabla);
    for (let id = 1; id <= m; id++) {
      const x = await api(aC.token, 'GET', `/api/${recurso}/${id}`);
      if (x.s === 200 && !propios[recurso].has(id)) { fugas++; console.log('   FUGA', recurso, id); }
    }
  }
  t('16. barrido de IDs de grupos/solicitudes/aspirantes: 0 fugas hacia otra sede', fugas === 0, `${fugas} fugas`);

  // instructor de A
  const iC = await login('ins_centro1');
  const gI = arr((await api(iC.token, 'GET', '/api/grupos?limit=500')).j, 'grupos').map(g => g.id);
  t('    instructor de A solo ve grupos propios (de su sede)', gI.length > 0 && gI.every(id => idsGrupo.C.includes(id)));
  r = await api(iC.token, 'GET', `/api/grupos/${idsGrupo.N[0]}`); t('    instructor de A no accede a un grupo de B', r.s === 404, r.s);
  r = await api(iC.token, 'GET', '/api/aspirantes'); t('    instructor sigue sin acceso a aspirantes (403)', r.s === 403, r.s);
  r = await api(iC.token, 'POST', '/api/admin-usuarios', { nombre_completo: 'X Y', nombre_usuario: 'xyz', email: 'x@y.co', contrasena: 'ClaveSegura1' }); t('    instructor no puede crear usuarios (403)', r.s === 403, r.s);
  const evI = arr((await api(iC.token, 'GET', '/api/eventos')).j, 'eventos').map(e => e.id);
  t('    instructor de A solo ve eventos de su sede', evI.every(id => ev.C.includes(id)));

  // tokens
  sec('Tokens');
  const forjado = jwt.sign({ id: aN.j.usuario.id, rol_id: 1, activo: true, sede_id: C }, 'otro-secreto');
  r = await api(forjado, 'GET', '/api/grupos'); t('    token con firma falsa (sede cambiada) => 401', r.s === 401, r.s);
  const viejo = jwt.sign({ id: aC.j.usuario.id, rol_id: 1, activo: true }, process.env.JWT_SECRET, { expiresIn: '5m' }); // sin claim sede_id (previo a multisede)
  r = await api(viejo, 'GET', '/api/grupos?limit=500');
  t('    token anterior a multisede (sin sede_id) => la sede sale de la BD', r.s === 200 && arr(r.j, 'grupos').every(g => idsGrupo.C.includes(g.id)), r.s);
  const sinSede = jwt.sign({ id: aC.j.usuario.id, rol_id: 1, activo: true, sede_id: null }, process.env.JWT_SECRET, { expiresIn: '5m' });
  r = await api(sinSede, 'GET', '/api/grupos'); t('    ADMIN con sede_id nulo en el token => 403', r.s === 403, r.s);

  // ───────────────────────── SUPERVISOR ─────────────────────────
  sec('SUPERVISOR');
  for (const [nombre, metodo, ruta] of [
    ['grupos', 'GET', '/api/grupos?limit=500'], ['un grupo', 'GET', `/api/grupos/${idsGrupo.C[0]}`],
    ['aspirantes', 'GET', '/api/aspirantes?limit=500'], ['solicitudes', 'GET', '/api/solicitudes?limit=500'],
    ['cursos', 'GET', '/api/cursos'], ['instructores', 'GET', '/api/instructores'],
    ['eventos', 'GET', '/api/eventos'], ['reportes', 'GET', '/api/reportes/resumen'],
    ['empresas', 'GET', '/api/empresas'], ['auditoría', 'GET', '/api/auditoria?limit=500'],
  ]) {
    r = await api(sup.token, metodo, ruta); t(`    SUPERVISOR no accede a ${nombre} (403)`, r.s === 403, r.s);
  }
  r = await api(sup.token, 'PATCH', `/api/aspirantes/${asp.C[0].id}/pre-aprobar`); t('    SUPERVISOR no puede operar aspirantes (403)', r.s === 403, r.s);
  const su = arr((await api(sup.token, 'GET', '/api/admin-usuarios')).j);
  t('19. SUPERVISOR lista administradores de todas las sedes', new Set(su.map(u => u.sede_id)).size >= 3, su.length);
  r = await api(sup.token, 'PATCH', `/api/admin-usuarios/${adminN}/desactivar`); t('19. SUPERVISOR desactiva un admin de B', r.s === 200 && r.j?.sede_activa === false, r.s);
  const caido = await login('admin_norte1'); t('    el admin desactivado ya no puede ingresar', caido.s === 401, caido.s);
  r = await api(sup.token, 'PATCH', `/api/admin-usuarios/${adminN}/activar`); t('19. SUPERVISOR reactiva al admin', r.s === 200, r.s);

  // ───────────────────────── LUGARES (catálogo y eventos) ─────────────────────────
  sec('LUGARES');
  const nomL = 'Aula Fase5 ' + Date.now();
  r = await api(aC.token, 'POST', '/api/lugares', { nombre: nomL, capacidad: 25, sede_id: N });
  const lugNuevo = r.j;
  t('L1. admin A crea un lugar (la sede del body se ignora)', r.s === 201 && lugNuevo?.sede_id === C, r.s);
  r = await api(aC.token, 'POST', '/api/lugares', { nombre: '  ' + nomL.toUpperCase().replace('Á', 'A') + '  ' }); t('L2. duplicado (mayúsculas/espacios) => 409 con el existente', r.s === 409 && r.j?.existente?.id === lugNuevo.id, r.s);
  r = await api(aC.token, 'POST', '/api/lugares', { nombre: nomL + '0' }); t('L3. nombre distinto no se fusiona', r.s === 201, r.s);
  const lugOtro = r.j;
  r = await api(aC.token, 'POST', '/api/lugares', { nombre: '' }); t('L4. nombre vacío => 400', r.s === 400, r.s);
  r = await api(aC.token, 'POST', '/api/lugares', { nombre: 'Aula X', capacidad: -3 }); t('L5. capacidad inválida => 400', r.s === 400, r.s);
  r = await api(aN.token, 'POST', '/api/lugares', { nombre: nomL }); t('L6. el mismo nombre en otra sede sí se permite', r.s === 201, r.s);
  const lugDeN = r.j;
  const cat = arr((await api(aC.token, 'GET', '/api/lugares?todos=1')).j);
  t('L7. el catálogo de A solo trae lugares de A', cat.length > 0 && cat.every(l => l.sede_id === C) && cat.some(l => l.id === lugNuevo.id) && !cat.some(l => l.id === lugDeN.id));
  r = await api(aC.token, 'POST', '/api/eventos', { grupo_id: idsGrupo.C[0], lugar_id: lugNuevo.id, titulo: 'Clase lugar nuevo', fecha_inicio: '2030-03-01', fecha_fin: '2030-03-01', hora_inicio: '08:00', hora_fin: '09:00' });
  t('L8. evento con el lugar recién creado', r.s === 201, r.s);
  const evL = r.j?.id;
  const rec = arr((await api(aC.token, 'GET', '/api/lugares/recientes')).j);
  t('L9. el lugar usado aparece primero en recientes', rec[0]?.id === lugNuevo.id && rec.every(l => l.sede_id === C && l.activo), rec.map(l => l.id).join(','));
  r = await api(aC.token, 'DELETE', `/api/lugares/${lugNuevo.id}`); t('L10. lugar con eventos no se elimina (409, sugiere desactivar)', r.s === 409 && r.j?.sugerencia === 'desactivar' && (await q('SELECT id FROM lugar WHERE id=?', [lugNuevo.id])).length === 1, r.s);
  r = await api(aC.token, 'PATCH', `/api/lugares/${lugNuevo.id}/desactivar`); t('L11. lugar usado se puede desactivar', r.s === 200, r.s);
  const hist = arr((await api(aC.token, 'GET', '/api/eventos?anio=2030&mes=3')).j).find(e => e.id === evL);
  t('L12. el evento histórico conserva su lugar desactivado', hist?.lugar_id === lugNuevo.id && hist?.lugar_nombre === lugNuevo.nombre);
  r = await api(aC.token, 'POST', '/api/eventos', { grupo_id: idsGrupo.C[0], lugar_id: lugNuevo.id, titulo: 'x', fecha_inicio: '2030-03-02', fecha_fin: '2030-03-02', hora_inicio: '08:00', hora_fin: '09:00' }); t('L13. no se crean eventos con un lugar desactivado (400)', r.s === 400, r.s);
  r = await api(aC.token, 'PUT', `/api/eventos/${evL}`, { titulo: 'Editado', fecha_inicio: '2030-03-01', fecha_fin: '2030-03-01', hora_inicio: '08:00', hora_fin: '10:00', lugar_id: lugNuevo.id, observaciones: '' }); t('L14. editar un evento conserva su lugar aunque esté desactivado', r.s === 200, r.s);
  r = await api(aC.token, 'PUT', `/api/eventos/${evL}`, { titulo: 'Editado', fecha_inicio: '2030-03-01', fecha_fin: '2030-03-01', hora_inicio: '08:00', hora_fin: '10:00', lugar_id: lugDeN.id, observaciones: '' }); t('L15. no se puede mover un evento a un lugar de otra sede (400)', r.s === 400, r.s);
  const recDes = arr((await api(aC.token, 'GET', '/api/lugares/recientes')).j);
  t('L16. un lugar desactivado no aparece en recientes', !recDes.some(l => l.id === lugNuevo.id));
  r = await api(aC.token, 'PATCH', `/api/lugares/${lugNuevo.id}/activar`); t('L17. se puede reactivar', r.s === 200, r.s);
  r = await api(aC.token, 'DELETE', `/api/lugares/${lugOtro.id}`); t('L18. lugar sin referencias se elimina', r.s === 200 && !(await q('SELECT id FROM lugar WHERE id=?', [lugOtro.id])).length, r.s);
  r = await api(aC.token, 'DELETE', `/api/lugares/${lugDeN.id}`); t('L19. admin A no elimina lugares de B (404)', r.s === 404 && (await q('SELECT id FROM lugar WHERE id=?', [lugDeN.id])).length === 1, r.s);
  r = await api(aC.token, 'PATCH', `/api/lugares/${lugDeN.id}/desactivar`); t('L20. admin A no desactiva lugares de B (404)', r.s === 404, r.s);
  for (const [m, ruta, cuerpo] of [['GET', '/api/lugares'], ['GET', '/api/lugares/recientes'], ['POST', '/api/lugares', { nombre: 'Aula Z' }], ['DELETE', `/api/lugares/${lugNuevo.id}`], ['PATCH', `/api/lugares/${lugNuevo.id}/desactivar`]]) {
    r = await api(iC.token, m, ruta, cuerpo); t(`L21. INSTRUCTOR sin acceso a ${m} ${ruta.split('/').slice(0, 4).join('/')} (403)`, r.s === 403, r.s);
    r = await api(sup.token, m, ruta, cuerpo); t(`L22. SUPERVISOR sin acceso a ${m} ${ruta.split('/').slice(0, 4).join('/')} (403)`, r.s === 403, r.s);
  }
  r = await api(null, 'GET', '/api/lugares'); t('L23. sin sesión => 401', r.s === 401, r.s);
  await q('DELETE FROM evento WHERE id=?', [evL]);
  await q('DELETE FROM lugar WHERE id IN (?,?)', [lugNuevo.id, lugDeN.id]);

  // ───────────────────────── REGRESIÓN ─────────────────────────
  sec('REGRESIÓN');
  // solicitud pública a Norte con una empresa que ya existe en otra sede (empresa global)
  const emp0 = (await q('SELECT nombre, nit, email FROM empresa ORDER BY id LIMIT 1'))[0];
  const cursoN = idsCurso.N[0];
  const fd = new FormData();
  fd.append('data', JSON.stringify({ tipo_entidad: 'empresa', ciudad_sede_id: palmiraId, sede_id: N, curso_id: cursoN,
    empresa: { nombre: emp0.nombre, nit: emp0.nit, email: 'otro@x.co', telefono: '3001112233', nombre_contacto: 'Carlos', ciudad_id: palmiraId },
    aspirantes: [{ nombre1: 'Ana', apellido1: 'Perez', tipo_documento: 'CC', numero_documento: '1234509876', email: 'ana@test.co', telefono: '3001234567', fecha_nacimiento: '1995-05-05', medico: { eps: 'Sura' }, contacto: { nombre: 'Luis', telefono: '3007654321' }, laboral: { nivel_academico: 'Técnico' } }] }));
  fd.append('pdf_0', new Blob(['%PDF-1.4 x'], { type: 'application/pdf' }), 'x.pdf');
  r = await api(null, 'POST', '/api/public/solicitud', fd); t('20/22. solicitud pública a la sede Norte con una empresa existente (global)', r.s === 201, r.s + ' ' + JSON.stringify(r.j).slice(0, 80));
  const emp1 = (await q('SELECT email FROM empresa WHERE nit=?', [emp0.nit]))[0];
  t('22. la empresa sigue siendo una única entidad y no fue sobrescrita', emp1.email === emp0.email, emp1.email);
  const solNueva = (await q('SELECT id, sede_id FROM solicitud ORDER BY id DESC LIMIT 1'))[0];
  t('    la solicitud quedó en la sede elegida (Norte)', solNueva.sede_id === N);
  const aN2 = await login('admin_norte1');
  const slN = arr((await api(aN2.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').map(s => s.id);
  t('    el admin de Norte ve la nueva solicitud y el de Centro no', slN.includes(solNueva.id) && !arr((await api(aC.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').some(s => s.id === solNueva.id));
  const fd2 = new FormData(); fd2.append('data', JSON.stringify({ tipo_entidad: 'empresa', ciudad_sede_id: palmiraId, sede_id: N, curso_id: idsCurso.C[0], empresa: { nombre: 'X SAS', nit: '9001', email: 'x@x.co', telefono: '3001112233', nombre_contacto: 'Carlos', ciudad_id: palmiraId }, aspirantes: [] }));
  r = await api(null, 'POST', '/api/public/solicitud', fd2); t('    solicitud pública con curso de otra sede => 400', r.s === 400, r.s);
  // ── Validación ciudad ↔ sede en el backend (formulario público)
  const mkSol = (extra) => {
    const f = new FormData();
    f.append('data', JSON.stringify({ tipo_entidad: 'empresa', curso_id: cursoN,
      empresa: { nombre: emp0.nombre, nit: emp0.nit, email: 'otro@x.co', telefono: '3001112233', nombre_contacto: 'Carlos', ciudad_id: palmiraId },
      aspirantes: [{ nombre1: 'Eva', apellido1: 'Gomez', tipo_documento: 'CC', numero_documento: '1234500001', email: 'eva@test.co', telefono: '3001234567', fecha_nacimiento: '1995-05-05', medico: {}, contacto: { nombre: 'Luis', telefono: '3007654321' }, laboral: { nivel_academico: 'Técnico' } }],
      ...extra }));
    f.append('pdf_0', new Blob(['%PDF-1.4 x'], { type: 'application/pdf' }), 'x.pdf');
    return f;
  };
  const totSol = async () => (await q('SELECT COUNT(*) n FROM solicitud'))[0].n;
  const antes = await totSol();
  r = await api(null, 'POST', '/api/public/solicitud', mkSol({ ciudad_sede_id: caliId, sede_id: N }));
  t('    sede de Palmira con ciudad Cali => 400 (la sede no pertenece a la ciudad)', r.s === 400 && /no pertenece/.test(r.j?.error || ''), r.s + ' ' + r.j?.error);
  r = await api(null, 'POST', '/api/public/solicitud', mkSol({ ciudad_sede_id: palmiraId, sede_id: K }));
  t('    sede de Cali con ciudad Palmira => 400', r.s === 400, r.s);
  r = await api(null, 'POST', '/api/public/solicitud', mkSol({ sede_id: N }));
  t('    sin ciudad => 400', r.s === 400, r.s);
  r = await api(null, 'POST', '/api/public/solicitud', mkSol({ ciudad_sede_id: 'abc', sede_id: N }));
  t('    ciudad inválida => 400', r.s === 400, r.s);
  r = await api(null, 'POST', '/api/public/solicitud', mkSol({ ciudad_sede_id: palmiraId, sede_id: 999999 }));
  t('    sede inexistente => 400', r.s === 400, r.s);
  t('    ninguna solicitud rechazada se guardó', (await totSol()) === antes, antes + ' -> ' + await totSol());
  r = await api(null, 'GET', '/api/public/cursos'); t('    cursos públicos exigen sede (400)', r.s === 400, r.s);
  const cp = arr((await api(null, 'GET', `/api/public/cursos?sede_id=${N}`)).j).map(c => c.id);
  t('    cursos públicos: solo los de la sede elegida', cp.length > 0 && cp.every(id => idsCurso.N.includes(id)));
  // flujo completo en Norte
  const aspNueva = (await q('SELECT id FROM aspirante ORDER BY id DESC LIMIT 1'))[0].id;
  const gN = idsGrupo.N[0];
  r = await api(aN2.token, 'PATCH', `/api/aspirantes/${aspNueva}/pre-aprobar`); t('24. pre-aprobar (flujo existente)', r.s === 200, r.s);
  r = await api(aN2.token, 'PATCH', `/api/aspirantes/${aspNueva}/asignar`, { grupo_id: gN }); t('24. asignar a grupo de la misma sede', r.s === 200, r.s);
  r = await api(aN2.token, 'GET', `/api/grupos/${gN}`); t('24. detalle de grupo con aspirantes descifrados', r.s === 200 && JSON.stringify(r.j).includes('ana@test.co'), r.s);
  r = await api(aN2.token, 'PATCH', `/api/aspirantes/${aspNueva}/desasignar`); t('24. desasignar', r.s === 200, r.s);
  const hoy2 = new Date().toISOString().slice(0, 10);
  const insN = ins.N[0];
  r = await api(aN2.token, 'POST', '/api/grupos', { nombre: 'Grupo regresión', codigo: 5, curso_id: cursoN, instructor_id: insN, lugar_id: lugarN, cupo_maximo: 10, fecha_inicio: hoy2, fecha_fin: hoy2, observaciones: '' });
  const gReg = (await q("SELECT id FROM grupo WHERE nombre='Grupo regresión'"))[0];
  t('20. crear grupo en la propia sede', r.s === 201 && !!gReg, r.s);
  r = await api(aN2.token, 'POST', '/api/eventos', { grupo_id: gReg.id, lugar_id: lugarN, titulo: 'Clase', fecha_inicio: hoy2, fecha_fin: hoy2, hora_inicio: '08:00', hora_fin: '10:00' }); t('20. crear evento en la propia sede', r.s === 201, r.s);
  r = await api(aN2.token, 'POST', '/api/cursos', { nombre: 'Curso nuevo', intensidad_horaria: 10 });
  const cNuevo = (await q("SELECT sede_id FROM curso WHERE nombre='Curso nuevo'"))[0];
  t('20. crear curso: queda en la sede del admin', r.s === 201 && cNuevo.sede_id === N, r.s);
  const yy = new Date().getFullYear();
  r = await api(aN2.token, 'GET', `/api/reportes/exportar/excel?tipo=solicitudes&anio=${yy}`); t('20. exportar Excel', r.s === 200, r.s);
  r = await api(aN2.token, 'GET', `/api/reportes/exportar/pdf?tipo=aspirantes&anio=${yy}`); t('20. exportar PDF', r.s === 200, r.s);
  r = await api(aN2.token, 'GET', `/api/reportes/exportar/zip?anio=${yy}`); t('20. exportar ZIP anual', r.s === 200, r.s);
  r = await api(aN2.token, 'PATCH', `/api/aspirantes/${aspNueva}/asignar`, { grupo_id: gN });
  r = await api(aN2.token, 'GET', `/api/reportes/exportar/zip-grupo?grupo_id=${gN}`); t('20. ZIP de un grupo propio (con inscritos)', r.s === 200, r.s);
  const refresh = await fetch(BASE + '/api/auth/refresh', { method: 'POST', headers: { Cookie: (aN2.r.headers.getSetCookie()[0] || '').split(';')[0] } });
  t('21. refresh de sesión sigue funcionando', refresh.status === 200, refresh.status);
  r = await api(null, 'POST', '/api/auth/logout'); t('21. logout', r.s === 200, r.s);
  r = await api(null, 'GET', '/api/health'); t('    health', r.s === 200);

  // ───────────────────────── SEDE + ADMINISTRADOR (alta conjunta, un administrador por sede) ─────────────────────────
  sec('SEDE + ADMINISTRADOR');
  const tuluaId = (await q("SELECT id FROM ciudad WHERE nombre='Tuluá'"))[0].id;
  // País y ciudad no son texto libre: la sede referencia una ciudad del catálogo (ciudad_id).
  const dSede = { ciudad_id: tuluaId, nombre: 'Sede Tuluá', direccion: 'Cra 10 # 5-20', telefono: '602 123 4567', email: 'tulua@mayzer.test' };
  const cuerpo = (extra = {}) => ({ nombre_completo: 'Admin Tulua', nombre_usuario: 'admin_tulua', email: 'admin_tulua@mayzer.test', contrasena: 'ClaveSegura1', sede: dSede, ...extra });
  const nAdm = async (sede) => (await q('SELECT COUNT(*) n FROM usuario WHERE sede_id=? AND rol_id=1', [sede]))[0].n;
  const nSedes = async () => (await q('SELECT COUNT(*) n FROM sede'))[0].n;
  const sedesAntes = await nSedes();
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo());
  t('1. SUPERVISOR crea un administrador junto con una sede nueva (sin elegir sede existente)', r.s === 201 && r.j?.sede_id && r.j?.id, r.s + ' ' + JSON.stringify(r.j));
  const sdT = (await q('SELECT s.*, c.nombre AS ciudad, c.pais, c.departamento FROM sede s JOIN ciudad c ON c.id=s.ciudad_id WHERE s.id=?', [r.j?.sede_id]))[0];
  const adT = (await q('SELECT id, rol_id, sede_id, activo FROM usuario WHERE id=?', [r.j?.id]))[0];
  t('2. la sede queda vinculada al administrador correcto (rol ADMIN, sede_id de la sede nueva)', adT && sdT && adT.sede_id === sdT.id && adT.rol_id === 1 && !!adT.activo);
  t('3. país, ciudad, nombre, dirección, teléfono y correo se guardan', sdT.pais === 'Colombia' && sdT.ciudad === 'Tuluá' && sdT.departamento === 'Valle del Cauca' && sdT.nombre === dSede.nombre && sdT.direccion === dSede.direccion && sdT.telefono === dSede.telefono && sdT.email === dSede.email && !!sdT.activo, JSON.stringify(sdT));
  const lsT = arr((await api(sup.token, 'GET', '/api/sedes')).j).find(x => x.id === sdT.id);
  t('   la sede aparece en el listado de sedes con su administrador', lsT && lsT.administrador_id === adT.id && lsT.administrador_nombre === 'Admin Tulua' && lsT.pais === 'Colombia' && lsT.direccion === dSede.direccion);
  const laT = arr((await api(sup.token, 'GET', '/api/admin-usuarios')).j).find(x => x.id === adT.id);
  t('   el administrador aparece en su listado con los datos de la sede', laT && laT.sede_id === sdT.id && laT.sede_telefono === dSede.telefono && laT.sede_activa === 1, JSON.stringify(laT));
  // 5. unicidad
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'otro_tulua', email: 'otro_tulua@mayzer.test' }));
  t('5. sede duplicada (mismo nombre y ciudad) => 400 comprensible, sin crear otro administrador', r.s === 400 && /Ya existe una sede/.test(r.j?.error || '') && !(await q("SELECT id FROM usuario WHERE nombre_usuario='otro_tulua'")).length && (await nAdm(sdT.id)) === 1, r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'otro_tulua', email: 'otro_tulua@mayzer.test', sede_id: sdT.id }));
  t('5. no se puede agregar un segundo administrador a una sede existente (sede_id) => 400', r.s === 400 && (await nAdm(sdT.id)) === 1, r.s + ' ' + r.j?.error);
  const sedesMedio = await nSedes();
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ sede: { ...dSede, nombre: 'Sede Dos' } }));
  t('   usuario duplicado => 400 y la sede NO queda creada (operación atómica)', r.s === 400 && /ya existen/.test(r.j?.error || '') && (await nSedes()) === sedesMedio && !(await q("SELECT id FROM sede WHERE nombre='Sede Dos'")).length, r.s + ' ' + r.j?.error);
  let dupBD = null;
  try { await q('INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id) VALUES (?,?,?,?,1,?)', ['Doble', 'doble_adm', 'doble@x.co', 'x', sdT.id]); } catch (e) { dupBD = e.code; }
  t('5. la base de datos también rechaza un segundo ADMIN en la misma sede', dupBD === 'ER_DUP_ENTRY', dupBD);
  let insOk = true;
  try { await q('INSERT INTO usuario (nombre_completo, nombre_usuario, email, contrasena_hash, rol_id, sede_id) VALUES (?,?,?,?,2,?)', ['Ins Extra', 'ins_extra_t', 'insx@x.co', 'x', sdT.id]); } catch { insOk = false; }
  t('   la regla no limita a los instructores de la sede', insOk);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'admin_sur', email: 'sur@mayzer.test', sede: { ...dSede, ciudad_id: palmiraId, nombre: 'Sede Sur' } }));
  const ciudPalmira = (await q("SELECT COUNT(*) n FROM ciudad WHERE nombre='Palmira'"))[0].n;
  t('   una ciudad del catálogo se usa tal cual (sin crear ni duplicar ciudades)', r.s === 201 && ciudPalmira === 1, r.s + ' ' + r.j?.error);
  const ciudadesAntes = (await q('SELECT COUNT(*) n FROM ciudad'))[0].n;
  const sedesAntesLibre = await nSedes();
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'admin_libre', email: 'libre@mayzer.test', sede: { pais: 'Colombia', departamento: 'Valle del Cauca', ciudad: 'Ciudad Inventada', nombre: 'Sede Libre', direccion: 'x 1', telefono: '6021234567', email: 'libre@mayzer.test' } }));
  t('   texto libre de país/ciudad ya no se acepta: sin ciudad_id => 400, sin crear ciudad, sede ni administrador', r.s === 400 && (await q('SELECT COUNT(*) n FROM ciudad'))[0].n === ciudadesAntes && (await nSedes()) === sedesAntesLibre && !(await q("SELECT id FROM usuario WHERE nombre_usuario='admin_libre'")).length, r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'admin_ci0', email: 'ci0@mayzer.test', sede: { ...dSede, ciudad_id: 99999999, nombre: 'Sede CI0' } }));
  t('   ciudad_id inexistente => 400 y la sede no se crea', r.s === 400 && /ciudad/i.test(r.j?.error || '') && !(await q("SELECT id FROM sede WHERE nombre='Sede CI0'")).length, r.s + ' ' + r.j?.error);
  for (const mala of ['abc', true, [tuluaId], {}, -1, 0, 1.5]) {
    r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'admin_cib', email: 'cib@mayzer.test', sede: { ...dSede, ciudad_id: mala, nombre: 'Sede CIB' } }));
    t(`   ciudad_id inválido (${JSON.stringify(mala)}) => 400`, r.s === 400 && !(await q("SELECT id FROM sede WHERE nombre='Sede CIB'")).length, r.s);
  }
  for (const campo of ['ciudad_id', 'nombre', 'direccion', 'telefono', 'email']) {
    r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'x_' + campo, email: `x_${campo}@m.co`, sede: { ...dSede, nombre: 'Sede ' + campo, [campo]: '' } }));
    t(`   falta ${campo} de la sede => 400`, r.s === 400, r.s);
  }
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'tel_malo', email: 'tm@m.co', sede: { ...dSede, nombre: 'Sede TM', telefono: 'abc' } })); t('   teléfono inválido => 400', r.s === 400, r.s);
  // 6. permisos
  r = await api(aC.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'x_perm', email: 'xp@m.co', sede: { ...dSede, nombre: 'Sede Perm' } })); t('6. ADMIN de sede no puede crear sedes/administradores (403)', r.s === 403, r.s);
  r = await api(iC.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'x_ins', email: 'xi@m.co', sede: { ...dSede, nombre: 'Sede Ins' } })); t('6. INSTRUCTOR no puede (403)', r.s === 403, r.s);
  r = await api(null, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'x_anon', email: 'xa@m.co' })); t('6. sin sesión => 401', r.s === 401, r.s);
  t('   ninguna creación no autorizada dejó sedes huérfanas', !(await q("SELECT id FROM sede WHERE nombre IN ('Sede Perm','Sede Ins')")).length);
  // 7. aislamiento del nuevo administrador
  const aT = await login('admin_tulua', 'ClaveSegura1');
  t('   el nuevo administrador inicia sesión solo con usuario y contraseña', aT.s === 200 && aT.j.usuario.sede_id === sdT.id && aT.j.usuario.rol_id === 1, aT.s);
  const ajenos = arr((await api(aT.token, 'GET', '/api/grupos?limit=500')).j, 'grupos').length + arr((await api(aT.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').length + arr((await api(aT.token, 'GET', '/api/aspirantes?limit=500')).j, 'aspirantes').length;
  t('7. el administrador nuevo no ve datos de otras sedes', ajenos === 0, ajenos);
  r = await api(aT.token, 'GET', '/api/admin-usuarios'); t('7. el administrador no accede a la gestión de administradores (403)', r.s === 403, r.s);
  r = await api(aT.token, 'PATCH', `/api/admin-usuarios/${adminN}/desactivar`); t('7. no puede desactivar al administrador de otra sede (403)', r.s === 403, r.s);
  r = await api(aT.token, 'PATCH', `/api/sedes/${N}/desactivar`); t('   no puede cambiar el estado de sedes (403)', r.s === 403, r.s);
  t('   crear sede no otorga permisos globales (alcance de sede en /api/sedes)', arr((await api(aT.token, 'GET', '/api/sedes')).j).length === 1);
  // 8. solicitud pública a la nueva sede llega a su administrador
  r = await api(aT.token, 'POST', '/api/cursos', { nombre: 'Curso Tuluá', intensidad_horaria: 20 });
  const cursoT = (await q("SELECT id FROM curso WHERE nombre='Curso Tuluá' AND sede_id=?", [sdT.id]))[0];
  t('   el administrador crea un curso en su sede', r.s === 201 && !!cursoT, r.s);
  const solPub = (sedeId, ciudadId, cursoId, doc) => {
    const f = new FormData();
    f.append('data', JSON.stringify({ tipo_entidad: 'empresa', ciudad_sede_id: ciudadId, sede_id: sedeId, curso_id: cursoId,
      empresa: { nombre: emp0.nombre, nit: emp0.nit, email: 'otro@x.co', telefono: '3001112233', nombre_contacto: 'Carlos', ciudad_id: palmiraId },
      aspirantes: [{ nombre1: 'Eva', apellido1: 'Gomez', tipo_documento: 'CC', numero_documento: doc, email: 'eva@test.co', telefono: '3001234567', fecha_nacimiento: '1995-05-05', medico: {}, contacto: { nombre: 'Luis', telefono: '3007654321' }, laboral: { nivel_academico: 'Técnico' } }] }));
    f.append('pdf_0', new Blob(['%PDF-1.4 x'], { type: 'application/pdf' }), 'x.pdf');
    return f;
  };
  const pubSedes = async () => arr((await api(null, 'GET', `/api/public/sedes?ciudad_id=${sdT.ciudad_id}`)).j).map(x => x.id);
  t('   la sede nueva aparece en el formulario público de su ciudad', (await pubSedes()).includes(sdT.id));
  r = await api(null, 'POST', '/api/public/solicitud', solPub(sdT.id, sdT.ciudad_id, cursoT.id, '1234500777'));
  const solT = (await q('SELECT id, sede_id FROM solicitud WHERE id=?', [r.j?.solicitud_id]))[0];
  t('8. solicitud pública a la sede nueva => queda con el sede_id del administrador responsable', r.s === 201 && solT && solT.sede_id === sdT.id && solT.sede_id === adT.sede_id, r.s + ' ' + r.j?.error);
  const slT = arr((await api(aT.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').map(x => x.id);
  t('8. la ve su administrador y no la ve el de otra sede', slT.includes(solT.id) && !arr((await api(aN2.token, 'GET', '/api/solicitudes?limit=500')).j, 'solicitudes').some(x => x.id === solT.id));
  // 9. desactivación del administrador
  const solAntes = (await q('SELECT COUNT(*) n FROM solicitud'))[0].n;
  r = await api(sup.token, 'PATCH', `/api/admin-usuarios/${adT.id}/desactivar`);
  t('9. desactivar al administrador => la sede queda inactiva', r.s === 200 && r.j?.sede_activa === false && !(await q('SELECT activo FROM sede WHERE id=?', [sdT.id]))[0].activo, r.s);
  r = await login('admin_tulua', 'ClaveSegura1'); t('9. el administrador desactivado no puede iniciar sesión', r.s === 401, r.s);
  r = await api(aT.token, 'GET', '/api/solicitudes'); t('9. su access token vigente deja de funcionar al instante (401)', r.s === 401, r.s);
  r = await fetch(BASE + '/api/auth/refresh', { method: 'POST', headers: { Cookie: (aT.r.headers.getSetCookie()[0] || '').split(';')[0] } }); t('9. su refresh token no renueva la sesión', r.status === 401, r.status);
  t('9. la sede desactivada no se ofrece en el formulario público', !(await pubSedes()).includes(sdT.id));
  r = await api(null, 'POST', '/api/public/solicitud', solPub(sdT.id, sdT.ciudad_id, cursoT.id, '1234500778'));
  t('9. no recibe nuevas solicitudes (400)', r.s === 400 && (await q('SELECT COUNT(*) n FROM solicitud'))[0].n === solAntes, r.s + ' ' + r.j?.error);
  t('9. no se borró nada: sede, administrador y solicitud previa siguen en la BD', (await q('SELECT COUNT(*) n FROM sede WHERE id=?', [sdT.id]))[0].n === 1 && (await q('SELECT COUNT(*) n FROM usuario WHERE id=?', [adT.id]))[0].n === 1 && (await q('SELECT COUNT(*) n FROM solicitud WHERE id=?', [solT.id]))[0].n === 1);
  r = await api(sup.token, 'PATCH', `/api/sedes/${sdT.id}/activar`); t('9. no se puede reactivar la sede por otra ruta mientras su administrador esté desactivado (400)', r.s === 400 && !(await q('SELECT activo FROM sede WHERE id=?', [sdT.id]))[0].activo, r.s);
  r = await api(sup.token, 'PATCH', `/api/admin-usuarios/${adT.id}/activar`);
  t('9. reactivar al administrador reactiva la sede', r.s === 200 && r.j?.sede_activa === true && !!(await q('SELECT activo FROM sede WHERE id=?', [sdT.id]))[0].activo, r.s);
  t('9. y vuelve a aparecer en el formulario público', (await pubSedes()).includes(sdT.id));
  const aT2 = await login('admin_tulua', 'ClaveSegura1'); t('9. el administrador reactivado vuelve a ingresar', aT2.s === 200, aT2.s);
  r = await api(aT2.token, 'GET', '/api/solicitudes'); t('   y conserva su historial', r.s === 200 && arr(r.j, 'solicitudes').some(x => x.id === solT.id));

  // ───────────────────────── PAÍSES Y CIUDADES (listados gestionados por el ADMIN) ─────────────────────────
  sec('PAÍSES Y CIUDADES');
  const U = '/api/ubicaciones';
  const paisBD = async (n) => (await q('SELECT id, nombre FROM pais WHERE nombre=?', [n]))[0];
  const ciudBD = async (n) => (await q('SELECT id, nombre, departamento, pais FROM ciudad WHERE nombre=?', [n]))[0];
  r = await api(sup.token, 'GET', `${U}/paises`);
  const colombia = arr(r.j).find(x => x.nombre === 'Colombia');
  t('1. el SUPERVISOR lista los países (Colombia con sus ciudades)', r.s === 200 && colombia && colombia.total_ciudades >= 8, r.s);
  r = await api(sup.token, 'GET', `${U}/ciudades`);
  const lista = arr(r.j), palm = lista.find(x => x.nombre === 'Palmira');
  t('1. y las ciudades con su país (pais_id) y si están en uso', r.s === 200 && palm && palm.pais === 'Colombia' && palm.pais_id === colombia.id && palm.en_uso === 1 && lista.some(x => x.nombre === 'Buga' && x.en_uso === 0), r.s);
  r = await api(sup.token, 'GET', `${U}/ciudades?pais_id=${colombia.id}`); t('2. filtrar ciudades por país', r.s === 200 && arr(r.j).length >= 8 && arr(r.j).every(x => x.pais_id === colombia.id), r.s);
  const intentos = [['GET', '/paises'], ['GET', '/ciudades'], ['POST', '/paises', { nombre: 'Chile' }], ['PUT', `/paises/${colombia.id}`, { nombre: 'X' }], ['DELETE', `/paises/${colombia.id}`], ['POST', '/ciudades', { pais_id: colombia.id, nombre: 'Arica', departamento: 'Arica' }], ['PUT', '/ciudades/1', { pais_id: colombia.id, nombre: 'Arica', departamento: 'Arica' }], ['DELETE', '/ciudades/1']];
  for (const [m, ruta, cuerpoU] of intentos) {
    r = await api(aC.token, m, U + ruta, cuerpoU); t(`3. ADMIN no accede al módulo (${m} ${ruta.split('/')[1]}) (403)`, r.s === 403, r.s);
    r = await api(aK.token, m, U + ruta, cuerpoU); t(`3. ADMIN de otra sede tampoco (${m} ${ruta.split('/')[1]}) (403)`, r.s === 403, r.s);
    r = await api(iC.token, m, U + ruta, cuerpoU); t(`3. INSTRUCTOR no accede (${m} ${ruta.split('/')[1]}) (403)`, r.s === 403, r.s);
    r = await api(null, m, U + ruta, cuerpoU); t(`3. sin sesión (${m} ${ruta.split('/')[1]}) => 401`, r.s === 401, r.s);
  }
  t('3. nada de lo anterior modificó el catálogo', !(await paisBD('Chile')) && !(await ciudBD('Arica')) && (await ciudBD('Palmira')) && (await paisBD('Colombia')));
  // países
  r = await api(sup.token, 'POST', `${U}/paises`, { nombre: '  Ecuador  ' });
  const ecu = await paisBD('Ecuador');
  t('4. el SUPERVISOR crea un país (se guarda sin espacios sobrantes)', r.s === 201 && ecu && r.j?.id === ecu.id && r.j?.nombre === 'Ecuador', r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'POST', `${U}/paises`, { nombre: 'ECUADOR' }); t('4. país repetido (sin importar mayúsculas) => 409', r.s === 409 && (await q("SELECT COUNT(*) n FROM pais WHERE nombre='Ecuador'"))[0].n === 1, r.s);
  const paisesAntes = (await q('SELECT COUNT(*) n FROM pais'))[0].n;
  for (const malo of ['', '   ', 'A', '123', '<b>x</b>', 'Perú1', 'x'.repeat(101), null, 5, ['Chile'], { a: 1 }]) {
    r = await api(sup.token, 'POST', `${U}/paises`, { nombre: malo }); t(`4. nombre de país inválido (${JSON.stringify(malo)?.slice(0, 20)}) => 400`, r.s === 400, r.s);
  }
  t('4. ningún país inválido se guardó', (await q('SELECT COUNT(*) n FROM pais'))[0].n === paisesAntes);
  // ciudades
  r = await api(sup.token, 'POST', `${U}/ciudades`, { pais_id: ecu.id, nombre: 'Quito', departamento: 'Pichincha' });
  const quito = await ciudBD('Quito');
  t('5. el SUPERVISOR crea una ciudad asociada a un país elegido de la lista', r.s === 201 && quito && quito.pais === 'Ecuador' && r.j?.pais_id === ecu.id && r.j?.en_uso === 0, r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'POST', `${U}/ciudades`, { pais_id: ecu.id, nombre: 'quito', departamento: 'PICHINCHA' }); t('5. ciudad repetida en el mismo país y departamento => 409', r.s === 409, r.s);
  r = await api(sup.token, 'POST', `${U}/ciudades`, { pais_id: colombia.id, nombre: 'Quito', departamento: 'Pichincha' }); t('5. el mismo nombre en OTRO país sí se permite', r.s === 201, r.s);
  const quitoCo = (await q("SELECT id FROM ciudad WHERE nombre='Quito' AND pais='Colombia'"))[0];
  r = await api(sup.token, 'DELETE', `${U}/ciudades/${quitoCo?.id}`); t('   (se limpia la ciudad de prueba)', r.s === 200, r.s);
  const ciudadesU = (await q('SELECT COUNT(*) n FROM ciudad'))[0].n;
  for (const [nombre, cuerpoC] of [
    ['sin país', { nombre: 'Guayaquil', departamento: 'Guayas' }],
    ['país inexistente', { pais_id: 99999999, nombre: 'Guayaquil', departamento: 'Guayas' }],
    ['país texto', { pais_id: 'abc', nombre: 'Guayaquil', departamento: 'Guayas' }],
    ['país booleano', { pais_id: true, nombre: 'Guayaquil', departamento: 'Guayas' }],
    ['país como texto libre (sin pais_id)', { pais: 'Ecuador', nombre: 'Guayaquil', departamento: 'Guayas' }],
    ['sin nombre', { pais_id: ecu.id, nombre: '', departamento: 'Guayas' }],
    ['sin departamento', { pais_id: ecu.id, nombre: 'Guayaquil', departamento: '' }],
    ['nombre inválido', { pais_id: ecu.id, nombre: '12345', departamento: 'Guayas' }],
    ['departamento inválido', { pais_id: ecu.id, nombre: 'Guayaquil', departamento: '<x>' }],
    ['nombre demasiado largo', { pais_id: ecu.id, nombre: 'x'.repeat(101), departamento: 'Guayas' }],
  ]) { r = await api(sup.token, 'POST', `${U}/ciudades`, cuerpoC); t(`5. ciudad ${nombre} => 400`, r.s === 400, r.s); }
  t('5. ninguna ciudad inválida se guardó', (await q('SELECT COUNT(*) n FROM ciudad'))[0].n === ciudadesU);
  r = await api(sup.token, 'GET', `${U}/ciudades?pais_id=${ecu.id}`); t('6. filtrar ciudades por país', r.s === 200 && arr(r.j).length === 1 && arr(r.j)[0].nombre === 'Quito', r.s);
  r = await api(sup.token, 'GET', `${U}/ciudades?pais_id=abc`); t('6. filtro de país inválido => 400', r.s === 400, r.s);
  // edición
  r = await api(sup.token, 'PUT', `${U}/ciudades/${quito.id}`, { pais_id: ecu.id, nombre: 'Quito DM', departamento: 'Pichincha' });
  t('7. el SUPERVISOR edita una ciudad', r.s === 200 && r.j?.nombre === 'Quito DM' && (await ciudBD('Quito DM'))?.id === quito.id, r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'PUT', `${U}/ciudades/${quito.id}`, { pais_id: colombia.id, nombre: 'Quito DM', departamento: 'Pichincha' });
  t('7. y puede cambiarla a otro país de la lista', r.s === 200 && (await ciudBD('Quito DM')).pais === 'Colombia', r.s);
  r = await api(sup.token, 'PUT', `${U}/ciudades/${quito.id}`, { pais_id: ecu.id, nombre: 'Quito DM', departamento: 'Pichincha' }); t('7. la devuelve a su país', r.s === 200 && (await ciudBD('Quito DM')).pais === 'Ecuador', r.s);
  r = await api(sup.token, 'PUT', `${U}/ciudades/${quito.id}`, { pais_id: colombia.id, nombre: 'Palmira', departamento: 'Valle del Cauca' }); t('7. editar hacia una ciudad que ya existe => 409', r.s === 409, r.s);
  r = await api(sup.token, 'PUT', `${U}/ciudades/99999999`, { pais_id: ecu.id, nombre: 'Nada', departamento: 'Nada' }); t('7. ciudad inexistente => 404', r.s === 404, r.s);
  r = await api(sup.token, 'PUT', `${U}/ciudades/${quito.id}`, { pais_id: 99999999, nombre: 'Quito DM', departamento: 'Pichincha' }); t('7. país inexistente al editar => 400', r.s === 400 && (await ciudBD('Quito DM')).pais === 'Ecuador', r.s);
  r = await api(sup.token, 'PUT', `${U}/paises/${ecu.id}`, { nombre: 'República del Ecuador' });
  t('8. el SUPERVISOR renombra un país y el cambio llega a sus ciudades', r.s === 200 && (await ciudBD('Quito DM')).pais === 'República del Ecuador' && !(await paisBD('Ecuador')), r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'PUT', `${U}/paises/${ecu.id}`, { nombre: 'colombia' }); t('8. renombrar a un país que ya existe => 409', r.s === 409 && (await paisBD('República del Ecuador')), r.s);
  r = await api(sup.token, 'PUT', `${U}/paises/${ecu.id}`, { nombre: '' }); t('8. nombre vacío => 400', r.s === 400, r.s);
  r = await api(sup.token, 'PUT', `${U}/paises/99999999`, { nombre: 'Nada' }); t('8. país inexistente => 404', r.s === 404, r.s);
  // integridad en la base de datos
  let fkHijo = null, fkPadre = null;
  try { await q("INSERT INTO ciudad (nombre, departamento, pais) VALUES ('Fantasma', 'X', 'País Que No Existe')"); } catch (e) { fkHijo = e.code; }
  try { await q('DELETE FROM pais WHERE id=?', [colombia.id]); } catch (e) { fkPadre = e.code; }
  t('9. la base de datos rechaza una ciudad con un país que no existe', fkHijo === 'ER_NO_REFERENCED_ROW_2', fkHijo);
  t('9. la base de datos impide borrar un país que tiene ciudades', fkPadre === 'ER_ROW_IS_REFERENCED_2', fkPadre);
  // un administrador y su sede nacen en una ciudad del catálogo recién creada
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuerpo({ nombre_usuario: 'admin_quito', email: 'quito@mayzer.test', sede: { ...dSede, ciudad_id: quito.id, nombre: 'Sede Quito' } }));
  const sedeQ = (await q('SELECT s.id, c.nombre AS ciudad, c.pais FROM sede s JOIN ciudad c ON c.id=s.ciudad_id WHERE s.nombre=?', ['Sede Quito']))[0];
  t('10. el SUPERVISOR crea un administrador con una ciudad elegida de la lista', r.s === 201 && sedeQ && sedeQ.ciudad === 'Quito DM' && sedeQ.pais === 'República del Ecuador', r.s + ' ' + r.j?.error);
  const quitoL = arr((await api(sup.token, 'GET', `${U}/ciudades?pais_id=${ecu.id}`)).j)[0];
  t('10. la ciudad pasa a «en uso»', quitoL?.en_uso === 1, JSON.stringify(quitoL));
  // eliminación
  r = await api(sup.token, 'DELETE', `${U}/ciudades/${quito.id}`); t('11. no se elimina una ciudad en uso por una sede (409)', r.s === 409 && !!(await ciudBD('Quito DM')), r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'DELETE', `${U}/ciudades/${palmiraId}`); t('11. ni una ciudad con sedes y empresas (409)', r.s === 409 && !!(await ciudBD('Palmira')), r.s);
  r = await api(sup.token, 'DELETE', `${U}/paises/${ecu.id}`); t('11. no se elimina un país que tiene ciudades (409)', r.s === 409 && !!(await paisBD('República del Ecuador')), r.s + ' ' + r.j?.error);
  r = await api(sup.token, 'DELETE', `${U}/paises/${colombia.id}`); t('11. ni Colombia (409)', r.s === 409 && !!(await paisBD('Colombia')), r.s);
  r = await api(sup.token, 'POST', `${U}/ciudades`, { pais_id: ecu.id, nombre: 'Cuenca', departamento: 'Azuay' });
  const cuenca = await ciudBD('Cuenca');
  r = await api(sup.token, 'DELETE', `${U}/ciudades/${cuenca.id}`); t('11. el SUPERVISOR elimina una ciudad sin uso', r.s === 200 && !(await ciudBD('Cuenca')), r.s);
  r = await api(sup.token, 'DELETE', `${U}/ciudades/${cuenca.id}`); t('11. eliminarla otra vez => 404', r.s === 404, r.s);
  r = await api(sup.token, 'POST', `${U}/paises`, { nombre: 'Bolivia' });
  const bol = await paisBD('Bolivia');
  r = await api(sup.token, 'DELETE', `${U}/paises/${bol.id}`); t('11. el SUPERVISOR elimina un país sin ciudades', r.s === 200 && !(await paisBD('Bolivia')), r.s);
  r = await api(aC.token, 'DELETE', `${U}/paises/${ecu.id}`); t('11. el ADMIN no elimina (403)', r.s === 403 && !!(await paisBD('República del Ecuador')), r.s);
  r = await api(sup.token, 'DELETE', `${U}/paises/abc`); t('11. identificador inválido => 404', r.s === 404, r.s);
  const audU = await q("SELECT tabla, operacion FROM auditoria_log WHERE tabla IN ('pais','ciudad')");
  t('12. las altas, cambios y bajas quedan en la auditoría', ['INSERT', 'UPDATE', 'DELETE'].every(op => audU.some(x => x.tabla === 'ciudad' && x.operacion === op)) && ['INSERT', 'UPDATE', 'DELETE'].every(op => audU.some(x => x.tabla === 'pais' && x.operacion === op)), JSON.stringify(audU.length));
  // los listados públicos y el flujo existente siguen igual
  r = await api(null, 'GET', '/api/public/ciudades?con_sedes=1'); t('13. el formulario público sigue listando las ciudades con sede activa', r.s === 200 && arr(r.j).some(x => x.nombre === 'Palmira'), r.s);
  r = await api(aC.token, 'GET', '/api/empresas/ciudades'); t('13. el listado de ciudades de empresas sigue funcionando', r.s === 200 && arr(r.j).some(x => x.nombre === 'Cali'), r.s);

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error('ERROR en la ejecución de pruebas:', e); try { await pool.end(); } catch {} process.exit(2); });
