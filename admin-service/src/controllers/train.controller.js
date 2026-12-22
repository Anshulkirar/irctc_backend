const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const trainService = require('../services/train.service');

exports.createTrain = asyncHandler(async(req, res) => {
    const {trainNumber, trainName, coachName, seats} = req.body;

    if(!trainName || !trainNumber || !coachName || !seats) {
        throw new BadRequestError("TrainNUmber, TrainName, and seats are required");
    }

    if(seats.length === 0) {
        throw new BadRequestError("Atleast one seat must be defined...");
    }

    const train = await trainService.createTrain({trainNumber, trainName, coachName, seats});

    return res.status(201).json({
        success: true,
        message: "Train added sucessfully",
        data: train
    })
})