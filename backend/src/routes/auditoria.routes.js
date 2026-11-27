const express = require('express');
const { autenticar, soloAdmin } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/auditoria.controller');

const router = express.Router();
router.use(autenticar, soloAdmin);
router.get('/', ctrl.listar);

module.exports = router;
