const { ConflictError, BadRequestError, UnauthorizedError, ForbiddenError } = require("../utils/error");
const bcrypt = require('bcrypt');
const { generateAndStoreOtp, verifyOtp } = require("../utils/otp");
const { sendOtpEmail, verifyOtpEmail } = require("../utils/email");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../utils/auth");
const RedisClient = require("../config/redis");
const { config } = require("../config");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { OAuth2Client } = require("google-auth-library");
const logger = require("../config/logger");
const notificationProducer = require("../kafka/producer/notification.producer");
const client = new OAuth2Client(config.GOOGLE_CLIENT_ID);
const redis = RedisClient.getInstance();

const sendOTP = async(firstName, lastName, email, password) => {
    const existingUser = await prisma.user.findUnique({
        where: {email}
    })

    if(existingUser) {
        throw new ConflictError("User with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const meta = { firstName, lastName, email, hashedPassword };
    const { otp, otpSessionId } = await generateAndStoreOtp(meta);
    await notificationProducer.sendOtpEmail(email, otp, (config.OTP_TTL) / 60);
    logger.info(`OTP email queued for : ${email}`);
    return { otpSessionId };
}   

const verifyOTP = async(otp, otpSessionId) => {
    const meta = await verifyOtp(otp, otpSessionId);
    if(meta === null) {
        throw new BadRequestError("Invalid or expired OTP", "OTP_INVALID");
    }
    const user = await prisma.user.create({
        data: {
            firstName: meta.firstName,
            lastName: meta.lastName,
            email: meta.email,
            password: meta.hashedPassword,
            emailVerified: true
        }
    })

    await notificationProducer.sendWelcomeEmail(meta.email, meta.firstName);
    return user;
}

const login = async(email, password, deviceId) => {
    const existingUser = await prisma.user.findUnique({
        where: {email}
    })
    if(!existingUser){
        throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
    }
     if(!existingUser.password){
        throw new BadRequestError(
            "This account was created with Google. Please sign in with Google.",
            "OAUTH_ONLY_ACCOUNT"
        );
    }

    const doesPasswordMatch = await bcrypt.compare(password, existingUser.password);
    if(!doesPasswordMatch){
        throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const accessToken = generateAccessToken(existingUser.id);
    const refreshToken = generateRefreshToken(existingUser.id);
    const decodedRefreshToken = jwt.decode(refreshToken);
    const jti = decodedRefreshToken && decodedRefreshToken.jti;
    if (!jti) {
        throw new Error("Generated refresh token is missing its token ID");
    }

    await redis.set(
        `refresh:${existingUser.id}:${deviceId}`,
        jti,
        "EX",
        config.REFRESH_TOKEN_EXP_SEC
    );

    const {password: _password, ...safeUser} = existingUser;

    await redis.set(`user:${existingUser.id}`,JSON.stringify(safeUser),"EX",config.REDIS_USER_TTL);

    return {accessToken, refreshToken, loggedInUser: safeUser};
}

const rotateRefreshToken = async(refreshToken, deviceId) => {
    const payload = verifyRefreshToken(refreshToken);
    const {id: userId, jti} = payload;
    const storedJti = await redis.get(`refresh:${userId}:${deviceId}`);
    if(!storedJti) {
        throw new ForbiddenError("Session Expired", "Login Again")
    }

    if(storedJti != jti) {
        await redis.del(`refresh:${userId}:${deviceId}`);
        throw new ForbiddenError("Refresh Token reused", "LOGIN AGAIN")
    }

    const newAccessToken = generateAccessToken(payload.id);
    const newRefreshToken = generateAccessToken(payload.id);
    const {jti: newJti} = jwt.decode(newRefreshToken);
    await redis.set(`refresh:${payload.id}:${deviceId}`, newJti, 'EX', config.REFRESH_TOKEN_EXP_SEC);
    return {newAccessToken, newRefreshToken};
}

const verifyGoogleIdToken = async(idToken, deviceId) => {
    let payload;
    try {
        const ticket = await client.verifyIdToken({
            idToken,
            audience: config.GOOGLE_CLIENT_ID
        });
        payload = ticket.getPayload();
    } catch {
        throw new UnauthorizedError("Invalid Google ID token", "INVALID_GOOGLE_TOKEN");
    }

    if (
        !payload ||
        !payload.sub ||
        !payload.email ||
        payload.email_verified !== true ||
        !["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)
    ) {
        throw new UnauthorizedError("Invalid Google token payload", "INVALID_GOOGLE_TOKEN");
    }

    const googleUser = {
        provider: "google",
        providerId: payload.sub,
        email: payload.email,
        firstName: payload.given_name || payload.email.split("@")[0],
        lastName: payload.family_name || "",
        emailVerified: true,
    };

    const user = await prisma.$transaction(async (tx) => {
        let googleAuth = await tx.authProvider.findUnique({
            where: {
                provider_providerId: {
                    provider: googleUser.provider,
                    providerId: googleUser.providerId
                }
            },
            include: {user: true}
        })

        if(googleAuth) {
            return await tx.user.update({
                where: {id: googleAuth.user.id},
                data: {emailVerified: true}
            });
        }

        let existingUser = await tx.user.findUnique({
            where: {email: googleUser.email}
        })

        if(existingUser) {
            await tx.authProvider.create({
                data: {
                    provider: googleUser.provider,
                    providerId: googleUser.providerId,
                    userId: existingUser.id
                }
            })
            return await tx.user.update({
                where: {id: existingUser.id},
                data: {emailVerified: true}
            });
        }

        return await tx.user.create({
            data: {
                email: googleUser.email,
                firstName: googleUser.firstName,
                lastName: googleUser.lastName,
                emailVerified: googleUser.emailVerified,
                AuthProviders: {
                    create: {
                        provider: googleUser.provider,
                        providerId: googleUser.providerId
                    }
                }
            }

        })
    })

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);
    const decodedRefreshToken = jwt.decode(refreshToken);
    const jti = decodedRefreshToken && decodedRefreshToken.jti;
    if (!jti) {
        throw new Error("Generated refresh token is missing its token ID");
    }
    await redis.set(`refresh:${user.id}:${deviceId}`,
        jti,
        "EX",
        config.REFRESH_TOKEN_EXP_SEC
    );
    const {password: _password, ...safeUser} = user;
    await redis.set(`user:${user.id}`,JSON.stringify(safeUser),"EX",config.REDIS_USER_TTL);
    return {accessToken, refreshToken, loggedInUser: safeUser};
}
module.exports = { sendOTP, verifyOTP, login, rotateRefreshToken, verifyGoogleIdToken};