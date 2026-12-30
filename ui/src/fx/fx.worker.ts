// 画特效的后台线程。界面那边只说“这会儿画这几张”，画完的画面由浏览器直接送上屏幕，不占用滑动和点按的力气。
// 有显卡就交给 gl/bench（粒子、光照、泛光都在那边）；没有、或者中途丢了，就用 paint 里的老办法画，照样能看。
import { Bench, type Cel } from './gl/bench';
import { Linger, type Heard, type Poke, type Stay } from './gl/linger';
import { matte, PIC_W } from './gl/relight';
import type { Known, Level, Wish } from './gl/pace';
import type { Rub } from './rub';
import { castMs, paint, paintCast, POKE_S, type Look, type Show } from './paint';

export type Say =
  /** 开工。gl：0 不用显卡、1 看情况、2 一定用、3 一定用而且画质钉住；q：上次记住的画质 */
  | { k: 'hello'; gl: 0 | 1 | 2 | 3; q: Known | null }
  /** 改主意了：要高清 / 要流畅 */
  | { k: 'wish'; wish: Wish }
  | { k: 'put'; id: number; look: Look; t: number; still: boolean; canvas?: OffscreenCanvas; fresh: boolean }
  | { k: 'tick'; t: number; ids: number[] }
  | { k: 'poke'; id: number; t: number; x?: number; y?: number; hush?: boolean }
  | { k: 'touch'; id: number; t: number; x: number; y: number }
  | { k: 'move'; id: number; t: number; x: number; y: number }
  | { k: 'charge'; id: number; v: number }
  | { k: 'sway'; id: number; t: number; a: number; up: number; shake?: boolean }
  | { k: 'arm'; id: string; kind: string; pic: ImageBitmap | null }
  /** 封面图：光要照在上面 */
  | { k: 'pic'; id: string; pic: ImageBitmap }
  | { k: 'warm'; looks: Pick<Look, 'aura' | 'arm'>[] }
  | { k: 'cast'; n: number; canvas: OffscreenCanvas; show: Show; still: boolean; /** 拓下来的那一页 */ page?: Rub }
  /** 放招时手指在屏幕上划 */
  | { k: 'drag'; n: number; x: number; y: number }
  /** 放招时手指点了一下 */
  | { k: 'knock'; n: number; x: number; y: number }
  | { k: 'hush'; n?: number }
  /** 余韵：招放完了，留点东西在页面上给手指玩。stay 摆上来，leaf 换一页，poke 手指的动静，roll 页面在滑，tilt 手机歪了，rest 歇一歇，leave 收走 */
  | { k: 'stay'; n: number; canvas: OffscreenCanvas; o: Stay }
  | { k: 'leaf'; n: number; page: Rub; soft?: boolean; strong?: boolean }
  | { k: 'prod'; n: number; p: Poke }
  | { k: 'roll'; n: number; y: number; d: number }
  | { k: 'tilt'; n: number; x: number; y: number }
  | { k: 'rest'; n: number; on: boolean }
  | { k: 'calm'; /** 正翻着页：全都停手，显卡让给它 */ on: boolean }
  | { k: 'leave'; n: number };
export type Hear = { k: 'mode'; gl: boolean } | { k: 'q'; q: number; hd: Record<string, Level>; last?: [number, number] } | { k: 'up'; id: number } | { k: 'done'; ms: number; q?: number } | { k: 'go'; n: number } | { k: 'end'; n: number } | { k: 'stay'; n: number; m: Heard };

type G = CanvasRenderingContext2D;
type Cell = Cel & { id: number; still: boolean };
const cells = new Map<number, Cell>(), tell = (m: Hear) => (self as unknown as Worker).postMessage(m);
let turn = 0, show = 0, stop: (() => void) | null = null;
const next: (f: () => void) => void = typeof requestAnimationFrame === 'function' ? (f) => { requestAnimationFrame(f); } : (f) => { setTimeout(f, 16); };
/** 兵器图留一份：显卡歇过一觉，东西全没了，得重新搬进去 */
const arms = new Map<string, { im: ImageData | null; kind: string }>(), pics = new Map<string, ImageData>();

