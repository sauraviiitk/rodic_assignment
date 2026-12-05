export const MOBILE_ENDPOINTS = {
  LOGIN: '/users/login',
  ME: '/users/me',
  PUSH_TOKEN: '/users/push-token',
  TIME_PROOF: '/users/time-proof',
  RFIS: '/rfis',
  RFI_DETAIL: (id: string) => `/rfis/${id}`,
  RFI_INSPECT: (id: string) => `/rfis/${id}/inspect`,
  RFI_PHOTOS: (id: string) => `/rfis/${id}/photos`,
  RFI_APPROVE: (id: string) => `/rfis/${id}/approve`,
  RFI_REJECT: (id: string) => `/rfis/${id}/reject`,
  RFI_SYNC: (id: string) => `/rfis/${id}/sync`,
} as const;

export const SLA_HOURS = 48;
export const CLOCK_OFFSET_THRESHOLD_MIN = 30;
export const LATE_SYNC_THRESHOLD_HOURS = 24;
export const LOW_STORAGE_THRESHOLD_MB = 100;
export const MAX_PHOTO_DIMENSION = 1920;
export const PHOTO_JPEG_QUALITY = 0.8;
export const MAX_SYNC_RETRIES = 10;
export const APP_VERSION = '2.4.0';
