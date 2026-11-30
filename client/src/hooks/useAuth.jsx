import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('finbridge_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('finbridge_token');
    if (token && !user) {
      setLoading(true);
      api
        .get('/auth/me')
        .then((res) => {
          setUser(res.data.user);
          localStorage.setItem('finbridge_user', JSON.stringify(res.data.user));
        })
        .catch(() => {
          localStorage.removeItem('finbridge_token');
          localStorage.removeItem('finbridge_user');
        })
        .finally(() => setLoading(false));
    }
  }, [user]);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('finbridge_token', res.data.token);
    localStorage.setItem('finbridge_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  }

  async function register(name, email, password) {
    const res = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('finbridge_token', res.data.token);
    localStorage.setItem('finbridge_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  }

  function logout() {
    localStorage.removeItem('finbridge_token');
    localStorage.removeItem('finbridge_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
