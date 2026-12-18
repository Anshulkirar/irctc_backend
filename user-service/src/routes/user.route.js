const express = require('express');
//const {requireAuth} = require('../middlewares/auth.middleware');
const { getProfile } = require('../controllers/user.controller');
const { getUserContext } = require('../middlewares/getUserContext.middleware');

const router = express.Router();

router.get("/profile", getUserContext, getProfile);
router.put("/profile", getUserContext, getProfile);
router.delete("/profile", getUserContext, getProfile);

module.exports = router;