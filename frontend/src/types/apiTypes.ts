import type { AuditLogEntry, RFI } from './rfiTypes';

export interface ApiSuccessResponse<T> {
  status: 'success';
  results?: number;
  data: T;
}

export interface ApiErrorResponse {
  status: 'fail' | 'error';
  message: string;
}

export interface RFIListResponse {
  rfis: RFI[];
  results: number;
}

export interface RFIDetailResponse {
  rfi: RFI;
  audit: AuditLogEntry[];
}

export interface SyncRFIPayload {
  inspectionUuid: string;
  localVersion?: number;
  localDecision?: {
    action: 'approve' | 'reject';
    reason?: string;
  };
  phoneTime?: string;
  photoUuids?: string[];
  changes?: Record<string, unknown>;
}
