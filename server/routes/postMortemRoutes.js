import { Router } from 'express';
import {
  getPostMortem,
  getPostMortems,
  patchPostMortem,
} from '../controllers/postMortemController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { USER_ROLES } from '../models/User.js';
import {
  listPostMortemsQuerySchema,
  postMortemIdParamSchema,
  updatePostMortemSchema,
} from '../validators/postMortemValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.ENGINEER));

router.get('/', validateRequest({ query: listPostMortemsQuerySchema }), getPostMortems);
router.get('/:id', validateRequest({ params: postMortemIdParamSchema }), getPostMortem);
router.patch(
  '/:id',
  validateRequest({
    params: postMortemIdParamSchema,
    body: updatePostMortemSchema,
  }),
  patchPostMortem
);

export default router;
