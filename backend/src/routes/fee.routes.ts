import { Router } from 'express';
import {
  confirmFeePayment,
  createFeeRecord,
  deleteFeeRecord,
  listFees,
  listParentFees,
} from '../controllers/fee.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Parent read-only route
router.get('/parent', authenticate, requireRole('PARENT'), listParentFees);

// Admin management routes
router.use(authenticate, requireRole('ADMIN'));

router.get('/', listFees);
router.post('/', createFeeRecord);
router.post('/:id/confirm-payment', confirmFeePayment);
router.delete('/:id', deleteFeeRecord);

export default router;