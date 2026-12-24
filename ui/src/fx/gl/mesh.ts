// 铁匠铺的家什：把一件兵器当真东西打出来。放样（沿着一条路，一圈圈截面连起来）、旋、削棱、倒角，最后算好每个角朝哪边、缝里有多暗。
// 打好的是真的立体网格：转到哪一面都有棱有刃，不是贴一张画。
import type { V3 } from '../../scene/gl';

/** 一圈点 */
export type Ring = V3[];
export type P2 = [number, number];
export type Skin = number | ((i: number, j: number) => number);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3) => Math.hypot(a[0], a[1], a[2]), cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** 每个角记这些：位置 3、朝向 3、花纹坐标 2、什么料、缝里多暗 */
export const MESH_N = 10;
export type Mesh = { d: Float32Array<ArrayBuffer>; ix: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>; tris: number; box: [V3, V3] };

/* ---------- 截面 ---------- */
/** 菱形（剑身）：w 半宽、t 半厚。fuller 中间那道槽有多宽、多深 */
export const lozenge = (w: number, t: number): P2[] => [[w, 0], [0, t], [-w, 0], [0, -t]];
/** 开了刃、中间有血槽的剑身：刃口窄窄一条斜面，中间凹下去 */
export const blade8 = (w: number, t: number, edge = 0.72, flat = 0.3, dip = 0.4): P2[] => [[w, 0], [w * edge, t], [w * flat, t], [0, t * dip], [-w * flat, t], [-w * edge, t], [-w, 0], [-w * edge, -t], [-w * flat, -t], [0, -t * dip], [w * flat, -t], [w * edge, -t]];
export const round = (r: number, n = 12, k = 1): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * k]; });
/** 切了角的方 */
export const slab = (w: number, h: number, c: number): P2[] => [[w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h]];
/** 正 n 边形；凹面：每条边的中间往里收 */
export const gon = (r: number, n: number, dip?: number, turn = 0): P2[] => { const two = dip !== undefined, m = two ? n * 2 : n; return Array.from({ length: m }, (_, i) => { const a = turn + (i / m) * Math.PI * 2, q = two && i % 2 ? r * Math.cos(Math.PI / n) * (1 - dip) : r; return [Math.cos(a) * q, Math.sin(a) * q]; }); };

/** 过这几个点的一条顺滑的线 */
export function curve(P: V3[], n: number): V3[] {
  const m = P.length - 1, at = (i: number) => P[Math.max(0, Math.min(m, i))];
  return Array.from({ length: n + 1 }, (_, j) => { const x = (j / n) * m, i = Math.min(m - 1, Math.floor(x)), u = x - i, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)) as V3; });
}
/** 几个数之间走折线：at([[0,1],[.5,2],[1,0]], f) */
export const at = (K: [number, number][], f: number) => { if (f <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (f <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return x + ((y - x) * (f - a)) / (b - a || 1); } return K[K.length - 1][1]; };

/* ---------- 描样 ---------- */
/** 描出来的轮廓：两个数是拐角，第三个数写 1 的是顺着弯过去的点。返回一圈密密的点 */
export type Ink = [number, number, 1?];
export function ink(P: Ink[], map: (x: number, y: number) => P2 = (x, y) => [x, y], n = 5): P2[] {
  const out: P2[] = [], L = P.length, tan = (i: number, d: number): P2 => { const a = P[(i + L - 1) % L], b = P[i], c = P[(i + 1) % L]; if (b[2]) return [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2]; const q = d > 0 ? c : a; return [(q[0] - b[0]) * d, (q[1] - b[1]) * d]; };
  for (let i = 0; i < L; i++) { const j = (i + 1) % L, a = P[i], b = P[j]; if (!a[2] && !b[2]) { out.push(map(a[0], a[1])); continue; } const s = tan(i, 1), e = tan(j, -1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), S = Math.hypot(...s) || 1, E = Math.hypot(...e) || 1, sx = (s[0] / S) * l, sy = (s[1] / S) * l, ex = (e[0] / E) * l, ey = (e[1] / E) * l; for (let k = 0; k < n; k++) { const u = k / n, h1 = 2 * u ** 3 - 3 * u * u + 1, h2 = u ** 3 - 2 * u * u + u, h3 = 1 - h1, h4 = u ** 3 - u * u; out.push(map(a[0] * h1 + sx * h2 + b[0] * h3 + ex * h4, a[1] * h1 + sy * h2 + b[1] * h3 + ey * h4)); } }
  return out;
}
/** 半边照镜子补成一整圈：x = c 是镜子。头尾两个点要贴着镜子 */
export const both = (P: Ink[], c: number): Ink[] => [...P, ...P.filter((p) => Math.abs(p[0] - c) > 0.01).reverse().map((p): Ink => (p[2] ? [2 * c - p[0], p[1], 1] : [2 * c - p[0], p[1]]))];
/** 德劳内：一堆点连成不打架的三角。加点可以接着加 */
class Net {
  P: P2[] = [[-90, -80], [90, -80], [0, 120]]; T: ([number, number, number, number, number, number] | null)[] = [];
  constructor() { this.T.push(this.make(0, 1, 2)); }
  private make(a: number, b: number, c: number): [number, number, number, number, number, number] { const [A, B, C] = [this.P[a], this.P[b], this.P[c]], d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1])) || 1e-12, x = A[0] ** 2 + A[1] ** 2, y = B[0] ** 2 + B[1] ** 2, z = C[0] ** 2 + C[1] ** 2, u = (x * (B[1] - C[1]) + y * (C[1] - A[1]) + z * (A[1] - B[1])) / d, v = (x * (C[0] - B[0]) + y * (A[0] - C[0]) + z * (B[0] - A[0])) / d; return [a, b, c, u, v, (A[0] - u) ** 2 + (A[1] - v) ** 2]; }
  add(p: P2) { const i = this.P.length, q: P2 = [p[0] + Math.sin(i * 127.1) * 2e-6, p[1] + Math.sin(i * 311.7) * 2e-6]; this.P.push(q); const E = new Map<number, [number, number]>(); for (let t = 0; t < this.T.length; t++) { const f = this.T[t]!; if ((q[0] - f[3]) ** 2 + (q[1] - f[4]) ** 2 < f[5]) { for (const [a, b] of [[f[0], f[1]], [f[1], f[2]], [f[2], f[0]]]) { const k = Math.min(a, b) * 65536 + Math.max(a, b); if (E.has(k)) E.delete(k); else E.set(k, [a, b]); } this.T[t] = null; } } this.T = this.T.filter(Boolean); for (const [a, b] of E.values()) this.T.push(this.make(a, b, i)); return i; }
  has() { const s = new Set<number>(); for (const f of this.T) for (const [a, b] of [[f![0], f![1]], [f![1], f![2]], [f![2], f![0]]]) s.add(Math.min(a, b) * 65536 + Math.max(a, b)); return s; }
}

