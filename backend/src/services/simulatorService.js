import crypto from 'node:crypto';
import Redis from 'ioredis';
import { env } from '../config/env.js';
import {
  ensureMatch,
  getMatch,
  getBalls,
  commitBall,
  beginNextInnings,
  scorePredictions,
  updateBallCommentary,
  leaderboard,
} from './storageService.js';
import { commentaryForBall } from './aiService.js';
import { inningsHighlights } from './aiService.js';
import { publishMatchEvent } from './websocketService.js';
import { playerStats, scoreSummary } from '../utils/cricketCalculations.js';

const batters = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Suryakumar Yadav',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Jasprit Bumrah',
  'Mohammed Siraj',
];
const bowlers = ['Pat Cummins', 'Mitchell Starc', 'Josh Hazlewood', 'Adam Zampa', 'Glenn Maxwell'];
let timer,
  leaderTimer,
  redis,
  owner = crypto.randomUUID(),
  seed = Number(process.env.SIMULATOR_SEED || 0),
  running = false;
function random() {
  if (!seed) return Math.random();
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function chooseDelivery(match) {
  const legal = match.legalBalls,
    wicket = match.wickets < 10 && random() < 0.052,
    x = random();
  let runs = 0,
    extras = {},
    isLegal = true,
    wicketType = null;
  if (wicket) {
    wicketType = 'caught';
  } else if (x < 0.075) {
    extras = { wide: 1 + Math.floor(random() * 2) };
    isLegal = false;
  } else if (x < 0.105) {
    extras = { noBall: 1 };
    runs = random() < 0.38 ? 1 : random() < 0.75 ? 2 : 4;
    isLegal = false;
  } else if (x < 0.16) {
    extras = { bye: 1 + Math.floor(random() * 3) };
  } else if (x < 0.2) {
    extras = { legBye: 1 + Math.floor(random() * 2) };
  } else if (x < 0.48) runs = 0;
  else if (x < 0.72) runs = 1;
  else if (x < 0.84) runs = 2;
  else if (x < 0.88) runs = 3;
  else if (x < 0.96) runs = 4;
  else runs = 6;
  const over = Math.floor(legal / 6) + 1,
    ball = (legal % 6) + 1,
    batter = batters[Math.min(match.wickets, batters.length - 1)],
    bowler = bowlers[Math.floor((over - 1) % bowlers.length)];
  const totalRuns = runs + Object.values(extras).reduce((a, b) => a + b, 0);
  return {
    innings: match.innings,
    over,
    ball,
    batter,
    bowler,
    runs,
    extras,
    totalRuns,
    wicket,
    wicketType,
    isLegal,
    batterBalls: isLegal || 'noBall' in extras ? 1 : 0,
    commentary: '',
  };
}
async function nextDelivery() {
  let match = await getMatch('demo');
  if (!match) return;
  if (match.legalBalls >= 120 || match.wickets >= 10) {
    if (match.legalBalls) {
      const over = Math.ceil(match.legalBalls / 6);
      const last = await getBalls('demo', { innings: match.innings, over, limit: 20 });
      await scorePredictions(
        'demo',
        match.innings,
        over,
        last.reduce((n, b) => n + b.totalRuns, 0),
      );
      await publishMatchEvent({
        type: 'leaderboard',
        matchId: 'demo',
        innings: match.innings,
        over,
        rows: (await leaderboard('demo')).slice(0, 20),
      });
    }
    const ended = {
      innings: match.innings,
      runs: match.currentScore,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      overs: `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`,
    };
    await publishMatchEvent({ type: 'inningsEnd', matchId: 'demo', ...ended });
    summarizeCompletedInnings(ended).catch((e) => console.error('[summary]', e.message));
    match = await beginNextInnings('demo');
  }
  const ball = await commitBall('demo', chooseDelivery(match));
  const updatedMatch = await getMatch('demo'),
    inningsBalls = await getBalls('demo', { innings: ball.innings, limit: 1000 });
  const stats = playerStats(inningsBalls),
    latest = inningsBalls.at(-1);
  if (latest) {
    stats.batters.sort((a, b) => (b.name === latest.batter) - (a.name === latest.batter));
    stats.bowlers.sort((a, b) => (b.name === latest.bowler) - (a.name === latest.bowler));
  }
  const score = scoreSummary(updatedMatch);
  await publishMatchEvent({
    type: 'ball',
    ...ball,
    matchState: {
      ...updatedMatch,
      score: {
        runs: score.score,
        wickets: score.wickets,
        overs: score.overs,
        legalBalls: score.legalBalls,
        runRate: score.runRate,
        requiredRunRate: score.requiredRunRate,
      },
      ...stats,
    },
  });
  commentaryForBall(ball)
    .then(async (generated) => {
      await updateBallCommentary('demo', ball.seq, generated);
      await publishMatchEvent({
        type: 'commentary',
        matchId: 'demo',
        seq: ball.seq,
        commentary: generated,
      });
    })
    .catch((e) => console.error('[commentary]', e.message));
  if (ball.isLegal && ball.ball === 6) {
    const overBalls = await getBalls('demo', { innings: ball.innings, over: ball.over, limit: 12 });
    await scorePredictions(
      'demo',
      ball.innings,
      ball.over,
      overBalls.reduce((n, b) => n + b.totalRuns, 0),
    );
    await publishMatchEvent({
      type: 'leaderboard',
      matchId: 'demo',
      innings: ball.innings,
      over: ball.over,
      rows: (await leaderboard('demo')).slice(0, 20),
    });
  }
  return ball;
}
async function summarizeCompletedInnings(ended) {
  const balls = await getBalls('demo', { innings: ended.innings, limit: 1000 }),
    summary = { ...ended, score: ended.runs },
    result = await inningsHighlights(balls, summary);
  await publishMatchEvent({
    type: 'inningsSummary',
    matchId: 'demo',
    innings: ended.innings,
    highlights: result.fallback,
  });
  result.promise
    .then((highlights) =>
      publishMatchEvent({
        type: 'inningsSummary',
        matchId: 'demo',
        innings: ended.innings,
        highlights,
      }),
    )
    .catch(() => {});
}
async function runTick() {
  if (running) return null;
  running = true;
  try {
    return await nextDelivery();
  } catch (e) {
    console.error('[simulator]', e);
    return null;
  } finally {
    running = false;
  }
}
async function startLeader() {
  await ensureMatch();
  const startLocalTimer = () => {
    if (timer) return;
    console.warn('[simulator] running without Redis leader coordination');
    timer = setInterval(runTick, env.simulatorIntervalMs);
    setTimeout(runTick, 100);
  };
  if (!env.redisUrl) {
    startLocalTimer();
    return;
  }
  redis = new Redis(env.redisUrl, { maxRetriesPerRequest: 2 });
  const attempt = async () => {
    try {
      const key = 'krikbuzz:demo:simulator-leader',
        current = await redis.get(key);
      if (current === owner) {
        await redis.pexpire(key, 6000);
        return;
      }
      const result = await redis.set(key, owner, 'PX', 6000, 'NX');
      if (result) {
        if (!timer) {
          console.info('[simulator] acquired Redis leader lease');
          timer = setInterval(runTick, env.simulatorIntervalMs);
          runTick();
        }
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    } catch (e) {
      console.error('[simulator] leader lease unavailable:', e.message);
      // Redis is an optional scale-out feature. Keep the demo live on a
      // single instance when Redis is misconfigured or temporarily offline.
      startLocalTimer();
    }
  };
  await attempt();
  leaderTimer = setInterval(attempt, 2000);
}
export async function startSimulator() {
  return startLeader();
}
export async function stopSimulator() {
  clearInterval(timer);
  clearInterval(leaderTimer);
  if (redis) {
    try {
      if ((await redis.get('krikbuzz:demo:simulator-leader')) === owner)
        await redis.del('krikbuzz:demo:simulator-leader');
      await redis.quit();
    } catch {}
  }
}
export { chooseDelivery };
export async function simulateOnce() {
  return runTick();
}
