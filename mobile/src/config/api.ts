import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const AUTH_STORAGE_KEY = 'rodic_mobile_auth_session';

/**
 * Resolve the backend URL.
 *
 * - EXPO_PUBLIC_API_URL always wins when set.
 * - In Expo dev mode, reuse the host that serves the JS bundle. This makes the
 *   app work on a physical phone (LAN IP), Android emulator, and iOS simulator
 *   without hard-coding an IP.
 * - Fall back to the platform default when the host cannot be detected.
 */
function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  const hostUri = Constants.expoConfig?.hostUri;
  const devHost = hostUri?.split(':')[0];
  if (devHost && devHost !== 'localhost' && devHost !== '127.0.0.1') {
    return `http://${devHost}:3000/api/v1`;
  }

  const localHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${localHost}:3000/api/v1`;
}

export const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { token?: string; isDemo?: boolean };
      if (parsed.token && !parsed.isDemo) {
        config.headers.Authorization = `Bearer ${parsed.token}`;
      }
    }
  } catch {
    // Ignore read error
  }
  return config;
});

export function extractApiError(error: unknown, fallback = 'Network request failed'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (error.code === 'ERR_NETWORK') {
      return `Server unreachable at ${API_BASE_URL}. Check that the backend is running and the phone is on the same network as this PC.`;
    }
    return error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export default api;
