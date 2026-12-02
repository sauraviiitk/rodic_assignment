import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';
import { formatChainageRange, formatDate } from '@/utils/format';
import { OverduePill, PendingSyncPill, StatusBadge } from './StatusBadge';
import type { MobileRFI } from '@/types';

interface RFICardProps {
  rfi: MobileRFI;
  compact?: boolean;
  onPress: () => void;
}

export const RFICard: React.FC<RFICardProps> = ({ rfi, compact = false, onPress }) => {
  const overdueHours = rfi.isOverdue ? rfi.overdueHours || 6 : 0;

  return (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.rfiId}>{rfi.displayId}</Text>
        <View style={styles.badges}>
          {overdueHours > 0 && <OverduePill hours={overdueHours} />}
          {rfi.syncStatus === 'pending' && <PendingSyncPill />}
          <StatusBadge status={rfi.status} hasConflict={rfi.hasConflict} />
        </View>
      </View>

      <Text style={styles.title}>
        {rfi.package} • {compact ? `Layer: ${rfi.layer}` : rfi.layer}
      </Text>

      {!compact && (
        <Text style={styles.desc} numberOfLines={2}>
          {rfi.description}
        </Text>
      )}

      <View style={[styles.footer, !compact && styles.footerBordered]}>
        <Text style={styles.metaText}>{formatChainageRange(rfi.chainageFrom, rfi.chainageTo)}</Text>
        {compact ? (
          <Text style={styles.metaText}>{formatDate(rfi.submittedAt || rfi.createdAt)}</Text>
        ) : (
          <View style={styles.cachedRow}>
            <MaterialIcons name="offline-pin" size={14} color={MOBILE_THEME.colors.primary} />
            <Text style={styles.cachedText}>Cached</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rfiId: {
    fontFamily: 'monospace',
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
    color: MOBILE_THEME.colors.secondaryText,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerBordered: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.border,
  },
  metaText: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  cachedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cachedText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.primary,
  },
});
