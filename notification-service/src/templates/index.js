function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function getOtpTemplate(otp, ttlMinutes = 5) {
    const safeOtp = escapeHtml(otp);
    const safeTtl = escapeHtml(ttlMinutes);

    return `
        <div style="font-family: Arial, sans-serif;">
            <h2>IRCTC email verification</h2>
            <p>Use this OTP to verify your email:</p>
            <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${safeOtp}</p>
            <p>This OTP expires in ${safeTtl} minutes.</p>
        </div>
    `;
}

function getWelcomeTemplate(firstName) {
    const safeFirstName = escapeHtml(firstName);

    return `
        <div style="font-family: Arial, sans-serif;">
            <h2>Welcome, ${safeFirstName}!</h2>
            <p>Your email has been verified successfully.</p>
        </div>
    `;
}

module.exports = { getOtpTemplate, getWelcomeTemplate };