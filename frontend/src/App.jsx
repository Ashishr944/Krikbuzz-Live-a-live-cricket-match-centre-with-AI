import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { useState } from 'react';
import { HomePage } from './pages/HomePage.jsx';
import { MatchPage } from './pages/MatchPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Navbar } from './components/Navbar.jsx';

export default function App() {
  const { user } = useAuth(),
    location = useLocation(),
    navigate = useNavigate(),
    [open, setOpen] = useState(false);
  function goAuth() {
    setOpen(true);
  }
  return (
    <div className="site-frame">
      <Navbar onAuth={goAuth} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/match/:id" element={<MatchPage onAuth={goAuth} />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={location.state?.from || '/match/demo'} replace />
            ) : (
              <AuthPage mode="login" />
            )
          }
        />
        <Route
          path="/signup"
          element={user ? <Navigate to="/match/demo" replace /> : <AuthPage mode="signup" />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {open && (
        <AuthPage
          mode="login"
          modal
          onClose={() => setOpen(false)}
          onSuccess={() => {
            setOpen(false);
            if (location.pathname === '/') navigate('/match/demo');
          }}
        />
      )}
    </div>
  );
}
