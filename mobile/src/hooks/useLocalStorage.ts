import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback } from 'react';

export function useLocalStorage() {
  const getItem = useCallback(async <T>(key: string, fallback: T): Promise<T> => {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }, []);

  const setItem = useCallback(async <T>(key: string, value: T): Promise<void> => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage error
    }
  }, []);

  return { getItem, setItem };
}
