// 卡片上的特效由这里统一管：谁露在屏幕上、画多大、什么时候该歇着。真正动笔的在后台线程（fx.worker）。
// · 卡片里放一个 <Fx on="characters:编号" as="flat" />，露面了才给它一块画布，划走就收回来给下一张用。
// · 滑动、切页、开弹层的那一小会儿全都停笔；只有正被手指按着的那张接着画。
// · 动效「柔和」只画一幅静的，「关闭」就不画。
import { armOf, type ArmOf } from '../lib/arms';
import { ringOf, wornBy } from '../lib/aura';
import { watchCovers } from '../lib/covers';
import { cardIndex } from '../lib/indexes';
import { isBusy, markBusy } from '../motion/busy';
import { burst } from '../motion/burst';
import { holding, onPress } from '../motion/feel';
import { motionLevel, moving } from '../motion/level';
import { topModal } from '../motion/modals';
import { useMi } from '../store';
import { onLift } from '../lib/sortable';
import { CATALOG, type Aura } from './catalog';
import type { PicOn } from './gl/lab';
import type { Heard, Poke } from './gl/linger';
import { FINE, type Known, type Wish } from './gl/pace';
import type { Look } from './paint';
import type { Rub } from './rub';
import { sigOf, staged } from './sig';
import type { Hear, Say } from './fx.worker';
import FxWorker from './fx.worker?worker&inline';

/** 摆在哪儿：flat 横版人物卡、tile 小卡牌、world 世界卡、poster 档案海报、deck 卡牌鉴赏背后、face 卡牌鉴赏的卡面、held 纵览里拿着的那件、cell 挑特效的小格子、lift 正被拎着走的卡 */
export type FxAs = 'flat' | 'tile' | 'world' | 'poster' | 'deck' | 'face' | 'held' | 'cell' | 'lift';
type Cell = { id: number; cv: HTMLCanvasElement; fresh: boolean };
type Spot = { el: HTMLElement; host: HTMLElement; cell: Cell | null; home: Element | null; on: boolean; key: string; poked: number };

