import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';
import type { RFIStatus } from '@/types';

interface BadgeColors {
  bg: string;
  text: string;
  label: string;
}

function getStatusColors(status: RFIStatus, hasConflict?: boolean): BadgeColors {
  if (hasConflict) {
    return {
      bg: MOBILE_THEME.colors.errorContainer,
      text: MOBILE_THEME.colors.onErrorContainer,
      label: 'Rejected • Conflict',
    };
  }
  switch (status) {
    case 'Approved':
      return {
        bg: MOBILE_THEME.colors.successContainer,
        text: MOBILE_THEME.colors.onSuccessContainer,
        label: 'Approved',
      };
    case 'Inspected':
      return {
        bg: MOBILE_THEME.colors.successContainer,
        text: MOBILE_THEME.colors.onSuccessContainer,
        label: 'Inspected',
      };
    case 'Rejected':
    case 'Closed':
      return {
        bg: MOBILE_THEME.colors.errorContainer,
        text: MOBILE_THEME.colors.onErrorContainer,
        label: status,
      };
    case 'Submitted':
      return {
        bg: MOBILE_THEME.colors.lightBlue,
        text: MOBILE_THEME.colors.primary,
        label: 'Submitted',
      };
    default:
      return {
        bg: '#F1F5F9',
        text: MOBILE_THEME.colors.secondaryText,
        label: status,
      };
  }
}

export const StatusBadge: React.FC<{ status: RFIStatus; hasConflict?: boolean }> = ({
  status,
  hasConflict,
}) => {
  const { bg, text, label } = getStatusColors(status, hasConflict);
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: text }]}>{label}</Text>
    </View>
  );
};

export const OverduePill: React.FC<{ hours: number }> = ({ hours }) => {
  if (hours <= 0) return null;
  return (
    <View style={[styles.pill, { backgroundColor: MOBILE_THEME.colors.errorContainer }]}>
      <Text style={[styles.pillText, { color: MOBILE_THEME.colors.onErrorContainer }]}>
        Overdue {hours}h
      </Text>
    </View>
  );
};

export const PendingSyncPill: React.FC = () => (
  <View style={[styles.pill, { backgroundColor: MOBILE_THEME.colors.warningContainer }]}>
    <Text style={[styles.pillText, { color: MOBILE_THEME.colors.onWarningContainer }]}>
      Pending Sync
    </Text>
  </View>
);

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
