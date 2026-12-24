// 藤怎么长：茎先走，叶子晚一步一片片撑开；根上的叶子又大又深，越往梢越小越嫩，疏密、角度、叶形都不一样。长好以后只轻轻晃。
import { back, clamp, out, seg } from '../kit';
import type { Cast } from './direct';
import { Grove, type Blade, type Spray } from './flora';
import { curve } from './mesh';
import type { Scene, V3 } from './scene';
import type { IdleIn, View } from './sig-idle';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** 根上、中段、梢上各爱长哪几种叶子 */
const LOW: Blade[] = ['heart', 'arrow', 'ivy', 'heart'], MID: Blade[] = ['ivy', 'palm', 'arrow', 'ovate', 'ivy'], TOP: Blade[] = ['lance', 'tri', 'ovate', 'ivy', 'lance'];
/** 一片叶子什么颜色：深绿、草绿、嫩黄绿，偶尔有一片泛黄的。y 越大越嫩 */
export function green(r: number, y: number): [V3, V3] {
  const D: V3 = [0.075, 0.235, 0.055], M: V3 = [0.155, 0.375, 0.070], Y: V3 = [0.31, 0.50, 0.105], q = clamp(y * 0.75 + (r - 0.5) * 0.75), a = q < 0.5 ? D : M, c = q < 0.5 ? M : Y, k = q < 0.5 ? q * 2 : q * 2 - 1, C: V3 = [lerp(a[0], c[0], k), lerp(a[1], c[1], k), lerp(a[2], c[2], k)];
  return [C, r > 0.955 && y > 0.2 ? [0.42, 0.37, 0.09] : [C[0] * 1.12, C[1] * 1.10, C[2] * 1.02]];
}
export type Row = {
  /** 茎走哪条路（0 根 1 梢） */ at: (u: number) => V3; /** 茎长到几成 */ g: number; n: number; /** 根上多大、梢上多大 */ size: [number, number]; seed: number; /** 只长这几种 */ ids?: Blade[]; /** 从哪儿开始长 */ from?: number; /** 茎长过去多久叶子才撑开（占全长几成） */ late?: number;
  /** 晃得多厉害（被拨了一下、被风吹） */ stir?: number; /** 叶子正面朝哪儿 */ face?: V3; /** 离开茎多远（茎有多粗） */ fat?: (u: number) => number; /** 后头有面墙：叶子别往墙里长 */ wall?: number; young?: number; /** 卷须多不多 */ curls?: number; /** 改一改排好的叶子（断了往下掉的时候用）；返回 null 就不画 */ edit?: (s: Spray, i: number, u: number) => Spray | null;
};
/** 沿着一根茎长叶子 */
export function sprout(G: Grove, b: Scene, o: Row) {
  const { g, n, seed, from = 0.03, late = 0.16, stir = 0 } = o, t = b.t, F = o.face || [b.sun[0] * 0.55, b.sun[1] * 0.45, 0.9], R = (i: number, j: number) => b.r(i + Math.round(seed * 131), 600 + j); let hold = 0;
  for (let i = 0; i < n; i++) {
    // 有的地方挤着两三片，有的地方空一截
    if (R(i, 0) > 0.72) hold += 0.62 / n; else if (R(i, 0) < 0.12) hold -= 0.35 / n; const u = clamp(from + ((i + 0.5 + (R(i, 1) - 0.5) * 0.8) / n) * (1 - from) - hold * 0.5, 0, 0.995); if (u >= g) continue; hold *= 0.6;
    const e0 = seg(g + (g >= 1 ? late * 1.3 : 0), u + late * 0.25, u + late * 1.25), e = Math.max(0, back(e0)); if (e < 0.02) continue; const a = o.at(Math.max(0, u - 0.01)), c = o.at(Math.min(1, u + 0.01)), T = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), at = o.at(u), r = R(i, 2), y = clamp(u * 1.05 + (o.young ?? 0));
    // 绕着茎错开着长，往外撇、往亮处转
    const f = (i % 2 ? 1 : -1) * (1.15 + 0.75 * (R(i, 3) - 0.5)) + (R(i, 4) - 0.5) * 0.9, Sx: V3 = norm([-T[1], T[0], 0.0001]), zz = Math.cos(f), side = Math.sin(f), lift = 0.32 + 0.55 * Math.abs(zz) * (o.wall === undefined ? Math.sign(R(i, 5) - 0.32) : 1), al = 0.25 + 0.55 * R(i, 6), sw = 0.055 * Math.sin(t * (1.1 + 0.6 * r) + i * 1.9 + seed) + stir * (0.6 + 0.8 * R(i, 7)) * Math.sin(t * 13 + i * 2.1), d = norm([Sx[0] * side + T[0] * al + sw * 0.6, Sx[1] * side + T[1] * al - 0.16 + sw * 0.25, lift * 0.62 + T[2] * al + sw * 0.4]);
    const size = lerp(o.size[0], o.size[1], u ** 0.75) * (0.62 + 0.72 * r ** 1.3) * (0.12 + 0.88 * e), P = o.ids || (u < 0.3 ? LOW : u < 0.72 ? MID : TOP), id = P[Math.floor(R(i, 8) * P.length) % P.length], w = o.fat ? o.fat(u) * 0.7 : 0, [C, tip] = green(R(i, 9), y);
    const N = norm([F[0] + (R(i, 10) - 0.5) * 1.25 + sw, F[1] + (R(i, 11) - 0.5) * 1.05, F[2] + sw * 0.5]); let s: Spray | null = { id, at: [at[0] + d[0] * w, at[1] + d[1] * w, Math.max(o.wall === undefined ? -99 : o.wall + 0.012, at[2] + d[2] * w)], d, n: N, size, bend: (0.55 + 0.75 * R(i, 12)) * e0 - 0.9 * (1 - e0) + sw * 1.6, fold: 0.16 + 0.34 * R(i, 13) + 1.15 * (1 - e0), wave: 0.018 + 0.045 * R(i, 14), twist: (R(i, 15) - 0.5) * 0.7 + sw, c: C, tip, from: 0.45, seed: R(i, 16) * 9, flip: R(i, 17) > 0.5 };
    if (o.edit) s = o.edit(s, i, u); if (s) G.leaf(s);
    if (o.curls && R(i, 18) < o.curls && e0 > 0.3) G.curl(at, [Sx[0] * -side + T[0] * 0.7, Sx[1] * -side + T[1] * 0.7, 0.35], size * (0.55 + 0.35 * r), seg(e0, 0.3, 1), i % 2 ? 1 : -1, size * 0.018);
  }
  return G;
}
/** 几个点之间顺顺地走的一条路 */
export function path(Q: V3[], n = 48) { const P = curve(Q, n), m = P.length - 1; return (u: number): V3 => { const x = clamp(u) * m, i = Math.min(m - 1, Math.floor(x)), k = x - i, a = P[i], c = P[i + 1]; return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; }; }
/** 走到 g 为止的一串点 */
export const upto = (at: (u: number) => V3, g: number, n = 40) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * g));
/** 细藤绕着主藤盘上去 */
export const around = (at: (u: number) => V3, r: (u: number) => number, turns: number, ph = 0) => (u: number): V3 => { const p = at(u), a = at(Math.max(0, u - 0.01)), c = at(Math.min(1, u + 0.01)), T = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), S = norm([-T[1], T[0], 0.0001]), Z: V3 = [T[1] * S[2] - T[2] * S[1], T[2] * S[0] - T[0] * S[2], T[0] * S[1] - T[1] * S[0]], q = ph + u * turns * Math.PI * 2, x = Math.cos(q) * r(u), z = Math.sin(q) * r(u); return [p[0] + S[0] * x + Z[0] * z, p[1] + S[1] * x + Z[1] * z, p[2] + S[2] * x + Z[2] * z]; };

