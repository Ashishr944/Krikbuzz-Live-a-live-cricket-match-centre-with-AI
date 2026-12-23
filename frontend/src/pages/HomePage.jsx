import { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Clock3,
  Flame,
  Globe2,
  MoveRight,
  Newspaper,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api.js';
import { MatchCard } from '../components/MatchCard.jsx';

const fade = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};
export function HomePage() {
  const [match, setMatch] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .get('/api/matches')
        .then((r) => {
          if (alive) setMatch(r.data.find((x) => x.matchId === 'demo') || r.data[0]);
        })
        .catch(() => alive && setError('Live demo is reconnecting. Refresh to try again.'));
    load();
    const t = setInterval(load, 6000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="hero-copy">
          <div className="overline">
            <span className="live-spark" />
            <span>CRICKET, CONNECTED</span>
            <span className="overline-rule" />{' '}
            <span className="soft-overline">THE GAME NEVER STOPS</span>
          </div>
          <h1>
            Every ball.
            <br />
            <span>Every moment.</span>
          </h1>
          <p>
            Your front-row seat to the game. Live scores, the buzz of the stands, and a little help
            calling the next over.
          </p>
          <a href="#live-matches" className="hero-button">
            Catch the live action <ArrowRight size={17} />
          </a>
          <div className="hero-proof">
            <div className="proof-faces">
              <span>R</span>
              <span>A</span>
              <span>S</span>
              <span>+</span>
            </div>
            <span>
              <b>For the fans</b>
              <small>Made for every last over</small>
            </span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-ball">
            <span>K</span>
          </div>
          <span className="art-stitch stitch-a" />
          <span className="art-stitch stitch-b" />
          <span className="art-spark spark-one">✳</span>
          <span className="art-spark spark-two">✳</span>
          <div className="art-stat">
            <span className="art-stat-dot" /> LIVE FEED <b>02.4s</b>
            <small>between deliveries</small>
          </div>
          <div className="art-caption">
            THE SOUND
            <br />
            OF THE GAME
          </div>
        </div>
        <div className="hero-scroll">
          <span /> SCROLL TO THE MATCH
        </div>
      </section>
      <section className="live-section" id="live-matches">
        <div className="section-kicker">
          <span>01 / THE LIVE CENTRE</span>
          <span className="section-kicker-line" />
        </div>
        <div className="section-heading">
          <div>
            <h2>
              One match. <i>All the action.</i>
            </h2>
            <p>The demo match keeps moving. Pull up a chair.</p>
          </div>
          <a className="subtle-link" href="/match/demo">
            Open match centre <ArrowUpRight size={15} />
          </a>
        </div>
        {error && <div className="inline-error">{error}</div>}
        {!match ? (
          <div className="match-skeleton">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <MatchCard match={match} featured />
        )}
        <div className="home-stats">
          <div className="home-stat">
            <span className="stat-icon">
              <Zap size={16} />
            </span>
            <div>
              <b>Every delivery</b>
              <small>Sequenced, stored, replayed</small>
            </div>
          </div>
          <div className="stat-divider" />
          <div className="home-stat">
            <span className="stat-icon gold-stat">
              <Target size={16} />
            </span>
            <div>
              <b>Your call, your points</b>
              <small>Back your cricket instinct</small>
            </div>
          </div>
          <div className="stat-divider" />
          <div className="home-stat">
            <span className="stat-icon purple-stat">
              <Sparkles size={16} />
            </span>
            <div>
              <b>In the know</b>
              <small>Answers from the scorecard</small>
            </div>
          </div>
        </div>
      </section>
      <section className="home-two-grid">
        <div className="insight-card">
          <div className="section-kicker">
            <span>02 / MATCH INSIGHT</span>
            <span className="section-kicker-line" />
          </div>
          <div className="insight-visual">
            <div className="insight-head">
              <div>
                <span className="insight-icon">
                  <Sparkles size={15} />
                </span>
                <div>
                  <b>THE MATCH, IN A MOMENT</b>
                  <small>AI insight · Grounded in live data</small>
                </div>
              </div>
              <span className="insight-live">
                <i /> LIVE
              </span>
            </div>
            <div className="insight-body">
              <h3>
                One ball at a time.
                <br />
                <em>The story keeps changing.</em>
              </h3>
              <p>
                Follow each delivery as it lands. Ask what happened, check the numbers, then make
                your call for the next over.
              </p>
              <a href="/match/demo#ask-match">
                Ask about the match <ArrowUpRight size={15} />
              </a>
            </div>
            <div className="insight-decoration">✳</div>
            <div className="insight-bottom">
              <span>
                <i /> DATA-LED. BALL-BY-BALL.
              </span>
              <span>01 — 20 OVERS</span>
            </div>
          </div>
        </div>
        <div className="stand-card">
          <div className="section-kicker">
            <span>03 / FROM THE STANDS</span>
            <span className="section-kicker-line" />
          </div>
          <div className="stands-content">
            <span className="stand-mark">
              <Globe2 size={20} />
            </span>
            <span className="stand-index">FAN ZONE · OPEN ALL INNINGS</span>
            <h3>
              Different cities.
              <br />
              <i>Same heartbeat.</i>
            </h3>
            <p>
              Call the shot, celebrate the boundary, and keep the conversation kind. The stands are
              yours.
            </p>
            <a href="/match/demo#fan-zone" className="stands-link">
              Join the conversation <ArrowRight size={15} />
            </a>
            <div className="stand-decoration">
              <span>IND</span>
              <span>·</span>
              <span>AUS</span>
            </div>
          </div>
        </div>
      </section>
      <section className="closing-strip">
        <div>
          <span className="closing-symbol">k</span>
          <span>THE MATCH IS ALWAYS ON.</span>
        </div>
        <a href="/match/demo">
          Find your place in the stands <ArrowUpRight size={15} />
        </a>
      </section>
      <footer className="site-footer">
        <a className="brand footer-brand" href="/">
          <span className="brand-symbol">k</span>
          <span className="brand-name">
            krikbuzz<span>LIVE</span>
          </span>
        </a>
        <span>Every ball. Every moment.</span>
        <span>Demo match · Simulated for this experience</span>
      </footer>
    </main>
  );
}
