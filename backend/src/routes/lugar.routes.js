const express = require('express');
const { autenticar, soloAdmin } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/lugar.controller');

const router = express.Router();
// Gestión del catálogo de lugares: la hace el ADMIN de la sede (el alcance lo impone el controlador).
router.use(autenticar, soloAdmin);

router.get('/',                 ctrl.listar);
router.get('/recientes',        ctrl.recientes);
router.post('/',                ctrl.crear);
router.patch('/:id/activar',    ctrl.activar);
router.patch('/:id/desactivar', ctrl.desactivar);
router.delete('/:id',           ctrl.eliminar);

module.exports = router;
