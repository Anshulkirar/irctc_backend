const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const stationService = require("../services/station.service");



exports.createStation = asyncHandler(async(req, res) => {
    const {name, code, city, state} = req.body;

    if(!name || !code || !city || !state) {
        throw new BadRequestError("stationCode, stationName, city and state are required");
    }

    const station = await stationService.createStation({
        code: code.toUpperCase(),
        name,
        city,
        state
    });

    return res.status(200).json({
        success: true,
        message: "Station Created Successfully",
        data: station
    })
}) 