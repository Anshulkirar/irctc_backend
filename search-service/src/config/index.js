const config = {
    SERVICE_NAME: require('../../package.json'),
    PORT: Number(process.env.PORT) || 4002,
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
    ELASTICSEARCH_URL: process.env.ELASTICSEARCH_URL,

    KAFKA_BROKERS: process.env.KAFKA_BROKERS,
    KAFKA_CLIENT_ID: process.env.KAFKA_CLIENT_ID,

    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    ES_RECREATE_INDICES: process.env.ES_RECREATE_INDICES,
    SHUTDOWN_DRAIN_DELAY_MS: process.env.SHUTDOWN_DRAIN_DELAY_MS
}

module.exports = { config };