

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
};

const TERMINAL_STATUSES = ['EXPIRED', 'FAILED', 'CANCELLED'];

const refundOrphanedPayment = async (booking, gatewayPaymentId, amount) => {
    const refundAmount = typeof amount === 'number' ? amount : booking.totalAmount;

    if (!booking.paymentOrderId) {
        logger.error(
            'CRITICAL: payment succeeded for a booking with no paymentOrderId — manual reconciliation required',
            { bookingId: booking.id, gatewayPaymentId, amount: refundAmount }
        );
        return;
    }

    const sagaLog = await prisma.sagaLog.create({
        data: {
            bookingId: booking.id,
            step: 'CREATE_PAYMENT',
            status: 'COMPENSATING',
            request: {
                reason: 'late_payment_refund',
                bookingId: booking.status,
                paymentOrderId: booking.paymentOrderId,
                getewayPaymentId,
                amount: refundAmount,
            },
        },
    });
    try {
        const result = await paymentCleint.initiateRefund(
            booking.paymentOrderId,
            refundAmount,
            `late_payment_after_${booking.status.toLowerCase()}`,
            `${booking.id}-late-payment-refund`
        );

        const { userInfo } = await fetchBookingEnrichment(booking);

        await prisma.$transaction(async (tx) => {
            await tx.sagaLog.update({
                where: { id: sagaLog.id },
                data: { status: 'COMPENSATED', response: result },
            });

            await enqueueBookingEvent(tx, KAFKA_TOPICS.BOOKING_CANCELLED, booking.id, {
                bookingId: booking.id,
                userId: booking.userId,
                email: userInfo.email,
                firstName: userInfo.firstName,
                scheduleId: booking.scheduleId,
                reason: 'late_payment_refunded',
                refundAmount,
                cancelledAt: new Date().toISOString(),
            });
        });

        logger.info(`Refunded late payment for ${booking.status} booking ${booking.id}`, {
            paymentOrderId: booking.paymentOrderId,
            amount: refundAmount,
        });

        return result;
    } catch (error) {
        const errorMsg = extractPaymentError(error).message;

        await prisma.sagaLog.update({
            where: { id: sagaLog.id },
            data: { status: 'FAILED', error: errorMsg },
        });

        logger.error(
            'CRITICAL: failed to refund late payment — money captured with no ticket issued',
            {
                bookingId: booking.id,
                paymentOrderId: booking.paymentOrderId,
                gatewayPaymentId,
                amount: refundAmount,
                error: errorMsg,
            }
        );

        throw error;
    }
};

