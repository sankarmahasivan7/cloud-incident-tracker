const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isPlainObject = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Recursively remove MongoDB operator keys (`$*`, keys containing `.`) and prototype pollution keys.
 * Preserves primitive string values such as regex search input or complex passwords.
 */
export const sanitizeInputObject = (input) => {
  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i += 1) {
      input[i] = sanitizeInputObject(input[i]);
    }
    return input;
  }

  if (!isPlainObject(input)) {
    return input;
  }

  for (const key of Object.keys(input)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      delete input[key];
    } else {
      input[key] = sanitizeInputObject(input[key]);
    }
  }

  return input;
};

/**
 * Express middleware that strips NoSQL injection operator keys from body, query, and params.
 */
export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeInputObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    sanitizeInputObject(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    sanitizeInputObject(req.params);
  }
  return next();
};
