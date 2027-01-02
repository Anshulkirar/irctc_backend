const { Kafka, logLevel } = require('kafkajs');
const logger = require('./logger');
const { config } = require('.');

const kafka = new Kafka({
    clientId: config.KAFKA_CLIENT_ID,
    brokers: config.KAFKA_BROKER_LIST,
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

let isProducerConnected = false;

producer.on(producer.events.DISCONNECT, () => { isProducerConnected = false; });
producer.on(producer.events.CONNECT, () => { isProducerConnected = true; });

const isProducerReady = () => isProducerConnected;

const connectProducer = async () => {
    if (!isProducerConnected) {
        await producer.connect();
        isProducerConnected = true;
        logger.info('Kafka producer connected');
    }
};

const disconnectProducer = async () => {
    if (isProducerConnected) {
        await producer.disconnect();
        isProducerConnected = false;
        logger.info('Kafka producer disconnected');
    }
};

module.exports = { kafka, producer, connectProducer, disconnectProducer, isProducerReady };