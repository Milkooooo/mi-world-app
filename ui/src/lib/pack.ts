// 扩展包：把图片整个搬进手机，看图就不用等网了。
//   小图包：每张参考图的缩略图，一共几 MB，同步完自己在后台下好；
//   原图包：原图，上百 MB，点了才下。能暂停、断了接着下；下过一次以后，新加的图会自己跟着补。
// 平时点开看过的原图也会顺手存下来，第二次就不用再下。
import { useSyncExternalStore } from 'react';
import { signedUrl } from '../data/api';
import type { Archive } from '../data/types';
import { isBusy } from '../motion/busy';
import { dropSaved, fetchPreviews, hasNone, keepPreview, savedIds, warmPreviews } from './covers';
import { cardIndex } from './indexes';
import { rowsOf } from './lookup';
import { BUCKET, type Job, type Photo } from './photos';

/** off：没在下；going：正在下；paused：自己按了暂停；wait：没网，连上自动接着；cell：现在是流量，等 Wi-Fi；full：手机放不下 */
export type Run = 'off' | 'going' | 'paused' | 'wait' | 'cell' | 'full';
export type Pack = {
  /** 本机的底账翻完了没有（没翻完先别下结论） */
  ready: boolean;
  /** 这台手机存不存得了 */
  able: boolean;
  /** 一共几张、原图一共多大 */
  total: number; bytes: number;
  /** 小图存了几张 */
  small: number;
  /** 原图存了几张、多大（正在下的那几张也算进去，进度条才走得匀） */
  have: number; got: number;
  /** 点过下载：以后有新图自动补 */
  want: boolean;
  run: Run;
  /** 云端给不出来的有几张 */
  bad: number;
};
const EMPTY: Pack = { ready: false, able: true, total: 0, bytes: 0, small: 0, have: 0, got: 0, want: false, run: 'off', bad: 0 };
let now: Pack = EMPTY;
const subs = new Set<() => void>();
const set = (part: Partial<Pack>) => { now = { ...now, ...part }; for (const f of subs) f(); };
export const packNow = () => now;
export const usePack = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, packNow);
export const complete = (p: Pack) => p.ready && p.total > 0 && p.have + p.bad >= p.total;
export const mb = (n: number) => { const v = n / 1048576; return (v >= 9.95 ? Math.round(v) : v < 0.05 ? 0 : v.toFixed(1)) + '\u00a0MB'; };

/* ---------- 存在哪儿 ---------- */
const DB = 'mi_pack_v1', BLOBS = 'originals', SIZES = 'sizes';
let opening: Promise<IDBDatabase> | null = null;
const db = () => (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
  const q = indexedDB.open(DB, 1);
  q.onupgradeneeded = () => { q.result.createObjectStore(BLOBS); q.result.createObjectStore(SIZES); };
  q.onsuccess = () => { q.result.onversionchange = q.result.onclose = () => { opening = null; }; resolve(q.result); };
  q.onerror = () => { opening = null; reject(q.error); };
}));
async function box<T>(mode: IDBTransactionMode, stores: string[], run: (tx: IDBTransaction, done: (v: T) => void) => void): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(stores, mode);
    let out: T;
    run(tx, (v) => { out = v; });
    tx.oncomplete = () => resolve(out);
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('没存进去'));
  });
}
const range = (who: string) => IDBKeyRange.bound(who + '/', who + '/\uffff');
const readBlob = (key: string) => box<Blob | undefined>('readonly', [BLOBS], (tx, done) => { const q = tx.objectStore(BLOBS).get(key); q.onsuccess = () => done(q.result instanceof Blob ? q.result : undefined); });
const writeBlob = (key: string, b: Blob) => box<void>('readwrite', [BLOBS, SIZES], (tx) => { tx.objectStore(BLOBS).put(b, key); tx.objectStore(SIZES).put(b.size, key); });
const readSizes = (who: string) => box<Map<string, number>>('readonly', [SIZES], (tx, done) => {
  const s = tx.objectStore(SIZES), k = s.getAllKeys(range(who)), v = s.getAll(range(who));
  v.onsuccess = () => done(new Map((k.result as string[]).map((x, i) => [x.slice(who.length + 1), Number(v.result[i]) || 0])));
});
const erase = (keys: string[]) => box<void>('readwrite', [BLOBS, SIZES], (tx) => { for (const k of keys) { tx.objectStore(BLOBS).delete(k); tx.objectStore(SIZES).delete(k); } });

