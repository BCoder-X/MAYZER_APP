const express = require('express');
const rateLimit = require('express-rate-limit');
const { upload } = require('../utils/upload.utils');
const ctrl = require('../controllers/public.controller');
const contacto = require('../controllers/contacto.controller');
const { planesPublicos } = require('../config/planes');

const router = express.Router();

const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes desde esta IP. Intenta en 1 hora.' },
});

// Contacto comercial y soporte: límite más estricto que la solicitud de cursos (anti-spam).
const contactoLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.CONTACTO_LIMITE_HORA) || 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes desde esta IP. Intenta en 1 hora.' },
});

// Planes y precios de referencia (fuente única: config/planes.js). Sin cobro automático.
router.get('/planes', (req, res) => res.json({ moneda: 'COP', periodicidad: 'mensual', planes: planesPublicos() }));
router.post('/contacto/comercial', contactoLimiter, contacto.crearComercial);
router.post('/contacto/soporte',   contactoLimiter, contacto.crearSoporte);

router.get('/cursos',    ctrl.listarCursos);
router.get('/ciudades',  ctrl.listarCiudades);
router.get('/sedes',     ctrl.listarSedes);
// Los errores de multer (tipo/tamaño/cantidad) se devuelven como 400 y no como 500.
function subirPdfs(req, res, next) {
  upload.any()(req, res, (err) => {
    if (!err) return next();
    const mensajes = {
      LIMIT_FILE_SIZE:  'Cada PDF debe pesar máximo 10 MB',
      LIMIT_FILE_COUNT: 'Se superó el número máximo de archivos',
    };
    const mensaje = mensajes[err.code] || (err.message === 'Solo se permiten archivos PDF' ? err.message : 'Archivo inválido');
    res.status(400).json({ error: mensaje });
  });
}

router.post('/solicitud', formLimiter, subirPdfs, ctrl.crearSolicitud);

module.exports = router;
