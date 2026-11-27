const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { login, refreshToken, logout } = require('../controllers/auth.controller');

// Limita los intentos fallidos de login por IP (los exitosos no cuentan).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.' },
});

// Fuerza bruta DISTRIBUIDA: el límite por IP no frena a quien rota de IP contra una misma cuenta.
// Se limita también por nombre de usuario (solo fallos). Umbral holgado (30) para no bloquear por
// simples errores de tecleo; el coste es que quien conozca el usuario puede retrasar su acceso 15 min.
const cuentaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login-cuenta-${String(typeof req.body?.nombre_usuario === 'string' ? req.body.nombre_usuario : '').trim().toLowerCase().slice(0, 100)}`,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos fallidos para esta cuenta. Intenta de nuevo en 15 minutos.' },
});

// La renovación de sesión también se limita (evita abuso con tokens robados/adivinados).
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas renovaciones de sesión. Intenta más tarde.' },
});

router.post('/login', loginLimiter, cuentaLimiter, login);
router.post('/refresh', refreshLimiter, refreshToken);
router.post('/logout', logout);

module.exports = router;
