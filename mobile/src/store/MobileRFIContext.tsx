import NetInfo from '@react-native-community/netinfo';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_NOTIFICATIONS,
  INITIAL_OFFLINE_RFIS,
  INITIAL_SYNC_OUTBOX,
} from '@/services/demoData';
import * as localDb from '@/services/localDb';
import * as rfidService from '@/services/rfidService';
import * as syncService from '@/services/syncService';
import { useAuth } from './AuthContext';
import { generateOutboxId } from '@/utils/uuid';
import type {
  GPSLocation,
  LocalPhoto,
  MobileNotification,
  MobileRFI,
  SyncOutboxItem,
} from '@/types';

interface SaveInspectionInput {
  rfiId: string;
  inspectionUuid: string;
  decision: 'approve' | 'reject';
  reason?: string;
  notes: string;
  gpsLocation?: GPSLocation;
  photos: LocalPhoto[];
}

interface MobileRFIContextValue {
  rfis: MobileRFI[];
  outbox: SyncOutboxItem[];
  notifications: MobileNotification[];
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedLabel: string;
  dbReady: boolean;
  toggleSimulatedOffline: () => void;
  refreshRFIs: () => Promise<void>;
  saveOfflineInspection: (input: SaveInspectionInput) => Promise<SyncOutboxItem>;
  triggerSyncNow: () => Promise<void>;
  retryFailedSyncs: () => Promise<void>;
  markAllNotificationsRead: () => void;
}

const MobileRFIContext = createContext<MobileRFIContextValue | null>(null);

