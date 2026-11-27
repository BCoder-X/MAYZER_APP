/**
 * Plantillas HTML de los correos, escape de datos, marcadores de sede, asuntos y utilidades de texto/validación.
 * No envía nada ni toca la base de datos.
 */

// Logo incrustado en el mensaje (adjunto inline con cid:). Así no depende de ningún
// dominio público ni de que el cliente cargue imágenes remotas.
const CID_LOGO = 'mayzer-logo';
const LOGO_IMG = `
<table cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 10px auto;">
  <tr>
    <td bgcolor="#ffffff" style="background-color:#ffffff;border-radius:50%;width:64px;height:64px;text-align:center;vertical-align:middle;">
      <img src="cid:${CID_LOGO}" alt="MAYZER" width="44" height="42" style="display:inline-block;border:0;outline:none;vertical-align:middle;color:#FF6719;font-size:11px;font-weight:700;font-family:Arial,sans-serif;">
    </td>
  </tr>
</table>`;

function wrapHTML(contenido) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>MAYZER – Gestión Integral de Cursos</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.10);">

          <!-- ENCABEZADO -->
          <tr>
            <td bgcolor="#FF6719" style="background-color:#FF6719;background-image:linear-gradient(135deg,#FF6719 0%,#e05500 100%);padding:36px 40px 28px 40px;text-align:center;">
              ${LOGO_IMG}
              <h1 style="margin:0 0 4px 0;color:#ffffff;font-size:26px;font-weight:900;letter-spacing:3px;font-family:Arial,sans-serif;">MAYZER</h1>
              <p style="margin:0;color:rgba(255,255,255,0.88);font-size:13px;font-family:Arial,sans-serif;">Gestión Integral de Cursos</p>__SEDE_HEADER__
            </td>
          </tr>

          <!-- CONTENIDO -->
          <tr>
            <td style="padding:36px 40px 28px 40px;">
              ${contenido}
            </td>
          </tr>

          <!-- DIVISOR -->
          <tr>
            <td style="padding:0 40px;">
              <hr style="border:none;border-top:1px solid #eeeeee;margin:0;">
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="padding:20px 40px 28px 40px;text-align:center;background-color:#fafafa;">
              <p style="margin:0 0 4px 0;color:#999999;font-size:12px;font-family:Arial,sans-serif;">
                __SEDE_FOOTER__MAYZER &bull; Gestión Integral de Cursos
              </p>
              <p style="margin:0;color:#bbbbbb;font-size:11px;font-family:Arial,sans-serif;">
                Este correo es generado automáticamente por el sistema MAYZER. Por favor no responda este mensaje.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// 'HH:MM:SS' (TIME de MySQL) → 'HH:MM'; deja intacto cualquier otro texto (p. ej. 'Por confirmar').
function hhmm(v) {
  return /^\d{2}:\d{2}:\d{2}$/.test(String(v || '')) ? String(v).slice(0, 5) : v;
}

function cajaInfo(filas) {
  const filasHTML = filas.map(({ label, valor }) =>
    `<tr>
      <td style="padding:8px 16px;color:#888888;font-size:13px;font-family:Arial,sans-serif;white-space:nowrap;vertical-align:top;width:40%;">${label}</td>
      <td style="padding:8px 16px 8px 0;color:#333333;font-size:13px;font-family:Arial,sans-serif;font-weight:700;vertical-align:top;">${valor}</td>
    </tr>`
  ).join('');

  return `
  <table cellpadding="0" cellspacing="0" border="0" width="100%"
    style="background-color:#fff8f4;border:1px solid #ffd4bc;border-radius:8px;margin:20px 0;overflow:hidden;">
    ${filasHTML}
  </table>`;
}

// Los datos de las plantillas pueden venir del formulario público: se escapan
// antes de incrustarlos en el HTML del correo.
function escaparHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escaparDatos(datos = {}) {
  const seguros = {};
  for (const [k, v] of Object.entries(datos)) {
    seguros[k] = typeof v === 'string' ? escaparHtml(v) : v;
  }
  return seguros;
}

