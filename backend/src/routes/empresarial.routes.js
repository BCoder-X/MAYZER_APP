const express = require('express');
const { autenticar, soloGerente } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/empresarial.controller');

// Supervisión empresarial (solo lectura): únicamente el GERENTE de la compañía.
const router = express.Router();
router.use(autenticar, soloGerente);

router.get('/resumen',            ctrl.resumen);
router.get('/cuentas/:sedeId',    ctrl.detalleCuenta);

module.exports = router;
