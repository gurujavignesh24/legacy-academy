import { Router } from 'express';
import {
  createBeltExam,
  gradeExamRegistration,
  listBeltExams,
  registerStudentForExam,
  removeExamRegistration,
  updateBeltExamStatus,
} from '../controllers/beltExam.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listBeltExams);
router.post('/', createBeltExam);
router.patch('/:id/status', updateBeltExamStatus);
router.post('/:id/registrations', registerStudentForExam);
router.patch('/registrations/:regId/grade', gradeExamRegistration);
router.delete('/registrations/:regId', removeExamRegistration);

export default router;