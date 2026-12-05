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
import { registerPushNotifications } from '@/services/pushNotifications';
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
  const { isAuthenticated, isDemo, isInitializing, user } = useAuth();
  const [rfis, setRfis] = useState<MobileRFI[]>([]);
  const [outbox, setOutbox] = useState<SyncOutboxItem[]>([]);
  const [notifications, setNotifications] = useState<MobileNotification[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [manualOfflineOverride, setManualOfflineOverride] = useState<boolean | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState('Today, 09:30 AM');
  const [dbReady, setDbReady] = useState(false);
  const [trustedTimeProof, setTrustedTimeProof] = useState<string | null>(null);

  useEffect(() => {
    if (isInitializing) return;
    if (!user) {
      setRfis([]);
      setOutbox([]);
      setNotifications([]);
      setTrustedTimeProof(null);
      setDbReady(true);
      return;
    }

    setDbReady(false);
    setRfis([]);
    setOutbox([]);
    setNotifications([]);
    let mounted = true;
    localDb
      .initializeOfflineDatabase()
      .then(async () => {
        const cachedRfis = await localDb.loadCachedRFIs(user._id);
        const cachedOutbox = await localDb.loadSyncOutbox(user._id);
        const cachedTimeProof = await localDb.loadTrustedTimeProof(user._id);
        const demoRfiIds = new Set(INITIAL_OFFLINE_RFIS.map((rfi) => rfi._id));
        const demoOutboxIds = new Set(INITIAL_SYNC_OUTBOX.map((item) => item.id));
        const availableRfis = isDemo
          ? cachedRfis
          : cachedRfis.filter((rfi) => !demoRfiIds.has(rfi._id));
        const availableOutbox = isDemo
          ? cachedOutbox
          : cachedOutbox.filter((item) => !demoOutboxIds.has(item.id));
        if (!mounted) return;
        setRfis(availableRfis.length > 0 ? availableRfis : isDemo ? INITIAL_OFFLINE_RFIS : []);
        setOutbox(
          availableOutbox.length > 0 ? availableOutbox : isDemo ? INITIAL_SYNC_OUTBOX : []
        );
        setNotifications(
          isDemo
            ? INITIAL_NOTIFICATIONS
            : availableOutbox
                .filter((item) => item.conflictDetected)
                .map((item) => ({
                  id: item.inspectionUuid,
                  type: 'conflict' as const,
                  title: 'Concurrent inspection change',
                  message: item.conflictRuleApplied || 'The server applied the conflict rule.',
                  rfiId: item.rfiId,
                  rfiDisplayId: item.displayId,
                  timestampLabel: 'Synced',
                  unread: true,
                }))
        );
        setTrustedTimeProof(cachedTimeProof);
        if (!isDemo && availableRfis.length !== cachedRfis.length) {
          await localDb.saveCachedRFIs(availableRfis, user._id);
        }
      })
      .catch((error: unknown) => {
        console.error('Unable to load the offline inspection database', error);
      })
      .finally(() => {
        if (mounted) setDbReady(true);
      });

    return () => {
      mounted = false;
    };
  }, [isDemo, isInitializing, user]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (manualOfflineOverride !== null) return;
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => unsubscribe();
  }, [manualOfflineOverride]);

  useEffect(() => {
    if (!isAuthenticated || !isOnline || isDemo) return;
    void registerPushNotifications().catch((error: unknown) => {
      console.error('Unable to register push notifications for this device', error);
    });
  }, [isAuthenticated, isOnline, isDemo]);

  useEffect(() => {
    if (!dbReady || !isAuthenticated || !isOnline || isDemo || !user) return;
    let active = true;
    void rfidService
      .fetchTrustedTimeProof()
      .then(async (proof) => {
        await localDb.saveTrustedTimeProof(user._id, proof);
        if (active) setTrustedTimeProof(proof);
      })
      .catch((error: unknown) => {
        console.warn('Unable to refresh the trusted server-time reference', error);
      });
    return () => {
      active = false;
    };
  }, [dbReady, isAuthenticated, isOnline, isDemo, user]);

  const toggleSimulatedOffline = useCallback(() => {
    setIsOnline((prev) => {
      const next = !prev;
      setManualOfflineOverride(next);
      return next;
    });
  }, []);

  const refreshRFIs = useCallback(async () => {
    if (!isAuthenticated || !isOnline || isDemo || !user) return;
    try {
      const remote = await rfidService.fetchAssignedRFIs();
      const pendingRfiIds = new Set(
        outbox.filter((item) => item.status !== 'success').map((item) => item.rfiId)
      );
      setRfis((prev) => {
        const localPending = prev.filter((r) => pendingRfiIds.has(r._id));
        const localPendingMap = new Map(localPending.map((r) => [r._id, r]));
        const remoteIds = new Set(remote.map((r) => r._id));
        const merged = [
          ...remote.map((r) => localPendingMap.get(r._id) ?? r),
          ...localPending.filter((r) => !remoteIds.has(r._id)),
        ];
        void localDb.saveCachedRFIs(merged, user._id).catch((error: unknown) => {
          console.error('Unable to persist refreshed RFIs locally', error);
        });
        return merged;
      });
    } catch (error) {
      console.warn('Unable to refresh assigned RFIs; keeping the local cache', error);
    }
  }, [isAuthenticated, isOnline, isDemo, outbox, user]);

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
        trustedTimeProof: trustedTimeProof ?? undefined,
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
          photos: [...r.photos, ...uniquePhotos],
          inspectionUuid: input.inspectionUuid,
          phoneTime: nowIso,
          syncStatus: 'pending' as const,
          updatedAt: nowIso,
        };
      });
      const updatedRfi = nextRfis.find((r) => r._id === input.rfiId);
      if (!user || !updatedRfi) {
        throw new Error('Cannot save an inspection without an authenticated user and cached RFI');
      }

      const savedOutboxItem = await localDb.saveInspectionBundle(
        updatedRfi,
        outboxItem,
        uniquePhotos,
        user._id
      );
      setRfis(nextRfis);
      setOutbox((prev) => [
        savedOutboxItem,
        ...prev.filter((item) => item.inspectionUuid !== input.inspectionUuid),
      ]);

      return savedOutboxItem;
    },
    [rfis, trustedTimeProof, user]
  );

  const runSync = useCallback(
    async (itemsToProcess: SyncOutboxItem[]) => {
      setIsSyncing(true);
      try {
        const result = await syncService.processSyncQueue(
          itemsToProcess,
          isDemo,
          user?._id ?? '',
          localDb.loadLocalPhoto,
          localDb.saveLocalPhotoRecord
        );
        const conflictIds = new Set(result.conflicts.map((conflict) => conflict.inspectionUuid));
        const savedOutbox = result.updatedOutbox.map((item) =>
          conflictIds.has(item.inspectionUuid)
            ? { ...item, conflictNotificationSent: true }
            : item
        );
        setOutbox(savedOutbox);
        for (const item of savedOutbox) {
          if (user) await localDb.upsertOutboxItem(item, user._id);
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
          if (user) await localDb.saveCachedRFIs(nextRfis, user._id);
        }

        if (result.conflicts.length > 0) {
          setNotifications((prev) => {
            const existingIds = new Set(prev.map((item) => item.id));
            const newNotifications = result.conflicts
              .filter((conflict) => !existingIds.has(conflict.inspectionUuid))
              .map((conflict) => ({
                id: conflict.inspectionUuid,
                type: 'conflict' as const,
                title: 'Concurrent inspection change',
                message: conflict.ruleApplied,
                rfiId: conflict.rfiId,
                rfiDisplayId:
                  rfis.find((rfi) => rfi._id === conflict.rfiId)?.displayId ?? conflict.rfiId,
                timestampLabel: 'Just now',
                unread: true,
              }));
            return [...newNotifications, ...prev];
          });
        }

        if (result.syncedCount > 0) {
          setLastSyncedLabel('Just now');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [isDemo, rfis, user]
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
    const hasRetryableFailure = outbox.some(
      (item) => item.status === 'failed' && syncService.isRetryable(item)
    );
    if ((hasPending || hasRetryableFailure) && !isDemo) {
      const retryDelay = hasPending
    ? 0
    : Math.min(
        60000,
        Math.pow(
          2,
          Math.min(
            6,
            Math.min(
              ...outbox
                .filter((item) => item.status === 'failed' && syncService.isRetryable(item))
                .map((item) => item.retryCount)
            )
          )
        ) * 1000
      );
      const timer = setTimeout(() => {
    void runSync(outbox);
      }, retryDelay);
      return () => clearTimeout(timer);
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
