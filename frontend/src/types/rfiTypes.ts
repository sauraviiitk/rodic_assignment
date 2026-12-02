import type {
  AuditAction,
  PhotoUploadStatus,
  RFIDecision,
  RFILayer,
  RFIStatus,
} from './enumTypes';

export interface GPSLocation {
  lat: number;
  lng: number;
}

export interface RFIPhotoSize {
  width: number;
  height: number;
  bytes: number;
}

export interface RFIPhoto {
  id: string;
  url?: string;
  originalPath?: string;
  fileName?: string;
  capturedAt?: string;
  gps?: GPSLocation;
  size?: RFIPhotoSize;
  uploadStatus: PhotoUploadStatus;
  uploadAttempts: number;
  cloudinaryPublicId?: string;
}

export interface RFI {
  _id: string;
  displayId?: string;
  package: string;
  chainageFrom: number;
  chainageTo: number;
  layer: RFILayer;
  description: string;
  location?: string;
  status: RFIStatus;
  contractor: string;
  assignedEngineer?: string;
  assignedEngineerName?: string;
  assignedEngineerEmail?: string;
  decision?: RFIDecision;
  decisionReason?: string;
  decidedBy?: string;
  submittedAt?: string;
  inspectedAt?: string;
  decidedAt?: string;
  gpsLocation?: GPSLocation;
  photos: RFIPhoto[];
  inspectionUuid?: string;
  inspectionUuidHistory?: string[];
  version: number;
  resubmissionCount: number;
  phoneTime?: string;
  serverReceiveTime?: string;
  clockOffset?: number;
  lateSync?: boolean;
  suspiciousClock?: boolean;
  auditEntryCount?: number;
  isOverdue: boolean;
  daysOverdue: number;
  lastEditor?: string;
  lastEditedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  _id: string;
  entityId: string;
  entityType: 'RFI' | 'Inspection' | 'Photo';
  action: AuditAction;
  changedBy: string;
  changedByName?: string;
  changedAt: string;
  oldValue?: unknown;
  newValue?: unknown;
  field?: string;
}

export interface RFIFilters {
  search?: string;
  status?: RFIStatus | '';
  package?: string;
  layer?: RFILayer | '';
  engineer?: string;
  overdueOnly?: boolean;
  sortOrder?: 'desc' | 'asc';
}

export interface CreateRFIPayload {
  package: string;
  chainageFrom: number;
  chainageTo: number;
  layer: RFILayer;
  description: string;
  assignedEngineer?: string;
  location?: string;
}

export interface UpdateRFIPayload {
  package?: string;
  chainageFrom?: number;
  chainageTo?: number;
  layer?: RFILayer;
  description?: string;
  location?: string;
  assignedEngineer?: string;
}
