// 看大图的手势：双指放大缩小、双击放大、放大后单指拖着看；没放大时左右划换一张（图跟着手走）。
// 只动图片的 transform。没放大时竖着划还是滚动面板，不拦。
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';

type Hooks = { step: (d: number) => void; many: () => boolean };
const MAX = 5;

export function attachPinch(box: HTMLElement, hooks: Hooks): () => void {
  let s = 1, x = 0, y = 0;
  let g: { kind: 'none' | 'pan' | 'swipe' | 'pinch'; sx: number; sy: number; x: number; y: number; s: number; d: number; mx: number; my: number } | null = null;
  let tapAt = 0, tapX = 0, tapY = 0;
  const img = () => box.querySelector('img');
  const paint = (slide = 0, ease = false) => {
    const el = img();
    if (!el) return;
    el.style.transition = ease && motionLevel() !== 'off' ? 'transform .26s cubic-bezier(.2,.8,.2,1)' : 'none';
    el.style.transform = s === 1 && !x && !y && !slide ? '' : `translate3d(${x + slide}px, ${y}px, 0) scale(${s})`;
    box.classList.toggle('zoomed', s > 1.01);
  };
  /** 图不能拖到框外面去 */
  const keep = () => {
    const el = img();
    if (!el) return;
    const lx = Math.max(0, (el.offsetWidth * s - box.clientWidth) / 2), ly = Math.max(0, (el.offsetHeight * s - box.clientHeight) / 2);
    x = clamp(x, -lx, lx); y = clamp(y, -ly, ly);
  };
  const mid = (t: TouchList) => { const r = box.getBoundingClientRect(); return { x: (t[0].clientX + t[1].clientX) / 2 - r.left - r.width / 2, y: (t[0].clientY + t[1].clientY) / 2 - r.top - r.height / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) }; };
  const zoomAt = (to: number, px: number, py: number) => { x = px - ((px - x) * to) / s; y = py - ((py - y) * to) / s; s = to; };

  const start = (e: TouchEvent) => {
    const t = e.touches;
    if (t.length === 2) { const m = mid(t); g = { kind: 'pinch', sx: 0, sy: 0, x, y, s, d: m.d, mx: m.x, my: m.y }; e.preventDefault(); return; }
    if (t.length === 1) g = { kind: s > 1.01 ? 'pan' : 'none', sx: t[0].clientX, sy: t[0].clientY, x, y, s, d: 0, mx: 0, my: 0 };
  };
  const move = (e: TouchEvent) => {
    if (!g) return;
    const t = e.touches;
    if (g.kind === 'pinch' && t.length === 2) {
      e.preventDefault();
      const m = mid(t), to = clamp((g.s * m.d) / g.d, 0.7, MAX * 1.15);
      x = m.x - ((g.mx - g.x) * to) / g.s; y = m.y - ((g.my - g.y) * to) / g.s; s = to;
      paint();
      return;
    }
    if (t.length !== 1) return;
    const dx = t[0].clientX - g.sx, dy = t[0].clientY - g.sy;
    if (g.kind === 'none' && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3 && hooks.many()) g.kind = 'swipe';
    if (g.kind === 'pan') { e.preventDefault(); x = g.x + dx; y = g.y + dy; paint(); }
    if (g.kind === 'swipe') { if (e.cancelable) e.preventDefault(); paint(dx); }
  };
  const end = (e: TouchEvent) => {
    if (!g) return;
    const was = g, t = e.changedTouches[0];
    if (was.kind === 'pinch') {
      if (e.touches.length === 1) { g = { kind: 'pan', sx: e.touches[0].clientX, sy: e.touches[0].clientY, x, y, s, d: 0, mx: 0, my: 0 }; if (s > 1.01) return; }
      else g = null;
      if (s < 1.05) { s = 1; x = y = 0; } else if (s > MAX) s = MAX;
      keep(); paint(0, true);
      return;
    }
    g = null;
    if (was.kind === 'pan') { keep(); paint(0, true); }
    if (was.kind === 'swipe') { const dx = t.clientX - was.sx; paint(0, true); if (Math.abs(dx) > Math.min(90, box.clientWidth * 0.22)) hooks.step(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(t.clientX - was.sx, t.clientY - was.sy) > 10) return;
    if (e.timeStamp - tapAt < 300 && Math.hypot(t.clientX - tapX, t.clientY - tapY) < 36) { tapAt = 0; e.preventDefault(); twice(t.clientX, t.clientY); } else { tapAt = e.timeStamp; tapX = t.clientX; tapY = t.clientY; }
  };
  const twice = (cx: number, cy: number) => {
    const r = box.getBoundingClientRect();
    if (s > 1.01) { s = 1; x = y = 0; } else { zoomAt(2.6, cx - r.left - r.width / 2, cy - r.top - r.height / 2); keep(); }
    paint(0, true);
  };
  const dbl = (e: MouseEvent) => twice(e.clientX, e.clientY);
  box.addEventListener('touchstart', start, { passive: false });
  box.addEventListener('touchmove', move, { passive: false });
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
  box.addEventListener('dblclick', dbl);
  return () => { box.removeEventListener('touchstart', start); box.removeEventListener('touchmove', move); box.removeEventListener('touchend', end); box.removeEventListener('touchcancel', end); box.removeEventListener('dblclick', dbl); };
}
