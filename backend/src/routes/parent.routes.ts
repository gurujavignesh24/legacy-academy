import { Router } from 'express';
import {
  listParentAccounts,
  resetParentPassword,
  toggleParentActive,
} from '../controllers/parent.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listParentAccounts);
router.patch('/:id/status', toggleParentActive);
router.patch('/:id/reset-password', resetParentPassword);

export default router;