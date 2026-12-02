import type { UserRole } from './enumTypes';

export interface MobileUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  employeeCode?: string;
  designation?: string;
  projectName?: string;
  phone?: string;
}

export interface MobileAuthSession {
  user: MobileUser;
  token: string;
  isDemo?: boolean;
  cachedAt: string;
}
