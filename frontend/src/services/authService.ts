import api, { USER_STORAGE_KEY } from '@/config/api';
import { API_ENDPOINTS } from '@/config/constants';
import type {
  AuthResponse,
  AuthSession,
  LoginCredentials,
  RegisterPayload,
  User,
} from '@/types';

const DEMO_CONTRACTOR_USER: User = {
  _id: 'demo_contractor_01',
  name: 'Vikramaditya Rao',
  email: 'vikram.rao@apcoinfra.in',
  role: 'contractor',
  company: 'APCO Infratech Ltd.',
  phone: '+91-98100-44210',
};

export async function login(credentials: LoginCredentials): Promise<AuthSession> {
  const response = await api.post<AuthResponse>(API_ENDPOINTS.LOGIN, credentials);
  const session: AuthSession = {
    user: response.data.data.user,
    token: response.data.token,
    isDemo: false,
  };
  saveSession(session);
  return session;
}

export async function register(payload: RegisterPayload): Promise<AuthSession> {
  const response = await api.post<AuthResponse>(API_ENDPOINTS.REGISTER, payload);
  const session: AuthSession = {
    user: response.data.data.user,
    token: response.data.token,
    isDemo: false,
  };
  saveSession(session);
  return session;
}

export async function getMe(): Promise<User> {
  const response = await api.get<{ status: string; data: { user: User } }>(API_ENDPOINTS.ME);
  return response.data.data.user;
}

export function enterDemoMode(): AuthSession {
  const session: AuthSession = {
    user: DEMO_CONTRACTOR_USER,
    token: 'demo-preview-token',
    isDemo: true,
  };
  saveSession(session);
  return session;
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user || !parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session));
}

export function logout(): void {
  localStorage.removeItem(USER_STORAGE_KEY);
}
