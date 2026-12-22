// 卡面：人物卡上的头像用谁的哪张参考图，以及怎么把它拿到手。
// 图片用云端存好的小缩略图，下载过一次就存在手机里，断网也能看到；没有参考图的人物用名字首字。
import type React from 'react';
import { useEffect, useSyncExternalStore } from 'react';
import { rest } from '../data/api';
import type { Row } from '../data/types';
import { CARD, EYE, fit, frameOf, ZOOM_MAX, type Frame } from './frame';
import { previews } from './photos';
export { CARD, EYE, fit, frameOf, ZOOM_MAX, type Frame };

const isImage = (s: unknown): s is string => typeof s === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/i.test(s);

/* ---------- 挑哪一张 ---------- */
const ANGLE_RANK: Record<string, number> = { 正脸: 8, 全身: 6, 侧脸: 5, 表情: 5, 服饰: 3, 背面: 1, 细节: 0 };
const rank = (r: Row) => (ANGLE_RANK[String(r.angle || '')] ?? 1) + (r.is_primary ? 2 : 0) + (r.world_id ? 0 : 1);

const pickKey = (owner: string) => `mi12_${owner}_covers`;
export type CoverPick = { id: string } & Partial<Frame>;
/** 写成图片的样式；没调过的不写，跟着样式表走 */
export function frameStyle(f: Frame | null | undefined, b: number, eye?: number): React.CSSProperties | undefined {
  if (!f) return undefined;
  const p = fit(f, b, eye), at = `${(p.x * 100).toFixed(1)}% ${(p.y * 100).toFixed(1)}%`;
  return { objectPosition: at, ...(p.z > 1.001 ? { scale: p.z.toFixed(3), transformOrigin: at } : null) };
}

/** 自己指定的封面（人物 → 哪张图、怎么取景）。只存在这台手机上 */
export function loadCoverPicks(owner: string): Record<string, CoverPick> {
  const out: Record<string, CoverPick> = {};
  try {
    const v = JSON.parse(localStorage.getItem(pickKey(owner)) || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) for (const [who, p] of Object.entries(v as Record<string, unknown>)) {
      if (typeof p === 'string') out[who] = { id: p }; // 早先只记了哪张图
      else if (p && typeof (p as CoverPick).id === 'string') out[who] = p as CoverPick;
    }
  } catch { /* 坏了就当没指定过 */ }
  return out;
}
/** pick 传 null = 交还给自动挑 */
export function saveCoverPick(owner: string, characterId: string, pick: CoverPick | null) {
  const all = loadCoverPicks(owner);
  if (pick) all[characterId] = pick; else delete all[characterId];
  try { localStorage.setItem(pickKey(owner), JSON.stringify(all)); return true; } catch { return false; }
}

