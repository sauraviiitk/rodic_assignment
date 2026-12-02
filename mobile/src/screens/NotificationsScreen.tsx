import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '@/components/AppHeader';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList, RootStackParamList } from '@/navigation/types';
import { useMobileRFI } from '@/store/MobileRFIContext';
import type { MobileNotification } from '@/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'AlertsTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const NotificationsScreen: React.FC<Props> = ({ navigation }) => {
  const { notifications, markAllNotificationsRead } = useMobileRFI();

  const iconForType = (type: MobileNotification['type']) => {
    switch (type) {
      case 'conflict':
        return { name: 'merge-type' as const, color: MOBILE_THEME.colors.error };
      case 'overdue':
        return { name: 'schedule' as const, color: MOBILE_THEME.colors.warning };
      case 'upload_failed':
        return { name: 'cloud-off' as const, color: MOBILE_THEME.colors.error };
      case 'assigned':
        return { name: 'assignment' as const, color: MOBILE_THEME.colors.primary };
      default:
        return { name: 'cloud-done' as const, color: MOBILE_THEME.colors.success };
    }
  };

  const handlePressNotif = (item: MobileNotification) => {
    if (item.type === 'conflict') {
      navigation.navigate('ConflictResolution', { rfiId: item.rfiId });
    } else if (item.type === 'upload_failed') {
      navigation.navigate('SyncTab');
    } else if (item.type === 'assigned') {
      navigation.navigate('MyRFIsTab');
    } else {
      navigation.navigate('RFIDetail', { rfiId: item.rfiId });
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Notifications"
        rightAction={
          <TouchableOpacity onPress={markAllNotificationsRead} style={styles.markReadBtn}>
            <Text style={styles.markReadText}>Mark all read</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {notifications.map((item) => {
          const icon = iconForType(item.type);
          const borderColor =
            item.type === 'conflict'
              ? MOBILE_THEME.colors.error
              : item.type === 'overdue'
              ? MOBILE_THEME.colors.warning
              : MOBILE_THEME.colors.border;

          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => handlePressNotif(item)}
              style={[
                styles.card,
                {
                  borderColor,
                  backgroundColor: item.unread
                    ? MOBILE_THEME.colors.surface
                    : MOBILE_THEME.colors.background,
                },
              ]}
            >
              <MaterialIcons name={icon.name} size={22} color={icon.color} style={styles.icon} />
              <View style={styles.body}>
                <View style={styles.topRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  {item.unread && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.message}>{item.message}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.rfiId}>{item.rfiDisplayId}</Text>
                  <Text style={styles.timeText}>{item.timestampLabel}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MOBILE_THEME.colors.background },
  markReadBtn: {
    backgroundColor: MOBILE_THEME.colors.deepNavy,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  markReadText: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onPrimary,
  },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 10, paddingBottom: 28 },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  icon: { marginTop: 2 },
  body: { flex: 1, gap: 4 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 13, fontWeight: '600', color: MOBILE_THEME.colors.onSurface },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
  },
  message: { fontSize: 12, color: MOBILE_THEME.colors.secondaryText, lineHeight: 17 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  rfiId: { fontFamily: 'monospace', fontSize: 11, color: MOBILE_THEME.colors.primary },
  timeText: { fontSize: 11, color: MOBILE_THEME.colors.secondaryText },
});
