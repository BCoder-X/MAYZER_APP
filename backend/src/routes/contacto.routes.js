const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/contacto.controller');

// Bandeja de contacto comercial y soporte: solo SUPERVISOR.
const router = express.Router();
router.use(autenticar, soloSupervisor);

router.get('/',                 ctrl.listar);
router.patch('/:id/estado',     ctrl.cambiarEstado);

module.exports = router;
