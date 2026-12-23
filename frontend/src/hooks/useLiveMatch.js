import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';

export function useLiveMatch(matchId = 'demo') {
  const [match, setMatch] = useState(null),
    [balls, setBalls] = useState([]),
    [connected, setConnected] = useState(false),
    [error, setError] = useState(''),
    [event, setEvent] = useState(null);
  const seq = useRef(Number(localStorage.getItem(`krikbuzz-seq-${matchId}`) || 0)),
    socket = useRef(null),
    retry = useRef(500),
    timer = useRef(null);
  const load = useCallback(async () => {
    try {
      const [mr, br] = await Promise.all([
        api.get(`/api/matches/${matchId}`),
        api.get(`/api/matches/${matchId}/balls?since=${Math.max(0, seq.current - 7)}&limit=20`),
      ]);
      setMatch(mr.data);
      setBalls(br.data.balls.slice(-8).reverse());
      if (br.data.balls.length) {
        seq.current = Math.max(seq.current, ...br.data.balls.map((b) => b.seq));
        localStorage.setItem(`krikbuzz-seq-${matchId}`, String(seq.current));
      }
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load the live match.');
    }
  }, [matchId]);
  useEffect(() => {
    let alive = true;
    load();
    const connect = () => {
      if (!alive) return;
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:',
        base = import.meta.env.VITE_WS_URL || `${scheme}//${location.host}`;
      const ws = new WebSocket(
        `${base}/ws?matchId=${encodeURIComponent(matchId)}&since=${seq.current}`,
      );
      socket.current = ws;
      ws.onopen = () => {
        setConnected(true);
        retry.current = 500;
        api
          .get(`/api/matches/${matchId}`)
          .then((r) => {
            if (alive) setMatch(r.data);
          })
          .catch(() => {});
      };
      ws.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data);
          if (m.type === 'ball') {
            if (m.seq <= seq.current) return;
            seq.current = m.seq;
            localStorage.setItem(`krikbuzz-seq-${matchId}`, String(m.seq));
            setBalls((prev) => [m, ...prev].slice(0, 8));
            if (m.matchState) setMatch(m.matchState);
          } else if (m.type === 'commentary') {
            setBalls((prev) =>
              prev.map((b) => (b.seq === m.seq ? { ...b, commentary: m.commentary } : b)),
            );
          } else if (m.type === 'chat' || m.type === 'leaderboard' || m.type === 'inningsEnd') {
            setEvent({ ...m, receivedAt: Date.now() });
          }
        } catch {}
      };
      ws.onclose = () => {
        if (!alive) return;
        setConnected(false);
        timer.current = setTimeout(connect, retry.current);
        retry.current = Math.min(retry.current * 1.8, 15000);
      };
      ws.onerror = () => ws.close();
    };
    const boot = setTimeout(connect, 200);
    return () => {
      alive = false;
      clearTimeout(boot);
      clearTimeout(timer.current);
      socket.current?.close();
    };
  }, [matchId, load]);
  return { match, balls, connected, error, event, reload: load };
}
