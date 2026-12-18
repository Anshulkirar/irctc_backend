const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { config } = require('./config');
const logger = require('./config/logger');
const RedisClient = require('./config/redis');
const { notFound } = require('./middlewares/notFound.middleware');
const { corsMiddleware } = require('./middlewares/cors.middleware');
const errorHandler = require('./middlewares/error.middleware');
const { reqLogger } = require('./middlewares/req.middleware');
const router = require('./routes');

const app = express();
let server;

app.use(helmet());
app.use(cookieParser());
app.use(corsMiddleware);
app.use(reqLogger);
app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'API Gateway is running!',
        timestamp: new Date().toISOString(),
        environment: config.NODE_ENV,
    });
});

app.use('/api', router);
app.use(notFound);
app.use(errorHandler);

const startServer = () => {
    RedisClient.getInstance();
    server = app.listen(config.PORT, () => {
        logger.info(`${config.SERVICE_NAME} is running on http://localhost:${config.PORT}`);
    });
};

const gracefulShutdown = (signal) => {
    logger.info(`Received ${signal}, closing server gracefully`);
    if (!server) process.exit(0);
    server.close(() => {
        const redis = RedisClient.instance;
        if (redis) redis.quit().finally(() => process.exit(0));
        else process.exit(0);
    });
};

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();

module.exports = app;
