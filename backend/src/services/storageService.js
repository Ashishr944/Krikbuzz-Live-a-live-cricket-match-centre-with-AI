import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import ChatMessage from '../models/ChatMessage.js';

let mode = 'file';
let data = { users: [], matches: [], balls: [], predictions: [], chat: [] };
export function setStorageMode(value) {
  mode = value;
  if (mode === 'file') loadFile();
}
function loadFile() {
  try {
    data = JSON.parse(fs.readFileSync(env.dataFile, 'utf8'));
  } catch {
    data = { users: [], matches: [], balls: [], predictions: [], chat: [] };
    fs.mkdirSync(path.dirname(env.dataFile), { recursive: true });
    persist();
  }
}
function persist() {
  fs.mkdirSync(path.dirname(env.dataFile), { recursive: true });
  const tmp = `${env.dataFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, env.dataFile);
}
const plain = (x) => (x?.toObject ? x.toObject() : x);
const normalizeBall = (b) => ({
  ...b,
  extras: b?.extras instanceof Map ? Object.fromEntries(b.extras) : b?.extras || {},
});
export async function findUserByEmail(email, includePassword = false) {
  if (mode === 'mongo') {
    let q = User.findOne({ email: email.toLowerCase() });
    if (includePassword) q = q.select('+passwordHash');
    return q;
  }
  return data.users.find((x) => x.email === email.toLowerCase()) || null;
}
export async function findUserById(id) {
  if (mode === 'mongo') return User.findById(id);
  return data.users.find((x) => String(x._id) === String(id)) || null;
}
export async function createUser(user) {
  if (mode === 'mongo') return new User(user).save();
  const row = {
    ...user,
    _id: new mongoose.Types.ObjectId().toString(),
    createdAt: new Date().toISOString(),
  };
  data.users.push(row);
  persist();
  return row;
}
export async function ensureMatch() {
  if (mode === 'mongo')
    return Match.findOneAndUpdate(
      { matchId: 'demo' },
      { $setOnInsert: { matchId: 'demo' } },
      { upsert: true, new: true },
    );
  let m = data.matches.find((x) => x.matchId === 'demo');
  if (!m) {
    m = {
      matchId: 'demo',
      teamA: 'India',
      teamB: 'Australia',
      status: 'live',
      innings: 1,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      currentScore: 0,
      wickets: 0,
      legalBalls: 0,
      currentOver: 1,
      currentOverStarted: false,
      predictionVersion: 0,
      nextSeq: 1,
      target: null,
      inningsRuns: [],
      createdAt: new Date().toISOString(),
    };
    data.matches.push(m);
    persist();
  }
  if (m.currentOverStarted == null) {
    m.currentOverStarted = m.legalBalls % 6 > 0;
    m.predictionVersion ||= 0;
    persist();
  }
  return m;
}
export async function getMatch(matchId) {
  if (mode === 'mongo') return Match.findOne({ matchId }).lean();
  return data.matches.find((x) => x.matchId === matchId) || null;
}
export async function listMatches() {
  if (mode === 'mongo') return Match.find({}).sort({ updatedAt: -1 }).lean();
  return data.matches;
}
export async function getBalls(
  matchId,
  { since = 0, innings, over, limit = 500, ascending = true } = {},
) {
  if (mode === 'mongo') {
    const filter = { matchId, seq: { $gt: since } };
    if (innings != null) filter.innings = innings;
    if (over != null) filter.over = over;
    let q = Ball.find(filter)
      .sort({ seq: ascending ? 1 : -1 })
      .limit(limit);
    return (await q.lean()).map(normalizeBall);
  }
  return data.balls
    .filter(
      (b) =>
        b.matchId === matchId &&
        b.seq > since &&
        (innings == null || b.innings === innings) &&
        (over == null || b.over === over),
    )
    .sort((a, b) => (ascending ? a.seq - b.seq : b.seq - a.seq))
    .slice(0, limit);
}
export async function getAllBalls(matchId) {
  if (mode === 'mongo')
    return (await Ball.find({ matchId }).sort({ seq: 1 }).lean()).map(normalizeBall);
  return data.balls.filter((b) => b.matchId === matchId).sort((a, b) => a.seq - b.seq);
}
export async function commitBall(matchId, draft) {
  if (mode === 'mongo') {
    const session = await mongoose.startSession();
    let saved;
    try {
      await session.withTransaction(async () => {
        const match = await Match.findOne({ matchId }).session(session);
        if (!match) throw new Error('Match not found');
        const seq = match.nextSeq;
        saved = { ...draft, matchId, seq };
        await Ball.create([saved], { session });
        match.nextSeq += 1;
        match.currentScore += saved.totalRuns;
        match.wickets += saved.wicket ? 1 : 0;
        match.legalBalls += saved.isLegal ? 1 : 0;
        match.currentOver = Math.floor(match.legalBalls / 6) + 1;
        match.currentOverStarted = !(saved.isLegal && saved.ball === 6);
        await match.save({ session });
      });
      return saved;
    } finally {
      await session.endSession();
    }
  }
  const match = data.matches.find((x) => x.matchId === matchId);
  if (!match) throw new Error('Match not found');
  const saved = { ...draft, matchId, seq: match.nextSeq, createdAt: new Date().toISOString() };
  data.balls.push(saved);
  match.nextSeq += 1;
  match.currentScore += saved.totalRuns;
  match.wickets += saved.wicket ? 1 : 0;
  match.legalBalls += saved.isLegal ? 1 : 0;
  match.currentOver = Math.floor(match.legalBalls / 6) + 1;
  match.currentOverStarted = !(saved.isLegal && saved.ball === 6);
  persist();
  return saved;
}
export async function beginNextInnings(matchId) {
  if (mode === 'mongo')
    return Match.findOneAndUpdate(
      { matchId },
      [
        {
          $set: {
            inningsRuns: { $concatArrays: [{ $ifNull: ['$inningsRuns', []] }, ['$currentScore']] },
            innings: { $add: ['$innings', 1] },
            target: {
              $cond: [
                { $eq: [{ $mod: ['$innings', 2] }, 1] },
                { $add: ['$currentScore', 1] },
                null,
              ],
            },
            battingTeam: '$bowlingTeam',
            bowlingTeam: '$battingTeam',
            currentScore: 0,
            wickets: 0,
            legalBalls: 0,
            currentOver: 1,
            currentOverStarted: false,
          },
        },
      ],
      { new: true },
    ).lean();
  const m = data.matches.find((x) => x.matchId === matchId);
  m.inningsRuns ||= [];
  m.inningsRuns.push(m.currentScore);
  m.target = m.innings % 2 === 1 ? m.currentScore + 1 : null;
  m.innings += 1;
  [m.battingTeam, m.bowlingTeam] = [m.bowlingTeam, m.battingTeam];
  m.currentScore = 0;
  m.wickets = 0;
  m.legalBalls = 0;
  m.currentOver = 1;
  m.currentOverStarted = false;
  persist();
  return m;
}
export async function createPrediction(row) {
  if (mode === 'mongo') {
    const session = await mongoose.startSession();
    let saved;
    try {
      await session.withTransaction(async () => {
        const gate = await Match.updateOne(
          {
            matchId: row.matchId,
            innings: row.innings,
            $expr: {
              $eq: [row.over, { $add: ['$currentOver', { $cond: ['$currentOverStarted', 1, 0] }] }],
            },
          },
          { $inc: { predictionVersion: 1 } },
          { session },
        );
        if (!gate.modifiedCount) {
          const e = new Error('Predictions are locked or this over is no longer active');
          e.code = 'PREDICTION_LOCKED';
          throw e;
        }
        [saved] = await Prediction.create([row], { session });
      });
      return saved;
    } finally {
      await session.endSession();
    }
  }
  const match = data.matches.find((x) => x.matchId === row.matchId);
  const predictionOver = match?.currentOver + (match?.currentOverStarted ? 1 : 0);
  if (!match || match.innings !== row.innings || predictionOver !== row.over) {
    const e = new Error('Predictions are locked or this over is no longer active');
    e.code = 'PREDICTION_LOCKED';
    throw e;
  }
  if (
    data.predictions.some(
      (p) =>
        String(p.userId) === String(row.userId) &&
        p.matchId === row.matchId &&
        p.innings === row.innings &&
        p.over === row.over,
    )
  ) {
    const e = new Error('Prediction already submitted for this over');
    e.code = 11000;
    throw e;
  }
  const p = {
    ...row,
    _id: new mongoose.Types.ObjectId().toString(),
    points: 0,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  data.predictions.push(p);
  persist();
  return p;
}
export async function predictionsForUser(matchId, userId) {
  if (mode === 'mongo')
    return Prediction.find({ matchId, userId }).sort({ innings: 1, over: 1 }).lean();
  return data.predictions
    .filter((p) => p.matchId === matchId && String(p.userId) === String(userId))
    .sort((a, b) => a.innings - b.innings || a.over - b.over);
}
export async function scorePredictions(matchId, innings, over, actualRuns) {
  const actual = actualRuns <= 5 ? '0-5' : actualRuns <= 10 ? '6-10' : '11+';
  const bins = ['0-5', '6-10', '11+'];
  if (mode === 'mongo') {
    const rows = await Prediction.find({ matchId, innings, over, status: 'open' });
    await Promise.all(
      rows.map((p) => {
        const dist = Math.abs(bins.indexOf(p.bucket) - bins.indexOf(actual));
        p.actualRuns = actualRuns;
        p.points = dist === 0 ? 10 : dist === 1 ? 3 : 0;
        p.status = 'scored';
        return p.save();
      }),
    );
    return;
  }
  for (const p of data.predictions.filter(
    (x) => x.matchId === matchId && x.innings === innings && x.over === over && x.status === 'open',
  )) {
    const d = Math.abs(bins.indexOf(p.bucket) - bins.indexOf(actual));
    p.actualRuns = actualRuns;
    p.points = d === 0 ? 10 : d === 1 ? 3 : 0;
    p.status = 'scored';
  }
  persist();
}
export async function leaderboard(matchId) {
  let predictions, users;
  if (mode === 'mongo') {
    predictions = await Prediction.find({ matchId }).lean();
    users = await User.find({
      _id: { $in: [...new Set(predictions.map((x) => String(x.userId)))] },
    })
      .select('name avatar')
      .lean();
  } else {
    predictions = data.predictions.filter((x) => x.matchId === matchId);
    users = data.users;
  }
  const byUser = new Map(users.map((u) => [String(u._id), u]));
  const scores = new Map();
  for (const p of predictions) {
    const id = String(p.userId),
      u = byUser.get(id);
    if (!u) continue;
    const row = scores.get(id) || {
      userId: id,
      name: u.name,
      avatar: u.avatar || '',
      points: 0,
      correct: 0,
      predictions: 0,
      scoredPredictions: 0,
      _results: [],
    };
    row.points += p.points || 0;
    row.predictions++;
    if (p.status === 'scored') {
      row.scoredPredictions++;
      if (p.points === 10) row.correct++;
      row._results.push({ innings: p.innings, over: p.over, points: p.points });
    }
    scores.set(id, row);
  }
  return [...scores.values()]
    .map((row) => {
      const x = { ...row };
      x.currentStreak = x._results
        .sort((a, b) => b.innings - a.innings || b.over - a.over)
        .reduce(
          (n, p) => {
            if (n.stopped || p.points !== 10) {
              n.stopped = true;
              return n;
            }
            n.count++;
            return n;
          },
          { count: 0, stopped: false },
        ).count;
      delete x._results;
      return {
        ...x,
        accuracy: x.scoredPredictions ? Math.round((x.correct / x.scoredPredictions) * 100) : 0,
      };
    })
    .sort((a, b) => b.points - a.points || b.correct - a.correct)
    .map((x, i) => ({ ...x, rank: i + 1 }));
}
export async function recentChat(matchId, limit = 40) {
  if (mode === 'mongo')
    return ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .then((a) => a.reverse());
  return data.chat.filter((x) => x.matchId === matchId).slice(-limit);
}
export async function createChat(row) {
  if (mode === 'mongo') return new ChatMessage(row).save();
  const m = {
    ...row,
    _id: new mongoose.Types.ObjectId().toString(),
    createdAt: new Date().toISOString(),
    moderationStatus: 'approved',
  };
  data.chat.push(m);
  persist();
  return m;
}
export async function countRecentChat(userId, since) {
  if (mode === 'mongo') return ChatMessage.countDocuments({ userId, createdAt: { $gte: since } });
  return data.chat.filter(
    (m) => String(m.userId) === String(userId) && new Date(m.createdAt) >= since,
  ).length;
}
export async function updateBallCommentary(matchId, seq, commentary) {
  if (mode === 'mongo')
    return Ball.findOneAndUpdate({ matchId, seq }, { $set: { commentary } }, { new: true }).lean();
  const b = data.balls.find((x) => x.matchId === matchId && x.seq === seq);
  if (b) {
    b.commentary = commentary;
    persist();
  }
  return b;
}
export async function getInnStats(matchId, innings) {
  const balls = await getBalls(matchId, { innings, limit: 1000 });
  return balls;
}
