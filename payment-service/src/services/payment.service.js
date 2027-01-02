const { config } = require("dotenv");
const { BadRequestError, NotFoundError } = require("../utils/error");
const logger = require("../config/logger");

const withIdempotency = async(key, fn) => {
    const existing = await prisma.idempotencyRecord.findMany({where: {eventKey: key}});

    if(existing) {
        logger.info(`Idempotent request detected: ${key}`);
        return existing.response;
    }

    const result = await fn();

    await prisma.idempotencyRecord.create({
        data: {eventKey: key, response: result}
    })

    return result;
}
const createPaymentOrder = async(bookingId, amount, userId, idempotencyKey) => {
    if(!bookingId || !amount || !userId || !idempotencyKey) {
        throw new BadRequestError("bookingId, amount, userId, idempotency are required");
    }

    if(amount <= 0) {
        throw new BadRequestError('Amount must be greater then 0');
    }

    return withIdempotency(`payment-order:${idempotencyKey}`, async() => {
        const gateway = gatGateway();

        const gatewayResult =  await gateway.createOrder(amount, 'INR', bookingId, {
            bookingId,
            userId
        })

        const paymentOrder = await prisma.paymentOrder.create({
            data: {
                bookingId,
                userId,
                amount,
                currency: 'INR',
                status: 'CREATED',
                idempotencyKey,
                gatewayProvider: config.PAYMENT_GATEWAY,
                gatewayOrderId: gatewayResult.gatewayOrderId
            },

        });

        await prisma.paymentAuditLog.create({
            data: {
                paymentOrder: paymentOrder.id,
                action: 'ORDER_CREATED',
                gatewayResponse: gatewayResult.rawResponse,
                metadata: {bookingId, userId, amount}
            }
        });

        logger.info(`Payment order created: ${paymentOrder.id}`, {
            bookingId,
            gatewayOrderId: gatewayOrderId
        });

        return {
            paymentOrderId: paymentOrder.id,
            gatewayOrderId: gatewayResult.gatewayOrderId,
            amount: paymentOrder.amount,
            currency: paymentOrder.currency,
            status: paymentOrder.status,
            gatewayProvider: paymentOrder.gatewayProvider,
            keyId: config.RAZORPAY_KEY_ID
        }
    })
}

const verifyAndCapturePayment = async (paymentOrderId, gatewayPaymentId, gatewaySignature) => {
    if (!paymentOrderId || !gatewayPaymentId || !gatewaySignature) {
        throw new BadRequestError('paymentOrderId, gatewayPaymentId, and gatewaySignature are required');
    }

    const paymentOrder = await prisma.paymentOrder.findUnique({
        where: { id: paymentOrderId },
    });

    if (!paymentOrder) {
        throw new NotFoundError('Payment order not found');
    }

    if (paymentOrder.status === 'CAPTURED') {
        return {
            paymentOrderId: paymentOrder.id,
            status: 'CAPTURED',
            gatewayPaymentId: paymentOrder.gatewayPaymentId,
            message: 'Payment already captured',
        };
    }

    if (paymentOrder.status !== 'CREATED') {
        throw new ConflictError(`Payment order is in ${paymentOrder.status} status`);
    }

    const gateway = getGateway();

    const isValid = gateway.verifyPaymentSignature(
        paymentOrder.gatewayOrderId,
        gatewayPaymentId,
        gatewaySignature
    );

    await prisma.paymentAuditLog.create({
        data: {
            paymentOrderId: paymentOrder.id,
            action: isValid ? 'SIGNATURE_VERIFIED' : 'SIGNATURE_VERIFICATION_FAILED',
            metadata: { gatewayPaymentId, isValid },
        },
    });

    if (!isValid) {
        // The event is only recorded if we actually moved the order into FAILED — a
        // concurrent webhook may have legitimately captured it in the meantime.
        await transitionAndAnnounce(
            paymentOrder,
            { status: 'FAILED', failureReason: 'signature_verification_failed' },
            paymentFailedEvent(paymentOrder, 'signature_verification_failed')
        );

        throw new BadRequestError('Payment signature verification failed', 'INVALID_SIGNATURE');
    }

    // Signature valid — claim the capture and record the event atomically.
    const won = await transitionAndAnnounce(
        paymentOrder,
        { status: 'CAPTURED', gatewayPaymentId, gatewaySignature },
        paymentSuccessEvent(paymentOrder, gatewayPaymentId)
    );

    if (!won) {
        // The webhook captured it first. That path already published PAYMENT_SUCCESS,
        // so report success to the browser without emitting a duplicate event.
        const fresh = await prisma.paymentOrder.findUnique({ where: { id: paymentOrder.id } });
        logger.info(`Payment ${paymentOrder.id} already captured by webhook — verify is a no-op`);

        return {
            paymentOrderId: paymentOrder.id,
            status: fresh?.status || 'CAPTURED',
            gatewayPaymentId: fresh?.gatewayPaymentId || gatewayPaymentId,
            message: 'Payment already captured',
        };
    }

    await prisma.paymentAuditLog.create({
        data: {
            paymentOrderId: paymentOrder.id,
            action: 'PAYMENT_CAPTURED_VIA_VERIFY',
            metadata: { gatewayPaymentId },
        },
    });

    logger.info(`Payment captured via verify: ${paymentOrder.id}`);

    // B1: PAYMENT_SUCCESS was enqueued to the outbox in the same transaction as the
    // capture above. No post-commit send here — that dual-write is what let a Kafka
    // outage take a customer's money without ever confirming their seats.

    return {
        paymentOrderId: paymentOrder.id,
        status: 'CAPTURED',
        gatewayPaymentId,
    };
};