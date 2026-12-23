import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import WebSocket from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
process.env.DATA_FILE = path.resolve(here, '../../data/contract-test.json');
process.env.ADMIN_EMAIL = 'admin@krikbuzz.test';
process.env.GEMINI_API_KEY = '';
process.env.REDIS_URL = '';
process.env.JWT_SECRET = 'contract-test-secret';
let app, server, storage, realtime, sim;

before(async () => {
  storage = await import('../services/storageService.js');
  const { createApp } = await import('../server.js');
  app = createApp();
  realtime = await import('../services/websocketService.js');
  sim = await import('../services/simulatorService.js');
  storage.setStorageMode('file');
  await storage.ensureMatch();
});
beforeEach(async () => {
  fs.rmSync(process.env.DATA_FILE, { force: true });
  storage.setStorageMode('file');
  await storage.ensureMatch();
});
after(async () => {
  if (server) {
    await realtime.closeRealtime();
    await new Promise((resolve) => server.close(resolve));
  }
  await new Promise((resolve) => setTimeout(resolve, 20));
  fs.rmSync(process.env.DATA_FILE, { force: true });
});

async function signup(email, name = 'Fan One', password = 'cricket123') {
  return request(app).post('/api/auth/signup').send({ email, name, password });
}
async function startWsServer() {
  server = http.createServer(app);
  await realtime.initRealtime(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `ws://127.0.0.1:${server.address().port}/ws`;
}
function waitMessage(ws, timeout = 1200) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('WebSocket delivery exceeded timeout')),
      timeout,
    );
    ws.once('message', (raw) => {
      clearTimeout(timer);
      resolve(JSON.parse(raw.toString()));
    });
  });
}
function waitBall(ws, seq, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMessage);
      reject(new Error(`WebSocket ball ${seq} exceeded timeout`));
    }, timeout);
    const onMessage = (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.type === 'ball' && m.seq === seq) {
        clearTimeout(timer);
        ws.off('message', onMessage);
        resolve(m);
      }
    };
    ws.on('message', onMessage);
  });
}

test('health response is exact and demo match is always present', async () => {
  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { status: 'ok' });
  const matches = await request(app).get('/api/matches');
  assert.equal(matches.status, 200);
  assert.equal(matches.body[0].matchId, 'demo');
});

test('signup, login, roles, and admin-only simulate are enforced', async () => {
  const fan = await signup('fan@krikbuzz.test');
  assert.equal(fan.status, 201);
  assert.equal(fan.body.user.role, 'fan');
  assert.ok(fan.body.token);
  assert.equal('passwordHash' in fan.body.user, false);
  const duplicate = await signup('fan@krikbuzz.test');
  assert.equal(duplicate.status, 409);
  const bad = await request(app)
    .post('/api/auth/login')
    .send({ email: 'fan@krikbuzz.test', password: 'wrongpass' });
  assert.equal(bad.status, 401);
  const admin = await signup('admin@krikbuzz.test', 'Admin');
  assert.equal(admin.body.user.role, 'admin');
  const noToken = await request(app).post('/api/matches/demo/simulate');
  assert.equal(noToken.status, 401);
  const fanNo = await request(app)
    .post('/api/matches/demo/simulate')
    .set('Authorization', `Bearer ${fan.body.token}`);
  assert.equal(fanNo.status, 403);
  const yes = await request(app)
    .post('/api/matches/demo/simulate')
    .set('Authorization', `Bearer ${admin.body.token}`);
  assert.equal(yes.status, 201);
  assert.equal(yes.body.ball.matchId, 'demo');
});

test('balls persist with increasing sequence numbers and replay from since', async () => {
  await sim.simulateOnce();
  await sim.simulateOnce();
  const rows = await request(app).get('/api/matches/demo/balls?since=0');
  assert.equal(rows.status, 200);
  assert.equal(rows.body.balls.length, 2);
  assert.deepEqual(
    rows.body.balls.map((b) => b.seq),
    [1, 2],
  );
  const after = await request(app).get('/api/matches/demo/balls?since=1');
  assert.deepEqual(
    after.body.balls.map((b) => b.seq),
    [2],
  );
  const match = await request(app).get('/api/matches/demo');
  assert.equal(
    match.body.score.runs,
    rows.body.balls.reduce((n, b) => n + b.totalRuns, 0),
  );
});

test('illegal wides add team runs without advancing legal overs or run-rate balls', async () => {
  await storage.commitBall('demo', {
    innings: 1,
    over: 1,
    ball: 1,
    batter: 'Rohit Sharma',
    bowler: 'Pat Cummins',
    runs: 0,
    extras: { wide: 2 },
    totalRuns: 2,
    wicket: false,
    isLegal: false,
    batterBalls: 0,
    commentary: 'Wide',
  });
  await storage.commitBall('demo', {
    innings: 1,
    over: 1,
    ball: 1,
    batter: 'Rohit Sharma',
    bowler: 'Pat Cummins',
    runs: 4,
    extras: {},
    totalRuns: 4,
    wicket: false,
    isLegal: true,
    batterBalls: 1,
    commentary: 'Four',
  });
  const match = await request(app).get('/api/matches/demo');
  assert.equal(match.body.score.runs, 6);
  assert.equal(match.body.score.overs, '0.1');
  assert.equal(match.body.score.runRate, '36.00');
});

