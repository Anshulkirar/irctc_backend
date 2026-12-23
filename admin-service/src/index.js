const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { config } = require('./config');
const logger = require('./config/logger');
const { corsMiddleware } = require('./middlewares/cors.middlewares');
const errorHandler = require('./middlewares/error.middleware');
const { reqLogger } = require('./middlewares/req.middleware');
const stationRoutes = require('./routes/station.route');
const trainRoutes = require('./routes/train.route');
const scheduleRoutes = require('./routes/schedule.route');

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
        message: 'Admin Service is running!',
        timestamp: new Date().toISOString(),
    });
});

app.use('/stations', stationRoutes);
app.use('/trains', trainRoutes);
app.use('/schedules', scheduleRoutes);

app.use(errorHandler);

const startServer = () => {
    server = app.listen(config.PORT, () => {
        logger.info(`${config.SERVICE_NAME} is running on http://localhost:${config.PORT}`);
    });
};

const gracefulShutdown = (signal) => {
    logger.info(`Received ${signal}, closing server gracefully`);
    if (!server) process.exit(0);
    server.close(() => process.exit(0));
};

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();

module.exports = app;
