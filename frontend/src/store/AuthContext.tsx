import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/config/api';
import * as authService from '@/services/authService';
import type { AuthSession, LoginCredentials, RegisterPayload, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isDemo: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  loginDemo: () => void;
  logout: () => void;
  clearError: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(() => authService.getStoredSession());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session || session.isDemo) return;
    let active = true;
    authService
      .getMe()
      .then((freshUser) => {
        if (!active) return;
        const updated = { ...session, user: freshUser };
        setSession(updated);
        authService.saveSession(updated);
      })
      .catch(() => {
        // Keep existing session unless token is cleared by 401 interceptor
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setIsLoading(true);
    setError(null);
    try {
      const next = await authService.login(credentials);
      setSession(next);
    } catch (err) {
      const message = getApiErrorMessage(err, 'Invalid contractor email or password.');
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setIsLoading(true);
    setError(null);
    try {
      const next = await authService.register(payload);
      setSession(next);
    } catch (err) {
      const message = getApiErrorMessage(err, 'Unable to register contractor account.');
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginDemo = useCallback(() => {
    setError(null);
    const demoSession = authService.enterDemoMode();
    setSession(demoSession);
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setSession(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isDemo: Boolean(session?.isDemo),
      isAuthenticated: Boolean(session?.user && session?.token),
      isLoading,
      error,
      login,
      register,
      loginDemo,
      logout,
      clearError,
    }),
    [session, isLoading, error, login, register, loginDemo, logout, clearError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