const plantillas = {

  APROBACION_SOLICITANTE: d => wrapHTML(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-block;background:#e8f5e9;border-radius:50%;width:56px;height:56px;line-height:56px;font-size:28px;">✅</div>
    </div>
    <h2 style="margin:0 0 8px 0;color:#2e7d32;font-size:20px;font-family:Arial,sans-serif;text-align:center;">Aspirante pre-aprobado/a</h2>
    <p style="margin:0 0 20px 0;color:#666666;font-size:13px;font-family:Arial,sans-serif;text-align:center;">Le informamos el resultado de la revisión de uno de sus aspirantes.</p>

    <p style="margin:0 0 8px 0;color:#333333;font-size:14px;font-family:Arial,sans-serif;">Estimado/a <strong>${d.nombreContacto}</strong>,</p>
    <p style="margin:0 0 16px 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Nos complace informarle que la solicitud de formación complementaria del aspirante <strong>${d.nombre}</strong>, postulado por <strong>${d.empresa}</strong>, ha sido <strong style="color:#2e7d32;">pre-aprobada</strong> por el equipo de MAYZER__SEDE_EN__.
    </p>

    ${cajaInfo([
      { label: 'Aspirante',        valor: d.nombre },
      { label: 'Curso solicitado', valor: d.cursoRequerido },
    ])}

    <p style="margin:16px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      En breve enviaremos un nuevo correo con los detalles del grupo asignado, horarios e información sobre el inicio de la formación.
    </p>
    <p style="margin:20px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;">Cordialmente,<br><strong>Equipo MAYZER</strong>__SEDE_FIRMA__</p>
  `),

  RECHAZO_SOLICITANTE: d => wrapHTML(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-block;background:#fce8e8;border-radius:50%;width:56px;height:56px;line-height:56px;font-size:28px;">❌</div>
    </div>
    <h2 style="margin:0 0 8px 0;color:#c62828;font-size:20px;font-family:Arial,sans-serif;text-align:center;">Aspirante no aprobado/a</h2>
    <p style="margin:0 0 20px 0;color:#666666;font-size:13px;font-family:Arial,sans-serif;text-align:center;">Le informamos el resultado de la revisión de uno de sus aspirantes.</p>

    <p style="margin:0 0 8px 0;color:#333333;font-size:14px;font-family:Arial,sans-serif;">Estimado/a <strong>${d.nombreContacto}</strong>,</p>
    <p style="margin:0 0 16px 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Lamentamos informarle que la solicitud de formación complementaria del aspirante <strong>${d.nombre}</strong>, postulado por <strong>${d.empresa}</strong>, no ha podido ser aprobada en esta oportunidad.
    </p>

    <table cellpadding="0" cellspacing="0" border="0" width="100%"
      style="background-color:#fff4f4;border:1px solid #ffcdd2;border-left:4px solid #c62828;border-radius:8px;margin:20px 0;overflow:hidden;">
      <tr>
        <td style="padding:16px 20px;">
          <p style="margin:0 0 6px 0;color:#c62828;font-size:12px;font-family:Arial,sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Motivo de no aprobación</p>
          <p style="margin:0;color:#333333;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">${d.motivo}</p>
        </td>
      </tr>
    </table>

    <p style="margin:16px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Si desea mayor información o considera que existe un error, puede comunicarse directamente con nuestra oficina__SEDE_EN__.
    </p>
    <p style="margin:20px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;">Cordialmente,<br><strong>Equipo MAYZER</strong>__SEDE_FIRMA__</p>
  `),

  ASIGNACION: d => wrapHTML(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-block;background:#e8f0fe;border-radius:50%;width:56px;height:56px;line-height:56px;font-size:28px;">📚</div>
    </div>
    <h2 style="margin:0 0 8px 0;color:#1565c0;font-size:20px;font-family:Arial,sans-serif;text-align:center;">¡Ha sido asignado/a a un curso!</h2>
    <p style="margin:0 0 20px 0;color:#666666;font-size:13px;font-family:Arial,sans-serif;text-align:center;">Su proceso de formación complementaria está listo para iniciar.</p>

    <p style="margin:0 0 8px 0;color:#333333;font-size:14px;font-family:Arial,sans-serif;">Estimado/a <strong>${d.nombre}</strong>,</p>
    <p style="margin:0 0 16px 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Ha sido asignado/a satisfactoriamente a un grupo de formación complementaria. A continuación encontrará los detalles de su curso:
    </p>

    ${cajaInfo([
      { label: 'Curso',       valor: d.curso },
      { label: 'Grupo',       valor: d.grupo },
      { label: 'Instructor',  valor: d.instructor },
      { label: 'Fecha inicio',valor: d.fechaInicio },
      { label: 'Fecha fin',   valor: d.fechaFin },
      { label: 'Horario',     valor: `${hhmm(d.horaInicio)} &ndash; ${hhmm(d.horaFin)}` },
      { label: 'Lugar',       valor: d.lugar },
    ])}

    <table cellpadding="0" cellspacing="0" border="0" width="100%"
      style="background-color:#e8f0fe;border:1px solid #bbdefb;border-radius:8px;margin:16px 0;">
      <tr>
        <td style="padding:14px 18px;">
          <p style="margin:0;color:#1565c0;font-size:13px;font-family:Arial,sans-serif;line-height:1.6;">
            <strong>Recuerde:</strong> Preséntese el primer día con su documento de identidad original y la documentación requerida. La puntualidad es fundamental.
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:16px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;">Cordialmente,<br><strong>Equipo MAYZER</strong>__SEDE_FIRMA__</p>
  `),

  FINALIZACION_CURSO: d => wrapHTML(`
    <div style="text-align:center;margin-bottom:24px;">
      <div style="display:inline-block;background:#e8f5e9;border-radius:50%;width:56px;height:56px;line-height:56px;font-size:28px;">🎓</div>
    </div>
    <h2 style="margin:0 0 8px 0;color:#2e7d32;font-size:20px;font-family:Arial,sans-serif;text-align:center;">Curso finalizado</h2>
    <p style="margin:0 0 20px 0;color:#666666;font-size:13px;font-family:Arial,sans-serif;text-align:center;">Su grupo de formación ha concluido.</p>

    <p style="margin:0 0 8px 0;color:#333333;font-size:14px;font-family:Arial,sans-serif;">Estimado/a <strong>${d.nombre}</strong>,</p>
    <p style="margin:0 0 16px 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Le informamos que el curso en el que participó ha finalizado. Estos son los datos del grupo:
    </p>

    ${cajaInfo([
      { label: 'Curso',          valor: d.curso },
      { label: 'Grupo',          valor: d.grupo },
      { label: 'Fecha inicio',   valor: d.fechaInicio },
      { label: 'Fecha fin',      valor: d.fechaFin },
    ])}

    <p style="margin:16px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.6;">
      Gracias por su participación. Si necesita información sobre el cierre del curso, comuníquese con nuestra oficina__SEDE_EN__.
    </p>
    <p style="margin:20px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;">Cordialmente,<br><strong>Equipo MAYZER</strong>__SEDE_FIRMA__</p>
  `),

  GENERAL: d => wrapHTML(`
    <h2 style="margin:0 0 16px 0;color:#333333;font-size:20px;font-family:Arial,sans-serif;">${d.titulo || 'Información MAYZER'}</h2>
    <div style="color:#555555;font-size:14px;font-family:Arial,sans-serif;line-height:1.7;white-space:pre-line;">${d.cuerpo || ''}</div>
    <p style="margin:20px 0 0 0;color:#555555;font-size:14px;font-family:Arial,sans-serif;">Cordialmente,<br><strong>Equipo MAYZER</strong>__SEDE_FIRMA__</p>
  `),
};

// ── Utilidades de envío ──────────────────────────────────────────────────────
const RE_CORREO = /^[^\s@,;<>()"']+@[^\s@,;<>()"']+\.[^\s@,;<>()"']+$/;
function esCorreoValido(correo) {
  return typeof correo === 'string' && correo.length <= 200 && RE_CORREO.test(correo.trim());
}

// Versión en texto plano del mensaje (clientes sin HTML y comprensible aunque se
// bloqueen las imágenes).
function htmlATexto(html) {
  return String(html)
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<(br|\/p|\/h[1-6]|\/tr|\/table|\/div)[^>]*>/gi, '\n')
    .replace(/<\/t[dh]>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&bull;/g, '·').replace(/&ndash;/g, '–')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// Reemplaza los marcadores de sede del layout. Sin sede, el mensaje queda sin esas líneas.
function aplicarSede(html, datos) {
  const sede = datos.sede;
  const sedeH = sede ? escaparHtml(sede) : '';
  // Contacto de la sede (datos propios de la sede, no del aspirante): correo y teléfono si existen.
  const contacto = [datos.sedeEmail, datos.sedeTelefono].filter(Boolean).map(escaparHtml).join(' · ');
  const sedeEn = sedeH ? ` en la sede ${sedeH}${contacto ? ` (${contacto})` : ''}` : '';
  return html
    .replace('__SEDE_HEADER__', sedeH ? `<p style="margin:6px 0 0 0;color:rgba(255,255,255,0.80);font-size:12px;font-family:Arial,sans-serif;">${sedeH}</p>` : '')
    .replace('__SEDE_FOOTER__', sedeH ? `${sedeH} &bull; ` : '')
    .split('__SEDE_FIRMA__').join(sedeH ? `<br>${sedeH}` : '')
    .split('__SEDE_EN__').join(sedeEn);
}

const ASUNTOS = (d) => ({
  APROBACION_SOLICITANTE: `[MAYZER] Aspirante pre-aprobado – ${d.nombre || ''}`,
  RECHAZO_SOLICITANTE:    `[MAYZER] Respuesta sobre el aspirante ${d.nombre || ''}`,
  ASIGNACION:             `[MAYZER] Asignación al curso ${d.curso || ''}`,
  FINALIZACION_CURSO:     `[MAYZER] Curso finalizado – ${d.curso || ''}`,
  GENERAL:                d.titulo || '[MAYZER] Información importante',
});

module.exports = { CID_LOGO, plantillas, escaparDatos, aplicarSede, htmlATexto, esCorreoValido, ASUNTOS };
