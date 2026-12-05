import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { PhotoViewer } from '@/components/PhotoViewer';
import { OverduePill, StatusBadge } from '@/components/StatusBadge';
import { MOBILE_THEME } from '@/config/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';
import { formatChainagePart, formatDateTime } from '@/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'RFIDetail'>;

export const RFIDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { rfis } = useMobileRFI();
  const rfi = rfis.find((item) => item._id === route.params.rfiId);

  const canInspect =
    Boolean(rfi) &&
    (rfi?.status === 'Submitted' || rfi?.status === 'Inspected') &&
    rfi?.syncStatus !== 'pending';

  if (!rfi) {
    return (
      <View style={styles.screen}>
        <AppHeader title="RFI Details" onBack={() => navigation.goBack()} />
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>RFI record not found in offline cache.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title={rfi.displayId}
        subtitle={`${rfi.package} • ${rfi.layer}`}
        onBack={() => navigation.goBack()}
        rightAction={<StatusBadge status={rfi.status} hasConflict={rfi.hasConflict} />}
      />

      {/* Offline Availability Bar */}
      <View style={styles.availBar}>
        <View style={styles.availLeft}>
          <MaterialIcons name="offline-pin" size={16} color={MOBILE_THEME.colors.primary} />
          <Text style={styles.availText}>Available Offline (Cached)</Text>
        </View>
        {rfi.isOverdue && <OverduePill hours={rfi.overdueHours || 6} />}
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* RFI Information Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>RFI Information</Text>

          <View style={styles.infoGrid}>
            <View style={styles.fullCol}>
              <Text style={styles.dt}>Project</Text>
              <Text style={styles.ddBold}>
                {rfi.projectName || rfi.package}
              </Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Package</Text>
              <Text style={styles.dd}>{rfi.package}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Layer</Text>
              <Text style={styles.dd}>{rfi.layer}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Chainage From</Text>
              <Text style={styles.ddMono}>{formatChainagePart(rfi.chainageFrom)}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Chainage To</Text>
              <Text style={styles.ddMono}>{formatChainagePart(rfi.chainageTo)}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Contractor</Text>
              <Text style={styles.dd}>{rfi.contractorName || 'Apex Infra Buildcon'}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Assigned Engineer</Text>
              <Text style={styles.dd}>{rfi.assignedEngineerName || 'Not assigned'}</Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Submitted On</Text>
              <Text style={styles.ddSmall}>
                {formatDateTime(rfi.submittedAt || rfi.createdAt)}
              </Text>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.dt}>Location</Text>
              <Text style={styles.ddSmall}>{rfi.location || 'Sonipat Corridor, Km 12'}</Text>
            </View>
            <View style={[styles.fullCol, styles.descBlock]}>
              <Text style={styles.dt}>Work Description</Text>
              <Text style={styles.dd}>{rfi.description}</Text>
            </View>
          </View>
        </View>

        {/* Contractor Reference Photos */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Contractor Photos ({rfi.photos.length})</Text>
            <Text style={styles.tapHint}>Tap to preview</Text>
          </View>
          {rfi.photos.length > 0 ? (
            <PhotoViewer photos={rfi.photos} />
          ) : (
            <Text style={styles.tapHint}>No contractor photos attached.</Text>
          )}
        </View>

        {/* Inspection History & Honest Timestamp Audit */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Inspection &amp; Timestamp Audit</Text>
            <View style={styles.attemptBadge}>
              <Text style={styles.attemptText}>
                Attempt #{rfi.resubmissionCount + 1}
              </Text>
            </View>
          </View>

          {rfi.decisionReason && (
            <View style={styles.prevRejectionBox}>
              <Text style={styles.prevRejectionTitle}>Previous Rejection / Decision Note</Text>
              <Text style={styles.prevRejectionDesc}>{rfi.decisionReason}</Text>
            </View>
          )}

          <View style={styles.clockBox}>
            <View style={styles.rowBetween}>
              <Text style={styles.clockTitle}>Clock &amp; Sync Verification</Text>
              <View style={styles.reviewBadge}>
                <Text style={styles.reviewBadgeText}>
                  {rfi.lateSync ? 'Review > 24h' : 'Verified'}
                </Text>
              </View>
            </View>
            <View style={styles.clockGrid}>
              <View style={styles.halfCol}>
                <Text style={styles.dt}>Phone Timestamp</Text>
                <Text style={styles.ddMono}>
                  {formatDateTime(rfi.phoneTime || rfi.createdAt)}
                </Text>
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.dt}>Server Received</Text>
                <Text style={styles.ddMono}>
                  {formatDateTime(rfi.serverReceiveTime || rfi.updatedAt)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Primary Action: Start Inspection (only for RFIs awaiting a decision) */}
        <View style={styles.ctaWrap}>
          {canInspect ? (
          <TouchableOpacity
            onPress={() => navigation.navigate('InspectionForm', { rfiId: rfi._id })}
            style={styles.startBtn}
            activeOpacity={0.85}
          >
            <MaterialIcons
              name="play-circle-filled"
              size={22}
              color={MOBILE_THEME.colors.onAccentOrange}
            />
            <Text style={styles.startBtnText}>Start Inspection</Text>
          </TouchableOpacity>
          ) : null}
          <Text style={styles.lockHint}>
            {canInspect
              ? 'Inspection data, photos and GPS are saved on this phone and synced when online.'
              : rfi.syncStatus === 'pending'
                ? 'Inspection saved on this phone and waiting to sync.'
                : `No inspection needed: this RFI is ${rfi.status}.`}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.background,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  notFoundText: {
    fontSize: 14,
    color: MOBILE_THEME.colors.secondaryText,
  },
  availBar: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_THEME.colors.border,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  availLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  availText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  scroll: { flex: 1 },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  fullCol: {
    width: '100%',
  },
  halfCol: {
    width: '47%',
  },
  dt: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.secondaryText,
    marginBottom: 2,
  },
  ddBold: {
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  dd: {
    fontSize: 14,
    color: MOBILE_THEME.colors.onSurface,
    lineHeight: 20,
  },
  ddSmall: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onSurface,
  },
  ddMono: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: MOBILE_THEME.colors.onSurface,
  },
  descBlock: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.border,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tapHint: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  attemptBadge: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  attemptText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  prevRejectionBox: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.error,
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  prevRejectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  prevRejectionDesc: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onErrorContainer,
    lineHeight: 17,
  },
  clockBox: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  clockTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  reviewBadge: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  reviewBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  clockGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  ctaWrap: {
    gap: 8,
    paddingTop: 4,
  },
  startBtn: {
    minHeight: 52,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
  lockHint: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
    textAlign: 'center',
  },
});
