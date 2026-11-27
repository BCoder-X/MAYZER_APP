const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { pool } = require('../config/db');

// Emisión de sesiones (access JWT + refresh opaco). Única fuente para login, refresh y
// cambio de contraseña, de modo que la política de tokens no se duplique.

const REFRESH_DIAS = 7;

// "Huella" de la contraseña vigente: se incluye en el JWT (claim `pv`) y el middleware la
// compara con la actual en cada petición. Al cambiar la contraseña la huella cambia, y los
// access tokens emitidos antes dejan de valer de inmediato (no hay que esperar los 15 min).
// Es un prefijo de SHA-256 del hash bcrypt: no permite recuperar ni adivinar la contraseña.
function huellaContrasena(contrasenaHash) {
  return crypto.createHash('sha256').update(String(contrasenaHash)).digest('hex').slice(0, 16);
}

function firmarAccessToken({ id, rol_id, sede_id, contrasena_hash }, instructorId) {
  return jwt.sign(
    {
      id, rol_id, activo: true,
      instructor_id: instructorId ?? null,
      sede_id: sede_id ?? null,
      pv: huellaContrasena(contrasena_hash),
    },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

// Crea un refresh token (se guarda solo su SHA-256) y lo entrega en cookie httpOnly.
async function emitirRefreshToken(req, res, usuarioId) {
  const plano  = crypto.randomBytes(48).toString('hex');
  const hash   = crypto.createHash('sha256').update(plano).digest('hex');
  const expira = new Date(Date.now() + REFRESH_DIAS * 24 * 3600 * 1000);

  await pool.execute(
    'INSERT INTO refresh_tokens (usuario_id, token_hash, expira_en, ip_origen, user_agent) VALUES (?,?,?,?,?)',
    [usuarioId, hash, expira, req.ip, req.headers['user-agent']?.substring(0, 500)]
  );

  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('refreshToken', plano, {
    httpOnly: true,
    secure:   isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge:   REFRESH_DIAS * 24 * 60 * 60 * 1000,
    path:     '/api/auth',
  });
}

module.exports = { huellaContrasena, firmarAccessToken, emitirRefreshToken, REFRESH_DIAS };
