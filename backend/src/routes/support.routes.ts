import { Router } from 'express';
import * as supportCtrl from '../controllers/support.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { supportTicketSchema } from '../validators/schemas';

const router = Router();

router.get('/faqs', supportCtrl.getFaqs);
router.post('/chatbot', supportCtrl.chatbotReply);

router.get('/tickets', authenticate, supportCtrl.listUserTickets);
router.post(
  '/tickets',
  authenticate,
  validate({ body: supportTicketSchema }),
  supportCtrl.createTicket
);

export default router;
