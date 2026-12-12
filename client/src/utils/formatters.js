/**
 * Format an ISO timestamp into a readable UTC string (`YYYY-MM-DD HH:mm:ss UTC`).
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export const formatUtcDateTime = (value) => {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
};

/**
 * Format an ISO timestamp into `YYYY-MM-DD`.
 * @param {string|Date|null|undefined} value
 * @returns {string}
 */
export const formatUtcDateOnly = (value) => {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toISOString().slice(0, 10);
};

/**
 * Format MTTR minutes cleanly, returning N/A when no resolved samples exist.
 * @param {number|null|undefined} minutes
 * @returns {string}
 */
export const formatMttrMinutes = (minutes) => {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) {
    return 'N/A';
  }
  return `${minutes} min`;
};

/**
 * Extract a clear, user-facing error message from an Axios error response.
 * @param {any} err
 * @param {string} [fallback='An unexpected error occurred.']
 * @returns {string}
 */
export const extractApiErrorMessage = (err, fallback = 'An unexpected error occurred.') => {
  const data = err?.response?.data;
  if (Array.isArray(data?.details) && data.details.length > 0) {
    const formatted = data.details
      .map((item) => (item?.field && item.field !== 'request' ? `${item.field}: ${item.message}` : item?.message))
      .filter(Boolean);
    if (formatted.length > 0) {
      return formatted.join(' • ');
    }
  }
  if (data?.message) {
    return data.message;
  }
  if (err?.message) {
    return err.message;
  }
  return fallback;
};

/**
 * Strip empty/undefined filter keys before sending Axios query params.
 * @param {Record<string, any>} params
 * @returns {Record<string, any>}
 */
export const cleanQueryParams = (params = {}) => {
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleaned[key] = value;
    }
  }
  return cleaned;
};
