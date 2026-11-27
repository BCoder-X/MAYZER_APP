const express = require('express');
const { autenticar, soloSupervisor } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/ubicacion.controller');

const router = express.Router();

// Listados de países y ciudades: módulo exclusivo del SUPERVISOR (ADMIN e INSTRUCTOR no acceden).
router.use(autenticar, soloSupervisor);

router.get('/paises',         ctrl.listarPaises);
router.post('/paises',        ctrl.crearPais);
router.put('/paises/:id',     ctrl.editarPais);
router.delete('/paises/:id',  ctrl.eliminarPais);

router.get('/ciudades',         ctrl.listarCiudades);
router.post('/ciudades',        ctrl.crearCiudad);
router.put('/ciudades/:id',     ctrl.editarCiudad);
router.delete('/ciudades/:id',  ctrl.eliminarCiudad);

module.exports = router;