/** 从几张图里挑最合适当封面的 */
export const bestPhoto = <T extends Row>(images: T[]): T | undefined => images.reduce<T | undefined>((b, r) => (!b || rank(r) > rank(b) || (rank(r) === rank(b) && String(r.created_at || '') > String(b.created_at || '')) ? r : b), undefined);
/** 每个人物的封面：自己指定的优先；没指定就挑正脸、重点、通用外观、最新的 */
export function pickCovers(images: Row[], picks: Record<string, CoverPick>): Map<string, string> {
  const best = new Map<string, { id: string; v: number; at: string }>();
  for (const r of images) {
    if (r.archived) continue;
    const who = String(r.character_id), id = String(r.id), at = String(r.created_at || '');
    const v = picks[who]?.id === id ? 99 : rank(r), old = best.get(who);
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
/** 本机已经存了哪些（图片编号） */
export const savedIds = (owner: string) => withStore('readonly', (s, out: Set<string>) => { const q = s.getAllKeys(IDBKeyRange.bound(owner + '/', owner + '/\uffff')); q.onsuccess = () => { for (const k of q.result) out.add(String(k).slice(owner.length + 1)); }; }, new Set<string>());
export const dropSaved = (owner: string, ids: string[]) => withStore('readwrite', (s) => { for (const id of ids) s.delete(owner + '/' + id); }, null);
const readSaved = (keys: string[]) => withStore('readonly', (s, out: Map<string, string>) => { for (const k of keys) { const q = s.get(k); q.onsuccess = () => { if (isImage(q.result)) out.set(k, q.result); }; } }, new Map());
const saveAll = (rows: Map<string, string>) => withStore('readwrite', (s) => { rows.forEach((v, k) => s.put(v, k)); }, null);

/* ---------- 要的时候才去拿：先翻本机（一口气全翻出来），没有的再一小批一小批问云端 ---------- */
const queue = new Set<string>();
const missed = new Set<string>();
/** 云端也没有小图的：别处就直接用原图 */
const none = new Set<string>();
const subs = new Set<() => void>();
let running = false;
const tell = () => { for (const f of subs) f(); };

/** 从云端拿一批小图，顺手存进本机。没网会抛错 */
export async function fetchPreviews(owner: string, ids: string[]): Promise<Map<string, string>> {
  const rows = await rest<{ image_id: string; preview_data_uri: string }[]>(`character_reference_previews?select=image_id,preview_data_uri&image_id=in.(${ids.join(',')})`);
  const got = new Map<string, string>();
  for (const r of rows || []) if (isImage(r.preview_data_uri)) got.set(owner + '/' + r.image_id, r.preview_data_uri);
  for (const id of ids) { const k = owner + '/' + id; if (got.has(k)) none.delete(k); else none.add(k); }
  if (got.size) await saveAll(got).catch(() => null);
  return got;
}
export const hasNone = (owner: string, id: string) => none.has(owner + '/' + id);
/** 刚加的图：小图就在手上，直接收进本机 */
export function keepPreview(owner: string, id: string, src: string) {
  if (!isImage(src)) return;
  const k = owner + '/' + id;
  previews.set(k, src); none.delete(k);
  void saveAll(new Map([[k, src]])).catch(() => null);
  tell();
}
/** 趁空闲把这些小图从本机翻进内存：之后哪一页要用，当场就有 */
export async function warmPreviews(owner: string, ids: string[]) {
  const keys = ids.map((id) => owner + '/' + id).filter((k) => !previews.has(k));
  for (let i = 0; i < keys.length; i += 10) {
    const got = await readSaved(keys.slice(i, i + 10)).catch(() => new Map<string, string>());
    got.forEach((v, k) => previews.set(k, v));
    if (got.size) tell();
    await new Promise((ok) => setTimeout(ok, 30));
  }
}

async function run() {
  if (running) return;
  running = true;
  try {
    await new Promise((ok) => setTimeout(ok, 12)); // 等这一屏的卡片都报上名来
    while (queue.size) {
      const lack: string[] = [];
      while (queue.size) {
        const keys = [...queue].slice(0, 16);
        for (const k of keys) queue.delete(k);
        const found = await readSaved(keys).catch(() => new Map<string, string>());
        found.forEach((v, k) => previews.set(k, v));
        for (const k of keys) if (!found.has(k)) lack.push(k);
        if (found.size) tell();
      }
      // 一边问一边有新的报上来：先回去翻本机
      while (lack.length && !queue.size) {
        const keys = lack.splice(0, 8), who = keys[0].split('/')[0];
        try { (await fetchPreviews(who, keys.map((k) => k.split('/')[1]))).forEach((v, k) => previews.set(k, v)); tell(); }
        catch { for (const k of keys) missed.add(k); } // 没网：先用首字，连上网再补
      }
      for (const k of lack) queue.add(k);
    }
  } finally { running = false; }
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { for (const k of missed) queue.add(k); missed.clear(); if (queue.size) void run(); });

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const ask = (key: string) => { if (key && !previews.has(key) && !none.has(key)) { queue.add(key); void run(); } };
export function useCover(owner: string, imageId: string | undefined): string | null {
  const key = owner && imageId ? owner + '/' + imageId : '';
  const src = useSyncExternalStore(subscribe, () => (key && previews.get(key)) || null);
  useEffect(() => ask(key), [key]);
  return src;
}
/** 相册里的小图：没有小图的说一声，改用原图 */
export function useThumb(owner: string, imageId: string): { src: string | null; none: boolean } {
  const src = useCover(owner, imageId), gone = useSyncExternalStore(subscribe, () => none.has(owner + '/' + imageId));
  return { src, none: gone && !src };
}
/** 不在 React 里用的那种（纵览模式的画布）：报上要哪些图，拿到一张告诉一声；返回的函数用来取消 */
export function watchCovers(owner: string, ids: string[], got: (imageId: string, src: string) => void): () => void {
  const left = new Set(ids);
  const look = () => { for (const id of left) { const src = previews.get(owner + '/' + id); if (src) { left.delete(id); got(id, src); } } };
  look();
  for (const id of left) ask(owner + '/' + id);
  return subscribe(look);
}
