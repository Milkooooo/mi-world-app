// 长鞭：手在画外，柄也在画外，你看得见的只有鞭身——从你身后、头顶上、身侧甩过来，近的地方有胳膊粗，梢上细得像根针。
// 甩法照真的来：手一停，那股劲儿从手里一路往梢上跑，鞭子是一个大弯滚着往前翻，梢最后到、也最快；到了，后半截整个拍在屏幕上。
import type { Grove } from '../flora';
import { tree } from '../arcs';
import type { Line, Scene, V3 } from '../scene';
import { track } from './fly';
import { cl, hash, mx, sm, unit, cross } from './cordkit';
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** 一鞭：t 抽中的时刻；wind 手往后扬到哪儿、鞭子朝哪儿飘；over 翻过来经过哪边；at 抽中时手在哪儿、朝哪儿使劲；after 抽完带到哪儿 */
export type Lash = { t: number; wind: [V3, V3]; over: V3; at: [V3, V3]; after: [V3, V3] };
/** 劲儿从手里跑到梢上要多久；抽中以后咬住多久 */
export const RUN = 0.165, BITE = 0.070, LONG = 4.9;
const late = (x: number) => RUN * (1 - (1 - x) ** 1.55);
/** 抽中那一瞬时间卡住一下，再追上来 */
export const bite = (s: number, L: Lash[]) => { let t = s; for (const l of L) if (s > l.t) t = s < l.t + BITE ? l.t : s - BITE * (1 - sm(s, l.t + BITE, l.t + BITE + 0.20)); return t; };
export type Reel = { hand: number[][]; dir: number[][] };
export function reel(L: Lash[], first: [number, V3, V3][], last: [number, V3, V3][]): Reel {
  const hand: number[][] = first.map(([t, h]) => [t, ...h]), dir: number[][] = first.map(([t, , d]) => [t, ...d]);
  for (const l of L) { const h = l.t - RUN; hand.push([h - 0.23, ...l.wind[0]], [h - 0.10, ...add(l.wind[0], sub(l.at[0], l.wind[0]), 0.28)], [h + 0.01, ...l.at[0]], [l.t + 0.02, ...l.at[0]], [l.t + 0.30, ...l.after[0]]); dir.push([h - 0.25, ...unit(l.wind[1])], [h - 0.10, ...unit(l.over)], [h, ...unit(l.at[1])], [l.t + 0.01, ...unit(l.at[1])], [l.t + 0.26, ...unit(l.after[1])]); }
  for (const [t, h, d] of last) { hand.push([t, ...h]); dir.push([t, ...d]); } return { hand, dir };
}
const N = 240;
/** 这一刻整条鞭子在哪儿（台上的坐标，页面在 z=0）。碰到页面就贴着走 */
export function lie(R: Reel, t: number, floor: number | ((x: number, y: number) => number) = 0.03): V3[] {
  const fl = typeof floor === 'number' ? () => floor : floor, P: V3[] = [], ds = LONG / N; let p = track(t, R.hand) as V3; for (let i = 0; i <= N; i++) { const x = i / N, d = unit(track(t - late(x), R.dir) as V3), w = 0.055 * x; P.push([p[0] + w * Math.sin(x * 13 - t * 9), p[1] + w * Math.cos(x * 11 - t * 8), Math.max(p[2], fl(p[0], p[1]))]); const f = fl(p[0], p[1]); /* 碰到页面：不往里钻，改成贴着走 */ const e = p[2] <= f && d[2] < 0 ? unit([d[0], d[1], 0.0]) : d; p = add(p, e, ds); if (p[2] < f) p = [p[0], p[1], f]; }
  return P;
}
/** 鞭身多粗 */
export const girth = (x: number) => (0.0275 * (1 - x) ** 1.15 + 0.0050) * (x > 0.985 ? (1 - x) / 0.015 : 1);
const GOLD: V3 = [1, 0.75, 0.34], PALE: V3 = [1, 0.88, 0.60], INK: V3 = [0.115, 0.070, 0.20];
/** 把鞭身画出来：暗紫的芯子，外头六股金丝左三右三交叉着编上去，一上一下地压；越往梢上编得越密 */
export function body(b: Scene, G: Grove, P: V3[], k = 1) {
  const cam = b.cam, D = P.map((p) => cam - (b.E(p) as V3)[2]), T = P.map((_, i) => unit(sub(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]))); let U = unit(cross(T[0], [0.3, 0.2, 1])); const Us: V3[] = []; for (const t of T) { const d = U[0] * t[0] + U[1] * t[1] + U[2] * t[2]; U = unit(add(U, t, -d)); Us.push(U); }
  const runs: [number, number][] = []; let a = -1; for (let i = 0; i <= N; i++) { const ok = D[i] > 0.10; if (ok && a < 0) a = i; if ((!ok || i === N) && a >= 0) { if (i - a > 4) runs.push([a, i - (ok ? 0 : 1)]); a = -1; } }
  const M = 4; for (const [i0, i1] of runs) { const m = (i1 - i0) * M, at = (j: number) => { const f = i0 + j / M, i = Math.min(N - 1, Math.floor(f)), u = f - i, q = P[Math.max(0, i - 1)], r = P[i], s = P[i + 1], v = P[Math.min(N, i + 2)], p = [0, 1, 2].map((c) => 0.5 * (2 * r[c] + (s[c] - q[c]) * u + (2 * q[c] - 5 * r[c] + 4 * s[c] - v[c]) * u * u + (3 * r[c] - q[c] - 3 * s[c] + v[c]) * u * u * u)) as V3, X = unit([mx(Us[i][0], Us[i + 1][0], u), mx(Us[i][1], Us[i + 1][1], u), mx(Us[i][2], Us[i + 1][2], u)]), t = T[i]; return { p, r: girth(f / N) * k, X, Y: cross(t, X), a: TWIST[Math.round((f / N) * 1000)] }; };
    const S = Array.from({ length: m + 1 }, (_, j) => at(j)); G.stem(S.filter((_, j) => j % M === 0 || j === m).map((e) => e.p), (f) => S[Math.round(f * m)].r * 0.80, { c: INK, metal: true, sides: 10, seed: 3 });
    for (let q = 0; q < 6; q++) { const dir = q < 3 ? 1 : -1, ph = (q % 3) * 2.0944 + (q < 3 ? 0 : 1.05); G.stem(S.map((e) => { const an = dir * e.a + ph, r = e.r * (0.83 + 0.13 * Math.cos(3 * e.a * 1 + (q % 3) * 3.1416 + (q < 3 ? 0 : 3.1416))); return add(add(e.p, e.X, Math.cos(an) * r), e.Y, Math.sin(an) * r); }), (f) => S[Math.round(f * m)].r * 0.385, { c: q % 3 === 1 ? PALE : GOLD, metal: true, sides: 5, seed: 11 + q }); } }
}
const TWIST = (() => { const L = [0]; for (let i = 1; i <= 1000; i++) L.push(L[i - 1] + (LONG / 1000) / (2.5 * Math.max(0.0065, girth(i / 1000)))); return L; })();
/** 电：不常驻。一小截一小截地跳——这儿噼一下，灭；那儿又蹦一下，落回鞭子上。busy 有多忙 */
export function hops(b: Scene, A: Line[], P: V3[], t: number, busy: number, only = 0) {
  const n = 7; for (let i = 0; i < n; i++) { const per = 0.105 + 0.035 * hash(i, 801), f = t / per + hash(i, 802), id = Math.floor(f), u = f - id; if (id * 7 + i <= 0 || hash(id, 810 + i) > busy || u > 0.62) continue; const j0 = Math.floor(mx(only, 0.92, hash(id, 820 + i)) * N), l = 8 + Math.floor(20 * hash(id, 830 + i) ** 1.4), a = P[Math.min(N, j0)], z = P[Math.min(N, j0 + l)], da = b.cam - (b.E(a) as V3)[2], dz = b.cam - (b.E(z) as V3)[2]; if (da < 0.30 || dz < 0.30) continue;
    const seed = id * 13 + i * 71 + (u > 0.3 ? 5 : 0), k = (u < 0.3 ? 1.5 : 1.0) * (1 - u / 0.62) ** 0.5, far = Math.hypot(z[0] - a[0], z[1] - a[1], z[2] - a[2]), an = hash(id, 840 + i) * 6.283, o = far * (0.28 + 0.35 * hash(id, 850 + i)), m: V3 = [(a[0] + z[0]) / 2 + Math.cos(an) * o, (a[1] + z[1]) / 2 + Math.sin(an) * o, Math.max(0.05, (a[2] + z[2]) / 2 + 0.4 * o)];
    A.push(...tree(b, a, m, seed, { g: 1, k, fork: 3, w: 0.017, amp: 0.30 }), ...tree(b, m, z, seed + 3, { g: 1, k: k * 0.9, fork: 2, w: 0.015, amp: 0.30 })); for (const p of [a, z]) { const v = b.see(p); b.star(v[0], v[1], 0.05 * Math.min(3, v[2]), 1.1 * k, [0.92, 0.84, 1]); } }
}
/** 一股劲儿顺着鞭子跑：x 跑到哪儿了（0 手里、1 梢上） */
export function surge(b: Scene, A: Line[], P: V3[], x: number, k: number, t: number) {
  if (x <= 0 || x >= 1.15 || k <= 0.02) return; const bt = Math.floor(t * 60), J = (i: number, q: number, c: number) => { const f = i / 5, n = Math.floor(f), u = f - n; return mx(hash(n * 3 + q * 41 + c * 7, bt), hash((n + 1) * 3 + q * 41 + c * 7, bt), u) - 0.5; }; for (let q = 0; q < 3; q++) { const i1 = Math.min(N, Math.round(x * N)), i0 = Math.max(0, i1 - 50 + q * 12), L: V3[] = []; for (let i = i0; i <= i1; i++) { const p = P[i]; if (b.cam - (b.E(p) as V3)[2] < 0.22) { if (L.length > 2) A.push({ p: L.splice(0), k, w: 0.02 }); L.length = 0; continue; } const r = girth(i / N) * [0.6, 2.6, 4.6][q]; L.push([p[0] + r * J(i, q, 1), p[1] + r * J(i, q, 2), p[2] + r * J(i, q, 3)]); } if (L.length > 2) A.push({ p: L, k: k * [1.3, 0.8, 0.45][q], w: [0.034, 0.012, 0.008][q], fade: (f: number) => f ** 1.6 }); }
}
void cl;
