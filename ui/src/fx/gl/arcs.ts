// 电。不画粗锯齿：一根主干细得像头发丝，边走边分叉，打通的那一下最亮、闪两三下就灭；平时只有几缕电丝慢慢爬，电荷顺着它走。
// 都是先在这儿把路算好，再合成一条带子一次画完，所以分叉再多也不费力气。
import { clamp, mod, type Line, type Scene, type V3 } from './scene';
import { TAU } from '../kit';

const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const LINK = 5; // 对半拆几次：2^5 段

/** 从 a 打到 b 的一条路：对半拆，每拆一次就往旁边推一点，拆得越细推得越少 */
export function path(b: Scene, a: V3, z: V3, id: number, amp = 0.2, wob = 0): V3[] {
  let P: V3[] = [a, z], d = Math.hypot(z[0] - a[0], z[1] - a[1]) * amp, j = 0;
  const l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, nx = -(z[1] - a[1]) / l, ny = (z[0] - a[0]) / l;
  for (let k = 0; k < LINK; k++) {
    const Q: V3[] = [P[0]];
    for (let i = 1; i < P.length; i++) {
      j++;
      const r = (b.r(id * 131 + j, 3) - 0.5) * 2 + (wob ? Math.sin(b.t * (0.7 + b.r(id * 131 + j, 4) * 1.6) * wob + b.r(id * 131 + j, 5) * TAU) * 0.55 : 0), s = (b.r(id * 131 + j, 6) - 0.5) * 0.5, m = mix(P[i - 1], P[i], 0.5 + (b.r(id * 131 + j, 7) - 0.5) * 0.24);
      Q.push([m[0] + nx * r * d + ((P[i][0] - P[i - 1][0]) * s) * 0.3, m[1] + ny * r * d + ((P[i][1] - P[i - 1][1]) * s) * 0.3, m[2] + s * d * 0.6], P[i]);
    }
    P = Q; d *= 0.52;
  }
  return P;
}
/** 走到几成就截到几成 */
const cut = (P: V3[], g: number) => (g >= 1 ? P : P.slice(0, Math.max(2, Math.ceil(P.length * g))));

/** 一道闪电连同它的枝杈。g：打到几成了；k：多亮；fork：几根枝杈 */
export function tree(b: Scene, a: V3, z: V3, id: number, o: { g?: number; k?: number; amp?: number; fork?: number; w?: number; wob?: number } = {}): Line[] {
  const g = clamp(o.g ?? 1), k = o.k ?? 1, w = o.w ?? 0.05, P = path(b, a, z, id, o.amp ?? 0.2, o.wob), L: Line[] = [{ p: cut(P, g), k, w, fade: (f) => 0.72 + 0.28 * Math.sin(f * 9 + id) }], n = o.fork ?? 4, long = Math.hypot(z[0] - a[0], z[1] - a[1]);
  for (let i = 0; i < n; i++) {
    const at = 0.12 + 0.7 * ((i + b.r(id * 17 + i, 11)) / n);
    if (at > g) continue;
    const j = Math.min(P.length - 2, Math.round(at * (P.length - 1))), s = P[j], e = P[Math.min(P.length - 1, j + 3)], an = Math.atan2(e[1] - s[1], e[0] - s[0]) * 0.5 + Math.atan2(z[1] - a[1], z[0] - a[0]) * 0.5 + (b.r(id * 17 + i, 12) > 0.5 ? 1 : -1) * (0.35 + b.r(id * 17 + i, 13) * 0.6), len = long * (0.16 + 0.3 * b.r(id * 17 + i, 14)) * (1.1 - at * 0.6), to: V3 = [s[0] + Math.cos(an) * len, s[1] + Math.sin(an) * len, s[2] + (b.r(id * 17 + i, 15) - 0.5) * len], G = clamp((g - at) / 0.4), B = path(b, s, to, id * 17 + i + 900, 0.22, o.wob);
    L.push({ p: cut(B, G), k: k * 0.5, w: w * 0.7, fade: (f) => (1 - f * G) ** 0.8 });
    if (len > 0.35 && G > 0.5) { const m = B[Math.round(B.length * 0.45)], a2 = an + (b.r(id * 17 + i, 16) > 0.5 ? 1 : -1) * 0.7, l2 = len * 0.42; L.push({ p: cut(path(b, m, [m[0] + Math.cos(a2) * l2, m[1] + Math.sin(a2) * l2, m[2]], id * 17 + i + 1900, 0.24), clamp((G - 0.45) / 0.55)), k: k * 0.28, w: w * 0.5, fade: (f) => 1 - f }); }
  }
  return L;
}
/** 打通以后的亮度：猛地一亮，暗下去，又回闪两下 */
export const flash = (s: number, id = 0) => (s < 0 ? 0 : Math.exp(-s * 15) + 0.72 * +(s > 0.085) * Math.exp(-(s - 0.085) * 17) + 0.4 * +(s > 0.19 + 0.05 * (id % 3)) * Math.exp(-(s - 0.19 - 0.05 * (id % 3)) * 11));

