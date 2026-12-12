import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Lightweight zero-dependency sliding-window memory rate limiter.
 * Automatically disables global throttling during automated `NODE_ENV=test` unless forced.
 */
export const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 100,
  keyPrefix = 'global',
  message = 'Too many requests from this IP, please try again later.',
  skip,
} = {}) => {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 30 * 1000));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const shouldSkip =
      typeof skip === 'function'
        ? skip(req)
        : env.nodeEnv === 'test' && process.env.FORCE_RATE_LIMIT !== 'true';

    if (shouldSkip) {
      return next();
    }

    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const bucketKey = `${keyPrefix}:${clientIp}`;
    const now = Date.now();

    let entry = hits.get(bucketKey);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
    }

    entry.count += 1;
    hits.set(bucketKey, entry);

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      return next(new ApiError(429, message));
    }

    return next();
  };
};

export const apiRateLimiter = createRateLimiter({
  windowMs: env.rateLimit.apiWindowMs,
  max: env.rateLimit.apiMax,
  keyPrefix: 'api',
  message: 'API rate limit exceeded. Please slow down and try again shortly.',
});

export const authRateLimiter = createRateLimiter({
  windowMs: env.rateLimit.authWindowMs,
  max: env.rateLimit.authMax,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait before trying again.',
});
