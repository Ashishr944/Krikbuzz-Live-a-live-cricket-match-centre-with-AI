import { z } from 'zod';
import { createPrediction, getMatch, predictionsForUser } from '../services/storageService.js';
const schema = z.object({
  innings: z.number().int().positive(),
  over: z.number().int().positive().max(20),
  bucket: z.enum(['0-5', '6-10', '11+']),
});
export async function predict(req, res) {
  const input = schema.parse(req.body),
    match = await getMatch(req.params.id);
  if (!match) return res.status(404).json({ error: 'Match not found.' });
  if (input.innings !== match.innings)
    return res.status(409).json({ error: 'That innings is no longer active.' });
  const nextOver = match.currentOver + (match.currentOverStarted ? 1 : 0);
  if (input.over !== nextOver)
    return res
      .status(409)
      .json({ error: 'Predictions are open only before the next over starts.' });
  try {
    const row = await createPrediction({ userId: req.user.id, matchId: req.params.id, ...input });
    res.status(201).json({ id: String(row._id), ...input, points: 0, status: 'open' });
  } catch (e) {
    if (e.code === 11000)
      return res.status(409).json({ error: 'You already predicted for this innings and over.' });
    if (e.code === 'PREDICTION_LOCKED')
      return res
        .status(409)
        .json({ error: 'Predictions are locked because this over has started.' });
    throw e;
  }
}
export async function history(req, res) {
  res.json({ predictions: await predictionsForUser(req.params.id, req.user.id) });
}
