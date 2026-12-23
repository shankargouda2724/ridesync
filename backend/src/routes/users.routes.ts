import { Router } from 'express';
import * as usersCtrl from '../controllers/users.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  emergencyContactSchema,
  favouriteRouteSchema,
  reportSafetySchema,
  savedAddressSchema,
  updateProfileSchema,
  walletTopupSchema,
} from '../validators/schemas';

const router = Router();
router.use(authenticate);

router.get('/profile', usersCtrl.getProfile);
router.put('/profile', validate({ body: updateProfileSchema }), usersCtrl.updateProfile);
router.delete('/account', usersCtrl.deleteAccount);

router.get('/saved-addresses', usersCtrl.getSavedAddresses);
router.post('/saved-addresses', validate({ body: savedAddressSchema }), usersCtrl.addSavedAddress);
router.delete('/saved-addresses/:id', usersCtrl.deleteSavedAddress);

router.get('/emergency-contacts', usersCtrl.getEmergencyContacts);
router.post(
  '/emergency-contacts',
  validate({ body: emergencyContactSchema }),
  usersCtrl.addEmergencyContact
);
router.delete('/emergency-contacts/:id', usersCtrl.deleteEmergencyContact);
router.post('/safety/sos', usersCtrl.triggerDemoSos);
router.post('/safety/report', validate({ body: reportSafetySchema }), usersCtrl.reportSafetyIssue);
router.post('/wallet/topup', validate({ body: walletTopupSchema }), usersCtrl.topupDemoWallet);

router.get('/favourite-routes', usersCtrl.getFavouriteRoutes);
router.post(
  '/favourite-routes',
  validate({ body: favouriteRouteSchema }),
  usersCtrl.addFavouriteRoute
);
router.delete('/favourite-routes/:id', usersCtrl.deleteFavouriteRoute);

router.get('/price-alerts', usersCtrl.getPriceAlerts);
router.delete('/price-alerts/:id', usersCtrl.deletePriceAlert);

router.get('/notifications', usersCtrl.getNotifications);
router.patch('/notifications/read-all', usersCtrl.markAllNotificationsRead);
router.patch('/notifications/:id/read', usersCtrl.markNotificationRead);

router.get('/stats', usersCtrl.getPassengerStats);

export default router;
