import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getApiErrorMessage } from '@/config/api';
import { ENGINEER_DIRECTORY } from '@/config/constants';
import { DEMO_AUDIT_LOGS, DEMO_RFIS } from '@/services/demoData';
import * as rfidService from '@/services/rfidService';
import { useAuth } from '@/hooks/useAuth';
import type {
  AuditLogEntry,
  CreateRFIPayload,
  RFI,
  RFIFilters,
  RFIPhoto,
  UpdateRFIPayload,
} from '@/types';

interface CreateAndMaybeSubmitOptions {
  submitImmediately: boolean;
  photos?: RFIPhoto[];
}

interface RFIContextValue {
  rfis: RFI[];
  currentRFI: RFI | null;
  currentAudit: AuditLogEntry[];
  isOnline: boolean;
  isLoading: boolean;
  error: string | null;
  selectedProject: string;
  setSelectedProject: (project: string) => void;
  fetchRFIs: (filters?: RFIFilters) => Promise<void>;
  fetchRFIDetail: (id: string) => Promise<{ rfi: RFI; audit: AuditLogEntry[] } | null>;
  createRFI: (payload: CreateRFIPayload, options?: CreateAndMaybeSubmitOptions) => Promise<RFI>;
  updateRFI: (id: string, updates: UpdateRFIPayload, photos?: RFIPhoto[]) => Promise<RFI>;
  submitRFI: (id: string) => Promise<RFI>;
  resubmitRFI: (id: string) => Promise<RFI>;
  clearError: () => void;
}

async function uploadPendingPhotos(rfi: RFI, photos: RFIPhoto[]): Promise<RFI> {
  let uploadedPhotos = [...rfi.photos];
  for (const photo of photos) {
    const existing = uploadedPhotos.find((item) => item.id === photo.id);
    if (existing?.uploadStatus === 'success') continue;
    const uploaded = await rfidService.uploadRFIPhoto(rfi._id, photo);
    uploadedPhotos = [...uploadedPhotos.filter((item) => item.id !== uploaded.id), uploaded];
  }
  return { ...rfi, photos: uploadedPhotos };
}

export const RFIContext = createContext<RFIContextValue | null>(null);

