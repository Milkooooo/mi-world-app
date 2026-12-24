// 草：先种，再割。一粒种子掉在页面底边，真的藤蔓拧着往上疯长，把整页缠进林子里，镜头贴着地往上仰；
// 比人还高的镰刀从林子后头立起来，横着抡过来，刃擦着镜头过去，一刀全断，叶子落一地，剩一截开出花。
import { back, inn, io, out, TAU } from '../kit';
import { biggest, boxes, heft, lift } from './boxes';
import { camera, HOME, linger, norm, point, ring, run, rush, sail, swish, upon, type Key, type Pose } from './move';
import { along, clamp, go, hero, jolt, lerp, recede, safe, shafts, span } from './stage';
import { hump, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { edgeAt, trail, type Play } from './sig-kit';
import { Grove, scatter } from './flora';

const GREEN: V3 = [0.10, 0.42, 0.10], LIME: V3 = [0.62, 1, 0.24], PALE: V3 = [0.93, 1, 0.72], GLOW: V3 = [0.42, 1, 0.3];
/** 七条主藤：从底边哪儿冒头、长到顶上哪儿、扭得多厉害、离镜头多近、多粗、什么时候长 */
const STEM: [number, number, number, number, number, number][] = [[-0.55, -1.15, 0.2, -0.75, 0.12, 0.02], [0.75, 0.55, 0.26, -0.6, 0.11, 0.05], [0.12, 0.35, 0.34, -0.35, 0.085, 0.075], [-0.95, -0.7, 0.24, -0.1, 0.14, 0.0], [1.1, 1.0, 0.18, 0.05, 0.13, 0.03], [-1.3, -1.15, 0.12, 0.7, 0.15, 0.055], [1.4, 1.2, 0.13, 0.85, 0.16, 0.085]];
const stem = (b: Scene, i: number, f: number): V3 => { const [x0, x1, w, z] = STEM[i], ex = b.ex / 1.25; return [(lerp(x0, x1, f) + w * Math.sin(f * 5.2 + i * 1.9) + w * 0.4 * Math.sin(f * 12 + i * 3.1)) * ex, -b.down - 0.25 + f * (b.up + b.down + 0.7), z + 0.16 * Math.sin(f * 7 + i * 2.3)]; };
const CUT = -0.17, cutY = (x: number) => 0.32 + x * Math.tan(CUT);
/** 细藤绕着主藤盘上去 */
function coil(P: V3[], r: number, n: number, ph: number) { return P.map((q, i): V3 => { const a = ph + (i / P.length) * n * TAU, p = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1; return [q[0] - ((c[1] - p[1]) / l) * r * Math.cos(a), q[1] + ((c[0] - p[0]) / l) * r * Math.cos(a), q[2] + r * Math.sin(a)]; }); }
/** 一片叶子长在哪儿：柄在 at，朝 an 伸出去。e：撑开几成（刚冒出来的是对折着的） */
export function leaf(b: Scene, i: number, at: V3, an: number, z: number, e: number, o: Partial<Solid> = {}): Solid { const sw = Math.sin(b.t * 1.5 + i * 1.7), ti = 0.10 * sw + (b.r(i, 160) - 0.5) * 1.1, r = b.r(i, 161), c: V3 = [lerp(0.16, 0.42, r), lerp(0.46, 0.8, r), lerp(0.09, 0.13, r)], q = clamp(e), s = z * (0.25 + 0.75 * Math.max(0, e)); return { id: 'leaf0', at: [at[0] + Math.cos(an) * s * 0.98, at[1] + Math.sin(an) * s * 0.98, at[2] + 0.03 + 0.05 * b.r(i, 159)], size: s, rot: [(b.r(i, 162) - 0.5) * 0.9 + (1 - q) * 0.9, ti, an - Math.PI / 2 + 0.06 * Math.sin(b.t * 2.1 + i)], mat: 'leaf', c, fold: 0.14 + 0.30 * b.r(i, 158) + 1.1 * (1 - q), bend: (0.35 + 0.75 * b.r(i, 157)) * q - 0.8 * (1 - q) + 0.06 * sw, seed: i * 0.37, flip: i % 2 > 0, ...o }; }

type Wrap = { P: V3[]; t0: number; t1: number; id: number; side: number };
/** 沿着页面上真的框边长的藤：从种子那儿出发，一个框一个框地绕，框和框之间自己搭过去 */
function wraps(b: Scene, sd: [number, number]): Wrap[] {
  const all = boxes(b, 18, 40, 18), L = all.map((q, i) => ({ q, i })).sort((u, v) => v.q[2] * v.q[3] - u.q[2] * u.q[3]).slice(0, 8).sort((u, v) => u.i - v.i).map((v) => v.q), W: Wrap[] = [], n = L.length; let from = sd;
  L.forEach((q, i) => {
    const t0 = 0.085 + 0.2 * (i / Math.max(1, n)), a = edgeAt(q, ...from), d = Math.hypot(a[0] - from[0], a[1] - from[1]);
    if (d > 10) { const s = b.r(i, 201) > 0.5 ? 1 : -1; W.push({ P: Array.from({ length: 10 }, (_, j) => { const f = j / 9, w = Math.sin(f * Math.PI) * d * 0.22 * s; return b.on(from[0] + (a[0] - from[0]) * f - ((a[1] - from[1]) / d) * w, from[1] + (a[1] - from[1]) * f + ((a[0] - from[0]) / d) * w, 0.03); }), t0: t0 - 0.025, t1: t0 + 0.015, id: i * 3, side: 0 }); }
    b.rim(q, a, 0.999, 1).forEach((P, j) => W.push({ P: P.map((v, m): V3 => [v[0] + 0.012 * Math.sin(m * 1.7 + i), v[1] + 0.012 * Math.cos(m * 1.3 + i * 2), 0.03]), t0, t1: t0 + 0.16, id: i * 3 + 1 + j, side: j ? 1 : -1 })); from = [q[0] + q[2] * (0.3 + 0.4 * b.r(i, 202)), q[1]];
  });
  return W;
}
/** 折线取前 g 成 */
const part = (P: V3[], g: number): V3[] => { const m = (P.length - 1) * clamp(g), k = Math.floor(m), O = P.slice(0, k + 1); if (m - k > 0.01 && k < P.length - 1) O.push(go(P[k], P[k + 1], m - k)); return O; };

/** 镰刀：[手握在哪儿 x y z，柄头朝哪儿 x y z，绕自己转多少，多大]。刃朝着挥过去的那边 */
const MOW: Key[] = [[0.445, [0.55, -3.9, 0.0, 0.05, 1, 0.05, 0.3, 1.42]], [0.515, [0.46, -1.52, 0.05, -0.06, 0.96, 0.28, 0.15, 1.42], 'over'], [0.532, [0.46, -1.52, 0.06, -0.05, 0.96, 0.28, 0.1, 1.42]], [0.560, [0.34, -1.34, 0.05, 0.50, 0.84, 0.20, -0.25, 1.42]], [0.567, [0.36, -1.34, 0.04, 0.54, 0.82, 0.18, -0.28, 1.42]], [0.587, [0.34, -1.02, -0.42, -0.10, 0.62, 0.78, 0.0, 1.42], 'in'], [0.610, [1.12, -0.30, 0.12, -0.84, 0.10, 0.10, 0.25, 1.42], 'out'], [0.658, [1.16, -0.38, 0.12, -0.86, 0.02, 0.12, 0.3, 1.42]], [0.72, [-0.6, -3.6, 0.8, -0.7, -0.5, 0.5, 0.6, 1.42], 'in']];
const sway = (p: number, K: Key[]): Pose => { const v = run(p, K), d = norm([v[3], v[4], v[5]]), z = v[7]; return { at: [v[0] + d[0] * 0.78 * z, v[1] + d[1] * 0.78 * z, v[2] + d[2] * 0.78 * z], d, roll: v[6], size: z, m: point(d, v[6]) }; };
const mow = (p: number) => sway(linger(p, 0.586, 0.022, 0.75), MOW);
const SHOT: Key[] = [[0, HOME], [0.045, [0, -0.12, 0, 0, 0, 0, 1.25]], [0.20, [0.20, -0.50, 0.03, 0, 0, 0.05, 1.6]], [0.42, [-0.20, -0.34, -0.03, 0, 0, 0.12, 1.65]], [0.53, [-0.10, -0.40, 0.04, 0, 0, 0, 1.75]], [0.566, [-0.24, -0.26, 0.09, 0, 0, -0.10, 1.8]], [0.60, [0.26, -0.16, -0.12, 0, 0, -0.02, 1.9], 'out'], [0.72, [0.14, -0.30, -0.02, 0, 0, 0, 1.55]], [0.80, [-0.10, -0.16, 0, 0, 0, 0, 1.4]], [0.895, HOME], [1, HOME]];

const SMALL: Key[] = [[0.24, [0.4, -3.0, 0.0, 0.05, 1, 0.05, 0.3, 0.86]], [0.40, [0.34, -1.05, 0.05, -0.05, 0.96, 0.28, 0.15, 0.86], 'over'], [0.47, [0.34, -1.05, 0.05, -0.04, 0.96, 0.28, 0.1, 0.86]], [0.55, [0.26, -0.96, 0.04, 0.52, 0.83, 0.20, -0.28, 0.86]], [0.60, [0.28, -0.80, -0.20, -0.10, 0.62, 0.78, 0, 0.86], 'in'], [0.66, [0.78, -0.26, 0.10, -0.84, 0.10, 0.10, 0.25, 0.86], 'out'], [1, [0.82, -0.40, 0.10, -0.86, 0.02, 0.12, 0.3, 0.86]]];
export const overgrow: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, w = b.w, h = b.h, land = 0.045, cut = 0.585, s = (p - cut) * D, sd: V3 = [-0.16, -b.down + 0.03, 0.5], sp = b.px(sd), egg = b.combo >= 3; b.key = [1.15, 1.12, 0.85]; b.edge = [0.5, 1, 0.36]; b.sun = [-0.5, 0.95, 0.55]; b.A = GLOW;
    { const q = run(p, SHOT); q[1] -= 0.05 * ring((p - land) * D, 3, 5); [0.44, 0.47, 0.5].forEach((a) => { q[4] += 0.03 * ring((p - a) * D, 4, 8); }); q[2] += 0.06 * ring(s, 3, 4.5); camera(b, 0, [[0, q]], { piv: [0, -0.3, 0], hand: 1 }); }
    const dark = 0.56 * span(p, 0.02, 0.3, 0.72, 0.93), blur = 0, gap = s > 0 ? 22 * Math.exp(-s * 1.1) * (1 - io(seg(p, 0.78, 0.88))) : 0;
    b.amb = 1 - dark; b.post.front = clamp(dark * 3); if (blur > 0.02) recede(b, 0, blur, 0.25 * dark, 0.8 * dark); else b.sheet('grow', [0.3 * dark, gap > 0.3 ? gap : 0, b.px([0, 0.32, 0])[1] / h, -CUT], [sp[0], sp[1], out(seg(p, land, 0.2)) * 460, 1.4 * (1 - seg(p, 0.1, 0.16))]);
    b.post.tint = [0.006 * dark, 0.03 * dark, 0.004 * dark];
    shafts(b, 0.42 * span(p, 0.16, 0.36, 0.78, 0.94) + 0.25 * hump(p, 0.585, 0.63, 0.8), { n: 6, lean: 0.3, wide: 0.34, c: [0.9, 1, 0.55], seed: 3 }); b.dust(1.1 * dark, 90);
    // 一粒种子
    const fy = lerp(b.up * 0.7, sd[1], inn(seg(p, 0, land))); if (p < 0.16) { b.glow(sd[0], fy, 0.3, 1.2 * (1 - seg(p, 0.08, 0.16)), GLOW).star(sd[0], fy, 0.13 + 0.5 * hump(p, land - 0.002, land + 0.006, 0.09), 1.7 * (1 - seg(p, 0.07, 0.15)), PALE); }
    { const a = (p - land) * D; if (a > 0) { jolt(b, a, 0.7, 11); b.bits({ n: 260, age: a, life: 0.9, at: sd, dir: [0, 1.1, 0.3], cone: 0.8, v: [0.6, 4.6], drag: 2.2, grav: 3.4, size: [0.005, 0.02], long: 1.6, br: 2.2, c: [PALE, LIME, GLOW], seed: 2 }).wave(seg(a, 0, 0.6), 2.6, { at: [sd[0], sd[1]], w: 0.07, push: 0.05, k: 0.12 }); } }

    // 镰刀一露面，林子就暗下去给它让光
    const dim = 1 - 0.46 * span(p, 0.465, 0.52, 0.605, 0.67), KEY0 = b.key; b.key = [KEY0[0] * dim, KEY0[1] * dim, KEY0[2] * dim];
    const loose: Solid[] = [];
    // 整片林子一起长、一起画，前后遮挡、叶子压叶子的影子都是真的。跟前那几条虚着，另画一回
    const G = new Grove(), NR = new Grove(), LF: Solid[] = [], NF: Solid[] = [];
    // 先把页面上真的框一个个缠住：藤顺着框边走，叶子两边撑开，拐角上结花苞
    const W = wraps(b, sp), L0 = boxes(b, 16, 26, 14), big = biggest(L0), floor = -b.down + 0.03, tops = L0.filter((q) => q[2] > 60).map((q) => ({ x0: b.on(q[0], 0)[0], x1: b.on(q[0] + q[2], 0)[0], y: b.on(0, q[1])[1] }));
    b.slabs(lift(b, L0, (q, i, c) => { const tight = io(seg(p, 0.3, 0.56)) * +(s <= 0), a = s - 0.03 - 0.1 * b.r(i, 203) - 0.05 * Math.hypot(c[0] / w - 0.5, c[1] / h - 0.5), hop = a > 0 && a < 0.75 ? Math.sin(Math.min(1, a / 0.5) * Math.PI) + (a > 0.5 ? 0.16 * Math.sin((a - 0.5) * 12) : 0) : 0, k = heft(b, q); if (!hop && tight < 0.01) return null; const e = hop || 1, sg = b.r(i, 204) > 0.5 ? 1 : -1; return { e, rx: hop ? 0.3 * (1.2 - k) : 0, ry: hop ? 0.35 * sg * (1.2 - k) : 0, rz: hop ? 0.16 * sg * (1.2 - k) : 0.016 * sg * tight * (1 + 0.6 * Math.sin(t * 9 + i * 2)), at: [0, 0.05 * hop, 0], up: hop ? 0.24 : 0.03 * tight, pit: hop ? undefined : 0.7 * tight, lit: (hop ? 1.15 : 1) / Math.max(0.5, b.amb), size: hop ? 1 : 1 - 0.022 * tight * (i === big ? 0.6 : 1) }; }));
    const near_: Solid[] = [], buds: Solid[] = []; let wid = 2000;
    for (const v of W) {
      const g = io(seg(p, v.t0, v.t1)); if (g <= 0) continue; const N = v.P.length, fat = 0.6 + 0.4 * seg(p, v.t1, v.t1 + 0.1), wide = (f: number) => 0.036 * fat * (1 - 0.4 * f) * Math.min(1, g * 3), a = Math.max(0, s - 0.12 * b.r(v.id, 205)), dy = -(0.25 * a + 2.4 * a * a), ro = (b.r(v.id, 206) - 0.5) * 1.6 * a, m = v.P[N >> 1], mv = (q: V3): V3 => a ? [m[0] + (q[0] - m[0]) * Math.cos(ro) - (q[1] - m[1]) * Math.sin(ro) + (b.r(v.id, 207) - 0.5) * 0.7 * a, m[1] + (q[0] - m[0]) * Math.sin(ro) + (q[1] - m[1]) * Math.cos(ro) + dy, q[2] + 0.4 * a] : q;
      if (a < 1.1) G.vine(part(v.P, g).map(mv), (f) => wide(f) * 0.72 * (1 - seg(a, 0.8, 1.1)), { young: [0.25, 0.25 + 0.7 * g], seed: v.id, sides: 6 }); let run = b.r(v.id, 208) * 0.08;
      for (let i = 1; i < N && wid < 2190; i++) { const c = v.P[i], q = v.P[i - 1], l = Math.hypot(c[0] - q[0], c[1] - q[1]); run += l; if (run < 0.115) continue; run = 0; wid++; const born = v.t0 + (v.t1 - v.t0) * (i / (N - 1)), e = back(seg(p, born, born + 0.05)); if (e <= 0.02) continue; const dir = Math.atan2(c[1] - q[1], c[0] - q[0]), l_ = leaf(b, wid, [c[0], c[1], 0.04], dir + (wid % 2 ? 1 : -1) * (0.85 + 0.4 * b.r(wid, 209)), 0.055 + 0.05 * b.r(wid, 210), e); if (s <= 0) near_.push(l_); else fall(wid, l_);
        if (wid % 9 === 4) { const o = back(seg(p, 0.36 + 0.1 * b.r(wid, 211), 0.44 + 0.1 * b.r(wid, 211))), y = c[1] - 0.6 * a - 2 * a * a; if (o > 0 && a < 1) buds.push({ id: 'flower', at: [c[0] + 0.3 * a * (b.r(wid, 212) - 0.5), y, 0.1 + 0.4 * a], size: (0.055 + 0.035 * b.r(wid, 213)) * o, rot: [-0.3 + a * 2, 0.3 * Math.sin(t + wid), wid + a * 4], mat: 'petal', c: wid % 2 ? [1, 0.93, 0.78] : [1, 0.7, 0.76], p: 0.9, k: 1 - seg(a, 0.7, 1) }); } }
    }
    LF.push(...near_, ...buds);
    // 远处虚着的一层叶子：林子得有深度
    { const F: Solid[] = []; for (let i = 0; i < 46; i++) { const e = back(seg(p, 0.12 + 0.24 * b.r(i, 193), 0.24 + 0.24 * b.r(i, 193))), q = Math.max(0, s - 0.2 * b.r(i, 194)); if (e <= 0.02 || q > 1.3) continue; const l = leaf(b, 500 + i, [(b.r(i, 195) - 0.5) * 3.6 * b.ex, lerp(-b.down, b.up, b.r(i, 196)) * 1.25 - 1.4 * q * q - 0.5 * q, -1.1], b.r(i, 197) * TAU + q * 2, 0.2 + 0.16 * b.r(i, 198), e, { blur: 2.2 }), v = 0.2 + 0.22 * b.r(i, 199); l.c = [l.c![0] * v, l.c![1] * v, l.c![2] * v]; F.push(l); } b.solids(F); }
    // 主藤一条条拧着往上窜，细藤绕着它盘，叶子跟着一片片撑开
    let id = 0;
    STEM.forEach((q, i) => {
      const born = 0.06 + q[5], g = 1 - (1 - seg(p, born, born + 0.27)) ** 2.2; if (g <= 0.01) return; const N = 54, W = q[4], sway = 0.012 * Math.sin(t * 1.3 + i), fat = 0.45 + 0.55 * seg(p, born + 0.05, 0.44);
      const at = (f: number): V3 => { const v = stem(b, i, f); return [v[0] + sway * f * 6, v[1], v[2]]; }, P = Array.from({ length: N }, (_, j) => at((j / (N - 1)) * g)), wide = (f: number) => W * fat * (1 - 0.45 * f * g) * (1 - f ** 5) ** 0.7, tone = lerp(0.55, 1, clamp((q[3] + 0.9) / 1.4));
      const near = q[3] > 0.4 ? 1 : 0, H = near ? NR : G, skin = { seed: i, young: [0, 0.9 * g] as [number, number], occ: tone, sides: 10 }, fine = { seed: i + 0.3, young: [0.6, 1] as [number, number], occ: tone, sides: 6 };
      if (s <= 0) { const C = coil(P, W * 1.02, 3.2 + i * 0.4, i); H.vine(P, wide, skin).vine(C, (f) => 0.022 * fat * (1 - f ** 6), fine); }
      else { // 断开：上半截歪着掉下来，下半截失了劲往下缩
        let j = P.findIndex((v) => v[1] > cutY(v[0])); if (j < 1) j = N >> 1; const e = Math.max(0, s - 0.05 - 0.03 * b.r(i, 163)), U = P.slice(j - 1), c = U[U.length >> 1], ro = (b.r(i, 164) - 0.5) * 1.5 * e, dy = -(0.12 * e + 2.3 * e * e), dx = (b.r(i, 165) - 0.5) * 0.8 * e, cs = Math.cos(ro), sn = Math.sin(ro), f0 = (j - 1) / (N - 1), Q = U.map((v): V3 => [c[0] + (v[0] - c[0]) * cs - (v[1] - c[1]) * sn + dx, c[1] + (v[0] - c[0]) * sn + (v[1] - c[1]) * cs + dy, v[2]]), K = P.slice(0, j + 1).map((v, m): V3 => [v[0] + 0.25 * e * e * (m / j) ** 2 * (b.r(i, 166) - 0.5) * 6, v[1] - 2.8 * e * e * (0.35 + 0.65 * (m / j)), v[2]]);
        if (e < 1.5) { H.vine(K, (f) => wide(f * f0), { ...skin, young: [0, 0.9 * f0] }).vine(Q, (f) => wide(f0 + f * (1 - f0)), { ...skin, young: [0.9 * f0, 0.9] }); /* 切口：白生生的木芯 */ for (const [v, w] of [[K[K.length - 1], K[K.length - 2]], [Q[0], Q[1]]] as [V3, V3][]) { const d = norm([v[0] - w[0], v[1] - w[1], v[2] - w[2]]), r = wide(f0) * 0.94; H.stem([v, [v[0] + d[0] * 0.004, v[1] + d[1] * 0.004, v[2] + d[2] * 0.004]], (f) => (f < 0.5 ? r : 0), { c: [0.80, 0.86, 0.50], sides: 10, occ: tone }); const [X, Y, Z] = b.see(v); b.glow(X, Y, W * 1.6 * Z, 0.7 * Math.exp(-s * 3), GLOW); } } }
      const M = near ? 9 : 15; for (let m = 0; m < M; m++) { id++; const f = (m + 0.6 + 0.5 * b.r(id, 167)) / M; const e = back(seg(g, f, f + 0.16)); if (e <= 0.02) continue; const a = at(f), c = at(f + 0.02), dir = Math.atan2(c[1] - a[1], c[0] - a[0]), sg = m % 2 ? 1 : -1, z = (0.10 + 0.15 * b.r(id, 168) ** 1.4) * (near ? 1.35 : 1) * lerp(1.32, 0.62, f), an = dir + sg * (0.75 + 0.5 * b.r(id, 169)), l = leaf(b, id, [a[0], a[1], a[2] + W * 0.7], an, z, e); l.c = [l.c![0] * tone, l.c![1] * tone, l.c![2] * tone];
        if (s <= 0) { (near ? NF : LF).push(l); if (id % 4 === 1) H.curl(a, [Math.cos(dir - sg), Math.sin(dir - sg), 0.5], 0.16 + 0.10 * b.r(id, 170), seg(g, f, f + 0.25), sg, 0.0065); }
        else fall(id, l); }
    });
    // 再从四周探进来一圈叶子，把镜头框在林子里
    for (let i = 0; i < 22; i++) { id++; const f = i / 22, side = i % 2 ? 1 : -1, y = lerp(-b.down, b.up, (Math.floor(i / 2) + 0.5 * b.r(i, 171)) / 11), e = back(seg(p, 0.2 + 0.16 * b.r(i, 172), 0.32 + 0.16 * b.r(i, 172))); void f; if (e <= 0.02) continue; const l = leaf(b, id, [side * (b.ex * 0.9 + 0.1 * b.r(i, 173)), y, 0.6], side > 0 ? Math.PI - 0.5 + 1.1 * b.r(i, 174) : -0.5 + 1.1 * b.r(i, 174), 0.24 + 0.12 * b.r(i, 175), e); l.c = [l.c![0] * 0.62, l.c![1] * 0.62, l.c![2] * 0.62]; if (s <= 0) NF.push(l); else fall(id, l); }
    function fall(i: number, l: Solid) { const e = Math.max(0, s - 0.03 - 0.26 * b.r(i, 176)); if (e <= 0) { loose.push(l); return; } const v = 1.1 + 1.5 * b.r(i, 177), ph = b.r(i, 178) * 6, sw = 2.6 + 2 * b.r(i, 179), kick = Math.exp(-e * 2.4), y = l.at[1] - v * e - 0.5 * e * e + 0.45 * (1 - kick) * b.r(i, 180); const X = l.at[0] + 0.2 * Math.sin(e * sw + ph) - 0.7 * (1 - kick) * 0.5, seat = b.r(i, 214) < 0.55 ? tops.filter((q) => X > q.x0 && X < q.x1 && q.y < l.at[1] - 0.15).sort((u, v) => v.y - u.y)[Math.floor(b.r(i, 215) * 3)]?.y ?? floor + 0.24 * b.r(i, 216) ** 2 : -9; if (y < seat + 0.02) { const r = b.r(i, 217); loose.push({ ...l, blur: 0, size: Math.min(l.size, 0.2), at: [clamp(X, -b.ex, b.ex), seat + 0.02 + 0.03 * r, 0.12 + 0.1 * r], rot: [-0.95, 0.5 * (r - 0.5), (b.r(i, 218) - 0.5) * 5], k: 1 - seg(p, 0.9 + 0.05 * r, 0.96 + 0.03 * r) }); return; } if (y < -b.down - 0.4) return; const sg = b.r(i, 181) - 0.5; loose.push({ ...l, at: [l.at[0] + 0.2 * Math.sin(e * sw + ph) - 0.2 * Math.sin(ph) - 0.7 * (1 - kick) * (0.5 + sg), y, clamp(l.at[2] + 1.5 * sg * e, -1, 1.35)], rot: [0.95 * Math.sin(e * sw * 0.9 + ph), 0.9 * Math.cos(e * sw + ph) * clamp(e * 3) + l.rot![1] * (1 - clamp(e * 3)), l.rot![2] + sg * e * 5] }); }
    // 三步起跑：看不见人，只看见林子里一团风贴着底冲过去
    [0.44, 0.47, 0.5].forEach((a0, i) => { const a = (p - a0) * D; if (a < 0 || a > 0.7) return; const at: V3 = [-1.0 + i * 0.95, -1.75 + i * 0.4, 0.4]; jolt(b, a, 0.32 + i * 0.14, 12); b.bits({ n: 130, age: a, life: 0.7, at, dir: [-0.9, 0.8, 0.2], cone: 0.5, v: [0.6, 4.4], drag: 2.4, grav: 2.4, size: [0.005, 0.02], long: 1.6, br: 1.9, c: [PALE, LIME, GLOW], seed: i + 70 }); const N: Solid[] = []; for (let j = 0; j < 7; j++) { const r = b.r(j + i * 9, 182), e = 1 - Math.exp(-a * 3); N.push({ id: 'leaf1', at: [at[0] - e * (0.3 + 0.9 * r), at[1] + e * (0.3 + 0.8 * b.r(j + i * 9, 183)) - 1.4 * a * a, 0.5 + 0.4 * r], size: 0.09 + 0.06 * r, rot: [Math.sin(a * 9 + j) * 0.9, Math.cos(a * 7 + j) * 0.8, j + a * 5], mat: 'leaf', c: [0.3, 0.7, 0.12], p: 0.8, k: 1 - seg(a, 0.45, 0.7) }); } LF.push(...N); const c = b.see(at); b.wave(seg(a, 0, 0.4), 0.9, { at: [c[0], c[1]], w: 0.05, push: 0.035, k: 0.05 }); });

    if (s > -0.02) { const a = Math.max(0, s); jolt(b, a, 1.7, 11); b.post.flash = Math.max(b.post.flash, 0.3 * Math.exp(-a * 14)); const cc = b.see([0, 0.3, 0]); b.wave(seg(a, 0, 0.55), 3.4, { at: [cc[0], cc[1]], w: 0.06, push: 0.06, k: 0.12 });
      // 刀口上一条亮线，先愣半拍，再裂开
      const ln = Math.exp(-a * 5); b.band([-1.5, -0.5, 0.5, 1.5].map((u): V3 => [u * b.ex, cutY(u * b.ex), 0.3]), { wide: () => 0.022 + 0.02 * ln, mat: 0, k: 1.5 * ln * seg(p, cut - 0.012, cut), fade: (u) => Math.sin(u * Math.PI) ** 0.3, a: GLOW, w: [1, 1, 1], over: true });
      b.bits({ n: 900, age: a, life: 1.1, at: [0, 0.3, 0.2], box: [1.3, 0.12, 0.4], dir: [-0.7, 0.35, 0.4], v: [0.5, 5.4], drag: 2.2, grav: 2, size: [0.004, 0.02], long: 1.7, br: 2.3, c: [PALE, LIME, GLOW], seed: 80 }); }
    for (const l of loose) (l.at[2] > 0.55 ? NF : LF).push(l); scatter(G, LF); scatter(NR, NF); const mowing = p > 0.445 && p < 0.72, cutZ = mowing && p < 0.567 ? mow(p).at[2] : 60, wood = { key: b.key, amb: 0.7 + 0.3 * dim, wall: 0, dark: 0.5 };
    b.grove(G, { ...wood, z: [-60, cutZ] });
    // 比人还高的镰刀：从林子后头立起来，亮一下刃，往后一拉，横着抡过来，刃擦着镜头过去
    b.key = KEY0; if (mowing) {
      const n = mow(p), z = n.size; hero(b, x, 'scythe', { size: z, m: n.m, at: n.at, ...swish(b, mow, p, 0.0022, 0.7), sweep: 1.3 - 1.7 * seg(p, 0.49, 0.556), flash: 0.3 * hump(p, 0.535, 0.55, 0.565), shadow: [0.09, -0.13, 0.7], em: 0.9, halo: 0.03, edge: [0.24, 0.38, 0.22], key: [1.28, 1.28, 1.12] });
      const g = upon(n, z * 0.62, -z * 0.45, 0.1), q = b.see(g), gl = hump(p, 0.53, 0.546, 0.566); if (gl > 0) b.star(q[0], q[1], 0.55 * gl, 2.4 * gl, PALE);
      if (p > 0.57 && p < 0.665) { const T0 = 0.569, p1 = Math.min(p, 0.612); sail(b, (u) => { const o = mow(Math.max(T0, p1 - 0.014) + (p1 - Math.max(T0, p1 - 0.014)) * u); return [upon(o, 0.60 * z, -0.28 * z, 0.02), upon(o, 0.34 * z, -0.92 * z, 0.02)]; }, { k: 0.30 * (1 - seg(p, 0.606, 0.655)), n: 48, a: GLOW, w: PALE, seed: 5 }); }
      rush(b, 0.9 * hump(p, 0.57, 0.586, 0.625), { v: 12, c: PALE, r: [0.5, 2.5], n: 54 });
    }

    if (cutZ < 60) b.grove(G, { ...wood, z: [cutZ, 60] }); b.grove(NR, { ...wood, blur: 1.6 });
    // 剩下一截：底边冒出一根新芽，开一朵花
    const NG = new Grove();
    const g = io(seg(p, 0.7, 0.8)), bl = back(seg(p, 0.775, 0.85)), gone = seg(p, 0.945, 0.995), bw: V3 = [0.02 + 0.03 * Math.sin(t * 1.2), -1.55, 0.62]; if (g > 0 && gone < 1) { const P = Array.from({ length: 24 }, (_, i): V3 => { const f = (i / 23) * g; return [-0.34 + 0.36 * f + 0.16 * Math.sin(f * 3.6) + 0.03 * Math.sin(t * 1.2) * f, -b.down - 0.1 + (bw[1] + b.down + 0.1) * f, 0.55]; }); NG.vine(P, (f) => 0.034 * (1 - 0.5 * f), { young: [0.45, 1], seed: 4, sides: 9 }); const V = [0.3, 0.52, 0.72].map((f, i) => { const q = P[Math.round((f / Math.max(g, f)) * 23)]; return leaf(b, 900 + i, q, i % 2 ? 0.35 : 2.7, 0.24 - 0.03 * i, back(seg(g, f, f + 0.25))); }); scatter(NG, V);
      if (bl > 0) { const c = b.see(bw); b.glow(c[0], c[1], 1.1, 0.4 * bl * (1 - gone), [1, 0.55, 0.6]); const nz: V3 = [0.22 + 0.2 * Math.sin(t * 0.8), 0.34 + 0.1 * Math.sin(t), 0.9]; NG.flower(bw, nz, 0.46 * Math.min(1.05, bl), clamp(bl) * 0.92, [0.93, 0.50, 0.60], 0.1 + (1 - bl) * 1.8, 4).flower([bw[0] + nz[0] * 0.03, bw[1] + nz[1] * 0.03, bw[2] + 0.03], nz, 0.30 * Math.min(1.05, bl), clamp(bl) * 0.55, [0.98, 0.72, 0.76], 0.72 + (1 - bl) * 1.8, 9); b.bits({ n: 90, age: (p - 0.79) * D, life: 1.3, at: bw, v: [0.1, 1.1], drag: 2, grav: -0.2, size: [0.005, 0.016], br: 1.8, c: [[1, 1, 0.9], [1, 0.75, 0.6], LIME], seed: 88 }); } }
    // 彩蛋：渴了。一瓶水歪过来，浇在那根新芽上
    if (egg) { const i0 = back(seg(p, 0.655, 0.70)) * (1 - io(seg(p, 0.835, 0.875))), tip = io(seg(p, 0.69, 0.725)) * (1 - io(seg(p, 0.80, 0.83))); if (i0 > 0.01) { const m = turn(0, 0.35, 0.15 + 1.75 * tip + 0.03 * Math.sin(t * 9) * tip), at: V3 = [0.86 + 1.1 * (1 - i0), -0.42 + 0.03 * Math.sin(t * 2), 0.75], z = 0.42, o = along(m, at, z * 0.92); b.model([{ id: 'bottle', at, size: z, m }], { shadow: [0.05, -0.08, 0.45], halo: 0.12, layer: 'over' });
      const f = io(seg(p, 0.715, 0.75)), e = io(seg(p, 0.80, 0.845)); if (f > e + 0.02) { const fall = (u: number): V3 => [lerp(o[0], 0.06, u ** 0.62), lerp(o[1], -1.42, u * u * 0.85 + 0.15 * u), 0.72]; b.stream(Array.from({ length: 22 }, (_, i) => fall(lerp(e, f, i / 21))), { wide: (u) => 0.035 * (1 - 0.35 * u) * (1 + 0.2 * Math.sin(u * 22 - t * 26)), k: 1, len: 3, seed: 3 }); if (f > 0.96) b.bits({ n: 34, life: 0.5, at: [0.06, -1.40, 0.75], dir: [0, 1, 0.3], cone: 1.1, v: [0.3, 1.3], grav: 4, size: [0.006, 0.018], br: 1.2, c: [[1, 1, 1], [0.7, 0.95, 1], [0.5, 0.85, 1]], seed: 5 }); } } }
    // 然后落一场雨，满屏的花一起开
    if (egg && p > 0.62) { const e = seg(p, 0.64, 0.72) * (1 - gone); b.sea = [0.6, 0, 0, 0]; b.drops(Array.from({ length: 26 }, (_, i) => { const u = (p * D * (1.5 + b.r(i, 185)) + b.r(i, 186) * 4) % 4.6; return { at: [(b.r(i, 187) - 0.5) * 2.4 * b.ex, b.up - u, 0.4 * b.r(i, 188)] as V3, size: 0.02 + 0.02 * b.r(i, 189), f: -1, k: e }; }), e); const N: Solid[] = []; for (let i = 0; i < 9; i++) { const o = back(seg(p, 0.7 + 0.015 * i, 0.77 + 0.015 * i)); if (o > 0) N.push({ id: 'flower', at: [(b.r(i, 190) - 0.5) * 2.1, 1.7 - i * 0.42, 0.2 + 0.3 * b.r(i, 191)], size: (0.17 + 0.14 * b.r(i, 192)) * o, rot: [-0.3, 0.3 * Math.sin(t + i), i], mat: 'petal', c: i % 3 === 0 ? [1, 0.93, 0.75] : [1, 0.62, 0.7], p: 0.9 }); } scatter(NG, N); }
    if (gone < 1) b.grove(NG, { key: [1.35, 1.28, 1.1], edge: [1, 0.8, 0.6], wall: 0, dark: 0.45, dis: gone });
    b.post.bloom = 0.6; safe(b); 
    trail(b, { spr: 'leaf', c: [LIME, GREEN, GREEN] });
  },
  lite(b, p, x) {
    // 短的一版：两条藤围成一个圈，镰刀立起来，刃擦着镜头一抹，全断
    const D = 1.9, cut = 0.60, s = (p - cut) * D, f = 1 - seg(p, 0.86, 0.98), G = new Grove(), L: Solid[] = [], F = (q: number) => sway(linger(q, 0.60, 0.035, 0.6), SMALL); b.key = [1.15, 1.12, 0.85]; b.edge = [0.5, 1, 0.36]; b.A = GLOW; b.look({ wide: 1.75, yaw: -0.18 + 0.36 * io(seg(p, 0.05, 0.64)), pitch: -0.12, roll: 0.08 * hump(p, 0.46, 0.55, 0.62) - 0.08 * hump(p, 0.58, 0.64, 0.8) });
    for (const side of [-1, 1]) { const g = io(seg(p, 0.03, 0.44)), at = (u: number): V3 => { const a = -1.57 + side * u * 2.9, r = 1.02 + 0.05 * Math.sin(u * 17); return [Math.cos(a) * r, Math.sin(a) * r * 0.92, 0.28 * Math.sin(u * 7 + side)]; }, P = Array.from({ length: 34 }, (_, i) => at(-0.09 + (i / 33) * (g + 0.09))); if (s < 0.5) { const Q = P.map((q, i): V3 => [q[0], q[1] - Math.max(0, s) ** 2 * (2 + (i % 5) * 0.2), q[2]]), th = 1 - seg(s, 0.25, 0.5); G.vine(Q, (u) => 0.052 * th * (1 - 0.72 * u) * (1 - u ** 6) * Math.min(1, 0.12 + u * 9), { seed: side + 2, young: [0, 0.95 * g], sides: 9 }).vine(coil(Q, 0.05, 5, side), (u) => 0.013 * th * (1 - u ** 6), { seed: side + 5, young: [0.6, 1], sides: 5 }); }
      for (let i = 0; i < 13; i++) { const id = i + (side > 0 ? 40 : 0), u = (i + 0.7) / 13.5, e = back(seg(g, u, u + 0.16)); if (e <= 0.02) continue; const a = at(u), an = Math.atan2(a[1], a[0]) + (i % 2 ? 0.7 : -0.7), l = leaf(b, id, a, an, (0.10 + 0.10 * b.r(id, 168)) * lerp(1.35, 0.7, u), e, { k: f }); if (s > 0) { const q = Math.max(0, s - 0.12 * b.r(id, 176)); l.at = [l.at[0] + 0.12 * Math.sin(q * 4 + id), l.at[1] - q * (0.7 + b.r(id, 177)) - 0.6 * q * q, l.at[2] + 1.6 * q * (b.r(id, 178) - 0.3)]; l.rot = [Math.sin(q * 5 + id) * 0.9 * clamp(q * 4) + l.rot![0], l.rot![1], l.rot![2] + q * 2]; l.k = f * (1 - seg(q, 0.4, 0.7)); } L.push(l); } }
    scatter(G, L); const zc = p > 0.24 && p < 0.57 ? F(p).at[2] : 60, W = { wall: -0.32, dark: 0.45 }; b.grove(G, { ...W, z: [-60, zc] });
    if (p > 0.24) { const n = F(p), z = n.size; hero(b, x, 'scythe', { size: z, m: n.m, at: n.at, ...swish(b, F, p, 0.008, 0.7), k: f, dis: seg(p, 0.82, 0.95), em: 0.9, halo: 0.03, edge: [0.24, 0.38, 0.22], key: [1.28, 1.28, 1.12], sweep: 1.3 - 1.9 * seg(p, 0.36, 0.54) }); if (p > 0.555 && p < 0.78) { const h = Math.min(p, 0.66); sail(b, (u) => { const o = F(lerp(Math.max(0.55, h - 0.045), h, u)); return [upon(o, 0.60 * z, -0.28 * z, 0.02), upon(o, 0.34 * z, -0.92 * z, 0.02)]; }, { k: 0.35 * (1 - seg(p, 0.66, 0.78)), n: 48, a: GLOW, w: PALE, seed: 5 }); } }
    if (zc < 60) b.grove(G, { ...W, z: [zc, 60] });
    rush(b, 0.7 * hump(p, 0.555, cut, cut + 0.1), { v: 11, c: PALE, r: [0.4, 2.2] }); if (s > 0) { jolt(b, s, 0.8, 11); b.bits({ n: 260, age: s, life: 0.8, at: [0, 0.1, 0.2], box: [0.9, 0.1, 0.2], dir: [-0.6, 0.4, 0.5], v: [0.4, 3.6], drag: 2.4, grav: 1.6, size: [0.004, 0.016], long: 1.6, br: 2, c: [PALE, LIME, GLOW], seed: 8 }).wave(seg(s, 0, 0.45), 2.2, { at: [0, 0], w: 0.06, push: 0.05, k: 0.1 }); }
  },
};
