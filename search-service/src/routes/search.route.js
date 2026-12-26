const { Router } = require('express');
const ctrl = require('../controllers/search.controller');
const router = Router();

router.get('/trains', ctrl.searchTrains);

router.get('/autocomplete', ctrl.autocomplete);

module.exports = router;