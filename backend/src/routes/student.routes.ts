import { Router } from 'express';
import {
  createStudentAdmission,
  deleteStudent,
  getAdmissionFormOptions,
  listStudents,
  updateStudent,
  updateStudentFee,
  updateStudentStatus,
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

export default router;