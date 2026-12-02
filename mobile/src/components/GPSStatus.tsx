import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';
import type { GPSState } from '@/hooks/useLocation';
import type { GPSLocation } from '@/types';
import { formatTime12h } from '@/utils/format';

interface GPSStatusProps {
  gpsState: GPSState;
  location?: GPSLocation;
  onCapture: () => void;
}

export const GPSStatus: React.FC<GPSStatusProps> = ({ gpsState, location, onCapture }) => {
  const badgeConfig = {
    captured: {
      bg: MOBILE_THEME.colors.successContainer,
      text: MOBILE_THEME.colors.onSuccessContainer,
      label: 'Captured',
    },
    capturing: {
      bg: MOBILE_THEME.colors.lightBlue,
      text: MOBILE_THEME.colors.primary,
      label: 'Capturing...',
    },
    none: {
      bg: MOBILE_THEME.colors.background,
      text: MOBILE_THEME.colors.secondaryText,
      label: 'Not Captured',
    },
    denied: {
      bg: MOBILE_THEME.colors.errorContainer,
      text: MOBILE_THEME.colors.onErrorContainer,
      label: 'Permission Denied',
    },
  }[gpsState];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>B. GPS Location</Text>
        <View style={[styles.badge, { backgroundColor: badgeConfig.bg }]}>
          <Text style={[styles.badgeText, { color: badgeConfig.text }]}>{badgeConfig.label}</Text>
        </View>
      </View>

      <View style={styles.pinCard}>
        <View style={styles.pinHeader}>
          <MaterialIcons name="location-on" size={22} color={MOBILE_THEME.colors.primary} />
          <View style={styles.pinTextWrap}>
            <Text style={styles.coords}>
              {gpsState === 'captured' && location
                ? `${location.lat.toFixed(4)}° N, ${location.lng.toFixed(4)}° E`
                : gpsState === 'capturing'
                ? 'Acquiring satellite fix...'
                : gpsState === 'denied'
                ? 'Location permission denied'
                : 'GPS not captured'}
            </Text>
            <Text style={styles.accuracy}>
              {gpsState === 'captured' && location
                ? `Accuracy: ±${location.accuracy ?? 4.2} meters • ${formatTime12h(
                    location.capturedAt || new Date()
                  )}`
                : gpsState === 'denied'
                ? 'Enable Location in device Settings'
                : 'Works offline via device GPS'}
            </Text>
          </View>
        </View>

        <View style={styles.mapPlaceholder}>
          <MaterialIcons name="map" size={26} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.mapLabel}>NH-44 Sonipat Corridor • Offline Pin Stored</Text>
        </View>
      </View>

      <TouchableOpacity onPress={onCapture} style={styles.captureBtn}>
        <MaterialIcons name="my-location" size={20} color={MOBILE_THEME.colors.primary} />
        <Text style={styles.captureBtnText}>Capture Location</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  pinCard: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pinTextWrap: {
    flex: 1,
  },
  coords: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  accuracy: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
    marginTop: 2,
  },
  mapPlaceholder: {
    height: 88,
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  mapLabel: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  captureBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  captureBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
});