export const RFIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isDemo, user } = useAuth();
  const [rfis, setRfis] = useState<RFI[]>([]);
  const [currentRFI, setCurrentRFI] = useState<RFI | null>(null);
  const [currentAudit, setCurrentAudit] = useState<AuditLogEntry[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState('NH-48 Six-Laning (Pkg 01–04)');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const fetchRFIs = useCallback(
    async (filters: RFIFilters = {}) => {
      if (!isAuthenticated) return;
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          setRfis((prev) => (prev.length > 0 ? prev : DEMO_RFIS));
          return;
        }
        const list = await rfidService.getRFIs(filters);
        setRfis(list);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load RFIs.'));
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, isDemo]
  );

  useEffect(() => {
    if (isAuthenticated) {
      void fetchRFIs();
    } else {
      setRfis([]);
      setCurrentRFI(null);
      setCurrentAudit([]);
    }
  }, [isAuthenticated, fetchRFIs]);

  const fetchRFIDetail = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          const found = (rfis.length > 0 ? rfis : DEMO_RFIS).find((item) => item._id === id) ?? null;
          if (!found) {
            setError('RFI not found.');
            return null;
          }
          const audit = DEMO_AUDIT_LOGS[id] ?? [
            {
              _id: `aud_${id}_1`,
              entityId: id,
              entityType: 'RFI',
              action: 'create',
              changedBy: found.contractor,
              changedByName: user?.name || 'Contractor',
              changedAt: found.createdAt,
              field: 'full_record',
            },
          ];
          setCurrentRFI(found);
          setCurrentAudit(audit);
          return { rfi: found, audit };
        }
        const data = await rfidService.getRFI(id);
        setCurrentRFI(data.rfi);
        setCurrentAudit(data.audit);
        return data;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load RFI details.'));
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [isDemo, rfis, user?.name]
  );

  const createRFI = useCallback(
    async (
      payload: CreateRFIPayload,
      options: CreateAndMaybeSubmitOptions = { submitImmediately: false }
    ) => {
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          const nowIso = new Date().toISOString();
          const numSuffix = String(420 + rfis.length);
          const created: RFI = {
            _id: `rfi_demo_${Date.now()}`,
            displayId: `RFI-2026-0${numSuffix}`,
            package: payload.package,
            chainageFrom: payload.chainageFrom,
            chainageTo: payload.chainageTo,
            layer: payload.layer,
            description: payload.description,
            location: payload.location,
            status: options.submitImmediately ? 'Submitted' : 'Draft',
            contractor: user?._id || 'demo_contractor_01',
            assignedEngineer: payload.assignedEngineer,
            assignedEngineerName: ENGINEER_DIRECTORY.find(
              (engineer) => engineer.id === payload.assignedEngineer
            )?.name,
            submittedAt: options.submitImmediately ? nowIso : undefined,
            photos: (options.photos ?? []).map((photo) => ({
              ...photo,
              uploadStatus: 'success',
              uploadAttempts: 1,
            })),
            version: options.submitImmediately ? 2 : 1,
            resubmissionCount: 0,
            isOverdue: false,
            daysOverdue: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setRfis((prev) => [created, ...prev]);
          return created;
        }

        let created = await rfidService.createRFI(payload);
        setRfis((prev) => [created, ...prev]);
        created = await uploadPendingPhotos(created, options.photos ?? []);

        if (options.submitImmediately) {
          created = await rfidService.submitRFI(created._id);
        }

        setRfis((prev) => [created, ...prev.filter((item) => item._id !== created._id)]);
        return created;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to create RFI.'));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [isDemo, rfis.length, user?._id]
  );

  const updateRFI = useCallback(
    async (id: string, updates: UpdateRFIPayload, photos: RFIPhoto[] = []) => {
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          let updatedItem: RFI | null = null;
          setRfis((prev) =>
            prev.map((item) => {
              if (item._id !== id) return item;
              updatedItem = {
                ...item,
                ...updates,
                photos: photos.map((photo) => ({
                  ...photo,
                  uploadStatus: 'success',
                  uploadAttempts: 1,
                })),
                version: item.version + 1,
                updatedAt: new Date().toISOString(),
              };
              return updatedItem;
            })
          );
          if (!updatedItem) throw new Error('RFI not found');
          setCurrentRFI(updatedItem);
          return updatedItem;
        }
        const updated = await rfidService.updateRFI(id, updates);
        const withPhotos = await uploadPendingPhotos(updated, photos);
        setRfis((prev) => prev.map((item) => (item._id === id ? withPhotos : item)));
        setCurrentRFI(withPhotos);
        return withPhotos;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to update RFI.'));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [isDemo]
  );

  const submitRFI = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          const nowIso = new Date().toISOString();
          let submittedItem: RFI | null = null;
          setRfis((prev) =>
            prev.map((item) => {
              if (item._id !== id) return item;
              submittedItem = {
                ...item,
                status: 'Submitted',
                submittedAt: nowIso,
                version: item.version + 1,
                updatedAt: nowIso,
              };

              return submittedItem;
            })
          );
          if (!submittedItem) throw new Error('RFI not found');
          setCurrentRFI(submittedItem);
          return submittedItem;
        }
        const updated = await rfidService.submitRFI(id);
        setRfis((prev) => prev.map((item) => (item._id === id ? updated : item)));
        setCurrentRFI(updated);
        return updated;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to submit RFI.'));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [isDemo]
  );

  const resubmitRFI = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);
      try {
        if (isDemo) {
          const nowIso = new Date().toISOString();
          let resubmittedItem: RFI | null = null;
          setRfis((prev) =>
            prev.map((item) => {
              if (item._id !== id) return item;
              resubmittedItem = {
                ...item,
                status: 'Submitted',
                decision: undefined,
                decisionReason: undefined,
                decidedAt: undefined,
                inspectedAt: undefined,
                submittedAt: nowIso,
                version: item.version + 1,
                updatedAt: nowIso,
              };
              return resubmittedItem;
            })
          );
          if (!resubmittedItem) throw new Error('RFI not found');
          setCurrentRFI(resubmittedItem);
          return resubmittedItem;
        }
        const updated = await rfidService.resubmitRFI(id);
        setRfis((prev) => prev.map((item) => (item._id === id ? updated : item)));
        setCurrentRFI(updated);
        return updated;
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to resubmit RFI.'));
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [isDemo]
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<RFIContextValue>(
    () => ({
      rfis,
      currentRFI,
      currentAudit,
      isOnline,
      isLoading,
      error,
      selectedProject,
      setSelectedProject,
      fetchRFIs,
      fetchRFIDetail,
      createRFI,
      updateRFI,
      submitRFI,
      resubmitRFI,
      clearError,
    }),
    [
      rfis,
      currentRFI,
      currentAudit,
      isOnline,
      isLoading,
      error,
      selectedProject,
      fetchRFIs,
      fetchRFIDetail,
      createRFI,
      updateRFI,
      submitRFI,
      resubmitRFI,
      clearError,
    ]
  );

  return <RFIContext.Provider value={value}>{children}</RFIContext.Provider>;
};
