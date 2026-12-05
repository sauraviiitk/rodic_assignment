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
      owner_id TEXT NOT NULL DEFAULT '',
      payload TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'synced',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_photos (
      id TEXT PRIMARY KEY NOT NULL,
      owner_id TEXT NOT NULL DEFAULT '',
      rfi_id TEXT NOT NULL,
      inspection_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      upload_status TEXT NOT NULL DEFAULT 'pending',
      upload_attempts INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      owner_id TEXT NOT NULL DEFAULT '',
      rfi_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS owner_metadata (
      owner_id TEXT PRIMARY KEY NOT NULL,
      trusted_time_proof TEXT
    );
  `);
  await addOwnerColumnIfMissing(db, 'local_rfis');
  await addOwnerColumnIfMissing(db, 'local_photos');
  await addOwnerColumnIfMissing(db, 'sync_outbox');
}

async function addOwnerColumnIfMissing(
  db: SQLite.SQLiteDatabase,
  table: 'local_rfis' | 'local_photos' | 'sync_outbox'
): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((column) => column.name === 'owner_id')) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN owner_id TEXT NOT NULL DEFAULT ''`);
  }
}

export async function loadCachedRFIs(ownerId: string): Promise<MobileRFI[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ payload: string }>(
    'SELECT payload FROM local_rfis WHERE owner_id = ? ORDER BY updated_at DESC',
    [ownerId]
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
}

export async function saveCachedRFIs(rfis: MobileRFI[], ownerId: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM local_rfis WHERE owner_id = ?', [ownerId]);
    for (const rfi of rfis) {
      await db.runAsync(
        'INSERT OR REPLACE INTO local_rfis (id, owner_id, payload, sync_status, updated_at) VALUES (?, ?, ?, ?, ?)',
        [rfi._id, ownerId, JSON.stringify(rfi), rfi.syncStatus, rfi.updatedAt]
      );
    }
  });
}

export async function saveInspectionBundle(
  rfi: MobileRFI,
  outboxItem: SyncOutboxItem,
  photos: LocalPhoto[],
  ownerId: string
): Promise<SyncOutboxItem> {
  const db = await getDb();
  let savedOutboxItem = outboxItem;
  await db.withTransactionAsync(async () => {
    const existingRows = await db.getAllAsync<{ payload: string }>(
      'SELECT payload FROM sync_outbox WHERE owner_id = ?',
      [ownerId]
    );
    const existing = existingRows
      .map((row) => JSON.parse(row.payload) as SyncOutboxItem)
      .find((item) => item.inspectionUuid === outboxItem.inspectionUuid);
    if (existing?.status === 'success') {
      throw new Error('This inspection has already synchronized and can no longer be changed');
    }
    if (existing) {
      savedOutboxItem = {
        ...outboxItem,
        id: existing.id,
        retryCount: existing.retryCount,
        photoIds: Array.from(new Set([...existing.photoIds, ...outboxItem.photoIds])),
      };
    }

    await db.runAsync(
      'INSERT OR REPLACE INTO local_rfis (id, owner_id, payload, sync_status, updated_at) VALUES (?, ?, ?, ?, ?)',
      [rfi._id, ownerId, JSON.stringify(rfi), rfi.syncStatus, rfi.updatedAt]
    );
    for (const photo of photos) {
      await savePhotoRecordInTransaction(db, photo, ownerId);
    }
    await saveOutboxItemInTransaction(db, savedOutboxItem, ownerId);
  });
  return savedOutboxItem;
}

export async function saveLocalPhotoRecord(photo: LocalPhoto, ownerId: string): Promise<void> {
  const db = await getDb();
  await savePhotoRecordInTransaction(db, photo, ownerId);
}

async function savePhotoRecordInTransaction(
  db: SQLite.SQLiteDatabase,
  photo: LocalPhoto,
  ownerId: string
): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO local_photos (id, owner_id, rfi_id, inspection_id, file_path, upload_status, upload_attempts, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      photo.id,
      ownerId,
      photo.rfiId,
      photo.inspectionId,
      photo.filePath,
      photo.uploadStatus,
      photo.uploadAttempts,
      JSON.stringify(photo),
    ]
  );
}

export async function loadLocalPhoto(id: string, ownerId: string): Promise<LocalPhoto | undefined> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM local_photos WHERE id = ? AND owner_id = ?',
    [id, ownerId]
  );
  return row ? (JSON.parse(row.payload) as LocalPhoto) : undefined;
}

export async function loadSyncOutbox(ownerId: string): Promise<SyncOutboxItem[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ payload: string }>(
    'SELECT payload FROM sync_outbox WHERE owner_id = ? ORDER BY created_at DESC',
    [ownerId]
  );
  return rows.map((row) => JSON.parse(row.payload) as SyncOutboxItem);
}

export async function upsertOutboxItem(item: SyncOutboxItem, ownerId: string): Promise<void> {
  const db = await getDb();
  await saveOutboxItemInTransaction(db, item, ownerId);
}

export async function saveTrustedTimeProof(ownerId: string, proof: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO owner_metadata (owner_id, trusted_time_proof) VALUES (?, ?)',
    [ownerId, proof]
  );
}

export async function loadTrustedTimeProof(ownerId: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ trusted_time_proof: string | null }>(
    'SELECT trusted_time_proof FROM owner_metadata WHERE owner_id = ?',
    [ownerId]
  );
  return row?.trusted_time_proof ?? null;
}

async function saveOutboxItemInTransaction(
  db: SQLite.SQLiteDatabase,
  item: SyncOutboxItem,
  ownerId: string
): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO sync_outbox (id, owner_id, rfi_id, status, retry_count, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      item.id,
      ownerId,
      item.rfiId,
      item.status,
      item.retryCount,
      JSON.stringify(item),
      item.createdAt,
    ]
  );
}
