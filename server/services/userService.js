import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { formatUser } from '../utils/userFormatter.js';

/**
 * Return all registered users ordered by newest first, without password hashes.
 */
export const listUsers = async () => {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map(formatUser);
};

/**
 * Return minimal assignable user options (no email or sensitive fields) for incident assignment.
 */
export const listAssignableUsers = async () => {
  const users = await User.find().select('name role').sort({ name: 1 }).lean();
  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    role: u.role,
  }));
};

/**
 * Update a target user's role while preventing self-role modification.
 * @param {{ targetUserId: string, newRole: string, actingUserId: string }} input
 */
export const updateUserRole = async ({ targetUserId, newRole, actingUserId }) => {
  if (targetUserId === actingUserId) {
    throw new ApiError(403, 'Users are not permitted to change their own role');
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.role = newRole;
  await user.save();

  return formatUser(user);
};
