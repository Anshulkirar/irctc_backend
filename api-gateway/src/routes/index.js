const express = require('express');
const {requireAuth} = require('../middlewares/auth.middleware');
const {endpointRateLimit, combinedRateLimit} = require('../middlewares/rateLimiting.middleware');
const {config} = require('../config');
const {createProxy} = require('../services/proxy');
const router  = express.Router();

const userServiceProxy = createProxy('userService', config.SERVICES.USER_SERVICE_URL, '/api/v1');

router.post(
    '/users/auth/send-otp',
    endpointRateLimit(5, 3600000, 'POST:/users/auth/send-otp'), // 5 requests per hour
    userServiceProxy
);

router.post(
    '/users/auth/verify-otp',
    endpointRateLimit(10, 3600000, 'POST:/users/auth/verify-otp'), // 10 requests per hour
    userServiceProxy
);

router.post(
    '/users/auth/login',
    endpointRateLimit(100, 900000, 'POST:/users/auth/login'),// 100 requests per 15 minutes
    userServiceProxy
);

router.post(
    '/users/auth/google-auth',
    endpointRateLimit(10, 900000, 'POST:/users/auth/google-auth'), // 10 requests per 15 minutes
    userServiceProxy
);

router.post(
    '/users/auth/refresh',
    endpointRateLimit(20, 900000, 'POST:/users/auth/refresh'), // 20 requests per 15 minutes
    userServiceProxy
);

// private routes
router.get(
    '/users/user/profile',
    requireAuth,
    combinedRateLimit(),
    userServiceProxy
)

router.put(
    '/users/user/profile',
    requireAuth,
    combinedRateLimit(),
    userServiceProxy
)

router.delete(
    '/users/user/profile',
    requireAuth,
    combinedRateLimit(),
    userServiceProxy
)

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

router.post(
    '/admin/trains/route',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.post(
    '/admin/schedules/schedule',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.get(
    '/admin/stations/station',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.get(
    '/admin/trains/train',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.get(
    '/admin/trains/train/:trainId',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
);

router.put(
    '/admin/schedules/schedule/:scheduleId',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

router.get(
    '/admin/schedules/schedule',
    requireAuth,
    combinedRateLimit(),
    adminServiceProxy
)

const searchServiceProxy = createProxy('searchService', config.SERVICES.SEARCH_SERVICE_URL);

router.get(
    '/search/trains',
    endpointRateLimit(60, 60000, 'GET:/search/trains'),
    searchServiceProxy
);

router.get(
    '/search/autocomplete',
    endpointRateLimit(120, 60000, 'GET:/search/autocomplete'), 
    searchServiceProxy
);

router.get('/gateway/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: "API Gateway is healthy",
        timestamp: new Date().toISOString()
    });
});

module.exports = router;

