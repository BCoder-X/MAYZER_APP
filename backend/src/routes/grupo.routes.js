const express = require('express');
const { autenticar, soloAdmin, adminOInstructor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/grupo.controller');

const router = express.Router();
router.use(autenticar, adminOInstructor);

router.get('/',     ctrl.listar);
router.get('/:id',  ctrl.verUno);
router.post('/',    soloAdmin, ctrl.crear);
router.put('/:id',  soloAdmin, ctrl.actualizar);
router.delete('/:id', soloAdmin, ctrl.eliminar);
router.post('/:id/notificar-finalizacion', soloAdmin, ctrl.reenviarFinalizacion);

module.exports = router;
