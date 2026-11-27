const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/adminUsuario.controller');

const router = express.Router();
// La gestión de cuentas de administrador es exclusiva del SUPERVISOR.
router.use(autenticar, soloSupervisor);

router.get('/',                   ctrl.listar);
router.post('/',                  ctrl.crear);
router.patch('/:id/activar',      ctrl.activar);
router.patch('/:id/desactivar',   ctrl.desactivar);
router.patch('/:id/password',     ctrl.cambiarPassword);
router.patch('/:id/nombre',       ctrl.editarNombre);

module.exports = router;
