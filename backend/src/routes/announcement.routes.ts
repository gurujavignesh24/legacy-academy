import { Router } from 'express';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  listParentAnnouncements,
  togglePinAnnouncement,
} from '../controllers/announcement.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Parent read-only route
router.get(
  '/parent',
  authenticate,
  requireRole('PARENT'),
  listParentAnnouncements
);

// Admin management routes
router.use(authenticate, requireRole('ADMIN'));

router.get('/', listAnnouncements);
router.post('/', createAnnouncement);
router.patch('/:id/pin', togglePinAnnouncement);
router.delete('/:id', deleteAnnouncement);

export default router;