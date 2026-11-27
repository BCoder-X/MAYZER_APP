/**
 * Transporte SMTP de nodemailer (instancia única, creada de forma perezosa).
 */
const nodemailer = require('nodemailer');

let _transporter = null;

function getTransporter() {
  if (!_transporter) {
    if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
      console.warn('[correo] ⚠️  MAIL_USER / MAIL_PASS no configurados en .env');
    }
    const port = parseInt(process.env.MAIL_PORT) || 587;
    _transporter = nodemailer.createTransport({
      host:   process.env.MAIL_HOST || 'smtp.gmail.com',
      port,
      // 465 = TLS implícito; 587/25 = STARTTLS. MAIL_SECURE=true fuerza TLS implícito.
      secure: process.env.MAIL_SECURE === 'true' || port === 465,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
      // Sin tiempos límite, un servidor SMTP que no responde dejaría colgado el envío en segundo plano.
      connectionTimeout: 10000,
      greetingTimeout:   10000,
      socketTimeout:     20000,
      // Por defecto se valida el certificado del servidor SMTP. Solo se desactiva
      // si se define MAIL_TLS_REJECT_UNAUTHORIZED=false (servidores con certificado propio).
      tls: { rejectUnauthorized: process.env.MAIL_TLS_REJECT_UNAUTHORIZED !== 'false' },
    });

    _transporter.verify().then(() => {
      console.info('[correo] Transporte SMTP listo');
    }).catch(err => {
      console.error('[correo] ❌ Error de conexión SMTP:', err.message);
      _transporter = null;
    });
  }
  return _transporter;
}

// Descarta la conexión actual: el siguiente getTransporter() crea una nueva (usado entre reintentos de envío).
function reiniciarTransporte() { _transporter = null; }

module.exports = { getTransporter, reiniciarTransporte };
