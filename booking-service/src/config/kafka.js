const { Kafka, logLevel } = require('kafkajs');
const logger = require('./logger');
const {config} = require('.');

const kafka = new Kafka({
    clientId: config.KAFKA_CLIENT_ID,
    brokers: (config.KAFKA_BROKER || 'localhost:9093').split(',').map(broker => broker.trim()),
    logLevel: logLevel.ERROR,
    retry: {
        initialRetryTime: 300,
        retries: 8,
        maxRetryTime: 30000,
    },
});

const producer = kafka.producer({
    allowAutoTopicCreation: true,
    transactionTimeout: 30000,
    idempotent: true,
    maxInFlightRequests: 5,
    retry: {
        retries: 5,
    },
});

let isConnected = false;

const connectProducer = async () => {
    if(!isConnected) {
        await producer.connect();
        isConnected = true;
        logger.info('Kafka producer connected');
    }
};

const disconnectProducer = async () => {
    if(isConnected) {
        await producer.disconnect();
        isConnected = false;
        logger.info('Kafka producer disconnected');
    }
};

process.on('SIGTERM', disconnectProducer);
process.on('SIGINT', disconnectProducer);

const consumer = kafka.consumer({
    groupId: 'inventory-service-group',
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
});

const disconnectConsumer = async () => {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
};

const disconnectAll = async () => {
    await disconnectProducer();
    await disconnectConsumer();
};

module.exports = {kafka, producer, consumer, connectProducer, disconnectProducer, disconnectConsumer, disconnectAll };