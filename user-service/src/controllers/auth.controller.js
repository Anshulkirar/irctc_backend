const { BadRequestError } = require("../utils/error");
const asyncHandler = require("../utils/asyncHandler");
const authService = require("../services/auth.service");
const { config } = require("../config");

exports.sendOTP = asyncHandler(async (req, res) => {
    const { firstName, lastName, email, password, confirmPassword } = req.body;
    if(!firstName || !lastName || !email || !password || !confirmPassword) {
        throw new BadRequestError("All fields are required")
    }

    if(password != confirmPassword) {
        throw new BadRequestError("Password and Confirm Password do not match");
    }

    const {otpSessionId} = await authService.sendOTP(firstName, lastName, email, password);
    res.cookie("otp_session_id", otpSessionId, { 
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        maxAge: config.OTP_TTL * 1000 
    }).status(200).json({
        success: true,
        message: "OTP sent successfully" 
    });
});