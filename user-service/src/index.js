const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { config } = require('./config');
const logger = require('./config/logger');
const RedisClient = require('./config/redis');

const authRoutes = require('./routes/auth.route');
const userRoutes = require('./routes/user.route');

const { corsMiddleware } = require('./middlewares/cors.middleware');
const errorHandler = require('./middlewares/error.middleware');
const { reqLogger } = require('./middlewares/req.middleware');

const app = express();

app.use(helmet());
app.use(cookieParser());
app.use(corsMiddleware);
app.use(reqLogger);
app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/user", userRoutes);

app.get("/", (req, res) => {
    res.send("User Service is running!");
})

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "OK",
        message: "User Service is healthy!"
    });
});

app.use(errorHandler)

const startServer = async () => {
    try {
        RedisClient.getInstance();
        const server = app.listen(config.PORT, () => {
            logger.info(
                `${config.SERVICE_NAME} is running on http://localhost:${config.PORT}`
            );
        })
    }catch (error) {
        logger.error("Error starting server");
        process.exit(1);
    }
}

startServer();