/* ---------- 现在有哪些图 ---------- */
let owner = '', files: Photo[] = [], haves = new Map<string, number>(), saved = new Set<string>(), first = new Set<string>();
/** 正在下的：每张已经到手多少 */
const part = new Map<string, number>();
const bad = new Set<string>();
const flagKey = () => `mi12_${owner}_pack`;
const loadWant = (): { want: boolean; paused: boolean } => { try { const v = JSON.parse(localStorage.getItem(flagKey()) || '{}'); return { want: !!v.want, paused: !!v.paused }; } catch { return { want: false, paused: false }; } };
const saveWant = (want: boolean, paused = false) => { try { localStorage.setItem(flagKey(), JSON.stringify({ want, paused })); } catch { /* 记不住就算了，下次再点 */ } };

function count(extra: Partial<Pack> = {}) {
  let have = 0, got = 0, bytes = 0, small = 0;
  for (const f of files) {
    const size = Number(f.size_bytes) || 0, h = haves.get(f.id);
    bytes += h ?? size;
    if (h !== undefined) { have++; got += h; } else got += Math.min(part.get(f.id) || 0, size || Infinity);
    if (saved.has(f.id) || hasNone(owner, f.id)) small++;
  }
  set({ total: files.length, bytes, small, have, got, bad: files.filter((f) => bad.has(f.id)).length, ...extra });
}
/** 进度一秒报个几次就够了，别每收到一小块都让界面重画 */
let ticking: ReturnType<typeof setTimeout> | undefined;
const soon = () => { ticking ??= setTimeout(() => { ticking = undefined; count(); }, 160); };

/** 同步好了、图片增减了：把最新的图片目录交过来 */
let settle: ReturnType<typeof setTimeout> | undefined, tidy = false;
export function feedPack(a: Archive | null) {
  if (!a?.complete) { if (!a) { halt(); owner = ''; files = []; now = EMPTY; set({}); } return; }
  const other = a.ownerId !== owner;
  if (other) { halt(); owner = a.ownerId; haves = new Map(); saved = new Set(); part.clear(); bad.clear(); tidy = true; now = EMPTY; }
  files = rowsOf<Photo>(a, 'character_reference_images').filter((r) => !r.archived && r.storage_path);
  first = new Set(cardIndex(a).cover.values());
  clearTimeout(settle);
  settle = setTimeout(() => void open(), other ? 1200 : 400);
}
async function open() {
  const me = owner;
  try {
    const [s, h] = await Promise.all([savedIds(me), readSizes(me)]);
    if (me !== owner) return;
    saved = s; haves = h;
  } catch { if (me === owner) count({ ready: true, able: false }); return; }
  const flag = loadWant();
  count({ ready: true, able: true, want: flag.want, run: now.run === 'off' && flag.want && flag.paused ? 'paused' : now.run });
  // 已经移出相册、删掉的图，不用再占着手机（刚打开时收拾一次就够了；放回来会重新下）
  if (tidy) {
    tidy = false;
    const live = new Set(files.map((f) => f.id)), old = [...haves.keys()].filter((id) => !live.has(id)), oldS = [...saved].filter((id) => !live.has(id));
    if (files.length && old.length) { await erase(old.map((id) => me + '/' + id)).catch(() => null); for (const id of old) haves.delete(id); }
    if (files.length && oldS.length) await dropSaved(me, oldS).catch(() => null);
  }
  await small(me);
  if (me === owner && now.want && now.run !== 'paused') void work();
}

/* ---------- 小图包：自己在后台下 ---------- */
const calm = async () => { while (isBusy() || document.hidden) await new Promise((ok) => setTimeout(ok, 200)); };
let smalling = false, retry: ReturnType<typeof setTimeout> | undefined;
async function small(me: string) {
  if (smalling) return;
  smalling = true;
  clearTimeout(retry);
  try {
    for (;;) {
      await calm();
      if (me !== owner) return;
      const ids = files.map((f) => f.id).filter((id) => !saved.has(id) && !hasNone(me, id)).sort((x, y) => Number(first.has(y)) - Number(first.has(x))).slice(0, 8);
      if (!ids.length) break;
      for (const k of (await fetchPreviews(me, ids)).keys()) saved.add(k.split('/')[1]);
      count();
    }
    await warmPreviews(me, [...new Set([...first, ...files.map((f) => f.id)])].slice(0, 200));
  } catch { retry = setTimeout(() => { if (me === owner) void small(me); }, 20_000); } finally { smalling = false; } // 没网：过会儿再来
}

