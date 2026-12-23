const express = require('express');

const {getUserContext} = require('../middlewares/getUserContext.middleware');
const {createStation, getAllStations, getStationById, getStationByIdInternal} = require('../controllers/station.controller');

const router = express.Router();

router.post("/station", getUserContext, createStation);

router.get("/station/internal/:stationId", getStationByIdInternal);

router.get("/station", getUserContext, getAllStations);
router.get("/station/:stationId", getUserContext, getStationById);

module.exports = router;