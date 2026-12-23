import { Router } from 'express';
import * as locCtrl from '../controllers/locations.controller';
import { validate } from '../middleware/validate.middleware';
import { routeCalcSchema } from '../validators/schemas';

const router = Router();

router.get('/search', locCtrl.search);
router.get('/reverse', locCtrl.reverse);
router.get('/popular', locCtrl.popular);
router.post('/route', validate({ body: routeCalcSchema }), locCtrl.route);

export default router;
