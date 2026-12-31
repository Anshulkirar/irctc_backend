

const createBooking = async(userId, scheduleId, seatsIds, passengers, idempotencyKey,
 fromStationId, toStationId, fromSeq, toSeq) => {

    if(!scheduleId || !seatsIds || !!Array.isArray(seatsIds) || seatsIds.length === 0) {
        throw new BadRequestError('scheduleId and seatIds are required');
    }

    if(!passengers || !Array.isArray(passengers) || passengers.length === 0) {
        throw new BadRequestError("passengers (non-empty array) is required");
    }

    if(seatsIds.length !== passengers.length) {
        throw new BadRequestError('Number of seats must match number of passengers');
    }

    if(!idempotencyKey) {
        throw new BadRequestError('idempotencyKey is required');
    }

    if(fromSeq && toSeq && fromSeq >= toSeq) {
        throw new BadRequestError('fromeStation must come before toStation in route');
    }

    const cached = await checkIdempotecny(`booking:${idempotencyKey}`);

    if(cached) return cached;

    const availability = await inventoryClient.getAvailability(scheduleId);

    if(availability.status !== 'ACTIVE') {
        throw new BadRequestError('Schedule is not active');
    }

    if(new Date(availability.depatureDate) < new Date()) {
        throw new BadRequestError('Cannot book a train that has already departed');
    }

    const seatData = await inventoryClient.getSeats(scheduleId, {
        fromSeq: fromSeq || undefined,
        toSeq: toSeq || undefined
    })

    const seatMap = new Map(seatData.seats.map(s => [s.seatId, s]));

    const bookingSeats = [];
    let totalAmount = 0;

    for(const seatId of seatIds) {
        const seat = seatMap.get(seatId);
        if(!seat) {
            throw new BadRequestError(`Seat ${seatId} not found in schedule`);
        }

        const isAvailable = (fromSeq && toSeq && seat.segmentStatus !== undefined) 
            ? seat.segmentStatus === 'AVAILABLE'
            : seat.status === 'AVAILABLE';
        
        if(!isAvailable) {
            throw new ConflictError(`Seat ${seat.seatNumber} is not available for this segment`, 'SEATS_UNAVAILABLE');
        }

        bookingSeats.push(seat);
        totalAmount += seat.price;
    }

    const sortedSeatIds = [...seatIds].sort();

    const {acquired, lockValue} = await acquireSeatLocks(
        scheduleId, 
        sortedSeatIds,
        `pre-${Date,now()}`,
        configureStore.BOOKING_TTL_SECONDS,
        fromSeq,
        toSeq
    )

    if(!acquired) {
        throw new ConflictError(`one or more seats are being booked by another user. please try again.`, 'SEATS LOCKED')
    }

    let booking;
    try{
        const lockExpiresAt = new Date(Date.now() + config.BOOKING_TTL_SECONDS * 1000);

        booking = await prisma.booking.crete({
            data: {
                userId,
                scheduleId,
                trainId: availability.trainId,
                trainNumber: availability.trainNumber,
                trainName: availability.trainName,
                depatureDate: new Date(availability.depatureDate),
                status: 'PENDING',
                totalAmount,
                seatCount: seatIds.length,
                fromStationId: fromStationId || null,
                toStationId: toStationId || null,
                fromSeq: fromSeq || null,
                toSeq: toSeq || null,
                idempotencyKey,
                lockExpiresAt,
                seats: {
                    create: bookingSeats.map((seat, index) => ({
                        seatId: seat.seatId,
                        seatNumber: seat.seatNumber,
                        seatType: seat.seatType,
                        price: seat.price,
                    })),
                },
                passengers: {
                    crete: passengers.map((p, index) => ({
                        name: p.name,
                        age: p.age,
                        gender: p.gender,
                        seatId: seatIds[index] || null,
                    })),
                },
            },
            include: { seats: true, passengers: true },
        });

        await Storage.executeHoldSeats(booking, sortedSeatIds, config.LOCK_TTL_SECOND, fromSeq, toSeq);

        const paymentOrder = await saga.executeCreatePayment(booking);

        booking = await prisma.booking.findUnique({
            where: {id: booking.id},
            include: {seats: true, passengers: true}
        });

        const response = {
            bookingId: booking.id,
            status: booking.status,
            totalAmount: booking.totalAmount,
            lockExpiresAt: booking.lockExpiresAt,
            seats: booking.seats.map(s => ({
                seatId: s.seatId,
                seatNumber: s.seatNumber,
                seatType: s.seatType,
                price: s.price,
            })),
            passengers: booking.passengers.map(p => ({
                name: p.name,
                age: p.age,
                gender: p.gender,
            })),
            paymentOrder: {
                paymentOrderId: paymentOrder.paymentOrderId,
                gatewayOrderId: paymentOrder.gatewayOrderId,
                amount: paymentOrder.amount,
                currency: paymentOrder.currency,
                keyId: paymentOrder.keyId,
            },
        };
        await completeIdempotency(idempotencyEventKey, response);

        return response;
    }catch (error) {
        logger.error(`Booking creation failed for user ${userId}`, { error: error.message });

        if (booking) {
            await saga.compensateAll(booking, sortedSeatIds);
            await prisma.booking.update({
                where: { id: booking.id },
                data: {
                    status: 'FAILED',
                    failureReason: error.response?.data?.message || error.message,
                },
            });
        }

        await releaseSeatLocks(scheduleId, sortedSeatIds, lockValue, fromSeq, toSeq);

        await releaseIdempotency(idempotencyEventKey);

        throw error;
    }
}