// 风：无风。白飞羽黑覆羽的一对翅膀先张开；一张比屏幕还高的弓，拉满了正对着你，全世界的风都朝弦上涌。
// 箭擦着镜头过去，又从你身后钻回来，贴着页面跑一圈，那一点成了真空，整页打着旋被吸进去。静半拍。然后翅膀一扇，空气砸回来。
import { back, inn, io, out, TAU } from '../kit';
import { biggest, boxes, heft, lift } from './boxes';
import type { Box, Slab } from './page';
import { camera, cross, HOME, norm, ring as shake_, run, rush, type Key } from './move';
import { along, clamp, cloud, go, hero, jolt, lerp, safe, shafts, span } from './stage';
import { hump, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { DRESS, plume, plumes, wings } from './plumage';
import { trail, type Play } from './sig-kit';
import { CORD_X, NOCK_Y } from './smith';

const AIR: V3 = [0.5, 0.95, 0.84], DEEP: V3 = [0.1, 0.5, 0.48], WHITE: V3 = [0.93, 1, 0.98], KEY: V3 = [1.0, 1.16, 1.14], EDGE: V3 = [0.45, 0.95, 0.88], CS: [V3, V3, V3] = [WHITE, AIR, AIR];
type BowOpt = { at: V3; size: number; rx?: number; ry?: number; rz?: number; /** 直接给朝向 */ face?: Float32Array; smear?: Parameters<typeof hero>[3] extends infer T | undefined ? T extends { smear?: infer U } ? U : never : never; /** 拉开几成 */ pull: number; /** 弦在抖 */ shake?: number; k?: number; dis?: number; sweep?: number; flash?: number; string?: number };
/** 弓和弦。返回：弦上搭箭的那一点、握把那一点 */
export function bow(b: Scene, x: Parameters<Play['cast']>[2], o: BowOpt): { nock: V3; grip: V3; m: Float32Array } {
  const m = o.face || turn(o.rx || 0, o.ry || 0, o.rz || 0), z = o.size, k = o.k ?? 1, sx = z * CORD_X;
  hero(b, x, 'bow', { size: z, m, at: o.at, k, dis: o.dis, sweep: o.sweep, flash: o.flash, smear: o.smear, key: [0.95, 1.08, 1.06], em: 1 + 0.9 * o.pull, halo: 0.1 });
  const nock = along(m, o.at, 0, sx + z * (0.42 * o.pull + 0.05 * (o.shake || 0)), 0.02), grip = along(m, o.at, 0, -0.36 * z, 0.05), T = along(m, o.at, z * NOCK_Y, sx, 0), U = along(m, o.at, -z * NOCK_Y, sx, 0), q = (o.string ?? 1) * k; if (q > 0.01) for (const E of [T, U]) b.band([0, 0.25, 0.5, 0.75, 1].map((f) => go(E, nock, f)), { wide: () => 0.016 * z ** 0.5, mat: 0, k: 1.5 * q, a: AIR, w: WHITE });
  return { nock, grip, m };
}
/** 风拧成的箭：几股气流绕着一根看不见的轴往尖上收 */
export function bolt(b: Scene, a: V3, z: V3, o: { k: number; r: number; spin?: number; n?: number }) {
  if (o.k <= 0.01) return; const d: V3 = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], l = Math.hypot(...d) || 1, u: V3 = [d[0] / l, d[1] / l, d[2] / l], v0: V3 = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], c1: V3 = [u[1] * v0[2] - u[2] * v0[1], u[2] * v0[0] - u[0] * v0[2], u[0] * v0[1] - u[1] * v0[0]], cl = Math.hypot(...c1), e1: V3 = [c1[0] / cl, c1[1] / cl, c1[2] / cl], e2: V3 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]], n = o.n ?? 6, tt = b.t * (o.spin ?? 13);
  const P = (f: number, i: number): V3 => { const an = (i / n) * TAU + f * 7.5 - tt, r = o.r * (0.16 + 0.95 * Math.sin(Math.min(1, f * 1.08) * Math.PI) ** 0.8 * (1 - 0.45 * f)) * (i % 2 ? 0.62 : 1), q = Math.cos(an) * r, w = Math.sin(an) * r; return [a[0] + d[0] * f + e1[0] * q + e2[0] * w, a[1] + d[1] * f + e1[1] * q + e2[1] * w, a[2] + d[2] * f + e1[2] * q + e2[2] * w]; };
  for (let i = 0; i < n; i++) b.band(Array.from({ length: 34 }, (_, j) => P(j / 33, i)), { wide: (f) => o.r * (i % 2 ? 0.12 : 0.34) * Math.sin(Math.min(1, f * 1.04) * Math.PI), mat: i % 3 === 0 ? 0 : 6, k: o.k * (i % 2 ? 0.9 : 0.75), a: i % 2 ? AIR : [0.7, 0.96, 0.92], b: DEEP, w: WHITE, fade: (f) => Math.sin(Math.min(1, f * 1.02) * Math.PI) ** 0.5 });
  b.band([a, go(a, z, 0.33), go(a, z, 0.66), z], { wide: (f) => o.r * 0.16 * (1 - Math.abs(f - 0.6)), mat: 0, k: 1.5 * o.k, a: AIR, w: [1, 1, 1] });
}
/** 从四面八方涌向一点的风丝 */
function inflow(b: Scene, to: V3, k: number, n: number, seed: number, far = 3.2) { if (k <= 0.01) return; for (let i = 0; i < n; i++) { const r = (j: number) => b.r(i + seed, 300 + j), f = (b.t * (0.7 + 0.5 * r(0)) + r(1)) % 1, a = r(2) * TAU, R = far * (0.6 + 0.5 * r(3)), P = (g: number): V3 => { const h = clamp(1 - g), rr = R * h ** 1.5, an = a + 1.5 * h; return [to[0] + Math.cos(an) * rr, to[1] + Math.sin(an) * rr * 1.25, to[2] + (r(4) - 0.3) * 1.3 * h]; }, g = f * 1.25; b.band(Array.from({ length: 9 }, (_, j) => P(g - 0.28 * (1 - j / 8))), { wide: () => 0.018 + 0.035 * r(5), mat: 0, k: 0.75 * k * Math.sin(Math.min(1, f) * Math.PI), fade: (u) => u * u, a: AIR, w: WHITE }); } }

