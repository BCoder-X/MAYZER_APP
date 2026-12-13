const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/plan.controller');

// Administración de planes y paquetes personalizados: solo SUPERVISOR.
const router = express.Router();
router.use(autenticar, soloSupervisor);

router.get('/',          ctrl.listar);
router.post('/',         ctrl.crear);
router.patch('/:codigo', ctrl.actualizar);
router.delete('/:codigo', ctrl.eliminar);

module.exports = router;