/* ---------- 镰刀上的藤 ---------- */
// 都照着图：脖子上绕一圈，顺着杆挂下来两截；几簇亮绿的掌状叶长在刀头和杆上。坐标是图上的像素
const K = 2 / 614, v = (x: number, y: number, z = 0): V3 => [(x - 196) * K, (308 - y) * K, z];
const TWINE: [V3[], number][] = [[[v(238, 98, 0.04), v(258, 112, 0.075), v(262, 134, 0.05), v(246, 154, 0.03), v(218, 163, 0.055), v(201, 152, 0.0), v(200, 138, -0.05), v(214, 128, -0.06)], 0.0125], [[v(203, 205, -0.035), v(195, 222, 0.0), v(198, 248, 0.036), v(216, 285, 0.05), v(232, 310, 0.05), v(214, 324, 0.055), v(196, 346, 0.036), v(184, 366, 0.0)], 0.0088], [[v(204, 405, 0.03), v(202, 428, 0.045), v(196, 450, 0.04), v(186, 478, 0.02), v(186, 505, 0.02), v(193, 522, 0.03)], 0.0080]];
/** 一簇：长在哪儿、几片、朝哪儿、张多开、多大 */
const TUFTS: [V3, number, number, number, number][] = [[v(281, 66, 0.060), 3, 0.75, 2.1, 0.155], [v(280, 86, 0.072), 3, -0.35, 1.7, 0.125], [v(264, 82, 0.086), 3, 1.7, 2.4, 0.115], [v(268, 92, 0.092), 2, -0.5, 1.6, 0.100], [v(252, 96, 0.078), 2, -1.8, 1.3, 0.072], [v(233, 312, 0.055), 2, 0.3, 0.9, 0.125], [v(236, 322, 0.058), 3, -0.75, 1.5, 0.135], [v(222, 320, 0.056), 2, -2.1, 1.6, 0.115], [v(202, 440, 0.050), 3, 0.1, 1.7, 0.090], [v(198, 454, 0.052), 2, -1.2, 1.3, 0.080], [v(174, 436, 0.040), 3, 1.7, 2.2, 0.075], [v(182, 448, 0.045), 2, 3.1, 0.9, 0.100]];
/** 给镰刀缠上藤：m、at、z 是镰刀现在的朝向、位置、大小 */
export function twine(G: Grove, b: Scene, m: Float32Array, at: V3, z: number) {
  const D = (p: V3): V3 => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]], X = (p: V3): V3 => { const q = D(p); return [at[0] + q[0] * z, at[1] + q[1] * z, at[2] + q[2] * z]; };
  TWINE.forEach(([P, w], i) => G.vine(curve(P, 30).map(X), (u) => w * z * (0.65 + 0.35 * Math.sin(u * 3.1)) * (1 - 0.35 * u), { young: [0.45, 0.8], seed: i + 2, sides: 6 }));
  TUFTS.forEach(([p, n, dir, open, l], j) => { for (let i = 0; i < n; i++) { const r = (k: number) => b.r(j * 7 + i, 640 + k), q = n > 1 ? i / (n - 1) - 0.5 : 0, a = dir + q * open, s = 0.05 * Math.sin(b.t * 1.6 + j + i * 2), d = D(norm([Math.cos(a) + s, Math.sin(a), 0.28 + 0.25 * r(0)])), N = D(norm([(r(1) - 0.5) * 0.7, 0.25 + (r(2) - 0.5) * 0.5 + s, 1])), y = 0.45 + 0.45 * r(3); G.leaf({ id: (['palm', 'ivy', 'palm'] as const)[(i + j) % 3], at: X([p[0], p[1], p[2] + 0.006 * i]), d, n: N, size: l * z * (1 - Math.abs(q) * 0.35) * (0.9 + 0.25 * r(4)), bend: 0.5 + 0.6 * r(5) + s, fold: 0.2 + 0.25 * r(6), wave: 0.03, twist: (r(7) - 0.5) * 0.5, c: [0.12 + 0.14 * y, 0.36 + 0.20 * y, 0.05 + 0.04 * y], tip: [0.24 + 0.16 * y, 0.56 + 0.16 * y, 0.08 + 0.04 * y], from: 0.35, seed: j + i * 0.7, flip: r(8) > 0.5 }); } });
  return G;
}

