import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import * as localDb from '@/services/localDb';
import * as syncService from '@/services/syncService';
import { getCachedSession } from '@/services/authService';

const BACKGROUND_SYNC_TASK = 'rodic-inspection-background-sync';

TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    const session = await getCachedSession();
    if (!session || session.isDemo) return BackgroundFetch.BackgroundFetchResult.NoData;

    await localDb.initializeOfflineDatabase();
    const outbox = await localDb.loadSyncOutbox(session.user._id);
    if (!outbox.some((item) => item.status !== 'success')) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const result = await syncService.processSyncQueue(
      outbox,
      false,
      session.user._id,
      localDb.loadLocalPhoto,
      localDb.saveLocalPhotoRecord
    );
    const updatedOutbox = [...result.updatedOutbox];
    for (const conflict of result.conflicts) {
      const index = updatedOutbox.findIndex(
        (item) => item.inspectionUuid === conflict.inspectionUuid
      );
      if (index < 0 || updatedOutbox[index].conflictNotificationSent) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Concurrent inspection change',
          body: conflict.ruleApplied,
          data: { type: 'conflict', rfiId: conflict.rfiId },
          sound: 'default',
        },
        trigger: null,
      });
      updatedOutbox[index] = {
        ...updatedOutbox[index],
        conflictNotificationSent: true,
      };
    }

    for (const item of updatedOutbox) {
      await localDb.upsertOutboxItem(item, session.user._id);
    }

    const updatedPhotos = new Map(result.photoUpdates.map((photo) => [photo.id, photo]));
    const syncedInspectionIds = new Set(
      updatedOutbox
        .filter((item) => item.status === 'success')
        .map((item) => item.inspectionUuid)
    );
    const cachedRfis = await localDb.loadCachedRFIs(session.user._id);
    const updatedRfis = cachedRfis.map((rfi) => ({
      ...rfi,
      photos: rfi.photos.map((photo) => updatedPhotos.get(photo.id) ?? photo),
      ...(rfi.inspectionUuid && syncedInspectionIds.has(rfi.inspectionUuid)
        ? { syncStatus: 'synced' as const }
        : {}),
    }));
    await localDb.saveCachedRFIs(updatedRfis, session.user._id);

    if (result.failedCount > 0) return BackgroundFetch.BackgroundFetchResult.Failed;
    return result.syncedCount > 0
      ? BackgroundFetch.BackgroundFetchResult.NewData
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (error) {
    console.error('Background inspection sync failed', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerBackgroundSync(): Promise<void> {
  if (!(await TaskManager.isAvailableAsync())) {
    return;
  }
  const status = await BackgroundFetch.getStatusAsync();
  if (status !== BackgroundFetch.BackgroundFetchStatus.Available) {
    throw new Error(`Background sync is not available (status ${status ?? 'unknown'})`);
  }
  if (!(await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK))) {
    await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
      minimumInterval: 15 * 60,
      stopOnTerminate: false,
      startOnBoot: true,
    });
  }
}

export async function unregisterBackgroundSync(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK)) {
    await BackgroundFetch.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
  }
}
