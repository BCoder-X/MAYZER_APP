const fs         = require('fs');
const { getTransporter, reiniciarTransporte } = require('./correo.transporte');
const { pool, CAT } = require('../config/db');
const { descifrarDetallado } = require('../utils/crypto.utils');
const { formatearFechaCO, enmascararCorreo, enmascararCorreosEnTexto, SIN_CORREO_VALIDO } = require('../utils/formato.utils');
const MARCA = require('../utils/marca');
const { CID_LOGO, plantillas, escaparDatos, aplicarSede, htmlATexto, esCorreoValido, ASUNTOS } = require('./correo.plantillas');

const ES_TRANSITORIO = new Set(['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'EDNS', 'ECONNREFUSED']);
function esErrorTransitorio(err) {
  const rc = Number(err.responseCode);
  if (rc >= 500) return false;            // 5xx SMTP: rechazo definitivo
  if (rc >= 400) return true;             // 4xx SMTP: "reintente más tarde"
  if (ES_TRANSITORIO.has(err.code)) return true;
  // Algunos cortes de red llegan sin código (p. ej. "Unexpected socket close").
  return /socket close|timed? ?out|connection (closed|lost|reset)|ECONN|EAI_AGAIN/i.test(err.message || '');
}
const dormir = (ms) => new Promise(r => setTimeout(r, ms));

const MAX_INTENTOS_ENVIO   = () => Math.max(1, parseInt(process.env.MAIL_MAX_INTENTOS) || 3);
const ESPERA_REINTENTO_MS  = () => (process.env.MAIL_RETRY_DELAY_MS ? Number(process.env.MAIL_RETRY_DELAY_MS) : 1500);
const MAX_INTENTOS_TOTALES = 6;           // tope de reintentos manuales acumulados por destinatario

// ── Registro (correo_log) ────────────────────────────────────────────────────
async function abrirRegistro({ aspiranteId, empresaId, usuarioId, tipoId, destinatario, asunto, resumen, grupoId, estado }) {
  try {
    const [r] = await pool.execute(
      `INSERT INTO correo_log
         (aspirante_id, empresa_id, enviado_por, tipo_id, destinatario, asunto, cuerpo, estado, grupo_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [aspiranteId || null, empresaId || null, usuarioId || null, tipoId,
       // Privacidad: el registro persistente nunca guarda la dirección completa (ver schema.sql, correo_log).
       enmascararCorreo(destinatario) || SIN_CORREO_VALIDO, asunto.slice(0, 300), resumen, estado, grupoId || null]
    );
    return { id: r.insertId };
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return { duplicado: true };
    console.error('[correo] Error al registrar en BD:', e.message);
    return { id: null };                   // el envío continúa aunque falle el registro
  }
}

async function cerrarRegistro(id, estado, intentos, errorMsg) {
  if (!id) return;
  try {
    await pool.execute(
      'UPDATE correo_log SET estado = ?, intentos = ?, error_msg = ?, enviado_en = NOW() WHERE id = ?',
      // Se enmascara ANTES de recortar: un recorte podría dejar media dirección a la vista.
      [estado, intentos, errorMsg ? enmascararCorreosEnTexto(errorMsg).slice(0, 500) : null, id]
    );
  } catch (e) {
    console.error('[correo] Error al actualizar el registro:', e.message);
  }
}

// ── Envío ────────────────────────────────────────────────────────────────────
// Eventos con `grupoId` + `aspiranteId` (p. ej. finalización de curso) son idempotentes:
// el registro tiene clave única (grupo, tipo, aspirante). Un segundo intento solo se
// permite si el anterior terminó en ERROR (u OMITIDO y el correo ya es válido); ENVIADO y PENDIENTE no se repiten.
async function enviarCorreo({ tipo, destinatario, datos = {}, asunto, usuarioId, aspiranteId, empresaId, grupoId }) {
  const datosSeguros = escaparDatos(datos);
  const plantilla = plantillas[tipo] || plantillas.GENERAL;
  const html  = aplicarSede(plantilla(datosSeguros), datos);
  const texto = htmlATexto(html);
  const asuntoFinal = asunto || ASUNTOS(datos)[tipo] || '[MAYZER] Notificación';
  const tipoId = CAT.correoTipo[tipo] ?? CAT.correoTipo.GENERAL;
  const resumen = `[${tipo}] ${asuntoFinal.substring(0, 200)}`;
  const base = { aspiranteId, empresaId, usuarioId, tipoId, destinatario, asunto: asuntoFinal, resumen, grupoId };

  // Destinatario vacío o con formato inválido: se registra y no se intenta enviar.
  if (!esCorreoValido(destinatario)) {
    const omitido = await abrirRegistro({ ...base, estado: 'OMITIDO' });
    if (omitido.duplicado) return { estado: 'DUPLICADO', error: null, intentos: 0 };   // ya quedó registrado
    if (omitido.id) await cerrarRegistro(omitido.id, 'OMITIDO', 0, 'Destinatario sin correo válido');
    return { estado: 'OMITIDO', error: 'Destinatario sin correo válido', intentos: 0 };
  }
  destinatario = destinatario.trim();

  const remitente = process.env.MAIL_FROM || (process.env.MAIL_USER ? `${MARCA.NOMBRE} <${process.env.MAIL_USER}>` : null);

  // 1) Reservar el envío en el registro (PENDIENTE)
  let reg = await abrirRegistro({ ...base, estado: 'PENDIENTE' });
  let intentosPrevios = 0;
  if (reg.duplicado) {
    // Ya existe el registro de este evento: solo se reintenta si quedó en ERROR, o en OMITIDO
    // y ahora hay un correo válido (se corrigió el dato). La reserva es atómica.
    const [r] = await pool.execute(
      `UPDATE correo_log SET estado = 'PENDIENTE'
       WHERE grupo_id = ? AND tipo_id = ? AND aspirante_id = ? AND estado IN ('ERROR', 'OMITIDO') AND intentos < ?`,
      [grupoId, tipoId, aspiranteId, MAX_INTENTOS_TOTALES]
    );
    if (!r.affectedRows) return { estado: 'DUPLICADO', error: null, intentos: 0 };
    const [[fila]] = await pool.execute(
      'SELECT id, intentos FROM correo_log WHERE grupo_id = ? AND tipo_id = ? AND aspirante_id = ?',
      [grupoId, tipoId, aspiranteId]
    );
    reg = { id: fila.id }; intentosPrevios = fila.intentos;
  }

  // 2) Envío con reintentos acotados solo para fallos transitorios
  let estado = 'ENVIADO', errorMsg = null, usados = 0;
  if (!remitente) {
    estado = 'ERROR'; errorMsg = 'MAIL_FROM o MAIL_USER no están configurados';
  } else {
    const adjuntos = fs.existsSync(MARCA.LOGO_PATH)
      ? [{ filename: 'mayzer-logo.png', path: MARCA.LOGO_PATH, cid: CID_LOGO, contentDisposition: 'inline' }]
      : [];
    const max = MAX_INTENTOS_ENVIO();
    for (usados = 1; usados <= max; usados++) {
      try {
        await getTransporter().sendMail({
          from: remitente, to: destinatario, subject: asuntoFinal, html, text: texto, attachments: adjuntos,
          // Las respuestas llegan a la sede (si tiene correo), no a la cuenta que envía.
          ...(esCorreoValido(datos.sedeEmail) ? { replyTo: datos.sedeEmail.trim() } : {}),
        });
        estado = 'ENVIADO'; errorMsg = null;
        break;
      } catch (e) {
        estado = 'ERROR'; errorMsg = e.message;
        console.error(`[correo] ❌ Error al enviar a ${enmascararCorreo(destinatario)} (intento ${usados}/${max}):`, enmascararCorreosEnTexto(e.message));
        if (!esErrorTransitorio(e) || usados === max) break;
        reiniciarTransporte();             // fuerza una conexión nueva en el siguiente intento
        await dormir(ESPERA_REINTENTO_MS() * usados);
      }
    }
    if (usados > max) usados = max;
  }

  await cerrarRegistro(reg.id, estado, intentosPrevios + usados, errorMsg);
  return { estado, error: errorMsg, intentos: usados };
}

// ── Finalización de curso (grupo) ────────────────────────────────────────────
// Un curso termina cuando su GRUPO pasa a FINALIZADO (lo decide un ADMIN de la sede). Las
// sesiones/eventos del calendario NO finalizan el curso. Destinatarios: aspirantes inscritos
// en el grupo, excepto retirados. El aislamiento se garantiza exigiendo que la solicitud de
// cada aspirante sea de la misma sede del grupo.
async function notificarFinalizacionGrupo({ grupoId, usuarioId }) {
  const [[g]] = await pool.execute(
    `SELECT g.id, g.nombre, g.fecha_inicio, g.fecha_fin, g.estado_id, g.sede_id,
            c.nombre AS curso, sd.nombre AS sede, sd.email AS sede_email, sd.telefono AS sede_telefono
     FROM grupo g
     JOIN curso c ON c.id = g.curso_id
     JOIN sede sd ON sd.id = g.sede_id
     WHERE g.id = ? AND g.deleted_at IS NULL`,
    [grupoId]
  );
  if (!g) return { error: 'Grupo no encontrado' };
  if (g.estado_id !== CAT.grpEstado.FINALIZADO) return { error: 'El grupo no está finalizado' };

  const [inscritos] = await pool.execute(
    `SELECT a.id, a.nombre_completo, a.email
     FROM inscripcion i
     JOIN aspirante a ON a.id = i.aspirante_id
     JOIN solicitud s ON s.id = a.solicitud_id
     WHERE i.grupo_id = ? AND i.estado_id <> ? AND s.sede_id = ?
     ORDER BY a.id`,
    [g.id, CAT.insEstado.RETIRADO, g.sede_id]
  );

  const resumen = { total: inscritos.length, ENVIADO: 0, ERROR: 0, OMITIDO: 0, DUPLICADO: 0 };
  for (const a of inscritos) {
    const r = await enviarCorreo({
      tipo: 'FINALIZACION_CURSO',
      destinatario: descifrarDetallado(a.email, 'email').valor || '',
      datos: {
        nombre: a.nombre_completo, curso: g.curso, grupo: g.nombre,
        fechaInicio: formatearFechaCO(g.fecha_inicio), fechaFin: formatearFechaCO(g.fecha_fin),
        sede: g.sede, sedeEmail: g.sede_email, sedeTelefono: g.sede_telefono,
      },
      usuarioId, aspiranteId: a.id, grupoId: g.id,
    });
    resumen[r.estado] = (resumen[r.estado] || 0) + 1;
  }
  return resumen;
}

module.exports = { enviarCorreo, notificarFinalizacionGrupo, esCorreoValido, htmlATexto };
