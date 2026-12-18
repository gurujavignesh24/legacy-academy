import { Router } from 'express';
import {
  createTournament,
  listParentTournaments,
  listTournaments,
  recordTournamentResult,
  registerStudentForTournament,
  removeTournamentRegistration,
  respondTournamentPermission,
  toggleRegistrationFeePaid,
  updateTournamentStatus,
} from '../controllers/tournament.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Parent routes
router.get(
  '/parent',
  authenticate,
  requireRole('PARENT'),
  listParentTournaments
);
router.patch(
  '/parent/registrations/:regId/permission',
  authenticate,
  requireRole('PARENT'),
  respondTournamentPermission
);

// Admin routes
router.use(authenticate, requireRole('ADMIN'));

router.get('/', listTournaments);
router.post('/', createTournament);
router.patch('/:id/status', updateTournamentStatus);
router.post('/:id/registrations', registerStudentForTournament);
router.patch('/registrations/:regId/fee', toggleRegistrationFeePaid);
router.post('/registrations/:regId/result', recordTournamentResult);
router.delete('/registrations/:regId', removeTournamentRegistration);

export default router;