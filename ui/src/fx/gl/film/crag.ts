// 石壁：一整面有起伏、有断层的岩石，早就按要砸的那一点裂好了块；没砸的时候严丝合缝
import type { V3 } from '../scene';
import { cl, crackle, hash, mx, sm, vn2, type Cell, type Mv, type P2, type Skin } from './sheet';
type Rest = { cell: Cell; r: number; an: number; /** 每个点：x y z 朝向 离断口多远 是不是断面 */ v: Float32Array; ix: Uint16Array; T: number };
/** 石面多高：大的起伏、一层层往外探的石檐、小疙瘩 */
export const relief = (x: number, y: number) => { const t = y * 1.35 + 1.5 * vn2(x * 0.8 + 9, y * 0.7 + 4, 2) + 40, f = t - Math.floor(t), led = f < 0.78 ? f / 0.78 : (1 - f) / 0.22; return 0.34 * (vn2(x * 1.1, y * 0.8, 5) - 0.5) + 0.17 * (led - 0.5) * (0.4 + 1.1 * vn2(x * 1.4, Math.floor(t) * 1.7, 11)) + 0.14 * (vn2(x * 3.1, y * 2.3, 6) - 0.5) + 0.06 * (vn2(x * 8.2, y * 6.6, 7) - 0.5); };
export function crag(seeds: P2[], o: { ex: number; up: number; dn: number; c: P2; thick: number; rings?: number }): Rest[] {
  return crackle(seeds, o.ex, o.up, o.dn).map((q) => {
    const E: P2[] = [], [cx, cy] = q.c, T = o.thick * (0.75 + 0.5 * hash(q.i, 21)); q.P.forEach((p, i) => { const w = q.P[(i + 1) % q.P.length], l = Math.hypot(w[0] - p[0], w[1] - p[1]), k = Math.max(1, Math.round(l / 0.085)); for (let j = 0; j < k; j++) { const f = j / k, x = mx(p[0], w[0], f), y = mx(p[1], w[1], f), a = j ? 0.045 * Math.min(1, 6 * f * (1 - f)) : 0; E.push([x + (vn2(x * 9, y * 9, 3) - 0.5) * a * 2, y + (vn2(x * 9, y * 9, 7) - 0.5) * a * 2]); } });
    let dm = 9; q.P.forEach((p, i) => { const w = q.P[(i + 1) % q.P.length], l = Math.hypot(w[0] - p[0], w[1] - p[1]) || 1; dm = Math.min(dm, Math.abs((w[0] - p[0]) * (p[1] - cy) - (p[0] - cx) * (w[1] - p[1])) / l); });
    const v: number[] = [], ix: number[] = [], n = E.length, R = o.rings ?? Math.max(2, Math.min(5, Math.round(dm / 0.07) + 1)), put = (x: number, y: number, z: number, N: V3, e: number, w: number) => { v.push(x, y, z, N[0], N[1], N[2], e, w); return v.length / 8 - 1; }, up = (x: number, y: number): V3 => { const d = 0.03, a = (relief(x - d, y) - relief(x + d, y)) / (2 * d), b = (relief(x, y - d) - relief(x, y + d)) / (2 * d), l = Math.hypot(a, b, 1); return [a / l, b / l, 1 / l]; };
    const c = put(cx, cy, relief(cx, cy), up(cx, cy), dm, 0); let last: number[] = []; for (let j = 1; j <= R; j++) { const f = j / R, now = E.map(([x, y]) => { const X = mx(cx, x, f), Y = mx(cy, y, f); return put(X, Y, relief(X, Y), up(X, Y), dm * (1 - f), 0); }); for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (j === 1) ix.push(c, now[i], now[k]); else ix.push(last[i], now[i], now[k], last[i], now[k], last[k]); } last = now; }
    // 断面：毛的，分三段往里收
    for (let i = 0; i < n; i++) { const a = E[i], b = E[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, N: V3 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0], S = 3, col = (p: P2, k: number) => { const f = k / S, g = f * T, j_ = k ? 1 - 0.16 * f - 0.10 * (vn2(p[0] * 7 + k * 3, p[1] * 7, 13) - 0.5) : 1; return put(cx + (p[0] - cx) * j_, cy + (p[1] - cy) * j_, relief(p[0], p[1]) * (1 - f) - g, N, -f, 1); }; let u = [col(a, 0), col(b, 0)]; for (let k = 1; k <= S; k++) { const d = [col(a, k), col(b, k)]; ix.push(u[0], u[1], d[0], u[1], d[1], d[0]); u = d; } }
    const cb = put(cx, cy, -T * 1.15, [0, 0, -1], -1, 1), ring = E.map(([x, y], i) => put(cx + (x - cx) * 0.84, cy + (y - cy) * 0.84, -T, [0, 0, -1], -0.98, i >= 0 ? 1 : 1)); for (let i = 0; i < n; i++) ix.push(cb, ring[(i + 1) % n], ring[i]);
    return { cell: q, r: Math.hypot(q.c[0] - o.c[0], q.c[1] - o.c[1]), an: Math.atan2(q.c[1] - o.c[1], q.c[0] - o.c[0]), v: new Float32Array(v), ix: new Uint16Array(ix), T };
  });
}
/** 把一块摆出来：绕自己的重心转 m、挪 t、缩到 k。ck：裂了几成（0.35 往上还烫着） */
export function slab(S: Skin, q: Rest, mv: Mv, o: { ck?: number; dark?: number; k?: number } = {}) {
  const A = S as any, [cx, cy] = q.cell.c, cz = -q.T * 0.45, { m, t } = mv, V = q.v, K = o.k ?? 1, base = A.v.length / 12, b = A.b, hot = o.ck ?? 0, dk = o.dark ?? 0;
  for (let i = 0; i < V.length; i += 8) { const x = (V[i] - cx) * K, y = (V[i + 1] - cy) * K, z = (V[i + 2] - cz) * K, a = V[i + 3], c = V[i + 4], d = V[i + 5]; A.v.push(cx + t[0] + m[0] * x + m[3] * y + m[6] * z, cy + t[1] + m[1] * x + m[4] * y + m[7] * z, cz + t[2] + m[2] * x + m[5] * y + m[8] * z, m[0] * a + m[3] * c + m[6] * d, m[1] * a + m[4] * c + m[7] * d, m[2] * a + m[5] * c + m[8] * d, (b.cx + V[i] * b.R) / b.w, (b.cy - V[i + 1] * b.R) / b.h, V[i + 6], V[i + 7], hot, dk); }
  for (let i = 0; i < q.ix.length; i++) A.ix.push(base + q.ix[i]);
}
void cl; void sm;
