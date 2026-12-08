const { config } = require('../config');

const sgMail = require("@sendgrid/mail");
require("dotenv").config();
sgMail.setApiKey(process.env.SENDGRID_API_KEY);
const minutes = (config.OTP_TTL || 300) / 60;

async function sendOtpEmail(email, otp) {
    const msg = {
        to: email,
        from: `${config.MAIL_SEND}`,
        subject: 'Your DesignKarle verification code',
        html: `
<div style="
    font-family: Arial, sans-serif;
    max-width: 420px;
    margin: auto;
    padding: 20px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background-color: #ffffff;
">
    <h2 style="color: #111827; margin-bottom: 12px;">Verification Code</h2>
    <p style="color: #374151; font-size: 14px;">
        Use the following OTP to verify your email address:
    </p>
    <div style="
        font-size: 28px;
        font-weight: bold;
        letter-spacing: 6px;
        color: #1d4ed8;
        margin: 20px 0;
        text-align: center;
    ">
        ${otp}
    </div>
    <p style="color: #6b7280; font-size: 12px;">
        This code will expire in ${minutes} minutes. If you did not request this, please ignore this email.
    </p>
</div>`
    };

    await sgMail.send(msg);
}

async function verifyOtpEmail(meta) {
    const msg = {
        to: meta.email,
        from: `${config.MAIL_SEND}`,
        subject: 'Welcome to DesignKarle - Email Verified',
        html: `
<div style="
    font-family: Arial, sans-serif;
    max-width: 420px;
    margin: auto;
    padding: 20px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background-color: #ffffff;
">
    <h2 style="color: #111827; margin-bottom: 12px;">Email Verified!</h2>
    <p style="color: #374151; font-size: 14px;">
        Hi ${meta.name || 'User'}, your email has been successfully verified. Welcome to DesignKarle!
    </p>
</div>`
    };

    await sgMail.send(msg);
}

module.exports = {
    sendOtpEmail,
    verifyOtpEmail
};