/* ---------- 下一张原图 ---------- */
type Flight = { p: Promise<Blob>; hear: Set<(k: number) => void> };
const flying = new Map<string, Flight>();
class Gone extends Error {}
async function download(r: Photo, hear: Flight['hear'], stop?: AbortSignal): Promise<Blob> {
  const ctl = new AbortController(), quit = () => ctl.abort();
  stop?.addEventListener('abort', quit, { once: true });
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const alive = () => { clearTimeout(quiet); quiet = setTimeout(quit, 25_000); }; // 半天没动静就当断了
  try {
    alive();
    const url = await signedUrl(BUCKET, r.storage_path);
    if (stop?.aborted) throw new Error('停下了');
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw res.status >= 500 || res.status === 429 ? new Error('云端忙') : new Gone('云端没有这张图');
    const type = res.headers.get('content-type') || '', mime = type.startsWith('image/') ? type : String(r.mime_type || 'image/jpeg');
    const size = Number(r.size_bytes) || Number(res.headers.get('content-length')) || 0, rd = res.body?.getReader();
    if (!rd) return new Blob([await res.arrayBuffer()], { type: mime });
    const bits: BlobPart[] = [];
    for (let n = 0; ;) {
      const { done, value } = await rd.read();
      if (done) break;
      alive(); bits.push(value as BlobPart); n += value.length;
      part.set(r.id, n);
      for (const f of hear) f(size ? Math.min(1, n / size) : 0);
      soon();
    }
    return new Blob(bits, { type: mime });
  } catch (e) {
    part.delete(r.id);
    if (e instanceof Error && (e as { status?: number }).status && [400, 403, 404].includes((e as { status?: number }).status!)) throw new Gone(e.message);
    throw e;
  } finally { clearTimeout(quiet); stop?.removeEventListener('abort', quit); }
}
/** 拿一张原图：同一张两处都要，只下一次；到手就存进本机 */
function grab(me: string, r: Photo, hear?: (k: number) => void, stop?: AbortSignal): Promise<Blob> {
  const key = me + '/' + r.id, on = flying.get(key);
  if (on) { if (hear) on.hear.add(hear); return on.p; }
  const ears = new Set(hear ? [hear] : []);
  const p = download(r, ears, stop).finally(() => flying.delete(key));
  flying.set(key, { p, hear: ears });
  return p;
}
async function keep(me: string, id: string, b: Blob) {
  try { await writeBlob(me + '/' + id, b); if (me === owner) { haves.set(id, b.size); bad.delete(id); } } finally { part.delete(id); soon(); }
}
/** 刚从这台手机传上去的：图就在手上，直接收好，不用再下回来 */
export function keepJob(me: string, job: Job) {
  if (!job.saved) return;
  keepPreview(me, job.saved.id, job.preview);
  saved.add(job.saved.id);
  void keep(me, job.saved.id, job.file).catch(() => null);
}

/* ---------- 原图包：排着队下 ---------- */
const net = () => (navigator as unknown as { connection?: EventTarget & { type?: string; saveData?: boolean } }).connection;
export const onCell = () => net()?.type === 'cellular';
let going = false, rerun = false, asked = false, brake: AbortController | null = null, cellOk = false, again: ReturnType<typeof setTimeout> | undefined, back = 0, done: (n: number) => void = () => {};
/** 整包下好了要做什么 */
export const onPacked = (f: (n: number) => void) => { done = f; };
const isFull = (e: unknown) => (e as DOMException)?.name === 'QuotaExceededError' || /quota|space/i.test(String((e as Error)?.message || ''));
/** 停手。之前排着的“下完再查一遍”也一起作废，不然刚按了暂停又会自己接着下 */
function halt(run?: Run) { clearTimeout(again); rerun = false; brake?.abort(); if (run) set({ run }); }
const pause1 = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function work() {
  if (going) { rerun = true; return; }
  if (!owner || !now.able) return;
  const me = owner, todo = files.filter((f) => !haves.has(f.id) && !bad.has(f.id));
  if (!todo.length) { set({ run: 'off' }); return; }
  if (onCell() && !cellOk) { set({ run: 'cell' }); return; }
  going = true; rerun = false;
  clearTimeout(again);
  const ctl = (brake = new AbortController()), dead = () => ctl.signal.aborted;
  // 封面先下（到处都看得见），剩下的小的先下，张数走得快
  todo.sort((x, y) => Number(first.has(y.id)) - Number(first.has(x.id)) || (Number(x.size_bytes) || 0) - (Number(y.size_bytes) || 0));
  let fails = 0, end: Run | '' = '', n = 0;
  set({ run: 'going' });
  await Promise.all([0, 1, 2].map(async () => {
    while (todo.length && !dead()) {
      const r = todo.shift()!;
      try {
        const b = await grab(me, r, undefined, ctl.signal);
        if (me !== owner) return;
        await keep(me, r.id, b);
        fails = 0; back = 0; n++;
      } catch (e) {
        if (dead()) return;
        if (isFull(e)) { end = 'full'; ctl.abort(); } else if (e instanceof Gone) bad.add(r.id);
        else if (++fails > 3 || !navigator.onLine) { end = 'wait'; ctl.abort(); } else { todo.push(r); await pause1(700 * fails); }
      }
    }
  }));
  going = false; brake = null;
  if (me !== owner) return;
  clearTimeout(ticking); ticking = undefined;
  if (end) {
    count({ run: end });
    if (end === 'wait') again = setTimeout(() => void work(), Math.min(60_000, 6_000 * 2 ** back++));
    return;
  }
  if (dead()) { count(); if (rerun) void work(); return; } // 刚按了暂停又按继续：接着来
  count({ run: 'off' });
  if (files.some((f) => !haves.has(f.id) && !bad.has(f.id))) { void work(); return; } // 下的时候又添了新图
  if (n && (asked || n > 9)) done(now.have); // 平时自己补一两张，不用吭声
  asked = false;
}