/** 时不时啪地打一下。every：隔多久；ends：这一下从哪儿打到哪儿 */
export function snaps(b: Scene, n: number, every: number, ends: (id: number, i: number) => [V3, V3], o: { k?: number; fork?: number; amp?: number; w?: number; seed?: number } = {}): Line[] {
  const L: Line[] = [];
  for (let i = 0; i < n; i++) {
    const T = every * (0.8 + 0.5 * b.r(i, 21)), x = b.t / T + b.r(i, 22), c = Math.floor(x), s = (x - c) * T, id = (c * 7 + i * 101 + (o.seed || 0) * 13) % 4096;
    if (s > 0.62) continue;
    const go = 0.07, k = s < go ? 0.35 : flash(s - go, id);
    if (k < 0.02) continue;
    const [a, z] = ends(id, i);
    L.push(...tree(b, a, z, id, { g: s / go, k: k * (o.k ?? 1), amp: o.amp ?? 0.18, fork: o.fork ?? 4, w: o.w ?? 0.05 }));
    if (s >= go) L.push({ p: [[z[0] - 0.004, z[1], z[2]], [z[0] + 0.004, z[1], z[2]]], k: k * 1.4 * (o.k ?? 1), w: (o.w ?? 0.05) * 1.3 });
  }
  return L;
}
/** 慢慢爬的电丝：路不变、只轻轻晃，电荷一颗颗顺着走 */
export function creep(b: Scene, ends: [V3, V3][], o: { k?: number; amp?: number; w?: number; speed?: number; seed?: number } = {}): Line[] {
  return ends.map(([a, z], i) => { const id = 5000 + i * 7 + (o.seed || 0) * 31, sp = (o.speed ?? 0.55) * (0.7 + 0.6 * b.r(id, 31)), ph = b.r(id, 32), at = mod(b.t * sp + ph) * 1.3 - 0.15, at2 = mod(b.t * sp + ph + 0.5) * 1.3 - 0.15; return { p: path(b, a, z, id, o.amp ?? 0.16, 1), k: o.k ?? 0.6, w: o.w ?? 0.035, fade: (f: number) => (0.2 + 1.5 * Math.exp(-(((f - at) * 13) ** 2)) + 0.8 * Math.exp(-(((f - at2) * 15) ** 2))) * Math.sin(clamp(f, 0.02, 0.98) * Math.PI) ** 0.4 }; });
}
/** 往四面噼啪（蓄力、余电、别的招式要一点电的时候） */
export function crackle(b: Scene, o: { n?: number; r0?: number; r?: number; k?: number; fork?: number; every?: number; over?: boolean; seed?: number; at?: V3; w?: number } = {}) {
  const at = o.at || [0, 0, 0], r0 = o.r0 ?? 0.12, r = o.r ?? 1.2;
  return b.web(snaps(b, o.n ?? 4, o.every ?? 0.42, (id, i) => { const a = b.r(id, 41) * TAU, a2 = a + (b.r(id, 42) - 0.5) * 0.9, l = r * (0.65 + 0.45 * b.r(id, 43 + i)); return [[at[0] + Math.cos(a) * r0, at[1] + Math.sin(a) * r0, at[2]], [at[0] + Math.cos(a2) * l, at[1] + Math.sin(a2) * l, at[2] + (b.r(id, 44) - 0.5) * 0.6]]; }, { fork: o.fork ?? 4, seed: o.seed, w: o.w }), { k: o.k ?? 1, over: o.over });
}
/** 从天上劈到地上 */
export function fall(b: Scene, n: number, o: { k?: number; wide?: number; every?: number; fork?: number; seed?: number; over?: boolean } = {}) {
  return b.web(snaps(b, n, o.every ?? 0.4, (id) => { const x = (b.r(id, 51) - 0.5) * 2 * (o.wide ?? b.ex * 0.8); return [[x * 0.5, b.up + 0.1, 0], [x, -1 - 0.2 * b.r(id, 52), 0]]; }, { fork: o.fork ?? 7, amp: 0.15, w: 0.07, seed: o.seed }), { k: o.k ?? 1, over: o.over });
}

