const express = require('express');
const {getUserContext} = require('../middlewares/getUserContext.middleware');
const { createSchedule, cancelSchedule, getAllSchedules } = require('../controllers/schedule.controller');

const router = express.Router();

router.post("/schedule", getUserContext, createSchedule);
router.put('/schedule/:scheduleId', getUserContext, cancelSchedule);
router.get('/schedule', getUserContext, getAllSchedules);

module.exports = router;