// 本机离线档案：IndexedDB mi_world_cache_v1 / archives（按账号存一整份快照），和旧界面同库同格式。
import type { Archive } from './types';

const DB = 'mi_world_cache_v1';
const STORE = 'archives';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('这台设备不支持离线存储'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'ownerId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('离线档案打不开'));
    req.onblocked = () => reject(new Error('请关掉其他旧版页面后重试'));
  });
}

export async function readArchive(owner: string): Promise<Archive | null> {
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const d = db;
    return await new Promise<Archive | null>((resolve, reject) => {
      const tx = d.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(owner);
      req.onsuccess = () => resolve((req.result?.snapshot as Archive) || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('离线档案暂时读不了', e);
    return null;
  } finally {
    try { db?.close(); } catch { /* ignore */ }
  }
}

export async function writeArchive(a: Archive): Promise<boolean> {
  if (!a.complete || !a.ownerId) return false;
  let db: IDBDatabase | undefined;
  try {
    db = await open();
    const d = db;
    return await new Promise<boolean>((resolve) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ ownerId: a.ownerId, snapshot: a });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch (e) {
    console.warn('离线档案没存进去', e);
    return false;
  } finally {
    try { db?.close(); } catch { /* ignore */ }
  }
}
