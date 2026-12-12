import {
  listAssignableUsers,
  listUsers,
  updateUserRole,
} from '../services/userService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAssignableUsers = asyncHandler(async (_req, res) => {
  const users = await listAssignableUsers();
  res.status(200).json({
    success: true,
    count: users.length,
    data: { users },
  });
});

export const getUsers = asyncHandler(async (_req, res) => {
  const users = await listUsers();
  res.status(200).json({
    success: true,
    count: users.length,
    data: { users },
  });
});

export const patchUserRole = asyncHandler(async (req, res) => {
  const user = await updateUserRole({
    targetUserId: req.params.id,
    newRole: req.body.role,
    actingUserId: req.user.id,
  });

  res.status(200).json({
    success: true,
    message: 'User role updated successfully',
    data: { user },
  });
});