test('prediction validates next over, prevents duplicates, and leaderboard uses stored scoring', async () => {
  const fan = await signup('predict@krikbuzz.test');
  const auth = { Authorization: `Bearer ${fan.body.token}` };
  const bad = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 1, bucket: 'bad' });
  assert.equal(bad.status, 400);
  const first = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 1, bucket: '6-10' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const duplicate = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 1, bucket: '6-10' });
  assert.equal(duplicate.status, 409);
  const locked = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 2, bucket: '0-5' });
  assert.equal(locked.status, 409);
  const pred = await storage.predictionsForUser('demo', fan.body.user.id);
  assert.equal(pred.length, 1);
});

test('a wide as the first delivery locks that over and opens the next one', async () => {
  const fan = await signup('wide-lock@krikbuzz.test'),
    auth = { Authorization: `Bearer ${fan.body.token}` };
  await storage.commitBall('demo', {
    innings: 1,
    over: 1,
    ball: 1,
    batter: 'Rohit Sharma',
    bowler: 'Pat Cummins',
    runs: 0,
    extras: { wide: 1 },
    totalRuns: 1,
    wicket: false,
    isLegal: false,
    batterBalls: 0,
    commentary: 'Wide',
  });
  const staleOver = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 1, bucket: '0-5' });
  assert.equal(staleOver.status, 409);
  const nextOver = await request(app)
    .post('/api/matches/demo/predictions')
    .set(auth)
    .send({ innings: 1, over: 2, bucket: '0-5' });
  assert.equal(nextOver.status, 201, JSON.stringify(nextOver.body));
});

test('prediction scoring awards exact and adjacent buckets from stored records', async () => {
  const a = await signup('scorer-a@krikbuzz.test', 'Fan A'),
    b = await signup('scorer-b@krikbuzz.test', 'Fan B');
  await storage.createPrediction({
    userId: a.body.user.id,
    matchId: 'demo',
    innings: 1,
    over: 1,
    bucket: '6-10',
  });
  await storage.createPrediction({
    userId: b.body.user.id,
    matchId: 'demo',
    innings: 1,
    over: 1,
    bucket: '0-5',
  });
  await storage.scorePredictions('demo', 1, 1, 8);
  const board = await storage.leaderboard('demo');
  assert.equal(board.find((x) => x.userId === a.body.user.id).points, 10);
  assert.equal(board.find((x) => x.userId === b.body.user.id).points, 3);
});

test('chat requires auth, moderates abuse with 422 and rate limits accepted messages', async () => {
  const no = await request(app).post('/api/matches/demo/chat').send({ text: 'hello' });
  assert.equal(no.status, 401);
  const fan = await signup('chat@krikbuzz.test'),
    auth = { Authorization: `Bearer ${fan.body.token}` };
  const abusive = await request(app)
    .post('/api/matches/demo/chat')
    .set(auth)
    .send({ text: 'you are a fucking idiot' });
  assert.equal(abusive.status, 422);
  for (let i = 0; i < 4; i++) {
    const ok = await request(app)
      .post('/api/matches/demo/chat')
      .set(auth)
      .send({ text: `Good cricket ${i}` });
    assert.equal(ok.status, 201);
  }
  const limited = await request(app)
    .post('/api/matches/demo/chat')
    .set(auth)
    .send({ text: 'one more' });
  assert.equal(limited.status, 429);
});

test('Ask the Match answers from calculated data and refuses unsupported facts', async () => {
  await sim.simulateOnce();
  const score = await request(app)
    .post('/api/matches/demo/ask')
    .send({ question: 'What is the current run rate?' });
  assert.equal(score.status, 200);
  assert.match(score.body.answer, /runs per over/);
  const unknown = await request(app)
    .post('/api/matches/demo/ask')
    .send({ question: 'What is the weather tomorrow?' });
  assert.match(unknown.body.answer, /can’t determine/i);
});

test('50 WebSocket fans receive the same live ball within one second', async () => {
  await sim.simulateOnce();
  const address = await startWsServer();
  const clients = Array.from(
      { length: 50 },
      () => new WebSocket(`${address}?matchId=demo&since=0`),
    ),
    replayPromises = clients.map((ws) => waitBall(ws, 1));
  await Promise.all(
    clients.map(
      (ws) =>
        new Promise((resolve, reject) => {
          ws.once('open', resolve);
          ws.once('error', reject);
        }),
    ),
  );
  const replay = await Promise.all(replayPromises);
  assert.ok(replay.every((x) => x.type === 'ball' && x.seq === 1));
  const deliveries = clients.map((ws) => waitBall(ws, 2));
  await sim.simulateOnce();
  const messages = await Promise.all(deliveries);
  assert.equal(new Set(messages.map((x) => x.seq)).size, 1);
  assert.equal(messages[0].type, 'ball');
  assert.equal(messages[0].seq, 2);
  assert.ok(Number.isInteger(messages[0].matchState.score.legalBalls));
  assert.ok(Array.isArray(messages[0].matchState.batters));
  await Promise.all(
    clients.map(
      (ws) =>
        new Promise((resolve) => {
          ws.once('close', resolve);
          ws.close(1000);
        }),
    ),
  );
});
