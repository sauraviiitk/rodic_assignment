import { MaterialIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { MOBILE_THEME } from '@/config/theme';
import type { MainTabParamList } from '@/navigation/types';
import { HomeScreen } from '@/screens/HomeScreen';
import { NotificationsScreen } from '@/screens/NotificationsScreen';
import { ProfileSettingsScreen } from '@/screens/ProfileSettingsScreen';
import { RFIListScreen } from '@/screens/RFIListScreen';
import { SyncCenterScreen } from '@/screens/SyncCenterScreen';
import { useMobileRFI } from '@/store/MobileRFIContext';

const Tab = createBottomTabNavigator<MainTabParamList>();

export const TabNavigator: React.FC = () => {
  const { outbox, notifications } = useMobileRFI();
  const pendingCount = outbox.filter((i) => i.status === 'pending' || i.status === 'failed').length;
  const unreadCount = notifications.filter((n) => n.unread).length;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: MOBILE_THEME.colors.primary,
        tabBarInactiveTintColor: MOBILE_THEME.colors.secondaryText,
        tabBarStyle: {
          height: 68,
          paddingTop: 6,
          paddingBottom: 10,
          backgroundColor: MOBILE_THEME.colors.surface,
          borderTopColor: MOBILE_THEME.colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="home" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="MyRFIsTab"
        component={RFIListScreen}
        options={{
          title: 'My RFIs',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="assignment" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="SyncTab"
        component={SyncCenterScreen}
        options={{
          title: 'Sync',
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: MOBILE_THEME.colors.accentOrange,
            color: MOBILE_THEME.colors.onAccentOrange,
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarIcon: ({ color, size }) => <MaterialIcons name="sync" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="AlertsTab"
        component={NotificationsScreen}
        options={{
          title: 'Alerts',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: MOBILE_THEME.colors.accentOrange,
            color: MOBILE_THEME.colors.onAccentOrange,
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="notifications" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileSettingsScreen}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="person" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};
