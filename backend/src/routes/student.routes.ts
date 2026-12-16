import { Router } from 'express';
import {
  createStudentAdmission,
  getAdmissionFormOptions,
  listStudents,
  updateStudentStatus,
} from '../controllers/student.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// All student management endpoints require an authenticated Admin
router.use(authenticate, requireRole('ADMIN'));

router.get('/', listStudents);
router.get('/form-options', getAdmissionFormOptions);
router.post('/', createStudentAdmission);
router.patch('/:id/status', updateStudentStatus);

export default router;