/** 过这些点的一条弯路，n 等分 */
function way(P: [number, number][], n: number): [number, number][] {
  const O: [number, number][] = [], m = P.length - 1, at = (i: number) => P[clamp(i, 0, m) | 0];
  for (let i = 0; i <= m * 24; i++) { const f = i / 24, j = Math.min(m - 1, Math.floor(f)), u = f - j, a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2), h = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); O.push([h(0), h(1)]); }
  const L = [0]; for (let i = 1; i < O.length; i++) L.push(L[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]));
  const R: [number, number][] = []; let j = 0; for (let i = 0; i <= n; i++) { const w = (L[L.length - 1] * i) / n; while (j < L.length - 2 && L[j + 1] < w) j++; const u = (w - L[j]) / Math.max(1e-3, L[j + 1] - L[j]); R.push([O[j][0] + (O[j + 1][0] - O[j][0]) * u, O[j][1] + (O[j + 1][1] - O[j][1]) * u]); }
  return R;
}
const route = (w: number, h: number, c0: [number, number]) => way([[c0[0], c0[1]], [w * 0.1, h * 0.42], [w * 0.05, h * 0.24], [w * 0.4, h * 0.17], [w * 0.92, h * 0.27], [w * 0.8, h * 0.41], [w * 0.2, h * 0.5], [w * 0.06, h * 0.66], [w * 0.34, h * 0.86], [w * 0.88, h * 0.82], [w * 0.92, h * 0.64], [c0[0], c0[1]]], 100);
/** 箭贴着页面拐着弯跑：它经过的字一个个被掀起来又放下，像风吹过麦田。返回箭头此刻在哪儿 */
function gust(b: Scene, p: number, t0: number, t1: number, c0: [number, number]): V3 | null {
  const { w, h } = b, D = b.dur, u0 = seg(p, t0, t1); if (u0 <= 0 || p > t1 + 0.9 / D) return null;
  const P = route(w, h, c0), N = P.length - 1, I = Math.min(N, Math.floor(u0 * N)), C: Slab[] = [], U: Slab[] = [], fly = (t1 - t0) * D; let cnt = 0;
  for (const q of b.plan?.lines || []) { const m = Math.max(1, Math.round(q[2] / Math.max(9, q[3] * 0.98))), cw = q[2] / m; for (let i = 0; i < m && cnt < 130; i++) {
    const X = q[0] + (i + 0.5) * cw, Y = q[1] + q[3] / 2; let best = 66, bi = -1; for (let j = 0; j <= I; j++) { const d = Math.hypot(P[j][0] - X, P[j][1] - Y); if (d < best) { best = d; bi = j; } else if (bi >= 0 && j > bi + 14) break; } if (bi < 0) continue;
    const u = ((p - t0) * D - (bi / N) * fly - 0.05 * b.r(cnt, 99)) / 0.85; if (u <= 0 || u >= 1) continue; const a = P[Math.max(0, bi - 2)], c = P[Math.min(N, bi + 2)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, dx = (c[0] - a[0]) / l, dy = (c[1] - a[1]) / l, e = Math.sin(Math.min(1, u * 1.25) ** 0.6 * Math.PI) * (1 - best / 110); if (e <= 0.01) continue; cnt++;
    const box: Box = [q[0] + i * cw, q[1] - 1, cw, q[3] + 2, 2]; U.push({ box, shape: 4, k: Math.min(1, e * 9) }); C.push({ box, at: [dx * 0.2 * e, -dy * 0.2 * e + 0.07 * e, 0.5 * e], m: turn(dy * 0.9 * e, dx * 0.9 * e, (b.r(cnt, 100) - 0.5) * 1.1 * e), lit: 1.25 / Math.max(0.5, b.amb), em: 0.10 * e, size: 1 + 0.25 * e, thick: 0 });
  } }
  b.slabs([...U, ...C]); if (u0 >= 1) return null;
  const Q: V3[] = []; for (let j = Math.max(0, I - 24); j <= I; j++) Q.push(b.on(P[j][0], P[j][1], 0.25)); if (Q.length > 3) { const n = Q.length - 1; for (let o = 0; o < 5; o++) b.band(Q.map((v, j): V3 => { const f = j / n, g = 0.13 * (1 - f) + 0.015, a = f * 9 - b.t * 14 + o * 1.26; return [v[0] + Math.cos(a) * g, v[1] + Math.sin(a) * g, v[2]]; }), { wide: (f) => 0.03 + 0.05 * f * (o % 2), mat: o % 2 ? 6 : 0, k: 0.8, fade: (f) => f ** 1.3, a: AIR, b: DEEP, w: WHITE }); }
  const e = Q[Q.length - 1]; b.star(e[0], e[1], 0.3, 1.5, WHITE).glow(e[0], e[1], 0.4, 0.6, AIR); return e;
}
/** 真空一开，小框一个个脱手，打着旋被吸进去，越来越小；大框只是被扯得翘起来。空气砸回来，全被弹出来，晃两下落回原处 */
function pulled(b: Scene, p: number, H: V3, o: { land: number; boom: number }) {
  const { land, boom } = o, D = b.dur, q0 = (p - boom) * D, all = boxes(b, 16, 26, 14), big = biggest(all); if (p < land || q0 > 1.5) return; const hp = b.px(H), far = Math.hypot(b.w, b.h) * 0.55;
  b.slabs(lift(b, all, (q, i, c) => {
    const w = heft(b, q), r = (j: number) => b.r(i, 340 + j), home = b.on(...c), d = Math.hypot(c[0] - hp[0], c[1] - hp[1]) / far, heavy = w > 0.62 || i === big, dx = home[0] - H[0], dy = home[1] - H[1], a0 = Math.atan2(dy, dx), R0 = Math.hypot(dx, dy);
    if (q0 < 0) { const k = inn(seg(p, land + 0.02 + 0.05 * d + 0.02 * r(0), heavy ? boom : boom - 0.035 + 0.01 * r(1))), z = heavy ? 0.45 * k : k, a = a0 + 3.6 * z * z, R = R0 * (1 - z); if (k <= 0) return null; return { e: 1, up: 0, at: [H[0] + Math.cos(a) * R - home[0], H[1] + Math.sin(a) * R - home[1], 0.28 * Math.sin(k * Math.PI)], pit: clamp(k * 8), shade: 0.6 * (1 - k), rx: 0.9 * Math.sin(k * 5 + i) * (heavy ? 0.4 : 1), ry: 0.9 * Math.sin(k * 4 + i * 2) * (heavy ? 0.4 : 1), rz: 3.6 * z * z, size: 1 - 0.94 * z ** 1.6, k: 1 - seg(z, 0.94, 1), lit: (1.2 - 0.5 * k) / Math.max(0.5, b.amb) }; }
    const e = q0 / (0.62 + 0.25 * d), g = clamp(e), fly = 1 - (1 - g) ** 3, ov = Math.exp(-q0 * 3.4) * Math.cos(q0 * 11 - d * 2), s0 = heavy ? 0.55 : 0.02, k = lerp(s0, 1, fly), over = 0.22 * Math.sin(Math.min(1, e) * Math.PI); if (q0 > 1.4) return null;
    return { e: 1, up: 0, at: [lerp(H[0], home[0], heavy ? 0.55 + 0.45 * fly : fly) + dx * over - home[0], lerp(H[1], home[1], heavy ? 0.55 + 0.45 * fly : fly) + dy * over - home[1], (heavy ? 0.3 : 0.9) * Math.sin(Math.min(1, e) * Math.PI)], pit: 1 - seg(e, 0.8, 1), rx: 0.5 * ov * (r(2) - 0.5) * 2, ry: 0.6 * ov * (r(3) - 0.5) * 2, rz: 0.4 * ov * (r(4) - 0.5) * 2, size: k, lit: (1.15 + 0.5 * Math.exp(-q0 * 6)) / Math.max(0.5, Math.min(1, b.amb)) };
  }));
}

/** 弓的姿势：[握把 x y z，箭朝哪儿 x y z，弓的上梢朝哪儿 x y z，多大] */
const BOW: Key[] = [[0.03, [-1.5, 1.5, -0.6, -0.7, 0.3, -0.6, 0.6, 0.7, 0.3, 1.5]], [0.105, [0.36, -0.10, 0.12, -0.90, 0.25, 0.10, 0.25, 1, 0.15, 1.72], 'over'], [0.14, [0.34, -0.14, 0.14, -0.80, 0.22, 0.35, 0.2, 1, 0.1, 1.76]], [0.235, [0.20, -0.30, 0.20, -0.27, 0.17, 0.95, 0.42, 1, -0.06, 1.80]], [0.27, [0.19, -0.31, 0.21, -0.26, 0.17, 0.95, 0.42, 1, -0.06, 1.80]], [0.283, [0.24, -0.33, 0.04, -0.26, 0.20, 0.94, 0.44, 1, -0.06, 1.80], 'out'], [0.31, [0.20, -0.40, 0.05, -0.55, 0.2, 0.7, 0.4, 1, 0, 1.80]], [0.365, [2.3, -1.9, 1.2, -1, 0.6, 0.2, 0.8, 0.6, 0.4, 1.8], 'in']];
/** 弓的三根轴：上梢是 y，箭去的方向是 -x */
/** 弓怎么拿：[_, _, _, 箭朝哪儿 x y z, 弓的上头朝哪儿 x y z] */
export const bowed = (v: number[]): Float32Array => { const d = norm([v[3], v[4], v[5]]), x: V3 = [-d[0], -d[1], -d[2]], u: V3 = [v[6], v[7], v[8]], w = u[0] * x[0] + u[1] * x[1] + u[2] * x[2], y = norm([u[0] - x[0] * w, u[1] - x[1] * w, u[2] - x[2] * w]), z = cross(x, y); return new Float32Array([...x, ...y, ...z]); };
const SHOT: Key[] = [[0, HOME], [0.10, [0.22, -0.34, 0.03, 0, 0, 0, 1.6], 'out'], [0.24, [-0.14, -0.20, -0.05, 0, 0, 0.05, 1.8]], [0.272, [-0.15, -0.20, -0.06, 0, 0, 0.08, 1.85]], [0.296, [0.18, -0.10, 0.10, 0, 0, -0.10, 1.95], 'whip'], [0.33, [0.10, -0.42, 0.04, 0, 0, 0.0, 1.75]], [0.455, [0, -0.46, 0, 0, 0, 0.05, 1.7]], [0.60, [0, -0.14, 0.42, 0, 0, 0.42, 1.9]], [0.632, [0, -0.04, 0.55, 0, 0, 0.62, 2.0]], [0.652, [0, 0.22, -0.10, 0, 0, -0.65, 1.95], 'out'], [0.74, [0.16, 0.06, 0.03, 0, 0, -0.30, 1.6]], [0.80, [0.12, 0.02, 0, 0, 0, -0.12, 1.4]], [0.885, HOME], [1, HOME]];

const SMALL: Key[] = [[0, [-1.0, 1.4, -0.6, -0.7, 0.3, -0.6, 0.6, 0.7, 0.3, 0.9]], [0.18, [0.24, -0.14, 0.02, -0.90, 0.22, 0.15, 0.22, 1, 0.12, 1.02], 'over'], [0.28, [0.24, -0.16, 0.04, -0.78, 0.20, 0.38, 0.2, 1, 0.1, 1.02]], [0.48, [0.16, -0.24, 0.10, -0.28, 0.17, 0.95, 0.40, 1, -0.06, 1.04]], [0.56, [0.15, -0.24, 0.10, -0.27, 0.17, 0.95, 0.40, 1, -0.06, 1.04]], [0.59, [0.19, -0.26, -0.06, -0.27, 0.20, 0.94, 0.42, 1, -0.06, 1.04], 'out'], [1, [0.24, -0.34, -0.10, -0.42, 0.2, 0.86, 0.4, 1, 0, 1.04]]];
export const vacuum: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, w = b.w, h = b.h, loose = 0.27, back0 = 0.312, land = 0.455, boom = 0.64, s = (p - loose) * D, q = (p - boom) * D, H: V3 = [0, -0.38, -0.2], hp = b.px(H), egg = b.combo >= 3; b.A = AIR; b.B = DEEP; b.W = WHITE; b.key = KEY; b.edge = EDGE; b.sun = [-0.5, 0.85, 0.75];
    // 镜头：先仰着看弓；箭一出手跟着甩头；箭贴着页面跑，镜头侧着身子跟它拐弯；真空那会儿一边打转一边往里栽；空气砸回来，被一把推开
    { const c = run(p, SHOT), k = span(p, back0, back0 + 0.03, land - 0.01, land + 0.03); if (k > 0) { const P = route(w, h, hp), n = P.length - 1, at = (u: number) => P[clamp(Math.round(u * n), 0, n) | 0], u = seg(p, back0, land), m = [0, 0.03, 0.06, 0.09].map((d) => at(u - d + 0.03)), ex = m.reduce((v, q_) => v + q_[0], 0) / 4 / w - 0.5, ey = 0.5 - m.reduce((v, q_) => v + q_[1], 0) / 4 / h, r0 = at(u - 0.08), r1 = at(u + 0.05); c[0] += -0.45 * ex * k; c[2] += 0.20 * k * clamp((r1[0] - r0[0]) / w * 2.2, -1, 1); c[3] -= 0.35 * ex * k; c[4] -= 0.55 * ey * k; c[5] += 0.28 * k; } c[1] += 0.10 * shake_(q, 2.4, 3.6); camera(b, 0, [[0, c]], { piv: [0, -0.2, 0], hand: 1 }); }
    const dark = 0.6 * span(p, 0, 0.1, 0.86, 0.97), pull = io(seg(p, 0.12, 0.245)) * +(p < loose), hush = io(seg(p, 0.03, 0.2)) * (1 - out(seg(p, boom, boom + 0.1))), suck = (0.5 * io(seg(p, land + 0.01, land + 0.11)) + 0.5 * inn(seg(p, land + 0.055, boom - 0.035))) * +(q < 0), ring = q > 0 ? Math.exp(-q * 3.2) * Math.cos(q * 13) : 0;
    b.amb = 1 - dark * (q > 0 ? 0.55 : 1 - 0.95 * suck) + 0.5 * Math.exp(-Math.max(0, q) * 7) * +(q > 0); b.post.front = clamp(dark * 3); b.post.tint = [0, 0.012 * dark, 0.012 * dark];
    b.sheet('whirl', [hp[0], hp[1], q < 0 ? suck + 0.05 * pull : -0.8 * ring, 4.6], [0.85 * hush, q < 0 ? 3 + 130 * suck ** 5 : 0, 0.5 * pull + 0.25 * hump(p, 0.02, 0.1, 0.16) + 0.4 * Math.exp(-Math.max(0, q) * 2) * +(q > 0), 0]);
    shafts(b, 0.42 * dark * (1 - suck), { n: 5, lean: 0.4, wide: 0.36, c: [0.62, 1, 0.92], seed: 31 });

    // 翅膀：从背后一层层展开，拉弓的时候往上举，放箭那一下往前一扑
    const open = seg(p, 0.03, 0.16), gone = seg(p, 0.30, 0.365), flap = out(seg(p, loose, loose + 0.03)); if (open > 0 && gone < 1) { b.glow(0, 0.2, 2.2, 0.22 * open * (1 - gone), AIR); wings(b, { who: 'wind', at: [0, -0.10, -0.62], size: 1.46, open: out(open), lift: -0.3 + 0.55 * out(open) + 0.55 * pull - 1.3 * flap, curl: 0.15 + 0.62 * io(open) - 0.3 * pull + 0.55 * flap, dis: gone, lit: 1.15 + 0.2 * pull }); }
    // 弓：一阵风卷出来，转到位，拉满，箭尖正对着人
    if (p > 0.03 && p < 0.37) {
      const sh = s > 0 ? Math.exp(-s * 5) * Math.sin(s * 64) : 0, V = run(p, BOW), V0 = run(p - 0.006, BOW), F = bowed(V), far = b.see([V[0], V[1], V[2]]), old = b.see([V0[0], V0[1], V0[2]]), mv: [number, number] = [clamp(old[0] - far[0], -0.7, 0.7), clamp(old[1] - far[1], -0.7, 0.7)], at0: V3 = [V[0] + 0.004 * pull * Math.sin(t * 70), V[1], V[2]], at = along(F, at0, 0, 0.36 * V[9], 0);
      const B = bow(b, x, { at, size: V[9], face: F, pull, shake: sh, smear: Math.hypot(...mv) > 0.03 ? { at: [old[0], old[1], 0], mv } : undefined, dis: 1 - out(seg(p, 0.03, 0.10)), sweep: -1.3 + 2.8 * seg(p, 0.10, 0.26), flash: s > 0 ? 0.12 * Math.exp(-s * 14) : 0 });
      // 箭：从弦上到握把前头，越拉越亮，尖正朝着镜头
      const dir = norm([V[3], V[4], V[5]]), tip: V3 = go(B.nock, B.grip, 1.5), g = b.see(B.nock); inflow(b, B.nock, pull, 26, 0);
      if (p < loose) { bolt(b, B.nock, go(B.nock, tip, 0.25 + 0.75 * pull), { k: 0.95 * io(seg(p, 0.14, 0.21)), r: 0.17 + 0.04 * pull }); const e = b.see(tip); b.glow(g[0], g[1], 0.55, 0.5 * pull, AIR).star(e[0], e[1], 0.30 * Math.min(2, e[2]), 1.0 * pull ** 2, WHITE).bits({ n: 260, way: 'gather', life: 0.8, at: B.nock, r: [0.4, 2.2], w: 1.4, size: [0.004, 0.013], long: 1.4, br: 1.7 * pull, c: CS }); for (let i = 0; i < 2; i++) { const u = (t * 1.6 + i / 2) % 1; b.hoop(0.34 * (1 - u) + 0.05, new Float32Array([...F.slice(6, 9), ...F.slice(3, 6), ...F.slice(0, 3)]), go(B.nock, tip, 1.02 - 0.3 * u), 0.012, 0.8 * pull * Math.sin(u * Math.PI), { mat: 0, c: AIR, n: 48 }); } }
      // 放：箭擦着镜头过去，弦还在嗡嗡地抖
      if (s > 0) {
        const u = seg(p, loose, loose + 0.016), q0 = go(B.nock, tip, 0.6), L = 5.4 * u; if (u < 1) bolt(b, [q0[0] + dir[0] * Math.max(0, L - 1.6), q0[1] + dir[1] * Math.max(0, L - 1.6), q0[2] + dir[2] * Math.max(0, L - 1.6)], [q0[0] + dir[0] * L, q0[1] + dir[1] * L, q0[2] + dir[2] * L], { k: 1.15, r: 0.20, n: 6, spin: 30 });
        jolt(b, s, 1.6, 14); const c = b.see(tip); b.wave(seg(s, 0, 0.35), 3.2, { at: [c[0], c[1]], w: 0.06, push: 0.10, k: 0.14 }).star(c[0], c[1], 0.8, 1.6 * Math.exp(-s * 18), WHITE); for (let i = 0; i < 4; i++) { const v = seg(s, 0.025 * i, 0.30 + 0.05 * i); if (v > 0 && v < 1) b.hoop(0.16 + 0.75 * out(v), new Float32Array([...F.slice(6, 9), ...F.slice(3, 6), ...F.slice(0, 3)]), go(B.grip, [B.grip[0] + dir[0] * 1.5, B.grip[1] + dir[1] * 1.5, B.grip[2] + dir[2] * 1.5], i / 3.4), 0.02, 0.9 * (1 - v) ** 1.5, { mat: 0, c: AIR, n: 60 }); }
      }
    }
    // 从你身后钻回来
    rush(b, 0.9 * hump(p, loose - 0.004, loose + 0.014, loose + 0.045), { v: 15, c: WHITE, r: [0.3, 2.4], n: 60 });
    { const u = seg(p, back0 - 0.022, back0), a0 = b.un([0.75, -0.55, b.cam + 0.4]); if (u > 0 && u < 1) { const e = go(a0, H, inn(u)), a = go(a0, H, Math.max(0, inn(u) - 0.45)); bolt(b, a, e, { k: 1.1, r: 0.16, n: 5, spin: 26 }); } const v = (p - back0) * D; if (v > 0) { const c = b.see(H); jolt(b, v, 0.9, 14); b.wave(seg(v, 0, 0.4), 2.6, { at: [c[0], c[1]], w: 0.05, push: 0.06, k: 0.12 }).star(c[0], c[1], 0.7, 1.7 * Math.exp(-v * 12), WHITE); } }
    gust(b, p, back0, land, hp); pulled(b, p, H, { land, boom });
    // 真空：羽毛、碎屑全打着旋往里掉；越来越静
    if (p > land && q < 0) {
      const c = b.see(H), Fs: Solid[] = Array.from({ length: 34 }, (_, i) => { const r = (j: number) => b.r(i, 310 + j), k = clamp((p - land) / (boom - land) * 1.35 - 0.35 * r(0)), R = lerp(2.9, 0.02, k ** 1.7) * (0.7 + 0.4 * r(1)), a = r(2) * TAU + 5.2 * k ** 1.4 + 0.4 * t * 0.2; return { id: 'feather' as const, at: [H[0] + Math.cos(a) * R * 0.8, H[1] + Math.sin(a) * R * 1.15, 1.5 * (1 - k) * r(3)] as V3, size: (0.1 + 0.16 * r(4)) * (1 - 0.8 * k), rot: [0.7 * Math.sin(k * 9 + i), 0.7 * Math.cos(k * 8 + i), a + 1.2] as V3, ...plume('wind', i), k: clamp((p - land) * 22) * (1 - seg(k, 0.9, 1)), seed: i }; }); b.solids(Fs, { edge: DRESS.wind.edge, key: DRESS.wind.key });
      inflow(b, H, 1.1 * (1 - seg(p, boom - 0.05, boom - 0.025)), 34, 60, 3.6); b.bits({ n: 700, way: 'gather', life: 0.9, at: H, r: [0.4, 3.2], w: 2.4, size: [0.004, 0.015], long: 1.6, br: 1.7 * suck * (1 - seg(p, boom - 0.045, boom - 0.02)), c: CS });
      // 吸干净以后只剩一个针尖大的亮点，半拍，什么声音都没有
      const dot = seg(p, boom - 0.06, boom - 0.025); b.star(c[0], c[1], 0.5 * dot, 1.5 * dot, WHITE).glow(c[0], c[1], 0.5, 0.5 * dot * (0.8 + 0.2 * Math.sin(t * 30)), AIR); for (let i = 0; i < 3; i++) { const u = (seg(p, land, boom) * 2.4 + i / 3) % 1; b.hoop(0.12 + 1.5 * (1 - u) ** 1.6, undefined, [c[0], c[1], 0], 0.02, 0.8 * suck * Math.sin(u * Math.PI) * (1 - dot), { mat: 0, c: AIR }); }
    }
    // 空气砸回来：一圈白雾墙朝外推，页面被整个弹出来
    if (q > 0) {
      const c = b.see(H); jolt(b, q, 2.2, 9); b.post.flash = Math.max(b.post.flash, 0.26 * Math.exp(-q * 13)); b.star(c[0], c[1], 1.1, 2 * Math.exp(-q * 13), WHITE).wave(seg(q, 0, 0.55), 4.4, { at: [c[0], c[1]], w: 0.07, push: 0.12, k: 0.12 }).wave(seg(q, 0.12, 0.85), 3.6, { at: [c[0], c[1]], w: 0.05, push: 0.04, k: 0.08 });
      cloud(b, q, { at: [H[0], H[1], 0.2], n: 16, ring: true, v: 3.6, size: 0.85, life: 0.95, up: 0, k: 1, seed: 7, ash: [0.8, 0.88, 0.9], sun: [1.12, 1.2, 1.22] }); cloud(b, q, { at: [H[0], H[1], 0.4], n: 9, ring: true, v: 1.5, size: 0.6, life: 0.7, up: 0, k: 0.8, seed: 8, ash: [0.8, 0.88, 0.9], sun: [1.12, 1.2, 1.22] });
      b.bits({ n: 1200, age: q, life: 1.5, at: H, v: [0.8, 7.5], drag: 2.4, size: [0.004, 0.017], long: 1.8, br: 1.7, c: CS, turb: 0.3, seed: 31 });
      const F: Solid[] = []; for (let i = 0; i < 30; i++) { const r = (j: number) => b.r(i, 330 + j), a = r(0) * TAU, e = 0.25 + (1 - Math.exp(-q * 3.2)) * (0.5 + 2.2 * r(1)), z = (0.1 + 2.3 * r(2) ** 1.4) * (1 - Math.exp(-q * 3.6)), k = clamp(q * 9 - 0.6) * (1 - seg(q, 0.9 + 0.5 * r(3), 1.5 + 0.4 * r(3))); if (k <= 0.01) continue; F.push({ id: 'feather', at: [H[0] + Math.cos(a) * e + 0.12 * Math.sin(q * 3 + i), H[1] + Math.sin(a) * e * 1.2 - 0.22 * q * q + 0.1 * Math.cos(q * 4 + i), z], size: 0.12 + 0.2 * r(4), rot: [0.8 * Math.sin(q * (3 + 3 * r(5)) + i), 0.8 * Math.cos(q * (2 + 3 * r(6)) + i), r(7) * TAU + q * 3 * (r(8) - 0.5)], ...plume('wind', i), k, blur: z > 1 ? (z - 1) * 2.4 : 0, seed: i }); } b.solids(F.sort((u, v) => u.at[2] - v.at[2]), { edge: DRESS.wind.edge, key: DRESS.wind.key, shadow: [0.05, -0.08, 0.3] });
      // 翅膀一扇，空气砸回来
      { const o0 = seg(p, boom - 0.004, boom + 0.03), g0 = seg(p, 0.735, 0.80); if (g0 < 1) wings(b, { who: 'wind', at: [H[0], H[1] + 0.15, -0.35 + 0.5 * out(o0)], size: 1.5 * (0.3 + 0.7 * out(o0)), open: out(o0), lift: 0.95 - 1.45 * io(seg(p, boom + 0.004, boom + 0.045)) + 0.55 * io(seg(p, boom + 0.05, 0.73)), curl: 0.2 + 1.0 * hump(p, boom, boom + 0.035, boom + 0.10), dis: g0, lit: 1.15 + 0.5 * Math.exp(-q * 6) }); rush(b, 1 * hump(p, boom - 0.002, boom + 0.012, boom + 0.06), { v: 15, at: H, c: WHITE, r: [0.3, 2.6], n: 64 }); }
      plumes(b, egg ? 34 : 16, q - 0.35, { who: 'wind', deep: 1.5, from: [0, b.up + 0.5, 0.35], wide: 1.1, size: [0.08, 0.2], v: 1.15, k: 1 - seg(p, 0.88, 0.96), shadow: [0.05, -0.08, 0.35], seed: 4 });
    }
    // 最后一根羽毛晃晃悠悠落到名字上，停一停，又被吹走
    const f = seg(p, 0.74, 0.91); if (f > 0) { const nm = b.plan?.lines.reduce((m, l) => (l[3] > m[3] && l[2] > 34 && l[1] < h * 0.6 ? l : m), [w * 0.4, h * 0.4, 60, 4, 0] as number[]) || [w * 0.4, h * 0.4, 60, 4], to = b.on(nm[0] + Math.min(nm[2], 60) * 0.7, nm[1] + 2, 0.3), by = inn(seg(p, 0.945, 0.995)), sw = Math.sin(f * 11) * (1 - f), y0 = b.up + 0.4; b.solids([{ id: 'feather', at: [to[0] + 0.5 * sw + 1.6 * by, y0 + (to[1] + 0.06 - y0) * out(f) ** 1.3 + 0.7 * by, 0.3], size: 0.27, rot: [0.5 * sw, 0.7 * sw + 0.2, 1.15 + 0.9 * sw + 1.4 * by], ...plume('wind', 0, 1.06), k: seg(f, 0, 0.06) * (1 - seg(by, 0.8, 1)), seed: 5 }], { edge: EDGE, shadow: [0.06, -0.1, 0.55] }); }
    b.lens.blur += 0.10 * suck * (1 - seg(p, boom - 0.05, boom - 0.02)); b.post.chroma += 0.004 * suck; b.post.bloom = 0.6; safe(b); void back; trail(b, { k: 0.5 });
  },
  lite(b, p, x) {
    // 短的一版：白飞羽黑覆羽一张，弓拉满了对着你，箭擦着镜头过去
    const D = 1.9, loose = 0.56, s = (p - loose) * D, open = seg(p, 0.03, 0.26), pull = io(seg(p, 0.24, 0.50)) * +(p < loose), sh = s > 0 ? Math.exp(-s * 6) * Math.sin(s * 60) : 0, f = 1 - seg(p, 0.82, 0.96), V = run(p, SMALL), F = bowed(V), flap = out(seg(p, loose, loose + 0.06)); b.A = AIR; b.B = DEEP; b.W = WHITE; b.key = KEY; b.edge = EDGE; b.look({ wide: 1.75, yaw: 0.20 - 0.30 * io(seg(p, 0.05, 0.5)), pitch: -0.14 });
    wings(b, { who: 'wind', at: [0, 0.0, -0.60], size: 1.0, open: out(open), lift: -0.3 + 0.55 * out(open) + 0.5 * pull - 1.1 * flap, curl: 0.15 + 0.55 * io(open) - 0.25 * pull + 0.5 * flap, dis: 1 - f, lit: 1.12 });
    const B = bow(b, x, { at: along(F, [V[0], V[1], V[2]], 0, 0.36 * V[9], 0), size: V[9], face: F, pull, shake: sh, k: f, dis: 1 - out(seg(p, 0.02, 0.18)), sweep: -1.3 + 2.8 * seg(p, 0.15, 0.5), flash: s > 0 ? 0.4 * Math.exp(-s * 10) : 0 }), dir = norm([V[3], V[4], V[5]]), tip = go(B.nock, B.grip, 1.5), e = b.see(tip);
    inflow(b, B.nock, pull * 0.9, 14, 0, 2.2); if (p < loose) { bolt(b, B.nock, go(B.nock, tip, 0.25 + 0.75 * pull), { k: 0.95 * io(seg(p, 0.26, 0.38)), r: 0.11 }); b.star(e[0], e[1], 0.24 * Math.min(2, e[2]), pull ** 2, WHITE); }
    else { const L = 4 * seg(p, loose, loose + 0.05), a = (l: number): V3 => [tip[0] + dir[0] * l, tip[1] + dir[1] * l, tip[2] + dir[2] * l]; if (L < 4) bolt(b, a(Math.max(0, L - 1.1)), a(L), { k: 1.1, r: 0.14, n: 5, spin: 26 }); b.wave(seg(s, 0, 0.4), 2.8, { at: [e[0], e[1]], w: 0.06, push: 0.07, k: 0.12 }).star(e[0], e[1], 0.6, 1.6 * Math.exp(-s * 12), WHITE).bits({ n: 260, age: s, life: 0.9, at: B.grip, dir: [dir[0], dir[1], 0.8], v: [0.3, 3], drag: 2.2, size: [0.004, 0.014], long: 1.6, br: 1.6, c: CS }); plumes(b, 14, s * 1.1, { who: 'wind', from: [0, 0.8, 0.35], wide: 1.1, size: [0.10, 0.20], v: 0.85, k: f, seed: 6, deep: 1.7 }); }
    rush(b, 0.8 * hump(p, loose - 0.01, loose + 0.03, loose + 0.12), { v: 14, c: WHITE, r: [0.3, 2.2] });
  },
};
