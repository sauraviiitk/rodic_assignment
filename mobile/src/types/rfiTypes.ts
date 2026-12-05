import type { RFIDecision, RFILayer, RFIStatus, SyncStatus, UploadStatus } from './enumTypes';

export interface GPSLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  capturedAt?: string;
}

export interface LocalPhoto {
  id: string;
  inspectionId: string;
  rfiId: string;
  filePath: string;
  fileName: string;
  capturedAt: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  uploadStatus: UploadStatus;
  uploadAttempts: number;
  cloudinaryPublicId: string;
  remoteUrl?: string;
}

export interface MobileRFI {
  _id: string;
  displayId: string;
  projectName?: string;
  package: string;
  chainageFrom: number;
  chainageTo: number;
  layer: RFILayer;
  location?: string;
  description: string;
  contractorName?: string;
  assignedEngineerName?: string;
  status: RFIStatus;
  decision?: RFIDecision;
  decisionReason?: string;
  submittedAt?: string;
  inspectedAt?: string;
  decidedAt?: string;
  gpsLocation?: GPSLocation;
  inspectionNotes?: string;
  photos: LocalPhoto[];
  inspectionUuid?: string;
  version: number;
  resubmissionCount: number;
  phoneTime?: string;
  hasConflict?: boolean;
  conflictMessage?: string;
  serverReceiveTime?: string;
  clockOffset?: number;
  lateSync?: boolean;
  suspiciousClock?: boolean;
  isOverdue: boolean;
  overdueHours?: number;
  daysOverdue: number;
  syncStatus: SyncStatus;
  conflictDetails?: ConflictRecord;
  createdAt: string;
  updatedAt: string;
}

export interface SyncOutboxItem {
  id: string;
  rfiId: string;
  displayId: string;
  inspectionUuid: string;
  localVersion: number;
  decision: 'approve' | 'reject';
  reason?: string;
  notes?: string;
  gpsLocation?: GPSLocation;
  phoneTime: string;
  trustedTimeProof?: string;
  conflictDetected?: boolean;
  conflictRuleApplied?: string;
  conflictNotificationSent?: boolean;
  photoIds: string[];
  status: 'pending' | 'in_progress' | 'success' | 'failed';
  retryCount: number;
  errorMessage?: string;
  /** True when the last failure was a network/server outage that must keep retrying. */
  lastErrorTransient?: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface ConflictRecord {
  rfiId: string;
  displayId: string;
  layer: RFILayer;
  ruleApplied: string;
  finalDecision: 'Rejected';
  engineerOne: {
    name: string;
    decision: 'Approved' | 'Rejected';
    submittedAt: string;
    inspectionId: string;
    notes: string;
    photoUri?: string;
  };
  engineerTwo: {
    name: string;
    decision: 'Approved' | 'Rejected';
    submittedAt: string;
    inspectionId: string;
    notes: string;
    photoUri?: string;
  };
}

export interface MobileNotification {
  id: string;
  type: 'conflict' | 'overdue' | 'upload_failed' | 'assigned' | 'synced';
  title: string;
  message: string;
  rfiId: string;
  rfiDisplayId: string;
  timestampLabel: string;
  unread: boolean;
}
