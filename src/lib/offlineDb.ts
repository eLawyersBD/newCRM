import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OfflineSyncItem } from '../types/crm';

export interface MinimalCachedLead {
  id: string;
  code: string;
  leadName: string;
  companyName: string;
  phone: string;
  status: string;
  nextFollowUpDate: string;
  expiresAt: number;
}

export interface MinimalCachedClient {
  id: string;
  code: string;
  clientName: string;
  companyName: string;
  phone: string;
  status: string;
  expiresAt: number;
}

export interface OfflineNote {
  id: string;
  relatedType: 'Lead' | 'Client' | 'General';
  relatedId: string;
  relatedName: string;
  content: string;
  createdAt: string;
  synced: boolean;
}

interface CrmOfflineDB extends DBSchema {
  cached_leads: {
    key: string;
    value: MinimalCachedLead;
  };
  cached_clients: {
    key: string;
    value: MinimalCachedClient;
  };
  offline_notes: {
    key: string;
    value: OfflineNote;
  };
  sync_queue: {
    key: string;
    value: OfflineSyncItem;
  };
}

const DB_NAME = 'personal-business-crm-offline-v1';
const DB_VERSION = 1;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours expiration for local minimal data

let dbPromise: Promise<IDBPDatabase<CrmOfflineDB>> | null = null;

function getDb() {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<CrmOfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cached_leads')) {
          db.createObjectStore('cached_leads', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('cached_clients')) {
          db.createObjectStore('cached_clients', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('offline_notes')) {
          db.createObjectStore('offline_notes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function cacheMinimalRecords(
  leads: Omit<MinimalCachedLead, 'expiresAt'>[],
  clients: Omit<MinimalCachedClient, 'expiresAt'>[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const expiresAt = Date.now() + CACHE_TTL_MS;
  const tx = db.transaction(['cached_leads', 'cached_clients'], 'readwrite');
  await tx.objectStore('cached_leads').clear();
  await tx.objectStore('cached_clients').clear();
  for (const lead of leads.slice(0, 100)) {
    await tx.objectStore('cached_leads').put({ ...lead, expiresAt });
  }
  for (const client of clients.slice(0, 100)) {
    await tx.objectStore('cached_clients').put({ ...client, expiresAt });
  }
  await tx.done;
}

export async function readCachedMinimalRecords(): Promise<{
  leads: MinimalCachedLead[];
  clients: MinimalCachedClient[];
}> {
  const db = await getDb();
  if (!db) return { leads: [], clients: [] };
  const now = Date.now();
  const leads = (await db.getAll('cached_leads')).filter((l) => l.expiresAt > now);
  const clients = (await db.getAll('cached_clients')).filter((c) => c.expiresAt > now);
  return { leads, clients };
}

export async function enqueueOfflineOperation(item: OfflineSyncItem): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('sync_queue', item);
}

export async function getOfflineSyncQueue(): Promise<OfflineSyncItem[]> {
  const db = await getDb();
  if (!db) return [];
  const items = await db.getAll('sync_queue');
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function updateSyncQueueItem(item: OfflineSyncItem): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('sync_queue', item);
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete('sync_queue', id);
}

export async function saveOfflineNote(note: OfflineNote): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('offline_notes', note);
}

export async function getOfflineNotes(): Promise<OfflineNote[]> {
  const db = await getDb();
  if (!db) return [];
  const notes = await db.getAll('offline_notes');
  return notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function clearOfflineUserData(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const tx = db.transaction(
    ['cached_leads', 'cached_clients', 'offline_notes', 'sync_queue'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('cached_leads').clear(),
    tx.objectStore('cached_clients').clear(),
    tx.objectStore('offline_notes').clear(),
    tx.objectStore('sync_queue').clear(),
  ]);
  await tx.done;
}
