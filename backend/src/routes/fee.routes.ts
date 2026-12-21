import { Router } from 'express';
import {
  approvePaymentProof,
  confirmFeePayment,
  createFeeRecord,
  deleteFeeRecord,
  getPaymentSettings,
  listFees,
  listParentFees,
  rejectPaymentProof,
  submitPaymentProof,
  updatePaymentSettings,
} from '../controllers/fee.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Shared authenticated route (parents need active UPI QR / settings; admins can edit)
router.get('/payment-settings', authenticate, getPaymentSettings);

// Parent routes
router.get('/parent', authenticate, requireRole('PARENT'), listParentFees);
router.post(
  '/:id/submit-proof',
  authenticate,
  requireRole('PARENT'),
  submitPaymentProof
);

// Admin management routes
router.use(authenticate, requireRole('ADMIN'));

router.put('/payment-settings', updatePaymentSettings);
router.get('/', listFees);
router.post('/', createFeeRecord);
router.post('/:id/confirm-payment', confirmFeePayment);
router.post('/proofs/:proofId/approve', approvePaymentProof);
router.post('/proofs/:proofId/reject', rejectPaymentProof);
router.delete('/:id', deleteFeeRecord);

export default router;