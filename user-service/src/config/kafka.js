const { Kafka, logLevel } = require('kafkajs');
const logger = require('./logger');
const {config} = require('.');

const kafka = new Kafka({
    clientId: config.KAFKA_CLIENT_ID,
    brokers: [config.KAFKA_BROKER_ID || 'localhost:9093'],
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
    maxInFlightRewuests: 5,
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

process.on('SIGALRM', disconnectProducer);
process.on('SIGILL', disconnectProducer);

module.exports = {kafka, producer, connectProducer, disconnectProducer };