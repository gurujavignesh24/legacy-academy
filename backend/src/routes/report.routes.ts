import { Router } from 'express';
import { getReportsSummary } from '../controllers/report.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/summary', getReportsSummary);

export default router;