/* ---------- 打 ---------- */
export class Forge {
  /** 每个三角三个角，每个角：x y z u v 料 */
  private t: number[] = [];
  /** 自己带了朝向的角（浇出来的面，朝向直接从形状算，不靠三角面去猜） */
  private own: (V3 | undefined)[] = [];
  private f: { m: number[]; at: V3 }[] = [];
  /** 往后打的都放到这个位置、转成这样（先绕 z、再绕 y、再绕 x），flip：左右镜像 */
  push(at: V3, rx = 0, ry = 0, rz = 0, s = 1, flip = false) { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz), x = flip ? -s : s; this.f.push({ m: [c * e * x, (a * f + b * d * e) * x, (b * f - a * d * e) * x, -c * f * s, (a * e - b * d * f) * s, (b * e + a * d * f) * s, d * s, -b * c * s, a * c * s], at }); return this; }
  pop() { this.f.pop(); return this; }
  private put(p: V3): V3 { for (let i = this.f.length - 1; i >= 0; i--) { const { m, at } = this.f[i]; p = [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + at[0], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + at[1], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + at[2]]; } return p; }
  private tri(a: V3, b: V3, c: V3, m: number, ua: P2, ub: P2, uc: P2, na?: V3, nb?: V3, nc?: V3) { const n = cross(sub(b, a), sub(c, a)); if (len(n) < 1e-9) return; this.t.push(...a, ...ua, m, ...b, ...ub, m, ...c, ...uc, m); if (na) { const q = this.t.length / 6 - 3; this.own[q] = na; this.own[q + 1] = nb; this.own[q + 2] = nc; } }
  /** 一圈圈连起来。cap：两头封不封；round：首尾两圈接上 */
  loft(R: Ring[], m: Skin, o: { a?: boolean; b?: boolean; ring?: boolean; ma?: number; mb?: number } = {}) {
    const Q = R.map((r) => r.map((p) => this.put(p))), n = Q[0].length, k = Q.length, last = o.ring ? k : k - 1, mid = Q.map((r) => r.reduce((s, p): V3 => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0] as V3));
    // 里外别弄反：看多数面是不是朝外
    let sign = 0; for (let i = 0; i < last; i++) { const i2 = (i + 1) % k; for (let j = 0; j < n; j++) { const a = Q[i][j], b = Q[i][(j + 1) % n], c = Q[i2][(j + 1) % n], N = cross(sub(b, a), sub(c, a)); sign += Math.sign(dot(N, sub(a, mid[i]))); } }
    let u = 0; const flip = sign < 0, skin = (i: number, j: number) => (typeof m === 'number' ? m : m(i, j)), T = (a: V3, b: V3, c: V3, q: number, x: P2, y: P2, z: P2) => (flip ? this.tri(a, c, b, q, x, z, y) : this.tri(a, b, c, q, x, y, z));
    for (let i = 0; i < last; i++) {
      const i2 = (i + 1) % k, u2 = u + len(sub(mid[i2], mid[i]));
      for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, a = Q[i][j], b = Q[i][j2], c = Q[i2][j2], d = Q[i2][j], q = skin(i, j), v = j / n, v2 = (j + 1) / n; T(a, b, c, q, [u, v], [u, v2], [u2, v2]); T(a, c, d, q, [u, v], [u2, v2], [u2, v]); }
      u = u2;
    }
    const cap = (i: number, back: boolean, q: number) => { const c = mid[i]; for (let j = 0; j < n; j++) { const a = Q[i][j], b = Q[i][(j + 1) % n], w: P2 = [0, 0.5]; if (back !== flip) this.tri(c, b, a, q, w, [0, 0], [0, 1]); else this.tri(c, a, b, q, w, [0, 0], [0, 1]); } };
    if (!o.ring) { if (o.a !== false) cap(0, true, o.ma ?? skin(0, 0)); if (o.b !== false) cap(k - 1, false, o.mb ?? skin(k - 2, 0)); }
    return this;
  }
  /** 沿着一条路放样。sec 给出每一处的截面：第一个数是路的右手边，第二个数是 up 那边 */
  sweep(path: V3[], sec: (f: number, i: number) => P2[], m: Skin, o: { up?: V3; a?: boolean; b?: boolean; ring?: boolean; ma?: number; mb?: number } = {}) {
    const n = path.length, up = o.up || [0, 0, 1];
    return this.loft(path.map((p, i) => { const a = path[o.ring ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[o.ring ? (i + 1) % n : Math.min(n - 1, i + 1)], t = unit(sub(b, a)), x = unit(cross(t, up)), z = cross(x, t); return sec(n > 1 ? i / (n - 1) : 0, i).map(([u, v]): V3 => [p[0] + x[0] * u + z[0] * v, p[1] + x[1] * u + z[1] * v, p[2] + x[2] * u + z[2] * v]); }), m, o);
  }
  /** 一片弯过来的薄壳（甲片）。S：横着走到 u、竖着走到 v 的地方在哪儿；t 多厚；away：哪边是外头。四边自己磨出一道窄斜面 */
  shell(S: (u: number, v: number) => V3, t: number, nu: number, nv: number, m: number, o: { away?: (p: V3) => V3; lip?: number; bevel?: number } = {}) {
    const g = (n: number) => { const e = o.bevel ?? 0.05, L = [0, e]; for (let i = 1; i < n; i++) L.push(e + ((1 - 2 * e) * i) / n); return [...L, 1 - e, 1]; }, U = g(nu), V = g(nv), h = 1e-3, away = o.away || ((p: V3): V3 => [p[0], 0, p[2]]), O: V3[][] = [], I: V3[][] = [];
    for (let j = 0; j < V.length; j++) { const a: V3[] = [], b: V3[] = []; for (let i = 0; i < U.length; i++) { const u = U[i], v = V[j], p = S(u, v), du = sub(S(Math.min(1, u + h), v), S(Math.max(0, u - h), v)), dv = sub(S(u, Math.min(1, v + h)), S(u, Math.max(0, v - h))); let n = unit(cross(du, dv)); if (dot(n, away(p)) < 0) n = [-n[0], -n[1], -n[2]]; const k = i === 0 || j === 0 || i === U.length - 1 || j === V.length - 1 ? 0.25 : 1; a.push(this.put([p[0] + n[0] * t * k, p[1] + n[1] * t * k, p[2] + n[2] * t * k])); b.push(this.put([p[0] - n[0] * t, p[1] - n[1] * t, p[2] - n[2] * t])); } O.push(a); I.push(b); }
    const lip = o.lip ?? m, quad = (a: V3, b: V3, c: V3, d: V3, to: V3, q: number, w: [P2, P2, P2, P2]) => { const N = cross(sub(b, a), sub(c, a)), M = cross(sub(c, a), sub(d, a)), s = dot(N, to) + dot(M, to); if (s >= 0) { this.tri(a, b, c, q, w[0], w[1], w[2]); this.tri(a, c, d, q, w[0], w[2], w[3]); } else { this.tri(a, c, b, q, w[0], w[2], w[1]); this.tri(a, d, c, q, w[0], w[3], w[2]); } }, x = U.length - 1, y = V.length - 1;
    for (let j = 0; j < y; j++) for (let i = 0; i < x; i++) { const w: [P2, P2, P2, P2] = [[V[j], U[i]], [V[j], U[i + 1]], [V[j + 1], U[i + 1]], [V[j + 1], U[i]]], q = i === 0 || j === 0 || i === x - 1 || j === y - 1 ? lip : m, to = sub(O[j][i], I[j][i]); quad(O[j][i], O[j][i + 1], O[j + 1][i + 1], O[j + 1][i], to, q, w); quad(I[j][i], I[j][i + 1], I[j + 1][i + 1], I[j + 1][i], [-to[0], -to[1], -to[2]], m, w); }
    const rim = (P: V3[], Q: V3[], R: V3[]) => { for (let i = 0; i < P.length - 1; i++) quad(P[i], P[i + 1], Q[i + 1], Q[i], sub(P[i], R[i]), lip, [[0, 0], [0.1, 0], [0.1, 1], [0, 1]]); };
    rim(O[0], I[0], O[1]); rim(O[y], I[y], O[y - 1]); rim(O.map((r) => r[0]), I.map((r) => r[0]), O.map((r) => r[1])); rim(O.map((r) => r[x]), I.map((r) => r[x]), O.map((r) => r[x - 1]));
    return this;
  }
  /** 竖着的一串截面：[高, 截面] */
  stack(L: [number, P2[]][], m: Skin, o: { a?: boolean; b?: boolean; ma?: number; mb?: number } = {}) { return this.loft(L.map(([y, s]) => s.map(([x, z]): V3 => [x, y, z])), m, o); }
  /** 旋出来的：[半径, 高]… */
  lathe(P: [number, number][], m: Skin, n = 14, squash = 1) { return this.stack(P.map(([r, y]) => [y, round(Math.max(r, 1e-4), n, squash)]), m, { a: P[0][0] > 0.002, b: P[P.length - 1][0] > 0.002 }); }
  /** 圆环：r 环的半径、w 环有多粗；k 压扁 */
  hoop(c: V3, r: number, w: number, m: Skin, o: { n?: number; s?: number; flat?: number; sec?: P2[]; k?: number } = {}) { const n = o.n ?? 22; return this.sweep(Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * (o.k ?? 1), c[2]]; }), () => o.sec || round(w, o.s ?? 7, o.flat ?? 1), m, { ring: true }); }
  /** 照着轮廓打一块板。第一圈是外形，后面的都是洞。m：什么料，边上那一窄条（到 prof 第二格为止）可以另给。prof：[离边多远, 半厚]，从边往里起坡；坡和坡碰头的地方自己会起脊。
   *  h：另外给高低（拿到位置和离边多远）；spine：里头还有哪几条线要起棱；z：整块往前挪；one：只要正面 */
  plate(L: P2[][], prof: [number, number][], m: number | ((edge: boolean, p: P2) => number), o: { step?: number; z?: number; one?: boolean; h?: (p: P2, d: number) => number; spine?: P2[][] } = {}) {
    const step = o.step ?? 0.035, area = (P: P2[]) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), R = L.map((P, i) => (area(P) > 0 === (i === 0) ? P : [...P].reverse())), seg: [number, number, number, number][] = []; for (const P of R) P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-7) seg.push([p[0], p[1], q[0], q[1]]); });
    const far = (x: number, y: number) => { let b = 1e9; for (const [ax, ay, bx, by] of seg) { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), e = (x - ax - dx * u) ** 2 + (y - ay - dy * u) ** 2; if (e < b) b = e; } return Math.sqrt(b); }, inside = (x: number, y: number) => { let c = false; for (const [ax, ay, bx, by] of seg) if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; return c; };
    const net = new Net(), D: number[] = [0, 0, 0], loops: number[][] = [], I: [number, number, number][] = [], lv = prof.slice(1).map((q) => q[0]), deep = lv[lv.length - 1] ?? 0, near = step * 0.42, put = (x: number, y: number, d: number) => { for (const q of I) if (Math.abs(q[0] - x) < near && Math.abs(q[1] - y) < near && Math.hypot(q[0] - x, q[1] - y) < near) return; I.push([x, y, d]); };
    const ray = (x: number, y: number, nx: number, ny: number) => { const ok = (t: number) => far(x + nx * t, y + ny * t) > t * 0.996 - 1e-5; let t = deep; if (!ok(deep)) { let a = 0, b = deep; for (let i = 0; i < 12; i++) { const c = (a + b) / 2; if (ok(c)) a = c; else b = c; } t = a; if (t > 1e-3) put(x + nx * t, y + ny * t, t); } for (const d of lv) if (d <= t + 1e-6 && d < t - near * 0.5 || d === deep && t === deep) put(x + nx * d, y + ny * d, d); };
    for (const P of R) { const ids: number[] = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = P[(i + P.length - 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-7) return; const nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, n = Math.max(1, Math.ceil(l / step)); for (let k = 0; k < n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, y = p[1] + ((q[1] - p[1]) * k) / n; ids.push(net.add([x, y])); D.push(0); ray(x + ((q[0] - p[0]) * 0.5) / n, y + ((q[1] - p[1]) * 0.5) / n, nx, ny); if (k) ray(x, y, nx, ny); }
      const e = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, mx = -(p[1] - a[1]) / e, my = (p[0] - a[0]) / e; if (mx * ny - my * nx < -0.02) for (let k = 0; k <= 2; k++) { const u = mx + ((nx - mx) * k) / 2, v = my + ((ny - my) * k) / 2, w = Math.hypot(u, v) || 1; ray(p[0], p[1], u / w, v / w); } }); loops.push(ids); }
    for (const S of o.spine || []) S.forEach((p, i) => { const q = S[i + 1]; const n = q ? Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)) : 1; for (let k = 0; k < n; k++) { const x = q ? p[0] + ((q[0] - p[0]) * k) / n : p[0], y = q ? p[1] + ((q[1] - p[1]) * k) / n : p[1]; if (inside(x, y)) { const d = far(x, y); if (d > near * 0.6) { for (let j = I.length - 1; j >= 0; j--) if (Math.hypot(I[j][0] - x, I[j][1] - y) < near) I.splice(j, 1); I.push([x, y, d]); } } } });
    for (const [x, y, d] of I) { net.add([x, y]); D.push(d); }
    // 边上要是漏连了，就在当中再添一个点，直到整圈轮廓都连上
    for (let r = 0; r < 6; r++) { const H = net.has(); let miss = 0; for (const ids of loops) for (let i = ids.length - 1; i >= 0; i--) { const a = ids[i], b = ids[(i + 1) % ids.length]; if (H.has(Math.min(a, b) * 65536 + Math.max(a, b))) continue; miss++; const A = net.P[a], B = net.P[b]; ids.splice(i + 1, 0, net.add([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2])); D.push(0); } if (!miss) break; }
    const Z = o.z ?? 0, z = net.P.map((p, i) => (o.h ? o.h(p, D[i]) : at(prof, D[i]))), face = (i: number, s: number): V3 => [net.P[i][0], net.P[i][1], Z + z[i] * s], skin = (d: number, p: P2) => (typeof m === 'number' ? m : m(d < (lv[0] ?? 0) * 0.9, p));
    for (const f of net.T) { const [a, b, c] = f!; if (a < 3 || b < 3 || c < 3) continue; const [A, B, C] = [net.P[a], net.P[b], net.P[c]], x = (A[0] + B[0] + C[0]) / 3, y = (A[1] + B[1] + C[1]) / 3, w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(w) < 1e-7 || !inside(x, y)) continue; const [q, r] = w > 0 ? [b, c] : [c, b], k = skin((D[a] + D[b] + D[c]) / 3, [x, y]), Q = [a, q, r], F = Q.map((i) => this.put(face(i, 1))), G = Q.map((i) => this.put(face(i, -1))), U = Q.map((i) => net.P[i]), up = this.flat(); if (up) this.tri(F[0], F[1], F[2], k, U[0], U[1], U[2]); else this.tri(F[0], F[2], F[1], k, U[0], U[2], U[1]); if (!o.one) { if (up) this.tri(G[0], G[2], G[1], k, U[0], U[2], U[1]); else this.tri(G[0], G[1], G[2], k, U[0], U[1], U[2]); } }
    if ((o.h ? 1 : prof[0][1]) > 1e-5) for (const ids of loops) ids.forEach((a, i) => { const b = ids[(i + 1) % ids.length]; if (z[a] < 1e-5 && z[b] < 1e-5) return; const [p, q, r, s] = [face(a, 1), face(b, 1), face(b, -1), face(a, -1)].map((v) => this.put(v)), k = skin(0, net.P[a]), U = net.P[a], W = net.P[b], up = this.flat(); if (up) { this.tri(p, s, r, k, U, U, W); this.tri(p, r, q, k, U, W, W); } else { this.tri(p, r, s, k, U, W, U); this.tri(p, q, r, k, U, W, W); } });
    return this;
  }
  /** 一片铸出来的：跟 plate 一样照着轮廓，但是网格又细又匀，棱线（prof 里头那几道）一刀切准，里头慢慢鼓起来，不碎。
   *  prof：离边多远、多厚；m：一种料，或者 [边上那道, 里头]，或者自己说；add：里头那一面再垫高多少（起脊、开槽）；soft：抹几遍（0 就留住当中那道硬脊）；dome：最里头那一道不是斜面，是圆过去的 */
  mold(L: P2[][], prof: [number, number][], m: number | [number, number] | ((edge: boolean, p: P2) => number), o: { step?: number; soft?: number; z?: number; dome?: boolean; add?: (x: number, y: number, d: number) => number } = {}) {
    const skin = (edge: boolean, p: P2) => (typeof m === 'number' ? m : typeof m === 'function' ? m(edge, p) : edge ? m[0] : m[1]), box = [0, 1].map((k) => { const v = L[0].map((p) => p[k]); return Math.max(...v) - Math.min(...v); }), h = o.step ?? Math.max(0.0046, Math.min(0.0115, Math.min(...box) / 13)), E = 1e-6, seg: [number, number, number, number][] = [], X: number[] = [], Y: number[] = [], D: number[] = [], lines = prof.slice(1, -1).map((q) => q[0]), Z0 = o.z ?? 0; // 细尖子比一格还窄，会被削掉一截：先顺着尖往外多送一点
    const turn = (P: P2[], i: number): [number, number, number] => { const p = P[i], a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]), t = Math.atan2(Math.sin(v - u), Math.cos(v - u)), w = Math.atan2(p[1] - (a[1] + b[1]) / 2, p[0] - (a[0] + b[0]) / 2); return [Math.abs(t), Math.cos(w), Math.sin(w)]; };
    L = L.map((P) => { const A = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); return P.map((p, i): P2 => { const [t, x, y] = turn(P, i), a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], out = ((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) * A > 0; if (t < 1.9 || !out) return p; const e = Math.min(4, 0.5 / Math.tan((Math.PI - t) / 2)) * h; return [p[0] + x * e, p[1] + y * e]; }); });
    for (const P of L) P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-7) seg.push([p[0], p[1], q[0], q[1]]); });
    // 离边多远：先看上一个点最近的那条边，再跳过肯定更远的，快好几倍
    const SG = new Float64Array(seg.length * 7); seg.forEach(([ax, ay, bx, by], i) => SG.set([ax, ay, bx - ax, by - ay, (ax + bx) / 2, (ay + by) / 2, Math.hypot(bx - ax, by - ay) / 2], i * 7)); let nearest = 0;
    const gap = (x: number, y: number, i: number) => { const dx = SG[i + 2], dy = SG[i + 3], u = Math.max(0, Math.min(1, ((x - SG[i]) * dx + (y - SG[i + 1]) * dy) / (dx * dx + dy * dy))), p = x - SG[i] - dx * u, q = y - SG[i + 1] - dy * u; return Math.sqrt(p * p + q * q); };
    const far = (x: number, y: number) => { let b = gap(x, y, nearest); for (let i = 0; i < SG.length; i += 7) { const p = x - SG[i + 4], q = y - SG[i + 5], r = b + SG[i + 6]; if (p * p + q * q >= r * r) continue; const e = gap(x, y, i); if (e < b) { b = e; nearest = i; } } return b; };
    const inside = (x: number, y: number) => { let c = false; for (const [ax, ay, bx, by] of seg) if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; return c; }, sd = (x: number, y: number) => far(x, y) * (inside(x, y) ? 1 : -1);
    const xs = L[0].map((p) => p[0]), ys = L[0].map((p) => p[1]), x0 = Math.min(...xs) - h * 1.5, y0 = Math.min(...ys) - h * 1.5, W = Math.ceil((Math.max(...xs) - x0) / h) + 2, H = Math.ceil((Math.max(...ys) - y0) / h) + 2;
    for (let j = 0; j < H; j++) { const y = y0 + j * h, C: number[] = []; for (const [ax, ay, bx, by] of seg) if (ay > y !== by > y) C.push(((bx - ax) * (y - ay)) / (by - ay) + ax); C.sort((a, b) => a - b); let n = 0; for (let i = 0; i < W; i++) { const x = x0 + i * h; while (n < C.length && C[n] <= x) n++; X.push(x); Y.push(y); D.push(far(x, y) * (n % 2 ? 1 : -1)); } }
    // 尖角：把最近的那个格点直接挪到尖上，不然尖会被削掉一截
    const used = new Set<number>(); for (const P of L) P.forEach((p, i) => { const w = turn(P, i); if (w[0] < 0.42 || w[0] > 1.8 || Math.max(sd(p[0] - w[1] * h * 1.6, p[1] - w[2] * h * 1.6), sd(p[0] + w[1] * h * 1.6, p[1] + w[2] * h * 1.6)) < h * 1.1) return; const q = Math.round((p[1] - y0) / h) * W + Math.round((p[0] - x0) / h); if (used.has(q)) return; used.add(q); X[q] = p[0]; Y[q] = p[1]; D[q] = 0; });
    // 棱线以里抹匀：脊背是圆过去的，不是一堆小三角
    const lip = lines.length ? lines[lines.length - 1] : 0; let S = D.slice(); for (let n = 0; n < (o.soft ?? 22); n++) { const N = S.slice(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i; const w = Math.min(1, (D[q] - lip) / (h * 2.5)); if (w > 0.05) N[q] = S[q] * (1 - 0.6 * w) + 0.15 * w * (S[q - 1] + S[q + 1] + S[q - W] + S[q + W]); } S = N; }
    // 每个格点往哪边陡：里头的再抹几遍，反光才是一整片流过去的
    let U = S.map((_, q) => { const i = q % W, j = (q / W) | 0; return i && j && i < W - 1 && j < H - 1 ? (S[q + 1] - S[q - 1]) / (2 * h) : 0; }), V = S.map((_, q) => { const i = q % W, j = (q / W) | 0; return i && j && i < W - 1 && j < H - 1 ? (S[q + W] - S[q - W]) / (2 * h) : 0; }); for (let n = 0; n < (o.soft === 0 ? 2 : 9); n++) { const A = U.slice(), B = V.slice(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i; if (S[q] < h * -1.5) continue; const w = S[q] > lip ? 0.16 : n < 3 ? 0.08 : 0; if (w) { A[q] = U[q] * (1 - 4 * w) + w * (U[q - 1] + U[q + 1] + U[q - W] + U[q + W]); B[q] = V[q] * (1 - 4 * w) + w * (V[q - 1] + V[q + 1] + V[q - W] + V[q + W]); } } U = A; V = B; }
    // 垫高的那一层，每个格点的高低和斜度
    const add = o.add, E0 = add ? S.map((d, q) => add(X[q], Y[q], Math.max(0, d - lip))) : [], EX = add ? E0.map((_, q) => (q % W && q % W < W - 1 ? (E0[q + 1] - E0[q - 1]) / (X[q + 1] - X[q - 1] || h) : 0)) : [], EY = add ? E0.map((_, q) => (q >= W && q < E0.length - W ? (E0[q + W] - E0[q - W]) / (Y[q + W] - Y[q - W] || h) : 0)) : [];
    const mid = new Map<string, number>(), cut = (a: number, b: number, l: number) => { const k = (a < b ? a + '_' + b : b + '_' + a) + '_' + l; let i = mid.get(k); if (i === undefined) { const f = (l - S[a]) / (S[b] - S[a]); i = X.length; X.push(X[a] + (X[b] - X[a]) * f); Y.push(Y[a] + (Y[b] - Y[a]) * f); D.push(l); S.push(l); U.push(U[a] + (U[b] - U[a]) * f); V.push(V[a] + (V[b] - V[a]) * f); if (add) for (const Q of [E0, EX, EY]) Q.push(Q[a] + (Q[b] - Q[a]) * f); mid.set(k, i); } return i; };
    const slice = (T: number[][], l: number, keep: boolean): number[][] => { const R: number[][] = []; for (const t of T) { const up = t.filter((i) => S[i] > l + E), dn = t.filter((i) => S[i] < l - E); if (!up.length) { if (keep) R.push(t); continue; } if (!dn.length) { R.push(t); continue; } const A: number[] = [], B: number[] = []; t.forEach((a, i) => { const b = t[(i + 1) % 3], da = S[a] - l, db = S[b] - l; if (da >= -E) A.push(a); if (da <= E) B.push(a); if ((da > E && db < -E) || (da < -E && db > E)) { const c = cut(a, b, l); A.push(c); B.push(c); } }); for (const Q of keep ? [A, B] : [A]) for (let i = 1; i < Q.length - 1; i++) R.push([Q[0], Q[i], Q[i + 1]]); } return R; };
    let T: number[][] = []; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (S[a] < -h * 2 && S[d] < -h * 2) continue; if ((i + j) % 2) T.push([a, b, d], [a, d, c]); else T.push([a, b, c], [b, d, c]); } T = slice(T, 0, false); for (const l of lines) T = slice(T, l, true);
    // 掐断在外头的小碎片不要
    const dad = new Map<number, number>(), top = (i: number): number => { let q = i; for (let d = dad.get(q); d !== undefined && d !== q; d = dad.get(q)) q = d; dad.set(i, q); return q; }, big = new Map<number, number>(), ar = ([a, b, c]: number[]) => Math.abs((X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a])); for (const [a, b, c] of T) { dad.set(top(b), top(a)); dad.set(top(c), top(a)); } for (const t of T) big.set(top(t[0]), (big.get(top(t[0])) || 0) + ar(t)); const most = Math.max(...big.values()); T = T.filter((t) => big.get(top(t[0]))! > most * 0.06);
    const [D0, D1] = prof.slice(-2), arc = (d: number) => { const u = 1 - Math.max(0, Math.min(1, (d - D0[0]) / (D1[0] - D0[0]))); return Math.sqrt(Math.max(0, 1 - u * u)); }, Z = S.map((d, q) => (o.dome && d > D0[0] ? D0[1] + (D1[1] - D0[1]) * arc(d) : at(prof, Math.max(0, d))) + (add && d >= lip - E ? E0[q] : 0)), up = this.flat(), P = (i: number): P2 => [X[i], Y[i]], F = (i: number, s: number) => this.put([X[i], Y[i], Z0 + Z[i] * s]), rim = new Map<string, [number, number]>(), O = this.put([0, 0, 0]), top_ = prof[prof.length - 1][0];
    /** 这个格点上，第 g 道面朝哪边 */
    const N = (i: number, g: number, s: number): V3 => { const [d0, z0] = prof[g], [d1, z1] = prof[g + 1], last = g + 2 >= prof.length, e = last ? Math.max(0, Math.min(1, (S[i] - d0 - (d1 - d0) * 0.35) / Math.max(1e-6, (top_ - d0) * 0.8))) : 0, u = Math.max(0, Math.min(1, (S[i] - d0) / (d1 - d0 || 1))), k = ((z1 - z0) / (d1 - d0 || 1)) * (last && o.dome ? (1 - u) / Math.max(0.12, arc(S[i])) : 1 - e * e * (3 - 2 * e)), l = last ? 1 : 1 / Math.max(0.5, Math.hypot(U[i], V[i])); const ex = last && add ? EX[i] : 0, ey = last && add ? EY[i] : 0; return unit(sub(this.put([-U[i] * k * l - ex, -V[i] * k * l - ey, s]), O)); };
    for (const [a, b, c] of T) { if (Math.abs((X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a])) < 1e-9) continue; const e = (S[a] + S[b] + S[c]) / 3, lip_ = e < (lines[0] ?? 0), k = skin(lip_, [(X[a] + X[b] + X[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3]), g = lines.filter((l) => e > l).length; /* 料的小数点后头记着它是哪一道面：同一道面抹圆，两道面之间留棱 */ for (const s of [1, -1]) { const K = k + 0.1 * (g + 1) + (s > 0 ? 0 : 0.05); if (up === s > 0) this.tri(F(a, s), F(b, s), F(c, s), K, P(a), P(b), P(c), N(a, g, s), N(b, g, s), N(c, g, s)); else this.tri(F(a, s), F(c, s), F(b, s), K, P(a), P(c), P(b), N(a, g, s), N(c, g, s), N(b, g, s)); } for (const [u, v] of [[a, b], [b, c], [c, a]]) if (S[u] < E && S[v] < E) { const r = v + '_' + u; if (rim.has(r)) rim.delete(r); else rim.set(u + '_' + v, [u, v]); } }
    if (prof[0][1] > 1e-5) for (const [a, b] of rim.values()) { const k = skin(true, P(a)), p = F(a, 1), q = F(b, 1), r = F(b, -1), s = F(a, -1); if (up) { this.tri(p, s, r, k, P(a), P(a), P(b)); this.tri(p, r, q, k, P(a), P(b), P(b)); } else { this.tri(p, r, s, k, P(a), P(b), P(a)); this.tri(p, q, r, k, P(a), P(b), P(b)); } }
    return this;
  }
  /** 现在这个摆法有没有照镜子（照了，正反面就要对调） */
  private flat() { let s = 1; for (const { m } of this.f) { const d = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[3] * (m[1] * m[8] - m[2] * m[7]) + m[6] * (m[1] * m[5] - m[2] * m[4]); if (d < 0) s = -s; } return s > 0; }
  /** 一片刃：沿着路，宽窄厚薄自己给。两头收尖 */
  leaf(path: V3[], w: (f: number) => number, t: (f: number) => number, m: Skin, o: { up?: V3; mid?: number } = {}) { const q = o.mid ?? 0; return this.sweep(path, (f) => { const a = Math.max(w(f), 1e-4), b = Math.max(t(f), 1e-4); return [[a, 0], [a * q, b], [-a, 0], [a * q, -b]]; }, m, { up: o.up }); }
  /** 切了角的方块 */
  box(c: V3, w: number, h: number, d: number, e: number, m: number) { const s = (y: number, k: number): [number, P2[]] => [c[1] + y, slab(w - k, d - k, e).map(([x, z]): P2 => [x + c[0], z + c[2]])]; return this.stack([s(-h, e), s(-h + e, 0), s(h - e, 0), s(h, e)], m); }
  /** 宝石：上下两个尖，中间一圈 */
  gem(c: V3, r: number, h: number, m: number, n = 6, table = 0.0) { return this.stack([[c[1] - h, gon(1e-4, n)], [c[1] - h * 0.15, gon(r, n)], [c[1] + h * 0.15, gon(r, n)], [c[1] + h, gon(Math.max(1e-4, r * table), n)]].map(([y, s]) => [y as number, (s as P2[]).map(([x, z]): P2 => [x + c[0], z + c[2]])]), m, { a: false, b: table > 0 }); }

  /** 收工：同一个角上差不多朝向的面抹圆，差得多的留成棱；再量一量哪儿是缝 */
  /** even：缝里的明暗抹匀几遍（网格细的时候不抹会一格一格的） */
  done(crease = 34, even = 0): Mesh {
    const { t } = this, n = t.length / 18, N: V3[] = [], K = new Map<number, number[]>(), at3 = (p: V3) => ((Math.round(p[0] * 4000) + 16384) * 32768 + Math.round(p[1] * 4000) + 16384) * 32768 + Math.round(p[2] * 4000) + 16384, cs = Math.cos((crease * Math.PI) / 180), P = (i: number): V3 => [t[i * 6], t[i * 6 + 1], t[i * 6 + 2]], W: number[] = [];
    for (let i = 0; i < n; i++) { const c = cross(sub(P(i * 3 + 1), P(i * 3)), sub(P(i * 3 + 2), P(i * 3))); W.push(len(c)); N.push(unit(c)); for (let j = 0; j < 3; j++) { const p = P(i * 3 + j), k = at3(p); const l = K.get(k); if (l) l.push(i); else K.set(k, [i]); } }
    const lo: V3 = [9, 9, 9], hi: V3 = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) for (let k = 0; k < 3; k++) { const v = t[i * 6 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    // 缝里多暗：把它放进一格格的小方块里，从每个角往外看，看得见多少天
    const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), g = big / 96, D = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / g) + 3), G = new Uint8Array(D[0] * D[1] * D[2]), cell = (p: V3) => { const x = Math.floor((p[0] - lo[0]) / g) + 1, y = Math.floor((p[1] - lo[1]) / g) + 1, z = Math.floor((p[2] - lo[2]) / g) + 1; return x < 0 || y < 0 || z < 0 || x >= D[0] || y >= D[1] || z >= D[2] ? -1 : (z * D[1] + y) * D[0] + x; };
    for (let i = 0; i < n; i++) { const a = P(i * 3), b = P(i * 3 + 1), c = P(i * 3 + 2), m = Math.min(40, Math.ceil(Math.max(len(sub(b, a)), len(sub(c, a)), len(sub(c, b))) / g) + 1); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const x = u / m, y = v / m, z = 1 - x - y, q = cell([a[0] * z + b[0] * x + c[0] * y, a[1] * z + b[1] * x + c[1] * y, a[2] * z + b[2] * x + c[2] * y]); if (q >= 0) G[q] = 1; } }
    const RAY: V3[] = Array.from({ length: 18 }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / 18, a = i * 2.39996, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r, z]; });
    const sky = (p: V3, m: V3) => { let s = 0, w = 0; for (const r of RAY) { const d = dot(r, m); if (d < 0.12) continue; w += d; let free = 1; for (let k = 0; k < 9; k++) { const q = cell([p[0] + (m[0] * 1.9 + r[0] * (k + 0.4)) * g, p[1] + (m[1] * 1.9 + r[1] * (k + 0.4)) * g, p[2] + (m[2] * 1.9 + r[2] * (k + 0.4)) * g]); if (q >= 0 && G[q]) { free = k / 11; break; } } s += d * free; } return w ? s / w : 1; };
    const some = new Map<string, number>(), near = (p: V3, m: V3) => { const k = p.map((v) => Math.round(v / g)).join() + m.map((v) => Math.round(v * 1.2)).join(); let v = some.get(k); if (v === undefined) some.set(k, v = sky(p, m)); return v; };
    const G2 = new Map<number, Map<number, V3>>(), V = new Map<number, number[]>(), out: number[] = [], ix: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const q = i * 3 + j, p = P(q), key = at3(p); const ml = t[q * 6 + 5], one = ml % 1 > 0.01, was = one ? G2.get(key) : undefined; let m = this.own[q] || was?.get(ml); if (!m) { let s: V3 = [0, 0, 0]; for (const f of K.get(key)!) if (t[f * 18 + 5] === t[q * 6 + 5] && (dot(N[f], N[i]) > cs || t[q * 6 + 5] % 1 > 0.01)) s = [s[0] + N[f][0] * W[f], s[1] + N[f][1] * W[f], s[2] + N[f][2] * W[f]]; m = unit(s); if (one) { if (was) was.set(ml, m); else G2.set(key, new Map([[ml, m]])); } } const a0 = Math.round(m[0] * 60), a1 = Math.round(m[1] * 60), a2 = Math.round(m[2] * 60), a3 = t[q * 6 + 5], a4 = Math.round(t[q * 6 + 3] * 500), a5 = Math.round(t[q * 6 + 4] * 500); let same = V.get(key); if (!same) V.set(key, same = []);
      let v = -1; for (let e = 0; e < same.length; e += 7) if (same[e] === a0 && same[e + 1] === a1 && same[e + 2] === a2 && same[e + 3] === a3 && same[e + 4] === a4 && same[e + 5] === a5) { v = same[e + 6]; break; } if (v < 0) { v = out.length / MESH_N; same.push(a0, a1, a2, a3, a4, a5, v); out.push(...p, ...m, t[q * 6 + 3], t[q * 6 + 4], Math.floor(a3), even ? near(p, m) : sky(p, m)); } ix.push(v);
    }
    if (even) { const at: number[] = [], id = new Map<string, number>(), vn = out.length / MESH_N; for (let i = 0; i < vn; i++) { const o = i * MESH_N, k = [out[o], out[o + 1], out[o + 2]].map((v) => Math.round(v * 4000)).join() + (out[o + 5] > 0 ? '+' : '-'); let q = id.get(k); if (q === undefined) id.set(k, q = id.size); at.push(q); } let A = new Float32Array(id.size), C = new Float32Array(id.size); for (let i = 0; i < vn; i++) { A[at[i]] += out[i * MESH_N + MESH_N - 1]; C[at[i]]++; } A = A.map((v, i) => v / C[i]); for (let n = 0; n < even; n++) { const B = A.slice(), K = new Float32Array(id.size).fill(1); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [at[ix[i]], at[ix[i + 1]], at[ix[i + 2]]]; B[a] += A[b] + A[c]; B[b] += A[a] + A[c]; B[c] += A[a] + A[b]; K[a] += 2; K[b] += 2; K[c] += 2; } A = B.map((v, i) => v / K[i]); } for (let i = 0; i < vn; i++) out[i * MESH_N + MESH_N - 1] = A[at[i]]; }
    return { d: new Float32Array(out), ix: out.length / MESH_N > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), tris: n, box: [lo, hi] };
  }
}
