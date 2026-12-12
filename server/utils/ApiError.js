/**
 * Operational application error with an associated HTTP status code.
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code for the error response.
   * @param {string} message - Human-readable error message.
   * @param {unknown} [details=null] - Optional structured validation or diagnostic details.
   */
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
