import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findUserById } from '../services/storageService.js';
export async function requireAuth(req, res, next) {
  try {
    const [kind, token] = String(req.headers.authorization || '').split(' ');
    if (kind !== 'Bearer' || !token)
      return res.status(401).json({ error: 'Bearer token required.' });
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await findUserById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar || '',
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin role required.' });
  next();
}
