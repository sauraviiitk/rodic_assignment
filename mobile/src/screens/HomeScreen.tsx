import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { OfflineBanner } from '@/components/OfflineBanner';
import { RFICard } from '@/components/RFICard';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList, RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthContext';
import { useMobileRFI } from '@/store/MobileRFIContext';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'HomeTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { rfis, outbox, isOnline, lastSyncedLabel } = useMobileRFI();

  const stats = useMemo(() => {
    const total = rfis.length;
    const pending = rfis.filter((r) => r.status === 'Submitted').length;
    const completed = rfis.filter((r) =>
      ['Inspected', 'Approved', 'Rejected', 'Closed'].includes(r.status)
    ).length;
    const overdue = rfis.filter((r) => r.isOverdue).length;
    // Everything not yet on the server is waiting to sync, including items
    // whose last attempt failed and will be retried.
    const unsynced = outbox.filter((o) => o.status !== 'success');
    const pendingSyncInspections = unsynced.length;
    const pendingSyncPhotos = unsynced
      .reduce((acc, item) => acc + item.photoIds.length, 0);
    return {
      total,
      pending,
      completed,
      overdue,
      pendingSyncInspections,
      pendingSyncPhotos,
    };
  }, [rfis, outbox]);

  const firstName = user?.name?.split(' ')[0] || 'Amit';
  const initials = (user?.name || 'AS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Home"
        onPressNotifications={() => navigation.navigate('AlertsTab')}
      />

      {!isOnline && <OfflineBanner />}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Engineer Greeting Card */}
        <View style={styles.greetingCard}>
          <View style={styles.greetingLeft}>
            <Text style={styles.greetingTitle}>Good Morning, {firstName}</Text>
            <Text style={styles.greetingSub}>Here is your inspection overview.</Text>
            <View style={styles.badgeRow}>
              <View style={styles.empBadge}>
                <Text style={styles.empCode}>{user?.employeeCode || user?.email || '—'}</Text>
              </View>
              <Text style={styles.projectText} numberOfLines={1}>
                {user?.projectName || 'NHDP Highway Project'}
              </Text>
            </View>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        {/* Network Status Card */}
        <View style={styles.networkCard}>
          <View style={styles.networkHeader}>
            <View style={styles.networkLeft}>
              <MaterialIcons
                name={isOnline ? 'cloud-done' : 'cloud-off'}
                size={20}
                color={isOnline ? MOBILE_THEME.colors.success : MOBILE_THEME.colors.error}
              />
              <Text style={styles.networkTitle}>
                {isOnline ? 'Connected to Rodic Server' : 'Offline Mode Active'}
              </Text>
            </View>
            <Text style={styles.networkSyncTime}>Last sync: {lastSyncedLabel}</Text>
          </View>
          <Text style={styles.networkDesc}>
            {isOnline
              ? 'Automatic background synchronization is active. Pending items will upload shortly.'
              : 'You are offline. You can continue inspecting your downloaded RFIs. Your work will sync automatically when connectivity returns.'}
          </Text>
        </View>

        {/* 2x2 KPI Cards */}
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            onPress={() => navigation.navigate('MyRFIsTab')}
            style={styles.kpiCard}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>Total Assigned</Text>
              <MaterialIcons name="folder-open" size={18} color={MOBILE_THEME.colors.primary} />
            </View>
            <Text style={styles.kpiValue}>{stats.total}</Text>
            <Text style={styles.kpiSub}>Cached on device</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('MyRFIsTab', { initialFilter: 'pending' })}
            style={styles.kpiCard}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>Pending</Text>
              <MaterialIcons name="pending-actions" size={18} color={MOBILE_THEME.colors.warning} />
            </View>
            <Text style={styles.kpiValue}>{stats.pending}</Text>
            <Text style={styles.kpiSub}>Awaiting site visit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('MyRFIsTab', { initialFilter: 'inspected' })}
            style={styles.kpiCard}
          >
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>Completed</Text>
              <MaterialIcons name="check-circle" size={18} color={MOBILE_THEME.colors.success} />
            </View>
            <Text style={styles.kpiValue}>{stats.completed}</Text>
            <Text style={styles.kpiSub}>Synced &amp; local</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('MyRFIsTab', { initialFilter: 'overdue' })}
            style={[styles.kpiCard, styles.kpiOverdueCard]}
          >
            <View style={styles.kpiTop}>
              <Text style={[styles.kpiLabel, { color: MOBILE_THEME.colors.onErrorContainer }]}>
                Overdue RFIs
              </Text>
              <MaterialIcons
                name="warning"
                size={18}
                color={MOBILE_THEME.colors.onErrorContainer}
              />
            </View>
            <Text style={[styles.kpiValue, { color: MOBILE_THEME.colors.onErrorContainer }]}>
              {stats.overdue}
            </Text>
            <Text style={[styles.kpiSub, { color: MOBILE_THEME.colors.onErrorContainer }]}>
              &gt; 48h elapsed
            </Text>
          </TouchableOpacity>
        </View>

        {/* Pending Synchronization Card */}
        <View style={styles.pendingSyncCard}>
          <View style={styles.pendingSyncTop}>
            <View style={styles.pendingSyncTitleRow}>
              <MaterialIcons name="sync" size={20} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.pendingSyncTitle}>Pending Synchronization</Text>
            </View>
            <View style={styles.savedLocallyBadge}>
              <Text style={styles.savedLocallyText}>Saved Locally</Text>
            </View>
          </View>

          <View style={styles.pendingCountsBox}>
            <View style={styles.pendingCountCol}>
              <Text style={styles.pendingCountLabel}>Inspections waiting</Text>
              <Text style={styles.pendingCountVal}>
                {stats.pendingSyncInspections} Inspections
              </Text>
            </View>
            <View style={styles.pendingCountCol}>
              <Text style={styles.pendingCountLabel}>Photos waiting</Text>
              <Text style={styles.pendingCountVal}>{stats.pendingSyncPhotos} Photos</Text>
            </View>
          </View>

          <View style={styles.pendingSyncFooter}>
            <Text style={styles.networkSyncTime}>Last sync: {lastSyncedLabel}</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('SyncTab')}
              style={styles.syncNowBtn}
            >
              <MaterialIcons name="sync" size={18} color={MOBILE_THEME.colors.onAccentOrange} />
              <Text style={styles.syncNowText}>Sync Now</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Assigned RFIs */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Assigned RFIs</Text>
          <TouchableOpacity onPress={() => navigation.navigate('MyRFIsTab')}>
            <Text style={styles.viewAllLink}>View All RFIs</Text>
          </TouchableOpacity>
        </View>

        {rfis.slice(0, 3).map((rfi) => (
          <RFICard
            key={rfi._id}
            rfi={rfi}
            compact
            onPress={() =>
              rfi.hasConflict
                ? navigation.navigate('ConflictResolution', { rfiId: rfi._id })
                : navigation.navigate('RFIDetail', { rfiId: rfi._id })
            }
          />
        ))}

        <TouchableOpacity
          onPress={() => navigation.navigate('MyRFIsTab')}
          style={styles.viewAllBtn}
        >
          <Text style={styles.viewAllBtnText}>View All Assigned RFIs ({rfis.length})</Text>
          <MaterialIcons name="arrow-forward" size={18} color={MOBILE_THEME.colors.onPrimary} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  greetingCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingLeft: {
    flex: 1,
    gap: 3,
  },
  greetingTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  greetingSub: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  empBadge: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  empCode: {
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  projectText: {
    flex: 1,
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.primary,
    borderWidth: 2,
    borderColor: MOBILE_THEME.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: MOBILE_THEME.colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  networkCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 6,
  },
  networkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  networkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  networkTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  networkSyncTime: {
    fontSize: 11,
    color: MOBILE_THEME.colors.secondaryText,
  },
  networkDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: MOBILE_THEME.colors.secondaryText,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  kpiOverdueCard: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    borderColor: MOBILE_THEME.colors.error,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.secondaryText,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onSurface,
  },
  kpiSub: {
    fontSize: 11,
    color: MOBILE_THEME.colors.secondaryText,
  },
  pendingSyncCard: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  pendingSyncTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pendingSyncTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pendingSyncTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  savedLocallyBadge: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  savedLocallyText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  pendingCountsBox: {
    flexDirection: 'row',
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 12,
  },
  pendingCountCol: {
    flex: 1,
    gap: 2,
  },
  pendingCountLabel: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  pendingCountVal: {
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  pendingSyncFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncNowBtn: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncNowText: {
    fontSize: 13,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onBackground,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.secondary,
  },
  viewAllBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  viewAllBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onPrimary,
  },
});
