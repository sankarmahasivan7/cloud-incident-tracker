import dotenv from 'dotenv';

dotenv.config();

const PLACEHOLDER_JWT_SECRETS = new Set([
  'replace-with-a-strong-random-secret-minimum-32-chars',
]);

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }
  return parsed;
};

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

const parseOriginList = (rawOrigin) => {
  if (!rawOrigin || !rawOrigin.trim()) {
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  const origins = rawOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return origins.length ? origins : ['http://localhost:5173', 'http://127.0.0.1:5173'];
};

/**
 * Validated runtime configuration sourced dynamically from environment variables.
 */
export const env = Object.freeze({
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get port() {
    return parsePort(process.env.PORT, 5000);
  },
  get clientOrigins() {
    return parseOriginList(process.env.CLIENT_ORIGIN);
  },
  get clientOrigin() {
    return parseOriginList(process.env.CLIENT_ORIGIN)[0] || 'http://localhost:5173';
  },
  get mongodbUri() {
    return process.env.MONGODB_URI || '';
  },
  get jwtSecret() {
    return process.env.JWT_SECRET || '';
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '1d';
  },
  get trustProxy() {
    if (process.env.TRUST_PROXY !== undefined) {
      return process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1';
    }
    return this.nodeEnv === 'production';
  },
  get rateLimit() {
    return Object.freeze({
      apiWindowMs: parsePositiveInt(process.env.RATE_LIMIT_API_WINDOW_MS, 60 * 1000),
      apiMax: parsePositiveInt(process.env.RATE_LIMIT_API_MAX, 300),
      authWindowMs: parsePositiveInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS, 15 * 60 * 1000),
      authMax: parsePositiveInt(process.env.RATE_LIMIT_AUTH_MAX, 20),
    });
  },
  get adminBootstrap() {
    return Object.freeze({
      name: process.env.ADMIN_NAME || '',
      email: process.env.ADMIN_EMAIL || '',
      password: process.env.ADMIN_PASSWORD || '',
    });
  },
});

/**
 * Fail fast during server boot if mandatory runtime or production security env vars are missing/weak.
 */
export const validateServerConfig = () => {
  const errors = [];

  if (!env.mongodbUri.trim()) {
    errors.push('MONGODB_URI is required.');
  }

  const secret = env.jwtSecret.trim();
  if (!secret || PLACEHOLDER_JWT_SECRETS.has(secret)) {
    errors.push('JWT_SECRET must be set to a non-placeholder secret.');
  } else if (env.nodeEnv === 'production' && secret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters in production.');
  }

  if (env.nodeEnv === 'production') {
    if (!process.env.CLIENT_ORIGIN || !process.env.CLIENT_ORIGIN.trim()) {
      errors.push('CLIENT_ORIGIN must be explicitly set in production (e.g., https://your-app.vercel.app).');
    } else if (env.clientOrigins.includes('*')) {
      errors.push('CLIENT_ORIGIN cannot use wildcard "*" when credentials are enabled.');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration: ${errors.join(' ')}`);
  }
};
