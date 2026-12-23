// 页面上真的那些框当道具使：掀起来、歪下去、描亮、当落脚点。十个人都从这儿拿。
import type { Box, Slab } from './page';
import { clamp, turn, type Line, type Scene, type V3 } from './scene';
import { edgeAt, frames, mid } from './sig-kit';

/** 能当道具的框，从下往上排，太小的不要 */
export const boxes = (b: Scene, max = 14, w = 30, h = 16) => frames(b.plan, { max }).filter((q) => q[2] > w && q[3] > h);
/** 最大的那一块是第几个 */
export const biggest = (L: Box[]) => L.reduce((m, q, i) => (q[2] * q[3] > (L[m] ? L[m][2] * L[m][3] : 0) ? i : m), 0);
/** 一块框有多大（占屏幕几成，0…1）：大的掀得慢、歪得少 */
export const heft = (b: Scene, q: Box) => clamp((q[2] * q[3]) / (b.w * b.h * 0.16), 0.25, 1);
export type Lift = { /** 掀起来几成，0 就是好好躺着 */ e: number; rx?: number; ry?: number; rz?: number; /** 另外挪多少 */ at?: V3; /** 离开页面多高 */ up?: number; /** 底下的坑有多黑，不给就跟着 e 走 */ pit?: number; /** 坑里亮几成 */ hot?: number; shade?: number; thick?: number; lit?: number; mat?: number; em?: number; blur?: number; k?: number; size?: number; dis?: number; shape?: Slab['shape']; /** 底下的坑跟着页面挪到哪儿（页面自己被切开的时候） */ base?: V3 };
/** 把框一块块掀起来：每块底下留一个坑、投一片影子。f 给出这一块此刻的样子，null 就是没动 */
export function lift(b: Scene, L: Box[], f: (q: Box, i: number, c: [number, number]) => Lift | null | undefined): Slab[] {
  const low: Slab[] = [], top: Slab[] = [];
  L.forEach((q, i) => {
    const s = f(q, i, mid(q)); if (!s) return; const { e } = s, pit = s.pit ?? Math.min(1, Math.abs(e) * 9); if (Math.abs(e) < 0.004 && pit < 0.004) return; const at = s.at || [0, 0, 0], up = s.up ?? 0.16, z = at[2] + up * e;
    low.push({ box: q, shape: 2, at: s.base, k: pit, em: s.hot || 0 }); if ((s.shade ?? 0.9) > 0) low.push({ box: q, shape: 3, at: [at[0] + 0.12 * z, at[1] - 0.2 * z, 0], k: (s.shade ?? 0.9) * Math.min(1, Math.abs(z) * 14) * (s.k ?? 1) * clamp(1.5 - z) });
    top.push({ box: q, at: [at[0], at[1], z], m: turn((s.rx || 0) * e, (s.ry || 0) * e, (s.rz || 0) * e), thick: s.thick ?? 4 + 7 * heft(b, q), lit: s.lit ?? 1.2, mat: s.mat, em: s.em, blur: s.blur, k: s.k, size: s.size ?? 1, dis: s.dis, shape: s.shape });
  });
  return [...low, ...top.sort((u, v) => (u.at![2] || 0) - (v.at![2] || 0))];
}
/** 框边亮起来：每块多亮、走到几成（从 from 那儿往两头走） */
export function rims(b: Scene, L: { q: Box; k: number; g?: number; from?: [number, number] | null; w?: number; pad?: number }[], o: { a?: V3; b?: V3; w?: V3 } = {}) {
  const R: Line[] = []; for (const l of L) if (l.k > 0.01 && (l.g ?? 1) > 0.01) for (const p of b.rim(l.q, l.from ?? null, l.g ?? 1, l.pad ?? 0)) R.push({ p, k: l.k, w: l.w ?? 0.03 }); if (R.length) b.web(R, { a: o.a || b.A, b: o.b || b.A, w: o.w || b.W });
}
/** 屏幕上的一点，抬到离页面 z 高的地方，看着还在原处 */
export const above = (b: Scene, x: number, y: number, z: number): V3 => { const p = b.on(x, y), k = (3.2 - z) / 3.2; return [p[0] * k, p[1] * k, z]; };
/** 离 (x, y) 最近的框边，太远就用原来那一点；离屏幕边至少留 pad */
export function perch(b: Scene, L: Box[], x: number, y: number, far = 130, pad = 34): [number, number] {
  let o: [number, number] = [x, y], d = far; for (const q of L) { const e = edgeAt(q, x, y), v = Math.hypot(e[0] - x, (e[1] - y) * 0.8); if (v < d) { d = v; o = [clamp(e[0], pad, b.w - pad), clamp(e[1], 60, b.h - 70)]; } } return o;
}
