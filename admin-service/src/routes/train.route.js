const express = require('express');
const {getUserContext} = require('../middlewares/getUserContext.middleware');
const {createTrain, createRoute, getTrainById, getAllTrains} = require('../controllers/train.controller');

const router = express.Router();

router.post("/train", getUserContext, createTrain);
router.post("/route", getUserContext, createRoute);
router.get("/train/:trainId", getUserContext, getTrainById);
router.get("/train", getUserContext, getAllTrains);

module.exports = router;