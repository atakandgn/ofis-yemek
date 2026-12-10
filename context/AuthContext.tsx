import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, AuthState } from '../types';
import { API_BASE_URL } from '../constants';

const API_URL = API_BASE_URL;

interface AuthContextType extends AuthState {
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<string>;
  logout: () => void;
  completeProfile: (name: string, surname: string) => Promise<void>;
  updateProfile: (token: string, user: User) => void;
  /** Oturum kontrolü sırasında sunucuya ulaşılamıyorsa true; arka planda tekrar denenir. */
  serverUnreachable: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: localStorage.getItem('token'),
    isAuthenticated: false,
    loading: true
  });

  const [serverUnreachable, setServerUnreachable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const checkAuth = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setState(prev => ({ ...prev, loading: false }));
        return;
      }
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (cancelled) return;

        if (response.ok) {
          const user = await response.json();
          setServerUnreachable(false);
          setState({ user, token, isAuthenticated: true, loading: false });
        } else if (response.status === 401 || response.status === 404) {
          // Token geçersiz/süresi dolmuş ya da kullanıcı silinmiş: oturumu kapat.
          localStorage.removeItem('token');
          setServerUnreachable(false);
          setState({ user: null, token: null, isAuthenticated: false, loading: false });
        } else {
          throw new Error(`Beklenmeyen yanıt: ${response.status}`);
        }
      } catch {
        // Sunucu yeniden başlıyor ya da ağ kopuk: token'ı silme, tekrar dene.
        if (cancelled) return;
        setServerUnreachable(true);
        retryTimer = setTimeout(checkAuth, 5000);
      }
    };

    checkAuth();
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const login = async (username: string, password: string) => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Giriş başarısız');
    }

    localStorage.setItem('token', data.token);
    setState({
      user: data.user,
      token: data.token,
      isAuthenticated: true,
      loading: false
    });
  };

  const register = async (username: string, password: string): Promise<string> => {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Kayıt başarısız');
    }

    return data.message;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      loading: false
    });
  };

  const completeProfile = async (name: string, surname: string) => {
    const token = state.token;
    if (!token) throw new Error('Oturum bulunamadı');

    const response = await fetch(`${API_URL}/auth/profile/identity`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ name, surname })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Profil bilgileri kaydedilemedi');
    }
    setState(prev => ({ ...prev, user: data.user, isAuthenticated: true }));
  };

  const updateProfile = (newToken: string, updatedUser: User) => {
    localStorage.setItem('token', newToken);
    setState({
      user: updatedUser,
      token: newToken,
      isAuthenticated: true,
      loading: false
    });
  };

  return (
    <AuthContext.Provider value={{ ...state, serverUnreachable, login, register, logout, completeProfile, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};
