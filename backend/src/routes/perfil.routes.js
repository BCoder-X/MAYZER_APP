const express = require('express');
const rateLimit = require('express-rate-limit');
const { autenticar } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/perfil.controller');

const router = express.Router();
// Autoservicio: cualquier rol autenticado, sobre SU propia cuenta (el id sale de la sesión).
router.use(autenticar);

// Freno a la adivinanza de la contraseña actual con un token robado: por cuenta (no por IP).
// Solo cuentan los intentos con la contraseña actual INCORRECTA; los errores de validación
// (confirmación distinta, contraseña nueva débil, campos vacíos) no penalizan al usuario.
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => !res.locals.passwordIncorrecta,
  keyGenerator: (req) => `perfil-pw-${req.usuario.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos al cambiar la contraseña. Intenta de nuevo en 15 minutos.' },
});

router.get('/',          ctrl.obtener);
router.patch('/',        ctrl.actualizar);
router.post('/password', passwordLimiter, ctrl.cambiarPassword);

module.exports = router;
