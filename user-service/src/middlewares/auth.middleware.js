const { UnauthorizedError } = require("../utils/error"); 
const { verifyAccessToken } = require("../utils/auth"); 

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Authorization token missing"));
  }

  const accessToken = authHeader.split(" ")[1];

  if (!accessToken) {
    return next(new UnauthorizedError("Authorization token missing"));
  }

  try {
    const payload = verifyAccessToken(accessToken);

    req.user = {
      id: payload.sub || payload.id,
      email: payload.email,
      role: payload.role,
    };

    return next();
  } catch (error) {
    return next(new UnauthorizedError("Invalid or expired access token"));
  }
}

module.exports = {
  requireAuth,
};
