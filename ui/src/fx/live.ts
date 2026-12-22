// 卡片上的特效由这里统一管：谁露在屏幕上、画多大、什么时候该歇着。真正动笔的在后台线程（fx.worker）。
// · 卡片里放一个 <Fx on="characters:编号" as="flat" />，露面了才给它一块画布，划走就收回来给下一张用。
// · 滑动、切页、开弹层的那一小会儿全都停笔；只有正被手指按着的那张接着画。
// · 动效「柔和」只画一幅静的，「关闭」就不画。
import { ringOf, wornBy } from '../lib/aura';
import { cardIndex } from '../lib/indexes';
import { isBusy, markBusy } from '../motion/busy';
import { burst } from '../motion/burst';
import { holding, onPress } from '../motion/feel';
import { motionLevel, moving } from '../motion/level';
import { topModal } from '../motion/modals';
import { useMi } from '../store';
import { CATALOG } from './catalog';
import type { Look } from './paint';
import type { Hear, Say } from './fx.worker';
import FxWorker from './fx.worker?worker&inline';

/** 摆在哪儿：flat 横版人物卡、tile 小卡牌、world 世界卡、poster 档案海报、deck 卡牌鉴赏背后、face 卡牌鉴赏的卡面、held 纵览里拿着的那件、cell 挑特效的小格子 */
export type FxAs = 'flat' | 'tile' | 'world' | 'poster' | 'deck' | 'face' | 'held' | 'cell';
type Cell = { id: number; cv: HTMLCanvasElement; fresh: boolean };
type Spot = { el: HTMLElement; host: HTMLElement; cell: Cell | null; home: Element | null; on: boolean; key: string; poked: number };

/* ---------- 后台线程 ---------- */
let worker: Worker | null | undefined, waiting = 0;
const casts = new Map<number, (m: 'go' | 'end') => void>();
export function lab(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return null;
  try {
    const w = new FxWorker();
    w.onmessage = ({ data: m }: MessageEvent<Hear>) => {
      if (m.k === 'done') waiting = 0;
      else if (m.k === 'up') { for (const s of spots.values()) if (s.cell?.id === m.id) s.cell.cv.classList.add('up'); }
      else casts.get(m.n)?.(m.k);
    };
    w.onerror = () => { worker = null; for (const s of spots.values()) drop(s); free.length = 0; for (const f of casts.values()) f('end'); }; // 后台开不起来：安静地没有特效，别的照常
    worker = w;
  } catch { /* 同上 */ }
  return worker;
}
const say = (m: Say, move?: Transferable[]) => lab()?.postMessage(m, move || []);
const clock = () => performance.now() / 1000;

/* ---------- 画布：用完收回来，下一张卡接着用 ---------- */
const spots = new Map<Element, Spot>(), free: Cell[] = [];
let seq = 0;
const night = () => useMi.getState().theme === 'night';
const allowed = () => useMi.getState().fxOn && motionLevel() !== 'off';

function lookOf(s: Spot): Look | null {
  const { archive: a, fx } = useMi.getState(), [table, id] = s.key.split(':'), as = s.el.dataset.as as FxAs;
  const aura = table === 'move' ? { main: id, sub: [], skills: [], hue: CATALOG[id].hue } : wornBy(a, table, id, fx);
  if (!aura) return null;
  const w = s.el.offsetWidth, h = s.el.offsetHeight;
  if (w < 20 || h < 20) return null;
  const pic = table === 'characters' && !!cardIndex(a).cover.get(id), dpr = Math.min(devicePixelRatio || 1, as === 'deck' || as === 'held' ? 1.15 : 1.5), base = { w, h, dpr, aura, seed: ringOf(s.key), figure: true, k: 1 };
  switch (as) {
    case 'flat': return { ...base, dark: night(), k: night() ? 0.8 : 0.9, shade: 'left' };
    case 'tile': return { ...base, dark: true, k: 0.9, figure: !pic, at: pic ? undefined : [w / 2, h * 0.4, w * 0.36], shade: pic ? 'face' : undefined };
    case 'world': return { ...base, dark: night(), k: night() ? 0.8 : 0.9, at: [w - 24, 26, 62], shade: 'corner' };
    case 'poster': return { ...base, dark: night() || pic, k: 0.95, at: pic ? [w * 0.77, h * 0.36, Math.min(82, w * 0.2)] : [w * 0.74, h * 0.42, Math.min(92, w * 0.23)], side: pic ? undefined : [w * 0.44, 34, 27], shade: 'foot' };
    case 'cell': return { ...base, dark: true };
    case 'deck': return { ...base, dark: true, k: 1.15, figure: false, side: null, at: [w / 2, h / 2 + 20, Math.min(w * 0.5, h * 0.34)] };
    case 'face': return { ...base, dark: true, k: pic ? 0.8 : 1, at: pic ? [w * 0.75, h * 0.17, w * 0.2] : [w / 2, h * 0.4, w * 0.38], side: pic ? [w * 0.2, h * 0.2, w * 0.12] : undefined };
    case 'held': {
      const p = (s.el.dataset.at || '').split(',').map(Number);
      if (p.length < 5) return null;
      return { ...base, dark: true, k: 1.1, at: [p[0], p[1], Math.max(p[2], p[3]) * (p[4] > p[2] * 0.4 ? 1.2 : 0.74)], hole: p as [number, number, number, number, number] };
    }
  }
}
function give(s: Spot) {
  if (!allowed() || !lab()) return;
  const look = lookOf(s);
  if (!look) return drop(s);
  let c = s.cell, canvas: OffscreenCanvas | undefined;
  if (!c) {
    c = free.pop() || null;
    if (c) c.fresh = true;
    else {
      const cv = document.createElement('canvas');
      c = { id: ++seq, cv, fresh: true };
      canvas = cv.transferControlToOffscreen();
    }
    s.cell = c;
    c.cv.classList.remove('up');
    s.el.append(c.cv);
  }
  say({ k: 'put', id: c.id, look, t: clock(), still: !moving(), canvas, fresh: c.fresh }, canvas ? [canvas] : undefined);
  c.fresh = false;
  s.home = s.el.closest('dialog, .space');
  start();
}
function drop(s: Spot) {
  const c = s.cell;
  if (!c) return;
  s.cell = null;
  c.cv.remove(); c.cv.classList.remove('up');
  if (free.length < 18) free.push(c);
}

