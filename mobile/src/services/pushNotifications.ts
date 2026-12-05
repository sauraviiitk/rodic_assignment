import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '@/config/api';
import { MOBILE_ENDPOINTS } from '@/config/constants';

const PUSH_TOKEN_STORAGE_KEY = 'rodic_mobile_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerPushNotifications(): Promise<void> {
  if (!Device.isDevice) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'RFI assignments',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      sound: 'default',
    });
  }

  const permissions = await Notifications.getPermissionsAsync();
  const finalStatus = permissions.granted
    ? permissions.status
    : (await Notifications.requestPermissionsAsync()).status;
  if (finalStatus !== 'granted') return;

  const projectId =
    Constants.easConfig?.projectId ??
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  if (!projectId) {
    throw new Error('Expo project ID is required to register push notifications');
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.post(MOBILE_ENDPOINTS.PUSH_TOKEN, { token });
  await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
}

export async function unregisterPushNotifications(): Promise<void> {
  const token = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
  if (!token) return;

  try {
    await api.delete(MOBILE_ENDPOINTS.PUSH_TOKEN, { data: { token } });
  } finally {
    await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
  }
}
