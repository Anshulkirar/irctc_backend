const prisma = require('../config/prisma');
const logger = require('../config/logger');
const producer = require('../kafka/producer/inventory.producer');
const { createOutbox } = require('../../../shared/utils/outbox');


const outbox = createOutbox({
    prisma,
    logger,
    sendMessage: (topic, key, payload, headers) => producer.sendMessage(topic, key, payload, headers),
});

module.exports = outbox;