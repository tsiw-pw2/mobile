import type { PendingCollection } from '@/api/types';

// O SQLite no browser pede configuração própria do servidor; em desenvolvimento chega o localStorage.

const PENDING_KEY = 'mariva.pending';
const SNAPSHOT_KEY = 'mariva.snapshot';

const readAll = () => JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as PendingCollection[];
const writeAll = (items: PendingCollection[]) => localStorage.setItem(PENDING_KEY, JSON.stringify(items));

export async function newId(): Promise<string> {
  return crypto.randomUUID();
}

export async function listPending(userId: string): Promise<PendingCollection[]> {
  return readAll().filter((item) => item.userId === userId);
}

export async function addPending(item: PendingCollection): Promise<void> {
  writeAll([...readAll(), item]);
}

export async function removePending(id: string): Promise<void> {
  writeAll(readAll().filter((item) => item.id !== id));
}

export async function setPendingError(id: string, error: string): Promise<void> {
  writeAll(readAll().map((item) => (item.id === id ? { ...item, error } : item)));
}

export async function readSnapshot(): Promise<string | null> {
  return localStorage.getItem(SNAPSHOT_KEY);
}

export async function writeSnapshot(data: string | null): Promise<void> {
  if (data == null) localStorage.removeItem(SNAPSHOT_KEY);
  else localStorage.setItem(SNAPSHOT_KEY, data);
}
