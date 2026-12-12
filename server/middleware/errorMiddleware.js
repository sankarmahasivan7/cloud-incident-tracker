import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Catch-all middleware for unmatched API routes.
 */
export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

const normalizeKnownError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  if (err?.type === 'entity.parse.failed') {
    return new ApiError(400, 'Malformed JSON request body');
  }

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return new ApiError(413, 'Request payload exceeds maximum allowed size');
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new ApiError(400, 'Validation failed', details);
  }

  if (err?.name === 'CastError') {
    return new ApiError(400, `Invalid identifier format for ${err.path || 'parameter'}`);
  }

  if (err?.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.length ? duplicateFields.join(', ') : 'resource';
    return new ApiError(409, `Duplicate value for ${fieldLabel}`);
  }

  if (err?.name === 'TokenExpiredError') {
    return new ApiError(401, 'Authentication token has expired');
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'NotBeforeError') {
    return new ApiError(401, 'Invalid authentication token');
  }

  return err;
};

/**
 * Centralized Express error-handling middleware.
 */
export const errorHandler = (err, _req, res, _next) => {
  const normalized = normalizeKnownError(err);

  const statusCode =
    Number.isInteger(normalized.statusCode) &&
    normalized.statusCode >= 400 &&
    normalized.statusCode < 600
      ? normalized.statusCode
      : 500;

  const message =
    statusCode === 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : normalized.message || 'Internal server error';

  const payload = {
    success: false,
    message,
  };

  if (normalized.details) {
    payload.details = normalized.details;
  }

  if (env.nodeEnv === 'development' && normalized.stack && statusCode === 500) {
    payload.stack = normalized.stack;
  }

  res.status(statusCode).json(payload);
};
