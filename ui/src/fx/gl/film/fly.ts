// 自由镜头：人站在哪儿、往哪儿看。以前只能把台子歪一歪，现在能贴着页面飞出去再飞回来
import type { Scene, V3 } from '../scene';
import { toQ } from './rig';
/** 低头几度（0 正对着页面，90 贴着页面平视前方）、转头、歪头；cam 越小镜头越广 */
export type Seat = { at: V3; tilt: number; yaw?: number; roll?: number; cam?: number };
export function fly(b: Scene, o: Seat) {
  const a = (o.tilt * Math.PI) / 180, y = ((o.yaw || 0) * Math.PI) / 180, r = ((o.roll || 0) * Math.PI) / 180, sa = Math.sin(a), ca = Math.cos(a), sy = Math.sin(y), cy = Math.cos(y), F: V3 = [-sy * sa, cy * sa, -ca], U0: V3 = [-sy * ca, cy * ca, sa], R0: V3 = [cy, sy, 0], c = Math.cos(r), s = Math.sin(r), R: V3 = [R0[0] * c + U0[0] * s, R0[1] * c + U0[1] * s, R0[2] * c + U0[2] * s], U: V3 = [U0[0] * c - R0[0] * s, U0[1] * c - R0[1] * s, U0[2] * c - R0[2] * s], C = o.at, cam = o.cam ?? 3.2, d = (v: V3) => v[0] * C[0] + v[1] * C[1] + v[2] * C[2];
  b.cam = cam; const m = new Float32Array([R[0], U[0], -F[0], R[1], U[1], -F[1], R[2], U[2], -F[2]]); (b as any).eye = { m, q: toQ(m), at: [-d(R), -d(U), d(F) + cam] }; return b;
}
/** 一串关键点，中间顺着弯过去（不过冲） */
export function track(s: number, K: number[][]): number[] {
  const n = K.length; if (s <= K[0][0]) return K[0].slice(1); if (s >= K[n - 1][0]) return K[n - 1].slice(1); let i = 0; while (s > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (s - a[0]) / h, o: number[] = [];
  const slope = (j: number, c: number) => { if (j <= 0 || j >= n - 1) return 0; const p = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), q = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); };
  for (let c = 1; c < a.length; c++) { const m0 = slope(i, c) * h, m1 = slope(i + 1, c) * h, u2 = u * u, u3 = u2 * u; o.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * m1); } return o;
}
/** 从 at 看着 to：算出该低头几度、转头几度 */
export function gaze(at: V3, to: V3, o: { roll?: number; cam?: number } = {}): Seat { const d = [to[0] - at[0], to[1] - at[1], to[2] - at[2]], l = Math.hypot(...d) || 1; return { at, tilt: (Math.acos(Math.max(-1, Math.min(1, -d[2] / l))) * 180) / Math.PI, yaw: Math.hypot(d[0], d[1]) < 1e-4 ? 0 : (Math.atan2(-d[0], d[1]) * 180) / Math.PI, ...o }; }
/** 接着 b.look 架好的机位往下飞：k=0 还在原处，k=1 到新地方（位置、看的点、镜头宽窄一起过去） */
export function glide(b: Scene, k: number, o: { at: V3; to: V3; roll?: number; cam?: number; /** 正对着页面看的时候，保证上头还是上头 */ up?: boolean }) {
  if (k <= 0) return b; const c0 = b.cam, P = b.un([0, 0, c0]) as V3, Q = b.un([0, 0, c0 - 1]) as V3, L = Math.hypot(o.to[0] - o.at[0], o.to[1] - o.at[1], o.to[2] - o.at[2]), T: V3 = [P[0] + (Q[0] - P[0]) * L, P[1] + (Q[1] - P[1]) * L, P[2] + (Q[2] - P[2]) * L], m = (a: number, c: number) => a + (c - a) * k; const g = gaze([m(P[0], o.at[0]), m(P[1], o.at[1]), m(P[2], o.at[2])], [m(T[0], o.to[0]), m(T[1], o.to[1]), m(T[2], o.to[2])], { roll: (o.roll || 0) * k, cam: m(c0, o.cam ?? c0) }); if (o.up) { const u = Math.max(0, Math.min(1, (g.tilt - 4) / 44)); g.roll = (g.roll || 0) - (g.yaw || 0) * (1 - u * u * (3 - 2 * u)); } return fly(b, g);
}
/** 镜头钻进线堆里的时候：贴脸的线剪掉、被挡住的线剪断 */
export function near<T extends { p: V3[]; k: number; fade?: (f: number) => number }>(b: Scene, L: T[], hid?: (p: V3) => boolean): T[] {
  const o: T[] = []; for (const l of L) { let run: V3[] = [], a = 0; const m = l.p.length, end = (i: number) => { if (run.length > 1) { const s0 = a / (m - 1), s1 = (i - 1) / (m - 1), Z = run.map((q) => b.cam - (b.E(q) as V3)[2]), f0 = l.fade; o.push({ ...l, p: run, fade: (f: number) => { const x = f * (Z.length - 1), j = Math.min(Z.length - 2, Math.floor(x)), z = Z[j] + (Z[j + 1] - Z[j]) * (x - j), k = Math.max(0, Math.min(1, (z - 0.16) / 0.5)); return k * k * (3 - 2 * k) * (f0 ? f0(s0 + (s1 - s0) * f) : 1); } }); } run = []; };
    for (let i = 0; i < m; i++) { const q = l.p[i], z = b.cam - (b.E(q) as V3)[2]; if (z < 0.16 || (hid && hid(q))) end(i); else { if (!run.length) a = i; run.push(q); } } end(m); } return o;
}
/** 站在 at 看着 to，页面的上头始终朝上（正对着页面看的时候不会打转）。roll 是歪头几度 */
export function stare(b: Scene, at: V3, to: V3, o: { roll?: number; cam?: number } = {}) {
  const l = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]) || 1, F: V3 = [(to[0] - at[0]) / l, (to[1] - at[1]) / l, (to[2] - at[2]) / l], n = Math.hypot(F[2], F[0]) || 1, r = ((o.roll || 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), R0: V3 = [-F[2] / n, 0, F[0] / n], U0: V3 = [R0[1] * F[2] - R0[2] * F[1], R0[2] * F[0] - R0[0] * F[2], R0[0] * F[1] - R0[1] * F[0]], R = [0, 1, 2].map((k) => R0[k] * c + U0[k] * s), U = [0, 1, 2].map((k) => U0[k] * c - R0[k] * s), d = (v: number[]) => v[0] * at[0] + v[1] * at[1] + v[2] * at[2], cam = o.cam ?? 2.13;
  b.cam = cam; const m = new Float32Array([R[0], U[0], -F[0], R[1], U[1], -F[1], R[2], U[2], -F[2]]); (b as any).eye = { m, q: toQ(m), at: [-d(R), -d(U), d(F as any) + cam] }; return b;
}
