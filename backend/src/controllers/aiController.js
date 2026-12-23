import { z } from 'zod';
import { getMatch } from '../services/storageService.js';
import { askMatch } from '../services/askMatchService.js';
const schema = z.object({ question: z.string().trim().min(3).max(300) });
export async function ask(req, res) {
  const { question } = schema.parse(req.body);
  if (!(await getMatch(req.params.id))) return res.status(404).json({ error: 'Match not found.' });
  res.json({ answer: await askMatch(req.params.id, question) });
}
