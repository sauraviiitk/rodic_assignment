import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import type { RootStackParamList } from '@/navigation/types';
import { ConflictScreen } from '@/screens/ConflictScreen';
import { InspectionScreen } from '@/screens/InspectionScreen';
import { LoginScreen } from '@/screens/LoginScreen';
import { RFIDetailScreen } from '@/screens/RFIDetailScreen';
import { SplashScreen } from '@/screens/SplashScreen';
import { useAuth } from '@/store/AuthContext';
import { TabNavigator } from './TabNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const StackNavigator: React.FC = () => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return null;
  }

  return (
    <Stack.Navigator
      initialRouteName={isAuthenticated ? 'MainTabs' : 'Splash'}
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="MainTabs" component={TabNavigator} />
      <Stack.Screen name="RFIDetail" component={RFIDetailScreen} />
      <Stack.Screen name="InspectionForm" component={InspectionScreen} />
      <Stack.Screen name="ConflictResolution" component={ConflictScreen} />
    </Stack.Navigator>
  );
};
