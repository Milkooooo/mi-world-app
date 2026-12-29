// 电走的街道：照着眼前这一页的框现找。先看哪儿有横着的缝（三条），把页面分成四排；哪一排里头是左右两块，中间也开一条巷子。
// 三鞭各抽出一条路、几条死胡同，都是先在一张标准页面上编好的，再照真的缝拉一拉，所以换哪一页都走在缝里。
import type { Scene } from '../scene';
import { cl, mx, type P2 } from './sheet';
export type Rect = [l: number, b: number, r: number, t: number];
export type Net = { P: P2[]; L: number[]; all: number };
export const net = (P: P2[]): Net => { const L = [0]; for (let j = 1; j < P.length; j++) L.push(L[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); return { P, L, all: L[L.length - 1] }; };
export const along = (n: Net, d: number): P2 => { let j = 1; while (j < n.L.length - 1 && n.L[j] < d) j++; const f = cl((d - n.L[j - 1]) / (n.L[j] - n.L[j - 1])); return [mx(n.P[j - 1][0], n.P[j][0], f), mx(n.P[j - 1][1], n.P[j][1], f)]; };
/** 标准页面：三条横缝在哪儿、半宽多少 */
const REF = [-1.23, -0.515, 0.43], HALF = 1.13;
/** 抽到的那一点出发，拐着直角找过去；后三段是合闸那一下自己接成一圈的 */
const WIRE: P2[][] = [[[-0.86, 0.08], [-0.86, 0.36], [-0.62, 0.52], [0.30, 0.52], [0.46, 0.68], [0.46, 0.98], [0.10, 1.34], [0.10, 1.80], [-0.52, 1.80]], [[0.80, 1.00], [0.98, 0.82], [0.98, -0.24], [0.80, -0.42], [0.62, -0.42], [0.46, -0.30], [-0.30, -0.30], [-0.46, -0.42], [-0.46, -0.74]], [[-0.62, -1.50], [-0.62, -1.22], [-0.46, -1.08], [0.24, -1.08], [0.40, -1.24], [0.40, -1.62], [0.84, -1.62], [0.84, -1.90]],
  [[-0.46, -0.74], [-0.72, -0.48], [-0.86, -0.34], [-0.86, 0.08]], [[0.84, -1.62], [0.84, -1.24], [0.62, -1.02], [0.62, -0.42]], [[-0.86, 0.36], [-1.04, 0.54], [-1.04, 1.62], [-0.86, 1.80], [-0.52, 1.80]]];
/** 找错了的死路，窜一下就灭：从哪条路、走到几成的地方岔出去 */
const DEAD: [number, number, P2[]][] = [[0, 0.16, [[-0.86, 0.22], [-1.06, 0.40], [-1.06, 0.92], [-0.86, 1.12]]], [0, 0.45, [[-0.16, 0.52], [-0.16, 0.30], [0.10, 0.04], [0.72, 0.04]]], [1, 0.50, [[0.62, -0.56], [0.92, -0.86], [0.92, -1.10]]], [1, 0.74, [[-0.10, -0.30], [-0.10, -0.04], [-0.42, 0.10]]], [2, 0.18, [[-0.62, -1.36], [-0.94, -1.62], [-0.94, -2.00]]], [2, 0.50, [[0.02, -1.08], [0.02, -0.80], [0.30, -0.66]]]];
export type Streets = { /** 一块块框，从上往下 */ box: Rect[]; nets: Net[]; fork: { i: number; u: number; n: Net }[]; /** 追着电跑的那一圈 */ run: Net; way: (d: number) => P2; turn: number[]; /** 跑到哪儿碰上哪一块 */ met: number[]; /** 每块几时跳灯（秒）、亮回来慢多少 */ lamp: number[]; off: number[]; /** 半宽 */ X: number };
let last: { k: string; s: Streets } | null = null;
export function streets(b: Scene): Streets {
  const P = b.plan, key = [b.w, b.h, P?.blocks.length, P?.lines.length, ...(P?.blocks.slice(0, 12).flat() || []), ...(P?.hero || [])].map((v) => Math.round(Number(v) || 0)).join(); if (last?.k === key) return last.s;
  const X = Math.min(1.9, Math.max(0.7, b.ex - 0.12)), up = b.up, dn = -b.down, box = (q: readonly number[]): Rect => [(q[0] - b.cx) / b.R, (b.cy - q[1] - q[3]) / b.R, (q[0] + q[2] - b.cx) / b.R, (b.cy - q[1]) / b.R], S = P ? [...P.blocks, ...P.lines, ...(P.hero ? [P.hero] : [])].filter((q) => q[2] > 12 && q[3] > 5 && q[3] < b.h * 0.7 && q[1] < b.h && q[1] + q[3] > 0).map(box) : [];
  // 横着的缝：从下往上扫，没有东西的地方
  const C: [y: number, wide: number][] = REF.map((y) => [y * (up / 2.77), 0]); { const E = S.map((q) => [q[1], q[3]]).sort((a, c) => a[0] - c[0]); let top = dn; for (const [a, c] of E) { if (a > top + 0.012 && top > dn + 0.2) C.push([(a + top) / 2, a - top]); top = Math.max(top, c); } }
  C.sort((a, c) => a[0] - c[0]); let best = -99, G = REF.map((y) => y * (up / 2.77)), W = [0, 0, 0]; const n = C.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) { const y = [C[i], C[j], C[k]], H = [y[0][0] - dn, y[1][0] - y[0][0], y[2][0] - y[1][0], up - y[2][0]]; if (Math.min(H[1], H[2]) < 0.48 || H[0] < 0.62 || H[3] < 1.0) continue; const s = y.reduce((a, q, m) => a + 5 * Math.min(0.12, q[1]) - 0.55 * Math.abs(q[0] - REF[m] * (up / 2.77)), 0); if (s > best) { best = s; G = y.map((q) => q[0]); W = y.map((q) => q[1]); } }
  // 四排：最上头那排顶天，最底下那排落地；有左右两块的，中间开一条巷子
  const g = W.map((w) => Math.max(0.045, Math.min(0.09, w / 2))), rows: [number, number][] = [[G[2] + g[2], up], [G[1] + g[1], G[2] - g[2]], [G[0] + g[0], G[1] - g[1]], [Math.max(dn, G[0] - 1.6), G[0] - g[0]]], B: Rect[] = [], mids: (number | null)[] = [];
  const lane = ([lo, hi]: [number, number]): number | null => { const Q = S.filter((q) => Math.min(q[3], hi) - Math.max(q[1], lo) > 0.5 * (hi - lo)).sort((a, c) => a[0] - c[0]); let r = -9; for (const q of Q) { if (r > -9 && q[0] > r + 0.01 && (q[0] + r) / 2 > -0.5 * X && (q[0] + r) / 2 < 0.5 * X) return (q[0] + r) / 2; r = Math.max(r, q[2]); } return null; };
  rows.forEach(([lo, hi], i) => { const m = i === 1 || i === 2 ? lane([lo, hi]) : null; mids.push(m); const e = i ? X : b.ex; if (m === null) B.push([-e, lo, e, hi]); else B.push([-e, lo, m - 0.04, hi], [m + 0.04, lo, e, hi]); });
  if (B.length === 6) { const i = 1; B.splice(i, 2, [B[i][0], B[i][1], B[i + 1][2], B[i][3]]); mids[1] = null; } // 巷子只要一条
  // 编好的路照真的缝拉一拉
  const K = [[-2.77, dn], ...REF.map((y, i) => [y, G[i]]), [2.77, up]], ky = (y: number) => { let i = 1; while (i < K.length - 1 && y > K[i][0]) i++; const [a, c] = [K[i - 1], K[i]]; return mx(a[1], c[1], (y - a[0]) / (c[0] - a[0])); }, bend = (L: P2[]): P2[] => L.map(([x, y]) => [(x * X) / HALF, ky(y)]);
  // 跑一圈：从右下角的路边出发，横着穿过一条缝，再从巷子或者另一侧的路边上去，一排一排往上
  const m = X - 0.07, L: P2[] = [[m, G[0] - 0.19], [m, G[0]]]; let x = m; [2, 1, 0].forEach((r, i) => { const mid = mids[r], nx = mid ?? (Math.abs(x) < 0.5 * X ? m : -x); L.push([nx, G[i]]); if (i < 2) L.push([nx, G[i + 1]]); x = nx; }); L.push([x, G[2] + 1.87], [x, G[2] + 3.17]);
  const run = net(L), way = (d: number): P2 => { let a = 0, c = 0; for (let i = -3; i <= 3; i++) { const p = along(run, Math.max(0, Math.min(run.all, d + i * 0.036))); a += p[0]; c += p[1]; } return [a / 7, c / 7]; };
  const met = B.map((q, i) => { let at = run.all; for (let d = 0; d < run.all; d += 0.04) { const p = along(run, d), e = Math.hypot(Math.max(q[0] + 0.18 - p[0], 0, p[0] - q[2] + 0.18), Math.max(q[1] - p[1], 0, p[1] - q[3])); if (e < 0.16) { at = d; break; } } return at + (i ? 0.15 : 0.5); });
  const s: Streets = { box: B, nets: WIRE.map((q) => net(bend(q))), fork: DEAD.map(([i, u, q]) => ({ i, u, n: net(bend(q)) })), run, way, turn: run.L.slice(1, -2), met, lamp: B.map((_, i) => (i ? 0.12 + (0.28 * (i - 1)) / Math.max(1, B.length - 2) : 0.5)), off: B.map((_, i) => [0, 0.03, -0.02, 0.05, 0.015][i % 5]), X };
  last = { k: key, s }; return s;
}
