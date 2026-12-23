import { getMatch, getAllBalls } from './storageService.js';
import { playerStats, scoreSummary } from '../utils/cricketCalculations.js';
import { groundedAnswer } from './aiService.js';

export async function askMatch(matchId, question) {
  const match = await getMatch(matchId);
  if (!match) return 'I can’t determine that from the available match data.';
  const balls = (await getAllBalls(matchId)).filter((b) => b.innings === match.innings),
    stats = playerStats(balls),
    score = scoreSummary(match),
    q = question.toLowerCase();
  let facts, deterministic;
  if (/top scor|most runs|highest scor/.test(q)) {
    const top = stats.batters[0];
    if (top) {
      facts = { batter: top.name, runs: top.runs };
      deterministic = `${top.name} is the top scorer with ${top.runs} runs.`;
    }
  } else if (/how many six|number of six|sixes/.test(q)) {
    const sixes = balls.filter((b) => b.runs === 6).length;
    facts = { sixes };
    deterministic = `${sixes} six${sixes === 1 ? '' : 'es'} have been hit in this innings.`;
  } else if (/how many four|number of four|fours|boundar/.test(q)) {
    const fours = balls.filter((b) => b.runs === 4).length;
    facts = { fours };
    deterministic = `${fours} fours have been hit in this innings.`;
  } else if (/wicket/.test(q)) {
    facts = { wickets: score.wickets };
    deterministic = `${score.wickets} wickets have fallen.`;
  } else if (/run rate|scoring rate|current rate/.test(q)) {
    facts = { runRate: score.runRate, runs: score.score, legalOvers: score.overs };
    deterministic = `${match.battingTeam} are scoring at ${score.runRate} runs per over.`;
  } else if (/current score|score now|scorecard|score and/.test(q)) {
    facts = {
      team: match.battingTeam,
      runs: score.score,
      wickets: score.wickets,
      overs: score.overs,
      runRate: score.runRate,
    };
    deterministic = `${match.battingTeam} are ${score.score}/${score.wickets} after ${score.overs} overs, run rate ${score.runRate}.`;
  } else if (/who.*bowl|bowling/.test(q)) {
    const currentName = balls.at(-1)?.bowler,
      current = stats.bowlers.find((x) => x.name === currentName);
    if (current) {
      facts = {
        bowler: current.name,
        overs: current.overs,
        wickets: current.wickets,
        economy: current.economy,
      };
      deterministic = `${current.name} is the latest recorded bowler with ${current.wickets} wicket${current.wickets === 1 ? '' : 's'}.`;
    }
  } else if (/strike rate/.test(q)) {
    const top = [...stats.batters].sort((a, b) => Number(b.strikeRate) - Number(a.strikeRate))[0];
    if (top) {
      facts = { batter: top.name, strikeRate: top.strikeRate, runs: top.runs, balls: top.balls };
      deterministic = `${top.name} has the highest recorded strike rate at ${top.strikeRate}.`;
    }
  } else if (/last over/.test(q)) {
    const current = score.legalBalls ? Math.ceil(score.legalBalls / 6) : 1,
      over = Math.max(1, current - 1),
      last = balls.filter((b) => b.over === over);
    if (last.length) {
      facts = {
        over,
        deliveries: last.map((b) => ({
          ball: b.ball,
          runs: b.totalRuns,
          wicket: b.wicket,
          extras: b.extras,
        })),
      };
      const runs = last.reduce((a, b) => a + b.totalRuns, 0),
        w = last.filter((b) => b.wicket).length;
      deterministic = `Over ${over}: ${runs} runs${w ? ` and ${w} wicket${w === 1 ? '' : 's'}` : ''}.`;
    }
  }
  if (!facts)
    return 'I can’t determine that from the available match data. Ask about the score, run rate, top scorer, wickets, boundaries, bowling or the last over.';
  return groundedAnswer(question, facts, deterministic);
}
