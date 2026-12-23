import 'dotenv/config';
import { fileURLToPath } from 'node:url';
export const env = {
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'local-development-secret-change-this-before-deploying',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  redisUrl: process.env.REDIS_URL || '',
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS || 2400),
  dataFile:
    process.env.DATA_FILE || fileURLToPath(new URL('../../data/demo.json', import.meta.url)),
};
if (process.env.NODE_ENV === 'production') {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be set in production.');
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === 'local-development-secret-change-this-before-deploying'
  )
    throw new Error('Set a strong JWT_SECRET in production.');
  if (!process.env.ADMIN_EMAIL) throw new Error('Set ADMIN_EMAIL to bootstrap the admin account.');
}
