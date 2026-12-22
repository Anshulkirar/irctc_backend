const { producer, connectProducer } = require('../../config/kafka');
const logger = require('../../config/logger');
const { KAFKA_TOPICS } = require('../../../../shared/constants/kafka-topics');

class AdminProducer {
    constructor() {
        this.isInitialized = false;
    }

    async initialize() {
        if(!this.isInitialized) {
            await connectProducer();
            this.isInitialized = true;
        }
    }

    async sendMessage(topic, key, value) {
        try{
            await this.initialize();

            const message = {
                topic,
                messages: [{
                    key: key || `${topic}-${Date.now()}`,
                    value: JSON.stringify(value),
                    timestamp: Date.now().toString()
                }]
            }

            const result = await producer.send(message);
            logger.info(`Message sent to kafka topic: ${topic}`, {
                key,
                partition: result[0]?.partition,
                offset: result[0]?.baseOffset,
            });
            return result;

        }catch(error) {
            logger.error(`Failed to send message to kafka topic: ${topic}`, {
                error: error.message,
                stack: error.stack,
                key
            });
            throw error;
        }
    }
    
    async publishStationCreated(station) {
        return this.sendMessage(
            KAFKA_TOPICS.STATION_CREATED,
            `station-${station.id}`,
            { eventType: 'STATION_CREATED', data: station, timestamp: new Date().toString()}
        );
    }

    async publishTrainCreated(train) {
        return this.sendMessage(
            KAFKA_TOPICS.TRAIN_CREATED,
            `train-${train.id}`,
            { eventType: 'TRAIN_CREATED', data: train, timestamp: new Date().toString()}
        );
    }
}

module.exports = new AdminProducer();