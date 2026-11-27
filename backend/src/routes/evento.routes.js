const express = require('express');
const { autenticar, soloAdmin, adminOInstructor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/evento.controller');

const router = express.Router();
router.use(autenticar, adminOInstructor);

router.get('/',       ctrl.listar);
router.post('/',      soloAdmin, ctrl.crear);
router.put('/:id',    soloAdmin, ctrl.actualizar);
router.delete('/:id', soloAdmin, ctrl.eliminar);

module.exports = router;
