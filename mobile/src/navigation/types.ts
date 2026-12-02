import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  HomeTab: undefined;
  MyRFIsTab: { initialFilter?: 'all' | 'pending' | 'inspected' | 'approved' | 'rejected' | 'overdue' } | undefined;
  SyncTab: undefined;
  AlertsTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  RFIDetail: { rfiId: string };
  InspectionForm: { rfiId: string };
  ConflictResolution: { rfiId: string };
};
