require('dotenv').config();

const config = {
  SERVICE_NAME: require('../../package.json').name,
  PORT: Number(process.env.PORT) || 4000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'http://localhost:4000',

 
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  ACCESS_TOKEN_EXP: process.env.ACCESS_TOKEN_EXP || '15m',
  REFRESH_TOKEN_EXP: process.env.REFRESH_TOKEN_EXP || '7d',
  ACCESS_TOKEN_EXP_SEC: Number(process.env.ACCESS_TOKEN_EXP_SEC) || 900,
  REFRESH_TOKEN_EXP_SEC: Number(process.env.REFRESH_TOKEN_EXP_SEC) || 604800,

  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  REDIS_USER_TTL: Number(process.env.REDIS_USER_TTL) || 86400,

  RATE_LIMIT_WINDOW_MS: Number(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  RATE_LIMIT_MAX_REQUESTS: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,

  SERVICE_TIMEOUT_MS: Number(process.env.SERVICE_TIMEOUT_MS) || 60000,
  CIRCUIT_BREAKER_THRESHOLD: Number(process.env.CIRCUIT_BREAKER_THRESHOLD) || 5,
  CIRCUIT_BREAKER_TIMEOUT: Number(process.env.CIRCUIT_BREAKER_TIMEOUT) || 60000,
  SHUTDOWN_DRAIN_DELAY_MS: Number(process.env.SHUTDOWN_DRAIN_DELAY_MS) || 5000,

  SERVICES: {
    USER_SERVICE_URL: process.env.USER_SERVICE_URL,
    SEARCH_SERVICE_URL: process.env.SEARCH_SERVICE_URL,
    ADMIN_SERVICE_URL: process.env.ADMIN_SERVICE_URL,
    BOOKING_SERVICE_URL: process.env.BOOKING_SERVICE_URL,
    PAYMENT_SERVICE_URL: process.env.PAYMENT_SERVICE_URL,
    INVENTORY_SERVICE_URL: process.env.INVENTORY_SERVICE_URL,
  },
};

module.exports = { config };
