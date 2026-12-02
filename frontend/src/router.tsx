import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PrivateRoutes } from '@/web/routes/privateRoutes';
import { PublicRoutes } from '@/web/routes/publicRoutes';
import { CreateRFIScreen } from '@/web/screens/CreateRFIScreen';
import { DashboardScreen } from '@/web/screens/DashboardScreen';
import { LoginScreen } from '@/web/screens/LoginScreen';
import { OverdueDashboard } from '@/web/screens/OverdueDashboard';
import { RFIDetailScreen } from '@/web/screens/RFIDetailScreen';
import { RFIListScreen } from '@/web/screens/RFIListScreen';

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicRoutes />}>
          <Route path="/login" element={<LoginScreen />} />
        </Route>

        <Route element={<PrivateRoutes />}>
          <Route path="/dashboard" element={<DashboardScreen />} />
          <Route path="/rfis" element={<RFIListScreen />} />
          <Route path="/rfis/new" element={<CreateRFIScreen />} />
          <Route path="/rfis/:id" element={<RFIDetailScreen />} />
          <Route path="/rfis/:id/edit" element={<CreateRFIScreen />} />
          <Route path="/overdue" element={<OverdueDashboard />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
