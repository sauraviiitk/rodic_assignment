import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';

export const ConflictBanner: React.FC<{
  title?: string;
  description?: string;
}> = ({
  title = 'Conflict resolved: Rejection takes priority under the project policy.',
  description = 'Project Rule (Variant A): Rejection always wins over approval, regardless of upload order. Manual override is disabled.',
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.headerLabel}>FINAL SERVER DECISION</Text>
        <View style={styles.rejectedBadge}>
          <Text style={styles.rejectedBadgeText}>Rejected</Text>
        </View>
      </View>
      <View style={styles.bodyRow}>
        <MaterialIcons name="gavel" size={20} color={MOBILE_THEME.colors.onErrorContainer} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.desc}>{description}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.error,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onErrorContainer,
    letterSpacing: 0.5,
  },
  rejectedBadge: {
    backgroundColor: MOBILE_THEME.colors.error,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  rejectedBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
    color: MOBILE_THEME.colors.onErrorContainer,
  },
});
