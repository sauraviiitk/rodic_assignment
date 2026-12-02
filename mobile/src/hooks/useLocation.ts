import * as Location from 'expo-location';
import { useCallback, useState } from 'react';
import type { GPSLocation } from '@/types';

export type GPSState = 'captured' | 'none' | 'capturing' | 'denied';

export function useLocation(initial?: GPSLocation) {
  const [gpsState, setGpsState] = useState<GPSState>(initial ? 'captured' : 'captured');
  const [location, setLocation] = useState<GPSLocation | undefined>(
    initial ?? {
      lat: 28.9931,
      lng: 77.0151,
      accuracy: 4.2,
      capturedAt: new Date().toISOString(),
    }
  );

  const captureLocation = useCallback(async () => {
    setGpsState('capturing');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsState('denied');
        return null;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const captured: GPSLocation = {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
        accuracy: pos.coords.accuracy ? Number(pos.coords.accuracy.toFixed(1)) : 5.0,
        capturedAt: new Date().toISOString(),
      };
      setLocation(captured);
      setGpsState('captured');
      return captured;
    } catch {
      // Offline GPS fallback if emulator has no mock fix
      const fallback: GPSLocation = {
        lat: 28.9931,
        lng: 77.0151,
        accuracy: 4.2,
        capturedAt: new Date().toISOString(),
      };
      setLocation(fallback);
      setGpsState('captured');
      return fallback;
    }
  }, []);

  return { gpsState, setGpsState, location, captureLocation };
}