const handlePaymentSuccess = async (paymentOrderId, gatewayPaymentId, amount) => {
    const booking = await prisma.booking.findUnique({
        where: { paymentOrderId },
        include: { seats: true, passengers: true },
    });

    if(booking) {
        logger.warn(`No booking found for paymentOrderId: ${paymentOrderId}`);
        return;
    }

    if(booking.status === 'CONFIRMED') {
        logger.info(`Booking ${booking.id} already confirmed`);
    }

    if(TERMINAL_STATUSES.includes(booking.status)) {
        logger.warn(
            `Payment succeeded captured for booking ${booking.id} aleady in terminal status ${booking.status}`,
            { paymentOrderId, gatewayPaymentId }
        );
        await refundOrphanedPayment(booking, gatewayPaymentId, amount);
        return;
    }

    if (booking.status !== 'PAYMENT_PENDING') {
        logger.warn(`Booking ${booking.id} in transient status ${booking.status} — leaving to the owning process`);
        return;
    }

    const seatIds = booking.seats.map(s => s.seatId).sort();

    try {
        // Atomically claim this booking — if expiry job or cancel already changed it, bail out
        await casUpdateBooking(booking.id, booking.version, { status: 'CONFIRMING' });

        // Execute saga Step 3: Confirm seats in inventory
        await saga.executeConfirmSeats(booking, seatIds, booking.fromSeq, booking.toSeq); // --- SEGMENT BOOKING

        // Enrich BEFORE opening the transaction — these are HTTP calls.
        const { userInfo, fromStationName, toStationName } =
            await fetchBookingEnrichment(booking, { withStations: true });

        // B1: the CONFIRMED transition and the ticket notification commit together.
        // Previously the publish sat outside, and its failure handler logged
        // "CRITICAL: ... may be stale" — a paid, confirmed booking whose owner
        // never got a ticket and nothing to replay from.
        const confirmed = await prisma.$transaction(async (tx) => {
            const result = await tx.booking.updateMany({
                where: { id: booking.id, status: 'CONFIRMING' },
                data: { status: 'CONFIRMED', version: { increment: 1 } },
            });

            if (result.count === 0) return false;

            await enqueueBookingEvent(tx, KAFKA_TOPICS.BOOKING_CONFIRMED, booking.id, {
                bookingId: booking.id,
                userId: booking.userId,
                email: userInfo.email,
                firstName: userInfo.firstName,
                scheduleId: booking.scheduleId,
                trainNumber: booking.trainNumber,
                trainName: booking.trainName,
                fromStationName,
                toStationName,
                departureDate: booking.departureDate,
                seats: booking.seats.map(s => ({
                    seatNumber: s.seatNumber,
                    seatType: s.seatType,
                    price: s.price,
                })),
                passengers: booking.passengers.map(p => ({
                    name: p.name,
                    age: p.age,
                    gender: p.gender,
                })),
                totalAmount: booking.totalAmount,
                confirmedAt: new Date().toISOString(),
            });

            return true;
        });

        if (!confirmed) {
            logger.info(`Booking ${booking.id} left CONFIRMING before we could finalise — another process owns it`);
            return;
        }

        // Release Redis locks (segment-aware)
        await forceReleaseSeatLocks(booking.scheduleId, seatIds, booking.fromSeq, booking.toSeq);

        logger.info(`Booking ${booking.id} confirmed successfully`);

    } catch (error) {
        // Another process claimed this booking between our read and our CAS. The common
        // case is the expiry job winning by milliseconds — which leaves the capture
        // orphaned exactly like the terminal-status branch above, so re-check and refund.
        if (error.code === 'STALE_STATE') {
            const fresh = await prisma.booking.findUnique({ where: { id: booking.id } });

            if (fresh && TERMINAL_STATUSES.includes(fresh.status)) {
                logger.warn(
                        `Booking ${booking.id} moved to ${fresh.status} while confirming — refunding captured payment`,
                        { paymentOrderId, gatewayPaymentId }
                );
                await refundOrphanedPayment(fresh, gatewayPaymentId, amount);
                return;
            }

            logger.info(`Booking ${booking.id} already handled by another process, skipping`);
            return;
        }

        logger.error(`Failed to confirm booking ${booking.id}`, { error: error.message });

        // Compensate: refund payment and release seats
        await saga.compensateAll(booking, seatIds);

        const { userInfo } = await fetchBookingEnrichment(booking);

        await prisma.$transaction(async (tx) => {
            const result = await tx.booking.updateMany({
                where: { id: booking.id, status: { in: ['PAYMENT_PENDING', 'CONFIRMING'] } },
                data: {
                    status: 'FAILED',
                    failureReason: `confirm_failed: ${error.message}`,
                    version: { increment: 1 },
                },
            });

            if (result.count === 0) return;

            await enqueueBookingEvent(tx, KAFKA_TOPICS.BOOKING_FAILED, booking.id, {
                bookingId: booking.id,
                userId: booking.userId,
                email: userInfo.email,
                firstName: userInfo.firstName,
                scheduleId: booking.scheduleId,
                reason: 'confirm_seats_failed',
                failedAt: new Date().toISOString(),
            });
        });

        await forceReleaseSeatLocks(booking.scheduleId, seatIds, booking.fromSeq, booking.toSeq);
    }
}

const handlePaymentFailure = async (paymentOrderId, reason) => {
    const booking = await prisma.booking.findUnique({
        where: { payementOrderId },
        include: { seats: true, passengers: true },
    });

    if (!booking) {
        logger.warn(`No booking found for paymentOrderId: ${paymentOrderId}`);
        return;
    }

    if (booking.status === 'FAILED' || booking.status === 'CANCELLED' || booking.status === 'EXPIRED') {
        logger.info(`Booking ${booking.id} already in terminal state: ${booking.status}`);
        return;
    }

    if (booking.status !== 'PAYMENT_PENDING') {
        logger.warn(`Booking ${booking.id} in unexpected status: ${booking.status}`);
        return;
    }

    const seatIds = booking.seats.map(s => s.seatId).sort();

    const { userInfo } = await fetchBookingEnrichment(booking);

    const claimed = await prisma.$transaction(async (tx) => {
        const result = await tx.booking.updateMany({
            where: { id: booking.id, version: booking.version },
            data: {
                status: 'FAILED',
                failureReason: reason || `payment_failed`,
                version: { increment: 1 },
            },
        });

        if(result.count === 0) return false;

        await enqueueBookingEvent(tx, KAFKA_TOPICS.BOOKING_FAILED, booking.id, {
            bookingId: booking.id,
            userId: booking.userId,
            email: userInfo.email,
            firstName: userInfo.firstName,
            scheduleId: booking.scheduleId,
            reason: reason || 'payment_failed',
            failedAt: new Date().toISOString(),
        });

        return true;
    });

    if (!claimed) {
        logger.info(`Booking ${booking.id} already handled by another process, skipping`);
        return;
    }

    await saga.compensateHoldSeats(booking, seatIds);

    await forceReleaseSeatLocks(booking.scheduleId, seatIds, booking.fromSeq, booking.toSeq);

    logger.info(`Booking ${booking.id} failed: ${reason}`);
};

