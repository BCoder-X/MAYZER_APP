const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/compania.controller');

// Gestión de compañías (clientes de MAYZER): solo SUPERVISOR.
const router = express.Router();
router.use(autenticar, soloSupervisor);

router.get('/',                          ctrl.listar);
router.post('/',                         ctrl.crear);
router.patch('/cuentas/:sedeId',         ctrl.moverCuenta);
router.patch('/:id',                     ctrl.actualizar);
router.patch('/:id/activar',             ctrl.activar);
router.patch('/:id/desactivar',          ctrl.desactivar);
router.post('/:id/gerente',              ctrl.crearGerente);
router.patch('/:id/gerente/activar',     ctrl.activarGerente);
router.patch('/:id/gerente/desactivar',  ctrl.desactivarGerente);
router.patch('/:id/gerente/contrasena',  ctrl.passwordGerente);

module.exports = router;
