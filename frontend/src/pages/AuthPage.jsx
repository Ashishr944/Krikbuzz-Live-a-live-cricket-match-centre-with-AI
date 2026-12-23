import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage({ mode = 'login', modal = false, onClose, onSuccess }) {
  const [signup, setSignup] = useState(mode === 'signup'),
    [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const { signIn, signUp } = useAuth(),
    navigate = useNavigate();
  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (signup) await signUp(name, email, password);
      else await signIn(email, password);
      if (onSuccess) onSuccess();
      else if (modal) onClose?.();
      else navigate('/match/demo', { replace: true });
    } catch (e) {
      setError(e.response?.data?.error || 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  }
  const form = (
    <div className="auth-dialog">
      <button
        className="auth-close"
        onClick={() => (modal ? onClose?.() : navigate('/'))}
        aria-label="Close"
      >
        <X size={18} />
      </button>
      <Link className="brand auth-brand" to="/">
        <span className="brand-symbol">k</span>
        <span className="brand-name">
          krikbuzz<span>LIVE</span>
        </span>
      </Link>
      <div className="auth-pitch">
        <span className="auth-icon">
          <Sparkles size={17} />
        </span>
        <h2>{signup ? 'Join the stands.' : 'Good to have you back.'}</h2>
        <p>
          {signup
            ? 'Make your call, cheer your team, and be part of the match.'
            : 'Sign in to make predictions and join the conversation.'}
        </p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {signup && (
          <label>
            Your name
            <div className="field-wrap">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="How should we call you?"
                autoComplete="name"
                maxLength={80}
                required
              />
              <span>01</span>
            </div>
          </label>
        )}
        <label>
          Email
          <div className="field-wrap">
            <Mail size={16} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
            <span>02</span>
          </div>
        </label>
        <label>
          Password
          <div className="field-wrap">
            <LockKeyhole size={16} />
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={8}
              required
            />
            <button
              type="button"
              className="show-password"
              onClick={() => setShow(!show)}
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="auth-submit" disabled={busy}>
          {busy ? 'One moment…' : signup ? 'Create account' : 'Sign in'} <ArrowRight size={16} />
        </button>
      </form>
      <div className="auth-switch">
        <span>{signup ? 'Already have an account?' : 'New to Krikbuzz?'}</span>
        <button
          onClick={() => {
            setSignup(!signup);
            setError('');
          }}
        >
          {signup ? 'Sign in' : 'Create an account'}
        </button>
      </div>
      <div className="auth-safe">
        <ShieldCheck size={14} /> Your account, your calls. Always.
      </div>
    </div>
  );
  return modal ? (
    <div className="auth-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      {form}
    </div>
  ) : (
    <main className="auth-page">
      <div className="auth-backdrop">
        <span>K</span>
        <span>THE MATCH IS ON</span>
      </div>
      {form}
      <Link className="back-home" to="/">
        <ArrowLeft size={14} /> Back to the match
      </Link>
    </main>
  );
}