/* ---------- 显卡 ---------- */
let bench: Bench | null = null, want: 0 | 1 | 2 | 3 = 0, q0: Known | null = null, tries = 0;
function open() {
  bench = null;
  if (want) try {
    const b = new Bench(arms, pics, (q, hd, last) => tell({ k: 'q', q, hd, last }));
    if (want > 1 || b.real) { bench = b; b.fixed = want === 3; if (q0) { b.q = q0.q; b.hd = { ...q0.hd }; b.wish = q0.wish; } warm(); }
  } catch { /* 没有显卡可用：老办法 */ }
  tell({ k: 'mode', gl: !!bench });
}
/** 用之前看一眼它还在不在。丢了先用老办法顶着，过一会儿再开一块 */
function gpu(): Bench | null {
  if (bench?.lab.lost) { bench = null; tell({ k: 'mode', gl: false }); if (tries++ < 4) setTimeout(open, 1500 * tries); }
  return bench;
}
let warming: ReturnType<typeof setTimeout> | undefined, lastTick = 0; /** 手上正画着一批小卡片的那块显卡 */ let inking: Bench | null = null;
let calm = false;
function warm() { clearTimeout(warming); warming = setTimeout(() => { if (!bench || calm) return; if (show || performance.now() - lastTick < 60) return warm(); if (bench.warm(1)) warm(); }, 110); }

/* ---------- 卡片 ---------- */
const flat = (c: Cell, t: number, still: boolean) => { try { paint(c.g as unknown as G, c.look, { t, born: c.born, poke: c.poke, charge: c.charge, still }); } catch { /* 这一帧画坏了就算了，下一帧再来 */ } };
const up = (c: Cell) => { if (!c.shown) { c.shown = true; tell({ k: 'up', id: c.id }); } };
/** 等颜料的那几张（画静止画面的不会再有下一拍，得自己回头补） */
const later = new Set<Cell>();
let again: ReturnType<typeof setTimeout> | undefined;
function retry() {
  clearTimeout(again);
  if (later.size) again = setTimeout(() => { const b = gpu(), all = [...later]; later.clear(); if (!b) for (const c of all) { flat(c, 0, true); up(c); } else for (const c of draw(b, all, 0, true)) up(c); retry(); }, 60);
}
function draw(b: Bench, list: Cell[], t: number, still: boolean): Cell[] {
  let did: Cel[] = [];
  try { did = b.cells(list, t, still); } catch (e) { console.warn('显卡这一拍没画成', e); }
  if (still) for (const c of list) if (!did.includes(c)) later.add(c);
  return did as Cell[];
}

/* ---------- 整屏放招（老办法） ---------- */
function cast(n: number, cv: OffscreenCanvas, s: Show, still: boolean) {
  const g = cv.getContext('2d') as unknown as G, ms = s.ms || castMs(s.move);
  let dpr = Math.min(1.5, s.dpr), t0 = 0, last = 0, slow = 0, seen = 0;
  const size = () => { cv.width = Math.round(s.w * dpr); cv.height = Math.round(s.h * dpr); };
  size();
  if (still) { paintCast(g, { ...s, dpr }, 0.5, 3); tell({ k: 'go', n }); return; }
  const frame = () => {
    if (show !== n) return;
    const now = performance.now();
    if (!t0) { t0 = now; tell({ k: 'go', n }); }
    else if (++seen > 2) {
      // 画不动就把颗粒度放粗一档，别掉帧
      slow = slow * 0.7 + (now - last) * 0.3;
      if (seen > 7 && slow > 27 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.72); seen = 0; slow = 0; size(); }
    }
    last = now;
    const p = (now - t0) / ms;
    if (p >= 1) { show = 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); tell({ k: 'end', n }); return; }
    paintCast(g, { ...s, dpr }, p, (now - t0) / 1000 + 2);
    next(frame);
  };
  frame();
}