/* ---------- 节拍：一秒二十来下，歇着的时候一下也不打 ---------- */
let timer: ReturnType<typeof setTimeout> | undefined, since = 0;
const line = new Set<Spot>();
function start() { if (!timer) timer = setTimeout(beat, 42); }
function beat() {
  timer = undefined;
  const now = performance.now(), t = now / 1000;
  // 新露面的卡排着队亮：正滑着、正切页的时候一拍只上一张，不跟手指抢力气
  for (let n = isBusy(now) ? 1 : 4; n > 0 && line.size; n--) { const s = line.values().next().value!; line.delete(s); if (s.on && spots.has(s.el)) give(s); }
  if (line.size) start();
  const live = [...spots.values()].filter((s) => s.cell);
  if (!live.length || document.hidden || !moving()) return;
  start();
  if (waiting && now - since < 1200) return; // 上一拍还没画完
  const top = topModal() || document.querySelector('.space'), busy = isBusy(now) || !!casts.size;
  const ids = live.filter((s) => s.home === top && (!busy || now - s.poked < 1300 || s.el.dataset.busy !== undefined)).map((s) => s.cell!.id);
  if (!ids.length) return;
  waiting = 1; since = now;
  say({ k: 'tick', t, ids });
}

let io: IntersectionObserver | null = null;
const seen = () => (io ||= new IntersectionObserver((all) => {
  for (const e of all) {
    const s = spots.get(e.target);
    if (!s) continue;
    s.on = e.isIntersecting;
    if (s.on) { line.add(s); start(); } else { line.delete(s); drop(s); }
  }
}, { rootMargin: '40px 0px' }));

/** 给 <i> 用的 ref：装上就管，拆掉就收 */
export function fxRef(el: HTMLElement | null) {
  if (!el) return;
  const host = el.parentElement || el, s: Spot = { el, host, cell: null, home: null, on: false, key: el.dataset.fx || '', poked: -1e9 };
  spots.set(el, s);
  seen().observe(el);
  return () => { io?.unobserve(el); line.delete(s); drop(s); spots.delete(el); };
}
const again = (which: (s: Spot) => boolean = () => true) => { for (const s of spots.values()) if (s.on && which(s)) { if (allowed()) give(s); else drop(s); } };
/** 位置、大小变了：重新量一遍 */
export const remeasure = (el: HTMLElement | null) => { const s = el && spots.get(el); if (s?.cell) give(s); };
export const charge = (el: HTMLElement | null, v: number) => { const s = el && spots.get(el); if (s?.cell) { s.poked = performance.now(); say({ k: 'charge', id: s.cell.id, v }); } };
/** 让这张卡小小地放一招 */
export function poke(el: HTMLElement | null) {
  const s = el && spots.get(el);
  if (!s?.cell || !moving()) return;
  s.poked = performance.now();
  say({ k: 'poke', id: s.cell.id, t: clock() });
  start();
}

/* ---------- 整屏放招 ---------- */
let castSeq = 0;
export function castOn(cv: HTMLCanvasElement, show: Extract<Say, { k: 'cast' }>['show'], still: boolean, on: (m: 'go' | 'end') => void): () => void {
  if (!lab()) { on('end'); return () => undefined; }
  const n = ++castSeq, canvas = cv.transferControlToOffscreen();
  casts.set(n, on);
  say({ k: 'cast', n, canvas, show, still }, [canvas]);
  return () => { casts.delete(n); say({ k: 'hush' }); start(); };
}

let ready = false;
export function startFx() {
  if (ready || typeof document === 'undefined') return;
  ready = true;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  addEventListener('resize', () => again());
  useMi.subscribe((s, was) => {
    if (s.theme !== was.theme || s.fxOn !== was.fxOn || s.fx !== was.fx) again();
    else if (s.photoRev !== was.photoRev) again((x) => x.key.startsWith('characters:'));
    if (s.motion !== was.motion) setTimeout(() => again(), 0);
  });
  // 手指按住一张卡：卡里放一小招，按久一点指尖再迸出几颗
  onPress((host, x, y) => {
    const el = host.querySelector<HTMLElement>(':scope > .fx'), s = el && spots.get(el);
    if (!s?.cell) return;
    poke(el);
    markBusy(200);
    setTimeout(() => { if (!holding(host)) return; const look = wornBy(useMi.getState().archive, ...(s.key.split(':') as [string, string]), useMi.getState().fx); if (look) burst(x, y, { bits: CATALOG[look.main].bits, hue: look.hue, sat: CATALOG[look.main].sat, n: 9, power: 150, size: 6, up: 30 }); }, 260);
  });
}
