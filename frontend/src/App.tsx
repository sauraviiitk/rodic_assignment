import React from 'react';
import { AppRouter } from './router';
import { AuthProvider } from './store/AuthContext';
import { RFIProvider } from './store/RFIContext';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <RFIProvider>
        <AppRouter />
      </RFIProvider>
    </AuthProvider>
  );
};

export default App;
