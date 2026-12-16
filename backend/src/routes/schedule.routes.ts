import { Router } from 'express';
import {
  createBatch,
  createSpecialEvent,
  deleteSpecialEvent,
  getScheduleOverview,
  updateTimetable,
} from '../controllers/schedule.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', getScheduleOverview);
router.put('/timetable', updateTimetable);
router.post('/batches', createBatch);
router.post('/events', createSpecialEvent);
router.delete('/events/:id', deleteSpecialEvent);

export default router;