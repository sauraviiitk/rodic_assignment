import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MOBILE_THEME } from '@/config/theme';

export const OfflineBanner: React.FC<{ message?: string }> = ({
  message = 'You are working offline. All saved inspections will be synchronized automatically when the internet connection returns.',
}) => {
  return (
    <View style={styles.banner}>
      <MaterialIcons
        name="wifi-off"
        size={18}
        color={MOBILE_THEME.colors.onWarningContainer}
        style={styles.icon}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_THEME.colors.warning,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    color: MOBILE_THEME.colors.onWarningContainer,
    fontSize: 12,
    lineHeight: 16,
  },
});
