import { Router } from 'express';
import {
  confirmFeePayment,
  createFeeRecord,
  listFees,
} from '../controllers/fee.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listFees);
router.post('/', createFeeRecord);
router.post('/:id/confirm-payment', confirmFeePayment);

export default router;