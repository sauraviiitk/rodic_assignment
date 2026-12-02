import { MAX_SYNC_RETRIES } from '@/config/constants';
import * as rfidService from './rfidService';
import { uploadPhotoToServer } from './photoService';
import type { LocalPhoto, SyncOutboxItem } from '@/types';

export interface SyncBatchResult {
  updatedOutbox: SyncOutboxItem[];
  syncedCount: number;
  failedCount: number;
  conflictDetected: boolean;
  photoUpdates: LocalPhoto[];
}

export async function processSyncQueue(
  outbox: SyncOutboxItem[],
  isDemoSession: boolean,
  loadLocalPhoto: (id: string) => Promise<LocalPhoto | undefined>,
  saveLocalPhoto: (photo: LocalPhoto) => Promise<void>
): Promise<SyncBatchResult> {
  let syncedCount = 0;
  let failedCount = 0;
  let conflictDetected = false;
  const updatedOutbox: SyncOutboxItem[] = [];
  const photoUpdates: LocalPhoto[] = [];

  for (const item of outbox) {
    if (item.status === 'success') {
      updatedOutbox.push(item);
      continue;
    }

    if (item.retryCount >= MAX_SYNC_RETRIES && item.status === 'failed') {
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
      let localVersion = item.localVersion;
      for (const photoId of item.photoIds) {
        const photo = await loadLocalPhoto(photoId);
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
        await saveLocalPhoto(uploadingPhoto);
        try {
          const uploaded = await uploadPhotoToServer(uploadingPhoto);
          const savedPhoto: LocalPhoto = {
            ...uploadingPhoto,
            uploadStatus: 'success',
            remoteUrl: uploaded.url,
          };
          await saveLocalPhoto(savedPhoto);
          photoUpdates.push(savedPhoto);
          localVersion = uploaded.serverVersion;
        } catch (error) {
          const failedPhoto: LocalPhoto = { ...uploadingPhoto, uploadStatus: 'failed' };
          await saveLocalPhoto(failedPhoto);
          photoUpdates.push(failedPhoto);
          throw error;
        }
      }

      const result = await rfidService.syncInspectionToServer({
        rfiId: item.rfiId,
        inspectionUuid: item.inspectionUuid,
        localVersion,
        decision: item.decision,
        reason: item.reason,
        phoneTime: item.phoneTime,
        photoUuids: item.photoIds,
      });

      if (result.conflictDetected) {
        conflictDetected = true;
      }
      syncedCount += 1;
      updatedOutbox.push({
        ...item,
        status: 'success',
        errorMessage: undefined,
        completedAt: new Date().toISOString(),
      });
    } catch (err) {
      failedCount += 1;
      updatedOutbox.push({
        ...item,
        status: 'failed',
        retryCount: item.retryCount + 1,
        errorMessage: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }

  return { updatedOutbox, syncedCount, failedCount, conflictDetected, photoUpdates };
}
