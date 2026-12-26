require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const { config } = require('./config');
const logger = require('./config/logger');
const { corsMiddleware } = require('./middlewares/cors.middleware');
const errorHandler = require('./middlewares/error.middleware');
const { reqLogger } = require('./middlewares/req.middleware');
const searchRoutes = require('./routes/search.route');
const { initIndices, recreateIndices } = require('./config/elasticsearch');
const searchConsumer = require('./kafka/consumer/search.consumer');
const { disconnectAll } = require('./config/kafka');

const app = express();
let server;

app.use(helmet());
app.use(corsMiddleware);
app.use(reqLogger);
app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Search Service is running',
        timestamp: new Date().toISOString(),
    });
});

app.use('/', searchRoutes);
app.use(errorHandler);

const start = async () => {
    if (config.ES_RECREATE_INDICES === 'true') {
        await recreateIndices();
    } else {
        await initIndices();
    }
    await searchConsumer.start();

    server = app.listen(config.PORT, () => {
        logger.info(`Search service is running on http://localhost:${config.PORT}`);
    });
};

const gracefulShutdown = async (signal) => {
    logger.info(`Received ${signal}, closing Search Service gracefully`);
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await disconnectAll();
    process.exit(0);
};

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

start().catch((err) => {
    logger.error('Failed to start Search Service', { error: err.message, stack: err.stack });
    process.exit(1);
});

module.exports = app;