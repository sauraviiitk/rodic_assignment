import * as SQLite from 'expo-sqlite';
import type { LocalPhoto, MobileRFI, SyncOutboxItem } from '@/types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('rodic_inspection.db');
  }
  return dbPromise;
}

export async function initializeOfflineDatabase(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS local_rfis (
      id TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_photos (
      id TEXT PRIMARY KEY NOT NULL,
      rfi_id TEXT NOT NULL,
      inspection_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      upload_status TEXT NOT NULL DEFAULT 'pending',
      upload_attempts INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      rfi_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

export async function loadCachedRFIs(): Promise<MobileRFI[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{ payload: string }>(
      'SELECT payload FROM local_rfis ORDER BY updated_at DESC'
    );
    return rows.map((row) => {
      const rfi = JSON.parse(row.payload) as MobileRFI;
      return {
        ...rfi,
        photos: Array.from(
          new Map((rfi.photos ?? []).map((photo) => [photo.id, photo])).values()
        ),
      };
    });
  } catch {
    return [];
  }
}

export async function saveCachedRFIs(rfis: MobileRFI[]): Promise<void> {
  try {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      for (const rfi of rfis) {
        await db.runAsync(
          'INSERT OR REPLACE INTO local_rfis (id, payload, sync_status, updated_at) VALUES (?, ?, ?, ?)',
          [rfi._id, JSON.stringify(rfi), rfi.syncStatus, rfi.updatedAt]
        );
      }
    });
  } catch {
    // Graceful fallback if SQLite unavailable (e.g. web preview)
  }
}

export async function saveLocalPhotoRecord(photo: LocalPhoto): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO local_photos (id, rfi_id, inspection_id, file_path, upload_status, upload_attempts, payload) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        photo.id,
        photo.rfiId,
        photo.inspectionId,
        photo.filePath,
        photo.uploadStatus,
        photo.uploadAttempts,
        JSON.stringify(photo),
      ]
    );
  } catch {
    // Fallback handled in memory state
  }
}

export async function loadLocalPhoto(id: string): Promise<LocalPhoto | undefined> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM local_photos WHERE id = ?',
    [id]
  );
  return row ? (JSON.parse(row.payload) as LocalPhoto) : undefined;
}

export async function loadSyncOutbox(): Promise<SyncOutboxItem[]> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{ payload: string }>(
      'SELECT payload FROM sync_outbox ORDER BY created_at DESC'
    );
    return rows.map((row) => JSON.parse(row.payload) as SyncOutboxItem);
  } catch {
    return [];
  }
}

export async function upsertOutboxItem(item: SyncOutboxItem): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO sync_outbox (id, rfi_id, status, retry_count, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        item.id,
        item.rfiId,
        item.status,
        item.retryCount,
        JSON.stringify(item),
        item.createdAt,
      ]
    );
  } catch {
    // Fallback handled in memory state
  }
}
