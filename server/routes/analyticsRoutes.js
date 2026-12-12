import { Router } from 'express';
import {
  getDashboard,
  getMttr,
  getServiceMetrics,
  getSeverityMetrics,
  getStatusMetrics,
  getTrends,
} from '../controllers/analyticsController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import { analyticsFilterQuerySchema } from '../validators/analyticsValidators.js';

const router = Router();

router.use(
  authenticate,
  authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER),
  validateRequest({ query: analyticsFilterQuerySchema })
);

router.get('/dashboard', getDashboard);
router.get('/mttr', getMttr);
router.get('/severity', getSeverityMetrics);
router.get('/status', getStatusMetrics);
router.get('/services', getServiceMetrics);
router.get('/trends', getTrends);

export default router;
