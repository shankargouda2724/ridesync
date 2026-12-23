import { createAsyncRouter } from '../utils/asyncRouter';
import * as authCtrl from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authLimiter } from '../middleware/rateLimit.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  phoneLoginSendSchema,
  phoneLoginVerifySchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/schemas';

const router = createAsyncRouter();

router.post('/register', authLimiter, validate({ body: registerSchema }), authCtrl.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), authCtrl.login);
router.post('/google', authLimiter, validate({ body: googleAuthSchema }), authCtrl.googleAuth);
router.post('/supabase-session', authLimiter, authCtrl.exchangeSupabaseSession);
router.post(
  '/phone-login/send',
  authLimiter,
  validate({ body: phoneLoginSendSchema }),
  authCtrl.sendPhoneLoginOtp
);
router.post(
  '/phone-login/verify',
  authLimiter,
  validate({ body: phoneLoginVerifySchema }),
  authCtrl.verifyPhoneLoginOtp
);
router.post('/refresh', authCtrl.refresh);
router.post('/logout', authenticate, authCtrl.logout);
router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  authCtrl.forgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  authCtrl.resetPassword
);
router.post('/verify-email', authCtrl.verifyEmail);
router.post('/verify-email/resend', authenticate, authCtrl.resendEmailVerification);
router.post('/phone-otp/send', authenticate, authCtrl.sendPhoneOtp);
router.post('/phone-otp/verify', authenticate, authCtrl.verifyPhoneOtp);
router.get('/me', authenticate, authCtrl.getMe);

export default router;
