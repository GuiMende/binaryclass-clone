import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api, getToken, clearToken } from '../services/api';
import axios from 'axios';
import { getMembersAppUrl } from '../utils/membersApp';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasAccess: boolean;
  error: string | null;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  hasAccess: false,
  error: null,
  signOut: () => {},
});

export const useAuth = () => useContext(AuthContext);

interface AuthProviderProps {
  children: ReactNode;
}

/** URL base da área de membros (API de auth fica em /api/auth) */
const membersApiBase = import.meta.env.VITE_MEMBERS_API_URL || '/api';

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();

    if (!token) {
      setIsLoading(false);
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };

    // 1. Validate the token with the area-de-membros /api/auth/me
    // 2. Check planilha product access with /api/planilha/access-check
    Promise.all([
      axios.get(`${membersApiBase}/auth/me`, { headers }),
      api.get('/access-check'),
    ])
      .then(([meRes, accessRes]) => {
        const u = meRes.data.user;
        setUser({ id: String(u.id), email: u.email || '', name: u.name || '' });
        setHasAccess(!!accessRes.data.hasAccess);
      })
      .catch((err) => {
        if (err?.response?.status === 403) {
          // Token is valid but no product access
          setHasAccess(false);
          // Still try to get user info
          axios
            .get(`${membersApiBase}/auth/me`, { headers })
            .then((meRes) => {
              const u = meRes.data.user;
              setUser({ id: String(u.id), email: u.email || '', name: u.name || '' });
            })
            .catch(() => {
              setUser(null);
            });
        } else {
          // Token invalid – user needs to login in area-de-membros
          clearToken();
          setUser(null);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const signOut = () => {
    clearToken();
    setUser(null);
    setHasAccess(false);
    // Redirect to area-de-membros login
    window.location.href = getMembersAppUrl('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        hasAccess,
        error,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
