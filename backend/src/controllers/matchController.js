import { z } from 'zod';
import {
  getMatch,
  listMatches,
  getBalls,
  getAllBalls,
  leaderboard,
  recentChat,
} from '../services/storageService.js';
import { playerStats, scoreSummary } from '../utils/cricketCalculations.js';

function prioritizeActive(stats, balls) {
  const latest = balls.at(-1);
  if (latest) {
    stats.batters.sort((a, b) => (b.name === latest.batter) - (a.name === latest.batter));
    stats.bowlers.sort((a, b) => (b.name === latest.bowler) - (a.name === latest.bowler));
  }
  return stats;
}
export async function matches(_req, res) {
  const rows = await listMatches();
  const payload = await Promise.all(
    rows.map(async (m) => {
      const balls = await getBalls(m.matchId, { innings: m.innings, limit: 1000 }),
        stats = prioritizeActive(playerStats(balls), balls),
        score = scoreSummary(m);
      return {
        ...m,
        score: {
          runs: score.score,
          wickets: score.wickets,
          overs: score.overs,
          legalBalls: score.legalBalls,
          runRate: score.runRate,
          requiredRunRate: score.requiredRunRate,
        },
        currentBatters: stats.batters.slice(0, 2),
        currentBowlers: stats.bowlers.slice(0, 2),
      };
    }),
  );
  res.json(payload);
}
export async function balls(req, res) {
  const query = z
    .object({
      since: z.coerce.number().int().min(0).default(0),
      limit: z.coerce.number().int().min(1).max(1000).default(1000),
    })
    .parse(req.query);
  const m = await getMatch(req.params.id);
  if (!m) return res.status(404).json({ error: 'Match not found.' });
  res.json({ balls: await getBalls(m.matchId, { since: query.since, limit: query.limit }) });
}
export async function board(req, res) {
  if (!(await getMatch(req.params.id))) return res.status(404).json({ error: 'Match not found.' });
  res.json(await leaderboard(req.params.id));
}
export async function chatHistory(req, res) {
  if (!(await getMatch(req.params.id))) return res.status(404).json({ error: 'Match not found.' });
  res.json({ messages: await recentChat(req.params.id) });
}
export async function matchDetail(req, res) {
  const m = await getMatch(req.params.id);
  if (!m) return res.status(404).json({ error: 'Match not found.' });
  const balls = await getBalls(m.matchId, { innings: m.innings, limit: 1000 }),
    score = scoreSummary(m),
    stats = prioritizeActive(playerStats(balls), balls);
  res.json({
    ...m,
    score: {
      runs: score.score,
      wickets: score.wickets,
      overs: score.overs,
      legalBalls: score.legalBalls,
      runRate: score.runRate,
      requiredRunRate: score.requiredRunRate,
    },
    ...stats,
  });
}