/* ---------- 余韵 ---------- */
let linger: { n: number; it: Linger } | null = null;
const mine = (n: number) => (linger?.n === n ? linger.it : null);
function stay(n: number, cv: OffscreenCanvas, o: Stay) { linger?.it.stop(); linger = null; const b = gpu(); if (!b) return; const it = new Linger(b, cv, o, b.who(o), (m) => tell({ k: 'stay', n, m })); if (it.can) { linger = { n, it }; if (calm) it.calm(true); } }

self.onmessage = ({ data: m }: MessageEvent<Say>) => {
  if (m.k === 'hello') { want = m.gl; q0 = m.q; open(); }
  else if (m.k === 'wish') { q0 = { q: bench?.q ?? 1, hd: {}, wish: m.wish }; if (bench) { bench.hd = {}; bench.wish = m.wish; } }
  else if (m.k === 'put') {
    let c = cells.get(m.id);
    if (m.canvas) cells.set(m.id, c = { id: m.id, cv: m.canvas, g: m.canvas.getContext('2d')!, look: m.look, born: m.t, poke: -9, charge: 0, taps: [], path: [], shown: false, still: m.still });
    if (!c) return;
    c.look = m.look; c.still = m.still;
    if (m.fresh) { c.sway = undefined; c.born = m.t; c.poke = -9; c.charge = 0; c.taps = []; c.path = []; c.pos = undefined; c.shown = false; }
    const w = Math.round(m.look.w * m.look.dpr), h = Math.round(m.look.h * m.look.dpr);
    if (c.cv.width !== w || c.cv.height !== h) { c.cv.width = w; c.cv.height = h; } else if (m.fresh) { c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.clearRect(0, 0, w, h); }
    const b = gpu();
    if (!b) { flat(c, m.t, m.still); up(c); }
    else if (m.still || (!m.fresh && !show)) { for (const d of draw(b, [c], m.t, m.still)) up(d); retry(); }
  } else if (m.k === 'tick') {
    lastTick = performance.now();
    const all = m.ids.map((id) => cells.get(id)).filter((c): c is Cell => !!c), n = all.length, b = gpu();
    if (calm) return tell({ k: 'done', ms: 0, q: b?.q });
    if (b && show) return tell({ k: 'done', ms: 0, q: b.q }); // 正放着招：工作台让给它
    if (b && inking === b) return; // 上一批还没画完：这一拍不接，画完了自然会说
    if (b) {
      // 一拍最多摊开这么大一片；没轮到的，下一拍从它开始
      const list: Cell[] = [];
      let area = 0;
      for (let i = 0; i < n; i++) { const c = all[(turn + i) % n], z = c.look.dpr * b.q; area += c.look.w * c.look.h * z * z; if (list.length && area > 2.4e6) break; list.push(c); }
      turn = (turn + list.length) % Math.max(1, n);
      for (const c of draw(b, list, m.t, false)) up(c);
      inking = b; b.after((ms) => { if (inking === b) inking = null; if (!linger?.it.awake) b.judge(ms); tell({ k: 'done', ms, q: b.q }); });
      return;
    }
    const t0 = performance.now();
    let i = 0;
    for (; i < n; i++) { const c = all[(turn + i) % n]; flat(c, m.t, false); up(c); if (performance.now() - t0 > 22) { i++; break; } }
    turn = (turn + i) % Math.max(1, n);
    tell({ k: 'done', ms: performance.now() - t0 });
  } else if (m.k === 'poke') { const c = cells.get(m.id); if (!c) return; if (m.x !== undefined) c.taps.push({ x: m.x, y: m.y!, t: m.t, hard: true }); if (m.t - c.poke > POKE_S * 0.6) { c.poke = m.t; c.hush = m.hush; } }
  else if (m.k === 'touch') { const c = cells.get(m.id); if (c) { c.taps.push({ x: m.x, y: m.y, t: m.t }); if (c.taps.length > 26) c.taps.shift(); } }
  else if (m.k === 'move') { const c = cells.get(m.id); if (c) { const l = c.path.at(-1); c.pos = [m.x, m.y]; if (!l || Math.hypot(l.x - m.x, l.y - m.y) > 16) { c.path.push({ x: m.x, y: m.y, t: m.t }); if (c.path.length > 16) c.path.shift(); } } }
  else if (m.k === 'sway') { const c = cells.get(m.id); if (c) { const s = (c.sway ||= { a: 0, v: 0, to: 0, up: 0, high: 0, t: m.t, shook: -9 }); s.to = m.a; s.high = m.up; if (m.shake && m.t - s.shook > 1.6) s.shook = m.t; } }
  else if (m.k === 'charge') { const c = cells.get(m.id); if (c) c.charge = m.v; }
  else if (m.k === 'arm') {
    let im: ImageData | null = null;
    if (m.pic) { const k = Math.min(1, 640 / Math.max(m.pic.width, m.pic.height)), w = Math.max(1, Math.round(m.pic.width * k)), h = Math.max(1, Math.round(m.pic.height * k)), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!; g.drawImage(m.pic, 0, 0, w, h); im = g.getImageData(0, 0, w, h); m.pic.close(); }
    arms.set(m.id, { im, kind: m.kind }); if (arms.size > 16) arms.delete(arms.keys().next().value!);
    const b = gpu(); b?.arm(m.id, im, m.kind);
    if (b) { const wait = [...cells.values()].filter((c) => c.still && c.shown && c.look.arm?.id === m.id); if (wait.length) { draw(b, wait, 0, true); retry(); } }
  } else if (m.k === 'pic') {
    const w = PIC_W, h = Math.max(8, Math.min(260, Math.round((w * m.pic.height) / m.pic.width))), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high'; g.drawImage(m.pic, 0, 0, w, h); m.pic.close();
    const im = matte(g.getImageData(0, 0, w, h));
    pics.delete(m.id); pics.set(m.id, im); if (pics.size > 40) pics.delete(pics.keys().next().value!);
    const b = gpu(); b?.lab.givePic(m.id, im);
    if (b) { const wait = [...cells.values()].filter((c) => c.still && c.shown && c.look.pic?.id === m.id); if (wait.length) { draw(b, wait, 0, true); retry(); } }
  } else if (m.k === 'warm') { const b = gpu(); if (b) { for (const l of m.looks) b.foresee(l); warm(); } }
  else if (m.k === 'cast') {
    linger?.it.yield();
    stop?.(); stop = null; show = m.n;
    const b = gpu(), n = m.n;
    if (b) stop = b.cast(m.canvas, m.show, m.still, m.show.ms || castMs(m.show.move), (k) => { if (k === 'end' && show === n) show = 0; tell({ k, n }); }, next, m.page);
    else cast(n, m.canvas, m.show, m.still);
  } else if (m.k === 'drag') { if (show === m.n) bench?.drag(m.x, m.y);
  } else if (m.k === 'knock') { if (show === m.n) bench?.knock(m.x, m.y); }
  else if (m.k === 'hush') { if (m.n && m.n !== show) return; show = 0; stop?.(); stop = null; }
  else if (m.k === 'stay') stay(m.n, m.canvas, m.o);
  else if (m.k === 'leaf') { const it = mine(m.n); if (it && !show) it.page(m.page, m); else { m.page.pic.close(); m.page.map.close(); } }
  else if (m.k === 'prod') mine(m.n)?.poke(m.p);
  else if (m.k === 'roll') mine(m.n)?.roll(m.y, m.d);
  else if (m.k === 'tilt') mine(m.n)?.tilt(m.x, m.y);
  else if (m.k === 'rest') mine(m.n)?.rest(m.on);
  else if (m.k === 'calm') { calm = m.on; linger?.it.calm(calm); if (!calm) warm(); }
  else if (m.k === 'leave') { if (linger?.n === m.n) { linger.it.stop(); linger = null; if (!show) bench?.lab.givePage(null); } }
};
