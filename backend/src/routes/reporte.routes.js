
const express = require('express');
const rateLimit = require('express-rate-limit');
const { autenticar, soloAdmin } = require('../middleware/auth.middleware');
const reporteCtrl = require('../controllers/reporte.controller');

const router = express.Router();

// Las exportaciones (Excel/PDF/ZIP) son costosas: un token robado o un script no deben poder encadenarlas
// sin fin. Límite por usuario (no por IP: la sede comparte salida a Internet), holgado para el uso normal.
const exportLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  keyGenerator: (req) => `export-${req.usuario?.id}`,
  validate: { keyGeneratorIpFallback: false },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas exportaciones en poco tiempo. Espera unos minutos.' },
});

// ZIP de un solo grupo (botón en la tabla de Grupos). Accesible a cualquier
// autenticado; el controlador valida que el instructor solo descargue su propio grupo.
router.get('/exportar/zip-grupo',       autenticar, exportLimiter, reporteCtrl.exportarZipGrupo);

router.use(autenticar, soloAdmin);

router.get('/resumen',              reporteCtrl.resumen);
router.get('/exportar/excel',       exportLimiter, reporteCtrl.exportarExcel);
router.get('/exportar/pdf',         exportLimiter, reporteCtrl.exportarPDF);
router.get('/exportar/zip',         exportLimiter, reporteCtrl.exportarZipAnual);

module.exports = router;
