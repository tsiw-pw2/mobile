import * as SQLite from 'expo-sqlite';
import type { PendingCollection } from '@/api/types';

// Base de dados local: recolhas por enviar e uma cópia do que é preciso para as registar sem rede.
// No browser (só para desenvolvimento) usa-se offlineStore.web.ts.

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function open() {
  const db = await SQLite.openDatabaseAsync('mariva.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS pending_collection (
      id TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      campaignId TEXT NOT NULL,
      campaignTitle TEXT NOT NULL,
      beachId TEXT NOT NULL,
      beachName TEXT NOT NULL,
      wasteId TEXT NOT NULL,
      wasteName TEXT NOT NULL,
      unitQuantity INTEGER NOT NULL,
      actualWeightKg REAL NOT NULL,
      createdAt TEXT NOT NULL,
      error TEXT
    );
    CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
  `);
  return db;
}

function database() {
  opening ??= open().catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

// UUID v4 a partir dos bytes aleatórios do SQLite (o Hermes não tem crypto.randomUUID).
export async function newId(): Promise<string> {
  const row = await (await database()).getFirstAsync<{ hex: string }>('SELECT lower(hex(randomblob(16))) AS hex');
  const hex = row!.hex;
  const variant = '89ab'[parseInt(hex[16], 16) % 4];
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
}

export async function listPending(userId: string): Promise<PendingCollection[]> {
  return (await database()).getAllAsync<PendingCollection>(
    'SELECT * FROM pending_collection WHERE userId = ? ORDER BY createdAt, id',
    userId,
  );
}

export async function addPending(item: PendingCollection): Promise<void> {
  await (await database()).runAsync(
    `INSERT INTO pending_collection
       (id, userId, campaignId, campaignTitle, beachId, beachName, wasteId, wasteName, unitQuantity, actualWeightKg, createdAt, error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id,
    item.userId,
    item.campaignId,
    item.campaignTitle,
    item.beachId,
    item.beachName,
    item.wasteId,
    item.wasteName,
    item.unitQuantity,
    item.actualWeightKg,
    item.createdAt,
    item.error,
  );
}

export async function removePending(id: string): Promise<void> {
  await (await database()).runAsync('DELETE FROM pending_collection WHERE id = ?', id);
}

export async function setPendingError(id: string, error: string): Promise<void> {
  await (await database()).runAsync('UPDATE pending_collection SET error = ? WHERE id = ?', error, id);
}

export async function readSnapshot(): Promise<string | null> {
  const row = await (await database()).getFirstAsync<{ data: string }>('SELECT data FROM snapshot WHERE id = 1');
  return row?.data ?? null;
}

export async function writeSnapshot(data: string | null): Promise<void> {
  const db = await database();
  if (data == null) await db.runAsync('DELETE FROM snapshot');
  else await db.runAsync('INSERT OR REPLACE INTO snapshot (id, data) VALUES (1, ?)', data);
}
