import axios from 'axios';
import { MAX_SYNC_RETRIES } from '@/config/constants';
import * as rfidService from './rfidService';
import { uploadPhotoToServer } from './photoService';
import type { LocalPhoto, SyncOutboxItem } from '@/types';

export interface SyncBatchResult {
  updatedOutbox: SyncOutboxItem[];
  syncedCount: number;
  failedCount: number;
  conflictDetected: boolean;
  conflicts: Array<{ inspectionUuid: string; rfiId: string; ruleApplied: string }>;
  photoUpdates: LocalPhoto[];
}

/**
 * Network outages, timeouts and server errors are transient: a saved inspection
 * must keep retrying until it reaches the server, however long the phone was
 * offline. Only rejections from the API (4xx) count toward MAX_SYNC_RETRIES.
 */
export function isTransientSyncError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === undefined || status >= 500 || status === 408 || status === 429;
}

/** An item the sync loop should still attempt automatically. */
export function isRetryable(item: SyncOutboxItem): boolean {
  if (item.status === 'success') return false;
  if (item.status !== 'failed') return true;
  return Boolean(item.lastErrorTransient) || item.retryCount < MAX_SYNC_RETRIES;
}

export async function processSyncQueue(
  outbox: SyncOutboxItem[],
  isDemoSession: boolean,
  ownerId: string,
  loadLocalPhoto: (id: string, ownerId: string) => Promise<LocalPhoto | undefined>,
  saveLocalPhoto: (photo: LocalPhoto, ownerId: string) => Promise<void>
): Promise<SyncBatchResult> {
  let syncedCount = 0;
  let failedCount = 0;
  let conflictDetected = false;
  const conflicts: SyncBatchResult['conflicts'] = [];
  const updatedOutbox: SyncOutboxItem[] = [];
  const photoUpdates: LocalPhoto[] = [];

  for (const item of outbox) {
    if (item.status === 'success') {
      updatedOutbox.push(item);
      continue;
    }

    if (!isRetryable(item)) {
      updatedOutbox.push(item);
      failedCount += 1;
      continue;
    }

    if (isDemoSession) {
      syncedCount += 1;
      updatedOutbox.push({
        ...item,
        status: 'success',
        errorMessage: undefined,
        completedAt: new Date().toISOString(),
      });
      continue;
    }

    try {
      for (const photoId of item.photoIds) {
        const photo = await loadLocalPhoto(photoId, ownerId);
        if (!photo) throw new Error(`Local photo ${photoId} is unavailable; inspection sync was not sent`);
        if (photo.uploadStatus === 'success') {
          photoUpdates.push(photo);
          continue;
        }

        const uploadingPhoto: LocalPhoto = {
          ...photo,
          uploadStatus: 'pending',
          uploadAttempts: photo.uploadAttempts + 1,
        };
        await saveLocalPhoto(uploadingPhoto, ownerId);
        try {
          const uploaded = await uploadPhotoToServer(uploadingPhoto);
          const savedPhoto: LocalPhoto = {
            ...uploadingPhoto,
            uploadStatus: 'success',
            remoteUrl: uploaded.url,
          };
          await saveLocalPhoto(savedPhoto, ownerId);
          photoUpdates.push(savedPhoto);
        } catch (error) {
          const failedPhoto: LocalPhoto = { ...uploadingPhoto, uploadStatus: 'failed' };
          await saveLocalPhoto(failedPhoto, ownerId);
          photoUpdates.push(failedPhoto);
          throw error;
        }
      }

      const result = await rfidService.syncInspectionToServer({
        rfiId: item.rfiId,
        inspectionUuid: item.inspectionUuid,
        localVersion: item.localVersion,
        decision: item.decision,
        reason: item.reason,
        notes: item.notes,
        gpsLocation: item.gpsLocation,
        phoneTime: item.phoneTime,
        trustedTimeProof: item.trustedTimeProof,
        photoUuids: item.photoIds,
      });

      if (result.conflictDetected) {
        conflictDetected = true;
        conflicts.push({
          inspectionUuid: item.inspectionUuid,
          rfiId: item.rfiId,
          ruleApplied: result.ruleApplied || 'Concurrent change detected; server version retained.',
        });
      }
      syncedCount += 1;
      updatedOutbox.push({
        ...item,
        status: 'success',
        conflictDetected: result.conflictDetected || item.conflictDetected,
        conflictRuleApplied: result.ruleApplied || item.conflictRuleApplied,
        errorMessage: undefined,
        lastErrorTransient: undefined,
        completedAt: new Date().toISOString(),
      });
    } catch (err) {
      failedCount += 1;
      updatedOutbox.push({
        ...item,
        status: 'failed',
        retryCount: item.retryCount + 1,
        lastErrorTransient: isTransientSyncError(err),
        errorMessage: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }

  return { updatedOutbox, syncedCount, failedCount, conflictDetected, conflicts, photoUpdates };
}
