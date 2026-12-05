import * as FileSystem from 'expo-file-system';
import { LOW_STORAGE_THRESHOLD_MB } from '@/config/constants';

export interface StorageSummary {
  freeMb: number;
  isLowStorage: boolean;
  photosMb: number;
  sqliteMb: number;
  removableCacheMb: number;
}

async function getEntrySize(uri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) return 0;
  if (!info.isDirectory) {
    return 'size' in info && typeof info.size === 'number' ? info.size : 0;
  }
  const children = await FileSystem.readDirectoryAsync(uri);
  const sizes = await Promise.all(children.map((child) => getEntrySize(`${uri}${child}`)));
  return sizes.reduce((total, size) => total + size, 0);
}

async function getRemovableCacheSize(uri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) return 0;
  const name = uri.split('/').pop() ?? '';
  if (name.endsWith('.tmp') || name.includes('ImageManipulator')) {
    return getEntrySize(uri);
  }
  if (!info.isDirectory) return 0;
  const children = await FileSystem.readDirectoryAsync(uri);
  const sizes = await Promise.all(
    children.map((child) => getRemovableCacheSize(`${uri}${child}`))
  );
  return sizes.reduce((total, size) => total + size, 0);
}

async function clearRemovableCache(uri: string): Promise<void> {
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) return;
  const name = uri.split('/').pop() ?? '';
  if (name.endsWith('.tmp') || name.includes('ImageManipulator')) {
    await FileSystem.deleteAsync(uri, { idempotent: true });
    return;
  }
  if (!info.isDirectory) return;
  const children = await FileSystem.readDirectoryAsync(uri);
  await Promise.all(children.map((child) => clearRemovableCache(`${uri}${child}`)));
}

function toMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

export async function getDeviceStorageSummary(): Promise<StorageSummary> {
  if (!FileSystem.documentDirectory) {
    throw new Error('Persistent device storage is unavailable');
  }

  const [freeBytes, photosBytes, sqliteBytes, removableCacheBytes] = await Promise.all([
    FileSystem.getFreeDiskStorageAsync(),
    getEntrySize(`${FileSystem.documentDirectory}rodic_photos/`),
    getEntrySize(`${FileSystem.documentDirectory}SQLite/rodic_inspection.db`),
    FileSystem.cacheDirectory
      ? getRemovableCacheSize(FileSystem.cacheDirectory)
      : Promise.resolve(0),
  ]);
  const freeMb = toMb(freeBytes);
  return {
    freeMb,
    isLowStorage: freeMb < LOW_STORAGE_THRESHOLD_MB,
    photosMb: toMb(photosBytes),
    sqliteMb: toMb(sqliteBytes),
    removableCacheMb: toMb(removableCacheBytes),
  };
}

export async function clearSafelyRemovableCache(): Promise<void> {
  if (FileSystem.cacheDirectory) {
    await clearRemovableCache(FileSystem.cacheDirectory);
  }
}
