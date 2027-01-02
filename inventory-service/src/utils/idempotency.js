const prisma = require('../config/prisma');
const logger = require('../config/logger');


const isUniqueViolation = (error) =>
    error?.code === 'P2002' ||
    error?.code === '23505' ||
    (typeof error?.message === 'string' && error.message.includes('idempotency_records_eventKey_key'));

const withIdempotency = async (eventKey, operation) => {
    if (!eventKey) return operation(null);

    const existing = await prisma.idempotencyRecord.findUnique({ where: { eventKey } });
    if (existing) {
        logger.info(`Idempotent replay: ${eventKey}`);
        return existing.response;
    }

    try {
        return await operation(eventKey);
    } catch (error) {
        if (isUniqueViolation(error)) {
            const winner = await prisma.idempotencyRecord.findUnique({ where: { eventKey } });
            if (winner) {
                logger.info(`Idempotent replay after concurrent commit: ${eventKey}`);
                return winner.response;
            }
        }
        throw error;
    }
};

const recordIdempotency = async (tx, eventKey, response) => {
    if (!eventKey) return;
    await tx.idempotencyRecord.create({ data: { eventKey, response } });
};

module.exports = { withIdempotency, recordIdempotency };