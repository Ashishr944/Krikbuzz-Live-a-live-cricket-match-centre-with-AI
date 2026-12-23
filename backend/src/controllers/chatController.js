import { z } from 'zod';
import { countRecentChat, createChat, getMatch, recentChat } from '../services/storageService.js';
import { moderateMessage } from '../services/aiService.js';
import { broadcastMatchEvent } from '../services/websocketService.js';

const schema = z.object({ text: z.string().trim().min(1).max(300) });
const attempts = new Map();
export async function chatHistory(req, res) {
  if (!(await getMatch(req.params.id))) return res.status(404).json({ error: 'Match not found.' });
  res.json({ messages: await recentChat(req.params.id) });
}
export async function postChat(req, res) {
  const { text } = schema.parse(req.body),
    now = Date.now(),
    key = String(req.user.id),
    recent = (attempts.get(key) || []).filter((t) => now - t < 10_000);
  if (recent.length >= 5)
    return res.status(429).json({ error: 'Limit is 5 messages per 10 seconds.' });
  recent.push(now);
  attempts.set(key, recent);
  if (!(await getMatch(req.params.id))) return res.status(404).json({ error: 'Match not found.' });
  const mod = await moderateMessage(text);
  if (!mod.allowed)
    return res.status(422).json({ error: 'Chat message was blocked by moderation.' });
  const row = await createChat({
    userId: req.user.id,
    matchId: req.params.id,
    username: req.user.name,
    text,
    moderationStatus: 'approved',
  });
  const message = {
    id: String(row._id),
    matchId: row.matchId,
    userId: String(row.userId),
    name: row.username,
    text: row.text,
    timestamp: row.createdAt,
  };
  await broadcastMatchEvent({ type: 'chat', matchId: req.params.id, message });
  res.status(201).json(message);
}