/* ---------- 平时的样子 ---------- */
/** 藤缠着卡：主藤从左下角又粗又老地出来，一会儿钻到卡（人）后头、一会儿搭到前头；对角上再来一根细的。
 *  大卡面分两回画：卡后头一回，卡面上一回（只画搭到前头的那几截），两边是同一根藤，接得上 */
export function thicket(b: Scene, x: Cast, o: IdleIn, V: View) {
  const { k, g, hit: h, fall } = o, { f } = V, t = b.t, big = V.as === 'card', u = big ? V.u : 1, more = Math.min(16, x.leaf || 0), L = f.l, R = f.r, T = f.t, D = f.d, by = <X,>(wide: X, tile: X, poster: X, card: X): X => ({ wide, tile, poster, card })[V.as];
  // 主藤从根上又粗又老地出来，在卡（人）的前头、后头来回穿，越往上越细；另一根从对角上来，细一点。都不走边框
  const M = by<V3[]>([[R + 0.2, D - 0.15, 0.3], [R - 0.45, D + 0.26, 0.32], [R - 1.0, D + 0.62, -0.02], [R - 1.55, D + 0.30, 0.25], [R - 2.1, D + 0.70, -0.05], [R - 2.7, D + 0.42, 0.1]],
    [[L - 0.2, D - 0.2, 0.3], [L + 0.36, D + 0.30, 0.36], [L + 0.12, D + 0.95, 0.05], [L + 0.26, D + 1.55, -0.2], [L + 0.08, T - 0.80, -0.1], [L + 0.34, T - 0.26, 0.05], [L + 0.95, T - 0.16, -0.1]],
    [[L - 0.2, D - 0.2, 0.3], [L + 0.52, D + 0.30, 0.36], [L + 0.20, D + 1.0, 0.05], [L + 0.42, D + 1.65, -0.15], [L + 0.18, T - 0.62, -0.05], [L + 0.55, T - 0.20, 0.05], [L + 1.25, T - 0.24, -0.1]],
    [[L + 0.40 * u, D - 0.62 * u, 0.10], [L + 0.02 * u, D - 0.20 * u, 0.14], [L + 0.20 * u, D + 0.16 * u, 0.12], [L - 0.10 * u, D + 0.50 * u, 0.05], [L + 0.06 * u, D + 0.92 * u, -0.16], [L - 0.12 * u, D + 1.30 * u, -0.02], [L + 0.09 * u, D + 1.72 * u, 0.11], [L - 0.02 * u, T - 0.12 * u, 0.06], [L + 0.34 * u, T + 0.13 * u, -0.05], [L + 0.78 * u, T - 0.05 * u, 0.10]]);
  const S = by<V3[]>([[R + 0.2, T - 0.2, 0], [R - 0.5, T - 0.14, 0.12], [R - 1.1, T - 0.42, -0.1], [R - 1.65, T - 0.16, 0]], [[R + 0.2, D - 0.1, 0.3], [R - 0.40, D + 0.24, 0.36], [R - 0.10, D + 0.75, 0.05], [R - 0.24, D + 1.3, -0.2]], [[R + 0.2, D - 0.1, 0.3], [R - 0.50, D + 0.26, 0.36], [R - 0.16, D + 0.85, 0.05], [R - 0.34, D + 1.45, -0.2]],
    [[R + 0.02 * u, D - 0.60 * u, 0.0], [R + 0.16 * u, D - 0.22 * u, 0.06], [R - 0.16 * u, D + 0.06 * u, 0.12], [R + 0.08 * u, D + 0.42 * u, 0.04], [R - 0.05 * u, D + 0.86 * u, -0.15], [R + 0.11 * u, D + 1.26 * u, 0.0]]);
  const w0 = by(0.062, 0.055, 0.060, 0.050 * u), z0 = by(0.62, 0.62, 0.66, 0.50 * u), z1 = by(0.26, 0.24, 0.28, 0.21 * u), jog = (h >= 0 ? 0.55 * Math.exp(-h * 3.2) : 0) + (fall >= 0 ? 0.6 * Math.exp(-fall * 2.6) : 0), swing = fall >= 0 ? 0.3 * Math.sin(fall * 15) * Math.exp(-fall * 2.6) : 0;
  const drift = (P: (e: number) => V3, a: number) => (e: number): V3 => { const p = P(e), w = 0.018 * u * e; return [p[0] + w * Math.sin(t * 0.8 + e * 4 + a), p[1] + w * 0.6 * Math.cos(t * 0.7 + e * 3 + a), p[2]]; }, m = drift(path(M, 60), 0), s = drift(path(S, 44), 2), G1 = out(clamp(g * 1.15)), G2 = out(clamp(g * 1.4 - 0.4));
  b.grove((G) => {
    const wm = (e: number) => w0 * (1 - 0.80 * e ** 0.8) * Math.min(1, 0.5 + g), ws = (e: number) => w0 * 0.62 * (1 - 0.74 * e), c = around(m, (e) => wm(e) * 1.25 + 0.006 * u, 5.5, 1), room = 0.80 + 0.20 * clamp(more / 8);
    G.vine(upto(m, G1 * room, 66), (e) => wm(e * G1 * room), { young: [0, 0.95 * G1], seed: 2, sides: 9 }); G.vine(upto(c, clamp(G1 * 1.1 - 0.15) * 0.86, 80), (e) => w0 * 0.20 * (1 - 0.6 * e), { young: [0.55, 1], seed: 7, sides: 5 });
    sprout(G, b, { at: m, g: G1 * room + (g >= 1 ? 0.3 : 0), n: Math.round(by(17, 15, 19, 25) + more * 0.9), size: [z0, z1], seed: 1, fat: wm, stir: jog, curls: big ? 0.12 : 0.05, edit: (l, _i, e) => (e > room ? null : l) });
    if (G2 > 0.02) { G.vine(upto(s, G2, 44), (e) => ws(e * G2), { young: [0.25, 1], seed: 4 }); sprout(G, b, { at: s, g: G2 + (g >= 1 ? 0.3 : 0), n: Math.round(by(9, 8, 10, 13) + more * 0.5), size: [z0 * 0.72, z1 * 0.9], seed: 2, fat: ws, stir: jog, young: 0.18, curls: 0.08 }); }
    // 大卡面：卡底下再垂下来几根细的，卡歪它们就荡
    if (big && !V.face) for (let j = 0; j < 3; j++) { const l = (0.34 + 0.20 * b.r(j, 121)) * u * out(g), x0 = lerp(L, R, 0.36 + 0.21 * j), a = (e: number): V3 => [x0 + e * e * (0.07 * Math.sin(t * 0.9 + j * 1.7) - o.lean * 0.7 - swing) * u + 0.022 * u * Math.sin(e * 8 + j), D + 0.06 * u - l * e, -0.06 + 0.10 * e]; G.vine(upto(a, 1, 16), (e) => 0.010 * u * (1 - 0.6 * e), { young: [0.6, 1], seed: j + 11, sides: 5 }); sprout(G, b, { at: a, g: g * 1.35, n: 7, size: [0.17 * u, 0.12 * u], seed: 5 + j, ids: ['ovate', 'lance', 'tri', 'ivy'], young: 0.35, stir: jog + Math.abs(swing) * 0.4, from: 0.18 }); }
    // 花：开在茎的外侧，翻开的次数多了就多开几朵
    const N0 = 1 + Math.min(3, Math.floor(more / 3)); for (let i = 0; i < N0; i++) { const P = i % 2 ? s : m, e = [0.30, 0.52, 0.80, 0.20][i], z = by(0.17, 0.15, 0.18, 0.135 * u) * (1 - 0.12 * i), op = back(clamp(g * 2.4 - 1.35 - 0.12 * i)), a = P(e); if (op > 0.02) G.flower([a[0] + 0.05 * u, a[1] + 0.06 * u, a[2] + 0.13 * u], [0.25 + 0.12 * Math.sin(t * 0.9 + i), 0.18 + 0.1 * Math.cos(t * 0.8 + i) + 0.3 * jog * Math.sin(t * 13), 0.9], z, Math.min(1, op) * (0.88 + 0.08 * Math.sin(t * 0.7 + i)), i % 2 ? [0.94, 0.62, 0.70] : [0.96, 0.91, 0.80], i * 1.7, i + 1); }
  }, big ? { k, card: [L, D, R, T], wall: V.face ? 0 : undefined, dark: 0.55, z: V.face ? [0.002, 60] : undefined, at: V.face ? undefined : V.at[2], layer: 'main' } : { k, wall: by(-0.32, -0.36, -0.36, 0), dark: 0.42, at: V.at[2], layer: 'main' });
}
