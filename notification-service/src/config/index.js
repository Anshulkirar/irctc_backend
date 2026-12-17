require('dotenv').config();

const config = {
    SERVICE_NAME: require('../../package.json').name,
    PORT: Number(process.env.PORT) || 4004,
    NODE_ENV: process.env.NODE_ENV || 'development',
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    KAFKA_BROKER: process.env.KAFKA_BROKER || process.env.KAFKA_BROKERS || 'localhost:9093',
    KAFKA_CLIENT_ID: process.env.KAFKA_CLIENT_ID || 'notification-service',
    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    MAIL_FROM: process.env.MAIL_FROM || process.env.MAIL_SEND,
};

module.exports = { config };