/** 下载 / 接着下。cell：用流量也行 */
export async function startPack(cell = false) {
  if (!owner) return;
  if (cell) cellOk = true;
  saveWant(true); bad.clear(); back = 0; asked = true;
  set({ want: true, bad: 0, run: now.run === 'paused' || now.run === 'full' ? 'off' : now.run });
  void navigator.storage?.persist?.().catch(() => false); // 请系统别随便清掉
  const room = await navigator.storage?.estimate?.().catch(() => null), need = now.bytes - now.got;
  if (room?.quota && room.quota - (room.usage || 0) < need * 1.05) { set({ run: 'full' }); return; }
  void work();
}
export function pausePack() { saveWant(true, true); halt('paused'); }
/** 把原图从手机里清掉（云端的一张不动） */
export async function clearPack() {
  halt('off'); saveWant(false);
  const me = owner;
  await erase([...haves.keys()].map((id) => me + '/' + id)).catch(() => null);
  if (me === owner) { haves = new Map(); count({ want: false, run: 'off' }); }
}
if (typeof window !== 'undefined') {
  const wake = () => {
    if (!owner || document.hidden) return;
    if (now.ready && now.small < now.total) void small(owner);
    if (now.want && (now.run === 'wait' || now.run === 'cell')) void work();
  };
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  net()?.addEventListener?.('change', () => { if (now.run === 'going' && onCell() && !cellOk) halt('cell'); else setTimeout(wake, 800); });
}

/* ---------- 看原图：先用手机里的 ---------- */
const urls = new Map<string, string>();
const asUrl = (key: string, b: Blob) => {
  const u = URL.createObjectURL(b);
  urls.set(key, u);
  if (urls.size > 24) { const [k, old] = urls.entries().next().value!; urls.delete(k); URL.revokeObjectURL(old); }
  return u;
};
/** 原图本身（后台印卡面用） */
export const localBlob = (me: string, id: string) => (haves.has(id) ? readBlob(me + '/' + id).catch(() => undefined) : Promise.resolve(undefined));
export const hasOriginal = (id: string) => haves.has(id);
/** 只看手机里有没有，没有不去下 */
export async function localOriginal(me: string, id: string): Promise<string | null> {
  const key = me + '/' + id, hit = urls.get(key);
  if (hit) { urls.delete(key); urls.set(key, hit); return hit; }
  const b = await readBlob(key).catch(() => undefined);
  return b ? urls.get(key) || asUrl(key, b) : null;
}
/** 原图的地址：手机里有就当场给；没有就去下，下完存起来。hear：下到几成了 */
export async function originalUrl(me: string, r: Photo, hear?: (k: number) => void): Promise<string> {
  const own = await localOriginal(me, r.id);
  if (own) return own;
  const key = me + '/' + r.id;
  let b: Blob;
  try { b = await grab(me, r, hear).catch((e) => { if ((e as Error)?.name === 'AbortError' || /停下了/.test((e as Error)?.message || '')) return grab(me, r, hear); throw e; }); } // 正好被暂停带走了：自己再要一次
  catch (e) { if (e instanceof Gone || !navigator.onLine) throw e; return signedUrl(BUCKET, r.storage_path); } // 存不了也得能看：退回直接打开
  void keep(me, r.id, b).catch(() => null);
  return urls.get(key) || asUrl(key, b);
}
/** 换上原图之前先在后台解开，换的那一下就不会顿 */
export async function sharpUrl(me: string, r: Photo, hear?: (k: number) => void): Promise<string> {
  const u = await originalUrl(me, r, hear), im = new Image();
  im.src = u;
  await im.decode().catch(() => null);
  return u;
}
