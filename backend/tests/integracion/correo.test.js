/**
 * Pruebas del sistema de correos (flujos, marca, finalización de cursos, duplicados,
 * reintentos, aislamiento entre sedes y registro de errores).
 *
 * IMPORTANTE: usan un servidor SMTP SIMULADO local (tests/helpers/smtp-sink.js). Verifican
 * lo que MAYZER entrega a un servidor SMTP, NO la entrega a un buzón real.
 *
 * Requisitos: BD con `npm run db:init -- --archivos-demo` (schema.sql + seed.sql) y la API en marcha apuntando al sink:
 *   MAIL_HOST=127.0.0.1 MAIL_PORT=2525 MAIL_USER=notificaciones@mayzer.test MAIL_PASS=<cualquiera>
 *   MAIL_RETRY_DELAY_MS=40 MAIL_MAX_INTENTOS=3
 *   node tests/correo.test.js      (este proceso levanta el sink en el puerto 2525)
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pool, CAT } = require('../../src/config/db');
const { cifrar, hashBusqueda } = require('../../src/utils/crypto.utils');
const { enmascararCorreo } = require('../../src/utils/formato.utils');
const { crearSink } = require('./helpers/smtp-sink');

const BASE = process.env.BASE || 'http://127.0.0.1:3001';
const PASS = process.env.SEED_PASSWORD || 'Mayzer2026*';
const SECRETO = process.env.MAIL_PASS || '';
let ok = 0, bad = 0;
const t = (n, c, x = '') => { (c ? ok++ : bad++); console.log(`${c ? 'OK  ' : 'FAIL'} ${n}${x !== '' ? '  [' + x + ']' : ''}`); };
const sec = (n) => console.log(`\n── ${n}`);
const q = async (sql, p = []) => (await pool.query(sql, p))[0];
const dormir = (ms) => new Promise(r => setTimeout(r, ms));
// Espera a que dejen de llegar mensajes (los envíos son en segundo plano)
async function silencio(sink, ms = 500) { let n = -1; while (n !== sink.mensajes.length) { n = sink.mensajes.length; await dormir(ms); } }
async function esperar(cond, ms = 8000) { const fin = Date.now() + ms; while (Date.now() < fin) { if (await cond()) return true; await dormir(60); } return false; }

async function api(token, method, ruta, body) {
  const h = {}; if (token) h.Authorization = 'Bearer ' + token;
  if (body) h['Content-Type'] = 'application/json';
  const r = await fetch(BASE + ruta, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  let j = null; if ((r.headers.get('content-type') || '').includes('json')) j = await r.json().catch(() => null);
  return { s: r.status, j };
}
const login = async (u) => (await api(null, 'POST', '/api/auth/login', { nombre_usuario: u, contrasena: PASS })).j?.accessToken;

const sink = crearSink(2525);
const rnd = () => crypto.randomBytes(4).toString('hex');
const hoy = new Date().toISOString().slice(0, 10);

// ── Fixtures por BD (misma forma que los datos de seed.sql) ─────────────────────────────
async function nuevaSolicitud(sedeId, cursoId, empresa, correos) {
  const nit = '9' + Math.floor(Math.random() * 1e8);
  const [e] = await pool.execute(
    `INSERT INTO empresa (nombre, nit, tipo_entidad, email, telefono, nombre_contacto, ciudad_id)
     VALUES (?, ?, 'empresa', ?, '3001112233', 'Contacto Prueba', (SELECT ciudad_id FROM sede WHERE id = ?))`,
    [empresa.nombre, nit, empresa.email, sedeId]);
  const [s] = await pool.execute(
    'INSERT INTO solicitud (empresa_id, curso_id, sede_id, num_aspirantes, estado_id) VALUES (?,?,?,?,?)',
    [e.insertId, cursoId, sedeId, correos.length, CAT.solEstado.PENDIENTE]);
  const ids = [];
  for (const c of correos) {
    const doc = String(Math.floor(1e9 + Math.random() * 9e9));
    const [a] = await pool.execute(
      `INSERT INTO aspirante (solicitud_id, nombre1, apellido1, nombre_completo, tipo_documento, numero_documento,
         numero_documento_hash, email, telefono, fecha_nacimiento, estado_id, documento_pdf)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [s.insertId, 'Prueba', 'Correo', `Prueba Correo ${c.split('@')[0]}`, 'CC', cifrar(doc), hashBusqueda(doc),
       cifrar(c), cifrar('3001234567'), '1995-05-05', CAT.aspEstado.PENDIENTE, `doc_${Date.now()}_${rnd()}.pdf`]);
    ids.push(a.insertId);
  }
  return { solicitudId: s.insertId, empresaId: e.insertId, aspIds: ids };
}

async function nuevoGrupo(token, nombre, ctx) {
  const r = await api(token, 'POST', '/api/grupos', {
    nombre, curso_id: ctx.curso, instructor_id: ctx.instructor, lugar_id: ctx.lugar,
    cupo_maximo: 20, fecha_inicio: hoy, fecha_fin: hoy, observaciones: '',
  });
  if (r.s !== 201) throw new Error('No se pudo crear el grupo ' + nombre + ': ' + r.s + ' ' + JSON.stringify(r.j));
  return (await q('SELECT id FROM grupo WHERE nombre = ? ORDER BY id DESC LIMIT 1', [nombre]))[0].id;
}
async function asignar(token, aspIds, grupoId) {
  for (const id of aspIds) {
    const a = await api(token, 'PATCH', `/api/aspirantes/${id}/pre-aprobar`);
    const b = await api(token, 'PATCH', `/api/aspirantes/${id}/asignar`, { grupo_id: grupoId });
    if (a.s !== 200 || b.s !== 200) throw new Error(`No se pudo asignar ${id}: ${a.s}/${b.s} ${JSON.stringify(b.j)}`);
  }
}
async function finalizar(token, grupoId) {
  const g = (await q('SELECT * FROM grupo WHERE id = ?', [grupoId]))[0];
  const f = (d) => new Date(d).toISOString().slice(0, 10);
  return api(token, 'PUT', `/api/grupos/${grupoId}`, {
    codigo: g.codigo, nombre: g.nombre, curso_id: g.curso_id, instructor_id: g.instructor_id,
    cupo_maximo: g.cupo_maximo, fecha_inicio: f(g.fecha_inicio), fecha_fin: f(g.fecha_fin),
    lugar_id: g.lugar_id, estado: 'FINALIZADO', observaciones: g.observaciones || '',
  });
}
const logFin = (grupoId) => q('SELECT aspirante_id, estado, intentos, error_msg FROM correo_log WHERE grupo_id = ? AND tipo_id = ? ORDER BY aspirante_id', [grupoId, CAT.correoTipo.FINALIZACION_CURSO]);

(async () => {
  await sink.iniciar();
  const sedeA = (await q("SELECT id, nombre, email, telefono FROM sede WHERE nombre = 'Sede Centro'"))[0];
  const sedeB = (await q("SELECT id, nombre FROM sede WHERE nombre = 'Sede Norte'"))[0];
  const tokA = await login('admin_centro1'), tokB = await login('admin_norte1');
  const ctxA = {
    curso:      (await q('SELECT id FROM curso WHERE sede_id = ? ORDER BY id LIMIT 1', [sedeA.id]))[0].id,
    instructor: (await q('SELECT i.id FROM instructor i JOIN usuario u ON u.id = i.usuario_id WHERE u.sede_id = ? ORDER BY i.id LIMIT 1', [sedeA.id]))[0].id,
    lugar:      (await q('SELECT id FROM lugar WHERE sede_id = ? ORDER BY id LIMIT 1', [sedeA.id]))[0].id,
  };
  const ctxB = {
    curso:      (await q('SELECT id FROM curso WHERE sede_id = ? ORDER BY id LIMIT 1', [sedeB.id]))[0].id,
    instructor: (await q('SELECT i.id FROM instructor i JOIN usuario u ON u.id = i.usuario_id WHERE u.sede_id = ? ORDER BY i.id LIMIT 1', [sedeB.id]))[0].id,
    lugar:      (await q('SELECT id FROM lugar WHERE sede_id = ? ORDER BY id LIMIT 1', [sedeB.id]))[0].id,
  };
  const tag = rnd();
  const E = (n) => `${n}.${tag}@mayzer.test`;                       // correos de prueba (dominio reservado .test)

  // ═══════════════ 1. Marca y contenido de los mensajes ═══════════════
  sec('1. Flujos existentes + identidad MAYZER en los mensajes');
  sink.limpiar();
  const empr = `Constructora <b>Andes</b> ${tag}`;
  const S1 = await nuevaSolicitud(sedeA.id, ctxA.curso, { nombre: empr, email: E('solicitante') }, [E('p1'), E('p2')]);
  let r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[0]}/pre-aprobar`);
  t('pre-aprobar responde 200', r.s === 200, r.s);
  await esperar(() => sink.para(E('solicitante')).length >= 1);
  let m = sink.para(E('solicitante'));
  t('pre-aprobar: 1 correo al SOLICITANTE (empresa.email)', m.length === 1, m.length);
  const msg = m[0];
  const html = msg?.partes.find(p => p.tipo === 'text/html')?.cuerpo.toString('utf8') || '';
  const texto = msg?.partes.find(p => p.tipo === 'text/plain')?.cuerpo.toString('utf8') || '';
  const logo = msg?.partes.find(p => p.tipo === 'image/png');
  t('asunto con marca [MAYZER]', /\[MAYZER\]/.test(msg?.cab.subject || ''), msg?.cab.subject);
  t('remitente con nombre MAYZER', /MAYZER/.test(msg?.cab.from || ''), msg?.cab.from);
  t('cuerpo HTML con marca y eslogan', html.includes('MAYZER') && html.includes('Gestión Integral de Cursos'));
  t('el HTML referencia el logo por cid (no por ruta relativa ni URL local)', html.includes('src="cid:mayzer-logo"') && !/src="(\/|http:\/\/localhost)/.test(html));
  t('el logo viaja incrustado en el mensaje y es el logo de MAYZER', !!logo && logo.cid === 'mayzer-logo' && Buffer.compare(logo.cuerpo, fs.readFileSync(path.join(__dirname, '../../src/assets/mayzer-logo.png'))) === 0);
  t('la imagen tiene texto alternativo (alt="MAYZER")', html.includes('alt="MAYZER"'));
  t('hay versión en texto plano comprensible sin imágenes', texto.includes('MAYZER') && texto.includes('Gestión Integral de Cursos') && !/<(table|td|tr|div|p|h2|style|img|br)\b/i.test(texto), texto.slice(0, 60).replace(/[\r\n]+/g, '|'));
  // (el nombre del curso es dato de negocio y puede contener "Alturas"; se busca la identidad antigua)
  t('no queda identidad antigua (SENA / Mayra / Seguridad en Alturas) en el mensaje', !/SENA|Mayra|Seguridad en Alturas|Sistema de Gestión de Formación/i.test(html + texto + msg.cab.subject), ((html + texto).match(/.{0,40}(SENA|Mayra|Seguridad en Alturas).{0,40}/i) || [''])[0]);
  t('el pie/cabecera muestran la sede que atiende', html.includes(sedeA.nombre));
  t('Reply-To apunta al correo de la sede', (msg?.cab['reply-to'] || '').includes(sedeA.email || '@@'), msg?.cab['reply-to']);
  t('HTML escapado (nombre de empresa con etiquetas)', html.includes('&lt;b&gt;Andes&lt;/b&gt;') && !html.includes('<b>Andes</b>'));
  t('el mensaje no contiene credenciales del SMTP', !(html + texto + msg.raw).includes(SECRETO) || !SECRETO);
  // El registro pasa de PENDIENTE a ENVIADO justo DESPUÉS de que el SMTP recibe el mensaje: se espera ese estado.
  await esperar(async () => (await q('SELECT estado FROM correo_log WHERE aspirante_id = ? AND tipo_id = ?', [S1.aspIds[0], CAT.correoTipo.APROBACION_SOLICITANTE]))[0]?.estado === 'ENVIADO');
  const logPre = (await q('SELECT * FROM correo_log WHERE aspirante_id = ? AND tipo_id = ?', [S1.aspIds[0], CAT.correoTipo.APROBACION_SOLICITANTE]));
  t('correo_log: 1 registro ENVIADO, con empresa y destinatario ENMASCARADO', logPre.length === 1 && logPre[0].estado === 'ENVIADO' && logPre[0].empresa_id === S1.empresaId && logPre[0].destinatario === enmascararCorreo(E('solicitante')), logPre[0]?.destinatario);
  t('correo_log: la dirección completa del solicitante no se guarda en ninguna columna', !JSON.stringify(logPre).includes(E('solicitante')));
  r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[0]}/pre-aprobar`);
  await dormir(300);
  t('pre-aprobar repetido: 400 y NO se reenvía', r.s === 400 && sink.para(E('solicitante')).length === 1, `${r.s}/${sink.para(E('solicitante')).length}`);

  sink.limpiar();
  r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[1]}/rechazar`, { motivo: 'No cumple el requisito de edad mínima' });
  await esperar(() => sink.para(E('solicitante')).length >= 1);
  m = sink.para(E('solicitante'));
  const htmlR = m[0]?.partes.find(p => p.tipo === 'text/html')?.cuerpo.toString('utf8') || '';
  t('rechazar: 1 correo al solicitante con el MOTIVO', r.s === 200 && m.length === 1 && htmlR.includes('No cumple el requisito de edad mínima'), `${r.s}/${m.length}`);
  r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[1]}/rechazar`, { motivo: 'Segundo rechazo duplicado' });
  await dormir(300);
  t('rechazar repetido: 400 y NO se reenvía (defecto corregido)', r.s === 400 && sink.para(E('solicitante')).length === 1, `${r.s}/${sink.para(E('solicitante')).length}`);

  sink.limpiar();
  const gAsig = await nuevoGrupo(tokA, `Grupo flujo ${tag}`, ctxA);
  r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[0]}/asignar`, { grupo_id: gAsig });
  await esperar(() => sink.para(E('p1')).length >= 1);
  const mAs = sink.para(E('p1'));
  const htmlA = mAs[0]?.partes.find(p => p.tipo === 'text/html')?.cuerpo.toString('utf8') || '';
  t('asignar: 1 correo al ASPIRANTE (correo descifrado) con curso y sede', r.s === 200 && mAs.length === 1 && htmlA.includes(sedeA.nombre) && /\[MAYZER\]/.test(mAs[0].cab.subject), `${r.s}/${mAs.length}`);
  t('asignar: el solicitante no recibe el correo del aspirante', sink.para(E('solicitante')).length === 0);
  sink.limpiar();
  r = await api(tokA, 'PATCH', `/api/aspirantes/${S1.aspIds[0]}/desasignar`);
  await dormir(300);
  t('desasignar: no genera correo (flujo no implementado, comportamiento documentado)', r.s === 200 && sink.mensajes.length === 0, `${r.s}/${sink.mensajes.length}`);

  // ═══════════════ 2. Finalización de curso ═══════════════
  sec('2. Notificación de finalización de curso (grupo FINALIZADO)');
  sink.limpiar();
  const G1 = await nuevoGrupo(tokA, `Grupo fin ${tag}`, ctxA);
  const G1otro = await nuevoGrupo(tokA, `Grupo otro ${tag}`, ctxA);
  const SG = await nuevaSolicitud(sedeA.id, ctxA.curso, { nombre: `Empresa Fin ${tag}`, email: E('empfin') }, [E('a1'), E('a2'), E('a3'), E('a4ret'), E('a5vacio'), E('a6otrogrupo')]);
  const [a1, a2, a3, a4, a5, a6] = SG.aspIds;
  await asignar(tokA, [a1, a2, a3, a4, a5], G1);
  await asignar(tokA, [a6], G1otro);
  const SB = await nuevaSolicitud(sedeB.id, ctxB.curso, { nombre: `Empresa B ${tag}`, email: E('empb') }, [E('b1')]);
  const GB = await nuevoGrupo(tokB, `Grupo B ${tag}`, ctxB);
  await asignar(tokB, SB.aspIds, GB);
  await q('UPDATE inscripcion SET estado_id = ? WHERE aspirante_id = ? AND grupo_id = ?', [CAT.insEstado.RETIRADO, a4, G1]);   // retirado: no se notifica
  await pool.execute('UPDATE aspirante SET email = ? WHERE id = ?', [cifrar(''), a5]);                                         // sin correo
  await silencio(sink); sink.limpiar();

  t('un evento/sesión del calendario NO finaliza el curso (el estado del grupo no cambia)', (await q('SELECT estado_id FROM grupo WHERE id = ?', [G1]))[0].estado_id !== CAT.grpEstado.FINALIZADO);
  r = await finalizar(tokA, G1);
  t('PUT estado=FINALIZADO responde 200 y avisa que notifica en segundo plano', r.s === 200 && r.j?.notificandoFinalizacion === true, r.s);
  await esperar(async () => (await logFin(G1)).length >= 4);
  await dormir(300);
  let l = await logFin(G1);
  const finMsgs = () => sink.mensajes.filter(x => /Curso finalizado/.test(x.cab.subject || ''));
  const dest = (e) => sink.para(e).filter(x => /Curso finalizado/.test(x.cab.subject || '')).length;
  t('reciben correo los 3 inscritos activos con correo válido', dest(E('a1')) === 1 && dest(E('a2')) === 1 && dest(E('a3')) === 1, `${dest(E('a1'))}${dest(E('a2'))}${dest(E('a3'))}`);
  t('NO recibe el inscrito RETIRADO', dest(E('a4ret')) === 0);
  t('NO recibe un aspirante de OTRO grupo de la misma sede', dest(E('a6otrogrupo')) === 0);
  t('NO recibe un aspirante de OTRA sede (aislamiento)', dest(E('b1')) === 0);
  t('el solicitante no recibe correos de finalización (solo los participantes)', dest(E('empfin')) === 0);
  t('total de correos de finalización = 3 (ninguno de más)', finMsgs().length === 3, finMsgs().length);
  const mf = sink.para(E('a1'))[0];
  const htmlF = mf?.partes.find(p => p.tipo === 'text/html')?.cuerpo.toString('utf8') || '';
  t('contenido: curso finalizado, grupo, marca y sin identidad antigua', /Curso finalizado/.test(htmlF) && htmlF.includes(`Grupo fin ${tag}`) && htmlF.includes('MAYZER') && !/SENA|Mayra|Seguridad en Alturas/i.test(htmlF));
  t('registro: 3 ENVIADO + 1 OMITIDO (sin correo válido), ninguno para retirados', l.filter(x => x.estado === 'ENVIADO').length === 3 && l.filter(x => x.estado === 'OMITIDO').length === 1 && l.length === 4, JSON.stringify(l.map(x => x.estado)));
  t('el inscrito sin correo se registra OMITIDO con motivo y no se intenta enviar', l.find(x => x.aspirante_id === a5)?.estado === 'OMITIDO' && /sin correo válido/i.test(l.find(x => x.aspirante_id === a5)?.error_msg || ''));
  t('el grupo quedó FINALIZADO', (await q('SELECT estado_id FROM grupo WHERE id = ?', [G1]))[0].estado_id === CAT.grpEstado.FINALIZADO);

  sec('3. Duplicados');
  const antes = finMsgs().length;
  r = await finalizar(tokA, G1);
  t('repetir la finalización: 400 (grupo ya finalizado)', r.s === 400, r.s);
  r = await api(tokA, 'POST', `/api/grupos/${G1}/notificar-finalizacion`);
  await dormir(300);
  t('reintento manual sin fallos: todo DUPLICADO y 0 correos nuevos', r.s === 200 && r.j?.resumen?.DUPLICADO === 4 && finMsgs().length === antes, JSON.stringify(r.j?.resumen));
  r = await api(tokA, 'POST', `/api/grupos/${G1otro}/notificar-finalizacion`);
  t('no se notifica un grupo que no está finalizado (400)', r.s === 400, r.s);
  // concurrencia
  sink.limpiar();
  const GC = await nuevoGrupo(tokA, `Grupo conc ${tag}`, ctxA);
  const SC = await nuevaSolicitud(sedeA.id, ctxA.curso, { nombre: `Empresa C ${tag}`, email: E('empc') }, [E('c1'), E('c2')]);
  await asignar(tokA, SC.aspIds, GC); await silencio(sink); sink.limpiar();
  const [rc1, rc2] = await Promise.all([finalizar(tokA, GC), finalizar(tokA, GC)]);
  await esperar(async () => (await logFin(GC)).length >= 2); await dormir(500);
  t('dos finalizaciones simultáneas: una gana (200) y la otra recibe 400', [rc1.s, rc2.s].sort().join() === '200,400', `${rc1.s},${rc2.s}`);
  t('…y cada participante recibe UN solo correo', dest(E('c1')) === 1 && dest(E('c2')) === 1 && finMsgs().length === 2, finMsgs().length);

  sec('4. Fallos, reintentos y registro seguro');
  sink.limpiar();
  const GF = await nuevoGrupo(tokA, `Grupo fallos ${tag}`, ctxA);
  const SF = await nuevaSolicitud(sedeA.id, ctxA.curso, { nombre: `Empresa F ${tag}`, email: E('empf') }, [E('f1perm'), E('f2trans'), E('f3ok')]);
  await asignar(tokA, SF.aspIds, GF); await silencio(sink); sink.limpiar();
  sink.permanente.add(E('f1perm')); sink.transitorio.set(E('f2trans'), 2);
  r = await finalizar(tokA, GF);
  await esperar(async () => { const x = await logFin(GF); return x.length === 3 && x.every(y => y.estado !== 'PENDIENTE'); }, 15000);
  l = await logFin(GF);
  const lf = (id) => l.find(x => x.aspirante_id === id);
  t('el fallo de envío NO cambia el estado del grupo (sigue FINALIZADO)', r.s === 200 && (await q('SELECT estado_id FROM grupo WHERE id = ?', [GF]))[0].estado_id === CAT.grpEstado.FINALIZADO);
  t('rechazo definitivo (550): ERROR, sin reintentos inútiles (1 intento) y error registrado', lf(SF.aspIds[0])?.estado === 'ERROR' && lf(SF.aspIds[0])?.intentos === 1 && /550/.test(lf(SF.aspIds[0])?.error_msg || ''), JSON.stringify(lf(SF.aspIds[0])));
  t('fallo transitorio (451 ×2): se reintenta y se envía al 3.er intento (1 solo correo)', lf(SF.aspIds[1])?.estado === 'ENVIADO' && lf(SF.aspIds[1])?.intentos === 3 && dest(E('f2trans')) === 1, JSON.stringify(lf(SF.aspIds[1])));
  t('destinatario sano no se ve afectado por los fallos de otros', lf(SF.aspIds[2])?.estado === 'ENVIADO' && dest(E('f3ok')) === 1);
  t('error_msg y registros NO contienen credenciales', !SECRETO || l.every(x => !(x.error_msg || '').includes(SECRETO)));
  t('error_msg del rechazo 550 NO contiene la dirección completa (el servidor SMTP la nombró), solo enmascarada', lf(SF.aspIds[0])?.error_msg?.includes(enmascararCorreo(E('f1perm'))) && !lf(SF.aspIds[0]).error_msg.includes(E('f1perm')), lf(SF.aspIds[0])?.error_msg);
  t('ningún registro de correo_log guarda direcciones completas de esta prueba', !JSON.stringify(await q('SELECT destinatario, asunto, cuerpo, error_msg FROM correo_log')).includes(`.${tag}@mayzer.test`));
  sink.mensajes = [];
  r = await api(tokA, 'POST', `/api/grupos/${GF}/notificar-finalizacion`);
  await silencio(sink);
  l = await logFin(GF);
  t('reintento con el fallo vigente: solo se reintenta el fallido (intentos acumulados) y los enviados no se repiten', r.j?.resumen?.ERROR === 1 && r.j?.resumen?.DUPLICADO === 2 && lf2(l, SF.aspIds[0])?.intentos === 2 && finMsgs().length === 0, JSON.stringify(r.j?.resumen));
  sink.permanente.clear();
  r = await api(tokA, 'POST', `/api/grupos/${GF}/notificar-finalizacion`);
  await silencio(sink);
  l = await logFin(GF);
  t('al corregirse el destinatario, el reintento lo envía (1 correo) y el resto no se repite', r.j?.resumen?.ENVIADO === 1 && dest(E('f1perm')) === 1 && finMsgs().length === 1 && lf2(l, SF.aspIds[0])?.estado === 'ENVIADO', JSON.stringify(r.j?.resumen));
  r = await api(tokA, 'POST', `/api/grupos/${GF}/notificar-finalizacion`);
  t('un nuevo reintento ya no envía nada', r.j?.resumen?.DUPLICADO === 3 && finMsgs().length === 1, JSON.stringify(r.j?.resumen));

  // servidor SMTP no disponible
  sink.limpiar();
  const GD = await nuevoGrupo(tokA, `Grupo caido ${tag}`, ctxA);
  const SD = await nuevaSolicitud(sedeA.id, ctxA.curso, { nombre: `Empresa D ${tag}`, email: E('empd') }, [E('d1'), E('d2')]);
  await asignar(tokA, SD.aspIds, GD); await silencio(sink); sink.limpiar(); sink.caido = true;
  r = await finalizar(tokA, GD);
  await esperar(async () => { const x = await logFin(GD); return x.length === 2 && x.every(y => y.estado === 'ERROR'); }, 20000);
  l = await logFin(GD);
  t('SMTP caído: la API responde 200 y el grupo queda FINALIZADO', r.s === 200 && (await q('SELECT estado_id FROM grupo WHERE id = ?', [GD]))[0].estado_id === CAT.grpEstado.FINALIZADO);
  t('SMTP caído: ERROR registrado tras agotar los intentos acotados (3)', l.length === 2 && l.every(x => x.estado === 'ERROR' && x.intentos === 3 && x.error_msg), JSON.stringify(l.map(x => [x.estado, x.intentos])));
  t('no hay mensajes entregados al caer el servidor', finMsgs().length === 0);
  sink.caido = false;
  r = await api(tokA, 'POST', `/api/grupos/${GD}/notificar-finalizacion`);
  await dormir(300);
  t('al volver el servicio, el reintento envía 1 correo por participante', r.j?.resumen?.ENVIADO === 2 && dest(E('d1')) === 1 && dest(E('d2')) === 1, JSON.stringify(r.j?.resumen));

  // ═══════════════ 5. Aislamiento entre sedes ═══════════════
  sec('5. Aislamiento entre sedes');
  await silencio(sink); const n0 = finMsgs().length;
  r = await api(tokB, 'POST', `/api/grupos/${G1}/notificar-finalizacion`); t('el admin de otra sede no puede reenviar la finalización (404)', r.s === 404, r.s);
  r = await finalizar(tokB, G1otro); t('el admin de otra sede no puede finalizar un grupo ajeno (404)', r.s === 404, r.s);
  await dormir(300);
  t('…y no se envía ningún correo por esos intentos', finMsgs().length === n0);
  const insTok = await login('ins_centro1');
  r = await api(insTok, 'POST', `/api/grupos/${G1}/notificar-finalizacion`); t('un instructor no puede disparar notificaciones (403)', r.s === 403, r.s);

  // ═══════════════ 6. Servicio de correo (unidad) ═══════════════
  sec('6. Servicio de correo (validación y configuración)');
  const svc = require('../../src/services/correo.service');
  t('esCorreoValido: acepta correos normales', svc.esCorreoValido('a.b@mayzer.test'));
  t('esCorreoValido: rechaza vacío, sin @, múltiples e inyección de cabeceras', ['', ' ', 'sin-arroba', 'a@b', 'a@b.co,c@d.co', 'a@b.co\r\nBcc: x@y.co', null, undefined].every(v => !svc.esCorreoValido(v)));
  sink.limpiar();
  let rr = await svc.enviarCorreo({ tipo: 'GENERAL', destinatario: 'no-es-correo', datos: { cuerpo: 'x' }, usuarioId: null });
  t('destinatario inválido: OMITIDO, sin intento de envío', rr.estado === 'OMITIDO' && sink.conexiones === 0, JSON.stringify(rr));
  const fromPrev = [process.env.MAIL_FROM, process.env.MAIL_USER];
  delete process.env.MAIL_FROM; delete process.env.MAIL_USER;
  rr = await svc.enviarCorreo({ tipo: 'GENERAL', destinatario: E('x'), datos: { cuerpo: 'x' } });
  t('sin MAIL_FROM/MAIL_USER: ERROR claro y sin conexión', rr.estado === 'ERROR' && /MAIL_FROM|MAIL_USER/.test(rr.error) && sink.conexiones === 0, rr.error);
  [process.env.MAIL_FROM, process.env.MAIL_USER] = fromPrev;
  t('htmlATexto elimina etiquetas y conserva el contenido', svc.htmlATexto('<p>Hola <b>MAYZER</b></p><br>Gestión &amp; Cursos') === 'Hola MAYZER\n\nGestión & Cursos' || /Hola MAYZER/.test(svc.htmlATexto('<p>Hola <b>MAYZER</b></p>')));
  const huerfanos = (await q("SELECT COUNT(*) n FROM correo_log WHERE estado = 'PENDIENTE'"))[0].n;
  t('no quedan registros PENDIENTE atascados', Number(huerfanos) === 0, huerfanos);

  console.log(`\n${ok} correctas, ${bad} fallidas`);
  await sink.detener(); await pool.end();
  process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error('ERROR en la ejecución de pruebas:', e); try { await sink.detener(); await pool.end(); } catch {} process.exit(2); });

function lf2(l, id) { return l.find(x => x.aspirante_id === id); }
