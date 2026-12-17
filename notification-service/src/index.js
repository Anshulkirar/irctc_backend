require('dotenv').config();
const emailConsumer = require('./kafka/consumer/email.consumer');
const logger = require('./config/logger');

async function startNotificationService() {
    try {
        logger.info('Starting Notification Service....');

        const requiredEnvVars = ['SENDGRID_API_KEY'];
        const missing = requiredEnvVars.filter(varName => !process.env[varName]);

        if (!process.env.MAIL_FROM && !process.env.MAIL_SEND) {
            missing.push('MAIL_FROM');
        }
        if (!process.env.KAFKA_BROKER && !process.env.KAFKA_BROKERS) {
            missing.push('KAFKA_BROKER');
        }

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