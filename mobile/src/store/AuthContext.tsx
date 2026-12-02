import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { extractApiError } from '@/config/api';
import * as authService from '@/services/authService';
import type { MobileUser } from '@/types';

interface AuthContextValue {
  user: MobileUser | null;
  token: string | null;
  isDemo: boolean;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  error: string | null;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    authService
      .getCachedSession()
      .then((session) => {
        if (!mounted || !session) return;
        setUser(session.user);
        setToken(session.token);
        setIsDemo(Boolean(session.isDemo));
      })
      .finally(() => {
        if (mounted) setIsInitializing(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const session = await authService.login(identifier, password);
      setUser(session.user);
      setToken(session.token);
      setIsDemo(Boolean(session.isDemo));
    } catch (err) {
      const msg = extractApiError(
        err,
        'Employee ID or password did not match. Try RODIC-ENG-102 / rodic2026.'
      );
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setToken(null);
    setIsDemo(false);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isDemo,
      isAuthenticated: Boolean(user && token),
      isInitializing,
      isLoading,
      error,
      login,
      logout,
      clearError,
    }),
    [user, token, isDemo, isInitializing, isLoading, error, login, logout, clearError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
