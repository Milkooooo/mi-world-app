// 小粒子：爱心、火花、星星、花瓣、纸屑……从一个点迸开，不到一秒就散。
// 整个 App 共用一张画布，平时不存在；要用时放到最顶层（弹层上面也看得见），散完就拿掉。
import { moving } from './level';

export type Bit = 'heart' | 'spark' | 'star' | 'petal' | 'dot' | 'bolt' | 'leaf' | 'paper';
type P = { x: number; y: number; vx: number; vy: number; r: number; s: number; spin: number; life: number; max: number; color: string; path: Path2D; g: number };

// 都画在 -1…1 的小方格里
export const SHAPES: Record<Bit, string> = {
  heart: 'M0 .85C-1.5 -.2 -.75 -1.1 0 -.35C.75 -1.1 1.5 -.2 0 .85Z',
  spark: 'M0 -1C.1 -.25 .25 -.1 1 0C.25 .1 .1 .25 0 1C-.1 .25 -.25 .1 -1 0C-.25 -.1 -.1 -.25 0 -1Z',
  star: 'M0 -1L.27 -.35L.95 -.31L.43 .13L.59 .81L0 .45L-.59 .81L-.43 .13L-.95 -.31L-.27 -.35Z',
  petal: 'M0 -1C.75 -.55 .7 .45 0 1C-.7 .45 -.75 -.55 0 -1Z',
  dot: 'M-.55 0A.55 .55 0 1 0 .55 0A.55 .55 0 1 0 -.55 0Z',
  bolt: 'M.25 -1L-.55 .15L-.05 .15L-.25 1L.55 -.2L.05 -.2Z',
  leaf: 'M-.9 .5C-.7 -.6 .2 -1 .95 -.85C.9 .1 .3 .85 -.6 .6L-.95 .95Z',
  paper: 'M-.7 -.45L.7 -.45L.7 .45L-.7 .45Z',
};
const paths = {} as Record<Bit, Path2D>;
const pathOf = (b: Bit) => (paths[b] ||= new Path2D(SHAPES[b]));

let cv: HTMLCanvasElement | null = null, raf = 0, last = 0, bits: P[] = [];

function frame(now: number) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // 卡一下之后，这一帧的时刻可能比起点还早，不能算成倒着走
  last = now;
  const c = cv!.getContext('2d')!, k = cv!.width / innerWidth;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv!.width, cv!.height);
  bits = bits.filter((p) => (p.life += dt) < p.max);
  for (const p of bits) {
    p.vy += p.g * dt; p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 1.6 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.spin * dt;
    const t = p.life / p.max, s = p.s * Math.min(1, t * 9) * (1 - t * t * 0.75), cos = Math.cos(p.r) * s * k, sin = Math.sin(p.r) * s * k;
    c.setTransform(cos, sin, -sin, cos, p.x * k, p.y * k);
    c.globalAlpha = Math.min(1, (1 - t) * 2.2);
    c.fillStyle = p.color;
    c.fill(p.path);
  }
  if (bits.length) raf = requestAnimationFrame(frame);
  else { cv!.remove(); cv = null; raf = 0; }
}

export type BurstOpts = { bits: Bit[]; hue: number; sat?: number; n?: number; power?: number; size?: number; up?: number; gravity?: number; spread?: number };
/** 从屏幕上的 (x, y) 迸开一小把 */
export function burst(x: number, y: number, o: BurstOpts) {
  if (!moving()) return;
  const night = document.documentElement.dataset.miTheme === 'night';
  if (!cv) {
    cv = document.createElement('canvas');
    cv.className = 'burst';
    cv.setAttribute('aria-hidden', 'true');
    const k = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * k; cv.height = innerHeight * k;
    cv.setAttribute('popover', 'manual');
  }
  if (!cv.isConnected) document.body.append(cv);
  try { cv.hidePopover?.(); cv.showPopover?.(); } catch { /* 老浏览器：普通浮层 */ } // 重新放一次，才会盖在刚打开的弹层上面
  const n = o.n ?? 16, power = o.power ?? 210, sat = o.sat ?? 70;
  for (let i = 0; i < n && bits.length < 160; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, v = power * (0.45 + Math.random() * 0.75), sp = o.spread ?? 0;
    bits.push({
      x: x + (Math.random() - 0.5) * sp, y: y + (Math.random() - 0.5) * sp,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 60), g: o.gravity ?? 260,
      r: (Math.random() - 0.5) * 1.2, spin: (Math.random() - 0.5) * 7, s: (o.size ?? 7) * (0.6 + Math.random() * 0.8),
      life: 0, max: 0.55 + Math.random() * 0.45,
      color: `hsl(${o.hue + (Math.random() - 0.5) * 34} ${sat}% ${(night ? 66 : 56) + Math.random() * 16}%)`,
      path: pathOf(o.bits[i % o.bits.length]),
    });
  }
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}
/** 从一个元素的正中间迸开 */
export function burstAt(el: Element | null | undefined, o: BurstOpts) {
  const r = el?.getBoundingClientRect();
  if (r?.width) burst(r.left + r.width / 2, r.top + r.height / 2, o);
}
