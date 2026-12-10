class AppError extends Error {
  constructor(
    statusCode = 500,
    message = "Something went wrong",
    code = "INTERNAL_SERVER_ERROR",
    errors = [],
    stack = ""
  ) {
    super(message);

    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.data = null;
    this.success = false;
    this.errors = Array.isArray(errors) ? errors : [];
    this.isOperational = true;

    if (typeof stack === "string" && stack) {
      this.stack = stack;
    } else if (typeof Error.captureStackTrace === "function") {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

class BadRequestError extends AppError {
  constructor(statusCodeOrMessage, messageOrCode, errors, stack) {
    if (typeof statusCodeOrMessage === "number") {
      const message =
        typeof messageOrCode === "string"
          ? messageOrCode
          : "Bad Request";
      const code =
        typeof errors === "string" ? errors : "BAD_REQUEST";

      super(statusCodeOrMessage, message, code, Array.isArray(errors) ? errors : [], stack);
      return;
    }

    super(
      400,
      statusCodeOrMessage || "Bad Request",
      typeof messageOrCode === "string" ? messageOrCode : "BAD_REQUEST",
      Array.isArray(errors) ? errors : [],
      stack
    );
  }
}

class ConflictError extends AppError {
  constructor(message = "Conflict", code = "CONFLICT", errors = [], stack = "") {
    super(409, message, code, errors, stack);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized", code = "UNAUTHORIZED", errors = [], stack = "") {
    super(401, message, code, errors, stack);
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Forbidden", code = "FORBIDDEN", errors = [], stack = "") {
    super(403, message, code, errors, stack);
  }
}

class NotFoundError extends AppError {
  constructor(message = "Not Found", code = "NOT_FOUND", errors = [], stack = "") {
    super(404, message, code, errors, stack);
  }
}

class TooManyRequestsError extends AppError {
  constructor(
    message = "Too many requests",
    code = "TOO_MANY_REQUESTS",
    errors = [],
    stack = ""
  ) {
    super(429, message, code, errors, stack);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError
};