/* ---------- 后台线程 ---------- */
let worker: Worker | null | undefined, waiting = 0, gpu = false;
const casts = new Map<number, (m: 'go' | 'end') => void>(), stays = new Map<number, (m: Heard) => void>(), QKEY = 'mi_fx_hd';
/** 这台手机的底细：卡片画多细才顺、每一招上回画到哪一档、要高清还是要流畅、上一招画了多细（一个屏幕像素几个点）、一秒几帧 */
let known: Known & { last?: [number, number] } = { q: 1, hd: {}, wish: 'hd' };
try {
  localStorage.removeItem('mi_fx_q'); // 老规矩记下来的：顿一下就画粗一档，越记越糊，不要了
  const k = JSON.parse(localStorage.getItem(QKEY) || 'null');
  if (k && k.q >= 0.4 && k.q <= 1) known = { q: k.q, hd: Object.fromEntries(Object.entries(k.hd || {}).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) && v[0] >= 0 && v[0] < FINE.length && v[1] >= 0 && v[1] < 3)) as Known['hd'], wish: k.wish === 'swift' ? 'swift' : 'hd', last: Array.isArray(k.last) ? k.last : undefined };
} catch { /* 没记住就重新量 */ }
const jot = () => { try { localStorage.setItem(QKEY, JSON.stringify({ ...known, q: +known.q.toFixed(2) })); } catch { /* 记不住就下次再试 */ } };
/** 画质：高清还是流畅 */
export const wish = () => known.wish;
export function setWish(w: Wish) { if (w === known.wish) return; known = { q: 1, hd: {}, wish: w }; jot(); if (worker) say({ k: 'wish', wish: w }); }
/** 上一招画得多细、一秒几帧 */
export const lastCast = () => known.last;
/** 用不用显卡：1 看情况（有就用）。排查问题时可以在本机存 mi_fx_gl = 0 强行关、2 强行开、3 强行开并且画质钉住 */
const wantGl = (): 0 | 1 | 2 | 3 => { try { const v = localStorage.getItem('mi_fx_gl'); return v === '0' ? 0 : v === '2' ? 2 : v === '3' ? 3 : 1; } catch { return 1; } };
export function lab(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return null;
  try {
    const w = new FxWorker();
    w.onmessage = ({ data: m }: MessageEvent<Hear>) => {
      if (m.k === 'done') waiting = 0;
      else if (m.k === 'up') { for (const s of spots.values()) if (s.cell?.id === m.id) { s.cell.cv.classList.add('up'); greet(s); } }
      else if (m.k === 'mode') { gpu = m.gl; document.documentElement.dataset.miFx = gpu ? 'gl' : '2d'; }
      else if (m.k === 'q') { known = { ...known, q: m.q, hd: m.hd, last: m.last || known.last }; jot(); }
      else if (m.k === 'stay') stays.get(m.n)?.(m.m);
      else casts.get(m.n)?.(m.k);
    };
    w.onerror = () => { worker = null; for (const s of spots.values()) drop(s); free.length = 0; for (const f of casts.values()) f('end'); }; // 后台开不起来：安静地没有特效，别的照常
    w.postMessage({ k: 'hello', gl: wantGl(), q: known } satisfies Say);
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

/* ---------- 随身兵器：要用的时候才把那张参考图送到后台去，抠出来当真家伙使 ---------- */
const sent = new Map<string, 'wait' | 'none' | 'ok'>();
function armFor(table: string, id: string, x: Aura): ArmOf | undefined {
  const a = useMi.getState().archive, arm = armOf(a, table, id, x);
  if (arm?.id && a && !sent.has(arm.id)) {
    const { id: pic, kind = 'other' } = arm;
    sent.set(pic, 'wait');
    let off: () => void = () => undefined;
    off = watchCovers(a.ownerId, [pic], (_, src) => {
      const im = new Image();
      im.onload = () => createImageBitmap(im).then((b) => { sent.set(pic, 'ok'); say({ k: 'arm', id: pic, kind, pic: b }, [b]); }, () => lack());
      im.onerror = () => lack();
      im.src = src;
      setTimeout(() => off(), 0);
    });
    // 没网、或者云端没有小图：先照着种类画一件，图来了再换
    const lack = () => { if (sent.get(pic) === 'wait') { sent.set(pic, 'none'); say({ k: 'arm', id: pic, kind, pic: null }); } };
    setTimeout(lack, 5000);
  }
  return arm;
}

/* ---------- 光照在画上：把封面的小图也送到后台，特效从人身后亮起来，头发和肩膀被照亮一圈 ---------- */
const lent = new Set<string>();
/** 图在界面上是怎么摆的，就怎么告诉后台。量的是排版上的位置，不管这会儿正不正在飞 */
export function litBy(on: HTMLElement, img: HTMLImageElement | null | undefined, id: string, foot?: [number, number]): PicOn | undefined {
  if (!gpu || !img || !id || !img.complete || !img.naturalWidth || !lab()) return undefined;
  const at = (e: HTMLElement | null) => { let x = 0, y = 0; for (; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  const [ax, ay] = at(on), [bx, by] = at(img); return litAt(img, id, bx - ax, by - ay, img.offsetWidth, img.offsetHeight, foot);
}
/** 同上，整屏放招用：按图现在在屏幕上的位置算 */
export function litOnScreen(img: HTMLImageElement, id: string, foot?: [number, number]): PicOn | undefined {
  if (!gpu || !id || !img.complete || !img.naturalWidth || !lab()) return undefined;
  const r = img.getBoundingClientRect(); return litAt(img, id, r.left, r.top, r.width, r.height, foot);
}
function litAt(img: HTMLImageElement, id: string, x0: number, y0: number, w: number, h: number, foot?: [number, number]): PicOn | undefined {
  const css = getComputedStyle(img), [px, py] = css.objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5)), z = parseFloat(css.scale) || 1;
  if (w < 20 || h < 20) return undefined;
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight) * z, W = img.naturalWidth * k, H = img.naturalHeight * k;
  // 先铺满再从对齐的那一点放大，两步合起来还是同一个对齐比例
  return lend(img, id, x0 + (w - W) * px, y0 + (h - H) * py, W, H, foot);
}
/** 整张图铺在哪儿已经知道了（纵览里手里那张卡） */
export const litAs = (img: HTMLImageElement, id: string, at: [number, number, number, number]) => (gpu && id && lab() ? lend(img, id, ...at) : undefined);
function lend(img: HTMLImageElement, id: string, x: number, y: number, W: number, H: number, foot?: [number, number]): PicOn {
  if (!lent.has(id)) { lent.add(id); if (lent.size > 40) lent.delete(lent.values().next().value!); createImageBitmap(img).then((b) => say({ k: 'pic', id, pic: b }, [b]), () => lent.delete(id)); }
  return { id, map: [1 / W, 1 / H, -x / W, -y / H], foot };
}
/** 攀在卡边上的那根藤：每翻开一次档案多一片叶子，记在这台手机里 */
const leaves = (id: string) => { try { return Number(localStorage.getItem('mi_leaf_' + id)) || 0; } catch { return 0; } };
export function sprout(id: string) { try { localStorage.setItem('mi_leaf_' + id, String(Math.min(999, leaves(id) + 1))); } catch { return; } again((s) => s.key.endsWith(':' + id)); }
/** 卡片的圆角 */
const roundOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
/** 这一页的底色：特效的暗部带一点它，看着才像在同一间屋子里 */
const toneOf = (h: number, k: number): [number, number, number, number] => { const f = (n: number) => { const q = (n + h / 30) % 12; return 0.68 - 0.32 * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return [f(0), f(8), f(4), k]; };
const artOf = (s: Spot) => (s.el.dataset.as === 'poster' ? s.host.querySelector<HTMLImageElement>('.poster img') : s.host.querySelector<HTMLImageElement>('.cs-art img, .face img'));

function lookOf(s: Spot): Look | null {
  const { archive: a, fx } = useMi.getState(), [table, id] = s.key.split(':'), as = s.el.dataset.as as FxAs;
  let aura = table === 'move' ? { main: id, sub: [], skills: [], hue: CATALOG[id].hue } : wornBy(a, table, id, as === 'cell' ? {} : fx); // 挑特效的格子里摆的是 TA 本来的样子，不管现在换成了什么
  if (!aura) return null;
  if (sigOf(aura) === 'overgrow') aura = { ...aura, leaf: leaves(id) };
  const w = s.el.offsetWidth, h = s.el.offsetHeight;
  if (w < 20 || h < 20) return null;
  const cover = table === 'characters' ? cardIndex(a).cover.get(id) : undefined, dpr = Math.min(devicePixelRatio || 1, as === 'deck' || as === 'held' ? 1.6 : 2), arm = armFor(table, id, aura), base = { w, h, dpr, aura, arm, seed: ringOf(s.key), figure: true, k: 1, tone: night() ? toneOf(256, 0.36) : toneOf(268, 0.3) };
  // 有封面图的：特效站到人的身后去，光照在人身上。图还没到就先等着，到了再画一次（见 wake 里的 load）
  const img = cover && /^(tile|poster|face)$/.test(as) ? artOf(s) : null, pic = !!cover;
  const lit = cover && img ? litBy(s.el, img, cover, as === 'poster' ? [104, 196] : undefined) : undefined, thing = !!(arm?.id || arm?.kind) && !aura.sky && !aura.beast, lead = staged(aura) && !!(arm?.id || arm?.kind);
  switch (as) {
    case 'flat': return { ...base, dark: night(), k: night() ? 0.72 : 0.8, shade: 'left', edge: roundOf(s.host) };
    case 'tile': return { ...base, dark: true, k: pic ? 0.8 : 0.72, figure: !pic || lead || !!(lit && !thing), at: pic ? [w / 2, h * 0.4, w * 0.48] : [w / 2, h * 0.4, w * 0.36], shade: pic && !lit ? 'face' : undefined, edge: roundOf(s.host), pic: lit };
    case 'world': return { ...base, dark: night(), k: night() ? 0.72 : 0.8, at: [w - 24, 26, 62], shade: 'corner', edge: roundOf(s.host) };
    case 'poster': return { ...base, dark: night() || pic, k: 0.85, at: lead ? (pic ? [w * 0.5, h * 0.36, Math.min(108, w * 0.27)] : /* 没有封面图：名字直接压在上头，往右边让一让 */ [w * 0.68, h * 0.32, Math.min(96, w * 0.24)]) : !pic ? [w * 0.74, h * 0.42, Math.min(92, w * 0.23)] : lit && !thing ? [w * 0.5, h * 0.47, Math.min(126, w * 0.32)] : [w * 0.77, h * 0.36, Math.min(82, w * 0.2)], side: pic ? undefined : [w * 0.44, 34, 27], shade: 'foot', pic: lit };
    case 'cell': return { ...base, dark: true, ...(lead && { at: [w / 2, h * 0.44, w * 0.42] }) };
    case 'deck': { const c = s.host.querySelector<HTMLElement>('.cs-slot'), cw = c?.offsetWidth || w * 0.78, ch = c?.offsetHeight || h * 0.8; return { ...base, dark: true, k: 0.85, shade: 'around', whole: true, hole: [w / 2, (c?.offsetTop ?? (h - ch) / 2) + ch / 2, cw, ch, 20], figure: lead, side: null, at: [w / 2, h / 2 + 20, Math.min(w * 0.5, h * 0.34)] }; }
    case 'face': {
      // 鉴赏台上：卡里头这一截和卡外头那一截是同一把兵器，接得上，像是从画里穿出来的
      const dk = lead ? s.host.closest<HTMLElement>('.cardstage')?.querySelector<HTMLElement>('[data-as="deck"]') : null, c = dk?.parentElement?.querySelector<HTMLElement>('.cs-slot');
      if (dk && c) { const W = dk.offsetWidth, H = dk.offsetHeight; return { ...base, dark: true, k: 0.85, at: [w / 2, H / 2 + 20 - c.offsetTop + (h - c.offsetHeight) / 2, Math.min(W * 0.5, H * 0.34)], card: [w / 2, h / 2, w, h], face: true, side: null, edge: roundOf(s.el), pic: lit }; }
      return { ...base, dark: true, k: pic ? 0.62 : 0.5, at: pic ? (lead || (lit && !thing) ? [w * 0.5, h * 0.4, w * 0.46] : [w * 0.75, h * 0.17, w * 0.2]) : [w / 2, h * 0.4, w * 0.38], side: pic ? [w * 0.2, h * 0.2, w * 0.12] : undefined, edge: roundOf(s.el), pic: lit };
    }
    case 'lift': { const p = (s.el.dataset.at || '').split(',').map(Number); return { ...base, dark: night(), k: night() ? 1 : 0.7, at: [w / 2, h / 2, Math.min(p[0] * 0.5, p[1] * 0.95)], lift: [p[0], p[1]], shade: 'edge', hole: [w / 2, h / 2, p[0], p[1], p[2] || 20] }; }
    case 'held': {
      const p = (s.el.dataset.at || '').split(',').map(Number);
      if (p.length < 5) return null;
      return { ...base, dark: true, k: 0.8, shade: 'around', tone: p.length > 5 ? toneOf(p[5], 0.42) : base.tone, at: [p[0], p[1], Math.max(p[2], p[3]) * (p[4] > p[2] * 0.4 ? 1.2 : 0.6)], hole: p.slice(0, 5) as [number, number, number, number, number] };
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

/* ---------- 节拍：平时一秒二十来下，正放着小招的那几张跟满帧，歇着的时候一下也不打 ---------- */
let timer: ReturnType<typeof setTimeout> | undefined, since = 0, lastAll = 0;
const line = new Set<Spot>(), HOT = 1450;
function start() { if (!timer) timer = setTimeout(beat, 42); }
let calm = false, calmOut: ReturnType<typeof setTimeout> | undefined;
/** 翻页、关页那一小会儿：所有特效停手，显卡整个让给那张纸 */
export function calmFx(on: boolean) { clearTimeout(calmOut); if (on) calmOut = setTimeout(() => calmFx(false), 7000); if (calm === on) return; calm = on; if (worker) say({ k: 'calm', on }); if (!on) start(); }
function beat() {
  timer = undefined; if (calm) return;
  const now = performance.now(), t = now / 1000;
  // 新露面的卡排着队亮：正滑着、正切页的时候一拍只上一张，不跟手指抢力气
  for (let n = isBusy(now) ? 1 : 4; n > 0 && line.size; n--) { const s = line.values().next().value!; line.delete(s); if (s.on && spots.has(s.el)) give(s); }
  if (line.size) start();
  const live = [...spots.values()].filter((s) => s.cell);
  if (!live.length || document.hidden || !moving()) return;
  const top = topModal() || document.querySelector('.space'), busy = isBusy(now) || !!casts.size, hot = (s: Spot) => now - s.poked < HOT;
  parade(now, live, top, busy);
  const quick = gpu && !casts.size && live.some((s) => hot(s) && s.home === top);
  if (!timer) timer = setTimeout(beat, quick ? 14 : 42);
  if (waiting && now - since < 1200) return; // 上一拍还没画完（真慢的机器：再催也没用，后台自己会挡着，见 fx.worker.ts）
  const all = now - lastAll > 38;
  const ids = live.filter((s) => s.home === top && (hot(s) || (all && (!busy || s.el.dataset.busy !== undefined)))).map((s) => s.cell!.id);
  if (all) lastAll = now;
  if (!ids.length) return;
  waiting = 1; since = now;
  say({ k: 'tick', t, ids });
}

/* ---------- 不用点，自己会放 ---------- */
let stir = 0, lastShow = 0, turnOf: Element | null = null;
const lively = () => useMi.getState().fxLevel === 'full';
/** 停下来不划了：屏幕上的卡一张接一张，各放一小招 */
function parade(now: number, live: Spot[], top: Element | null, busy: boolean) {
  if (busy || top || finger) { stir = now; return; }
  if (!lively() || now - stir < 800 || now - lastShow < 1900) return;
  const row = live.filter((s) => { if (!/^(flat|tile|world)$/.test(s.el.dataset.as || '') || s.home || !s.cell?.cv.classList.contains('up') || s.host.classList.contains('turned')) return false; const r = s.el.getBoundingClientRect(), y = r.top + r.height / 2; return y > 90 && y < innerHeight - 110 && r.width > 0; });
  if (!row.length) { lastShow = now - 900; return; }
  row.sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const s = row[(row.findIndex((x) => x.el === turnOf) + 1) % row.length];
  turnOf = s.el; lastShow = now;
  poke(s.el, undefined, undefined, true);
}
/** 刚亮相的大图（鉴赏里换了一张、纵览里拿起一件）：先来一下打个招呼 */
function greet(s: Spot) {
  if (!lively() || !/^(deck|face|held)$/.test(s.el.dataset.as || '')) return;
  setTimeout(() => { if (s.cell && !casts.size && !s.el.classList.contains('away')) poke(s.el); }, 320);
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
/** 手里这张卡歪了、拎起来了、被晃了：a 往右歪多少（弧度），up 拎起来多高（像素） */
export const sway = (el: HTMLElement | null, a: number, up: number, shake?: boolean) => { const s = el && spots.get(el); if (s?.cell && moving()) { s.poked = performance.now(); say({ k: 'sway', id: s.cell.id, t: clock(), a, up, shake }); hurry(); } };
/** 让这张卡小小地放一招；x、y：手指在屏幕上的位置，火星从那儿迸出来；hush：自己放的，动静小一点 */
export function poke(el: HTMLElement | null, x?: number, y?: number, hush?: boolean) {
  const s = el && spots.get(el);
  if (!s?.cell || !moving()) return;
  s.poked = performance.now();
  const p = x === undefined ? null : inside(s, x, y!);
  say({ k: 'poke', id: s.cell.id, t: clock(), hush, ...p });
  hurry();
}
/** 屏幕上的位置换成这一格里的位置（格子可能正放大着） */
function inside(s: Spot, x: number, y: number) { const r = s.el.getBoundingClientRect(); return { x: ((x - r.left) / (r.width || 1)) * s.el.offsetWidth, y: ((y - r.top) / (r.height || 1)) * s.el.offsetHeight }; }
/** 别等下一拍了，现在就画 */
function hurry() { clearTimeout(timer); timer = setTimeout(beat, 0); }

/* ---------- 整屏放招 ---------- */
let castSeq = 0;
/** who：谁放的（兵器跟着人走） */
export function castOn(cv: HTMLCanvasElement, who: [string, string], show: Extract<Say, { k: 'cast' }>['show'], still: boolean, on: (m: 'go' | 'end') => void, page?: Rub | null): () => void {
  if (!lab()) { on('end'); return () => undefined; }
  for (const f of [...casts.values()]) f('end'); // 台上只站得下一个
  const n = ++castSeq, canvas = cv.transferControlToOffscreen();
  casts.set(n, (m) => { if (m === 'end') casts.delete(n); on(m); });
  say({ k: 'cast', n, canvas, show: { ...show, arm: armFor(...who, show.aura) }, still, page: page || undefined }, page ? [canvas, page.pic, page.map] : [canvas]);
  return () => { casts.delete(n); say({ k: 'hush', n }); start(); };
}
/** 台上这会儿有没有人在放招 */
export const casting = () => casts.size > 0;
/* ---------- 余韵：招放完，留点东西在页面上 ---------- */
export type StayLine = { leaf(page: Rub, o: { soft?: boolean; strong?: boolean }): void; poke(p: Poke): void; roll(y: number, d: number): void; tilt(x: number, y: number): void; rest(on: boolean): void; leave(): void };
export function stayOn(cv: HTMLCanvasElement, who: [string, string], aura: Aura, o: { w: number; h: number; strong: boolean }, on: (m: Heard) => void): StayLine | null {
  if (!gpu || !lab()) return null; const n = ++castSeq, canvas = cv.transferControlToOffscreen(), small = Math.min(devicePixelRatio || 1, 2);
  stays.set(n, on); say({ k: 'stay', n, canvas, o: { ...o, dpr: small, aura, arm: armFor(...who, aura), seed: ringOf(who[1] + 'stay'), opened: leaves(who[1]), day: !night() } }, [canvas]);
  return { leaf: (page, q) => say({ k: 'leaf', n, page, ...q }, [page.pic, page.map]), poke: (p) => say({ k: 'prod', n, p }), roll: (y, d) => say({ k: 'roll', n, y, d }), tilt: (x, y) => say({ k: 'tilt', n, x, y }), rest: (q) => say({ k: 'rest', n, on: q }), leave: () => { stays.delete(n); say({ k: 'leave', n }); } };
}
/** 放着招，手指划到了 (x, y) */
export const dragOn = (x: number, y: number) => { if (casts.size) say({ k: 'drag', n: castSeq, x, y }); };
/** 放着招，手指点了一下 (x, y) */
export const knockOn = (x: number, y: number) => { if (casts.size) say({ k: 'knock', n: castSeq, x, y }); };
/** 档案顶上那张海报自己亮一下 */
export const pokePoster = (d: Element) => poke(d.querySelector<HTMLElement>('.fx-poster'));
/** 显卡在画吗（放招的快慢、要不要另外撒纸屑，跟着它走） */
export const onGpu = () => gpu;

let ready = false;
export function startFx() {
  if (ready || typeof document === 'undefined') return;
  ready = true;
  // 封面图到了、换了：特效重新认一遍哪儿是人
  document.addEventListener('load', (e) => {
    const im = e.target as HTMLElement;
    if (im.tagName !== 'IMG' || !im.closest('.face, .cs-art, .poster')) return;
    for (const s of spots.values()) if (s.cell && s.host.contains(im) && artOf(s) === im) give(s);
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  addEventListener('resize', () => again());
  useMi.subscribe((s, was) => {
    if (s.theme !== was.theme || s.fxOn !== was.fxOn || s.fx !== was.fx) again();
    else if (s.photoRev !== was.photoRev) again((x) => x.key.startsWith('characters:'));
    if (s.motion !== was.motion) setTimeout(() => again(), 0);
  });
  const worn = (s: Spot) => wornBy(useMi.getState().archive, ...(s.key.split(':') as [string, string]), useMi.getState().fx);
  // 手指按住一张卡：卡里放一小招，指尖迸出火星
  onPress((host, x, y) => {
    const el = host.querySelector<HTMLElement>(':scope > .fx'), s = el && spots.get(el);
    if (!s?.cell) return;
    poke(el, x, y);
    markBusy(200);
    if (!gpu) setTimeout(() => { if (!holding(host)) return; const look = worn(s); if (look) burst(x, y, { bits: CATALOG[look.main].bits, hue: look.hue, sat: CATALOG[look.main].sat, n: 9, power: 150, size: 6, up: 30 }); }, 260);
  });
  // 手指在特效上划过：走到哪儿亮到哪儿。只看不拦，滚动、翻页照常
  document.addEventListener('pointerdown', (e) => {
    finger = null;
    if (!gpu || !e.isPrimary || !moving()) return;
    const t = e.target as HTMLElement, el = t.closest?.<HTMLElement>('[data-feel]')?.querySelector<HTMLElement>(':scope > .fx') || t.closest?.<HTMLElement>('.cs-table, .space')?.querySelector<HTMLElement>(':scope > .fx') || poster(t, e.clientY), s = el && spots.get(el);
    if (!s?.cell) return;
    finger = { s, id: e.pointerId, x: e.clientX, y: e.clientY };
    const look = s.key.startsWith('move:') ? null : worn(s);
    if (look) say({ k: 'warm', looks: [{ aura: look, arm: armFor(...(s.key.split(':') as [string, string]), look) }] }); // 多半是要点开：先备着
    if (s.el.dataset.as === 'poster') poke(s.el, e.clientX, e.clientY);
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', (e) => {
    if (!finger || e.pointerId !== finger.id || Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < 7) return;
    finger.x = e.clientX; finger.y = e.clientY;
    const { s } = finger;
    if (!s.cell) return void (finger = null);
    s.poked = Math.max(s.poked, performance.now() - 300);
    say({ k: 'touch', id: s.cell.id, t: clock(), ...inside(s, e.clientX, e.clientY) });
    start();
  }, { capture: true, passive: true });
  for (const n of ['pointerup', 'pointercancel'] as const) document.addEventListener(n, (e) => { if (finger?.id === e.pointerId) finger = null; }, { capture: true, passive: true });
  // 长按拎起来准备挪位置的卡：四边冒光，走到哪儿光落到哪儿
  onLift((ghost, card, round) => {
    const from = card.querySelector<HTMLElement>(':scope > .fx');
    if (!gpu || !from?.dataset.fx || !allowed() || !moving()) return null;
    const el = document.createElement('i'), M = 100;
    el.className = 'fx fx-lift';
    Object.assign(el.dataset, { fx: from.dataset.fx, as: 'lift', busy: '', at: [card.offsetWidth, card.offsetHeight, round].join() });
    el.style.inset = -M + 'px';
    ghost.prepend(el);
    const off = fxRef(el), s = spots.get(el);
    if (s) { s.on = true; give(s); poke(el); }
    return { move: (x, y) => { if (s?.cell) { s.poked = performance.now(); say({ k: 'move', id: s.cell.id, t: clock(), x, y }); } }, end: () => off?.() };
  });
}
let finger: { s: Spot; id: number; x: number; y: number } | null = null;
/** 手指落在档案顶上那张海报的范围里 */
function poster(t: HTMLElement, y: number) { const el = t.closest?.('dialog.record')?.querySelector<HTMLElement>('.fx-poster'), r = el?.getBoundingClientRect(); return r && y < r.bottom ? el : null; }
