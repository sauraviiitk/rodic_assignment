import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';
import { formatDateTime } from '@/utils/format';

type Props = BottomTabScreenProps<MainTabParamList, 'SyncTab'>;

export const SyncCenterScreen: React.FC<Props> = ({ navigation }) => {
  const { outbox, isSyncing, lastSyncedLabel, triggerSyncNow, retryFailedSyncs } =
    useMobileRFI();

  const waitingItems = useMemo(() => outbox.filter((i) => i.status === 'pending'), [outbox]);
  const failedItems = useMemo(() => outbox.filter((i) => i.status === 'failed'), [outbox]);
  const syncedItems = useMemo(() => outbox.filter((i) => i.status === 'success'), [outbox]);

  const pendingPhotosCount = useMemo(
    () => waitingItems.reduce((acc, item) => acc + item.photoIds.length, 0),
    [waitingItems]
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Synchronization Center"
        onPressNotifications={() => navigation.navigate('AlertsTab')}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.titleBlock}>
          <Text style={styles.heading}>Manage Offline Data</Text>
          <Text style={styles.subHeading}>Last successful sync: {lastSyncedLabel}</Text>
        </View>

        {/* 2x2 Summary Cards */}
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Pending Inspections</Text>
            <Text style={styles.summaryValue}>{waitingItems.length}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Pending Photos</Text>
            <Text style={styles.summaryValue}>{pendingPhotosCount}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Successfully Synced</Text>
            <Text style={[styles.summaryValue, { color: MOBILE_THEME.colors.success }]}>
              {18 + syncedItems.length}
            </Text>
          </View>
          <View style={[styles.summaryCard, styles.failedSummaryCard]}>
            <Text style={[styles.summaryLabel, { color: MOBILE_THEME.colors.onErrorContainer }]}>
              Failed Uploads
            </Text>
            <Text
              style={[styles.summaryValue, { color: MOBILE_THEME.colors.onErrorContainer }]}
            >
              {failedItems.length}
            </Text>
          </View>
        </View>

        {/* Duplicate-Safe Banner */}
        <View style={styles.dupBanner}>
          <MaterialIcons name="verified-user" size={20} color={MOBILE_THEME.colors.primary} />
          <View style={styles.dupTextWrap}>
            <Text style={styles.dupTitle}>Duplicate-Safe Upload Protection</Text>
            <Text style={styles.dupDesc}>
              {isSyncing
                ? 'Retrying existing inspection upload. No duplicate inspection will be created.'
                : 'Every inspection and photo carries a unique ID. Retrying synchronization will never create duplicate records.'}
            </Text>
          </View>
        </View>

        {/* Sync Actions */}
        <View style={styles.actionsCard}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={() => void triggerSyncNow()}
              disabled={isSyncing}
              style={styles.syncNowBtn}
            >
              <MaterialIcons name="sync" size={18} color={MOBILE_THEME.colors.onAccentOrange} />
              <Text style={styles.syncNowText}>{isSyncing ? 'Syncing...' : 'Sync Now'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => void retryFailedSyncs()}
              disabled={isSyncing}
              style={styles.retryBtn}
            >
              <MaterialIcons name="refresh" size={18} color={MOBILE_THEME.colors.onPrimary} />
              <Text style={styles.retryText}>Retry Failed</Text>
            </TouchableOpacity>
          </View>

          {isSyncing && (
            <View style={styles.progressWrap}>
              <View style={styles.progressTop}>
                <Text style={styles.progressLabel}>Uploading queue...</Text>
                <Text style={styles.progressPct}>65%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={styles.progressBar} />
              </View>
            </View>
          )}
        </View>

        {/* A. WAITING TO SYNC */}
        <Text style={styles.sectionHeader}>A. Waiting to Sync ({waitingItems.length})</Text>
        {waitingItems.map((item) => (
          <View key={item.id} style={styles.queueCard}>
            <View style={styles.queueTop}>
              <Text style={styles.queueId}>
                {item.inspectionUuid} • {item.displayId}
              </Text>
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>Pending</Text>
              </View>
            </View>
            <Text style={styles.queueMeta}>
              Saved locally: {formatDateTime(item.createdAt)} • {item.photoIds.length} Photos
            </Text>
            {item.photoIds.length > 0 && (
              <View style={styles.photoRowsBox}>
                {item.photoIds.map((pid, idx) => (
                  <View key={`${item.id}_${pid}_${idx}`} style={styles.photoRow}>
                    <Text style={styles.photoName}>{pid}</Text>
                    <Text style={styles.photoStatus}>Waiting to sync</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))}

        {/* C. FAILED UPLOADS */}
        <Text style={styles.sectionHeader}>C. Failed Uploads ({failedItems.length})</Text>
        {failedItems.map((item) => (
          <View key={item.id} style={[styles.queueCard, styles.failedQueueCard]}>
            <View style={styles.queueTop}>
              <Text style={styles.queueId}>
                {item.inspectionUuid} • {item.displayId}
              </Text>
              <View style={styles.failedBadge}>
                <Text style={styles.failedBadgeText}>Failed</Text>
              </View>
            </View>
            <Text style={styles.failedReason}>
              {item.errorMessage || 'Photo upload interrupted.'}
            </Text>
            <TouchableOpacity
              onPress={() => void retryFailedSyncs()}
              style={styles.retryExistingBtn}
            >
              <MaterialIcons name="refresh" size={18} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.retryExistingText}>Retry Existing Upload (No Duplicate)</Text>
            </TouchableOpacity>
          </View>
        ))}

        {/* B. SUCCESSFULLY SYNCED */}
        <Text style={styles.sectionHeader}>B. Successfully Synced</Text>
        <View style={styles.queueCard}>
          <View style={styles.queueTop}>
            <Text style={styles.queueId}>INSP-2026-0838 • RFI-2026-005</Text>
            <View style={styles.syncedBadge}>
              <Text style={styles.syncedBadgeText}>Synced</Text>
            </View>
          </View>
          <Text style={styles.queueMeta}>
            3 Photos uploaded • Server ack: {lastSyncedLabel}
          </Text>
        </View>
        {syncedItems.map((item) => (
          <View key={item.id} style={styles.queueCard}>
            <View style={styles.queueTop}>
              <Text style={styles.queueId}>
                {item.inspectionUuid} • {item.displayId}
              </Text>
              <View style={styles.syncedBadge}>
                <Text style={styles.syncedBadgeText}>Synced</Text>
              </View>
            </View>
            <Text style={styles.queueMeta}>
              {item.photoIds.length} Photos uploaded • Confirmed by server
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MOBILE_THEME.colors.background },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  titleBlock: { gap: 2 },
  heading: { fontSize: 18, fontWeight: '600', color: MOBILE_THEME.colors.onBackground },
  subHeading: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: {
    width: '48.3%',
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  failedSummaryCard: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    borderColor: MOBILE_THEME.colors.error,
  },
  summaryLabel: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.secondaryText },
  summaryValue: { fontSize: 22, fontWeight: '700', color: MOBILE_THEME.colors.onSurface },
  dupBanner: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  dupTextWrap: { flex: 1, gap: 2 },
  dupTitle: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.primary },
  dupDesc: { fontSize: 12, color: MOBILE_THEME.colors.onLightBlue, lineHeight: 17 },
  actionsCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  actionsRow: { flexDirection: 'row', gap: 10 },
  syncNowBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  syncNowText: { fontSize: 13, fontWeight: '700', color: MOBILE_THEME.colors.onAccentOrange },
  retryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  retryText: { fontSize: 13, fontWeight: '600', color: MOBILE_THEME.colors.onPrimary },
  progressWrap: { gap: 6 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 12, fontWeight: '500', color: MOBILE_THEME.colors.primary },
  progressPct: { fontFamily: 'monospace', fontSize: 12, color: MOBILE_THEME.colors.primary },
  progressTrack: {
    height: 8,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    overflow: 'hidden',
  },
  progressBar: {
    width: '65%',
    height: '100%',
    backgroundColor: MOBILE_THEME.colors.accentOrange,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onBackground,
    marginTop: 4,
  },
  queueCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  failedQueueCard: {
    borderColor: MOBILE_THEME.colors.error,
  },
  queueTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  queueId: {
    fontFamily: 'monospace',
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
    flex: 1,
  },
  pendingBadge: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  pendingBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  failedBadge: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  failedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  syncedBadge: {
    backgroundColor: MOBILE_THEME.colors.successContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  syncedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSuccessContainer,
  },
  queueMeta: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  photoRowsBox: {
    backgroundColor: MOBILE_THEME.colors.background,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 8,
    padding: 10,
    gap: 6,
  },
  photoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  photoName: { fontFamily: 'monospace', fontSize: 11, color: MOBILE_THEME.colors.onSurface },
  photoStatus: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.onWarningContainer },
  failedReason: { fontSize: 12, color: MOBILE_THEME.colors.onErrorContainer },
  retryExistingBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  retryExistingText: { fontSize: 12, fontWeight: '600', color: MOBILE_THEME.colors.primary },
});
