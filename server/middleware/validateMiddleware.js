import { ApiError } from '../utils/ApiError.js';

const formatZodIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.length ? issue.path.join('.') : 'request',
    message: issue.message,
  }));

/**
 * Validate request body, route params, and/or query against Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny }} schemas
 */
export const validateRequest = (schemas) => (req, _res, next) => {
  try {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        return next(new ApiError(400, 'Invalid route parameters', formatZodIssues(result.error.issues)));
      }
      Object.assign(req.params, result.data);
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        return next(new ApiError(400, 'Invalid query parameters', formatZodIssues(result.error.issues)));
      }
      req.validatedQuery = result.data;
      for (const existingKey of Object.keys(req.query)) {
        if (!Object.hasOwn(result.data, existingKey)) {
          delete req.query[existingKey];
        }
      }
      Object.assign(req.query, result.data);
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        return next(new ApiError(400, 'Validation failed', formatZodIssues(result.error.issues)));
      }
      req.body = result.data;
    }

    return next();
  } catch (err) {
    return next(err);
  }
};
