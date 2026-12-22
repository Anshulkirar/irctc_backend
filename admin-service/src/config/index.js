require('dotenv').config();
const config = {
    PORT: Number(process.env.PORT) || 4003,
    NODE_ENV: process.env.NODE_ENV,
    LOG_LEVEL: process.env.LOG_LEVEL,
    DATABASE_URL:process.env.DATABASE_URL,
    SERVICE_NAME: require('../../package.json').name,
    KAFKA_BROKER:process.env.KAFKA_BROKER,
    KAFKA_CLIENT_ID:process.env.KAFKA_CLIENT_ID,

    ALLOWED_ORIGINS:process.env.ALLOWED_ORIGINS
}
module.exports = {config};
