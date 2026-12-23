import rateLimit from 'express-rate-limit';
export const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again shortly.' },
});
export const chatLimiter = rateLimit({
  windowMs: 10_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Chat is busy. Try again in a moment.' },
});
