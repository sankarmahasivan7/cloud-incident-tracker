/**
 * Strip sensitive and internal Mongoose fields from a User document.
 * @param {import('mongoose').Document|object} user
 * @returns {object}
 */
export const formatUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
