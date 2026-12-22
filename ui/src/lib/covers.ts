// 卡面：人物卡上的头像用谁的哪张参考图，以及怎么把它拿到手。
// 图片用云端存好的小缩略图，下载过一次就存在手机里，断网也能看到；没有参考图的人物用名字首字。
import { useEffect, useSyncExternalStore } from 'react';
import { rest } from '../data/api';
import type { Row } from '../data/types';
import { previews } from './photos';

const isImage = (s: unknown): s is string => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/i.test(s);

/* ---------- 挑哪一张 ---------- */
const ANGLE_RANK: Record<string, number> = { 正脸: 8, 全身: 6, 侧脸: 5, 表情: 5, 服饰: 3, 背面: 1, 细节: 0 };
const rank = (r: Row) => (ANGLE_RANK[String(r.angle || '')] ?? 1) + (r.is_primary ? 2 : 0) + (r.world_id ? 0 : 1);

const pickKey = (owner: string) => `mi12_${owner}_covers`;
/** 自己指定的卡面（人物 → 图片）。只存在这台手机上 */
export function loadCoverPicks(owner: string): Record<string, string> {
  try { const v = JSON.parse(localStorage.getItem(pickKey(owner)) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
export function saveCoverPick(owner: string, characterId: string, imageId: string) {
  try { localStorage.setItem(pickKey(owner), JSON.stringify({ ...loadCoverPicks(owner), [characterId]: imageId })); } catch { /* 存不下就算了 */ }
}

/** 每个人物的卡面：自己指定的优先；没指定就挑正脸、重点、通用外观、最新的 */
export function pickCovers(images: Row[], picks: Record<string, string>): Map<string, string> {
  const best = new Map<string, { id: string; v: number; at: string }>();
  for (const r of images) {
    if (r.archived) continue;
    const who = String(r.character_id), id = String(r.id), at = String(r.created_at || '');
    const v = picks[who] === id ? 99 : rank(r), old = best.get(who);
    if (!old || v > old.v || (v === old.v && at > old.at)) best.set(who, { id, v, at });
  }
  return new Map([...best].map(([who, x]) => [who, x.id]));
}

/* ---------- 本机存一份 ---------- */
const DB = 'mi_covers_v1', STORE = 'previews';
async function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore, out: T) => void, out: T): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      run(tx.objectStore(STORE), out);
      tx.oncomplete = () => resolve(out);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
const readSaved = (keys: string[]) => withStore('readonly', (s, out: Map<string, string>) => { for (const k of keys) { const q = s.get(k); q.onsuccess = () => { if (isImage(q.result)) out.set(k, q.result); }; } }, new Map());
const saveAll = (rows: Map<string, string>) => withStore('readwrite', (s) => { rows.forEach((v, k) => s.put(v, k)); }, null);

/* ---------- 要的时候才去拿：攒一小批一起要，先翻本机，没有再问云端 ---------- */
const queue = new Set<string>();
const missed = new Set<string>();
const subs = new Set<() => void>();
let running = false;

async function run() {
  if (running) return;
  running = true;
  try {
    await new Promise((ok) => setTimeout(ok, 60)); // 等这一屏的卡片都报上名来
    while (queue.size) {
      const keys = [...queue].slice(0, 8);
      for (const k of keys) queue.delete(k);
      const found = await readSaved(keys).catch(() => new Map<string, string>());
      const lack = keys.filter((k) => !found.has(k));
      if (lack.length) {
        try {
          const rows = await rest<{ image_id: string; preview_data_uri: string }[]>(`character_reference_previews?select=image_id,preview_data_uri&image_id=in.(${lack.map((k) => k.split('/')[1]).join(',')})`);
          const got = new Map<string, string>();
          for (const r of rows || []) { const k = lack.find((x) => x.endsWith('/' + r.image_id)); if (k && isImage(r.preview_data_uri)) got.set(k, r.preview_data_uri); }
          got.forEach((v, k) => found.set(k, v));
          if (got.size) void saveAll(got).catch(() => null);
        } catch { for (const k of lack) missed.add(k); } // 没网：先用首字，连上网再补
      }
      found.forEach((v, k) => previews.set(k, v));
      if (found.size) for (const f of subs) f();
    }
  } finally { running = false; }
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { for (const k of missed) queue.add(k); missed.clear(); if (queue.size) void run(); });

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useCover(owner: string, imageId: string | undefined): string | null {
  const key = owner && imageId ? owner + '/' + imageId : '';
  const src = useSyncExternalStore(subscribe, () => (key && previews.get(key)) || null);
  useEffect(() => { if (key && !previews.has(key)) { queue.add(key); void run(); } }, [key]);
  return src;
}
/** 不在 React 里用的那种（纵览模式的画布）：报上要哪些图，拿到一张告诉一声；返回的函数用来取消 */
export function watchCovers(owner: string, ids: string[], got: (imageId: string, src: string) => void): () => void {
  const rest = new Set(ids);
  const look = () => { for (const id of rest) { const src = previews.get(owner + '/' + id); if (src) { rest.delete(id); got(id, src); } } };
  look();
  for (const id of rest) queue.add(owner + '/' + id);
  if (rest.size) void run();
  return subscribe(look);
}
