import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Info,
  MessageCircle,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLiveMatch } from '../hooks/useLiveMatch.js';
import { Scoreboard } from '../components/Scoreboard.jsx';

const buckets = [
  { id: '0-5', top: '0—5', desc: 'Quiet over' },
  { id: '6-10', top: '6—10', desc: 'Building nicely' },
  { id: '11+', top: '11+', desc: 'Big over' },
];
const formatTime = (x) => {
  if (!x) return 'now';
  const sec = Math.max(0, Math.floor((Date.now() - new Date(x).getTime()) / 1000));
  return sec < 45 ? 'just now' : `${Math.floor(sec / 60) || 1}m ago`;
};
function BallOutcome({ ball }) {
  const extra = Object.keys(ball.extras || {})[0],
    label = ball.wicket
      ? 'W'
      : extra === 'wide'
        ? 'WD'
        : extra === 'noBall'
          ? 'NB'
          : extra === 'bye'
            ? 'B'
            : extra === 'legBye'
              ? 'LB'
              : String(ball.totalRuns);
  const kind = ball.wicket
    ? 'wicket'
    : ball.totalRuns >= 4
      ? 'boundary'
      : ball.totalRuns === 0
        ? 'dot'
        : '';
  return <span className={`ball-outcome ${kind}`}>{label}</span>;
}
function LoadingCard() {
  return (
    <div className="loading-panel">
      <i />
      <i />
      <i />
      <span>Loading the live scorecard</span>
    </div>
  );
}
function Predictions({ match, onAuth }) {
  const { user } = useAuth(),
    [selected, setSelected] = useState('6-10'),
    [history, setHistory] = useState([]),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const nextOver = match ? match.currentOver + (match.currentOverStarted ? 1 : 0) : 1,
    existing = history.find((x) => x.innings === match?.innings && x.over === nextOver);
  useEffect(() => {
    if (user)
      api
        .get('/api/matches/demo/predictions')
        .then((r) => setHistory(r.data.predictions))
        .catch(() => {});
    else setHistory([]);
  }, [user]);
  async function submit() {
    if (!user) return onAuth();
    setBusy(true);
    setNotice('');
    try {
      await api.post('/api/matches/demo/predictions', {
        innings: match.innings,
        over: nextOver,
        bucket: selected,
      });
      setHistory(await api.get('/api/matches/demo/predictions').then((r) => r.data.predictions));
      setNotice(`Prediction locked for over ${nextOver}.`);
    } catch (e) {
      setNotice(e.response?.data?.error || 'Could not save that prediction.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel prediction-panel" id="predictions">
      <div className="panel-heading">
        <span className="panel-icon gold">
          <TargetIcon />
        </span>
        <div>
          <h3>Call the over</h3>
          <p>How many runs in over {nextOver}?</p>
        </div>
        <span className="prediction-lock">
          <span className="live-dot" /> {existing ? 'LOCKED' : 'OPEN'}
        </span>
      </div>
      <div className="prediction-options">
        {buckets.map((b) => (
          <button
            key={b.id}
            disabled={!!existing || busy}
            className={`bucket-choice ${selected === b.id ? 'selected' : ''} ${existing?.bucket === b.id ? 'locked-choice' : ''}`}
            onClick={() => setSelected(b.id)}
          >
            <strong>{b.top}</strong>
            <small>{b.desc}</small>
            {existing?.bucket === b.id && <Check size={14} />}
          </button>
        ))}
      </div>
      <button
        className="prediction-submit"
        disabled={!!existing || busy || !match}
        onClick={submit}
      >
        {busy ? 'Locking your call…' : existing ? 'Prediction locked' : 'Lock prediction'}{' '}
        {!existing && <ArrowRight size={16} />}
      </button>
      {notice && (
        <div
          className={`prediction-note ${notice.includes('locked') ? 'success' : ''}`}
          role="status"
        >
          {notice}
        </div>
      )}
      <div className="panel-foot">
        <span>
          <Sparkles size={12} /> 10 points right · 3 points adjacent
        </span>
        <span>Locks at first ball</span>
      </div>
      {history.length > 0 && (
        <details className="prediction-history">
          <summary>
            Prediction history <ChevronRight size={13} />
          </summary>
          <div>
            {history
              .slice(-4)
              .reverse()
              .map((p) => (
                <span key={p._id || `${p.innings}-${p.over}`}>
                  Inn {p.innings} · Ov {p.over}: <b>{p.bucket}</b> ·{' '}
                  {p.status === 'scored' ? `${p.points} pts` : 'open'}
                </span>
              ))}
          </div>
        </details>
      )}
    </section>
  );
}
function TargetIcon() {
  return <span className="target-glyph">◎</span>;
}
function Leaderboard({ event }) {
  const { user } = useAuth(),
    [rows, setRows] = useState([]),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    api
      .get('/api/matches/demo/leaderboard')
      .then((r) => {
        if (alive) {
          setRows(r.data);
          setError('');
        }
      })
      .catch(() => alive && setError('Leaderboard unavailable.'));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (event?.type === 'leaderboard' && Array.isArray(event.rows)) {
      setRows(event.rows);
      setError('');
    }
  }, [event]);
  return (
    <section className="panel leaderboard-panel">
      <div className="panel-heading">
        <span className="panel-icon violet">
          <Trophy size={17} />
        </span>
        <div>
          <h3>Fan leaderboard</h3>
          <p>Cricket instincts, on the board.</p>
        </div>
        <button
          className="panel-more"
          aria-label="Refresh leaderboard"
          onClick={() =>
            api
              .get('/api/matches/demo/leaderboard')
              .then((r) => setRows(r.data))
              .catch(() => setError('Leaderboard unavailable.'))
          }
        >
          <Activity size={16} />
        </button>
      </div>
      <div className="leaderboard-head">
        <span>RANK · FAN</span>
        <span>POINTS</span>
      </div>
      {error ? (
        <div className="panel-empty">
          <Info size={15} />
          {error}
        </div>
      ) : rows.length === 0 ? (
        <div className="panel-empty">
          <Star size={15} /> First call wins. Make a prediction to join.
        </div>
      ) : (
        <div className="leaderboard-list">
          {rows.slice(0, 5).map((r, i) => (
            <div
              className={`leader-row ${String(user?.id) === String(r.userId) ? 'my-rank' : ''}`}
              key={r.userId}
            >
              <span className={`rank-num rank-${i + 1}`}>{String(i + 1).padStart(2, '0')}</span>
              <span className="rank-avatar">{r.name?.[0]?.toUpperCase() || 'F'}</span>
              <span className="rank-fan">
                <b>{r.name}</b>
                <small>
                  {r.correct} correct · {r.accuracy}%
                </small>
              </span>
              <span className="rank-score">
                {r.points}
                <small>pts</small>
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="leader-footer">
        <span>
          <span className="green-mini" /> UPDATING LIVE
        </span>
        <span>
          THIS MATCH <ArrowUpRight size={12} />
        </span>
      </div>
    </section>
  );
}
function ChatPanel({ event, onAuth }) {
  const { user } = useAuth(),
    [messages, setMessages] = useState([]),
    [text, setText] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    end = useRef(null);
  useEffect(() => {
    api
      .get('/api/matches/demo/chat')
      .then((r) => setMessages(r.data.messages))
      .catch(() => setError('Chat is temporarily unavailable.'));
  }, []);
  useEffect(() => {
    if (event?.type === 'chat' && event.message?.matchId === 'demo')
      setMessages((prev) =>
        prev.some((x) => String(x.id || x._id) === String(event.message.id))
          ? prev
          : [...prev, event.message].slice(-40),
      );
  }, [event]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    if (!user) return onAuth();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/matches/demo/chat', { text: text.trim() });
      setText('');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not send that message.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel chat-panel" id="fan-zone">
      <div className="panel-heading">
        <span className="panel-icon blue">
          <MessageCircle size={17} />
        </span>
        <div>
          <h3>From the stands</h3>
          <p>Keep it cricket. Keep it kind.</p>
        </div>
        <span className="chat-online">
          <i /> LIVE
        </span>
      </div>
      <div className="chat-stream" aria-live="polite" aria-label="Fan messages">
        {messages.length === 0 ? (
          <div className="panel-empty">{error || 'First one in the stands. Say hello.'}</div>
        ) : (
          messages.slice(-24).map((m) => (
            <div className="chat-item" key={m.id || m._id}>
              <span className="chat-face">{(m.name || m.username || 'F')[0].toUpperCase()}</span>
              <div className="chat-content">
                <div>
                  <b>{m.name || m.username}</b>
                  <time>{formatTime(m.timestamp || m.createdAt)}</time>
                </div>
                <p>{m.text}</p>
              </div>
            </div>
          ))
        )}
        <span ref={end} />
      </div>
      {error && (
        <div className="chat-error" role="alert">
          {error}
        </div>
      )}
      <form className="chat-compose" onSubmit={send}>
        <input
          aria-label="Your fan message"
          placeholder={user ? 'Say something to the fans…' : 'Sign in to join the chat'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(e);
            }
          }}
        />
        <span className="char-count">{text.length}/300</span>
        <button disabled={busy || !text.trim()} aria-label="Send message">
          <Send size={15} />
        </button>
      </form>
      <div className="chat-foot">
        <span>5 messages / 10 seconds</span>
        <span>
          Enter to send <kbd>↵</kbd>
        </span>
      </div>
    </section>
  );
}
function AskMatch() {
  const [q, setQ] = useState(''),
    [answer, setAnswer] = useState(''),
    [busy, setBusy] = useState(false),
    [listening, setListening] = useState(false),
    [err, setErr] = useState('');
  const suggestions = [
    'Who is the top scorer?',
    'How many wickets have fallen?',
    'What is the current run rate?',
  ];
  async function ask(value = q) {
    if (!value.trim()) return;
    setBusy(true);
    setErr('');
    setAnswer('');
    try {
      const { data } = await api.post('/api/matches/demo/ask', { question: value.trim() });
      setAnswer(data.answer);
    } catch (e) {
      setErr(e.response?.data?.error || 'Could not get an answer.');
    } finally {
      setBusy(false);
    }
  }
  function voice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setErr('Voice input is not supported in this browser.');
    const recognition = new SR();
    recognition.lang = 'en-IN';
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      setErr('Could not hear that. Try again.');
    };
    recognition.onresult = (e) => {
      const value = e.results[0][0].transcript;
      setQ(value);
      ask(value);
    };
    recognition.start();
  }
  return (
    <section className="ask-card" id="ask-match">
      <div className="ask-card-top">
        <div className="ask-title">
          <span className="ask-spark">
            <Sparkles size={18} />
          </span>
          <div>
            <h3>Ask the match</h3>
            <p>Answers from the live scorecard.</p>
          </div>
        </div>
        <span className="ask-tag">AI ASSIST</span>
      </div>
      <div className="ask-questions">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => {
              setQ(s);
              ask(s);
            }}
          >
            {s}
            <ArrowUpRight size={12} />
          </button>
        ))}
      </div>
      {(answer || busy || err) && (
        <div className="ask-answer" aria-live="polite">
          {busy ? (
            <span className="typing">
              <i />
              <i />
              <i /> Looking at the scorecard
            </span>
          ) : err ? (
            <span className="ask-error">{err}</span>
          ) : (
            <>
              <span className="answer-mark">
                <Sparkles size={13} />
              </span>
              <p>{answer}</p>
            </>
          )}
        </div>
      )}
      <form
        className="ask-compose"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <input
          aria-label="Ask about the match"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask anything about this match…"
          maxLength={300}
        />
        <button
          type="button"
          onClick={voice}
          className={listening ? 'listening' : ''}
          aria-label="Ask by voice"
        >
          <Mic size={15} />
        </button>
        <button className="ask-send" disabled={busy || !q.trim()} aria-label="Send question">
          <ArrowRight size={16} />
        </button>
      </form>
      <div className="grounded-note">
        <span>
          <ShieldCheckIcon />
        </span>{' '}
        NUMBERS VERIFIED AGAINST THE SCORECARD
      </div>
    </section>
  );
}
function ShieldCheckIcon() {
  return <span className="shield-check">✓</span>;
}

