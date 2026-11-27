const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/sede.controller');

const router = express.Router();
router.use(autenticar);

router.get('/',                 ctrl.listar);                              // cualquier rol: su sede (SUPER: todas)
router.patch('/:id/activar',    soloSupervisor, ctrl.activar);
router.patch('/:id/desactivar', soloSupervisor, ctrl.desactivar);

module.exports = router;
