const logger = require("../config/logger");
const { config } = require("dotenv");
const prisma = require('../config/prisma');
const {redis} = require('../config/redis');


const getProfile = async(userId) => {
    logger.info("First check user in Redis");

    const storedUser = await Redis.get(`user:${userId}`);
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

    logger.info("EXclude password feild from the user");
    const {password:_password, ...safeUser} = userProfile;

    await Redis.set(`user:${userId}`, JSON.stringify(safeUser), 'EX', config.REDIS_USER_TTL);
    return safeUser;
}