// 一片雪花：六条主枝、对生的小枝、中间一块六角的片，全是真的冰柱拼出来的，看得见后头被折弯的画面
import type { V3 } from '../scene';
import type { Ice } from './ice';
import { cross, hash, unit } from './sheet';
/** c 中心；n 朝哪儿；r 多大；fine 几对小枝；cut 从正中劈开以后两半各挪多少 */
export function flake(c: V3, n: V3, r: number, spin: number, seed: number, o: { fine?: number; cut?: number; axis?: V3; tw?: number; thick?: number } = {}): Ice[] {
  const N = unit(n), X0 = unit(cross(Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], N)), Y0 = cross(N, X0), ca = Math.cos(spin), sa = Math.sin(spin), X = [0, 1, 2].map((i) => X0[i] * ca + Y0[i] * sa) as V3, Y = [0, 1, 2].map((i) => -X0[i] * sa + Y0[i] * ca) as V3, L: Ice[] = [], F = o.fine ?? 5, th = (o.thick ?? 1) * 0.020 * r / 0.3;
  const at = (x: number, y: number): V3 => { let p = [0, 1, 2].map((i) => (X[i] * x + Y[i] * y) * r) as V3; if (o.cut) { const s = x >= 0 ? 1 : -1, a = s * (o.tw ?? 0), q = s * o.cut; p = [0, 1, 2].map((i) => p[i] * Math.cos(a) + N[i] * (x * r) * Math.sin(a) + X[i] * q + N[i] * Math.abs(q) * 0.25) as V3; } return [c[0] + p[0], c[1] + p[1], c[2] + p[2]]; };
  const rod = (x0: number, y0: number, x1: number, y1: number, w: number, id: number) => { const e = 0.004; if (o.cut && x0 * x1 < 0) { const u = x0 / (x0 - x1), ym = y0 + (y1 - y0) * u; rod(x0, y0, Math.sign(x0) * e, ym, w, id); rod(Math.sign(x1) * e, ym, x1, y1, w, id + 0.5); return; } const A = at(x0 || Math.sign(x1) * 1e-4, y0), B = at(x1, y1), d: V3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; L.push({ p: A, d, l: Math.hypot(...d), r: w, seed: seed + id }); };
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28318 + 0.5236, c1 = Math.cos(a), s1 = Math.sin(a), R = 0.97 + 0.04 * hash(seed + k, 1); rod(c1 * 0.06, s1 * 0.06, c1 * R, s1 * R, th, k);
    for (let j = 0; j < F; j++) { const f = 0.26 + (0.62 * j) / Math.max(1, F - 1), l = (0.34 - 0.24 * Math.abs(f - 0.46) * 1.9) * (0.8 + 0.4 * hash(seed + j, 2)); for (const s of [-1, 1]) { const b = a + s * 1.0472; rod(c1 * f, s1 * f, c1 * f + Math.cos(b) * l, s1 * f + Math.sin(b) * l, th * 0.68, 10 + k * 20 + j * 2 + (s > 0 ? 1 : 0)); } }
    // 中间那块六角片的边
    const a2 = a + 1.0472; rod(c1 * 0.20, s1 * 0.20, Math.cos(a2) * 0.20, Math.sin(a2) * 0.20, th * 0.9, 200 + k); }
  return L;
}
