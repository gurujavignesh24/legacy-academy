import { Router } from 'express';
import {
  approveTournamentPermission,
  getAdminDashboard,
  getParentDashboard,
} from '../controllers/dashboard.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/admin', authenticate, requireRole('ADMIN'), getAdminDashboard);
router.get('/parent', authenticate, requireRole('PARENT'), getParentDashboard);
router.patch(
  '/parent/tournaments/:registrationId/permission',
  authenticate,
  requireRole('PARENT'),
  approveTournamentPermission
);

export default router;