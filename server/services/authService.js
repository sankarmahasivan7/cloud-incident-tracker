import bcrypt from 'bcryptjs';
import User, { USER_ROLES } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { signAuthToken } from '../utils/jwt.js';
import { formatUser } from '../utils/userFormatter.js';

let dummyHashPromise;

// Lazily compute a valid bcrypt hash to normalize timing when an email is unknown
const getDummyPasswordHash = () => {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash('timing-normalization-dummy-secret', 12);
  }
  return dummyHashPromise;
};

/**
 * Register a new public user with the default ENGINEER role.
 * @param {{ name: string, email: string, password: string, role?: string }} payload
 */
export const registerUser = async ({ name, email, password, role }) => {
  if (role !== undefined) {
    const requestedRole = String(role).trim().toUpperCase();
    if (requestedRole !== USER_ROLES.ENGINEER) {
      throw new ApiError(
        403,
        'Privilege escalation denied: public registration cannot assign ADMIN privileges'
      );
    }
  }

  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    password,
    role: USER_ROLES.ENGINEER,
  });

  const token = signAuthToken(user);

  return {
    user: formatUser(user),
    token,
  };
};

/**
 * Authenticate an existing user by email and password and issue a signed JWT.
 * @param {{ email: string, password: string }} credentials
 */
export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    const dummyHash = await getDummyPasswordHash();
    await bcrypt.compare(password, dummyHash);
    throw new ApiError(401, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const token = signAuthToken(user);

  return {
    user: formatUser(user),
    token,
  };
};

/**
 * Retrieve a user profile by ID without sensitive fields.
 * @param {string} userId
 */
export const getCurrentUserProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return formatUser(user);
};
