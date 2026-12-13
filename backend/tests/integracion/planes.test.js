/**
 * Pruebas de integración 2.1: administración de planes y paquetes personalizados, tipo de solicitante
 * «Institución» y reportes de problemas del panel. Requieren la API en marcha y la BD con schema.sql + seed.sql.
 *
 *   node tests/integracion/planes.test.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { pool } = require('../../src/config/db');
const { mayzerVersion } = require('../../package.json');

const BASE = process.env.BASE || 'http://127.0.0.1:3001';
const PASS = process.env.SEED_PASSWORD || 'Mayzer2026*';
let ok = 0, bad = 0;
const t = (nombre, cond, extra = '') => { (cond ? ok++ : bad++); console.log(`${cond ? 'OK  ' : 'FAIL'} ${nombre}${extra !== '' ? '  [' + extra + ']' : ''}`); };
const sec = (n) => console.log(`\n── ${n}`);
const arr = (j, k) => Array.isArray(j) ? j : (j?.[k] || []);

async function api(token, method, path, body, headers = {}) {
  const h = { ...headers }; if (token) h.Authorization = 'Bearer ' + token;
  let b = body;
  if (b !== undefined && !(b instanceof FormData)) { b = JSON.stringify(b); h['Content-Type'] = 'application/json'; }
  const r = await fetch(BASE + path, { method, headers: h, body: b });
  let j = null; if ((r.headers.get('content-type') || '').includes('json')) j = await r.json().catch(() => null);
  return { s: r.status, j, h: r.headers };
}
async function login(usuario, contrasena = PASS) {
  const r = await api(null, 'POST', '/api/auth/login', { nombre_usuario: usuario, contrasena });
  return { ...r, token: r.j?.accessToken };
}
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const publicos = async () => Object.fromEntries(arr((await api(null, 'GET', '/api/public/planes')).j, 'planes').map(p => [p.codigo, p]));

(async () => {
  const sup = await login('superadmin');
  const aC = await login('admin_centro1');
  const aK = await login('admin_cali1');
  const aN = await login('admin_norte1');
  const iC = await login('ins_centro1');
  const g = await login('gerente_valle');
  const ciudadId = (await q("SELECT id FROM ciudad WHERE nombre='Palmira'"))[0].id;
  const sedeC = (await q("SELECT id FROM sede WHERE nombre='Sede Centro'"))[0].id;
  const compValle = (await q("SELECT id FROM compania WHERE nombre='Compañía Demo Valle'"))[0].id;

  // ───────────────── PLANES · ADMINISTRACIÓN ─────────────────
  sec('PLANES · catálogo y permisos');
  let r = await api(sup.token, 'GET', '/api/planes');
  const lista = arr(r.j, 'planes');
  const por = Object.fromEntries(lista.map(p => [p.codigo, p]));
  t('1. el supervisor lista los 5 planes predeterminados con su uso', r.s === 200 && ['PROFESIONAL', 'INSTITUCIONAL', 'EMPRESARIAL', 'EMPRESARIAL_PLUS', 'CORPORATIVO'].every(c => por[c]) && por.EMPRESARIAL.companiasUsando === 1, r.s);
  t('1. marca los planes protegidos y los predeterminados', por.PROFESIONAL.protegido && por.INSTITUCIONAL.protegido && !por.EMPRESARIAL.protegido && por.EMPRESARIAL.predeterminado);
  for (const [tk, n, esperado] of [[aC.token, 'administrador', 403], [iC.token, 'instructor', 403], [g.token, 'gerente', 403], [null, 'anónimo', 401]]) {
    r = await api(tk, 'GET', '/api/planes'); t(`2. el ${n} no administra planes (${esperado})`, r.s === esperado, r.s);
    r = await api(tk, 'POST', '/api/planes', { nombre: 'Intruso', precioMensual: 1, cuentas: 3 }); t(`2. el ${n} no crea paquetes (${esperado})`, r.s === esperado, r.s);
  }

  sec('PAQUETES personalizados con la cantidad de cuentas que se elija');
  const cantidades = [6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 25];
  const creados = {};
  for (const n of cantidades) {
    r = await api(sup.token, 'POST', '/api/planes', { nombre: `Paquete ${n} cuentas`, precioMensual: n * 150000, cuentas: n, descripcion: `${n} cuentas institucionales` });
    creados[n] = r.j?.codigo;
    t(`3. crea el paquete de ${n} cuentas`, r.s === 201 && r.j.codigo === `PAQUETE_${n}`, r.s);
  }
  let pub = await publicos();
  t('4. aparecen en la web pública con su precio por cuenta', cantidades.every(n => pub[`PAQUETE_${n}`]?.cuentas === n && pub[`PAQUETE_${n}`].precioMensual === n * 150000 && pub[`PAQUETE_${n}`].precioPorCuenta === 150000));
  const orden = arr((await api(null, 'GET', '/api/public/planes')).j, 'planes').filter(p => p.segmento === 'B2B').map(p => p.cuentas);
  t('4. se listan ordenados por cantidad de cuentas', JSON.stringify(orden) === JSON.stringify([...orden].sort((a, b) => a - b)), orden.join(','));
  t('4. el paquete nuevo trae las características B2B por defecto', pub.PAQUETE_6.caracteristicas.length >= 6 && pub.PAQUETE_6.segmento === 'B2B' && pub.PAQUETE_6.tipoCompania === 'EMPRESARIAL');
  r = await api(sup.token, 'POST', '/api/planes', { nombre: 'Otro de seis', precioMensual: 900000, cuentas: 6 });
  t('5. un segundo paquete con las mismas cuentas recibe otro código', r.s === 201 && r.j.codigo === 'PAQUETE_6_2', r.j?.codigo);
  const filaNuevo = (await q('SELECT segmento, predeterminado, activo FROM plan WHERE codigo=?', ['PAQUETE_6']))[0];
  t('5. el paquete es B2B, personalizado y visible', filaNuevo.segmento === 'B2B' && !filaNuevo.predeterminado && !!filaNuevo.activo);
  r = await api(null, 'GET', '/api/public/planes');
  t('5. el catálogo público no usa caché (cambios inmediatos)', /no-cache/.test(r.h.get('cache-control') || ''), r.h.get('cache-control'));

  for (const [cuerpo, campo] of [[{ nombre: 'X', precioMensual: 100, cuentas: 3 }, 'nombre'], [{ nombre: 'Valido', precioMensual: 0, cuentas: 3 }, 'precioMensual'],
    [{ nombre: 'Valido', precioMensual: 100, cuentas: 0 }, 'cuentas'], [{ nombre: 'Valido', precioMensual: 100, cuentas: 1001 }, 'cuentas'],
    [{ nombre: 'Valido', precioMensual: 100, cuentas: 'muchas' }, 'cuentas'], [{ nombre: 'Valido', precioMensual: 100, cuentas: 3, caracteristicas: Array(16).fill('x') }, 'caracteristicas'],
    [{ nombre: 'Valido', precioMensual: 100, cuentas: 3, maxCursos: 0 }, 'maxCursos']]) {
    r = await api(sup.token, 'POST', '/api/planes', cuerpo);
    t(`6. paquete inválido (${campo}) => 400`, r.s === 400 && !!r.j?.errores?.[campo], r.s);
  }
  r = await api(sup.token, 'POST', '/api/planes', { nombre: 'Hack', precioMensual: 100, cuentas: 3, codigo: 'PROFESIONAL', segmento: 'B2C', predeterminado: true });
  const hack = (await q('SELECT codigo, segmento, predeterminado FROM plan WHERE nombre=?', ['Hack']))[0];
  t('6. el cliente no puede fijar código, segmento ni «predeterminado»', r.s === 201 && hack.codigo === 'PAQUETE_3' && hack.segmento === 'B2B' && !hack.predeterminado, hack?.codigo);

  sec('PLANES · editar precios, nombres y características (se reflejan al instante)');
  r = await api(sup.token, 'PATCH', '/api/planes/EMPRESARIAL', { nombre: 'Empresarial Pro', precioMensual: 850000, caracteristicas: ['Soporte prioritario', 'Reportes avanzados'], descripcion: 'Para varias sedes', destacado: false });
  t('7. el supervisor actualiza nombre, precio y características', r.s === 200, r.s);
  pub = await publicos();
  t('7. la web pública lo muestra de inmediato (nombre, precio, precio por cuenta, características)', pub.EMPRESARIAL.nombre === 'Empresarial Pro' && pub.EMPRESARIAL.precioMensual === 850000 && pub.EMPRESARIAL.precioPorCuenta === 170000
    && pub.EMPRESARIAL.caracteristicas.join('|') === 'Soporte prioritario|Reportes avanzados' && !pub.EMPRESARIAL.destacado);
  r = await api(aC.token, 'GET', '/api/perfil');
  t('7. el nombre nuevo llega al perfil de las cuentas que usan el plan', r.j?.plan_nombre === 'Empresarial Pro', r.j?.plan_nombre);
  r = await api(g.token, 'GET', '/api/mi-compania/resumen');
  t('7. y a la supervisión del gerente', r.j?.compania?.plan_nombre === 'Empresarial Pro', r.j?.compania?.plan_nombre);
  r = await api(sup.token, 'GET', '/api/companias');
  t('7. y al listado de compañías', arr(r.j).find(c => c.id === compValle)?.plan_nombre === 'Empresarial Pro');
  t('7. la compañía conserva lo contratado (5 cuentas)', (await q('SELECT cuentas_contratadas c FROM compania WHERE id=?', [compValle]))[0].c === 5);
  r = await api(sup.token, 'PATCH', '/api/planes/EMPRESARIAL', { nombre: 'Empresarial', precioMensual: 799500, destacado: true });
  t('7. se puede restaurar', r.s === 200 && (await publicos()).EMPRESARIAL.precioMensual === 799500);
  r = await api(sup.token, 'PATCH', '/api/planes/EMPRESARIAL', { codigo: 'OTRO', segmento: 'B2C', predeterminado: false });
  t('8. código, segmento y «predeterminado» no se editan (sin cambios => 400)', r.s === 400, r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/NOEXISTE', { nombre: 'Nada' }); t('8. plan inexistente => 404', r.s === 404, r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/EMPRESARIAL', { precioMensual: -5 }); t('8. precio inválido => 400', r.s === 400, r.s);
  r = await api(aC.token, 'PATCH', '/api/planes/EMPRESARIAL', { precioMensual: 1 }); t('8. un administrador no edita planes (403)', r.s === 403, r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/EMPRESARIAL', { cuentas: 6 });
  t('9. no se cambian las cuentas de un plan que ya usa una compañía (409)', r.s === 409 && /compañía/.test(r.j?.error || ''), r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/PAQUETE_25', { cuentas: 30, precioMensual: 4000000 });
  t('9. sí se cambian en un paquete sin uso', r.s === 200 && (await publicos()).PAQUETE_25.cuentas === 30, r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/PROFESIONAL', { cuentas: 2 }); t('9. el plan Profesional siempre es de 1 cuenta (409)', r.s === 409, r.s);

  sec('PLANES · ocultar y eliminar');
  r = await api(sup.token, 'PATCH', '/api/planes/PAQUETE_16', { activo: false });
  pub = await publicos();
  t('10. ocultar un paquete lo retira de la web pública', r.s === 200 && !pub.PAQUETE_16);
  t('10. pero sigue en el panel del supervisor', arr((await api(sup.token, 'GET', '/api/planes')).j, 'planes').some(p => p.codigo === 'PAQUETE_16' && p.activo === false));
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Compañía con plan oculto', plan: 'PAQUETE_16' });
  t('10. no se asigna un plan oculto a una compañía nueva (400)', r.s === 400, r.s);
  for (const c of ['PROFESIONAL', 'INSTITUCIONAL']) {
    r = await api(sup.token, 'PATCH', `/api/planes/${c}`, { activo: false }); t(`11. el plan ${c} lo usa el sistema: no se oculta (409)`, r.s === 409, r.s);
  }
  r = await api(sup.token, 'DELETE', '/api/planes/EMPRESARIAL'); t('11. un plan predeterminado no se elimina (409)', r.s === 409, r.s);
  r = await api(sup.token, 'DELETE', '/api/planes/PAQUETE_16');
  t('11. un paquete sin uso sí se elimina', r.s === 200 && (await q('SELECT 1 FROM plan WHERE codigo=?', ['PAQUETE_16'])).length === 0, r.s);
  r = await api(aC.token, 'DELETE', '/api/planes/PAQUETE_15'); t('11. un administrador no elimina paquetes (403)', r.s === 403, r.s);

  sec('PAQUETES · asignar a una compañía y respetar el cupo elegido');
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Compañía de siete cuentas', plan: 'PAQUETE_7' });
  const comp7 = r.j?.id;
  const f7 = comp7 ? (await q('SELECT tipo, plan, cuentas_contratadas FROM compania WHERE id=?', [comp7]))[0] : null;
  t('12. crea una compañía con el paquete de 7 cuentas', r.s === 201 && f7.tipo === 'EMPRESARIAL' && f7.plan === 'PAQUETE_7' && f7.cuentas_contratadas === 7, r.s);
  const cuenta = (n) => ({ nombre_completo: `Administrador Siete ${String.fromCharCode(65 + n)}`, nombre_usuario: `adm_siete_${n}`, email: `adm_siete_${n}@mayzer.test`,
    contrasena: 'Mayzer2026*z', compania_id: comp7, sede: { ciudad_id: ciudadId, nombre: `Cuenta Siete ${n}`, direccion: 'Calle 1 # 2-3', telefono: '6020001111', email: `siete${n}@mayzer.test` } });
  const res7 = [];
  for (let n = 0; n < 7; n++) res7.push((await api(sup.token, 'POST', '/api/admin-usuarios', cuenta(n))).s);
  t('12. permite exactamente 7 cuentas institucionales', res7.every(s => s === 201), res7.join(','));
  r = await api(sup.token, 'POST', '/api/admin-usuarios', cuenta(7));
  t('12. la octava supera el cupo (409)', r.s === 409, r.s);
  r = await api(sup.token, 'POST', `/api/companias/${comp7}/gerente`, { nombre_completo: 'Gerente Siete', nombre_usuario: 'ger_siete', email: 'ger_siete@mayzer.test', contrasena: 'Mayzer2026*z' });
  t('12. y el gerente de ese paquete se crea con normalidad', r.s === 201, r.s);
  const gs = await login('ger_siete', 'Mayzer2026*z');
  r = await api(gs.token, 'GET', '/api/mi-compania/resumen');
  t('12. el gerente ve «7 de 7» con el nombre del paquete', r.s === 200 && r.j.compania.cuentas_contratadas === 7 && r.j.consolidado.cuentas_usadas === 7 && r.j.compania.plan_nombre === 'Paquete 7 cuentas', r.s);
  r = await api(sup.token, 'PATCH', '/api/planes/PAQUETE_7', { cuentas: 8 }); t('12. un paquete contratado no cambia de cuentas (409)', r.s === 409, r.s);
  r = await api(sup.token, 'DELETE', '/api/planes/PAQUETE_7'); t('12. ni se elimina mientras esté contratado (409)', r.s === 409, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${comp7}`, { plan: 'PAQUETE_9' });
  t('13. ampliar a un paquete mayor (9 cuentas) actualiza el cupo contratado', r.s === 200 && (await q('SELECT cuentas_contratadas c FROM compania WHERE id=?', [comp7]))[0].c === 9, r.s);
  r = await api(sup.token, 'PATCH', `/api/companias/${comp7}`, { plan: 'PAQUETE_6' });
  t('13. reducir por debajo de las cuentas en uso es rechazado (409)', r.s === 409, r.s);
  const fkMal = await q("SELECT COUNT(*) n FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='compania' AND CONSTRAINT_NAME='fk_compania_plan'");
  let rechazado = false; try { await pool.query("INSERT INTO compania (nombre,tipo,plan,cuentas_contratadas) VALUES ('Sin plan','EMPRESARIAL','NO_EXISTE',1)"); } catch { rechazado = true; }
  t('13. la BD rechaza una compañía con un plan inexistente (FK)', fkMal[0].n === 1 && rechazado);

  sec('PLAN PROFESIONAL · los límites editados rigen de inmediato');
  r = await api(sup.token, 'POST', '/api/companias', { nombre: 'Profesional de prueba límites', plan: 'PROFESIONAL' });
  const compPro = r.j?.id;
  r = await api(sup.token, 'POST', '/api/admin-usuarios', { nombre_completo: 'Pro Limites', nombre_usuario: 'pro_limites', email: 'pro_limites@mayzer.test', contrasena: 'Mayzer2026*z', compania_id: compPro,
    sede: { ciudad_id: ciudadId, nombre: 'Cuenta Pro Limites', direccion: 'Calle 1 # 2-3', telefono: '6020001111', email: 'prolimites@mayzer.test' } });
  const pro = await login('pro_limites', 'Mayzer2026*z');
  const curso = (n) => ({ nombre: `Curso limite ${n}`, intensidad_horaria: 8, descripcion: 'prueba' });
  r = await api(sup.token, 'PATCH', '/api/planes/PROFESIONAL', { maxCursos: 1, precioMensual: 89900 });
  t('14. el supervisor reduce el límite de cursos del plan Profesional a 1', r.s === 200, r.s);
  t('14. la web lo refleja (precio y «Hasta 1 curso activo»)', (await publicos()).PROFESIONAL.precioMensual === 89900 && (await publicos()).PROFESIONAL.caracteristicas.includes('Hasta 1 curso activo'));
  const c1 = await api(pro.token, 'POST', '/api/cursos', curso(1)); const c2 = await api(pro.token, 'POST', '/api/cursos', curso(2));
  t('14. el servidor aplica el nuevo tope (1 curso permitido, el 2.º rechazado)', c1.s === 201 && c2.s === 403 && /hasta 1/.test(c2.j?.error || ''), `${c1.s}/${c2.s}`);
  r = await api(sup.token, 'PATCH', '/api/planes/PROFESIONAL', { maxCursos: '', precioMensual: 79900 });
  const c3 = await api(pro.token, 'POST', '/api/cursos', curso(3));
  t('14. al dejar el límite vacío («sin tope») ya se pueden crear más', r.s === 200 && c3.s === 201 && (await publicos()).PROFESIONAL.maxCursos === null, `${r.s}/${c3.s}`);
  await api(sup.token, 'PATCH', '/api/planes/PROFESIONAL', { maxCursos: 3 });
  t('14. y se restaura el límite original', (await publicos()).PROFESIONAL.maxCursos === 3);

  sec('CONTACTO comercial · plan de interés');
  const com = { nombre: 'Laura Gómez', organizacion: 'Instituto Demo', email: 'laura@instituto-demo.co', telefono: '3001234567', tipo_cliente: 'EMPRESARIAL', cuentas: 9, motivo: 'COTIZACION', mensaje: 'Queremos cotizar nueve cuentas.', plan: 'PAQUETE_9' };
  r = await api(null, 'POST', '/api/public/contacto/comercial', com);
  t('15. registra el plan de interés (un paquete personalizado)', r.s === 201 && (await q('SELECT plan_interes p FROM contacto_solicitud WHERE id=?', [r.j?.id]))[0].p === 'PAQUETE_9', r.s);
  r = await api(sup.token, 'GET', '/api/contactos?tipo=COMERCIAL');
  t('15. el supervisor lo ve en la bandeja', arr(r.j).some(x => x.plan_interes === 'PAQUETE_9'));
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, plan: 'NO_EXISTE' }); t('16. plan inexistente => 400', r.s === 400 && !!r.j?.errores?.plan, r.s);
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, plan: 'PROFESIONAL' }); t('16. plan B2C para un cliente empresarial => 400', r.s === 400 && !!r.j?.errores?.plan, r.s);
  await api(sup.token, 'PATCH', '/api/planes/PAQUETE_13', { activo: false });
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, plan: 'PAQUETE_13' }); t('16. plan oculto => 400', r.s === 400, r.s);
  r = await api(null, 'POST', '/api/public/contacto/comercial', { ...com, plan: undefined }); t('16. el plan es opcional', r.s === 201, r.s);

  // ───────────────── TIPO DE SOLICITANTE: INSTITUCIÓN ─────────────────
  sec('SOLICITUD pública · Empresa, Institución e Independiente');
  const cursoC = (await q('SELECT id FROM curso WHERE sede_id=? AND activo=1 AND deleted_at IS NULL ORDER BY id LIMIT 1', [sedeC]))[0].id;
  let doc = 7700000;
  const solicitud = (tipo, nombre, nit) => {
    const f = new FormData(); doc += 1;
    const asp = { nombre1: 'Eva', apellido1: 'Gomez', tipo_documento: 'CC', numero_documento: String(doc), email: `eva${doc}@test.co`, telefono: '3001234567', fecha_nacimiento: '1995-05-05', medico: {}, contacto: { nombre: 'Luis', telefono: '3007654321' }, laboral: { nivel_academico: 'Técnico' } };
    f.append('data', JSON.stringify({ tipo_entidad: tipo, ciudad_sede_id: ciudadId, sede_id: sedeC, curso_id: cursoC,
      empresa: tipo === 'persona' ? { nombre: 'Eva Gomez', nit: String(doc), email: asp.email, telefono: asp.telefono, nombre_contacto: 'Eva Gomez', ciudad_id: ciudadId } : { nombre, nit, email: 'contacto@inst.co', telefono: '3001112233', nombre_contacto: 'Carlos Ruiz', ciudad_id: ciudadId },
      aspirantes: [asp] }));
    f.append('pdf_0', new Blob(['%PDF-1.4 x'], { type: 'application/pdf' }), 'x.pdf');
    return f;
  };
  r = await api(null, 'POST', '/api/public/solicitud', solicitud('institucion', 'Institución Educativa Demo', '9001110001'));
  t('17. el formulario acepta el tipo «Institución»', r.s === 201, r.s + ' ' + (r.j?.error || ''));
  t('17. queda guardado como «institucion»', (await q("SELECT tipo_entidad t FROM empresa WHERE nit='9001110001'"))[0]?.t === 'institucion');
  r = await api(null, 'POST', '/api/public/solicitud', solicitud('grupo SENA', 'Grupo Antiguo Demo', '9001110002'));
  t('18. un formulario en caché que aún envía «grupo SENA» se acepta como Institución', r.s === 201 && (await q("SELECT tipo_entidad t FROM empresa WHERE nit='9001110002'"))[0]?.t === 'institucion', r.s + ' ' + (r.j?.error || ''));
  r = await api(null, 'POST', '/api/public/solicitud', solicitud('empresa', 'Empresa Demo SAS', '9001110003')); t('19. Empresa sigue funcionando', r.s === 201, r.s);
  r = await api(null, 'POST', '/api/public/solicitud', solicitud('persona', '', '')); t('19. Independiente sigue funcionando', r.s === 201, r.s + ' ' + (r.j?.error || ''));
  r = await api(null, 'POST', '/api/public/solicitud', solicitud('club', 'Club X', '9001110004')); t('19. un tipo desconocido => 400', r.s === 400, r.s);

  sec('PANEL · columna de tipo y módulo de instituciones');
  r = await api(aC.token, 'GET', '/api/solicitudes?limit=100');
  const sols = arr(r.j, 'solicitudes');
  t('20. las solicitudes muestran el tipo (institucion, empresa, persona)', ['institucion', 'empresa', 'persona'].every(tp => sols.some(s => s.tipo_entidad === tp)), [...new Set(sols.map(s => s.tipo_entidad))].join(','));
  r = await api(aC.token, 'GET', '/api/solicitudes?tipo_entidad=institucion&limit=100');
  t('20. se filtran por Institución', arr(r.j, 'solicitudes').length === 2 && arr(r.j, 'solicitudes').every(s => s.tipo_entidad === 'institucion'), arr(r.j, 'solicitudes').length);
  r = await api(aC.token, 'GET', '/api/solicitudes?tipo_entidad=grupo%20SENA&limit=100');
  t('20. el filtro antiguo «grupo SENA» sigue funcionando como Institución', arr(r.j, 'solicitudes').length === 2, arr(r.j, 'solicitudes').length);
  r = await api(aC.token, 'GET', '/api/aspirantes?limit=200');
  t('20. los aspirantes también informan el tipo', arr(r.j, 'aspirantes').some(a => a.tipo_entidad === 'institucion'), arr(r.j, 'aspirantes').length);
  r = await api(aC.token, 'GET', '/api/empresas?tipo_entidad=institucion&limit=100');
  const insts = arr(r.j, 'empresas');
  t('21. el directorio de instituciones lista solo instituciones', r.s === 200 && insts.length === 2 && insts.every(e => e.tipo_entidad === 'institucion') && insts.some(e => e.nombre === 'Institución Educativa Demo'), insts.length);
  t('21. con el conteo de solicitudes y aspirantes', insts.every(e => Number(e.total_solicitudes) >= 1 && Number(e.total_aspirantes) >= 1));
  r = await api(aC.token, 'GET', '/api/empresas?tipo_entidad=empresa,persona&limit=100');
  t('21. el directorio de empresas ya no incluye instituciones', arr(r.j, 'empresas').length > 0 && arr(r.j, 'empresas').every(e => e.tipo_entidad !== 'institucion'));
  r = await api(aC.token, 'GET', '/api/empresas?limit=100');
  t('21. sin filtro se listan todos (compatibilidad)', arr(r.j, 'empresas').some(e => e.tipo_entidad === 'institucion') && arr(r.j, 'empresas').some(e => e.tipo_entidad === 'empresa'));
  r = await api(aN.token, 'GET', '/api/empresas?tipo_entidad=institucion&limit=100');
  t('21. otra sede no ve las instituciones de Centro', r.s === 200 && !arr(r.j, 'empresas').some(e => e.nombre === 'Institución Educativa Demo'), arr(r.j, 'empresas').length);
  for (const [tk, n] of [[iC.token, 'instructor'], [sup.token, 'supervisor'], [g.token, 'gerente']]) {
    r = await api(tk, 'GET', '/api/empresas?tipo_entidad=institucion'); t(`21. el ${n} no accede al módulo de instituciones (403)`, r.s === 403, r.s);
  }

  // ───────────────── REPORTES DE PROBLEMAS ─────────────────
  sec('REPORTES DE PROBLEMAS · desde el panel de administradores e instructores');
  r = await api(aC.token, 'POST', '/api/reportes-problema', { tipo: 'ERROR', nota: 'La pantalla de cursos no carga la lista completa.' });
  t('22. el administrador crea un reporte con solo el tipo y la nota', r.s === 201 && r.j?.id, r.s);
  const f1 = (await q('SELECT * FROM reporte_problema WHERE id=?', [r.j?.id]))[0];
  const adm = (await q("SELECT id, nombre_completo, email FROM usuario WHERE nombre_usuario='admin_centro1'"))[0];
  t('22. el sistema completa sus datos desde el perfil (nombre, correo, rol)', f1.usuario_id === adm.id && f1.nombre === adm.nombre_completo && f1.email === adm.email && f1.rol === 'ADMIN', f1?.rol);
  t('22. y su cuenta institucional, compañía, plan y tipo de cuenta', f1.sede_id === sedeC && f1.sede_nombre === 'Sede Centro' && f1.compania_id === compValle && f1.compania_nombre === 'Compañía Demo Valle' && f1.plan === 'EMPRESARIAL' && f1.tipo_cuenta === 'EMPRESARIAL');
  t('22. además de la versión de la aplicación y el navegador', f1.version_app === mayzerVersion && !!f1.navegador && f1.estado === 'NUEVA', `${f1.version_app}`);
  r = await api(aC.token, 'POST', '/api/reportes-problema', { tipo: 'ACCESO', nota: 'No puedo entrar a la sección de reportes.', nombre: 'Otra Persona', email: 'otra@x.co', usuario_id: 1, sede_id: 3, rol: 'SUPERVISOR', compania_nombre: 'Falsa SAS', estado: 'CERRADA' });
  const f2 = (await q('SELECT * FROM reporte_problema WHERE id=?', [r.j?.id]))[0];
  t('23. lo que el cliente envíe de más se ignora (no se reporta «a nombre de» otro)', r.s === 201 && f2.usuario_id === adm.id && f2.nombre === adm.nombre_completo && f2.sede_id === sedeC && f2.rol === 'ADMIN' && f2.compania_nombre === 'Compañía Demo Valle' && f2.estado === 'NUEVA');
  r = await api(iC.token, 'POST', '/api/reportes-problema', { tipo: 'CONSULTA', nota: 'No sé cómo registrar un grupo nuevo.' });
  const f3 = (await q('SELECT * FROM reporte_problema WHERE id=?', [r.j?.id]))[0];
  t('24. el instructor también reporta, con sus propios datos', r.s === 201 && f3.rol === 'INSTRUCTOR' && f3.sede_id === sedeC && f3.nombre === (await q("SELECT nombre_completo n FROM usuario WHERE nombre_usuario='ins_centro1'"))[0].n);
  for (const [cuerpo, campo] of [[{ tipo: 'OTRO', nota: 'Una nota suficientemente larga.' }, 'tipo'], [{ nota: 'Una nota suficientemente larga.' }, 'tipo'],
    [{ tipo: 'ERROR', nota: 'corta' }, 'nota'], [{ tipo: 'ERROR' }, 'nota'], [{ tipo: 'ERROR', nota: 'x'.repeat(2001) }, 'nota']]) {
    r = await api(aC.token, 'POST', '/api/reportes-problema', cuerpo); t(`25. reporte inválido (${campo}) => 400`, r.s === 400 && !!r.j?.errores?.[campo], r.s);
  }
  const nota = { tipo: 'ERROR', nota: 'Una nota suficientemente larga.' };
  for (const [tk, n, esperado] of [[g.token, 'gerente', 403], [sup.token, 'supervisor', 403], [null, 'anónimo', 401]]) {
    r = await api(tk, 'POST', '/api/reportes-problema', nota); t(`26. el ${n} no crea reportes desde el panel (${esperado})`, r.s === esperado, r.s);
  }
  r = await api(aC.token, 'GET', '/api/reportes-problema/mios');
  t('27. «mis reportes» muestra solo los propios (2), el más reciente primero', r.s === 200 && arr(r.j).length === 2 && arr(r.j).every(x => x.id === f1.id || x.id === f2.id) && arr(r.j)[0].id === f2.id, arr(r.j).length);
  r = await api(iC.token, 'GET', '/api/reportes-problema/mios'); t('27. el instructor ve solo el suyo', arr(r.j).length === 1 && arr(r.j)[0].id === f3.id);
  r = await api(sup.token, 'GET', '/api/reportes-problema');
  const todos = arr(r.j);
  t('28. el supervisor ve todos los reportes con los datos del reportante', r.s === 200 && todos.length >= 3 && todos.every(x => x.nombre && x.email && x.rol), todos.length);
  r = await api(sup.token, 'GET', '/api/reportes-problema?tipo=ACCESO&estado=NUEVA'); t('28. y los filtra por tipo y estado', arr(r.j).length === 1 && arr(r.j)[0].id === f2.id, arr(r.j).length);
  r = await api(sup.token, 'GET', '/api/reportes-problema?tipo=MAL'); t('28. filtro inválido => 400', r.s === 400, r.s);
  for (const [tk, n] of [[aC.token, 'administrador'], [iC.token, 'instructor'], [g.token, 'gerente']]) {
    r = await api(tk, 'GET', '/api/reportes-problema'); t(`29. el ${n} no accede a la bandeja de reportes (403)`, r.s === 403, r.s);
    r = await api(tk, 'PATCH', `/api/reportes-problema/${f1.id}/estado`, { estado: 'CERRADA' }); t(`29. el ${n} no cambia el estado (403)`, r.s === 403, r.s);
  }
  r = await api(sup.token, 'PATCH', `/api/reportes-problema/${f1.id}/estado`, { estado: 'EN_GESTION' });
  t('30. el supervisor atiende un reporte', r.s === 200 && (await q('SELECT estado, atendido_por FROM reporte_problema WHERE id=?', [f1.id]))[0].estado === 'EN_GESTION', r.s);
  r = await api(aC.token, 'GET', '/api/reportes-problema/mios'); t('30. el reportante ve el nuevo estado', arr(r.j).find(x => x.id === f1.id)?.estado === 'EN_GESTION');
  r = await api(sup.token, 'PATCH', `/api/reportes-problema/${f1.id}/estado`, { estado: 'BORRADO' }); t('30. estado inválido => 400', r.s === 400, r.s);
  r = await api(sup.token, 'PATCH', '/api/reportes-problema/999999/estado', { estado: 'CERRADA' }); t('30. reporte inexistente => 404', r.s === 404, r.s);
  let ultimo = 0; let primero429 = 0;
  for (let i = 1; i <= 12; i++) { const x = await api(aK.token, 'POST', '/api/reportes-problema', nota); ultimo = x.s; if (x.s === 429 && !primero429) primero429 = i; }
  t('31. el límite por usuario frena el abuso (429 desde el reporte 11)', ultimo === 429 && primero429 === 11, `429 desde ${primero429}`);
  r = await api(aC.token, 'POST', '/api/reportes-problema', nota); t('31. el límite es por usuario: los demás no se ven afectados', r.s === 201, r.s);
  const huerf = await q('SELECT COUNT(*) n FROM reporte_problema WHERE usuario_id IS NULL');
  t('32. los reportes conservan la «foto» del reportante aunque se elimine el usuario (FK SET NULL)', (await q("SELECT delete_rule d FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='reporte_problema' AND REFERENCED_TABLE_NAME='usuario' LIMIT 1"))[0].d === 'SET NULL' && huerf[0].n === 0);
  r = await api(null, 'POST', '/api/public/contacto/soporte', { nombre: 'X', email: 'x@x.co' });
  t('33. el formulario público de soporte ya no existe (404)', r.s === 404, r.s);

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error('ERROR en la ejecución de pruebas:', e); try { await pool.end(); } catch {} process.exit(2); });
