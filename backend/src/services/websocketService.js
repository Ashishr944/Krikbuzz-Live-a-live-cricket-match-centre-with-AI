import { WebSocketServer, WebSocket } from 'ws';
import Redis from 'ioredis';
import { env } from '../config/env.js';
import { getBalls } from './storageService.js';

const rooms = new Map();
let redisPub, redisSub, wssRef;
const channel = 'krikbuzz:match-events:v1';
function localBroadcast(message) {
  const room = rooms.get(message.matchId);
  if (!room) return;
  for (const client of room) {
    if (client.readyState !== WebSocket.OPEN) continue;
    if (client.bufferedAmount > 1_000_000) {
      client.close(1013, 'Slow consumer');
      continue;
    }
    if (client.replaying) client.pending.push(message);
    else client.send(JSON.stringify(message));
  }
}
export async function initRealtime(server) {
  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    maxPayload: 16 * 1024,
  });
  wssRef = wss;
  if (env.redisUrl) {
    redisPub = new Redis(env.redisUrl, { maxRetriesPerRequest: 2 });
    redisSub = new Redis(env.redisUrl, { maxRetriesPerRequest: 2 });
    await redisSub.subscribe(channel);
    redisSub.on('message', (ch, payload) => {
      if (ch === channel) {
        try {
          localBroadcast(JSON.parse(payload));
        } catch {}
      }
    });
  }
  server.on('upgrade', (req, socket, head) => {
    const path = new URL(req.url, 'http://localhost');
    if (path.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req, path));
  });
  wss.on('connection', async (ws, _req, url) => {
    const matchId = url.searchParams.get('matchId') || 'demo',
      sinceRaw = Number(url.searchParams.get('since') || 0);
    if (!Number.isSafeInteger(sinceRaw) || sinceRaw < 0) {
      ws.close(1008, 'Invalid sequence');
      return;
    }
    ws.matchId = matchId;
    ws.lastSeq = sinceRaw;
    ws.pending = [];
    ws.replaying = true;
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(ws);
    ws.on('close', () => {
      const r = rooms.get(matchId);
      r?.delete(ws);
      if (r?.size === 0) rooms.delete(matchId);
    });
    try {
      let cursor = sinceRaw;
      while (true) {
        const replay = await getBalls(matchId, { since: cursor, limit: 1000 });
        for (const ball of replay) {
          if (ws.readyState !== WebSocket.OPEN) return;
          ws.send(JSON.stringify({ type: 'ball', ...ball }));
          ws.lastSeq = ball.seq;
        }
        if (replay.length < 1000) break;
        cursor = replay.at(-1).seq;
      }
      ws.pending.sort((a, b) => (a.seq || 0) - (b.seq || 0));
      for (const event of ws.pending) {
        if (event.type === 'ball' && event.seq <= ws.lastSeq) continue;
        ws.send(JSON.stringify(event));
        if (event.type === 'ball') ws.lastSeq = event.seq;
      }
      ws.pending = [];
      ws.replaying = false;
    } catch {
      ws.close(1011, 'Replay failed');
    }
  });
  return { wss };
}
export async function publishMatchEvent(event) {
  if (redisPub) {
    await redisPub.publish(channel, JSON.stringify(event));
  } else localBroadcast(event);
}
export function broadcastMatchEvent(event) {
  return publishMatchEvent(event);
}
export async function closeRealtime() {
  for (const room of rooms.values())
    for (const client of room) client.close(1001, 'Server shutdown');
  await new Promise((resolve) => wssRef?.close(resolve) || resolve());
  await Promise.allSettled([redisPub?.quit(), redisSub?.quit()]);
}
