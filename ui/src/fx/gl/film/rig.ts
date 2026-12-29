// 摆兵器：身上哪一点放在哪儿、身上哪个方向朝哪儿；几个姿势之间转着过去。
import type { Part } from '../lab';
import type { Scene, V3 } from '../scene';
import { cl, cross, muls, unit } from './sheet';
export type Q4 = [number, number, number, number];
const frame = (a: V3, b: V3): [V3, V3, V3] => { const X = unit(a), Z = unit(cross(X, b)), Y = cross(Z, X); return [X, Y, Z]; };
/** 把身上的 a 转到 A，b 尽量朝 B */
export const turnTo = (a: V3, b: V3, A: V3, B: V3): Float32Array => { const p = frame(a, b), q = frame(A, B), m = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = q[0][r] * p[0][c] + q[1][r] * p[1][c] + q[2][r] * p[2][c]; return m; };
/** 一把片状的兵器朝 A 指着：怎么拧才能让它的面尽量对着人（背朝 up 那边） */
export const flat = (A: V3, up: V3 = [0, 1, 0]): V3 => { const a = unit(A), n = unit([-a[2] * a[0], -a[2] * a[1], 1 - a[2] * a[2]]), B = cross(n, a); return B[0] * up[0] + B[1] * up[1] + B[2] * up[2] < 0 ? [-B[0], -B[1], -B[2]] : B; };
export const toQ = (m: Float32Array): Q4 => { const t = m[0] + m[4] + m[8]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[5] - m[7]) / s, (m[6] - m[2]) / s, (m[1] - m[3]) / s, s / 4]; } if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [s / 4, (m[3] + m[1]) / s, (m[6] + m[2]) / s, (m[5] - m[7]) / s]; } if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[3] + m[1]) / s, s / 4, (m[7] + m[5]) / s, (m[6] - m[2]) / s]; } const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[6] + m[2]) / s, (m[7] + m[5]) / s, s / 4, (m[1] - m[3]) / s]; };
export const toM = ([x, y, z, w]: Q4): Float32Array => new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]);
export const slerp = (a: Q4, b: Q4, k: number): Q4 => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], g = 1; if (d < 0) { d = -d; g = -1; } let p = 1 - k, q = k; if (d < 0.9995) { const t = Math.acos(d), s = Math.sin(t); p = Math.sin((1 - k) * t) / s; q = Math.sin(k * t) / s; } const o = a.map((v, i) => v * p + b[i] * q * g) as Q4, l = Math.hypot(...o); return o.map((v) => v / l) as Q4; };
export type Pose = { t: number; /** 锚点放在哪儿（镜头跟前的坐标：右、上、朝你） */ p: V3; m: Float32Array; size?: number; /** 怎么过来 */ e?: 'in' | 'out' | 'io' | 'line' | 'snap' | 'back'; /** 过来的路上再多转几圈：绕身上哪根轴、几圈 */ whirl?: [V3, number] };
const EASE = { in: (k: number) => k * k * k, out: (k: number) => 1 - (1 - k) ** 3, io: (k: number) => k * k * (3 - 2 * k), line: (k: number) => k, snap: (k: number) => 1 - (1 - k) ** 5, back: (k: number) => { const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; } };
export const axisQ = (ax: V3, a: number): Q4 => { const u = unit(ax), s = Math.sin(a / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; };
/** 现在什么姿势 */
export function posed(s: number, K: Pose[]): { p: V3; m: Float32Array; size: number } {
  let i = 0; while (i < K.length - 1 && s >= K[i + 1].t) i++; const a = K[i], b = K[Math.min(K.length - 1, i + 1)]; if (a === b || s <= a.t) return { p: a.p, m: a.m, size: a.size ?? 1 }; const k0 = cl((s - a.t) / (b.t - a.t)), k = EASE[b.e || 'io'](k0), kr = cl(k, 0, 1.2); let m = toM(slerp(toQ(a.m), toQ(b.m), kr)); if (b.whirl) m = muls(m, toM(axisQ(b.whirl[0], (k - 1) * b.whirl[1] * Math.PI * 2)));
  return { p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k], m, size: (a.size ?? 1) + ((b.size ?? 1) - (a.size ?? 1)) * k };
}
/** 镜头跟前的姿势 → 台上的零件；q 是身上的锚点 */
export function plant(b: Scene, id: string, q: V3, o: { p: V3; m: Float32Array; size: number }): Part {
  const e = b.eye, m = e ? muls(new Float32Array([e.m[0], e.m[3], e.m[6], e.m[1], e.m[4], e.m[7], e.m[2], e.m[5], e.m[8]]), o.m) : o.m, P = b.un(o.p), z = o.size; return { id, m, size: z, at: [P[0] - (m[0] * q[0] + m[3] * q[1] + m[6] * q[2]) * z, P[1] - (m[1] * q[0] + m[4] * q[1] + m[7] * q[2]) * z, P[2] - (m[2] * q[0] + m[5] * q[1] + m[8] * q[2]) * z] };
}
/** 零件身上的一点现在在台上哪儿 */
export const spot = (q: Part, v: V3): V3 => { const m = q.m!, z = q.size; return [q.at[0] + (m[0] * v[0] + m[3] * v[1] + m[6] * v[2]) * z, q.at[1] + (m[1] * v[0] + m[4] * v[1] + m[7] * v[2]) * z, q.at[2] + (m[2] * v[0] + m[5] * v[1] + m[8] * v[2]) * z]; };
