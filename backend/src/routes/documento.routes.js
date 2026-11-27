const express = require('express');
const { autenticar, soloAdmin } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/documento.controller');

const router = express.Router();
router.use(autenticar, soloAdmin);

router.get('/:archivo', ctrl.ver);

module.exports = router;