export const MobileRFIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isDemo } = useAuth();
  const [rfis, setRfis] = useState<MobileRFI[]>(INITIAL_OFFLINE_RFIS);
  const [outbox, setOutbox] = useState<SyncOutboxItem[]>(INITIAL_SYNC_OUTBOX);
  const [notifications, setNotifications] = useState<MobileNotification[]>(INITIAL_NOTIFICATIONS);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [manualOfflineOverride, setManualOfflineOverride] = useState<boolean | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('Today, 09:30 AM');
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    localDb
      .initializeOfflineDatabase()
      .then(async () => {
        const cachedRfis = await localDb.loadCachedRFIs();
        const cachedOutbox = await localDb.loadSyncOutbox();
        if (!mounted) return;
        if (cachedRfis.length > 0) {
          setRfis(cachedRfis);
        } else {
          await localDb.saveCachedRFIs(INITIAL_OFFLINE_RFIS);
        }
        if (cachedOutbox.length > 0) {
          setOutbox(cachedOutbox);
        }
      })
      .finally(() => {
        if (mounted) setDbReady(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (manualOfflineOverride !== null) return;
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => unsubscribe();
  }, [manualOfflineOverride]);

  const toggleSimulatedOffline = useCallback(() => {
    setIsOnline((prev) => {
      const next = !prev;
      setManualOfflineOverride(next);
      return next;
    });
  }, []);

  const refreshRFIs = useCallback(async () => {
    if (!isAuthenticated || !isOnline || isDemo) return;
    try {
      const remote = await rfidService.fetchAssignedRFIs();
      if (remote.length > 0) {
        const pendingRfiIds = new Set(
          outbox.filter((item) => item.status !== 'success').map((item) => item.rfiId)
        );
        setRfis((prev) => {
          const localPendingMap = new Map(
            prev.filter((r) => pendingRfiIds.has(r._id)).map((r) => [r._id, r])
          );
          const merged = remote.map((r) => localPendingMap.get(r._id) ?? r);
          void localDb.saveCachedRFIs(merged);
          return merged;
        });
      }
    } catch {
      // Keep local SQLite cache if server unreachable
    }
  }, [isAuthenticated, isOnline, isDemo, outbox]);

  const saveOfflineInspection = useCallback(
    async (input: SaveInspectionInput): Promise<SyncOutboxItem> => {
      const nowIso = new Date().toISOString();
      const targetRfi = rfis.find((r) => r._id === input.rfiId);
      const uniquePhotos = Array.from(
        new Map(input.photos.map((photo) => [photo.id, photo])).values()
      );
      const outboxItem: SyncOutboxItem = {
        id: generateOutboxId(),
        rfiId: input.rfiId,
        displayId: targetRfi?.displayId || input.rfiId,
        inspectionUuid: input.inspectionUuid,
        localVersion: targetRfi?.version ?? 1,
        decision: input.decision,
        reason: input.reason,
        notes: input.notes,
        gpsLocation: input.gpsLocation,
        phoneTime: nowIso,
        photoIds: uniquePhotos.map((photo) => photo.id),
        status: 'pending',
        retryCount: 0,
        createdAt: nowIso,
      };

      const nextRfis = rfis.map((r) => {
        if (r._id !== input.rfiId) return r;
        return {
          ...r,
          status: 'Inspected' as const,
          decision: input.decision === 'approve' ? ('Approved' as const) : ('Rejected' as const),
          decisionReason: input.reason || input.notes,
          inspectedAt: nowIso,
          gpsLocation: input.gpsLocation ?? r.gpsLocation,
          photos: uniquePhotos,
          inspectionUuid: input.inspectionUuid,
          phoneTime: nowIso,
          syncStatus: 'pending' as const,
          updatedAt: nowIso,
        };
      });

      setRfis(nextRfis);
      setOutbox((prev) => [
        outboxItem,
        ...prev.filter((item) => item.inspectionUuid !== input.inspectionUuid),
      ]);

      await localDb.saveCachedRFIs(nextRfis);
      await localDb.upsertOutboxItem(outboxItem);
      for (const photo of uniquePhotos) {
        await localDb.saveLocalPhotoRecord(photo);
      }

      return outboxItem;
    },
    [rfis]
  );

  const runSync = useCallback(
    async (itemsToProcess: SyncOutboxItem[]) => {
      setIsSyncing(true);
      try {
        const result = await syncService.processSyncQueue(
          itemsToProcess,
          isDemo,
          localDb.loadLocalPhoto,
          localDb.saveLocalPhotoRecord
        );
        setOutbox(result.updatedOutbox);
        for (const item of result.updatedOutbox) {
          await localDb.upsertOutboxItem(item);
        }

        const updatedPhotos = new Map(result.photoUpdates.map((photo) => [photo.id, photo]));
        const nextRfis = rfis.map((rfi) => {
          const matching = result.updatedOutbox.find(
            (item) => item.rfiId === rfi._id && item.status === 'success'
          );
          const photos = rfi.photos.map((photo) => updatedPhotos.get(photo.id) ?? photo);
          return {
            ...rfi,
            photos,
            ...(matching ? { syncStatus: 'synced' as const } : {}),
          };
        });
        if (result.photoUpdates.length > 0 || result.syncedCount > 0) {
          setRfis(nextRfis);
          await localDb.saveCachedRFIs(nextRfis);
        }

        if (result.syncedCount > 0) {
          setLastSyncedLabel('Just now');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [isDemo, rfis]
  );

  const triggerSyncNow = useCallback(async () => {
    await runSync(outbox);
  }, [outbox, runSync]);

  const retryFailedSyncs = useCallback(async () => {
    const reset = outbox.map((item) =>
      item.status === 'failed' ? { ...item, status: 'pending' as const, retryCount: 0 } : item
    );
    await runSync(reset);
  }, [outbox, runSync]);

  // Auto-sync pending offline inspections when network returns or app restarts online
  useEffect(() => {
    if (!dbReady || !isAuthenticated || !isOnline || isSyncing) return;
    const hasPending = outbox.some((item) => item.status === 'pending');
    if (hasPending && !isDemo) {
      void runSync(outbox);
    }
  }, [dbReady, isAuthenticated, isOnline, isSyncing, isDemo, outbox, runSync]);

  // Refresh assigned RFIs from backend when online with a live account
  useEffect(() => {
    if (dbReady && isAuthenticated && isOnline && !isDemo) {
      void refreshRFIs();
    }
  }, [dbReady, isAuthenticated, isOnline, isDemo, refreshRFIs]);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const value = useMemo<MobileRFIContextValue>(
    () => ({
      rfis,
      outbox,
      notifications,
      isOnline,
      isSyncing,
      lastSyncedLabel,
      dbReady,
      toggleSimulatedOffline,
      refreshRFIs,
      saveOfflineInspection,
      triggerSyncNow,
      retryFailedSyncs,
      markAllNotificationsRead,
    }),
    [
      rfis,
      outbox,
      notifications,
      isOnline,
      isSyncing,
      lastSyncedLabel,
      dbReady,
      toggleSimulatedOffline,
      refreshRFIs,
      saveOfflineInspection,
      triggerSyncNow,
      retryFailedSyncs,
      markAllNotificationsRead,
    ]
  );

  return <MobileRFIContext.Provider value={value}>{children}</MobileRFIContext.Provider>;
};

export function useMobileRFI() {
  const ctx = useContext(MobileRFIContext);
  if (!ctx) throw new Error('useMobileRFI must be used inside MobileRFIProvider');
  return ctx;
}
