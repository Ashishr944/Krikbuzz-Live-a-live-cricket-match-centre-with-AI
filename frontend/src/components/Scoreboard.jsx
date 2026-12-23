import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, MapPin, Radio, Sparkles, Trophy } from 'lucide-react';
export function Scoreboard({ match, connected }) {
  const reduce = useReducedMotion(),
    s = match?.score || {},
    team = match?.battingTeam || 'India';
  const abbr = team === 'India' ? 'IND' : 'AUS';
  return (
    <section className="scoreboard" aria-label="Live score">
      <div className="scoreboard-bg">K</div>
      <div className="scoreboard-top">
        <div className="score-context">
          <span className="match-type">
            <Trophy size={13} /> INDIA TOUR OF AUSTRALIA <b>·</b> 1ST T20I
          </span>
          <span className="live-now">
            <i className={connected ? 'pulse-dot' : 'pulse-dot offline'} />
            {connected ? 'LIVE' : 'RECONNECTING'}
          </span>
        </div>
        <span className="score-demo">
          <Radio size={12} /> SIMULATED DEMO MATCH
        </span>
      </div>
      <div className="score-main">
        <div className="score-teamline">
          <span className={`team-badge large ${abbr === 'IND' ? 'india-badge' : 'aus-badge'}`}>
            {abbr}
          </span>
          <div className="score-team-meta">
            <strong>{team.toUpperCase()}</strong>
            <span>{match?.innings % 2 === 1 ? '1ST' : '2ND'} INNINGS</span>
          </div>
        </div>
        <div className="score-value">
          <motion.strong
            key={`${s.runs}-${s.wickets}`}
            initial={reduce ? false : { opacity: 0.65, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {s.runs ?? 0}
            <em>/</em>
            {s.wickets ?? 0}
          </motion.strong>
          <span>({s.overs ?? '0.0'} OVERS)</span>
        </div>
        <div className="score-rate">
          <span>{s.requiredRunRate ? 'RUN RATE · REQ' : 'RUN RATE'}</span>
          <strong>{s.runRate ?? '0.00'}</strong>
          {s.requiredRunRate && <small>REQ {s.requiredRunRate}</small>}
        </div>
      </div>
      <div className="score-foot">
        <div className="score-status">
          <span className="status-icon">
            <Sparkles size={15} />
          </span>
          <div>
            <strong>{team} are batting</strong>
            <span>
              {match?.innings % 2 === 1
                ? 'Australia won the toss and elected to field.'
                : `${match?.bowlingTeam} posted ${Math.max(0, (match?.target || 1) - 1)} runs.`}
            </span>
          </div>
        </div>
        <div className="ground">
          <MapPin size={15} />
          <div>
            <strong>Wankhede Stadium</strong>
            <span>Mumbai, India</span>
          </div>
        </div>
      </div>
    </section>
  );
}
