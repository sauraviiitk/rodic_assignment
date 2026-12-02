import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOBILE_THEME } from '@/config/theme';
import { useMobileRFI } from '@/store/MobileRFIContext';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onPressNotifications?: () => void;
  rightAction?: React.ReactNode;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  onBack,
  onPressNotifications,
  rightAction,
}) => {
  const insets = useSafeAreaInsets();
  const { isOnline, toggleSimulatedOffline, notifications } = useMobileRFI();
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.left}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            accessibilityLabel="Go back"
            style={styles.backBtn}
          >
            <MaterialIcons name="arrow-back" size={22} color={MOBILE_THEME.colors.onPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.rcBadge}>
            <Text style={styles.rcText}>RC</Text>
          </View>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.right}>
        <TouchableOpacity
          onPress={toggleSimulatedOffline}
          style={[
            styles.netPill,
            isOnline ? styles.netPillOnline : styles.netPillOffline,
          ]}
        >
          <View
            style={[
              styles.netDot,
              {
                backgroundColor: isOnline
                  ? MOBILE_THEME.colors.success
                  : MOBILE_THEME.colors.error,
              },
            ]}
          />
          <Text
            style={[
              styles.netLabel,
              {
                color: isOnline
                  ? MOBILE_THEME.colors.onSuccessContainer
                  : MOBILE_THEME.colors.onWarningContainer,
              },
            ]}
          >
            {isOnline ? 'Online' : 'Offline'}
          </Text>
        </TouchableOpacity>

        {rightAction ??
          (onPressNotifications ? (
            <TouchableOpacity
              onPress={onPressNotifications}
              accessibilityLabel={`Notifications, ${unreadCount} unread`}
              style={styles.notifBtn}
            >
              <MaterialIcons
                name="notifications"
                size={22}
                color={MOBILE_THEME.colors.onPrimary}
              />
              {unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          ) : null)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: MOBILE_THEME.colors.deepNavy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rcBadge: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: MOBILE_THEME.colors.deepNavy,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rcText: {
    color: MOBILE_THEME.colors.onPrimary,
    fontWeight: '700',
    fontSize: 12,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: MOBILE_THEME.colors.onPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    color: MOBILE_THEME.colors.lightBlue,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  netPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
    minHeight: 30,
  },
  netPillOffline: {
    backgroundColor: MOBILE_THEME.colors.warningContainer,
  },
  netPillOnline: {
    backgroundColor: MOBILE_THEME.colors.successContainer,
  },
  netDot: {
    width: 8,
    height: 8,
    borderRadius: 9999,
  },
  netLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 9999,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    color: MOBILE_THEME.colors.onAccentOrange,
    fontSize: 10,
    fontWeight: '700',
  },
});
