import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { extractApiError } from '@/config/api';
import * as authService from '@/services/authService';
import {
  registerBackgroundSync,
  unregisterBackgroundSync,
} from '@/services/backgroundSync';
import { unregisterPushNotifications } from '@/services/pushNotifications';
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
      .then(async (session) => {
        if (!mounted || !session) return;
        if (session.isDemo) {
          await authService.logout();
          return;
        }
        setUser(session.user);
        setToken(session.token);
        setIsDemo(Boolean(session.isDemo));
      })
      .catch((error: unknown) => {
        console.error('Unable to restore the saved sign-in session', error);
      })
      .finally(() => {
        if (mounted) setIsInitializing(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user || !token || isDemo) return;
    void registerBackgroundSync().catch((error: unknown) => {
      console.error('Unable to register background sync task', error);
    });
  }, [user, token, isDemo]);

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
        'The supplied email or password was not accepted.'
      );
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await unregisterPushNotifications().catch((error: unknown) => {
      console.error('Unable to unregister this device from push notifications', error);
    });
    await unregisterBackgroundSync().catch((error: unknown) => {
      console.error('Unable to unregister background sync', error);
    });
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
