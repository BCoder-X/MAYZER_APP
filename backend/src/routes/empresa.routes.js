const express = require('express');
const { autenticar, soloAdmin, adminOInstructor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/empresa.controller');

const router = express.Router();
router.use(autenticar);

router.get('/',        soloAdmin, ctrl.listar);
router.get('/lugares', adminOInstructor, ctrl.listarLugares);
router.get('/ciudades', adminOInstructor, ctrl.listarCiudades);

module.exports = router;
