require('dotenv').config();

const config = {
  PORT: Number(process.env.PORT) || 4005,
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',

  DATABASE_URL: process.env.DATABASE_URL,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim())
    : [],

  KAFKA_BROKERS: process.env.KAFKA_BROKERS
    ? process.env.KAFKA_BROKERS.split(',').map((broker) => broker.trim())
    : [],
  KAFKA_CLIENT_ID: process.env.KAFKA_CLIENT_ID || 'booking-service',

  REDIS_URL: process.env.REDIS_URL,

  INVENTORY_SERVICE_URL: process.env.INVENTORY_SERVICE_URL,
  PAYMENT_SERVICE_URL: process.env.PAYMENT_SERVICE_URL,
  USER_SERVICE_URL: process.env.USER_SERVICE_URL,
  ADMIN_SERVICE_URL: process.env.ADMIN_SERVICE_URL,

  INTERNAL_SERVICE_KEY: process.env.INTERNAL_SERVICE_KEY,

  BOOKING_TTL_SECONDS: Number(process.env.BOOKING_TTL_SECONDS) || 600,
  BOOKING_EXPIRY_CHECK_INTERVAL_MS: Number(process.env.BOOKING_EXPIRY_CHECK_INTERVAL_MS) || 30000,
  LOCK_TTL_SECONDS: Number(process.env.LOCK_TTL_SECONDS) || 600,
  STUCK_BOOKING_THRESHOLD_MS: Number(process.env.STUCK_BOOKING_THRESHOLD_MS) || 120000,
  EXPIRY_JOB_BATCH_SIZE: Number(process.env.EXPIRY_JOB_BATCH_SIZE) || 500,

  DB_POOL_MAX: Number(process.env.DB_POOL_MAX) || 10,
  DB_CONNECTION_TIMEOUT_MS: Number(process.env.DB_CONNECTION_TIMEOUT_MS) || 5000,
  DB_IDLE_TIMEOUT_MS: Number(process.env.DB_IDLE_TIMEOUT_MS) || 30000,
  DB_STATEMENT_TIMEOUT_MS: Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 15000,

  SHUTDOWN_DRAIN_DELAY_MS: Number(process.env.SHUTDOWN_DRAIN_DELAY_MS) || 5000,
};

module.exports = config;
