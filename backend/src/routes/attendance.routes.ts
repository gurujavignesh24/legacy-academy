import { Router } from 'express';
import {
  checkInByQr,
  getDailyAttendance,
  saveBulkAttendance,
} from '../controllers/attendance.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', getDailyAttendance);
router.post('/bulk', saveBulkAttendance);
router.post('/check-in', checkInByQr);

export default router;