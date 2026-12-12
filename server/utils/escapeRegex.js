/**
 * Escape regular expression metacharacters so user search input is matched literally.
 * @param {string} value
 * @returns {string}
 */
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
