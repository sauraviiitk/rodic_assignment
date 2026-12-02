import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';

interface DecisionPickerProps {
  decision: 'approve' | 'reject';
  remarks: string;
  onChangeDecision: (d: 'approve' | 'reject') => void;
  onChangeRemarks: (val: string) => void;
}

export const DecisionPicker: React.FC<DecisionPickerProps> = ({
  decision,
  remarks,
  onChangeDecision,
  onChangeRemarks,
}) => {
  const isApprove = decision === 'approve';

  return (
    <View style={styles.card}>
      <Text style={styles.title}>E. Inspection Decision</Text>

      <View style={styles.row}>
        <TouchableOpacity
          onPress={() => onChangeDecision('approve')}
          style={[
            styles.optionCard,
            isApprove ? styles.approveActive : styles.optionInactive,
          ]}
        >
          <MaterialIcons
            name="check-circle"
            size={26}
            color={
              isApprove ? MOBILE_THEME.colors.onSuccessContainer : MOBILE_THEME.colors.success
            }
          />
          <Text
            style={[
              styles.optionLabel,
              {
                color: isApprove
                  ? MOBILE_THEME.colors.onSuccessContainer
                  : MOBILE_THEME.colors.onSurface,
              },
            ]}
          >
            Approve Inspection
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onChangeDecision('reject')}
          style={[
            styles.optionCard,
            !isApprove ? styles.rejectActive : styles.optionInactive,
          ]}
        >
          <MaterialIcons
            name="cancel"
            size={26}
            color={
              !isApprove ? MOBILE_THEME.colors.onErrorContainer : MOBILE_THEME.colors.error
            }
          />
          <Text
            style={[
              styles.optionLabel,
              {
                color: !isApprove
                  ? MOBILE_THEME.colors.onErrorContainer
                  : MOBILE_THEME.colors.onSurface,
              },
            ]}
          >
            Reject Inspection
          </Text>
        </TouchableOpacity>
      </View>

      {isApprove ? (
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Optional Remarks</Text>
          <TextInput
            value={remarks}
            onChangeText={onChangeRemarks}
            placeholder="Add optional approval remarks..."
            placeholderTextColor={MOBILE_THEME.colors.secondaryText}
            style={styles.input}
          />
        </View>
      ) : (
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: MOBILE_THEME.colors.onErrorContainer }]}>
            Mandatory Rejection Reason *
          </Text>
          <TextInput
            value={remarks}
            onChangeText={onChangeRemarks}
            multiline
            numberOfLines={3}
            placeholder="Specify defect, chainage, and corrective action required..."
            placeholderTextColor={MOBILE_THEME.colors.secondaryText}
            style={[styles.input, styles.rejectInput]}
          />
        </View>
      )}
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
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  optionCard: {
    flex: 1,
    minHeight: 78,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  optionInactive: {
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    backgroundColor: MOBILE_THEME.colors.surface,
  },
  approveActive: {
    borderWidth: 2,
    borderColor: MOBILE_THEME.colors.success,
    backgroundColor: MOBILE_THEME.colors.successContainer,
  },
  rejectActive: {
    borderWidth: 2,
    borderColor: MOBILE_THEME.colors.error,
    backgroundColor: MOBILE_THEME.colors.errorContainer,
  },
  optionLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: MOBILE_THEME.colors.onSurface,
    backgroundColor: MOBILE_THEME.colors.surface,
  },
  rejectInput: {
    minHeight: 72,
    borderColor: MOBILE_THEME.colors.error,
    textAlignVertical: 'top',
  },
});
