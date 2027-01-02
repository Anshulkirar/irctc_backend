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

exports.getBooking = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { bookingId } = req.params;

    const result = await bookingService.getBooking(bookingId, userId);

    res.status(200).json({ success: true, data: result });
});

exports.getUserBookings = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { status, page, limit } = req.query;
    const result = await bookingService.getUserBookings(userId, { status, page, limit });

    res.status(200).json({ success: true, data: result });
});

exports.verifyPayment = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { bookingId } = req.params;
    const { razorpayPaymentId, razorpaySignature } = req.body;

    const result = await bookingService.verifyPayment(bookingId, userId, razorpayPaymentId, razorpaySignature);

    res.status(200).json({ success: true, data: result });
});

exports.cancelBooking = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const { bookingId } = req.params;

    const result = await bookingService.cancelBooking(bookingId, userId);

    res.status(200).json({
        success: true,
        message: 'Booking cancelled successfully',
        data: result,
    });
});