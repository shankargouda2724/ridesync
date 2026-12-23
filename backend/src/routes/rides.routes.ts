import { createAsyncRouter } from '../utils/asyncRouter';
import * as ridesCtrl from '../controllers/rides.controller';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { compareLimiter } from '../middleware/rateLimit.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  bookRideSchema,
  cancelBookingSchema,
  compareRidesSchema,
  guestBookRideSchema,
  reviewSchema,
} from '../validators/schemas';

const router = createAsyncRouter();

router.post(
  '/compare',
  compareLimiter,
  optionalAuthenticate,
  validate({ body: compareRidesSchema }),
  ridesCtrl.compareRides
);
router.get('/fare-trends', ridesCtrl.getFareTrends);
router.get('/shared/:shareToken', ridesCtrl.getSharedTrip);
router.post('/book-guest', validate({ body: guestBookRideSchema }), ridesCtrl.bookRideGuest);

router.post('/book', authenticate, validate({ body: bookRideSchema }), ridesCtrl.bookRide);
router.get('/history', authenticate, ridesCtrl.getRideHistory);
router.get('/:id', authenticate, ridesCtrl.getBookingById);
router.get('/:id/status', authenticate, ridesCtrl.getBookingStatus);
router.post('/:id/start-demo-now', authenticate, ridesCtrl.startScheduledDemoNow);
router.post('/:id/cancel', authenticate, validate({ body: cancelBookingSchema }), ridesCtrl.cancelBooking);
router.post('/:id/review', authenticate, validate({ body: reviewSchema }), ridesCtrl.reviewBooking);
router.get('/:id/invoice', authenticate, ridesCtrl.downloadInvoice);

export default router;
