const express   = require('express');
const rateLimit = require('express-rate-limit');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/respaldo.controller');

const router = express.Router();
router.use(autenticar, soloSupervisor);

// Por cuenta (no por IP). Frena que un token robado adivine la contraseña para descargar,
// y que se encolen respaldos sin parar. Solo cuentan los intentos con contraseña INCORRECTA.
const descargaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => !res.locals.passwordIncorrecta,
  keyGenerator: (req) => `respaldo-pw-${req.usuario.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos con contraseña incorrecta. Intenta de nuevo en 15 minutos.' },
});

const solicitudLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 6,
  keyGenerator: (req) => `respaldo-sol-${req.usuario.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de respaldo. Espera unos minutos.' },
});

router.get('/',                ctrl.estado);
router.post('/',               solicitudLimiter, ctrl.solicitar);
router.post('/:id/descargar',  descargaLimiter,  ctrl.descargar);

module.exports = router;
