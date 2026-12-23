import { createContext, useContext, useMemo, useState } from 'react';
import api from '../services/api.js';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('krikbuzz-user') || 'null');
    } catch {
      return null;
    }
  });
  async function signIn(email, password) {
    const { data } = await api.post('/api/auth/login', { email, password });
    localStorage.setItem('krikbuzz-token', data.token);
    localStorage.setItem('krikbuzz-user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }
  async function signUp(name, email, password) {
    const { data } = await api.post('/api/auth/signup', { name, email, password });
    localStorage.setItem('krikbuzz-token', data.token);
    localStorage.setItem('krikbuzz-user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }
  function signOut() {
    localStorage.removeItem('krikbuzz-token');
    localStorage.removeItem('krikbuzz-user');
    setUser(null);
  }
  const value = useMemo(() => ({ user, signIn, signUp, signOut }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
