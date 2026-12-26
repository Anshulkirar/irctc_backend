const KAFKA_TOPICS = {
    OTP_EMAIL: 'notification.email.otp',
    WELCOME_EMAIL: 'notification.email.welcome',
    
    TRAIN_CREATED: 'admin.train-created',
    STATION_CREATED: 'admin.station-created',
    ROUTE_CREATED: 'admin.route-created',
    SCHEDULE_CREATED: 'admin.schedule-created',
    TRAIN_UPDATED: 'admin.train-updated',
    STATION_UPDATED: 'admin.station-updated',
    ROUTE_UPDATED: 'admin.route-updated',
    SCHEDULE_UPDATED: 'admin.schedule-updated',
    SCHEDULE_CANCELLED: 'admin.schedule-cancelled',

    SEAT_AVAILABILITY_UPDATED: 'inventory.seat-availability-updated',
};

module.exports = { KAFKA_TOPICS };