import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  CircleUserRound,
  Menu,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export function Navbar({ onAuth }) {
  const { user, signOut } = useAuth(),
    [menu, setMenu] = useState(false);
  return (
    <>
      <header className="nav-wrap">
        <Link className="brand" to="/" aria-label="Krikbuzz Live home">
          <span className="brand-symbol">k</span>
          <span className="brand-name">
            krikbuzz<span>LIVE</span>
          </span>
        </Link>
        <nav className="nav-links">
          <NavLink to="/">Matches</NavLink>
          <a href="/match/demo#match-centre">Scores</a>
          <a href="/match/demo#fan-zone">Fan zone</a>
        </nav>
        <div className="nav-actions">
          <span className="nav-live">
            <i /> LIVE NOW
          </span>
          {user ? (
            <div className="user-menu">
              <span className="user-avatar">{user.name[0]}</span>
              <span className="user-name">{user.name}</span>
              <button className="plain-icon" onClick={signOut} aria-label="Sign out">
                <ChevronDown size={15} />
              </button>
            </div>
          ) : (
            <button className="signin" onClick={onAuth}>
              <CircleUserRound size={16} /> Sign in
            </button>
          )}
          <button
            className="mobile-menu"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? 'Close menu' : 'Open menu'}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {menu && (
        <div className="mobile-nav">
          <Link onClick={() => setMenu(false)} to="/">
            Matches
          </Link>
          <Link onClick={() => setMenu(false)} to="/match/demo">
            Live centre
          </Link>
          <a href="/match/demo#fan-zone" onClick={() => setMenu(false)}>
            Fan zone
          </a>
          {!user && (
            <button
              onClick={() => {
                setMenu(false);
                onAuth();
              }}
            >
              Sign in
            </button>
          )}
        </div>
      )}
    </>
  );
}
