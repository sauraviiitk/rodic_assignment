import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_VERSION } from '@/config/constants';
import { MOBILE_THEME } from '@/config/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { dbReady } = useMobileRFI();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) },
      ]}
    >
      {/* Top Corporate Tag */}
      <View style={styles.topRow}>
        <Text style={styles.tag}>ENTERPRISE FIELD SUITE</Text>
        <Text style={styles.version}>v{APP_VERSION}</Text>
      </View>

      {/* Center Branding & Infrastructure Visual */}
      <View style={styles.center}>
        <View style={styles.logoBox}>
          <Text style={styles.logoText}>RODIC</Text>
          <View style={styles.logoAccent} />
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.company}>RODIC CONSULTANTS</Text>
          <Text style={styles.title}>Rodic Site Inspection App</Text>
          <Text style={styles.subtitle}>
            Offline-first highway &amp; infrastructure quality inspection for field engineers.
          </Text>
        </View>

        <View style={styles.heroCard}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?w=800&q=80',
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterText}>NHDP Corridor • SQLite Local Store</Text>
            <MaterialIcons name="offline-pin" size={18} color={MOBILE_THEME.colors.accentOrange} />
          </View>
        </View>
      </View>

      {/* Loading & Entry Action */}
      <View style={styles.footer}>
        <View style={styles.initRow}>
          <ActivityIndicator size="small" color={MOBILE_THEME.colors.accentOrange} />
          <Text style={styles.initText}>
            {dbReady ? 'Offline RFI cache ready' : 'Initializing offline RFI cache...'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.replace('Login')}
          style={styles.ctaButton}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>Continue to Engineer Login</Text>
        </TouchableOpacity>

        <Text style={styles.copyright}>© 2026 Rodic Consultants Pvt. Ltd.</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tag: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.lightBlue,
    letterSpacing: 1,
  },
  version: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: MOBILE_THEME.colors.lightBlue,
    opacity: 0.85,
  },
  center: {
    alignItems: 'center',
    gap: 20,
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 16,
    backgroundColor: MOBILE_THEME.colors.deepNavy,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: MOBILE_THEME.colors.onPrimary,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  logoAccent: {
    width: 32,
    height: 4,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    marginTop: 4,
  },
  titleBlock: {
    alignItems: 'center',
    gap: 6,
  },
  company: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.lightBlue,
    letterSpacing: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: MOBILE_THEME.colors.lightBlue,
    textAlign: 'center',
    maxWidth: 280,
  },
  heroCard: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.secondary,
    backgroundColor: MOBILE_THEME.colors.deepNavy,
  },
  heroImage: {
    width: '100%',
    height: 150,
  },
  heroFooter: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: MOBILE_THEME.colors.deepNavy,
  },
  heroFooterText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.lightBlue,
  },
  footer: {
    alignItems: 'center',
    gap: 14,
  },
  initRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  initText: {
    fontSize: 12,
    color: MOBILE_THEME.colors.lightBlue,
  },
  ctaButton: {
    width: '100%',
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
  copyright: {
    fontSize: 12,
    color: MOBILE_THEME.colors.lightBlue,
    opacity: 0.75,
  },
});
