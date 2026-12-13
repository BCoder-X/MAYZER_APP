const express = require('express');
const { autenticar, soloSupervisor, adminOInstructor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/reporteProblema.controller');

// Reportes de problemas: los CREAN administradores e instructores; los ATIENDE el supervisor.
const router = express.Router();
router.use(autenticar);

router.post('/',        adminOInstructor, ctrl.limitador, ctrl.crear);
router.get('/mios',     adminOInstructor, ctrl.mios);
router.get('/',         soloSupervisor, ctrl.listar);
router.patch('/:id/estado', soloSupervisor, ctrl.cambiarEstado);

module.exports = router;
