import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-strong-random-secret-minimum-32-chars',
]);

const JWT_ALGORITHM = 'HS256';
const JWT_ISSUER = 'cloud-incident-tracker';

const getJwtSecret = () => {
  const secret = env.jwtSecret?.trim();
  if (!secret || PLACEHOLDER_SECRETS.has(secret)) {
    throw new ApiError(
      500,
      'Authentication service is misconfigured: JWT_SECRET must be set'
    );
  }
  if (env.nodeEnv === 'production' && secret.length < 32) {
    throw new ApiError(
      500,
      'Authentication service is misconfigured: JWT_SECRET must be at least 32 characters in production'
    );
  }
  return secret;
};

/**
 * Sign a JWT carrying the authenticated user's ID and role.
 * @param {{ _id: { toString: () => string }, role: string }} user
 * @param {{ expiresIn?: string|number }} [options]
 * @returns {string}
 */
export const signAuthToken = (user, options = {}) => {
  const secret = getJwtSecret();
  const userId = user._id.toString();

  return jwt.sign(
    {
      userId,
      role: user.role,
    },
    secret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: options.expiresIn ?? env.jwtExpiresIn,
      issuer: JWT_ISSUER,
      subject: userId,
    }
  );
};

/**
 * Verify a JWT signature, issuer, algorithm, and expiration.
 * @param {string} token
 * @returns {jwt.JwtPayload}
 */
export const verifyAuthToken = (token) => {
  const secret = getJwtSecret();
  return jwt.verify(token, secret, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
  });
};
