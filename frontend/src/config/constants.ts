import type { RFILayer, RFIStatus } from '@/types';

export const API_ENDPOINTS = {
  LOGIN: '/users/login',
  REGISTER: '/users/register',
  ME: '/users/me',
  RFIS: '/rfis',
  RFI_DETAIL: (id: string) => `/rfis/${id}`,
  RFI_SUBMIT: (id: string) => `/rfis/${id}/submit`,
  RFI_RESUBMIT: (id: string) => `/rfis/${id}/resubmit`,
  RFI_PHOTOS: (id: string) => `/rfis/${id}/photos`,
  RFI_SYNC: (id: string) => `/rfis/${id}/sync`,
} as const;

export const SLA_HOURS = 48;
export const MAX_RESUBMISSIONS = 2; // 3rd rejection closes RFI (Variant D)
export const MAX_PHOTO_DIMENSION = 1920;
export const PHOTO_JPEG_QUALITY = 0.8;
export const MAX_PHOTO_SIZE_MB = 10;

export const PROJECT_OPTIONS = [
  { id: 'NH-48', label: 'NH-48 Six-Laning (Pkg 01–04)', fullName: 'NH-48 Six-Laning Corridor' },
  { id: 'DME-11', label: 'Delhi–Mumbai Expwy (Pkg 11)', fullName: 'Delhi–Mumbai Expressway (Pkg 11)' },
  { id: 'BHARAT-02', label: 'Bharatmala Ring Road Ph-II', fullName: 'Bharatmala Ring Road Ph-II' },
] as const;

export const PACKAGE_OPTIONS = [
  { value: 'Pkg-01', label: 'Pkg-01 (Km 00+000 to Km 12+000)' },
  { value: 'Pkg-02', label: 'Pkg-02 (Km 12+000 to Km 28+500)' },
  { value: 'Pkg-03', label: 'Pkg-03 (Km 28+500 to Km 42+000)' },
  { value: 'Pkg-04', label: 'Pkg-04 (Km 42+000 to Km 58+000)' },
] as const;

export const LAYER_OPTIONS: Array<{ value: RFILayer; label: string }> = [
  { value: 'GSB', label: 'Granular Sub-Base (GSB)' },
  { value: 'WMM', label: 'Wet Mix Macadam (WMM)' },
  { value: 'DBM', label: 'Dense Bituminous Macadam (DBM)' },
  { value: 'Subgrade', label: 'Subgrade Embankment' },
  { value: 'Embankment', label: 'Embankment Top Layer' },
  { value: 'BC', label: 'Bituminous Concrete (BC)' },
];

export const ENGINEER_DIRECTORY = [
  {
    id: 'engineer1@rodic.com',
    code: 'RC-ENG-1042',
    name: 'Er. Rajesh Kulkarni',
    role: 'Senior Resident Engineer · Pkg-02 & Pkg-03',
  },
  {
    id: 'engineer2@rodic.com',
    code: 'RC-ENG-1089',
    name: 'Er. Ananya Deshmukh',
    role: 'Highway Quality Engineer · Pkg-04',
  },
  {
    id: 'engineer3@rodic.com',
    code: 'RC-ENG-1015',
    name: 'Er. Suresh Nair',
    role: 'Structural Inspection Lead · Pkg-01',
  },
] as const;

// Editable until inspection starts; a rejected RFI can be corrected before resubmission.
export const EDITABLE_STATUSES: ReadonlyArray<RFIStatus> = ['Draft', 'Submitted', 'Rejected'];

export const ALL_STATUSES: ReadonlyArray<RFIStatus> = [
  'Draft',
  'Submitted',
  'Inspected',
  'Approved',
  'Rejected',
  'Closed',
];
