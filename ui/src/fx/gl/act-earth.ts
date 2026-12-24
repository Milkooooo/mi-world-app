// 土：裂地。跺两脚，整页躺倒成了地面；一轮比人还大的刀盘从你脚边竖着滚出去，一路把地锯成两半，链子攥在你手里。
// 往回一扯，它腾空飞到你跟前，停成一弯月亮；再翻过身，刃朝下整个剁进地里。土板一块块翻起来，再一拍一拍落回去。
import { back, inn, io, out, TAU } from '../kit';
import { biggest, boxes, heft, lift, rims } from './boxes';
import { camera, cross, HOME, norm, ring, run as walk, rush, sail, type Key } from './move';
import { along, burst, chain, clamp, cloud, go, hero, jolt, lerp, mulM, safe, shafts, span, type CloudOpt } from './stage';
import { hump, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { trail, type Play } from './sig-kit';
import type { Part } from './lab';
import { curve } from './mesh';
import { DRAPE } from './smith';

const SOIL: V3 = [0.93, 0.66, 0.24], SAND: V3 = [1, 0.86, 0.52], UMB: V3 = [0.5, 0.33, 0.14], KEY: V3 = [1.12, 1.04, 0.92], EDGE: V3 = [0.55, 0.36, 0.20], GRIT: [V3, V3, V3] = [[1, 0.88, 0.6], SOIL, UMB], SPK: [V3, V3, V3] = [[1, 0.96, 0.82], [1, 0.76, 0.32], [0.95, 0.45, 0.12]], ROCK = ['rock0', 'rock1', 'rock2', 'rock3'] as const;
const stone = (i: number): V3 => ([[0.62, 0.52, 0.42], [0.48, 0.4, 0.33], [0.7, 0.57, 0.42]] as V3[])[i % 3];
/** 土板一块块落回去的拍子。平时六拍；你在屏幕上敲过节奏，就按你的来 */
export const falls = (beat?: number[]) => (beat && beat.length > 2 ? beat.slice(0, 8).map((v) => 0.635 + 0.205 * v) : [0.635, 0.676, 0.717, 0.758, 0.799, 0.84]);
/** 扬起来的土：真的烟团，染成土色，被暖光照着 */
export const dirt = (b: Scene, s: number, o: CloudOpt) => cloud(b, s, { ash: [0.60, 0.53, 0.44], sun: [1.12, 1.0, 0.82], ...o });
/** 刀盘，带着链子：从圆孔里钻出来、绕握杆一圈。link：另一头攥在哪儿；tail：没人攥着，垂下来多长（跟着重力走，刀盘怎么转它都往下坠） */
export function saw(b: Scene, x: Parameters<Play['cast']>[2], o: { at: V3; size: number; rx?: number; ry?: number; rz: number; /** 盘面自己朝哪儿（给了就不看 rx、ry） */ face?: Float32Array; fast?: number; k?: number; link?: V3; floor?: boolean; tail?: number; sway?: number; slack?: number; sweep?: number; flash?: number; shadow?: V3; blur?: number; dis?: number }) {
  const M0 = o.face || turn(o.rx || 0, o.ry || 0, 0), m = o.face ? mulM(M0, turn(0, 0, o.rz)) : turn(o.rx || 0, o.ry || 0, o.rz), f = o.fast || 0, k = o.k ?? 1, z = o.size * 0.88, put = (v: V3): V3 => along(m, o.at, v[1] * z, v[0] * z, v[2] * z); let also: Part[] | undefined;
  if (o.link || o.tail) {
    const W = (f > 0.25 ? DRAPE.slice(0, 2) : DRAPE).map(put), P: V3[] = curve(W, W.length * 3), H = P[P.length - 1];
    if (o.link) for (let i = 1; i <= 26; i++) { const u = i / 26, w = Math.sin(u * Math.PI), q = go(H, o.link, u); q[1] -= w * (o.slack ?? 0.2); q[0] += w * 0.05 * Math.sin(b.t * 6 + u * 9) * (0.3 + f); P.push(q); }
    else for (let i = 1; i <= 16; i++) { const u = i / 16, d = o.tail! * z * u, w = o.sway ?? 0; P.push([H[0] + 0.05 * z * Math.sin(u * 2.4) + (0.045 * Math.sin(b.t * 1.3 - u * 2.2) + w * 0.4 * u) * u * o.tail!, H[1] - d * (1 - 0.15 * Math.abs(w) * u), H[2] - 0.15 * z * Math.min(1, u * 3) + 0.03 * Math.sin(b.t * 1.1 - u * 3) * u]); }
    also = chain(P, z);
  }
  hero(b, x, 'disc', { size: z, m, at: o.at, k, sweep: o.sweep, flash: o.flash, shadow: o.shadow, floor: o.floor, key: KEY, blur: o.blur, dis: o.dis, smear: f > 0.1 && (!o.face || Math.abs(b.M(M0)[8]) > 0.55) ? { at: b.see(o.at), ang: -0.5 * f } : undefined, also });
  // 转起来：刃口在空中拉出几圈光
  if (f > 0.15) for (let i = 0; i < 4; i++) { const r = z * (0.97 - 0.05 * i), a0 = o.rz + 1.2 + i * 1.7, M = M0; b.band(Array.from({ length: 30 }, (_, j) => { const a = a0 + (j / 29) * 2.1; return along(M, o.at, Math.sin(a) * r, Math.cos(a) * r, 0.03); }), { wide: (u) => 0.05 * (1 - u), mat: 0, k: 1.1 * f * k, fade: (u) => (1 - u) ** 1.5, a: SOIL, w: [1, 0.95, 0.84], over: true }); }
}

/** 真的那些框当地砖：刀盘锯到哪儿，哪儿的砖就往两边翘；它悬在半空时砖跟着浮；砸下去全体弹起来；然后一拍落一组，最后一块歪着 */
function tiles(b: Scene, p: number, o: { all: ReturnType<typeof boxes>; big: number; F: number[]; slam: number; kick: number; C: V3; way: (q: number) => V3; S: number; D: number }) {
  const { all, big, F, slam, kick, S, D } = o, n = all.length, t = b.t, run = io(seg(p, 0.19, 0.355)), L = [] as { q: (typeof all)[0]; k: number }[];
  b.slabs(lift(b, all, (q, i, c) => {
    const w = heft(b, q), r = (j: number) => b.r(i, 91 + j) - 0.5, side = c[0] < b.w * 0.52 ? -1 : 1, near = 1 - 0.55 * clamp(Math.abs(c[0] - b.w * 0.52) / (b.w * 0.5)), hit = clamp((b.h + 30 - c[1]) / (b.h * 0.86) - 0.12), e0 = back(clamp((run - hit) / 0.16)) * near, dn = i === big ? F[F.length - 1] : F[Math.min(F.length - 2, Math.floor((i / Math.max(1, n)) * (F.length - 1)))];
    const cc = b.on(...c), far = Math.hypot(cc[0] - o.C[0], cc[1] - o.C[1]), sl = S > 0 ? clamp(S * 5 - far * 0.35) : 0, fly = sl * (0.9 + 0.45 * Math.exp(-S * 3) * Math.sin(S * 9 - far * 2)), e1 = 1 - inn(seg(p, dn - 0.045, dn)), after = (p - dn) * D, e = (Math.max(e0, fly * 1.15) + 0.0) * e1 + (after > 0 ? 0.05 * Math.exp(-after * 9) * Math.sin(after * 30) : 0);
    if (after > 0 && after < 0.5) L.push({ q, k: 0.7 * Math.exp(-after * 8) });
    const crook = i === big ? seg(p, dn - 0.02, dn) * (1 - back(seg(p, kick, kick + 0.014))) : 0, sway = p > 0.36 && e > 0.05 ? 1 : 0; if (e < 0.004 && crook < 0.004) return null;
    return { e: 1, up: 0, at: [cc[0] * 0.1 * fly * e1 + side * 0.03 * e + 0.035 * crook, (0.05 + 0.03 * sway * Math.sin(t * 1.9 + i)) * e - 0.02 * crook, (0.14 + 0.16 * r(5) + 0.14 * w) * e + 0.03 * crook], rx: ((0.38 - 0.12 * w) * (r(0) > 0 ? 1 : -0.8) + 0.05 * sway * Math.sin(t * 1.4 + i * 2)) * e, ry: side * (0.46 - 0.16 * w) * e, rz: (r(2) * 0.2 + 0.03 * sway * Math.sin(t * 1.1 + i)) * e - 0.11 * crook, pit: Math.min(1, (Math.abs(e) + crook) * 9), hot: 0.16 * hump(p, slam - 0.01, slam + 0.01, slam + 0.12), thick: 6 + 8 * w, lit: 1.25 + 0.35 * e };
  }));
  rims(b, L, { a: SOIL, b: SOIL, w: SAND });
}

/** 刀盘的姿势：[盘心 x y z，盘面朝哪儿 x y z，哪边是上 x y z，多大]。dn：屏幕底在哪儿 */
const disc_ = (dn: number, C: V3, up: number): Key[] => [[0.13, [0.16, -dn - 1.5, 0.75, 0.90, 0.02, 0.42, 0, 0.1, 1, 1.12]], [0.172, [0.12, -0.98, 0.58, 0.88, 0.0, 0.46, 0, 0.1, 1, 1.12], 'out'], [0.355, [0.0, 1.0, 0.52, 0.80, -0.10, 0.58, 0, 0.2, 1, 1.12], 'lin'], [0.432, [0.03, 0.30, 0.62, -0.08, -0.62, 0.78, 0, 0.85, 0.5, 1.12], 'out'], [0.445, [0.03, 0.30, 0.64, -0.04, -0.62, 0.78, 0, 0.85, 0.5, 1.12]],
  [0.476, [-0.10, 0.80, 1.05, 0.62, -0.50, 0.60, 0, 0.6, 0.8, 1.16]], [0.50, [C[0], C[1], 0.50, 0.58, 0.12, 0.80, 0, 0.1, 1, 1.22], 'in'], [0.86, [C[0], C[1], 0.50, 0.58, 0.12, 0.80, 0, 0.1, 1, 1.22]], [0.95, [0.45, up * 0.4, 3.6, 0.35, -0.2, 0.9, 0, 0.8, 0.4, 1.22], 'in']];
const SHOT: Key[] = [[0, HOME], [0.045, [0, -0.10, 0, 0, 0, 0, 1.25]], [0.115, [0.06, -0.40, 0.02, 0, 0, 0, 1.45]], [0.18, [0.24, -0.80, 0.03, 0, 0, 0, 1.6]], [0.34, [-0.20, -0.86, -0.04, 0, 0, 0.05, 1.65]], [0.435, [-0.16, -0.60, 0.04, 0, 0, -0.15, 1.75]], [0.476, [0.12, -0.66, -0.04, 0, 0, -0.35, 1.8]], [0.503, [0.04, -0.84, 0.05, 0, 0, 0.05, 1.85], 'whip'], [0.62, [0.30, -0.66, 0, 0, 0, 0, 1.6]], [0.80, [-0.20, -0.36, 0, 0, 0, 0, 1.45]], [0.88, [0, -0.16, 0, 0, 0, 0, 1.3]], [0.945, HOME], [1, HOME]];
export const faced = (n: V3, u: V3): Float32Array => { const z = norm(n), x = norm(cross(u, z)), y = cross(z, x); return new Float32Array([...x, ...y, ...z]); };

const SMALL: Key[] = [[0, [1.5, -1.5, 1.6, 0.86, 0, 0.5, 0, 0.1, 1, 0.66]], [0.22, [0.10, -0.30, 0.0, 0.70, -0.05, 0.70, 0, 0.1, 1, 0.68], 'out'], [0.38, [0, 0.06, 0.18, -0.10, -0.40, 0.90, 0, 0.9, 0.4, 0.70]], [0.46, [0, 0.08, 0.20, -0.02, -0.42, 0.90, 0, 0.9, 0.4, 0.70]], [0.54, [-0.08, 0.36, 0.55, 0.60, -0.40, 0.68, 0, 0.7, 0.6, 0.72]], [0.60, [0, -0.36, 0.16, 0.60, 0.08, 0.80, 0, 0.1, 1, 0.74], 'in'], [1, [0, -0.36, 0.16, 0.60, 0.08, 0.80, 0, 0.1, 1, 0.74]]];
export const stomp: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, F = falls(b.beat), h1 = 0.045, h2 = 0.115, slam = 0.5, yank = Math.max(0.868, F[F.length - 1] + 0.026), far = Math.hypot(b.w, b.h), dn = b.down, S = (p - slam) * D; b.A = SOIL; b.B = UMB; b.W = SAND; b.key = KEY; b.edge = EDGE; b.sun = [-0.5, 0.85, 0.7];
    { const q = walk(p, SHOT); [h1, h2].forEach((h, i) => { q[1] -= (0.05 + 0.03 * i) * ring((p - h) * D, 3.4, 6); }); q[1] -= 0.10 * ring(S, 2.8, 4); q[2] += 0.05 * ring(S, 3.6, 4); F.forEach((f, i) => { q[1] -= 0.02 * ring((p - f) * D, 5, 9) * (i === F.length - 1 ? 2 : 1); }); camera(b, 0, [[0, q]], { piv: [0, -0.45, 0], hand: 1 }); }
    const dark = 0.5 * span(p, 0.02, 0.16, 0.86, 0.97), landed = F.filter((f) => p >= f).length, L0 = (p - (F[landed - 1] ?? 9)) * D, back_ = (landed - (landed ? Math.exp(-L0 * 16) : 0)) / F.length;
    // 沟从页底往上裂，刀盘压着裂口走；然后砸出一个坑
    const run = io(seg(p, 0.19, 0.355)), head = b.h + 30 - run * (b.h * 0.86), way = (q: number): V3 => [0.05 + 0.1 * Math.sin(q * 5), lerp(-dn - 1.3, 0.95, q), 0.15], C: V3 = [0.02, -0.42, 0.0], cp = b.px(C);
    b.amb = 1 - dark * (S > 0 ? 0.62 : 1); b.post.front = clamp(dark * 3); b.post.tint = [0.03 * dark, 0.016 * dark, 0.004 * dark];
    // 跺脚那两下，页面上每一行字跟着往上跳：一道波从页底推上去
    const kick = Math.min(0.955, yank + 0.075), all = boxes(b), big = biggest(all), hop = (h: number, k: number): number[] => { const a = (p - h) * D; return a > 0 && a < 0.62 ? [-60 + (b.h + 170) * out(a / 0.62), -24 * k * (1 - a / 0.62)] : [0, 0]; };
    if (p < 0.17) b.sheet('stomp', [...hop(h1, 0.8), ...hop(h2, 1.3)]); else if (p > yank + 0.02) b.sheet('stomp', [...hop(kick, 0.35), 0, 0]);
    else b.sheet('quake', [cp[0], cp[1], S > 0 ? 0.02 + out(clamp(S * 5)) * (1 + 0.25 * Math.exp(-S * 6) * Math.sin(S * 30)) : 0, far * 0.33], [b.w * 0.52, head, (run > 0 ? 0.35 + 0.65 * seg(run, 0, 0.5) : 0) * (1 - seg(p, slam + 0.05, 0.66)), b.w * 0.3], [clamp(back_ * 1.02), 0.75 * span(p, 0.17, 0.24, 0.72, yank), 0, 0]);
    tiles(b, p, { all, big, F, slam, kick, C, way, S, D });
    shafts(b, 0.5 * dark, { n: 5, lean: 0.3, wide: 0.42, c: [1, 0.78, 0.45], seed: 21 }); b.dust(1.1 * dark, 90);
    // 跺脚：地皮一震，土从页底扑上来，小石子跟着跳
    ([[h1, 0.8], [h2, 1.25]] as const).forEach(([h, k], i) => { const s = (p - h) * D; if (s <= 0) return; jolt(b, s, 1.1 * k, 10); dirt(b, s, { at: [0, -dn + 0.02, 0.4], n: 9, wide: 1.25 * b.ex, v: 0.55 * k, size: 0.62 * k, life: 1.3, up: 0.25, seed: i, k: 0.95 }); burst(b, [...ROCK], s, { n: 9 + 6 * i, at: [0, -dn + 0.05, 0.4], box: [b.ex, 0.05, 0.3], dir: [0, 1, 0.2], cone: 0.35, v: [1.6, 4 * k], size: [0.03, 0.12], mat: 'rock', c: stone, grav: 7, drag: 0.6, life: 1.15, seed: i + 2, edge: EDGE }); b.bits({ n: 260, age: s, life: 1.1, at: [0, -dn + 0.02, 0.2], box: [b.ex, 0.03, 0.3], dir: [0, 1, 0.3], cone: 0.5, v: [0.4, 4 * k], drag: 1.6, grav: 5, size: [0.005, 0.02], br: 1.3, c: GRIT, seed: i * 7 }).wave(seg(s, 0, 0.5), 3.4, { at: [0, -dn], w: 0.07, push: 0.05 * k, k: 0.1 }); });

    // 悬在半空的石头：它停住的那一下，整片碎石跟着浮起来
    const lift = io(seg(p, 0.33, 0.45)) * (1 - inn(seg(p, 0.475, slam))); if (lift > 0.01) { const R: Solid[] = Array.from({ length: 17 }, (_, i) => { const r = (j: number) => b.r(i, 270 + j), sd = i % 2 ? 1 : -1, z = (r(0) - 0.45) * 1.8, y = lerp(-dn * 0.95, 1.5, r(1)); return { id: ROCK[i % 4], at: [sd * (0.55 + 0.75 * r(2)), lerp(-dn - 0.6, y, lift) + 0.04 * Math.sin(t * 1.3 + i), z] as V3, size: 0.05 + 0.17 * r(3) ** 2, rot: [0.6 * Math.sin(t * 0.7 + r(4) * 6), 0.6 * Math.sin(t * 0.5 + r(5) * 6), r(6) * 6 + t * 0.2 * (r(4) - 0.5)] as V3, mat: 'rock' as const, c: stone(i), blur: Math.abs(z - 0.3) * 1.2, seed: r(7) * 9 }; }); b.solids(R.sort((a, c) => a.at[2] - c.at[2]), { edge: EDGE }); }

    // 刀盘的走位
    const hand = b.un([0.62, -0.95, b.cam - 0.62]), up = io(seg(p, 0.355, 0.43)), drop = inn(seg(p, 0.476, slam)), out_ = inn(seg(p, yank, yank + 0.07)), K = disc_(dn, [C[0], C[1], 0], b.up);
    if (p > 0.135 && out_ < 1) {
      const V = walk(p < 0.86 ? p : 0.86 + 0.09 * out_ ** 0.33, K), n: V3 = [V[3], V[4], V[5]], at: V3 = [V[0], V[1] + 0.03 * Math.sin(t * 1.4) * up, V[2]], size = V[9], face = faced(n, [V[6], V[7], V[8]]); let rz = 0;
      // 转多快是慢慢收住的：角度是一段积分，停下来的时候月牙正好朝上
      { const T0 = (Math.min(p, 0.33) - 0.135) * D * 26, u = seg(p, 0.33, 0.43), dT = 0.1 * D * 26 * (u - (u ** 3 - u ** 4 / 2)); const end = 0.195 * D * 26 + 0.1 * D * 26 * 0.5, stop = Math.round((end - 5.68) / TAU) * TAU + 5.68; rz = -((T0 + dT) * stop) / end; }
      if (p > 0.45) rz = lerp(0.6 - 0.7 * hump(p, 0.445, 0.476, 0.49), Math.PI / 2 + 0.16 - TAU, drop);
      if (S > 0) rz += 0.05 * Math.sin(S * 46) * Math.exp(-S * 6); if (out_ > 0) rz += out_ * 9;
      const spin = lerp(26, 0, io(seg(p, 0.33, 0.43))), fast = clamp(spin / 20) * +(p < 0.43) + (drop > 0 && drop < 1 ? 0.7 : 0) + (out_ > 0 ? 0.8 : 0); { const c = b.see(at); if (up > 0.1 && S < 0) b.glow(c[0], c[1], 1.5 * Math.min(2, c[2]), 0.35 * up * (1 - drop), [1, 0.62, 0.24]); }
      saw(b, x, { at, size, face, rz, fast, link: out_ > 0.3 ? undefined : hand, slack: 0.12 + 0.3 * up * (1 - drop) + (S > 0 ? 0.35 * (1 - out_) : 0), sweep: p < 0.36 ? undefined : -1.3 + 2.6 * seg(p, 0.4, 0.475), flash: S > 0 ? 0.24 * Math.exp(-S * 8) : 0, floor: S > 0 && out_ <= 0, shadow: S > 0 ? [0.1, -0.12, 0.6] : undefined, blur: 0 });
      if (drop > 0.05 && S < 0.35) sail(b, (u) => { const w = walk(Math.max(0.478, Math.min(p, slam) - 0.018 * (1 - u)), K), F_ = faced([w[3], w[4], w[5]], [w[6], w[7], w[8]]), q = (r: number): V3 => along(F_, [w[0], w[1], w[2]], -r * 0.3, r * 0.95); return [q(0.5), q(1.05)]; }, { k: 0.6 * (1 - seg(S, 0, 0.3)), n: 40, a: SOIL, w: [1, 0.95, 0.84], seed: 3 });
      rush(b, 0.5 * span(p, 0.15, 0.2, 0.3, 0.36), { v: -11, c: SAND, r: [0.6, 2.4] }); rush(b, 0.6 * hump(p, 0.47, 0.497, 0.53), { v: 10, c: SAND, r: [0.7, 2.6], seed: 2 });
      // 锯过去的地方：火星朝后喷，土石两边翻
      if (p > 0.16 && p < 0.37) { const c = b.see(at), k = 1 - seg(p, 0.33, 0.37); b.bits({ n: 420, at: [at[0], at[1] - 0.35, 0.1], life: 0.55, box: [0.12, 0.2, 0.06], dir: [0.15, -1.0, 0.8], cone: 0.55, v: [1.4, 7.5], drag: 1.8, grav: 4, size: [0.005, 0.019], long: 2, br: 2.7 * k, c: SPK, seed: 3 }).glow(c[0], c[1] - 0.4 * c[2], 0.6 * Math.min(2, c[2]), 0.6 * k, [1, 0.6, 0.2]); }
    }
    for (let i = 0; i < 6; i++) { const f = (i + 0.4) / 6, h = 0.19 + 0.165 * (0.12 + 0.8 * f), s = (p - h) * D, a = way(0.1 + f * 0.86); a[2] = 0.15; if (s > 0) { dirt(b, s, { at: a, n: 4, wide: 0.35, v: 0.8, size: 0.6, life: 1.25, up: 0.1, seed: 5 + i, k: 0.85 }); burst(b, [...ROCK], s, { n: 7, at: a, box: [0.2, 0.1, 0.1], dir: [0, 0.7, 0.6], cone: 0.9, v: [1, 4], size: [0.03, 0.14], mat: 'rock', c: stone, grav: 5, life: 1.1, toward: 1.3, seed: 8 + i, edge: EDGE }); if (s < 0.4) jolt(b, s, 0.35, 16); } }

    // 砸下来
    if (S > 0) { const c = b.see(C); jolt(b, S, 2.3, 8); b.post.flash = Math.max(b.post.flash, 0.22 * Math.exp(-S * 14)); b.post.chroma += 0.006 * Math.exp(-S * 7); b.star(c[0], c[1], 1.0, 2 * Math.exp(-S * 13), SAND).wave(seg(S, 0, 0.6), 4, { at: [c[0], c[1]], w: 0.06, push: 0.09, k: 0.12 });
      dirt(b, S, { at: [C[0], C[1] - 0.1, 0.1], n: 15, ring: true, v: 2.3, size: 0.95, life: 1.25, up: 0.1, seed: 20 }); b.bits({ n: 1300, age: S, life: 1.4, at: [C[0], C[1], 0.1], dir: [0, 0.5, 0.5], v: [0.6, 7], drag: 1.7, grav: 4.2, size: [0.005, 0.022], long: 1.2, br: 1.9, c: GRIT, seed: 5 });
      burst(b, [...ROCK], S, { n: 40, at: [C[0], C[1] - 0.1, 0.1], box: [0.5, 0.2, 0.1], v: [1.4, 5.4], dir: [0, 0.8, 0.8], size: [0.04, 0.27], mat: 'rock', c: stone, grav: 5, drag: 0.8, life: 1.5, toward: 1.6, seed: 30, edge: EDGE, spin: 3 });
      // 坑边堆起来的石头，压住刀盘的下半截
      const g = back(clamp(S * 6)) * (1 - inn(seg(p, yank + 0.01, yank + 0.07))); if (g > 0.01) b.solids(Array.from({ length: 24 }, (_, i) => { const r = (j: number) => b.r(i, 285 + j), u = ((i * 0.618) % 1) - 0.5, row = i % 3, q_ = Math.sqrt(1 - 3.2 * u * u), z = 0.12 + 0.16 * row + 0.1 * r(0); return { id: ROCK[(i * 3) % 4], at: [C[0] + u * (1.75 + 0.25 * row), C[1] - 0.14 - (0.1 + 0.13 * row) * q_ - 0.06 * r(1) - (1 - g) * 0.8, z] as V3, size: (0.1 + 0.16 * r(2)) * (1.2 - Math.abs(u) * 1.1) * g, rot: [r(3) - 0.5, r(4) - 0.5, r(5) * 6] as V3, mat: 'rock' as const, c: stone(i), seed: r(6) * 9 }; }).sort((q, w) => q.at[2] - w.at[2]), { edge: EDGE, shadow: [0.05, -0.08, 0.5] }); }
    // 土板按拍子落回去，一拍一口土
    F.forEach((f, i) => { const s = (p - f) * D; if (s <= 0 || s > 1.1) return; jolt(b, s, i === F.length - 1 ? 0.9 : 0.45, 14); const a = (i * 2.4 + 0.5) % TAU, r = 1.5 - 0.9 * (i / F.length), at: V3 = [Math.cos(a) * r * 0.8, C[1] + Math.sin(a) * r * 1.3, 0.15]; dirt(b, s, { at, n: 4, wide: 0.5, v: 0.5, size: 0.5, life: 1.0, up: 0.1, seed: 40 + i, k: 0.7 }); b.bits({ n: 120, age: s, life: 0.8, at, box: [0.5, 0.3, 0.05], v: [0.3, 2], dir: [0, 0.4, 0.4], drag: 2, grav: 3, size: [0.005, 0.018], br: 1.2, c: GRIT, seed: 50 + i }); });
    // 最大的那块没落正，翘着半格；他踹一脚才归位
    if (all.length) { const q = all[big], s = (p - kick) * D, c = b.on(q[0] + q[2] + 4, q[1] + q[3] * 0.45, 0.2); if (s > 0) { jolt(b, s, 0.5, 15); b.star(c[0], c[1], 0.3, 1.9 * Math.exp(-s * 10), SAND).wave(seg(s, 0, 0.35), 0.8, { at: [c[0], c[1]], w: 0.05, push: 0.03 }); dirt(b, s, { at: [c[0], c[1] - 0.05, 0.2], n: 4, wide: 0.12, v: 0.5, size: 0.3, life: 0.5, up: 0.2, seed: 70, k: 0.8 }); b.bits({ n: 110, age: s, life: 0.6, at: c, dir: [-1, 0.3, 0.3], cone: 0.6, v: [0.4, 3], drag: 2.4, grav: 2.6, size: [0.006, 0.02], long: 1.2, br: 1.6, c: GRIT, seed: 77 }); } }
    { const s = (p - yank) * D; if (s > 0) { jolt(b, s, 0.8, 14); dirt(b, s, { at: [C[0], C[1], 0.3], n: 6, wide: 0.4, v: 1, size: 0.6, life: 0.7, up: 0.8, seed: 60, k: 0.8 }); } }
    b.post.bloom = 0.6; safe(b); trail(b, { c: GRIT });
  },
  lite(b, p, x) {
    // 短的一版：刀盘从你身边滚进去，一扯，腾空转过来停成一弯月亮，再刃朝下剁进地里
    const D = 1.9, hit = 0.60, s = (p - hit) * D, s0 = (p - 0.04) * D, dr = inn(seg(p, 0.53, hit)), f = 1 - seg(p, 0.86, 0.97), V = walk(p, SMALL), rz = lerp(lerp(0, 0.6 - TAU * 4, 1 - (1 - io(seg(p, 0.02, 0.40))) ** 1.4), Math.PI / 2 + 0.16 - TAU * 5, dr), fast = 0.9 * (1 - io(seg(p, 0.16, 0.38))) + (dr > 0 && dr < 1 ? 0.6 : 0); b.A = SOIL; b.W = SAND; b.key = KEY; b.edge = EDGE; b.look({ wide: 1.75, yaw: -0.10 + 0.24 * io(seg(p, 0.1, 0.6)), pitch: -0.22 + 0.10 * io(seg(p, 0.5, 0.6)) });
    dirt(b, s0, { at: [0, -1.1, 0.1], n: 5, wide: 1, v: 0.4, size: 0.42, life: 1, seed: 1, k: 0.8 }); if (p < 0.34) b.bits({ n: 260, at: [V[0], V[1] - 0.5, V[2]], life: 0.5, box: [0.2, 0.1, 0.1], dir: [0.6, 0.2, 0.8], cone: 0.6, v: [0.8, 4.5], drag: 2, grav: 4, size: [0.004, 0.014], long: 1.9, br: 2.4 * (1 - seg(p, 0.22, 0.34)), c: SPK, seed: 3 });
    saw(b, x, { at: [V[0], V[1], V[2]], size: V[9], face: faced([V[3], V[4], V[5]], [V[6], V[7], V[8]]), rz: rz + (s > 0 ? 0.05 * Math.sin(s * 46) * Math.exp(-s * 6) : 0), fast, link: b.un([0.62, -1.0, b.cam - 0.62]), slack: 0.2, sweep: -1.3 + 2.6 * seg(p, 0.36, 0.52), k: f, flash: s > 0 ? 0.4 * Math.exp(-s * 8) : 0 }); rush(b, 0.6 * hump(p, 0.54, hit, hit + 0.1), { v: 10, c: SAND, r: [0.4, 2.2] });
    if (s > 0) { const c = b.see([0, -0.75, 0.2]); jolt(b, s, 1, 10); b.star(c[0], c[1], 0.5, 1.8 * Math.exp(-s * 12), SAND).wave(seg(s, 0, 0.4), 1.8, { at: [c[0], c[1]], w: 0.06, push: 0.03, k: 0.1 }); dirt(b, s, { at: [0, -0.8, 0.3], n: 9, ring: true, v: 0.9, size: 0.5, life: 0.85, seed: 3, k: f }); burst(b, [...ROCK], s, { n: 24, at: [0, -0.8, 0.3], box: [0.3, 0.1, 0.1], dir: [0, 0.8, 0.7], v: [0.9, 3.6], size: [0.03, 0.13], mat: 'rock', c: stone, grav: 5, life: 0.85, toward: 1.6, seed: 4, edge: EDGE }); b.bits({ n: 260, age: s, life: 0.8, at: [0, -0.8, 0.2], dir: [0, 0.8, 0.3], v: [0.4, 3.6], drag: 1.8, grav: 4, size: [0.005, 0.018], br: 1.6, c: GRIT, seed: 5 }); }
  },
};
