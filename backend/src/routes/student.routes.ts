import { Router } from 'express';
import {
  addStudentAchievement,
  addStudentBeltHistory,
  createStudentAdmission,
  deleteStudent,
  deleteStudentAchievement,
  deleteStudentBeltHistory,
  getAdmissionFormOptions,
  getStudentAchievements,
  getStudentBeltHistory,
  getStudentTournaments,
  listStudents,
  registerStudentTournament,
  updateStudent,
  updateStudentFee,
  updateStudentStatus,
  updateStudentTournamentRegistration,
  upsertStudentTournamentResult,
} from '../controllers/student.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// All student management endpoints require an authenticated Admin
router.use(authenticate, requireRole('ADMIN'));

router.get('/', listStudents);
router.get('/form-options', getAdmissionFormOptions);
router.post('/', createStudentAdmission);
router.patch('/:id', updateStudent);
router.patch('/:id/status', updateStudentStatus);
router.patch('/:id/monthly-fee', updateStudentFee);
router.delete('/:id', deleteStudent);

// Belt History & Certificates
router.get('/:id/belt-history', getStudentBeltHistory);
router.post('/:id/belt-history', addStudentBeltHistory);
router.delete('/:id/belt-history/:historyId', deleteStudentBeltHistory);

// Per-Tournament Participation, Fee Status & Merit/Participation Certificates
router.get('/:id/tournaments', getStudentTournaments);
router.post('/:id/tournaments', registerStudentTournament);
router.patch('/:id/tournaments/:registrationId', updateStudentTournamentRegistration);
router.put('/:id/tournaments/:registrationId/result', upsertStudentTournamentResult);

// Extra Achievements & Certificates
router.get('/:id/achievements', getStudentAchievements);
router.post('/:id/achievements', addStudentAchievement);
router.delete('/:id/achievements/:achievementId', deleteStudentAchievement);

export default router;