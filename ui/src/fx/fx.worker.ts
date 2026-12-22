// 画特效的后台线程。界面那边只说“这会儿画这几张”，画完的画面由浏览器直接送上屏幕，不占用滑动和点按的力气。
import { castMs, paint, paintCast, POKE_S, type Look, type Show } from './paint';

export type Say =
  | { k: 'put'; id: number; look: Look; t: number; still: boolean; canvas?: OffscreenCanvas; fresh: boolean }
  | { k: 'tick'; t: number; ids: number[] }
  | { k: 'poke'; id: number; t: number }
  | { k: 'charge'; id: number; v: number }
  | { k: 'cast'; n: number; canvas: OffscreenCanvas; show: Show; still: boolean }
  | { k: 'hush' };
export type Hear = { k: 'up'; id: number } | { k: 'done'; ms: number } | { k: 'go'; n: number } | { k: 'end'; n: number };

type G = CanvasRenderingContext2D;
type Cell = { cv: OffscreenCanvas; g: G; look: Look; born: number; poke: number; charge: number };
const cells = new Map<number, Cell>(), tell = (m: Hear) => (self as unknown as Worker).postMessage(m);
let turn = 0, show = 0;
const next: (f: () => void) => void = typeof requestAnimationFrame === 'function' ? (f) => { requestAnimationFrame(f); } : (f) => { setTimeout(f, 16); };

const one = (c: Cell, t: number, still: boolean) => { try { paint(c.g, c.look, { t, born: c.born, poke: c.poke, charge: c.charge, still }); } catch { /* 这一帧画坏了就算了，下一帧再来 */ } };

function cast(n: number, cv: OffscreenCanvas, s: Show, still: boolean) {
  const g = cv.getContext('2d') as unknown as G, ms = castMs(s.move);
  let dpr = s.dpr, t0 = 0, last = 0, slow = 0, seen = 0;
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
    if (p >= 1) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); tell({ k: 'end', n }); return; }
    paintCast(g, { ...s, dpr }, p, (now - t0) / 1000 + 2);
    next(frame);
  };
  frame();
}

self.onmessage = ({ data: m }: MessageEvent<Say>) => {
  if (m.k === 'put') {
    let c = cells.get(m.id);
    if (m.canvas) cells.set(m.id, c = { cv: m.canvas, g: m.canvas.getContext('2d') as unknown as G, look: m.look, born: m.t, poke: -9, charge: 0 });
    if (!c) return;
    c.look = m.look;
    if (m.fresh) { c.born = m.t; c.poke = -9; c.charge = 0; }
    const w = Math.round(m.look.w * m.look.dpr), h = Math.round(m.look.h * m.look.dpr);
    if (c.cv.width !== w || c.cv.height !== h) { c.cv.width = w; c.cv.height = h; }
    one(c, m.t, m.still);
    tell({ k: 'up', id: m.id });
  } else if (m.k === 'tick') {
    // 一次最多画这么久；没轮到的，下一拍从它开始
    const t0 = performance.now(), n = m.ids.length;
    let i = 0;
    for (; i < n; i++) {
      const c = cells.get(m.ids[(turn + i) % n]);
      if (c) one(c, m.t, false);
      if (performance.now() - t0 > 22) { i++; break; }
    }
    turn = (turn + i) % Math.max(1, n);
    tell({ k: 'done', ms: performance.now() - t0 });
  } else if (m.k === 'poke') { const c = cells.get(m.id); if (c && m.t - c.poke > POKE_S * 0.6) c.poke = m.t; }
  else if (m.k === 'charge') { const c = cells.get(m.id); if (c) c.charge = m.v; }
  else if (m.k === 'cast') { show = m.n; cast(m.n, m.canvas, m.show, m.still); }
  else if (m.k === 'hush') show = 0;
};