/** 尾巴有多蓬：根上细，越往后越蓬，尖上一下收圆 */
export const bush = (f: number) => (0.1 + 0.9 * Math.sin(clamp(f * 1.7) * 1.5708) ** 1.5) * clamp(1 - f ** 3) ** 0.75;
/** 光丝织的尾巴：一条由好几缕细丝拢成，根上收着、中间蓬开、尖上又收拢 */
export function plume(b: Scene, root: V3, ang: number, len: number, i: number, o: { wide?: number; hair?: number; q?: number; k?: number; curl?: number } = {}): { spine: V3[]; hairs: Line[] } {
  const N = 24, t = b.t, q = clamp(o.q ?? 1), spine: V3[] = [root], bend = o.curl ?? 1; let x = root[0], y = root[1], a = ang;
  const L = len * q;
  // 先往上拔，再往外甩，尖上又翘回来
  const side = clamp(Math.cos(ang) * 1.5, -1, 1) || 0, twist = (i % 2 ? 1 : -1) * (1 - Math.abs(side)) * 0.5;
  for (let j = 1; j <= N; j++) { const f = j / N; a = ang + (side + twist) * bend * (0.62 * (1 - f) ** 2 - 1.75 * f * (1 - f) + 1.35 * f ** 3) + Math.sin(t * 1.15 + i * 0.83 - f * 3.4) * 0.2 * f; x += Math.cos(a) * L / N; y += Math.sin(a) * L / N; spine.push([x, y, root[2] + Math.sin(f * 2.4 + i) * 0.18]); }
  const n = o.hair ?? 6, wide = (o.wide ?? 0.088) * len, hairs: Line[] = [];
  for (let h = 0; h < n; h++) {
    const s = n > 1 ? (h / (n - 1)) * 2 - 1 : 0, ph = b.r(i * 31 + h, 61) * TAU, tip = 0.86 + 0.14 * b.r(i * 31 + h, 62), sp = 0.24 + 0.2 * b.r(i * 31 + h, 63), at = mod(t * sp + b.r(i * 31 + h, 64)) * 1.4 - 0.2;
    const P = spine.map((p, j): V3 => { const f = j / N, e = spine[Math.min(N, j + 1)], c = spine[Math.max(0, j - 1)], l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, w = wide * bush(f) * (s * 0.9 + Math.sin(f * 6 + t * 1.3 + ph) * 0.2); return [p[0] - (e[1] - c[1]) / l * w, p[1] + (e[0] - c[0]) / l * w, p[2] + s * 0.05]; });
    hairs.push({ p: P.slice(0, Math.max(3, Math.round(P.length * tip))), k: (o.k ?? 1) * (0.62 - Math.abs(s) * 0.2), w: 0.02 * len, fade: (f) => (0.25 + 0.75 * f) * clamp(f * 5) * clamp((1 - f) * 4) * (0.34 + 1.3 * Math.exp(-(((f - at) * 6) ** 2))) });
  }
  return { spine, hairs };
}
