const logger = require("../config/logger");
const { config } = require("../config");
const prisma = require('../config/prisma');
const RedisClient = require('../config/redis');
const redis = RedisClient.getInstance();
const { NotFoundError } = require('../utils/error');


const getProfile = async(userId) => {
    logger.info("First check user in Redis");

    const storedUser = await redis.get(`user:${userId}`);
    if(storedUser) {
        logger.info("Fetched user profile from redis");
        return JSON.parse(storedUser);
    }

    logger.info("if user is not in redis, fetch from DB");
    const userProfile = await prisma.user.findUnique({
        where: {
            id: userId
        }
    })
    if (!userProfile) {
        throw new NotFoundError('User not found');
    }

    logger.info("EXclude password feild from the user");
    const {password:_password, ...safeUser} = userProfile;

    await redis.set(`user:${userId}`, JSON.stringify(safeUser), 'EX', config.REDIS_USER_TTL);
    return safeUser;
}

module.exports = { getProfile };