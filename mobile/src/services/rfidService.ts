import api from '@/config/api';
import { MOBILE_ENDPOINTS } from '@/config/constants';
import type { GPSLocation, MobileRFI, RFILayer, RFIStatus } from '@/types';

interface BackendRFI {
  _id: string;
  package: string;
  chainageFrom: number;
  chainageTo: number;
  layer: RFILayer;
  location?: string;
  description: string;
  assignedEngineerName?: string;
  status: RFIStatus;
  decision?: 'Approved' | 'Rejected';
  decisionReason?: string;
  submittedAt?: string;
  inspectedAt?: string;
  decidedAt?: string;
  gpsLocation?: GPSLocation;
  photos?: Array<{
    id: string;
    url?: string;
    originalPath?: string;
    capturedAt?: string;
    uploadStatus: 'pending' | 'success' | 'failed';
    uploadAttempts: number;
    cloudinaryPublicId?: string;
  }>;
  inspectionUuid?: string;
  version: number;
  resubmissionCount: number;
  phoneTime?: string;
  serverReceiveTime?: string;
  clockOffset?: number;
  lateSync?: boolean;
  suspiciousClock?: boolean;
  isOverdue: boolean;
  daysOverdue: number;
  createdAt: string;
  updatedAt: string;
}

function mapBackendRFI(raw: BackendRFI): MobileRFI {
  const suffix = raw._id.slice(-3).toUpperCase();
  return {
    _id: raw._id,
    displayId: `RFI-2026-${suffix}`,
    projectName: 'National Highway Development Project (NH-44)',
    package: raw.package,
    chainageFrom: raw.chainageFrom,
    chainageTo: raw.chainageTo,
    layer: raw.layer,
    location: raw.location,
    description: raw.description,
    assignedEngineerName: raw.assignedEngineerName,
    status: raw.status,
    decision: raw.decision,
    decisionReason: raw.decisionReason,
    submittedAt: raw.submittedAt,
    inspectedAt: raw.inspectedAt,
    decidedAt: raw.decidedAt,
    gpsLocation: raw.gpsLocation,
    photos: (raw.photos ?? []).map((p) => ({
      id: p.id,
      inspectionId: raw.inspectionUuid || '',
      rfiId: raw._id,
      filePath: p.url || p.originalPath || '',
      fileName: `${p.id}.jpg`,
      capturedAt: p.capturedAt || raw.createdAt,
      uploadStatus: p.uploadStatus,
      uploadAttempts: p.uploadAttempts,
      cloudinaryPublicId: p.cloudinaryPublicId || p.id,
      remoteUrl: p.url,
    })),
    inspectionUuid: raw.inspectionUuid,
    version: raw.version,
    resubmissionCount: raw.resubmissionCount,
    phoneTime: raw.phoneTime,
    serverReceiveTime: raw.serverReceiveTime,
    clockOffset: raw.clockOffset,
    lateSync: raw.lateSync,
    suspiciousClock: raw.suspiciousClock,
    isOverdue: raw.isOverdue,
    daysOverdue: raw.daysOverdue,
    syncStatus: 'synced',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function fetchAssignedRFIs(): Promise<MobileRFI[]> {
  const response = await api.get<{
    status: string;
    data: { rfis: BackendRFI[] };
  }>(MOBILE_ENDPOINTS.RFIS);
  return response.data.data.rfis.map(mapBackendRFI);
}

export async function syncInspectionToServer(params: {
  rfiId: string;
  inspectionUuid: string;
  localVersion: number;
  decision: 'approve' | 'reject';
  reason?: string;
  phoneTime: string;
  photoUuids: string[];
}): Promise<{
  rfi: MobileRFI;
  conflictDetected: boolean;
  idempotent: boolean;
  ruleApplied?: string;
}> {
  const response = await api.post<{
    status: string;
    data: {
      rfi: BackendRFI;
      conflictDetected?: boolean;
      idempotent?: boolean;
      ruleApplied?: string;
    };
  }>(MOBILE_ENDPOINTS.RFI_SYNC(params.rfiId), {
    inspectionUuid: params.inspectionUuid,
    localVersion: params.localVersion,
    localDecision: {
      action: params.decision,
      reason: params.reason,
    },
    phoneTime: params.phoneTime,
    photoUuids: params.photoUuids,
  });

  return {
    rfi: mapBackendRFI(response.data.data.rfi),
    conflictDetected: Boolean(response.data.data.conflictDetected),
    idempotent: Boolean(response.data.data.idempotent),
    ruleApplied: response.data.data.ruleApplied,
  };
}
