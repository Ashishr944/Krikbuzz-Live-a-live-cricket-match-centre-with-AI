import "dotenv/config";
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { setStorageMode, ensureMatch } from './services/storageService.js';
import { initRealtime, closeRealtime } from './services/websocketService.js';
import { startSimulator, stopSimulator } from './services/simulatorService.js';
import authRoutes from './routes/authRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    res.setHeader('x-frame-options', 'DENY');
    next();
  });
  app.use(
    cors({
      origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
  app.use(express.static(dist, { index: false, fallthrough: true }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/ws') return next();
    res.sendFile(path.join(dist, 'index.html'), (e) => {
      if (e) res.status(404).send('Frontend not built. Run npm run dev or npm run build.');
    });
  });
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export async function createServer({ startLive = true } = {}) {
  const mode = await connectDatabase();
  setStorageMode(mode);
  await ensureMatch();
  const app = createApp(),
    server = http.createServer(app);
  await initRealtime(server);
  if (startLive) await startSimulator();
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let server;
  try {
    server = await createServer();
    server.listen(env.port, '0.0.0.0', () =>
      console.info(`[api] Krikbuzz backend listening on ${env.port}`),
    );
  } catch (e) {
    console.error('[startup]', e);
    process.exitCode = 1;
  }
  const shutdown = async () => {
    console.info('[api] shutting down');
    server?.close();
    await stopSimulator();
    await closeRealtime();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
