import './src/services/backgroundSync';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Navigator } from './src/navigation/Navigator';
import { AuthProvider } from './src/store/AuthContext';
import { MobileRFIProvider } from './src/store/MobileRFIContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <MobileRFIProvider>
          <StatusBar style="light" />
          <Navigator />
        </MobileRFIProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
