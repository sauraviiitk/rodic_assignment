import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { AUTH_STORAGE_KEY } from '@/config/api';
import { MOBILE_ENDPOINTS } from '@/config/constants';
import type { MobileAuthSession, MobileUser } from '@/types';

const OFFLINE_DEMO_USER: MobileUser = {
  _id: 'eng_amit_102',
  name: 'Amit Sharma',
  email: 'amit.sharma@rodicconsultants.com',
  role: 'engineer',
  employeeCode: 'RODIC-ENG-102',
  designation: 'Senior Site Engineer',
  projectName: 'National Highway Development Project',
  phone: '+91-98111-22405',
};

export async function login(identifier: string, password: string): Promise<MobileAuthSession> {
  const trimmed = identifier.trim();

  // Support offline/demo credentials from Stitch design & backend seed
  if (
    (trimmed.toUpperCase() === 'RODIC-ENG-102' && password === 'rodic2026') ||
    (trimmed.toLowerCase() === 'amit.sharma@rodicconsultants.com' && password === 'rodic2026')
  ) {
    const demoSession: MobileAuthSession = {
      user: OFFLINE_DEMO_USER,
      token: 'offline-cached-engineer-token',
      isDemo: true,
      cachedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(demoSession));
    return demoSession;
  }

  const response = await api.post<{
    status: string;
    token: string;
    data: { user: MobileUser };
  }>(MOBILE_ENDPOINTS.LOGIN, {
    email: trimmed,
    password,
  });

  const session: MobileAuthSession = {
    user: {
      ...response.data.data.user,
      employeeCode: response.data.data.user.employeeCode || 'RODIC-ENG-102',
      designation: response.data.data.user.designation || 'Site Engineer',
      projectName:
        response.data.data.user.projectName || 'National Highway Development Project',
    },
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
