import { Router } from 'express';
import {
  getService,
  getServiceIncidents,
  getServices,
  patchService,
  postService,
  removeService,
} from '../controllers/serviceController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import {
  createServiceSchema,
  listServicesQuerySchema,
  serviceIdParamSchema,
  serviceIncidentsQuerySchema,
  updateServiceSchema,
} from '../validators/serviceValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ body: createServiceSchema }),
  postService
);

router.get(
  '/',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ query: listServicesQuerySchema }),
  getServices
);

router.get(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ params: serviceIdParamSchema }),
  getService
);

router.get(
  '/:id/incidents',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({
    params: serviceIdParamSchema,
    query: serviceIncidentsQuerySchema,
  }),
  getServiceIncidents
);

router.patch(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ params: serviceIdParamSchema, body: updateServiceSchema }),
  patchService
);

router.delete(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ params: serviceIdParamSchema }),
  removeService
);

export default router;
