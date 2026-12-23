import { env } from '../config/env.js';

async function generate(system, data, maxOutputTokens = 160) {
  if (!env.geminiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(env.geminiKey)}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(data) }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens },
      }),
      signal: AbortSignal.timeout(2800),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (
      json.candidates?.[0]?.content?.parts
        ?.map((x) => x.text || '')
        .join('')
        .trim() || null
    );
  } catch {
    return null;
  }
}
export async function commentaryForBall(ball) {
  const fallback = ball.wicket
    ? `${ball.bowler} finds the breakthrough! ${ball.batter} is out.`
    : ball.totalRuns === 6
      ? `${ball.batter} clears the rope for six.`
      : ball.totalRuns === 4
        ? `${ball.batter} finds the boundary for four.`
        : ball.totalRuns === 0
          ? 'A dot ball keeps the pressure on.'
          : `${ball.batter} adds ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}.`;
  const ai = await generate(
    'Write one concise cricket commentary sentence using only the factual delivery fields. Do not add facts or outcomes.',
    {
      innings: ball.innings,
      over: ball.over,
      ball: ball.ball,
      batter: ball.batter,
      bowler: ball.bowler,
      runs: ball.runs,
      totalRuns: ball.totalRuns,
      extras: ball.extras,
      wicket: ball.wicket,
      isLegal: ball.isLegal,
    },
  );
  return ai ? ai.replace(/\s+/g, ' ').slice(0, 180) : fallback;
}
const blocked =
  /\b(?:fuck(?:er|ing)?|shit(?:ty)?|bitch(?:es)?|cunt|n[i1]gg(?:er|a)|kys|kill yourself|retard|whore)\b/i;
export async function moderateMessage(text) {
  if (blocked.test(text)) return { allowed: false, reason: 'abusive language' };
  const result = await generate(
    'Moderate this cricket fan chat. Return exactly ALLOW or BLOCK. Block threats, harassment, slurs, and abusive language. Ordinary cricket disagreement is allowed.',
    { text },
    12,
  );
  if (!result) return { allowed: true, reason: 'fallback allow' };
  return { allowed: /^ALLOW\b/i.test(result), reason: 'gemini' };
}
export async function groundedAnswer(question, facts, deterministic) {
  if (!facts) return 'I can’t determine that from the available match data.';
  const reply = await generate(
    'Answer only the user question from the verified facts. Do not add any facts, names, or numbers. If the facts do not answer the question, say that it cannot be determined. Return one concise sentence.',
    { question, verifiedFacts: facts },
    100,
  );
  if (!reply) return deterministic;
  const numbers = reply.match(/\b\d+(?:\.\d+)?\b/g) || [],
    allowed = JSON.stringify(facts).match(/\b\d+(?:\.\d+)?\b/g) || [];
  if (numbers.some((n) => !allowed.includes(n))) return deterministic;
  for (const key of ['batter', 'bowler', 'team'])
    if (facts[key] && !reply.includes(facts[key])) return deterministic;
  return reply;
}

export async function inningsHighlights(balls, summary) {
  const bat = new Map();
  for (const b of balls) bat.set(b.batter, (bat.get(b.batter) || 0) + b.runs);
  const top = [...bat.entries()].sort((a, b) => b[1] - a[1])[0],
    fours = balls.filter((b) => b.runs === 4).length,
    sixes = balls.filter((b) => b.runs === 6).length;
  const fallback = [
    top ? `${top[0]} top-scored with ${top[1]} runs.` : 'No batting score is available.',
    `${fours} fours and ${sixes} sixes were recorded.`,
    `${summary.wickets} wickets fell in ${summary.overs} overs.`,
  ];
  const factual = {
    score: `${summary.score}/${summary.wickets}`,
    overs: summary.overs,
    topScorer: top ? { name: top[0], runs: top[1] } : null,
    fours,
    sixes,
    wickets: summary.wickets,
    deliveries: balls.map((b) => ({
      over: b.over,
      ball: b.ball,
      batter: b.batter,
      runs: b.runs,
      totalRuns: b.totalRuns,
      wicket: b.wicket,
      extras: b.extras,
    })),
  };
  const promise = generate(
    'Write exactly three short JSON-string highlights about this completed cricket innings. Use only these facts. Do not add names, events or numbers. Return a JSON array of exactly three strings.',
    factual,
    180,
  ).then((raw) => {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw.replace(/^```json\s*|```$/g, ''));
      if (
        !Array.isArray(parsed) ||
        parsed.length !== 3 ||
        !parsed.every((x) => typeof x === 'string' && x.length < 180)
      )
        return fallback;
      const nums = parsed.join(' ').match(/\b\d+(?:\.\d+)?\b/g) || [],
        allowed = JSON.stringify(factual).match(/\b\d+(?:\.\d+)?\b/g) || [];
      if (
        nums.every((n) => allowed.includes(n)) &&
        (!top || parsed.some((x) => x.includes(top[0])))
      )
        return parsed;
    } catch {}
    return fallback;
  });
  return { fallback, promise };
}
