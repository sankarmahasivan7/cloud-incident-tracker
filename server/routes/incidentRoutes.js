import { Router } from 'express';
import {
  getIncident,
  getIncidentHistoryHandler,
  getIncidents,
  patchIncident,
  patchIncidentStatus,
  postIncident,
  removeIncident,
} from '../controllers/incidentController.js';
import {
  getIncidentPostMortem,
  postIncidentPostMortem,
} from '../controllers/postMortemController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import {
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  transitionIncidentStatusSchema,
  updateIncidentSchema,
} from '../validators/incidentValidators.js';
import { createPostMortemSchema } from '../validators/postMortemValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ body: createIncidentSchema }),
  postIncident
);

router.get(
  '/',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ query: listIncidentsQuerySchema }),
  getIncidents
);

router.get(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ params: incidentIdParamSchema }),
  getIncident
);

router.patch(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ params: incidentIdParamSchema, body: updateIncidentSchema }),
  patchIncident
);

router.patch(
  '/:id/status',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({
    params: incidentIdParamSchema,
    body: transitionIncidentStatusSchema,
  }),
  patchIncidentStatus
);

router.get(
  '/:id/history',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ params: incidentIdParamSchema }),
  getIncidentHistoryHandler
);

router.post(
  '/:id/postmortem',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({
    params: incidentIdParamSchema,
    body: createPostMortemSchema,
  }),
  postIncidentPostMortem
);

router.get(
  '/:id/postmortem',
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ params: incidentIdParamSchema }),
  getIncidentPostMortem
);

router.delete(
  '/:id',
  authorizeRoles(USER_ROLES.ADMIN),
  validateRequest({ params: incidentIdParamSchema }),
  removeIncident
);

export default router;
