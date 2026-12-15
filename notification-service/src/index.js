require('dotenv').config();
const emailConsumer = require('./kafka/consumer/email.consumer');
const logger = require('./config/logger');

async function startNotificationService() {
    try {
        logger.info('Starting Notification Service....');

        const requiredEnvVars = ['SENDGRID_API_KEY', 'MAIL_SEND', 'KAFKA_BROKER'];
        const missing = requiredEnvVars.filter(varName => !process.env[varName]);

        if(missing.length > 0) {
            throw new Error (`Missing required environment variables: ${missing.join(', ')}`);
        }

        await emailConsumer.start();

        logger.info('Notification Service Strated sucessfully');
        logger.info('Servie is ready to process notification');

    } catch (error) {
        logger.error('Failed to start Notification Service', {
            error: error.message,
            stack: error.stack
        });
        process.exit(1);
    }
}

process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection', {reason, promise })
})

process.on('uncaughtException', (error) => {
    logger.error('uncaught exception', { error: error.message, stack: error.stack });
    process.exit(1);
})

startNotificationService();