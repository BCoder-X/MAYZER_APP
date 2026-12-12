/**
 * Pruebas de integración del modelo comercial 2.x (compañías, planes, gerente empresarial, perfil
 * Profesional/Empresarial, límites B2C y contacto). Requieren la API en marcha y la BD creada con
 * schema.sql + seed.sql (compañías demo «Valle» = Centro + Norte con gerente_valle, y «Cali»).
 * La API debe arrancar con CONTACTO_LIMITE_HORA=25 (lo hace tests/ejecutar_integracion.sh).
 *
 *   node tests/integracion/compania.test.js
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

async function api(token, method, path, body, headers = {}) {
  const h = { ...headers }; if (token) h.Authorization = 'Bearer ' + token;
  let b = body; if (b !== undefined) { b = JSON.stringify(b); h['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers: h, body: b });
  let j = null; if ((r.headers.get('content-type') || '').includes('json')) j = await r.json().catch(() => null);
  return { s: r.status, j };
}
async function login(usuario, contrasena = PASS) {
  const r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: usuario, contrasena });
  return { ...r, token: r.j?.accessToken };
}
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const cursoBody = (n) => ({ nombre: `Curso prueba ${n}`, intensidad_horaria: 8, descripcion: 'Curso de prueba automatizada' });
const insBody = (n) => ({ nombre_completo: `Instructor Prueba ${String.fromCharCode(65 + n)}`, email: `ins_prueba_${n}_${Date.now()}@mayzer.test`,
  nombre_usuario: `ins_prueba_${n}_${Date.now() % 100000}`, contrasena: 'Mayzer2026*z' });

(async () => {
  const sedes = {};
  for (const r of await q('SELECT id, nombre FROM sede')) sedes[r.nombre.replace('Sede ', '').toLowerCase()] = r.id;
  const C = sedes.centro, N = sedes.norte, K = sedes.cali;
  const ciudadId = (await q("SELECT id FROM ciudad WHERE nombre='Palmira'"))[0].id;
  const compValle = (await q("SELECT id FROM compania WHERE nombre='Compañía Demo Valle'"))[0].id;
  const compCali  = (await q("SELECT id FROM compania WHERE nombre='Compañía Demo Cali'"))[0].id;

  // ───────────────── PERFIL COMERCIAL (Profesional / Empresarial) ─────────────────
  sec('PERFIL COMERCIAL desde el backend');
  const g = await login('gerente_valle');
  const aC = await login('admin_centro1');
  const aK = await login('admin_cali1');
  const sup = await login('superadmin');
  t('1. el gerente empresarial inicia sesión y no tiene sede', g.s === 200 && g.j.usuario.rol === 'GERENTE' && g.j.usuario.sede_id === null, g.s);
  t('1. el login del gerente informa tipo EMPRESARIAL, la compañía y el plan', g.j.usuario.tipo_cuenta === 'EMPRESARIAL' && g.j.usuario.compania_nombre === 'Compañía Demo Valle' && g.j.usuario.plan === 'EMPRESARIAL');
  t('2. el administrador institucional también es EMPRESARIAL y ve su compañía', aC.j.usuario.tipo_cuenta === 'EMPRESARIAL' && aC.j.usuario.compania_id === compValle && aC.j.usuario.sede_id === C);
  t('3. el SUPERVISOR no tiene perfil comercial (opera la plataforma)', sup.j.usuario.tipo_cuenta === null && sup.j.usuario.compania_id === null);
  let r = await api(g.token, 'GET', '/api/perfil');
  t('4. GET /perfil devuelve el tipo de cuenta leído de la BD', r.s === 200 && r.j.tipo_cuenta === 'EMPRESARIAL' && r.j.plan_nombre === 'Empresarial', r.s);
  const claims = jwt.decode(g.token);
  t('5. el token NO lleva la compañía (se lee de la BD en cada petición)', !('compania_id' in claims) && !('tipo_cuenta' in claims));

  // ───────────────── GERENTE: SUPERVISIÓN DE SOLO LECTURA ─────────────────
  sec('GERENTE EMPRESARIAL · supervisión');
  r = await api(g.token, 'GET', '/api/mi-compania/resumen');
  const cuentas = r.j?.cuentas || [];
  t('6. ve exactamente las cuentas de su compañía (Centro y Norte)', r.s === 200 && cuentas.length === 2 && cuentas.every(c => [C, N].includes(c.id)), cuentas.map(c => c.id).join(','));
  t('7. NO ve la cuenta de otra compañía (Cali)', !cuentas.some(c => c.id === K));
  t('8. el plan y el cupo salen de la BD (5 contratadas, 2 usadas)', r.j.compania.plan === 'EMPRESARIAL' && r.j.compania.cuentas_contratadas === 5 && r.j.consolidado.cuentas_usadas === 2);
  const insBd = (await q('SELECT COUNT(*) n FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.sede_id IN (?,?) AND i.deleted_at IS NULL', [C, N]))[0].n;
  const curBd = (await q('SELECT COUNT(*) n FROM curso WHERE sede_id IN (?,?) AND activo=1 AND deleted_at IS NULL', [C, N]))[0].n;
  t('9. el consolidado coincide con la BD (instructores y cursos)', r.j.consolidado.instructores === insBd && r.j.consolidado.cursos_activos === curBd, `${r.j.consolidado.instructores}/${insBd} ${r.j.consolidado.cursos_activos}/${curBd}`);
  t('10. muestra el administrador de cada cuenta', cuentas.every(c => c.administrador_nombre));
  r = await api(g.token, 'GET', `/api/mi-compania/cuentas/${C}`);
  t('11. detalle de una cuenta propia: administrador e instructores', r.s === 200 && r.j.administradores.length === 1 && r.j.instructores.length === 2, r.s);
  r = await api(g.token, 'GET', `/api/mi-compania/cuentas/${K}`);
  t('12. detalle de la cuenta de OTRA compañía => 404', r.s === 404, r.s);
  r = await api(g.token, 'GET', `/api/mi-compania/cuentas/${C}%20OR%201=1`);
  t('13. inyección en el identificador => 404', r.s === 404, r.s);
  r = await api(g.token, 'GET', `/api/mi-compania/resumen?compania_id=${compCali}&sede_id=${K}`, undefined, { 'X-Compania-Id': String(compCali) });
  t('14. parámetros/cabeceras manipulados no cambian la compañía', r.s === 200 && r.j.compania.id === compValle && !r.j.cuentas.some(c => c.id === K));

  sec('GERENTE EMPRESARIAL · no opera las sedes');
  for (const [m, p] of [['GET', '/api/cursos'], ['GET', '/api/instructores'], ['GET', '/api/grupos'], ['GET', '/api/solicitudes'], ['GET', '/api/aspirantes'],
    ['GET', '/api/lugares'], ['GET', '/api/eventos'], ['GET', '/api/admin-usuarios'], ['GET', '/api/companias'], ['GET', '/api/contactos'], ['GET', '/api/respaldos'], ['GET', '/api/auditoria']]) {
    r = await api(g.token, m, p);
    t(`15. ${m} ${p} está vedado al gerente`, r.s === 403 || r.s === 404, r.s);
  }
  r = await api(g.token, 'POST', '/api/cursos', cursoBody('g'));
  t('16. el gerente no crea cursos (403)', r.s === 403, r.s);
  r = await api(g.token, 'POST', '/api/instructores', insBody(1));
  t('16. el gerente no crea instructores (403)', r.s === 403, r.s);
  r = await api(g.token, 'GET', '/api/sedes');
  t('17. /sedes no revela sedes al gerente', r.s === 200 && arr(r.j).length === 0, r.s);
  r = await api(aC.token, 'GET', '/api/mi-compania/resumen');
  t('18. el administrador no entra a la supervisión empresarial (403)', r.s === 403, r.s);
  r = await api(sup.token, 'GET', '/api/mi-compania/resumen');
  t('18. el supervisor tampoco (403)', r.s === 403, r.s);
  r = await api(null, 'GET', '/api/mi-compania/resumen');
  t('18. sin sesión (401)', r.s === 401, r.s);

  sec('AISLAMIENTO entre compañías');
  r = await api(aK.token, 'GET', '/api/cursos');
  const cursosK = arr(r.j, 'data').map(c => c.sede_id).filter(Boolean);
  t('19. el admin de Cali solo ve su sede', r.s === 200 && cursosK.every(s => s === K), r.s);
  r = await api(aC.token, 'GET', '/api/sedes');
  t('20. el admin de Centro (misma compañía que Norte) ve solo su sede', r.s === 200 && arr(r.j).length === 1 && arr(r.j)[0].id === C);

  // ───────────────── SUPERVISOR: COMPAÑÍAS Y PLANES ─────────────────
  sec('SUPERVISOR · compañías, planes y cuentas');
  r = await api(sup.token, 'GET', '/api/companias');
  const valle = arr(r.j).find(c => c.id === compValle);
  t('21. lista las compañías con plan, cupo y gerente', r.s === 200 && valle?.cuentas_usadas === 2 && valle.cuentas_contratadas === 5 && valle.gerente_usuario === 'gerente_valle', r.s);
  for (const [cuerpo, esperado, nombre] of [[{ nombre: '', plan: 'EMPRESARIAL' }, 400, 'nombre vacío'], [{ nombre: 'X', plan: 'GRATIS' }, 400, 'plan inexistente'], [{ nombre: 'Y'.repeat(151), plan: 'EMPRESARIAL' }, 400, 'nombre muy largo']]) {
    r = await api(sup.token, 'POST', '/api/companias', cuerpo); t(`22. crear compañía: ${nombre} => ${esperado}`, r.s === esperado, r.s);
  }
  for (const [tk, nombre] of [[aC.token, 'admin'], [g.token, 'gerente']]) {
    r = await api(tk, 'POST', '/api/companias', { nombre: 'Intrusa', plan: 'CORPORATIVO' });
    t(`23. el ${nombre} no crea compañías (403)`, r.s === 403, r.s);
  }
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Prueba Institucional SAS', plan: 'INSTITUCIONAL' });
  const compInst = r.j?.id;
  t('24. crea una compañía B2B (Institucional, 1 cuenta)', r.s === 201 && compInst, r.s);
  const filaInst = (await q('SELECT tipo, plan, cuentas_contratadas FROM compania WHERE id=?', [compInst]))[0];
  t('24. tipo/plan/cuentas se derivan del plan en el servidor', filaInst.tipo === 'EMPRESARIAL' && filaInst.plan === 'INSTITUCIONAL' && filaInst.cuentas_contratadas === 1);
  const cuenta = (n, extra = {}) => ({ nombre_completo: `Administrador Prueba ${n}`, nombre_usuario: `adm_prueba_${n}`, email: `adm_prueba_${n}@mayzer.test`,
    contrasena: 'Mayzer2026*z', sede: { ciudad_id: ciudadId, nombre: `Cuenta Prueba ${n}`, direccion: 'Calle 1 # 2-3', telefono: '6020001111', email: `cuenta${n}@mayzer.test` }, ...extra });
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('a', { compania_id: compInst }));
  const sedeInstA = r.j?.sede_id;
  t('25. crea una cuenta institucional dentro de la compañía', r.s === 201 && sedeInstA, r.s);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('b', { compania_id: compInst }));
  t('26. una segunda cuenta supera el cupo del plan Institucional (409)', r.s === 409 && /cuenta/i.test(r.j?.error || ''), r.s);
  t('26. no queda sede ni usuario huérfano tras el rechazo', (await q("SELECT COUNT(*) n FROM sede WHERE nombre='Cuenta Prueba b'"))[0].n === 0 && (await q("SELECT COUNT(*) n FROM usuario WHERE nombre_usuario='adm_prueba_b'"))[0].n === 0);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('c', { compania_id: 999999 }));
  t('27. compañía inexistente => 400', r.s === 400, r.s);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('d'));
  const sedeAuto = r.j?.sede_id;
  const autoComp = sedeAuto ? (await q('SELECT c.plan, c.tipo, c.nombre FROM sede s JOIN compania c ON c.id=s.compania_id WHERE s.id=?', [sedeAuto]))[0] : null;
  t('28. sin compañía indicada se crea una «Institucional» (toda cuenta queda vinculada)', r.s === 201 && autoComp?.plan === 'INSTITUCIONAL' && autoComp.nombre === 'Cuenta Prueba d', r.s);

  sec('GERENTE · alta y reglas (uno por compañía)');
  const gerBody = (n) => ({ nombre_completo: `Gerente Prueba ${String.fromCharCode(65 + n)}`, nombre_usuario: `ger_prueba_${n}`, email: `ger_prueba_${n}@mayzer.test`, contrasena: 'Mayzer2026*z' });
  r = await api(sup.token, 'POST', `/api/companias/${compInst}/gerente`, gerBody(1));
  t('29. el supervisor crea el gerente de una compañía B2B', r.s === 201, r.s);
  r = await api(sup.token, 'POST', `/api/companias/${compInst}/gerente`, gerBody(2));
  t('30. una compañía no puede tener dos gerentes (409)', r.s === 409, r.s);
  const gi = await login('ger_prueba_1', 'Mayzer2026*z');
  r = await api(gi.token, 'GET', '/api/mi-compania/resumen');
  t('31. el gerente nuevo solo ve su compañía (1 cuenta, sin mezclar otras)', r.s === 200 && r.j.cuentas.length === 1 && r.j.cuentas[0].id === sedeInstA, r.s);
  r = await api(sup.token, 'POST', `/api/companias/${compInst}/gerente`, { ...gerBody(3), contrasena: '123' });
  t('32. contraseña débil rechazada', r.s === 400, r.s);
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Pedro Pérez Profesional', plan: 'PROFESIONAL' });
  const compPro = r.j?.id;
  t('33. crea una compañía B2C (plan Profesional)', r.s === 201 && (await q('SELECT tipo FROM compania WHERE id=?', [compPro]))[0].tipo === 'PROFESIONAL', r.s);
  r = await api(sup.token, 'POST', `/api/companias/${compPro}/gerente`, gerBody(4));
  t('34. una cuenta Profesional (B2C) no tiene gerente (409)', r.s === 409, r.s);

  // ───────────────── LÍMITES B2C ─────────────────
  sec('PLAN PROFESIONAL (B2C) · límites de 2 instructores y 3 cursos');
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('pro', { compania_id: compPro }));
  const sedePro = r.j?.sede_id;
  t('35. la cuenta individual se vincula al plan Profesional', r.s === 201 && sedePro, r.s);
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('prob', { compania_id: compPro }));
  t('36. el plan Profesional admite una sola cuenta (409)', r.s === 409, r.s);
  const pro = await login('adm_prueba_pro', 'Mayzer2026*z');
  t('37. el administrador Profesional ve el tipo de cuenta PROFESIONAL', pro.j.usuario.tipo_cuenta === 'PROFESIONAL' && pro.j.usuario.plan === 'PROFESIONAL' && pro.j.usuario.compania_nombre === 'Pedro Pérez Profesional');
  const i1 = await api(pro.token, 'POST', '/api/instructores', insBody(11));
  const i2 = await api(pro.token, 'POST', '/api/instructores', insBody(12));
  t('38. crea hasta 2 instructores', i1.s === 201 && i2.s === 201, `${i1.s}/${i2.s}`);
  r = await api(pro.token, 'POST', '/api/instructores', insBody(13));
  t('39. el tercer instructor es rechazado por el plan (403 LIMITE_PLAN)', r.s === 403 && r.j?.code === 'LIMITE_PLAN', r.s);
  t('39. no se creó el usuario excedente', (await q('SELECT COUNT(*) n FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.sede_id=?', [sedePro]))[0].n === 2);
  const cs = [];
  for (let i = 1; i <= 3; i++) cs.push(await api(pro.token, 'POST', '/api/cursos', cursoBody(`pro${i}`)));
  t('40. crea hasta 3 cursos', cs.every(x => x.s === 201), cs.map(x => x.s).join(','));
  r = await api(pro.token, 'POST', '/api/cursos', cursoBody('pro4'));
  t('41. el cuarto curso es rechazado (403 LIMITE_PLAN)', r.s === 403 && r.j?.code === 'LIMITE_PLAN', r.s);
  r = await api(pro.token, 'DELETE', `/api/cursos/${cs[0].j.id}`);
  t('42. al desactivar un curso se libera un cupo', r.s === 200, r.s);
  r = await api(pro.token, 'POST', '/api/cursos', cursoBody('pro5'));
  t('42. y se puede crear uno nuevo', r.s === 201, r.s);
  r = await api(pro.token, 'PATCH', `/api/cursos/${cs[0].j.id}/activar`);
  t('43. reactivar el curso desactivado también respeta el límite (403)', r.s === 403 && r.j?.code === 'LIMITE_PLAN', r.s);
  // concurrencia: 6 altas simultáneas en una cuenta Profesional nueva => exactamente 2 instructores
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Concurrente Profesional', plan: 'PROFESIONAL' });
  const compPro2 = r.j.id;
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta('proc', { compania_id: compPro2 }));
  const sedePro2 = r.j.sede_id; const pro2 = await login('adm_prueba_proc', 'Mayzer2026*z');
  const rs = await Promise.all([20, 21, 22, 23, 24, 25].map(n => api(pro2.token, 'POST', '/api/instructores', insBody(n))));
  t('44. altas simultáneas no superan el límite (exactamente 2)', rs.filter(x => x.s === 201).length === 2 && (await q('SELECT COUNT(*) n FROM instructor i JOIN usuario u ON u.id=i.usuario_id WHERE u.sede_id=?', [sedePro2]))[0].n === 2, rs.map(x => x.s).join(','));
  // B2B sin tope numérico
  const cuenta0 = (await q('SELECT COUNT(*) n FROM curso WHERE sede_id=? AND activo=1 AND deleted_at IS NULL', [C]))[0].n;
  r = await api(aC.token, 'POST', '/api/cursos', cursoBody('b2b'));
  t('45. los planes B2B no limitan cursos (el admin de Centro ya tenía ' + cuenta0 + ')', r.s === 201, r.s);

  // ───────────────── CAMBIO DE PLAN, MOVER CUENTAS, ESTADO ─────────────────
  sec('SUPERVISOR · plan, traslado de cuentas y estado');
  r = await api(sup.token, 'PATCH', `/api/companias/${compValle}`, { plan: 'INSTITUCIONAL' });
  t('46. no se reduce el plan por debajo de las cuentas ya vinculadas (409)', r.s === 409, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${compInst}`, { plan: 'PROFESIONAL' });
  t('47. no se pasa a Profesional una compañía con gerente (409)', r.s === 409, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${compInst}`, { plan: 'EMPRESARIAL' });
  t('48. se amplía el plan (Institucional → Empresarial: 5 cuentas)', r.s === 200 && (await q('SELECT cuentas_contratadas c FROM compania WHERE id=?', [compInst]))[0].c === 5, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/cuentas/${K}`, { compania_id: compValle });
  t('49. traslada la cuenta de Cali a la compañía Valle', r.s === 200, r.s);
  r = await api(g.token, 'GET', '/api/mi-compania/resumen');
  t('50. el gerente de Valle ahora ve 3 cuentas (incluida Cali)', r.s === 200 && r.j.cuentas.length === 3 && r.j.cuentas.some(c => c.id === K), r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/cuentas/${K}`, { compania_id: compCali });
  t('51. y se devuelve a su compañía original', r.s === 200, r.s);
  r = await api(g.token, 'GET', `/api/mi-compania/cuentas/${K}`);
  t('51. el gerente deja de ver Cali de inmediato (404)', r.s === 404, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/cuentas/${sedePro}`, { compania_id: compPro2 });
  t('52. no se mueve una cuenta a una compañía Profesional que ya tiene la suya (409)', r.s === 409, r.s);
  r = await api(aC.token, 'PATCH', `/api/companias/cuentas/${C}`, { compania_id: compCali });
  t('53. un administrador no traslada cuentas (403)', r.s === 403, r.s);

  r = await api(sup.token, 'PATCH', `/api/companias/${compCali}/desactivar`);
  t('54. desactivar una compañía', r.s === 200, r.s);
  r = await api(aK.token, 'GET', '/api/cursos');
  t('55. su sesión vigente pierde el acceso al instante (403)', r.s === 403, r.s);
  r = await login('admin_cali1');
  t('55. no puede iniciar sesión (403)', r.s === 403, r.s);
  r = await api(null, 'GET', '/api/public/sedes');
  t('56. sus sedes dejan de aparecer en el formulario público', arr(r.j).every(x => x.id !== K));
  r = await api(sup.token, 'PATCH', `/api/companias/${compCali}/activar`);
  t('57. reactivar la compañía', r.s === 200, r.s);
  r = await login('admin_cali1');
  t('57. y el administrador vuelve a entrar', r.s === 200, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${compValle}/gerente/desactivar`);
  t('58. desactivar al gerente', r.s === 200, r.s);
  r = await api(g.token, 'GET', '/api/mi-compania/resumen');
  t('58. su sesión se cierra (401)', r.s === 401, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${compValle}/gerente/activar`); t('58. reactivación', r.s === 200, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${compValle}/gerente/contrasena`, { contrasena: 'Mayzer2026*' });
  t('59. el supervisor restablece la contraseña del gerente', r.s === 200, r.s);

  // ───────────────── PLANES PÚBLICOS ─────────────────
  sec('PLANES Y PRECIOS públicos');
  r = await api(null, 'GET', '/api/public/planes');
  const pl = Object.fromEntries(arr(r.j, 'planes').map(p => [p.codigo, p]));
  t('60. publica los 5 planes sin autenticación', r.s === 200 && Object.keys(pl).length === 5 && r.j.moneda === 'COP', r.s);
  t('61. precios de referencia correctos', pl.PROFESIONAL.precioMensual === 79900 && pl.INSTITUCIONAL.precioMensual === 179900 && pl.EMPRESARIAL.precioMensual === 799500 && pl.EMPRESARIAL_PLUS.precioMensual === 1499000 && pl.CORPORATIVO.precioMensual === 2798000);
  t('62. cuentas y precio por cuenta', pl.EMPRESARIAL.cuentas === 5 && pl.EMPRESARIAL.precioPorCuenta === 159900 && pl.EMPRESARIAL_PLUS.precioPorCuenta === 149900 && pl.CORPORATIVO.cuentas === 20 && pl.CORPORATIVO.precioPorCuenta === 139900);
  t('63. límites del plan Profesional (2 instructores, 3 cursos) y B2B sin tope numérico', pl.PROFESIONAL.maxInstructores === 2 && pl.PROFESIONAL.maxCursos === 3 && pl.CORPORATIVO.maxInstructores === null);

  // ───────────────── CONTACTO ─────────────────
  sec('CONTACTO comercial y soporte');
  const com = { nombre: 'Laura Gómez', organizacion: 'Instituto Demo', email: 'laura.gomez@instituto-demo.co', telefono: '3001234567', tipo_cliente: 'EMPRESARIAL', cuentas: 5, motivo: 'COTIZACION', mensaje: 'Necesitamos cotizar cinco cuentas para nuestras sedes.' };
  r = await api(null, 'POST', '/api/public/contacto/comercial', com);
  t('64. el formulario comercial registra la solicitud (201)', r.s === 201 && r.j?.id, r.s);
  const fila = (await q('SELECT tipo, estado, CAST(email AS CHAR) AS e, CAST(telefono AS CHAR) AS tel FROM contacto_solicitud WHERE id=?', [r.j?.id]))[0];
  t('64. queda guardada como COMERCIAL / NUEVA', fila?.tipo === 'COMERCIAL' && fila.estado === 'NUEVA');
  t('65. correo y teléfono se guardan cifrados (no en claro)', fila && !fila.e.includes('laura.gomez') && !String(fila.tel).includes('3001234567'));
  for (const [cambio, campo] of [[{ nombre: '' }, 'nombre'], [{ email: 'no-es-correo' }, 'email'], [{ telefono: '' }, 'telefono'], [{ organizacion: '' }, 'organizacion'],
    [{ cuentas: 0 }, 'cuentas'], [{ motivo: 'OTRO' }, 'motivo'], [{ tipo_cliente: 'X' }, 'tipo_cliente'], [{ mensaje: 'corto' }, 'mensaje'], [{ nombre: 'Robot123' }, 'nombre']]) {
    r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, ...cambio });
    t(`66. comercial inválido (${campo}) => 400 con el campo señalado`, r.s === 400 && !!r.j?.errores?.[campo], r.s);
  }
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, tipo_cliente: 'PROFESIONAL', cuentas: 3, organizacion: '' });
  t('67. un Profesional no puede pedir más de 1 cuenta', r.s === 400 && !!r.j?.errores?.cuentas, r.s);
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, tipo_cliente: 'PROFESIONAL', cuentas: undefined, organizacion: '' });
  t('67. un Profesional puede omitir empresa y cuentas', r.s === 201, r.s);
  const sop = { nombre: 'Carlos Ruiz', email: 'carlos@correo.co', tipo_cliente: 'PROFESIONAL', categoria: 'ACCESO', mensaje: 'No puedo iniciar sesión desde ayer.', informacion_adicional: 'Usuario: cruiz, navegador Firefox' };
  r = await api(null, 'POST', '/api/public/contacto/soporte', sop);
  t('68. el formulario de soporte registra la solicitud (201)', r.s === 201, r.s);
  t('68. queda como SOPORTE (no se mezcla con lo comercial)', (await q('SELECT tipo FROM contacto_solicitud WHERE id=?', [r.j?.id]))[0]?.tipo === 'SOPORTE');
  for (const [cambio, campo] of [[{ categoria: 'COMPRA' }, 'categoria'], [{ mensaje: '' }, 'mensaje'], [{ email: 'x@' }, 'email'], [{ informacion_adicional: 'x'.repeat(1001) }, 'informacion_adicional']]) {
    r = await api(null, 'POST', '/api/public/contacto/soporte', { ...sop, ...cambio });
    t(`69. soporte inválido (${campo}) => 400`, r.s === 400 && !!r.j?.errores?.[campo], r.s);
  }
  r = await api(null, 'POST', '/api/public/contacto/soporte', { ...sop, categoria: 'COTIZACION' });
  t('69. un motivo comercial no sirve como categoría de soporte', r.s === 400, r.s);
  r = await api(sup.token, 'GET', '/api/contactos?tipo=COMERCIAL');
  t('70. el supervisor ve la bandeja comercial con el correo descifrado', r.s === 200 && arr(r.j).length >= 2 && arr(r.j).every(x => x.tipo === 'COMERCIAL') && arr(r.j).some(x => x.email === 'laura.gomez@instituto-demo.co'), r.s);
  r = await api(sup.token, 'GET', '/api/contactos?tipo=SOPORTE');
  t('70. y la de soporte por separado', r.s === 200 && arr(r.j).length >= 1 && arr(r.j).every(x => x.tipo === 'SOPORTE'), r.s);
  const idSop = arr(r.j)[0].id;
  r = await api(sup.token, 'PATCH', `/api/contactos/${idSop}/estado`, { estado: 'EN_GESTION' });
  t('71. cambia el estado de una solicitud', r.s === 200 && (await q('SELECT estado, atendido_por FROM contacto_solicitud WHERE id=?', [idSop]))[0].estado === 'EN_GESTION', r.s);
  r = await api(sup.token, 'PATCH', `/api/contactos/${idSop}/estado`, { estado: 'BORRADA' });
  t('71. estado inválido => 400', r.s === 400, r.s);
  for (const [tk, n] of [[aC.token, 'administrador'], [g.token, 'gerente'], [null, 'anónimo']]) {
    r = await api(tk, 'GET', '/api/contactos'); t(`72. la bandeja de contacto no es accesible al ${n}`, r.s === 401 || r.s === 403, r.s);
  }
  // limitador (por IP; la API corre con TRUST_PROXY=1 y CONTACTO_LIMITE_HORA=25)
  const ip = { 'X-Forwarded-For': '203.0.113.77' };
  let ultimo = 0; let primero429 = 0;
  for (let i = 1; i <= 27; i++) {
    const x = await api(null, 'POST', '/api/public/contacto/soporte', { ...sop, categoria: 'NOVALIDA' }, ip);
    ultimo = x.s; if (x.s === 429 && !primero429) primero429 = i;
  }
  t('73. el limitador de contacto frena el abuso por IP (429 tras el tope)', ultimo === 429 && primero429 === 26, `429 desde la petición ${primero429}`);

  // ───────────────── RESTRICCIONES DE LA BASE DE DATOS ─────────────────
  sec('INTEGRIDAD en la base de datos');
  const falla = async (sql, p = []) => { try { await pool.query(sql, p); return false; } catch { return true; } };
  t('74. no se crea un segundo gerente por compañía (UNIQUE)', await falla("INSERT INTO usuario (nombre_completo,nombre_usuario,email,contrasena_hash,rol_id,sede_id,compania_id) VALUES ('x','dup_ger','dup_ger@x.co','x',4,NULL,?)", [compValle]));
  t('75. un administrador no puede llevar compañía propia (CHECK)', await falla("INSERT INTO usuario (nombre_completo,nombre_usuario,email,contrasena_hash,rol_id,sede_id,compania_id) VALUES ('x','chk1','chk1@x.co','x',1,?,?)", [K, compCali]));
  t('75. un gerente no puede llevar sede (CHECK)', await falla("INSERT INTO usuario (nombre_completo,nombre_usuario,email,contrasena_hash,rol_id,sede_id,compania_id) VALUES ('x','chk2','chk2@x.co','x',4,?,?)", [K, compCali]));
  t('75. un gerente exige compañía (CHECK)', await falla("INSERT INTO usuario (nombre_completo,nombre_usuario,email,contrasena_hash,rol_id,sede_id,compania_id) VALUES ('x','chk3','chk3@x.co','x',4,NULL,NULL)"));
  t('76. una sede exige compañía (NOT NULL / FK)', await falla("INSERT INTO sede (ciudad_id,nombre,direccion,telefono,email) VALUES (?, 'Sin compania','d','1234567','s@x.co')", [ciudadId]));
  t('77. un plan Profesional no admite más de 1 cuenta (CHECK)', await falla("INSERT INTO compania (nombre,tipo,plan,cuentas_contratadas) VALUES ('Mala','PROFESIONAL','PROFESIONAL',3)"));
  t('77. un tipo B2B no admite el plan Profesional (CHECK)', await falla("INSERT INTO compania (nombre,tipo,plan,cuentas_contratadas) VALUES ('Mala2','EMPRESARIAL','PROFESIONAL',1)"));
  t('78. no se borra una compañía con cuentas (FK)', await falla('DELETE FROM compania WHERE id = ?', [compValle]));

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error('ERROR en la ejecución de pruebas:', e); try { await pool.end(); } catch {} process.exit(2); });
