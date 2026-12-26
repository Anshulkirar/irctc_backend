const { KAFKA_TOPICS } = require("../../../../shared/constants/kafka-topics");
const { consumer } = require("../../config/kafka");
const logger = require("../../config/logger");
const searchService = require("../../services/search.service");


class SearchConsumer {
    async start() {
        await consumer.connect();
        logger.info('search consumer connected');

        await consumer.subscribe({
            topics: [
                KAFKA_TOPICS.STATION_CREATED,
                KAFKA_TOPICS.ROUTE_CREATED,
                KAFKA_TOPICS.SCHEDULE_CREATED,
            ],
            fromBeginning: true,
        });

        await consumer.run({
            eachMessage: async ({ topic, partition, message }) => {
                
            const value = JSON.parse(message.value.toString());
            logger.info(`Processing ${topic}`, {partition, offset: message.offset });

            switch (topic) {
                case KAFKA_TOPICS.STATION_CREATED:
                    await searchService.indexStation(value);
                    break;
                case KAFKA_TOPICS.ROUTE_CREATED:
                    await searchService.indexTrainRoute(value);
                    break;
                case KAFKA_TOPICS.SCHEDULE_CREATED:
                    await searchService.indexSchedule(value);
                    break;
                default:
                    logger.warn(`Unknown topic: ${topic}`);

            }
            },
        });
        logger.info('Search consumer running...');
    }
}

module.exports = new SearchConsumer();