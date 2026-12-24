import { ENV } from '../config/env.js';

export class AppError extends Error {
    statusCode;
    isOperational;
    requiresDriveReconnect;
    code;
    constructor(message, statusCode = 500, options = {}) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        if (options.requiresDriveReconnect) {
            this.requiresDriveReconnect = true;
        }
        if (options.code) {
            this.code = options.code;
        }
        Error.captureStackTrace(this, this.constructor);
    }
}
export const errorHandler = (err, _req, res, _next) => {
    const statusCode = err.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);
    const message = err.message || 'Internal Server Error';
    // Do not log sensitive credentials or tokens
    if (ENV.NODE_ENV !== 'production' && statusCode === 500) {
        console.error('Unhandled Application Error:', err);
    }
    res.status(statusCode).json({
        success: false,
        message,
        ...(err.code && { code: err.code }),
        ...(err.requiresDriveReconnect && { requiresDriveReconnect: true }),
        ...(ENV.NODE_ENV === 'development' && { stack: err.stack }),
    });
};
