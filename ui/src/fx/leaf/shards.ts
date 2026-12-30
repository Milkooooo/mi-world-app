// 怎么碎：从手指底下往外裂。先是几道长的直着窜出去，再一层层横着断，越靠近手指越碎，有长条、有尖角、有大块，没有两块一样。
import { rng } from '../../scene/gl';
import type { V2 } from './moves';

type Poly = V2[];
const areaOf = (p: Poly) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a) / 2; };
const midOf = (p: Poly): V2 => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
/** 沿着过 c、朝 a 的一条线劈成两半 */
function split(p: Poly, c: V2, a: number): Poly[] {
  const nx = -Math.sin(a), ny = Math.cos(a), d = p.map((q) => (q[0] - c[0]) * nx + (q[1] - c[1]) * ny), A: Poly = [], B: Poly = [];
  p.forEach((q, i) => { const j = (i + 1) % p.length, r = p[j]; if (d[i] >= 0) A.push(q); if (d[i] <= 0) B.push(q); if (d[i] * d[j] < 0) { const t = d[i] / (d[i] - d[j]), m: V2 = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; A.push(m); B.push(m); } });
  return [A, B].filter((x) => x.length > 2 && areaOf(x) > 4);
}
export function shatter(w: number, h: number, at: V2, seed: number, stone: boolean): Poly[] {
  const R = rng(Math.floor(seed * 1e6) + 7), x = w / 2 + 1, y = h / 2 + 1; let all: Poly[] = [[[-x, -y], [x, -y], [x, y], [-x, y]]];
  const n = stone ? 3 : 5, a0 = R() * 3;
  for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.7 * R()) / n) * Math.PI, c: V2 = [at[0] + (R() - 0.5) * (stone ? 80 : 14), at[1] + (R() - 0.5) * (stone ? 80 : 14)]; all = all.flatMap((p) => { const q = split(p, c, a); return q.length ? q : [p]; }); }
  const done: Poly[] = [], MAX = stone ? 90 : 170;
  while (all.length && all.length + done.length < MAX) {
    // 每回劈最大的那块（按离手指多远打折：近的碎，远的整）
    let bi = 0, best = -1; all.forEach((p, i) => { const m = midOf(p), d = Math.hypot(m[0] - at[0], m[1] - at[1]), L = p.reduce((M, q, k) => { const r = p[(k + 1) % p.length]; return Math.max(M, Math.hypot(r[0] - q[0], r[1] - q[1])); }, 0), v = (areaOf(p) * (L > 130 ? (L / 130) ** 2 : 1)) / (stone ? 1 : (70 + d) ** 0.75); if (v > best) { best = v; bi = i; } });
    const p = all.splice(bi, 1)[0], m = midOf(p), rad = Math.atan2(m[1] - at[1], m[0] - at[0]);
    let L = 0, la = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > L) { L = l; la = Math.atan2(r[1] - q[1], r[0] - q[0]); } });
    // 冰：多半横着断，偶尔顺着裂，留下长条；石头：冲着最长的那条边拦腰断
    const a = stone ? la + Math.PI / 2 + (R() - 0.5) * 0.9 : R() < 0.68 ? la + Math.PI / 2 + (R() - 0.5) * 1.5 : rad + (R() - 0.5) * 0.7, c: V2 = [m[0] + (R() - 0.5) * L * 0.34, m[1] + (R() - 0.5) * L * 0.34], q = split(p, c, a);
    if (q.length < 2) done.push(p); else all.push(...q);
  }
  return [...done, ...all];
}
/** 变成有厚度的小块：正面、磨出来的斜边、侧面、背面。先排正面，画影子的时候只画那一截 */
export function chunks(P: Poly[], seed: number, bevel: number): { data: Float32Array; top: number; n: number } {
  const R = rng(Math.floor(seed * 1e6) + 99), tops: number[] = [], rest: number[] = [];
  for (const p of P) {
    const c = midOf(p), e = [R(), R(), R(), R()], put = (L: number[], q: V2, z: number, f: number) => L.push(q[0], q[1], z, f, c[0], c[1], ...e);
    let rin = 1e9; p.forEach((q, i) => { const r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; rin = Math.min(rin, Math.abs((r[0] - q[0]) * (q[1] - c[1]) - (r[1] - q[1]) * (q[0] - c[0])) / l); });
    const k = 1 - Math.min(0.4, bevel / Math.max(1, rin)), In = p.map((q): V2 => [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]), n = p.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = p[i], b = p[j], A = In[i], B = In[j];
      put(tops, c, 0.5, 0); put(tops, A, 0.5, 0); put(tops, B, 0.5, 0);
      for (const [q, z] of [[A, 0.5], [a, 0.2], [B, 0.5], [B, 0.5], [a, 0.2], [b, 0.2]] as [V2, number][]) put(rest, q, z, 1);
      for (const [q, z] of [[a, 0.2], [a, -0.5], [b, 0.2], [b, 0.2], [a, -0.5], [b, -0.5]] as [V2, number][]) put(rest, q, z, 2);
      put(rest, c, -0.5, 3); put(rest, a, -0.5, 3); put(rest, b, -0.5, 3);
    }
  }
  const data = new Float32Array(tops.length + rest.length); data.set(tops); data.set(rest, tops.length);
  return { data, top: tops.length / 10, n: data.length / 10 };
}