export function MatchPage({ onAuth }) {
  const { id = 'demo' } = useParams(),
    { match, balls, connected, error, event, reload } = useLiveMatch(id),
    [tab, setTab] = useState('commentary'),
    [toast, setToast] = useState(''),
    [voiceActive, setVoiceActive] = useState(false);
  const { user } = useAuth();
  const currentBalls = useMemo(() => balls.slice(0, 6), [balls]),
    spokenSeq = useRef(0);
  useEffect(() => {
    if (!voiceActive || !('speechSynthesis' in window)) return;
    for (const ball of [...balls].sort((a, b) => a.seq - b.seq)) {
      if (ball.seq <= spokenSeq.current || !ball.commentary?.trim()) continue;
      spokenSeq.current = ball.seq;
      const utterance = new SpeechSynthesisUtterance(ball.commentary);
      utterance.lang = 'en-IN';
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    }
  }, [balls, voiceActive]);
  useEffect(
    () => () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    [],
  );
  function toggleVoice() {
    if (!('speechSynthesis' in window)) {
      setToast('Live voice commentary is not supported in this browser.');
      setTimeout(() => setToast(''), 3000);
      return;
    }
    if (voiceActive) {
      window.speechSynthesis.cancel();
      setVoiceActive(false);
      return;
    }
    spokenSeq.current = Math.max(0, (balls[0]?.seq || 0) - 1);
    setVoiceActive(true);
  }
  useEffect(() => {
    if (event?.type === 'inningsEnd') {
      setToast(`Innings complete · ${event.runs}/${event.wickets}`);
      const t = setTimeout(() => setToast(''), 3500);
      return () => clearTimeout(t);
    }
  }, [event]);
  if (error && !match)
    return (
      <main className="match-page">
        <div className="page-error">
          <Info size={18} />
          <h2>Couldn’t connect to the match</h2>
          <p>{error}</p>
          <button onClick={reload}>
            Try again <ArrowRight size={15} />
          </button>
        </div>
      </main>
    );
  return (
    <main className="match-page" id="match-centre">
      <div className="match-breadcrumb">
        <a href="/">Matches</a>
        <ChevronRight size={13} />
        <span>India tour of Australia</span>
        <ChevronRight size={13} />
        <b>1st T20I</b>
      </div>
      <div className="match-page-title">
        <div>
          <div className="match-eyebrow">
            <span className={connected ? 'pulse-dot' : 'pulse-dot offline'} /> MATCH CENTRE <i />{' '}
            {match?.status === 'live' ? 'LIVE DEMO' : 'SIMULATED DEMO'}
          </div>
          <h1>
            India <span>vs</span> Australia
          </h1>
          <p>
            Wankhede Stadium, Mumbai <i>·</i> T20 International
          </p>
        </div>
        <button
          className="share-match"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href);
              setToast('Match link copied');
              setTimeout(() => setToast(''), 2400);
            } catch {
              setToast(location.href);
            }
          }}
        >
          <ArrowUpRight size={15} /> Share match
        </button>
      </div>
      <div className="match-layout">
        <div className="match-main-col">
          {match ? <Scoreboard match={match} connected={connected} /> : <LoadingCard />}
          <section className="panel innings-stats">
            <div className="stats-head">
              <div>
                <h3>At the crease</h3>
                <p>Live batting and bowling figures</p>
              </div>
              <span className="stats-live">
                <i /> LIVE SCORECARD
              </span>
            </div>
            <div className="stats-tables">
              <div className="stats-table">
                <div className="stats-label">
                  <span>BATTING</span>
                  <span>R</span>
                  <span>B</span>
                  <span>4S</span>
                  <span>6S</span>
                  <span>SR</span>
                </div>
                {match?.batters?.slice(0, 3).map((p, i) => (
                  <div className="stats-row" key={p.name}>
                    <b>
                      {p.name}
                      {i === 0 && <span className="strike-star">*</span>}
                    </b>
                    <strong>{p.runs}</strong>
                    <span>{p.balls}</span>
                    <span>{p.fours}</span>
                    <span>{p.sixes}</span>
                    <span>{p.strikeRate}</span>
                  </div>
                )) || (
                  <div className="stats-empty">
                    Batting card will appear with the first delivery.
                  </div>
                )}
              </div>
              <div className="stats-table bowling-table">
                <div className="stats-label">
                  <span>BOWLING</span>
                  <span>O</span>
                  <span>R</span>
                  <span>W</span>
                  <span>ECON</span>
                </div>
                {match?.bowlers
                  ?.slice(-3)
                  .reverse()
                  .map((p, i) => (
                    <div className="stats-row" key={p.name}>
                      <b>
                        {p.name}
                        {i === 0 && <span className="strike-star">*</span>}
                      </b>
                      <span>{p.overs}</span>
                      <span>{p.runs}</span>
                      <strong>{p.wickets}</strong>
                      <span>{p.economy}</span>
                    </div>
                  )) || (
                  <div className="stats-empty">
                    Bowling figures will appear with the first delivery.
                  </div>
                )}
              </div>
            </div>
          </section>
          <section className="panel delivery-panel">
            <div className="panel-heading delivery-heading">
              <div className="delivery-title">
                <span className="panel-icon">
                  <Activity size={17} />
                </span>
                <div>
                  <h3>Ball-by-ball</h3>
                  <p>Every delivery, as it happens</p>
                </div>
              </div>
              <div className="delivery-controls">
                <div className="feed-tabs">
                  <button
                    className={tab === 'commentary' ? 'active' : ''}
                    onClick={() => setTab('commentary')}
                  >
                    Commentary
                  </button>
                  <button
                    className={tab === 'recent' ? 'active' : ''}
                    onClick={() => setTab('recent')}
                  >
                    Recent overs
                  </button>
                </div>
                <button
                  type="button"
                  className={`voice-toggle ${voiceActive ? 'is-active' : ''}`}
                  onClick={toggleVoice}
                  aria-pressed={voiceActive}
                  aria-label={
                    voiceActive ? 'Turn off live voice commentary' : 'Turn on live voice commentary'
                  }
                  title={
                    voiceActive ? 'Turn off live voice commentary' : 'Turn on live voice commentary'
                  }
                >
                  {voiceActive ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  <span>{voiceActive ? 'Voice on' : 'Voice'}</span>
                </button>
              </div>
            </div>
            {currentBalls.length === 0 ? (
              <div className="panel-empty feed-loading">
                <span className="loader-ring" />
                Waiting for the first ball…
              </div>
            ) : (
              <div className="delivery-list">
                {currentBalls.map((ball, i) => (
                  <motion.article
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="delivery-row"
                    key={ball.seq}
                  >
                    <div className="delivery-over">
                      {ball.over}.{ball.ball}
                    </div>
                    <BallOutcome ball={ball} />
                    <div className="delivery-description">
                      <div className="delivery-names">
                        {ball.batter} <span>to</span> {ball.bowler}
                      </div>
                      <p>
                        {tab === 'recent'
                          ? `${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}${ball.wicket ? ' · wicket' : ''}${Object.keys(ball.extras || {}).length ? ' · extra' : ''}`
                          : ball.commentary || 'Reading the delivery…'}
                      </p>
                    </div>
                    <time>{formatTime(ball.createdAt || ball.timestamp)}</time>
                  </motion.article>
                ))}
              </div>
            )}
            <div className="delivery-bottom">
              <span>
                <span className={connected ? 'green-mini' : 'offline-mini'} />{' '}
                {connected ? 'LIVE UPDATES ON' : 'RECONNECTING · REPLAY ENABLED'}
              </span>
              <span>SEQ {balls[0]?.seq || 0}</span>
            </div>
          </section>
          <Predictions match={match} onAuth={onAuth} />
        </div>
        <aside className="match-sidebar">
          <AskMatch />
          <Leaderboard event={event} />
          <ChatPanel event={event} onAuth={onAuth} />
        </aside>
      </div>
      <nav className="mobile-bottom-nav" aria-label="Match sections">
        <a href="#match-centre">
          <Activity size={16} />
          Score
        </a>
        <a href="#predictions">
          <TargetIcon />
          Predict
        </a>
        <a href="#ask-match">
          <Sparkles size={16} />
          Ask
        </a>
        <a href="#fan-zone">
          <MessageCircle size={16} />
          Fans
        </a>
      </nav>
      {toast && (
        <div className="live-toast" role="status">
          {toast}
        </div>
      )}
      <footer className="match-footer">
        <span>
          <b>krikbuzz</b> LIVE
        </span>
        <span>Every ball. Every moment.</span>
        <span>Simulated demonstration match</span>
      </footer>
    </main>
  );
}
