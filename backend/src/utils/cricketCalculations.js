export const bucketFor = (runs) => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');
export const adjacentPoints = (predicted, actual) => {
  const b = ['0-5', '6-10', '11+'];
  const d = Math.abs(b.indexOf(predicted) - b.indexOf(actual));
  return d === 0 ? 10 : d === 1 ? 3 : 0;
};
export function scoreSummary(match) {
  const overs = `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;
  const rr = match.legalBalls ? ((match.currentScore * 6) / match.legalBalls).toFixed(2) : '0.00';
  const remaining = 120 - match.legalBalls,
    need = match.target == null ? null : Math.max(0, match.target - match.currentScore),
    requiredRunRate =
      match.innings % 2 === 0 && remaining > 0 && need != null
        ? ((need * 6) / remaining).toFixed(2)
        : null;
  return {
    score: match.currentScore,
    wickets: match.wickets,
    legalBalls: match.legalBalls,
    overs,
    runRate: rr,
    requiredRunRate,
  };
}
export function playerStats(balls) {
  const bat = new Map(),
    bowl = new Map(),
    bowlerOvers = new Map();
  for (const b of balls) {
    const x = bat.get(b.batter) || { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0 };
    x.runs += b.runs || 0;
    x.balls += b.batterBalls || 0;
    if (b.runs === 4) x.fours++;
    if (b.runs === 6) x.sixes++;
    bat.set(b.batter, x);
    const y = bowl.get(b.bowler) || {
      name: b.bowler,
      legalBalls: 0,
      runs: 0,
      wickets: 0,
      maidens: 0,
    };
    const extras = b.extras instanceof Map ? Object.fromEntries(b.extras) : b.extras || {},
      conceded = b.totalRuns - (extras.bye || 0) - (extras.legBye || 0);
    y.legalBalls += b.isLegal ? 1 : 0;
    y.runs += conceded;
    y.wickets += b.wicket ? 1 : 0;
    bowl.set(b.bowler, y);
    const key = `${b.bowler}-${b.over}`,
      o = bowlerOvers.get(key) || { runs: 0, legal: 0 };
    o.runs += conceded;
    o.legal += b.isLegal ? 1 : 0;
    bowlerOvers.set(key, o);
  }
  for (const [key, o] of bowlerOvers) {
    if (o.runs === 0 && o.legal === 6) {
      const name = key.slice(0, key.lastIndexOf('-'));
      const item = bowl.get(name);
      if (item) item.maidens++;
    }
  }
  const batters = [...bat.values()]
    .map((x) => ({ ...x, strikeRate: x.balls ? ((x.runs * 100) / x.balls).toFixed(2) : '0.00' }))
    .sort((a, b) => b.runs - a.runs);
  const bowlers = [...bowl.values()]
    .map((x) => ({
      ...x,
      overs: `${Math.floor(x.legalBalls / 6)}.${x.legalBalls % 6}`,
      economy: x.legalBalls ? ((x.runs * 6) / x.legalBalls).toFixed(2) : '0.00',
    }))
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);
  return { batters, bowlers };
}
