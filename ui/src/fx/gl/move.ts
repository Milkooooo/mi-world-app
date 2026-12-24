// 动作和镜头。一个动作就是几个关键姿势，中间怎么走交给这里：往后收一下、甩出去、冲过头、再晃回来。
// 姿势用“尖朝哪儿”来写，不用三个转角：尖朝着镜头的时候，近的那头自然就大，远的那头自然就小。
import { TAU } from '../kit';
import type { Q4 } from './real';
import { clamp, seg, type Pt3, type Scene, type Shot, type V3 } from './scene';

/** io 慢起慢停；in 越来越快；out 冲过去再刹住；whip 先往后缩一口气，再猛地甩到；over 冲过头再晃两下才停；lin 匀速 */
export type Ease = 'io' | 'in' | 'out' | 'whip' | 'over' | 'lin';
export const ease = (e: Ease, x: number): number => {
  if (x <= 0) return 0; if (x >= 1) return 1;
  switch (e) {
    case 'in': return x * x * x * (0.6 + 0.4 * x); case 'out': return 1 - (1 - x) ** 3.4; case 'lin': return x;
    case 'whip': return x < 0.34 ? -0.13 * Math.sin((x / 0.34) * Math.PI * 0.5) ** 2 : -0.13 + 1.13 * (1 - (1 - (x - 0.34) / 0.66) ** 3.2);
    case 'over': return 1 - Math.exp(-5.6 * x) * Math.cos(9.4 * x) * (1 - x);
    default: return x * x * (3 - 2 * x);
  }
};
export type Key = [t: number, v: number[], e?: Ease];
/** 走到 p 的时候是多少：每一格写“几时到、到哪儿、怎么走过来的” */
export function run(p: number, K: Key[]): number[] {
  let i = 1; while (i < K.length && p > K[i][0]) i++; if (i >= K.length) return K[K.length - 1][1]; if (p <= K[0][0]) return K[0][1];
  const a = K[i - 1], c = K[i], x = ease(c[2] || 'io', (p - a[0]) / (c[0] - a[0] || 1e-6)); return c[1].map((v, j) => a[1][j] + (v - a[1][j]) * x);
}
export const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 尖朝着 d，再绕着自己转 roll。roll 是 0 的时候，正面尽量朝着人 */
export function point(d: V3, roll = 0): Float32Array {
  const y = norm(d), z0: V3 = Math.abs(y[2]) > 0.985 ? [0, -Math.sign(y[2]), 0.05] : [0, 0, 1], x0 = norm(cross(y, z0)), z = cross(x0, y), c = Math.cos(roll), s = Math.sin(roll);
  return new Float32Array([x0[0] * c - z[0] * s, x0[1] * c - z[1] * s, x0[2] * c - z[2] * s, y[0], y[1], y[2], x0[0] * s + z[0] * c, x0[1] * s + z[1] * c, x0[2] * s + z[2] * c]);
}
/** 朝向换个写法（立体件用） */
export function quatOf(m: ArrayLike<number>): Q4 {
  const a = m[0], b = m[4], c = m[8], t = a + b + c; let q: Q4;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m[5] - m[7]) / s, (m[6] - m[2]) / s, (m[1] - m[3]) / s, s / 4]; }
  else if (a > b && a > c) { const s = Math.sqrt(1 + a - b - c) * 2; q = [s / 4, (m[3] + m[1]) / s, (m[6] + m[2]) / s, (m[5] - m[7]) / s]; }
  else if (b > c) { const s = Math.sqrt(1 + b - a - c) * 2; q = [(m[3] + m[1]) / s, s / 4, (m[7] + m[5]) / s, (m[6] - m[2]) / s]; }
  else { const s = Math.sqrt(1 + c - a - b) * 2; q = [(m[6] + m[2]) / s, (m[7] + m[5]) / s, s / 4, (m[1] - m[3]) / s]; }
  return q;
}
/** 一把兵器的姿势：握在哪儿、尖朝哪儿、绕自己转多少、多大 */
export type Pose = { at: V3; d: V3; roll: number; size: number; m: Float32Array };
/** 关键姿势写成 [x, y, z, 尖朝 x, y, z, 转多少, 多大] */
export function pose(p: number, K: Key[]): Pose { const v = run(p, K), d = norm([v[3], v[4], v[5]]); return { at: [v[0], v[1], v[2]], d, roll: v[6], size: v[7], m: point(d, v[6]) }; }
/** 沿着兵器走 u（往尖上），再往旁边 v */
export const upon = (o: Pose, u: number, v = 0, w = 0): V3 => { const { m, at } = o; return [at[0] + m[3] * u + m[0] * v + m[6] * w, at[1] + m[4] * u + m[1] * v + m[7] * w, at[2] + m[5] * u + m[2] * v + m[8] * w]; };

