import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { AUTH_STORAGE_KEY } from '@/config/api';
import { MOBILE_ENDPOINTS } from '@/config/constants';
import type { MobileAuthSession, MobileUser } from '@/types';

export async function login(identifier: string, password: string): Promise<MobileAuthSession> {
  const trimmed = identifier.trim();

  const response = await api.post<{
    status: string;
    token: string;
    data: { user: MobileUser };
  }>(MOBILE_ENDPOINTS.LOGIN, {
    email: trimmed,
    password,
  });

  const session: MobileAuthSession = {
    user: response.data.data.user,
    token: response.data.token,
    isDemo: false,
    cachedAt: new Date().toISOString(),
  };

  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  return session;
}

export async function getCachedSession(): Promise<MobileAuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MobileAuthSession;
    return parsed?.user && parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
}
