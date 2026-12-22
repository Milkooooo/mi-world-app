// 跟着手走的光：指尖划过的火星、拎起来的卡身边的气场和身后拖着的尾巴。
import type { Scene, V3 } from './scene';

/** 手指碰过的一个点：在卡里的位置（像素）、什么时候 */
export type Tap = { x: number; y: number; t: number; /** 第一下，火星多一点 */ hard?: boolean };
/** 手指的光亮多久（秒） */
export const TAP_S = 1.15;

export function sparks(b: Scene, taps: Tap[], now: number) {
  const { cx, cy, R } = b, u = 40 / R, at = (p: Tap): V3 => [(p.x - cx) / R, (cy - p.y) / R, 0.2], k0 = b.k;
  b.k = 1;
  const live = taps.filter((p) => now - p.t < TAP_S && now >= p.t);
  // 走过的路连成一条渐渐暗下去的光带
  if (live.length > 2) b.band(live.map(at), { wide: (f) => u * 0.3 * f, mat: 0, k: 1.1, fade: (f) => f * f * Math.max(0, 1 - (now - live[Math.min(live.length - 1, Math.round(f * (live.length - 1)))].t) / 0.6) });
  for (const p of live) {
    const s = now - p.t, a = at(p), n = p.hard ? 150 : 30;
    b.bits({ n, fixed: true, age: s, life: TAP_S * 0.86, at: a, v: p.hard ? [0.4 * u, 5.2 * u] : [0.2 * u, 2.2 * u], drag: 3, grav: 0.9 * u, turb: 0.5 * u, freq: 2.4, size: [0.028 * u, 0.1 * u], long: 0.7, br: 2.2, seed: (p.t * 7.7) % 50, over: true });
    if (p.hard) {
      b.bits({ n: 14, fixed: true, age: s, life: TAP_S * 0.8, at: a, v: [0.8 * u, 3 * u], drag: 2.4, grav: 0.6 * u, spr: 'spark', size: [0.12 * u, 0.3 * u], spin: 4, br: 1.8, seed: (p.t * 3.1) % 50, over: true });
      const g = Math.exp(-s * 7); b.glow(a[0], a[1], 1.5 * u, g * 1.6).glow(a[0], a[1], 0.5 * u, g * 2, b.W);
      const e = Math.min(1, s / 0.5); if (e < 1) b.hoop(u * (0.3 + 2 * (1 - (1 - e) ** 3)), undefined, a, u * 0.07 * (1 - e), 1.6 * (1 - e));
    }
  }
  const l = live.at(-1); if (l) { const g = Math.exp(-(now - l.t) * 9), a = at(l); b.glow(a[0], a[1], 1.1 * u, g * 0.9).star(a[0], a[1], 0.8 * u, g * 0.9); }
  b.k = k0;
}

/** 拎起来的那张：四边往外冒光，走到哪儿光就落在哪儿。box：卡的半宽半高（像素）；path：走过的地方，从现在的位置算 */
export function aura(b: Scene, box: [number, number], k: number, path: { x: number; y: number; t: number }[], now: number) {
  const { R } = b, w = box[0] / R, h = box[1] / R, u = 40 / R, k0 = b.k;
  b.k = 1;
  // 卡背后透出来的光：顺着长边排开
  const n = Math.max(1, Math.round(w / h)), beat = 0.86 + 0.14 * Math.sin(now * 5.4);
  for (let i = 0; i < n; i++) b.glow(((i + 0.5) / n * 2 - 1) * w * 0.86, 0, h + 1.5 * u, 0.85 * k * beat);
  b.bits({ n: 260, way: 'burst', life: 0.95, box: [w, h, 0.05], dir: [0, 1, 0], v: [0.3 * u, 2.4 * u], drag: 1.2, grav: -1.1 * u, turb: 0.7 * u, freq: 2, size: [0.03 * u, 0.12 * u], long: 0.9, br: 2.1 * k, tw: 0.5, seed: 71 })
    .bits({ n: 26, way: 'burst', life: 1.3, box: [w, h, 0.05], dir: [0, 1, 0], v: [0.2 * u, 1.4 * u], drag: 1, grav: -0.7 * u, spr: 'spark', size: [0.1 * u, 0.32 * u], spin: 3, tw: 0.8, br: 1.7 * k, seed: 72 });
  for (const p of path) {
    const s = now - p.t; if (s < 0 || s > 1) continue;
    const at: V3 = [p.x / R, -p.y / R, -0.1];
    b.bits({ n: 70, fixed: true, age: s, life: 0.95, at, box: [w * 0.92, h * 0.86, 0.05], v: [0.1 * u, 0.9 * u], drag: 1.4, grav: 0.5 * u, turb: 0.6 * u, size: [0.03 * u, 0.11 * u], br: 2, tw: 0.4, seed: (p.t * 5.3) % 50 }).glow(at[0], at[1], Math.max(w, h) * 0.8, 0.34 * Math.exp(-s * 4) * k);
  }
  b.k = k0;
}
