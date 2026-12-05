import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { ConflictBanner } from '@/components/ConflictBanner';
import { MOBILE_THEME } from '@/config/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';

type Props = NativeStackScreenProps<RootStackParamList, 'ConflictResolution'>;

export const ConflictScreen: React.FC<Props> = ({ navigation, route }) => {
  const { rfis } = useMobileRFI();
  const rfi = rfis.find((item) => item._id === route.params.rfiId);
  const conflict = rfi?.conflictDetails;

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Conflict Resolution"
        subtitle={`${conflict?.displayId || 'RFI-2026-003'} • ${conflict?.layer || 'DBM'} Layer`}
        onBack={() => navigation.goBack()}
        rightAction={
          <View style={styles.resolvedPill}>
            <Text style={styles.resolvedText}>Resolved</Text>
          </View>
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Conflict Alert Banner */}
        <View style={styles.alertCard}>
          <MaterialIcons
            name="merge-type"
            size={24}
            color={MOBILE_THEME.colors.onWarningContainer}
          />
          <View style={styles.alertTextWrap}>
            <Text style={styles.alertTitle}>
              {rfi?.conflictMessage || 'A concurrent change was detected for this RFI.'}
            </Text>
            <Text style={styles.alertSub}>
              {conflict
                ? 'Both inspection records and photo evidence are preserved below for audit transparency.'
                : 'The server version and applied conflict rule are recorded in the RFI audit history.'}
            </Text>
          </View>
        </View>

        {/* Variant A Policy Resolution */}
        {conflict && <ConflictBanner />}

        {conflict && (
          <>
            {/* Engineer 1 Record */}
            <View style={styles.recordCard}>
              <View style={styles.recordHeader}>
                <View>
                  <Text style={styles.recordRole}>Engineer 1 (Your Submission)</Text>
                  <Text style={styles.recordName}>{conflict.engineerOne.name}</Text>
                </View>
                <View style={styles.approvedBadge}>
                  <Text style={styles.approvedText}>{conflict.engineerOne.decision}</Text>
                </View>
              </View>
              <Text style={styles.recordMeta}>
                Submitted: {conflict.engineerOne.submittedAt} • ID:{' '}
                {conflict.engineerOne.inspectionId}
              </Text>
              <Text style={styles.recordNotes}>&ldquo;{conflict.engineerOne.notes}&rdquo;</Text>
              {conflict.engineerOne.photoUri && (
                <Image
                  source={{ uri: conflict.engineerOne.photoUri }}
                  style={styles.evidenceImg}
                  resizeMode="cover"
                />
              )}
            </View>

            {/* Engineer 2 Record */}
            <View style={[styles.recordCard, styles.winningCard]}>
              <View style={styles.recordHeader}>
                <View>
                  <Text style={styles.recordRole}>Engineer 2 (Winning Policy Decision)</Text>
                  <Text style={styles.recordName}>{conflict.engineerTwo.name}</Text>
                </View>
                <View style={styles.rejectedBadge}>
                  <Text style={styles.rejectedText}>{conflict.engineerTwo.decision}</Text>
                </View>
              </View>
              <Text style={styles.recordMeta}>
                Submitted: {conflict.engineerTwo.submittedAt} • ID:{' '}
                {conflict.engineerTwo.inspectionId}
              </Text>
              <Text style={styles.recordNotes}>&ldquo;{conflict.engineerTwo.notes}&rdquo;</Text>
              {conflict.engineerTwo.photoUri && (
                <Image
                  source={{ uri: conflict.engineerTwo.photoUri }}
                  style={styles.evidenceImg}
                  resizeMode="cover"
                />
              )}
            </View>
          </>
        )}

        <TouchableOpacity
          onPress={() => navigation.navigate('MainTabs', { screen: 'MyRFIsTab' })}
          style={styles.returnBtn}
        >
          <Text style={styles.returnBtnText}>Return to Assigned RFIs</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MOBILE_THEME.colors.background },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  resolvedPill: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  resolvedText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  alertCard: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.warning,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  alertTextWrap: { flex: 1, gap: 4 },
  alertTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onWarningContainer,
  },
  alertSub: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onWarningContainer,
    lineHeight: 17,
  },
  recordCard: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 10,
  },
  winningCard: {
    borderColor: MOBILE_THEME.colors.error,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recordRole: { fontSize: 11, fontWeight: '600', color: MOBILE_THEME.colors.secondaryText },
  recordName: { fontSize: 15, fontWeight: '600', color: MOBILE_THEME.colors.onSurface },
  approvedBadge: {
    backgroundColor: MOBILE_THEME.colors.successContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  approvedText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSuccessContainer,
  },
  rejectedBadge: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  rejectedText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  recordMeta: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText },
  recordNotes: { fontSize: 14, color: MOBILE_THEME.colors.onSurface, lineHeight: 20 },
  evidenceImg: {
    width: '100%',
    height: 128,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
  },
  returnBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnBtnText: { fontSize: 14, fontWeight: '600', color: MOBILE_THEME.colors.onPrimary },
});
