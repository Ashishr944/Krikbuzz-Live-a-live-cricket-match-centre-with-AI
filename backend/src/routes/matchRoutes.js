import { Router } from 'express';
import { matches, balls, board, matchDetail } from '../controllers/matchController.js';
import { predict, history } from '../controllers/predictionController.js';
import { chatHistory, postChat } from '../controllers/chatController.js';
import { ask } from '../controllers/aiController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';
import { chatLimiter } from '../middleware/rateLimitMiddleware.js';
import { simulateOnce } from '../services/simulatorService.js';
const router = Router(),
  wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
router.get('/', wrap(matches));
router.get('/:id', wrap(matchDetail));
router.get('/:id/balls', wrap(balls));
router.get('/:id/leaderboard', wrap(board));
router.get('/:id/chat', wrap(chatHistory));
router.post('/:id/chat', requireAuth, chatLimiter, wrap(postChat));
router.post('/:id/ask', wrap(ask));
router.post('/:id/predictions', requireAuth, wrap(predict));
router.get('/:id/predictions', requireAuth, wrap(history));
router.post(
  '/:id/simulate',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => res.status(201).json({ ball: await simulateOnce() })),
);
export default router;
