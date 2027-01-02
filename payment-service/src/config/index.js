require('dotenv').config();

const config = {
  PORT: Number(process.env.PORT) || 4006,
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',

  DATABASE_URL: process.env.DATABASE_URL,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim())
    : [],

  KAFKA_BROKERS: process.env.KAFKA_BROKERS
    ? process.env.KAFKA_BROKERS.split(',').map((broker) => broker.trim())
    : [],
  KAFKA_CLIENT_ID: process.env.KAFKA_CLIENT_ID || 'payment-service',

  INTERNAL_SERVICE_KEY: process.env.INTERNAL_SERVICE_KEY,

  PAYMENT_GATEWAY: process.env.PAYMENT_GATEWAY || 'razorpay',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,

  DB_POOL_MAX: Number(process.env.DB_POOL_MAX) || 10,
  DB_CONNECTION_TIMEOUT_MS: Number(process.env.DB_CONNECTION_TIMEOUT_MS) || 5000,
  DB_IDLE_TIMEOUT_MS: Number(process.env.DB_IDLE_TIMEOUT_MS) || 30000,
  DB_STATEMENT_TIMEOUT_MS: Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 15000,
  SHUTDOWN_DRAIN_DELAY_MS: Number(process.env.SHUTDOWN_DRAIN_DELAY_MS) || 5000,
};

module.exports = config;
