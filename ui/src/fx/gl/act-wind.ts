// 风：无风。一张比屏幕还高的弓，拉开的时候全世界的风都朝弦上涌；一箭射进画面深处，那一点成了真空，整页打着旋被吸进去。静半拍。然后空气砸回来。
import { back, inn, io, out, TAU } from '../kit';
import { along, clamp, cloud, flat, go, hero, jolt, lerp, safe, shafts, span } from './stage';
import { CORD, hump, RATIO, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { plumes } from './act-light';
import { trail, type Play } from './sig-kit';
import { armName, type Arm } from './wield';

const AIR: V3 = [0.5, 0.95, 0.84], DEEP: V3 = [0.1, 0.5, 0.48], WHITE: V3 = [0.93, 1, 0.98], KEY: V3 = [1.0, 1.16, 1.14], EDGE: V3 = [0.45, 0.95, 0.88], CS: [V3, V3, V3] = [WHITE, AIR, AIR], cropOf = (u: number) => (!u ? undefined : u < 0.5 ? -(u + 0.02) : u - 0.02);
type BowOpt = { at: V3; size: number; rx?: number; ry?: number; rz?: number; /** 拉开几成 */ pull: number; /** 弦在抖 */ shake?: number; k?: number; dis?: number; sweep?: number; flash?: number; string?: number };
/** 弓和弦。返回：弦上搭箭的那一点、握把那一点 */
export function bow(b: Scene, x: Parameters<Play['cast']>[2], o: BowOpt): { nock: V3; grip: V3; m: Float32Array } {
  const a = (x.arm?.id || x.arm?.kind ? x.arm : { kind: 'bow' }) as Arm, id = armName(a), cu = CORD.get(id) || 0, side = cu && cu < 0.5 ? -1 : 1, ra = RATIO.get(id) ?? 0.55, m = turn(o.rx || 0, o.ry || 0, o.rz || 0), z = o.size, k = o.k ?? 1, sx = z * ra * (cu ? cu * 2 - 1 : 0.9), gx = -side * z * ra * 0.62;
  hero(b, x, 'bow', { size: z, m, at: o.at, k, dis: o.dis, crop: cropOf(cu), sweep: o.sweep, flash: o.flash, key: [0.8, 0.9, 0.9], met: 0.72, deep: 0.1, rim: 0.12, em: 0.04 + 0.05 * o.pull, halo: 0.1, tone: [0.5, 0.52, 0.56] });
  const nock = along(m, o.at, 0, sx + side * z * (0.42 * o.pull + 0.05 * (o.shake || 0)), 0.02), grip = along(m, o.at, 0, gx, 0.05), T = along(m, o.at, z * 0.955, sx, 0.02), U = along(m, o.at, -z * 0.955, sx, 0.02), q = (o.string ?? 1) * k; if (q > 0.01) for (const E of [T, U]) b.band([0, 0.25, 0.5, 0.75, 1].map((f) => go(E, nock, f)), { wide: () => 0.016 * z ** 0.5, mat: 0, k: 1.5 * q, a: AIR, w: WHITE });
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

export const vacuum: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, w = b.w, h = b.h, loose = 0.345, land = 0.385, boom = 0.6, s = (p - loose) * D, q = (p - boom) * D, H: V3 = [0, -0.38, -0.2], hp = b.px(H), egg = b.combo >= 3; b.A = AIR; b.B = DEEP; b.W = WHITE; b.key = KEY; b.edge = EDGE; b.sun = [-0.5, 0.85, 0.75];
    const dark = 0.6 * span(p, 0, 0.1, 0.86, 0.97), pull = io(seg(p, 0.15, 0.31)) * +(p < loose), hush = io(seg(p, 0.03, 0.2)) * (1 - out(seg(p, boom, boom + 0.1))), suck = (0.55 * io(seg(p, land, 0.5)) + 0.45 * inn(seg(p, 0.44, 0.565))) * +(q < 0), ring = q > 0 ? Math.exp(-q * 3.2) * Math.cos(q * 13) : 0;
    b.amb = 1 - dark * (q > 0 ? 0.55 : 1 - 0.95 * suck) + 0.5 * Math.exp(-Math.max(0, q) * 7) * +(q > 0); b.post.front = clamp(dark * 3); b.post.tint = [0, 0.012 * dark, 0.012 * dark];
    b.sheet('whirl', [hp[0], hp[1], q < 0 ? suck + 0.05 * pull : -0.8 * ring, 4.6], [0.85 * hush, q < 0 ? 3 + 130 * suck ** 5 : 0, 0.5 * pull + 0.25 * hump(p, 0.02, 0.1, 0.16) + 0.4 * Math.exp(-Math.max(0, q) * 2) * +(q > 0), 0]);
    shafts(b, 0.42 * dark * (1 - suck), { n: 5, lean: 0.4, wide: 0.36, c: [0.62, 1, 0.92], seed: 31 });

    // 弓：一阵风卷出来，转到位，拉满
    const come = out(seg(p, 0.02, 0.13)), aim_ = io(seg(p, 0.1, 0.24)), away = inn(seg(p, 0.375, 0.45)), sh = s > 0 ? Math.exp(-s * 5) * Math.sin(s * 64) : 0;
    if (p < 0.46) {
      const at: V3 = [lerp(0.1, 0.1, aim_) + 0.02 * Math.sin(t * 1.1), -0.5 + 0.02 * Math.sin(t * 1.5) + (1 - come) * -0.5, lerp(0.1, 0.42, aim_) + 0.1 * pull + away * 1.6], B = bow(b, x, { at, size: 1.86, ry: lerp(1.5, 0.0, come) - 0.62 * aim_ - 0.05 * sh, rz: lerp(0.5, 0.0, come) - 0.1 * aim_ + 0.012 * pull * Math.sin(t * 70) + 0.03 * sh, rx: 0.05, pull, shake: sh, k: 1 - seg(away, 0.3, 1), dis: Math.max(0, 1 - come * 1.4), sweep: -1.3 + 2.8 * seg(p, 0.12, 0.33), flash: s > 0 ? 0.12 * Math.exp(-s * 14) : 0 });
      // 箭：从弦上到握把前头，越拉越亮
      const tip: V3 = go(B.nock, B.grip, 1.42), g = flat(B.nock); inflow(b, B.nock, pull, 26, 0); if (p < loose) { bolt(b, B.nock, go(B.nock, tip, 0.25 + 0.75 * pull), { k: 0.95 * io(seg(p, 0.17, 0.26)), r: 0.2 + 0.05 * pull }); const e = flat(tip); b.glow(g[0], g[1], 0.55, 0.5 * pull, AIR).star(e[0], e[1], 0.35, 1.1 * pull ** 2, WHITE).bits({ n: 260, way: 'gather', life: 0.8, at: B.nock, r: [0.4, 2.2], w: 1.4, size: [0.004, 0.013], long: 1.4, br: 1.7 * pull, c: CS }); }
      // 放：箭钻进画面深处，身后拖一条气浪；弦还在嗡嗡地抖
      if (s > 0) { jolt(b, s, 1.2, 16); const e = seg(p, loose, land); if (e < 1) { const a0 = B.nock, P = (f: number): V3 => go(a0, [H[0], H[1], -3.2], f), f = e ** 0.8; bolt(b, P(Math.max(0, f - 0.35)), P(f), { k: 1.2, r: 0.26 * (1 - 0.6 * f), n: 5 }); } const c = flat(B.grip); b.wave(seg(s, 0, 0.4), 2.6, { at: [c[0], c[1]], w: 0.05, push: 0.07, k: 0.12 }); for (let i = 0; i < 3; i++) { const u = seg(s, 0.03 * i, 0.32 + 0.05 * i), z = lerp(0.2, -2.2, (i + 0.6) / 3), f = 3.2 / (3.2 - z); if (u > 0 && u < 1) b.hoop((0.25 + 0.75 * out(u)) * f, undefined, [lerp(c[0], H[0], (i + 0.6) / 3), lerp(c[1], H[1], (i + 0.6) / 3), 0], 0.02 * f, 0.8 * (1 - u) ** 1.5, { mat: 0, c: AIR }); } }
    }
    // 真空：羽毛、碎屑全打着旋往里掉；越来越静
    if (p > land && q < 0) {
      const c = flat(H), Fs: Solid[] = Array.from({ length: 26 }, (_, i) => { const r = (j: number) => b.r(i, 310 + j), k = clamp((p - land) / (boom - land) * 1.35 - 0.35 * r(0)), R = lerp(2.9, 0.02, k ** 1.7) * (0.7 + 0.4 * r(1)), a = r(2) * TAU + 5.2 * k ** 1.4 + 0.4 * t * 0.2; return { id: 'feather' as const, at: [H[0] + Math.cos(a) * R * 0.8, H[1] + Math.sin(a) * R * 1.15, 0.9 * (1 - k) * r(3)] as V3, size: (0.1 + 0.16 * r(4)) * (1 - 0.8 * k), rot: [0.7 * Math.sin(k * 9 + i), 0.7 * Math.cos(k * 8 + i), a + 1.2] as V3, mat: 'feather' as const, c: [0.72, 0.95, 0.92] as V3, k: clamp((p - land) * 22) * (1 - seg(k, 0.9, 1)), seed: i }; }); b.solids(Fs, { edge: EDGE });
      inflow(b, H, 1.1 * (1 - seg(p, 0.55, 0.575)), 34, 60, 3.6); b.bits({ n: 700, way: 'gather', life: 0.9, at: H, r: [0.4, 3.2], w: 2.4, size: [0.004, 0.015], long: 1.6, br: 1.7 * suck * (1 - seg(p, 0.555, 0.58)), c: CS });
      // 吸干净以后只剩一个针尖大的亮点，半拍，什么声音都没有
      const dot = seg(p, 0.54, 0.575); b.star(c[0], c[1], 0.5 * dot, 1.5 * dot, WHITE).glow(c[0], c[1], 0.5, 0.5 * dot * (0.8 + 0.2 * Math.sin(t * 30)), AIR); for (let i = 0; i < 3; i++) { const u = (seg(p, land, boom) * 2.4 + i / 3) % 1; b.hoop(0.12 + 1.5 * (1 - u) ** 1.6, undefined, [c[0], c[1], 0], 0.02, 0.8 * suck * Math.sin(u * Math.PI) * (1 - dot), { mat: 0, c: AIR }); }
    }
    // 空气砸回来：一圈白雾墙朝外推，页面被整个弹出来
    if (q > 0) {
      const c = flat(H); jolt(b, q, 2.2, 9); b.post.flash = Math.max(b.post.flash, 0.26 * Math.exp(-q * 13)); b.star(c[0], c[1], 1.1, 2 * Math.exp(-q * 13), WHITE).wave(seg(q, 0, 0.55), 4.4, { at: [c[0], c[1]], w: 0.07, push: 0.12, k: 0.12 }).wave(seg(q, 0.12, 0.85), 3.6, { at: [c[0], c[1]], w: 0.05, push: 0.04, k: 0.08 });
      cloud(b, q, { at: [H[0], H[1], 0.2], n: 16, ring: true, v: 3.6, size: 0.85, life: 0.95, up: 0, k: 1, seed: 7, ash: [0.8, 0.88, 0.9], sun: [1.12, 1.2, 1.22] }); cloud(b, q, { at: [H[0], H[1], 0.4], n: 9, ring: true, v: 1.5, size: 0.6, life: 0.7, up: 0, k: 0.8, seed: 8, ash: [0.8, 0.88, 0.9], sun: [1.12, 1.2, 1.22] });
      b.bits({ n: 1200, age: q, life: 1.5, at: H, v: [0.8, 7.5], drag: 2.4, size: [0.004, 0.017], long: 1.8, br: 1.7, c: CS, turb: 0.3, seed: 31 });
      const F: Solid[] = []; for (let i = 0; i < 30; i++) { const r = (j: number) => b.r(i, 330 + j), a = r(0) * TAU, e = 0.25 + (1 - Math.exp(-q * 3.2)) * (0.5 + 2.2 * r(1)), z = (0.1 + 1.6 * r(2)) * (1 - Math.exp(-q * 3)), k = clamp(q * 9 - 0.6) * (1 - seg(q, 0.9 + 0.5 * r(3), 1.5 + 0.4 * r(3))); if (k <= 0.01) continue; F.push({ id: 'feather', at: [H[0] + Math.cos(a) * e + 0.12 * Math.sin(q * 3 + i), H[1] + Math.sin(a) * e * 1.2 - 0.22 * q * q + 0.1 * Math.cos(q * 4 + i), z], size: 0.12 + 0.2 * r(4), rot: [0.8 * Math.sin(q * (3 + 3 * r(5)) + i), 0.8 * Math.cos(q * (2 + 3 * r(6)) + i), r(7) * TAU + q * 3 * (r(8) - 0.5)], mat: 'feather', c: [0.8, 0.98, 0.95], k, blur: z > 1 ? (z - 1) * 2.4 : 0, seed: i }); } b.solids(F.sort((u, v) => u.at[2] - v.at[2]), { edge: EDGE, shadow: [0.05, -0.08, 0.3] });
      plumes(b, egg ? 26 : 9, q - 0.35, { from: [0, b.up + 0.5, 0.35], wide: 1.1, size: [0.08, 0.2], v: 1.15, k: 1 - seg(p, 0.86, 0.95), shadow: [0.05, -0.08, 0.35], seed: 4 });
    }
    // 最后一根羽毛晃晃悠悠落到名字上，停一停，又被吹走
    const f = seg(p, 0.7, 0.9); if (f > 0) { const nm = b.plan?.lines.reduce((m, l) => (l[3] > m[3] && l[2] > 34 && l[1] < h * 0.6 ? l : m), [w * 0.4, h * 0.4, 60, 4, 0] as number[]) || [w * 0.4, h * 0.4, 60, 4], to = b.on(nm[0] + Math.min(nm[2], 60) * 0.7, nm[1] + 2, 0.3), by = inn(seg(p, 0.945, 0.995)), sw = Math.sin(f * 11) * (1 - f), y0 = b.up + 0.4; b.solids([{ id: 'feather', at: [to[0] + 0.5 * sw + 1.6 * by, y0 + (to[1] + 0.06 - y0) * out(f) ** 1.3 + 0.7 * by, 0.3], size: 0.27, rot: [0.5 * sw, 0.7 * sw + 0.2, 1.15 + 0.9 * sw + 1.4 * by], mat: 'feather', c: [0.9, 1.04, 1.02], k: seg(f, 0, 0.06) * (1 - seg(by, 0.8, 1)), seed: 5 }], { edge: EDGE, shadow: [0.06, -0.1, 0.55] }); }
    b.lens.zoom += 0.05 * aim_ * (1 - seg(p, loose, land)) + (q < 0 ? 0.1 * suck : 0); b.lens.blur += 0.10 * suck * (1 - seg(p, 0.55, 0.58)); b.post.chroma += 0.004 * suck; b.post.bloom = 0.9; safe(b); void back; trail(b, { k: 0.5 });
  },
  lite(b, p, x) {
    const D = 1.9, loose = 0.52, s = (p - loose) * D, come = out(seg(p, 0, 0.2)), pull = io(seg(p, 0.16, 0.46)) * +(p < loose), sh = s > 0 ? Math.exp(-s * 6) * Math.sin(s * 60) : 0, f = 1 - seg(p, 0.8, 0.96); b.A = AIR; b.B = DEEP; b.W = WHITE; b.key = KEY; b.edge = EDGE;
    const B = bow(b, x, { at: [0.08, -0.1, 0.2], size: 1.12, ry: lerp(1.4, -0.5, come) - 0.05 * sh, rz: -0.08 + 0.03 * sh, pull, shake: sh, k: f, dis: Math.max(0, 1 - come * 1.4), sweep: -1.3 + 2.8 * seg(p, 0.15, 0.5), flash: s > 0 ? 0.4 * Math.exp(-s * 10) : 0 }), tip = go(B.nock, B.grip, 1.42), e = flat(tip);
    inflow(b, B.nock, pull * 0.9, 14, 0, 2.2); if (p < loose) { bolt(b, B.nock, go(B.nock, tip, 0.25 + 0.75 * pull), { k: 0.95 * io(seg(p, 0.18, 0.34)), r: 0.14 }); b.star(e[0], e[1], 0.24, pull ** 2, WHITE); }
    else { const u = seg(p, loose, loose + 0.07); if (u < 1) bolt(b, go(B.nock, [e[0] * 2.2, e[1] * 2.2, -2.6], Math.max(0, u - 0.35)), go(B.nock, [e[0] * 2.2, e[1] * 2.2, -2.6], u), { k: 1.1, r: 0.16, n: 5 }); b.wave(seg(s, 0, 0.4), 2, { at: [e[0], e[1]], w: 0.06, push: 0.04, k: 0.12 }).bits({ n: 260, age: s, life: 0.9, at: B.grip, v: [0.3, 3], drag: 2.2, size: [0.004, 0.014], long: 1.6, br: 1.6, c: CS }); cloud(b, s, { at: [e[0], e[1], 0.1], n: 8, ring: true, v: 0.9, size: 0.34, life: 0.6, up: 0, seed: 3, ash: [0.74, 0.88, 0.88], sun: [1, 1.2, 1.18] }); plumes(b, 7, s * 1.2, { from: [0, 0.9, 0.3], wide: 0.9, size: [0.08, 0.16], v: 0.8, k: f, seed: 6 }); }
  },
};
