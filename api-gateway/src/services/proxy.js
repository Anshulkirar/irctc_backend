const axios = require('axios');
const { config } = require('../config');
const logger = require('../config/logger');
const { ServiceUnavailableError, GatewayTimeoutError } = require('../utils/error');

class CircuitBreaker {
    constructor(serviceName, threshold = config.CIRCUIT_BREAKER_THRESHOLD, timeout = config.CIRCUIT_BREAKER_TIMEOUT) {
        this.serviceName = serviceName;
        this.failureCount = 0;
        this.threshold = threshold;
        this.timeout = timeout;
        this.state = 'CLOSED';
        this.nextAttempt = Date.now();
    }

    async execute(request) {
        if (this.state === 'OPEN') {
            if (Date.now() < this.nextAttempt) {
                throw new ServiceUnavailableError(
                    `Service ${this.serviceName} is temporarily unavailable. Circuit Breaker is open`
                );
            }
            this.state = 'HALF_OPEN';
            logger.info(`Circuit breaker HALF_OPEN for ${this.serviceName}`);
        }
        try {
            const response = await request();
            this.onSuccess();
            return response;
        } catch (error) {
            this.onFailure();
            throw error;
        }
    }

    onSuccess() {
        this.failureCount = 0;
        if (this.state === 'HALF_OPEN') {
            this.state = 'CLOSED';
            logger.info(`Circuit Breaker closed for ${this.serviceName}`);
        }
    }

    onFailure() {
        this.failureCount++;
        if (this.failureCount >= this.threshold) {
            this.state = 'OPEN';
            this.nextAttempt = Date.now() + this.timeout;
            logger.error(`Circuit Breaker OPEN for ${this.serviceName}`);
        }
    }

    getState() {
        return {
            service: this.serviceName,
            state: this.state,
            failureCount: this.failureCount,
            nextAttempt: this.nextAttempt
        };
    }
}

const circuitBreakers = {
    userService: new CircuitBreaker('user-service'),
    adminService: new CircuitBreaker('admin-service'),
    bookingService: new CircuitBreaker('booking-service'),
    searchService: new CircuitBreaker('search-service')
};

async function forwardRequest(serviceUrl, path, method, data, headers, circuitBreaker) {
    if (!serviceUrl) {
        throw new ServiceUnavailableError('Service URL is not configured');
    }
    const url = `${serviceUrl.replace(/\/$/, '')}${path}`;
    const requestConfig = {
        method,
        url,
        timeout: config.SERVICE_TIMEOUT_MS,
        headers: {
            ...headers,
            host: undefined,
            'content-length': undefined,
        },
        validateStatus: () => true,
        maxRedirects: 5,
    };

    if (!['GET', 'DELETE'].includes(method) && data) requestConfig.data = data;
    if (['GET', 'DELETE'].includes(method) && data) requestConfig.params = data;

    try {
        const response = await circuitBreaker.execute(() => axios(requestConfig));
        return { status: response.status, data: response.data, headers: response.headers };
    } catch (err) {
        logger.error(`Error forwarding to ${serviceUrl}`, { message: err.message, code: err.code, url, method });
        if (err instanceof ServiceUnavailableError || err instanceof GatewayTimeoutError) throw err;
        if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
            throw new GatewayTimeoutError(`Request to ${serviceUrl} timed out after ${config.SERVICE_TIMEOUT_MS}ms`);
        }
        if (err.code === 'ECONNREFUSED') {
            throw new ServiceUnavailableError(`Cannot connect to ${serviceUrl}. Service may be down.`);
        }
        if (err.response) {
            return { status: err.response.status, data: err.response.data, headers: err.response.headers };
        }
        throw new ServiceUnavailableError(`Service temporarily unavailable: ${err.message}`);
    }
}

function createProxy(serviceName, serviceUrl, serviceBasePath = '') {
    const circuitBreaker = circuitBreakers[serviceName];
    if (!circuitBreaker) throw new Error(`No circuit breaker found for service: ${serviceName}`);

    return async (req, res, next) => {
        try {
            const pathParts = req.path.split('/').filter(Boolean);
            pathParts.shift();
            const servicePath = `${serviceBasePath}/${pathParts.join('/')}`.replace(/\/+/g, '/');
            const query = req.originalUrl.includes('?') ? req.originalUrl.substring(req.originalUrl.indexOf('?')) : '';
            const result = await forwardRequest(serviceUrl, servicePath + query, req.method, req.body, req.headers, circuitBreaker);

            const excludedHeaders = ['connection', 'keep-alive', 'transfer-encoding', 'host'];
            Object.keys(result.headers || {}).forEach((key) => {
                if (!excludedHeaders.includes(key.toLowerCase())) res.setHeader(key, result.headers[key]);
            });
            res.status(result.status);
            if (result.data === undefined) return res.end();
            return res.send(result.data);
        } catch (err) {
            return next(err);
        }
    };
}

function getCircuitBreakerStatus() {
    return Object.values(circuitBreakers).map((cb) => cb.getState());
}

module.exports = { createProxy, CircuitBreaker, circuitBreakers, getCircuitBreakerStatus };
