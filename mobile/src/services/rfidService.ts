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
  inspectionNotes?: string;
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
  inspectionHistory?: Array<{
    inspectionUuid: string;
    engineer: string | { name?: string };
    decision?: 'Approved' | 'Rejected';
    notes?: string;
    phoneTime?: string;
    serverReceiveTime: string;
    photoIds: string[];
    conflictDetected: boolean;
    ruleApplied: string;
  }>;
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
  const history = raw.inspectionHistory ?? [];
  const latestInspection = history[history.length - 1];
  const decisions = history.filter((inspection) => inspection.decision);
  const conflictingDecisions =
    latestInspection?.conflictDetected && decisions.length >= 2
      ? decisions.slice(-2)
      : undefined;
  const photoById = new Map((raw.photos ?? []).map((photo) => [photo.id, photo]));
  const conflictDetails =
    conflictingDecisions?.[1].decision === 'Rejected' &&
    conflictingDecisions[0].decision &&
    conflictingDecisions[1].decision
      ? {
          rfiId: raw._id,
          displayId: `RFI-2026-${suffix}`,
          layer: raw.layer,
          ruleApplied: conflictingDecisions[1].ruleApplied,
          finalDecision: 'Rejected' as const,
          engineerOne: {
            name:
              typeof conflictingDecisions[0].engineer === 'string'
                ? 'Engineer'
                : conflictingDecisions[0].engineer.name || 'Engineer',
            decision: conflictingDecisions[0].decision,
            submittedAt:
              conflictingDecisions[0].phoneTime || conflictingDecisions[0].serverReceiveTime,
            inspectionId: conflictingDecisions[0].inspectionUuid,
            notes: conflictingDecisions[0].notes || '',
            photoUri: photoById.get(conflictingDecisions[0].photoIds[0])?.url,
          },
          engineerTwo: {
            name:
              typeof conflictingDecisions[1].engineer === 'string'
                ? 'Engineer'
                : conflictingDecisions[1].engineer.name || 'Engineer',
            decision: conflictingDecisions[1].decision,
            submittedAt:
              conflictingDecisions[1].phoneTime || conflictingDecisions[1].serverReceiveTime,
            inspectionId: conflictingDecisions[1].inspectionUuid,
            notes: conflictingDecisions[1].notes || '',
            photoUri: photoById.get(conflictingDecisions[1].photoIds[0])?.url,
          },
        }
      : undefined;
  return {
    _id: raw._id,
    displayId: `RFI-2026-${suffix}`,
    projectName: undefined,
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
    inspectionNotes: raw.inspectionNotes,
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
    hasConflict: Boolean(latestInspection?.conflictDetected),
    conflictMessage: latestInspection?.ruleApplied,
    conflictDetails,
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

export async function fetchTrustedTimeProof(): Promise<string> {
  const response = await api.post<{
    status: string;
    data: { timeProof: string };
  }>(MOBILE_ENDPOINTS.TIME_PROOF, { phoneTime: new Date().toISOString() });
  return response.data.data.timeProof;
}

export async function syncInspectionToServer(params: {
  rfiId: string;
  inspectionUuid: string;
  localVersion: number;
  decision: 'approve' | 'reject';
  reason?: string;
  notes?: string;
  gpsLocation?: GPSLocation;
  phoneTime: string;
  trustedTimeProof?: string;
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
    trustedTimeProof: params.trustedTimeProof,
    photoUuids: params.photoUuids,
    notes: params.notes,
    gpsLocation: params.gpsLocation,
  });

  return {
    rfi: mapBackendRFI(response.data.data.rfi),
    conflictDetected: Boolean(response.data.data.conflictDetected),
    idempotent: Boolean(response.data.data.idempotent),
    ruleApplied: response.data.data.ruleApplied,
  };
}
