import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { APP_VERSION } from '@/config/constants';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList, RootStackParamList } from '@/navigation/types';
import {
  clearSafelyRemovableCache,
  getDeviceStorageSummary,
  type StorageSummary,
} from '@/services/storageService';
import { useAuth } from '@/store/AuthContext';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const ProfileSettingsScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const [storage, setStorage] = useState<StorageSummary>({
    freeMb: 0,
    isLowStorage: false,
    photosMb: 0,
    sqliteMb: 0,
    removableCacheMb: 0,
  });
  const [storageError, setStorageError] = useState<string | null>(null);
  const [cacheClearedMsg, setCacheClearedMsg] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [overdueAlerts, setOverdueAlerts] = useState(true);

  useEffect(() => {
    let active = true;
    void getDeviceStorageSummary()
      .then((summary) => {
        if (active) setStorage(summary);
      })
      .catch((error: unknown) => {
        console.error('Unable to read device storage metrics', error);
        if (active) setStorageError('Device storage information is unavailable.');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleClearCache = async () => {
    try {
      await clearSafelyRemovableCache();
      setStorage(await getDeviceStorageSummary());
      setCacheClearedMsg(true);
      setStorageError(null);
    } catch (error) {
      console.error('Unable to clear removable cache files', error);
      Alert.alert('Cache not cleared', 'Some temporary cache files could not be removed.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigation.replace('Login');
  };

  const initials = (user?.name || 'AS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Profile & Settings"
        onPressNotifications={() => navigation.navigate('AlertsTab')}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Engineer Identity Card */}
        <View style={styles.identityCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.identityInfo}>
            <Text style={styles.name}>{user?.name || 'Signed-in user'}</Text>
            <Text style={styles.designation}>{user?.designation || user?.role || 'Engineer'}</Text>
            <Text style={styles.empCode}>{user?.employeeCode || 'Employee code not provided'}</Text>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email || 'amit.sharma@rodicconsultants.com'}
            </Text>
          </View>
        </View>

        {/* Assigned Project */}
        <View style={styles.projectCard}>
          <View>
            <Text style={styles.projectLabel}>Assigned Project</Text>
            <Text style={styles.projectValue}>
              {user?.projectName || 'Project information not available'}
            </Text>
          </View>
          <MaterialIcons name="engineering" size={22} color={MOBILE_THEME.colors.primary} />
        </View>

        {/* Low Storage Warning (< 100 MB) */}
        {storage.isLowStorage && (
          <View style={styles.lowStorageBanner}>
            <MaterialIcons
              name="sd-card-alert"
              size={22}
              color={MOBILE_THEME.colors.onWarningContainer}
            />
            <View style={styles.lowStorageTextWrap}>
              <Text style={styles.lowStorageTitle}>
                Low Device Storage ({storage.freeMb} MB Free)
              </Text>
              <Text style={styles.lowStorageDesc}>
                Device storage is running low. Please free up space. Your previously saved
                inspections are preserved.
              </Text>
            </View>
          </View>
        )}

        {/* Storage Usage Card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Storage Usage</Text>
            <Text style={styles.monoPrimary}>
              {(storage.photosMb + storage.sqliteMb).toFixed(1)} MB Used
            </Text>
          </View>

          <View style={styles.usageList}>
            <View style={styles.usageRow}>
              <Text style={styles.usageLabel}>Inspection Photos</Text>
              <Text style={styles.usageVal}>{storage.photosMb.toFixed(1)} MB</Text>
            </View>
            <View style={styles.usageRow}>
              <Text style={styles.usageLabel}>Cached RFI Data (SQLite)</Text>
              <Text style={styles.usageVal}>{storage.sqliteMb.toFixed(1)} MB</Text>
            </View>
            <View style={[styles.usageRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.usageLabel}>Available Device Storage</Text>
              <Text style={[styles.usageVal, { color: MOBILE_THEME.colors.onErrorContainer }]}>
                {storage.freeMb.toFixed(1)} MB
              </Text>
            </View>
          </View>

          <TouchableOpacity onPress={() => void handleClearCache()} style={styles.clearCacheBtn}>
            <MaterialIcons name="cleaning-services" size={18} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.clearCacheText}>
              Clear Safely Removable Cache ({storage.removableCacheMb} MB)
            </Text>
          </TouchableOpacity>

          {storageError && <Text style={styles.cacheClearedText}>{storageError}</Text>}
          {cacheClearedMsg && (
            <Text style={styles.cacheClearedText}>
              Removable image thumbnails cleared. All unsynced inspections remain safely preserved.
            </Text>
          )}
        </View>

        {/* Settings List */}
        <View style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Auto-Sync on Wi-Fi / 4G</Text>
              <Text style={styles.settingSub}>Background WorkManager queue</Text>
            </View>
            <Switch
              value={autoSync}
              onValueChange={setAutoSync}
              trackColor={{ false: '#CBD5E1', true: MOBILE_THEME.colors.primary }}
            />
          </View>

          <View style={[styles.settingRow, styles.settingDivider]}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Overdue RFI Alerts</Text>
              <Text style={styles.settingSub}>Notify after 48h elapsed</Text>
            </View>
            <Switch
              value={overdueAlerts}
              onValueChange={setOverdueAlerts}
              trackColor={{ false: '#CBD5E1', true: MOBILE_THEME.colors.primary }}
            />
          </View>

          <View style={[styles.settingRow, styles.settingDivider]}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>App Version</Text>
              <Text style={styles.settingSub}>Rodic Site Inspection Android v{APP_VERSION}</Text>
            </View>
            <Text style={styles.rnBadge}>RN 0.76</Text>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity onPress={() => void handleLogout()} style={styles.logoutBtn}>
          <MaterialIcons name="logout" size={20} color={MOBILE_THEME.colors.onErrorContainer} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MOBILE_THEME.colors.background },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  identityCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderWidth: 2,
    borderColor: MOBILE_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: MOBILE_THEME.colors.onPrimary, fontSize: 18, fontWeight: '700' },
  identityInfo: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '600', color: MOBILE_THEME.colors.onSurface },
  designation: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  empCode: { fontFamily: 'monospace', fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  email: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  projectCard: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  projectLabel: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.secondaryText },
  projectValue: { fontSize: 14, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  lowStorageBanner: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.warning,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  lowStorageTextWrap: { flex: 1, gap: 2 },
  lowStorageTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  lowStorageDesc: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onWarningContainer,
    lineHeight: 17,
  },
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: MOBILE_THEME.colors.onSurface },
  monoPrimary: { fontFamily: 'monospace', fontSize: 12, color: MOBILE_THEME.colors.primary },
  usageList: { gap: 4 },
  usageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_THEME.colors.border,
  },
  usageLabel: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  usageVal: { fontFamily: 'monospace', fontSize: 12, color: MOBILE_THEME.colors.onSurface },
  clearCacheBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  clearCacheText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  cacheClearedText: { fontSize: 12, color: MOBILE_THEME.colors.success },
  settingsCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  settingRow: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingDivider: {
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.border,
  },
  settingInfo: { flex: 1, gap: 2 },
  settingTitle: { fontSize: 14, fontWeight: '600', color: MOBILE_THEME.colors.onSurface },
  settingSub: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  rnBadge: { fontFamily: 'monospace', fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  logoutBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.error,
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
});
