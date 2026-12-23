import { Router } from 'express';
import * as providersCtrl from '../controllers/providers.controller';

const router = Router();

router.get('/', providersCtrl.listProviders);
router.get('/health', providersCtrl.providerHealth);
router.get('/coupons', providersCtrl.listCoupons);
router.post('/coupons/validate', providersCtrl.validateCoupon);

export default router;
