import { Router } from 'express';
import {
  getAssignableUsers,
  getUsers,
  patchUserRole,
} from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import {
  updateUserRoleSchema,
  userIdParamSchema,
} from '../validators/userValidators.js';

const router = Router();

router.use(authenticate);

router.get(
  '/assignable',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  getAssignableUsers
);

router.use(authorizeRoles(USER_ROLES.ADMIN));

router.get('/', getUsers);
router.patch(
  '/:id/role',
  validateRequest({ params: userIdParamSchema, body: updateUserRoleSchema }),
  patchUserRole
);

export default router;
