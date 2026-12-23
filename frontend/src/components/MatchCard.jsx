import { ArrowUpRight, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
export function MatchCard({ match, featured = false }) {
  const s = match?.score || {};
  return (
    <Link
      className={`match-card ${featured ? 'match-card-featured' : ''}`}
      to={`/match/${match?.matchId || 'demo'}`}
    >
      <div className="mc-top">
        <span className="live-label">
          <i /> LIVE · SIMULATED DEMO
        </span>
        <span className="mc-format">
          T20I <span>·</span> 1ST MATCH
        </span>
      </div>
      <div className="mc-versus">
        <div className="mc-team">
          <span className="team-badge india-badge">IN</span>
          <div>
            <b>IND</b>
            <small>India</small>
          </div>
        </div>
        <div className="mc-score">
          <strong>
            {s.runs ?? '—'}
            <em>/</em>
            {s.wickets ?? '—'}
          </strong>
          <small>
            {s.overs ?? '0.0'} ov <span>·</span> RR {s.runRate ?? '0.00'}
          </small>
        </div>
        <span className="versus">VS</span>
        <div className="mc-team away">
          <span className="team-badge aus-badge">AU</span>
          <div>
            <b>AUS</b>
            <small>Australia</small>
          </div>
        </div>
      </div>
      <div className="mc-bottom">
        <span>
          Wankhede Stadium <span className="middot">·</span> Mumbai
        </span>
        <span className="mc-cta">
          View match <ArrowUpRight size={15} />
        </span>
      </div>
    </Link>
  );
}