/** 挥得快就自己拖出影来：拿这一刻和前一小会儿的姿势一比，就知道往哪儿拖、转了多少。reach：握的那头到尖有多长 */
export function swish(b: Scene, F: (p: number) => Pose, p: number, dp: number, reach = 1): { smear?: { at: V3; ang: number; grow: number; mv: [number, number] } } {
  const n = F(p), o = F(p - dp), a1 = b.see(n.at), b1 = b.see(upon(n, reach * n.size)), a0 = b.see(o.at), b0 = b.see(upon(o, reach * o.size)), u = [b1[0] - a1[0], b1[1] - a1[1]], v = [b0[0] - a0[0], b0[1] - a0[1]], l1 = Math.hypot(u[0], u[1]), l0 = Math.hypot(v[0], v[1]) || 1e-3;
  let ang = Math.atan2(u[1], u[0]) - Math.atan2(v[1], v[0]); ang -= TAU * Math.round(ang / TAU); const short = clamp(Math.min(l0, l1) / 0.35), mv: [number, number] = [a0[0] - a1[0], a0[1] - a1[1]], M = Math.hypot(mv[0], mv[1]), cap = M > 0.7 ? 0.7 / M : 1; ang = clamp(ang * short, -0.55, 0.55);
  return M + Math.abs(ang) * l1 < 0.035 ? {} : { smear: { at: a0, ang, grow: clamp((1 - l1 / l0) * short, -0.45, 0.45), mv: [mv[0] * cap, mv[1] * cap] } };
}
/** 机位的关键格：[左右转, 上下转, 歪, 横挪, 竖挪, 凑近, 镜头多广] */
export function camera(b: Scene, p: number, K: Key[], o: { piv?: V3; /** 拿着机器的手有点晃 */ hand?: number } = {}) {
  const v = run(p, K), t = b.t, h = (o.hand ?? 0) * clamp(Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) + Math.abs(v[5]), 0, 1), s: Shot = { yaw: v[0] + 0.02 * h * Math.sin(t * 1.7), pitch: v[1] + 0.016 * h * Math.sin(t * 2.3 + 1), roll: v[2] + 0.01 * h * Math.sin(t * 1.3 + 2), x: v[3], y: v[4], z: v[5], wide: v[6] ?? 1, piv: o.piv };
  return b.look(s);
}
export const HOME = [0, 0, 0, 0, 0, 0, 1];

/** 刀光：刃扫过去的那一整片，近的地方宽、远的地方窄。F(u) 给出那一刻刃的根和尖，u 从 0（刚扫过的尾巴）到 1（刃现在在的地方） */
export function sail(b: Scene, F: (u: number) => [V3, V3], o: { k: number; n?: number; a?: V3; w?: V3; mat?: number; over?: boolean; seed?: number; fade?: (u: number) => number }) {
  if (o.k <= 0.01) return; const n = o.n ?? 26, A: Pt3[] = [], B: Pt3[] = []; for (let i = 0; i < n; i++) { const [p, q] = F(i / (n - 1)); A.push(p); B.push(q); }
  b.sail(A, B, { k: o.k, mat: o.mat ?? 18, a: o.a, w: o.w, over: o.over ?? true, seed: o.seed, fade: o.fade ?? ((u) => u ** 1.6) });
}
/** 从远处冲着镜头来的一根根速度线：真的有远近，所以看着是往四面散开的。at 是从哪儿冒出来的 */
export function rush(b: Scene, k: number, o: { n?: number; at?: V3; r?: [number, number]; v?: number; long?: number; c?: V3; w?: number; seed?: number; from?: number } = {}) {
  if (k <= 0.02) return; const n = Math.round((o.n ?? 46) * (0.5 + 0.5 * Math.min(1, b.dense))), at = o.at || [0, 0, 0], r = o.r || [0.5, 2.4], v = o.v ?? 9, far = o.from ?? -5, near = b.cam + 0.4, L = o.long ?? 1.5, sd = (o.seed || 0) * 97, all: { p: V3[]; k: number; w: number; fade: (f: number) => number }[] = [];
  for (let i = 0; i < n; i++) { const a = b.r(i + sd, 501) * TAU, q = r[0] + (r[1] - r[0]) * Math.sqrt(b.r(i + sd, 502)), span = near - far + L, z = far + ((b.t * v * (0.7 + 0.6 * b.r(i + sd, 503)) + b.r(i + sd, 504) * span) % span), x = at[0] + Math.cos(a) * q, y = at[1] + Math.sin(a) * q * 1.3, z0 = Math.min(z, near - 0.7), z1 = z - L * (0.6 + 0.8 * b.r(i + sd, 505)); if (z0 - z1 < 0.05) continue; all.push({ p: [[x, y, z1], [x, y, (z0 + z1) / 2], [x, y, z0]], k: k * (0.35 + 0.65 * b.r(i + sd, 506)) * seg(z, far, far + 1.4), w: (o.w ?? 0.012) * (0.5 + b.r(i + sd, 507)), fade: (f) => f }); }
  // 短开场只在海报那一块演：别让光丝一路划到底下的字上去
  if (!b.plan) for (const l of all) { const y = l.p.map((q) => seg(b.see(q)[1], -1.5, -0.7)); l.fade = (f) => f * y[Math.round(f * 2)]; }
  b.web(all, { a: o.c, b: o.c, w: [1, 1, 1], over: true, len: 0.2 });
}
/** 撞上去之后的余震：幅度 1，一下比一下轻 */
export const ring = (s: number, hz = 5, die = 5) => (s <= 0 ? 0 : Math.sin(s * hz * TAU) * Math.exp(-s * die));
/** 眼睛先看清冲过来的是什么：撞上前后几帧时间走得慢，两头走得快。给一个 p，换成动作该在的 p */
export const linger = (p: number, at: number, r: number, k = 0.55) => { const x = (p - at) / r; return x <= -1 || x >= 1 ? p : at + r * Math.sign(x) * (Math.abs(x) * (1 - k) + k * Math.abs(x) ** 2.6); };
/** 越靠近镜头越虚：离镜头多近开始虚，返回虚几个点 */
export const near = (b: Scene, z: number, o = 0.62) => clamp((b.E([0, 0, z])[2] / b.cam - o) * 26, 0, 14);
