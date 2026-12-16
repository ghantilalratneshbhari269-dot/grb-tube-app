// GRB Dedicated On-Device Memory Engine (IndexedDB + LocalStorage Hybrid)
// Stores search feeds, pre-fetched audio stream links, AI chat memory & user preferences

const DB_NAME = 'GRB_TUBE_MEMORY_DB';
const DB_VERSION = 1;
const STORE_NAME = 'grb_memory_store';

interface MemoryRecord<T = unknown> {
  key: string;
  value: T;
  expiresAt: number;
  updatedAt: number;
}

const memFallback = new Map<string, MemoryRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openMemoryDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function saveGrbMemory<T>(key: string, value: T, ttlMinutes = 35): Promise<void> {
  const now = Date.now();
  const record: MemoryRecord<T> = {
    key,
    value,
    expiresAt: now + ttlMinutes * 60 * 1000,
    updatedAt: now,
  };

  memFallback.set(key, record);

  try {
    const db = await openMemoryDB();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Fallback already saved in RAM map
  }
}

export async function getGrbMemory<T>(key: string): Promise<T | null> {
  const now = Date.now();

  const fast = memFallback.get(key);
  if (fast) {
    if (fast.expiresAt > now) return fast.value as T;
    memFallback.delete(key);
  }

  try {
    const db = await openMemoryDB();
    if (!db) return null;

    const record = await new Promise<MemoryRecord<T> | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as MemoryRecord<T>) || null);
      req.onerror = () => resolve(null);
    });

    if (!record) return null;
    if (record.expiresAt <= now) {
      deleteGrbMemory(key).catch(() => {});
      return null;
    }

    memFallback.set(key, record);
    return record.value;
  } catch {
    return null;
  }
}

export async function deleteGrbMemory(key: string): Promise<void> {
  memFallback.delete(key);
  try {
    const db = await openMemoryDB();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

export async function cleanupExpiredGrbMemory(): Promise<void> {
  const now = Date.now();
  for (const [k, v] of memFallback.entries()) {
    if (v.expiresAt <= now) memFallback.delete(k);
  }

  try {
    const db = await openMemoryDB();
    if (!db) return;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return;
      const val = cursor.value as MemoryRecord;
      if (val && val.expiresAt <= now) {
        cursor.delete();
      }
      cursor.continue();
    };
  } catch {}
}

// Helper for instant audio stream memory
export interface CachedStreamData {
  id: string;
  title: string;
  channel: string;
  duration: number;
  audioUrl: string | null;
  videoUrl: string;
}

export function saveStreamToDevice(stream: CachedStreamData) {
  return saveGrbMemory(`stream:${stream.id}`, stream, 40);
}

export function getStreamFromDevice(videoId: string) {
  return getGrbMemory<CachedStreamData>(`stream:${videoId}`);
}

export function saveSearchToDevice(query: string, videos: unknown[]) {
  return saveGrbMemory(`search:${query.trim().toLowerCase()}`, videos, 25);
}

export function getSearchFromDevice<T = unknown[]>(query: string) {
  return getGrbMemory<T>(`search:${query.trim().toLowerCase()}`);
}
