import { Router } from 'express';
import * as payCtrl from '../controllers/payments.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createPaymentOrderSchema, verifyPaymentSchema } from '../validators/schemas';

const router = Router();

router.post(
  '/create-order',
  authenticate,
  validate({ body: createPaymentOrderSchema }),
  payCtrl.createOrder
);
router.post(
  '/verify',
  authenticate,
  validate({ body: verifyPaymentSchema }),
  payCtrl.verifyPayment
);
router.post('/wallet/create-order', authenticate, payCtrl.createWalletOrder);
router.post('/wallet/verify', authenticate, payCtrl.verifyWalletOrder);
router.post('/webhook', payCtrl.webhook);
router.get('/history', authenticate, payCtrl.history);

export default router;
