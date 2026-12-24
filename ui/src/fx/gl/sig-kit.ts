// 专属大招共用的几样：主人站在哪儿、页面上哪些框能用、手指带出来的火星。
import type { Cast } from './direct';
import { clamp, seg, type Box, type Plan, type Scene, type V3 } from './scene';

export type Play = {
  /** 整套大招，p 从 0 到 1 */ cast: (b: Scene, p: number, x: Cast) => void;
  /** 打开档案时的入场：短，只在海报那一块 */ lite: (b: Scene, p: number, x: Cast) => void;
  /** 平时飘在卡上的样子 */ idle?: (b: Scene, x: Cast, k: number) => void;
};
/** 主人的脸大概在哪儿、多大：有海报就站在海报里，没有就站在画面当中 */
export function stand(b: Scene): { x: number; y: number; r: number; at: V3; hero: Box | null } {
  const q = b.plan?.hero, big = q && q[2] > b.w * 0.5 && q[1] < b.h * 0.6 && q[1] + q[3] > 80 ? q : null;
  if (!big) return { x: 0, y: 0.25, r: 1, at: [0, 0.25, 0], hero: null };
  const a = b.on(b.w / 2, Math.max(70, big[1] + big[3] * 0.4)); return { x: a[0], y: a[1], r: Math.min(1, (big[3] * 0.5) / b.R + 0.1), at: a, hero: big };
}
/** 页面上看得清的框，从下往上排。hero 单独拿出来 */
export function frames(P: Plan | null, o: { min?: number; hero?: boolean; max?: number } = {}): Box[] {
  if (!P) return [];
  const min = o.min ?? 22, L = P.blocks.filter((q) => q !== P.hero && q[2] >= min && q[3] >= Math.min(min, 20) && q[2] * q[3] < P.w * P.h * 0.72 && q[1] < P.h - 6 && q[1] + q[3] > 6 && (!P.hero || !same(q, P.hero)));
  L.sort((a, b) => b[1] + b[3] / 2 - (a[1] + a[3] / 2) || a[0] - b[0]);
  return (o.max && L.length > o.max ? L.filter((_, i) => i % Math.ceil(L.length / o.max!) === 0) : L).concat(o.hero && P.hero ? [P.hero] : []);
}
const same = (a: Box, b: Box) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]) < 12;
export const mid = (q: Box): [number, number] => [q[0] + q[2] / 2, q[1] + q[3] / 2];
/** 框边上离 (x, y) 最近的一点 */
export function edgeAt(q: Box, x: number, y: number): [number, number] {
  const a = clamp(x, q[0], q[0] + q[2]), c = clamp(y, q[1], q[1] + q[3]);
  if (a !== x || c !== y) return [a, c];
  const d = [x - q[0], q[0] + q[2] - x, y - q[1], q[1] + q[3] - y], m = Math.min(...d);
  return m === d[0] ? [q[0], y] : m === d[1] ? [q[0] + q[2], y] : m === d[2] ? [x, q[1]] : [x, q[1] + q[3]];
}
/** 手指在哪一块上（像素） */
export const under = (L: Box[], x: number, y: number, pad = 14) => L.find((q) => x > q[0] - pad && x < q[0] + q[2] + pad && y > q[1] - pad && y < q[1] + q[3] + pad);
/** 手指划过的路：一串小火星，颜色跟着主人 */
export function trail(b: Scene, o: { c?: [V3, V3, V3]; k?: number; spr?: 'spark' | 'snow' | 'leaf' | 'ember' } = {}) {
  const L = b.touch; if (!L.length) return; const k = o.k ?? 1;
  for (let i = 0; i < L.length; i += 2) { const p = L[i]; if (p.s < 0.9) b.bits({ n: 16, fixed: true, age: p.s, life: 0.85, raw: true, at: [p.x, p.y, 0.1], v: [0.1, 0.9], drag: 3, grav: 0.4, size: [0.008, 0.024], br: 1.8 * k, long: 0.8, seed: i * 1.7, c: o.c, spr: o.spr, over: true }); }
  const l = L[L.length - 1], g = Math.exp(-l.s * 7); b.glow(l.x, l.y, 0.34, 0.8 * g * k, o.c?.[1] || b.A).glow(l.x, l.y, 0.1, 1.2 * g * k, b.W);
}
/** 像旧日光灯：闪两下才稳 */
export const flick = (e: number, id: number) => (e <= 0 ? 0 : e >= 1 ? 1 : e < 0.12 ? 0.75 : e < 0.22 ? 0.1 : e < 0.36 ? 0.9 : e < 0.44 + 0.1 * ((id * 7) % 3) ? 0.22 : 0.86 + 0.14 * seg(e, 0.6, 1));
