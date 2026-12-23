import { Router } from 'express';
import { login, me, signup } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
const router = Router(),
  wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.post('/signup', authLimiter, wrap(signup));
router.post('/login', authLimiter, wrap(login));
router.get('/me', requireAuth, wrap(me));
export default router;
