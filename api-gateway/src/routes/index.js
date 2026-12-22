const express = require('express');
const {requireAuth} = require('../middlewares/auth.middleware');
const {endpointRateLimit, combinedRateLimit} = require('../middlewares/rateLimiting.middleware');
const {config} = require('../config');
const {createProxy} = require('../services/proxy');
const router  = express.Router();

const userServiceProxy = createProxy('userService', config.SERVICES.USER_SERVICE_URL, '/api/v1');

router.post(
    '/users/auth/login',
    endpointRateLimit(100, 900000),
    userServiceProxy
);

router.get(
    '/users/user/profile',
    requireAuth,
    combinedRateLimit(),
    userServiceProxy
)

router.get('/gateway/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: "API Gateway is healthy",
        timestamp: new Date().toString()
    })
})

const adminServiceProxy = createProxy('adminService', config.SERVICES.ADMIN_SERVICE_URL);

router.post(
    '/admin/stations/station',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.post(
    '/admin/trains/train',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

module.exports = router;

