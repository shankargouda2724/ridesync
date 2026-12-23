import { Router } from 'express';
import * as driverCtrl from '../controllers/driver.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { driverRegisterSchema, driverUpdateStatusSchema } from '../validators/schemas';

const router = Router();
router.use(authenticate);

router.post('/register', validate({ body: driverRegisterSchema }), driverCtrl.registerDriver);
router.get('/profile', requireRole('DRIVER', 'ADMIN'), driverCtrl.getDriverProfile);
router.patch('/availability', requireRole('DRIVER', 'ADMIN'), driverCtrl.updateAvailability);
router.get('/requests', requireRole('DRIVER', 'ADMIN'), driverCtrl.getIncomingRequests);
router.post('/accept-ride', requireRole('DRIVER', 'ADMIN'), driverCtrl.acceptRide);
router.post('/reject-ride', requireRole('DRIVER', 'ADMIN'), driverCtrl.rejectRide);
router.post(
  '/update-status',
  requireRole('DRIVER', 'ADMIN'),
  validate({ body: driverUpdateStatusSchema }),
  driverCtrl.updateRideStatus
);
router.get('/earnings', requireRole('DRIVER', 'ADMIN'), driverCtrl.getEarningsAndHistory);

export default router;
