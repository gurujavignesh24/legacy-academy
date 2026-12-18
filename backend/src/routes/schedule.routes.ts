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

// Parent read-only route
router.get('/parent', authenticate, requireRole('PARENT'), getScheduleOverview);

// Admin management routes
router.use(authenticate, requireRole('ADMIN'));

router.get('/', getScheduleOverview);
router.put('/timetable', updateTimetable);
router.post('/batches', createBatch);
router.post('/events', createSpecialEvent);
router.delete('/events/:id', deleteSpecialEvent);

export default router;