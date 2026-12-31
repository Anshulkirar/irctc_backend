const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");



exports.createBooking = asyncHandler (async(req, res) => {
    const userId = req.user.id;
    const {scheduleId, seatIds, passengers, idemopotencyKey, fromStationId, 
    toStationId, fromSeq, toSeq} = req.body;

    if(!scheduleId || !seatIds || !passengers || !idemopotencyKey) {
        throw new BadRequestError('schedule, seatsIds, passangers, are required');
    }

    const result = await bookingService.createBooking(
        userId, scheduleId, seatIds, passengers, idemopotencyKey, 
        fromStationId, toStationId, fromSeq, toSeq
    );

    return res.status(201).json({
        success: true,
        data: result
    })
})