const cancelBooking = async (bookingId, userId) => {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { seats: true },
    });

    if (!booking) {
        throw new NotFoundError('Booking not found');
    }

    if (booking.userId !== userId) {
        throw new NotFoundError('Booking not found');
    }

    if (['CANCELLED', 'CANCELLING', 'FAILED', 'EXPIRED', 'CONFIRMING'].includes(booking.status)) {
        throw new ConflictError(`Booking is already ${booking.status}`);
    }

    const seatIds = booking.seats.map(s => s.seatId).sort();
    let refundInitiated = false;

    try {
        await casUpdateBooking(booking.id, booking.version, {
            status: 'CANCELLING',
            failureReason: 'user_cancelled',
        });
    } catch (error) {
        if (error.code === 'STALE_STATE') {
            // Re-read to give user accurate error
            const fresh = await prisma.booking.findUnique({ where: { id: bookingId } });
            throw new ConflictError(
                `Booking status changed to ${fresh?.status || 'unknown'} while cancelling. Please refresh.`
            );
        }
        throw error;
    }

    if (booking.status === 'CONFIRMED') {
        // Cancel confirmed booking: release seats + refund
        try {
            await inventoryClient.cancelBooking(booking.scheduleId, booking.id, booking.userId);
        } catch (error) {
            logger.error(`Failed to release seats in inventory for booking ${booking.id}`, {
                error: error.message,
            });
            // Roll back from CANCELLING to CONFIRMED so the user can retry
            await prisma.booking.updateMany({
                where: { id: booking.id, status: 'CANCELLING' },
                data: {
                        status: 'CONFIRMED',
                        failureReason: null,
                        version: { increment: 1 },
                },
            });
            throw error;
        }

        if (booking.paymentOrderId) {
            try {
                const idempotencyKey = `${booking.id}-cancel-refund`;
                await paymentClient.initiateRefund(
                        booking.paymentOrderId,
                        booking.totalAmount,
                        'user_cancelled',
                        idempotencyKey
                );
                refundInitiated = true;
            } catch (error) {
                logger.error(`Failed to initiate refund for booking ${booking.id}`, {
                        error: error.message,
                });
            }
        }
    } else if (['PENDING', 'PAYMENT_PENDING', 'SEATS_HELD'].includes(booking.status)) {
        try {
            // --- SEGMENT BOOKING: Pass segment params for accurate release ---
            await inventoryClient.releaseSeats(booking.scheduleId, seatIds, booking.userId, booking.fromSeq, booking.toSeq, booking.id);
        } catch (error) {
            logger.error(`Failed to release seats during cancel`, { error: error.message });
        }
    }

    const { userInfo } = await fetchBookingEnrichment(booking);

    await prisma.$transaction(async (tx) => {
        const result = await tx.booking.updateMany({
            where: { id: booking.id, status: 'CANCELLING' },
            data: {
                status: 'CANCELLED',
                version: { increment: 1 },
            },
        });

        if (result.count === 0) return;

        await enqueueBookingEvent(tx, KAFKA_TOPICS.BOOKING_CANCELLED, booking.id, {
            bookingId: booking.id,
            userId: booking.userId,
            email: userInfo.email,
            firstName: userInfo.firstName,
            scheduleId: booking.scheduleId,
            reason: 'user_cancelled',
            refundAmount: refundInitiated ? booking.totalAmount : 0,
            cancelledAt: new Date().toISOString(),
        });
    });

    await forceReleaseSeatLocks(booking.scheduleId, seatIds, booking.fromSeq, booking.toSeq);

    logger.info(`Booking ${booking.id} cancelled by user ${userId}`);

    return {
        bookingId: booking.id,
        status: 'CANCELLED',
        refundInitiated,
    };
};
