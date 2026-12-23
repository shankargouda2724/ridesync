import { Router } from 'express';
import * as adminCtrl from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  adminCouponSchema,
  adminSettingsSchema,
  adminTicketReplySchema,
  adminVerifyDriverSchema,
} from '../validators/schemas';

const router = Router();
router.use(authenticate, requireRole('ADMIN'));

router.get('/dashboard', adminCtrl.getDashboard);
router.get('/users', adminCtrl.listUsers);
router.patch('/users/:id/block', adminCtrl.toggleBlockUser);
router.get('/drivers', adminCtrl.listDrivers);
router.patch(
  '/drivers/:id/verify',
  validate({ body: adminVerifyDriverSchema }),
  adminCtrl.verifyDriver
);
router.get('/bookings', adminCtrl.listBookings);
router.get('/bookings/export', adminCtrl.exportBookingsCsv);
router.get('/providers', adminCtrl.listProvidersAdmin);
router.patch('/providers/:id', adminCtrl.updateProviderAdmin);
router.patch('/providers/capabilities/:capId', adminCtrl.updateCapabilityFare);
router.get('/coupons', adminCtrl.listCouponsAdmin);
router.post('/coupons', validate({ body: adminCouponSchema }), adminCtrl.createCouponAdmin);
router.patch('/coupons/:id', adminCtrl.toggleCouponAdmin);
router.get('/tickets', adminCtrl.listTicketsAdmin);
router.patch(
  '/tickets/:id',
  validate({ body: adminTicketReplySchema }),
  adminCtrl.replyTicketAdmin
);
router.get('/reviews', adminCtrl.listReviewsAdmin);
router.patch('/reviews/:id/flag', adminCtrl.toggleFlagReview);
router.get('/logs', adminCtrl.listAdminLogs);
router.get('/settings', adminCtrl.getSettings);
router.put('/settings', validate({ body: adminSettingsSchema }), adminCtrl.updateSettings);

export default router;
