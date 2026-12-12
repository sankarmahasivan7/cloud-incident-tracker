import mongoose from 'mongoose';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken } from '../utils/jwt.js';
import { formatUser } from '../utils/userFormatter.js';

const extractBearerToken = (authHeader) => {
  if (typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1] || parts[1].length > 4096) {
    return null;
  }

  return parts[1];
};

/**
 * Verify JWT Bearer authentication and attach live user identity to `req.user`.
 */
export const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return next(new ApiError(401, 'Authentication token is missing or malformed'));
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        return next(new ApiError(401, 'Authentication token has expired'));
      }
      if (err instanceof ApiError) {
        return next(err);
      }
      return next(new ApiError(401, 'Invalid authentication token'));
    }

    if (!decoded?.userId || !mongoose.isValidObjectId(decoded.userId)) {
      return next(new ApiError(401, 'Invalid authentication token payload'));
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return next(new ApiError(401, 'Authenticated user account no longer exists'));
    }

    req.user = formatUser(user);
    res.setHeader('Cache-Control', 'no-store');
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Enforce role-based authorization against the verified `req.user.role`.
 * @param {...string} allowedRoles
 */
export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'Forbidden: insufficient permissions'));
  }

  return next();
};
