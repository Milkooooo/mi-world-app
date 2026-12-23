// 毛和羽毛：一撮一撮叠出来的，像瓦片一样从尖上往根上盖，所以边上是蓬的、毛流是顺的，光打上去有明有暗。
import { back, out, TAU } from '../kit';
import { clamp, seg, type Scene, type Tuft, type V3, type Line } from './scene';

const SNOW: V3 = [0.96, 0.965, 0.985];
/** 狐狸尾巴的胖瘦：根上细，往后一路蓬起来，过了一半再收，尖上是一撮软软的毛尖 */
const fat = (f: number) => { const u = clamp(f / 0.55), g = 0.2 + 0.8 * u * u * (3 - 2 * u); return f < 0.55 ? g : Math.max(0.004, 1 - ((f - 0.55) / 0.45) ** 1.6); };

export type TailOpt = { n?: number; at?: V3; /** 尾巴多长 */ size?: number; /** 展开几成 */ q?: number; k?: number; /** 扇面从哪儿到哪儿（弧度，朝上是 π/2） */ fan?: [number, number]; /** 边上被光勾亮几成 */ rim?: number; /** 整体受光 */ lit?: number; /** 甩一下 */ whip?: number; /** 小卡片给小一点，省力气 */ fine?: number; c?: V3; over?: boolean };
/** 一把真的狐狸尾巴 */
export function foxTails(b: Scene, o: TailOpt = {}) {
  const n = o.n ?? 9, at = o.at || [0, -0.5, 0], q = o.q ?? 1, k = o.k ?? 1; if (q <= 0.01 || k <= 0.01) return;
  const L0 = o.size ?? 1.9, [f0, f1] = o.fan || [2.98, 0.16], t = b.t, N = Math.round(38 * Math.min(1, 0.5 + 0.5 * (o.fine ?? 1))), all = [];
  // 外边的先画，中间的压在上面；左右交替着叠，不会一边压一边
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => Math.abs(y - (n - 1) / 2) - Math.abs(x - (n - 1) / 2) || x - y);
  for (const i of order) {
    const f = n > 1 ? i / (n - 1) : 0.5, off = Math.abs(f - 0.5) * 2, g = clamp(back(seg(q, 0.12 * (1 - off), 0.72 + 0.28 * (1 - off))), 0, 1.12), a0 = f0 + (f1 - f0) * f + (b.r(i, 71) - 0.5) * 0.16, dir = Math.abs(f - 0.5) < 0.02 ? (b.seed > 0.5 ? 1 : -1) : f < 0.5 ? -1 : 1;
    if (g < 0.03) continue;
    const L = L0 * (0.9 + 0.2 * b.r(i, 72) - 0.06 * off * off) * (0.3 + 0.7 * g), lean = 0.55 + 0.45 * off + 0.2 * (b.r(i, 73) - 0.5), P: V3[] = []; let x = at[0] + (f - 0.5) * 0.12 * L0, y = at[1] + (1 - off) * 0.02, a = a0;
    // 先甩出去，再往上兜，尖上又往外一翘；摆起来是从根传到尖的
    for (let j = 0; j <= N; j++) {
      const u = j / N, sway = Math.sin(t * 1.3 + i * 0.83 - u * 2.9) * 0.20 * u + Math.sin(t * 0.62 + i * 2.1) * 0.05 + (o.whip || 0) * Math.sin(u * 5 - t * 9 + i) * u;
      a = a0 + dir * lean * (-(0.12 + 0.5 * off) * Math.sin(Math.min(1, u * 1.25) * Math.PI) + 1.5 * off * u ** 2.4 + (1 - off) * (0.3 * Math.sin(u * 5.2) - 0.85 * u ** 3)) + (1 - g) * dir * -1.0 * u + sway;
      P.push([x, y, at[2] - off * 0.10 + 0.04 * Math.sin(u * 3)]); x += (Math.cos(a) * L) / N; y += (Math.sin(a) * L) / N;
    }
    const W = L0 * 0.108 * (0.75 + 0.25 * g) * (0.92 + 0.16 * b.r(i, 74));
    all.push({ p: P, wide: (u: number) => (W * fat(u)) / 0.72, k, lit: (o.lit ?? 1) * (0.84 + 0.16 * (1 - off)), rim: o.rim ?? 0.1, seed: 0.13 + i * 0.217, long: L / (W * 2.1) });
  }
  b.fur(all, { c: o.c, locks: (o.fine ?? 1) > 0.6 ? 9 : 6, over: o.over });
}

/** 白羽翼：飞羽一根根排开，上面盖着两层短的覆羽 */
export function plumage(b: Scene, o: { at?: V3; size?: number; open?: number; k?: number; rim?: number; lit?: number; flap?: number; fine?: number; c?: V3 } = {}) {
  const at = o.at || [0, 0, -0.2], R = o.size ?? 1.6, open = clamp(o.open ?? 1, 0, 1.15), k = o.k ?? 1, t = b.t, T: Tuft[] = [], c = o.c || SNOW, fine = o.fine ?? 1; if (k <= 0.01 || open <= 0.01) return;
  const flap = (o.flap ?? 1) * Math.sin(t * 1.9) * 0.07;
  for (const s of [-1, 1]) {
    // 翅膀的骨架：肩 → 肘 → 腕，收着的时候折起来
    const lift = 0.25 + 0.75 * open, sh: V3 = [at[0] + s * R * 0.07, at[1], at[2]], a1 = 0.95 * lift + flap, el = [sh[0] + s * Math.cos(a1) * R * 0.34 * lift, sh[1] + Math.sin(a1) * R * 0.34], a2 = 0.42 * open + 0.5 * (1 - open) + flap * 1.6, wr = [el[0] + s * Math.cos(a2) * R * 0.40 * open, el[1] + Math.sin(a2) * R * 0.40], bone = (u: number): [number, number] => (u < 0.45 ? [sh[0] + ((el[0] - sh[0]) * u) / 0.45, sh[1] + ((el[1] - sh[1]) * u) / 0.45] : [el[0] + ((wr[0] - el[0]) * (u - 0.45)) / 0.55, el[1] + ((wr[1] - el[1]) * (u - 0.45)) / 0.55]);
    const row = (n: number, len: (u: number) => number, wide: number, ang: (u: number) => number, drop: number, lit: number, id: number) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), p = bone(clamp(u * 1.02)), j = b.r(i + id * 40 + (s > 0 ? 500 : 0), 75), an = ang(u) + (j - 0.5) * 0.05 + Math.sin(t * 1.9 - u * 2.4 + id) * 0.025; T.push({ at: [p[0], p[1] - R * drop, at[2]], ang: s > 0 ? an : Math.PI - an, long: R * len(u) * (0.35 + 0.65 * open), wide: R * wide * (0.7 + 0.3 * open), lit: lit * (0.86 + 0.24 * u) * (o.lit ?? 1), c, k, rim: o.rim ?? 0.12, bend: s * (0.10 + 0.25 * (1 - u)) * -1, seed: i * 1.7 + id * 9 + s }); } };
    const far = (u: number) => -1.62 + 1.95 * open * u ** 1.25 - (1 - open) * 0.1;
    row(Math.round(17 * fine) + 3, (u) => 0.40 + 0.46 * u ** 0.8 - 0.1 * clamp((u - 0.9) * 10), 0.052, far, 0, 0.82, 1);
    row(Math.round(14 * fine) + 3, (u) => 0.27 + 0.20 * u, 0.047, (u) => far(u) + 0.10, -0.012, 0.93, 2);
    row(Math.round(13 * fine) + 3, (u) => 0.16 + 0.09 * u, 0.040, (u) => far(u) + 0.2, -0.024, 1.03, 3);
    row(Math.round(13 * fine) + 3, (u) => 0.085 + 0.03 * u, 0.032, (u) => far(u) + 0.4, -0.03, 1.1, 4);
  }
  b.tufts(T, { kind: 1 });
}
/** 飘下来的羽毛：左右荡着落 */
export function downy(b: Scene, n: number, s: number, o: { k?: number; from?: V3; wide?: number; size?: number; fall?: number; seed?: number; rim?: number; c?: V3 } = {}) {
  const T: Tuft[] = [];
  for (let i = 0; i < n; i++) { const j = i + (o.seed || 0) * 31, a = s - b.r(j, 81) * 0.7; if (a <= 0) continue; const w = 1.5 + b.r(j, 82), sw = Math.sin(a * w + b.r(j, 83) * TAU), x = (o.from?.[0] || 0) + (b.r(j, 84) - 0.5) * 2 * (o.wide ?? 1.2) + sw * 0.22, y = (o.from?.[1] ?? 1.6) - a * (o.fall ?? 0.55) * (0.7 + 0.6 * b.r(j, 85)) - Math.abs(sw) * 0.05, z = (o.size ?? 0.34) * (0.6 + 0.7 * b.r(j, 86)); T.push({ at: [x, y, 0.3 * b.r(j, 87)], ang: 0.5 + sw * 0.75 + b.r(j, 88) * 2.6, long: z, wide: z * 0.24 * (0.55 + 0.45 * Math.abs(Math.cos(a * w))), tip: 1, lit: 0.95 + 0.15 * sw, c: o.c || SNOW, k: (o.k ?? 1) * out(clamp(a * 3)), rim: o.rim ?? 0.15, bend: 0.55 * (b.r(j, 89) > 0.5 ? 1 : -1), seed: i * 2.3 }); }
  b.tufts(T, { kind: 1, over: true });
}

/** 一头黑狼，正对着你扑过来：一撮撮的黑毛，毛尖勾一点光，眼睛是亮的。open：嘴张多大 */
export function wolf(b: Scene, o: { at?: V3; size?: number; k?: number; open?: number; lean?: number; eye?: V3; mark?: V3; seed?: number; /** 冲到人物前面来 */ over?: boolean } = {}) {
  const A = o.at || [0, 0, 0], Z = o.size ?? 1, k = o.k ?? 1, op = o.open ?? 0.6, ln = o.lean ?? 0, cs = Math.cos(ln), sn = Math.sin(ln), eye = o.eye || [1, 0.72, 0.16], mark = o.mark || [1, 0.66, 0.2], t = b.t; if (k <= 0.01) return;
  const P = (x: number, y: number, z = 0): V3 => [A[0] + (x * cs - y * sn) * Z, A[1] + (x * sn + y * cs) * Z, A[2] + z * Z], T: Tuft[] = [];
  const hair = (x: number, y: number, z: number, ang: number, long: number, wide: number, lit: number, c: V3, rim: number, id: number, wild = 1) => { const j = (b.r(id, 121) - 0.5) * wild; T.push({ at: P(x, y, z), ang: ang + ln + j * 0.28 + 0.05 * Math.sin(t * 5 + id), long: long * Z * (1 - 0.15 * wild + 0.4 * wild * b.r(id, 122)), wide: wide * Z, lit: lit * (0.85 + 0.3 * b.r(id, 123)), c, rim, bend: j * 0.6, seed: id * 0.61, k }); };
  const K0: V3 = [0.085, 0.08, 0.10], K1: V3 = [0.13, 0.122, 0.145], K2: V3 = [0.20, 0.185, 0.20], IN: V3 = [0.30, 0.235, 0.21]; let id = (o.seed || 0) * 400;
  // 颈毛：最外面一大圈
  for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) { const f = i / 25, a = -1.5708 + (f - 0.5) * (5.0 - r * 0.25), R = 0.72 - r * 0.13; const dn = clamp(0.62 - Math.sin(a) * 0.55), hi = Math.sin(a) > 0.35; if (!hi) hair(Math.cos(a) * R * 0.80, Math.sin(a) * R - 0.12, -0.3 + r * 0.06, a + (a < -1.5708 ? 0.42 : -0.42), (0.80 - r * 0.13) * dn, 0.115, 0.7 + r * 0.16, r ? K1 : K0, 0.34 - r * 0.08, id++); }
  // 耳朵：外面黑，里面灰褐
  for (const s of [-1, 1]) { const tip: [number, number] = [s * 0.56, 1.34], ear = (n: number, x0: number, x1: number, y0: number, y1: number, t0: number, z: number, wd: number, lit: number, c: V3, rim: number) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), x = s * (x0 + (x1 - x0) * u), y = y0 + (y1 - y0) * u, a = Math.atan2(tip[1] - t0 - y, tip[0] - x); hair(x, y, z, a, Math.hypot(tip[0] - x, tip[1] - t0 - y) * (0.94 + 0.06 * Math.sin(u * Math.PI)), wd, lit, c, rim, id++, 0.16); } }; ear(12, 0.16, 0.66, 0.5, 0.3, 0, -0.1, 0.10, 1.0, K1, 0.5); ear(7, 0.30, 0.54, 0.52, 0.42, 0.2, -0.06, 0.075, 0.75, IN, 0.02); }
  // 头顶、两颊：从眉心往外梳
  for (let r = 0; r < 5; r++) { const n = 19 - r * 2; for (let i = 0; i < n; i++) { const f = i / (n - 1), a = 1.5708 + (f - 0.5) * 5.3, R = 0.56 - r * 0.10, down = Math.sin(a) < -0.2; hair(Math.cos(a) * R * 1.02, Math.sin(a) * R * 0.86 + 0.12, 0.02 + r * 0.05, a + (down ? (Math.cos(a) > 0 ? -0.25 : 0.25) : 0), (0.34 - r * 0.03) * (Math.sin(a) > 0.5 ? 0.72 : 1), 0.088, 0.82 + r * 0.09, down && r < 3 ? K2 : K1, 0.16 - r * 0.025, id++); } }
  // 嘴：下巴先画，再是嘴里，再是牙，最后盖上嘴筒
  const jaw = -0.42 - 0.34 * op; for (let i = 0; i < 11; i++) { const f = i / 10 - 0.5; hair(f * 0.34, jaw + 0.10 - Math.abs(f) * 0.05, 0.16, -1.5708 + f * 1.3, 0.24, 0.075, 1.0, K2, 0.12, id++); }
  b.tufts(T, { kind: 0, over: o.over }); T.length = 0;
  const strip = (pts: V3[], wide: (f: number) => number, c: V3, shade: V3, shine = 0) => b.band(pts, { wide, mat: 13, k, a: c, b: shade, w: [1, 1, 1], len: shine, over: o.over });
  if (op > 0.05) { const top = -0.30, mid_: V3[] = Array.from({ length: 9 }, (_, i) => { const f = i / 8; return P((f - 0.5) * 0.46, top + (jaw + 0.06 - top) * 0.5, 0.2); }); strip(mid_, (f) => Z * 0.5 * (top - jaw - 0.02) * Math.sin(Math.min(1, 0.06 + f * 0.9) * Math.PI) ** 0.5, [0.16, 0.025, 0.035], [0.03, 0.006, 0.01]); const to = (f: number): V3 => P(0.03 * Math.sin(t * 3) * f, jaw + 0.26 - 0.19 * f, 0.22); strip([to(0), to(0.33), to(0.66), to(1)], (f) => Z * 0.085 * Math.sqrt(Math.max(0, 1 - f * f * 0.98)), [0.62, 0.22, 0.25], [0.3, 0.08, 0.1], 0.12);
    const fang = (x: number, y: number, l: number, w: number) => strip([0, 0.33, 0.66, 1].map((f) => P(x * (1 - 0.12 * f), y + l * f, 0.25)), (f) => Z * w * (1 - f) ** 0.8 + 1e-4, [0.98, 0.95, 0.88], [0.5, 0.45, 0.4], 0.1); for (const s of [-1, 1]) { fang(s * 0.150, top + 0.01, -0.22 * Math.min(1, op * 1.6), 0.032); fang(s * 0.085, top, -0.08, 0.02); fang(s * 0.032, top, -0.07, 0.018); fang(s * 0.125, jaw + 0.09, 0.17 * Math.min(1, op * 1.6), 0.028); fang(s * 0.06, jaw + 0.08, 0.06, 0.017); } }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) { const f = i / 12 - 0.5, a = -1.5708 + f * (4.5 - r * 0.4), R = 0.235 - r * 0.06; hair(Math.cos(a) * R, Math.sin(a) * R * 0.50 - 0.175 + r * 0.02, 0.26 + r * 0.03, a, 0.17 - r * 0.02, 0.058, 0.95 + r * 0.12, r ? K2 : K1, 0.08, id++); }
  for (let i = 0; i < 9; i++) { const u = i / 8; hair((b.r(id, 124) - 0.5) * 0.12, -0.08 + u * 0.42, 0.33 - u * 0.05, 1.5708, 0.2, 0.09, 1.05, i < 4 ? K2 : K1, 0.03, id++); }
  b.tufts(T, { kind: 0, over: o.over });
  strip(Array.from({ length: 7 }, (_, i) => P((i / 6 - 0.5) * 0.21, -0.145 - 0.02 * Math.sin((i / 6) * Math.PI), 0.36)), (f) => Z * 0.062 * Math.sin(Math.min(1, 0.07 + f * 0.88) * Math.PI) ** 0.6, [0.06, 0.055, 0.065], [0.015, 0.015, 0.02], 0.35);
  // 眼睛和土黄的纹
  for (const s of [-1, 1]) { const L = Array.from({ length: 11 }, (_, i) => { const f = i / 10; return P(s * (0.125 + 0.27 * f), 0.115 + 0.15 * f + 0.02 * Math.sin(f * Math.PI), 0.32); }), m = L[5], sh = (f: number) => Math.sin(Math.min(1, f * 0.98 + 0.01) * Math.PI) ** 0.75; strip(L, (f) => Z * 0.080 * sh(f) + 1e-4, [0.02, 0.018, 0.02], [0, 0, 0]); b.band(L, { wide: (f) => Z * 0.052 * sh(f) + 1e-4, mat: 13, k, a: [eye[0] * 1.5, eye[1] * 1.35, eye[2] * 1.2], b: [eye[0] * 0.9, eye[1] * 0.5, 0.02], w: [1, 1, 0.9], len: 0.9, over: o.over }); const d = 0.05; strip([P(s * 0.262 - d * 0.1 * s, 0.215 + d, 0.33), P(s * 0.262, 0.205, 0.33), P(s * 0.262 + d * 0.1 * s, 0.195 - d, 0.33)], (f) => Z * 0.014 * (1 - Math.abs(f - 0.5) * 1.4), [0.02, 0.01, 0], [0, 0, 0]); b.glow(m[0], m[1], Z * 0.26, 0.55 * k, eye); }
  const pu = 0.65 + 0.35 * Math.sin(t * 6), X = (p: [number, number][], g = 1) => ({ p: p.map(([x, y]) => P(x, y, 0.3)), k: g * k * pu, w: 0.026 * Z }), M: Line[] = [X([[0, 0.34], [0.018, 0.46], [-0.012, 0.6], [0.01, 0.74]], 1.1)]; for (const s of [-1, 1]) M.push(X([[s * 0.01, 0.46], [s * 0.075, 0.55], [s * 0.09, 0.67]], 0.8), X([[s * 0.44, 0.27], [s * 0.53, 0.34], [s * 0.52, 0.44], [s * 0.60, 0.53]], 0.8), X([[s * 0.29, 0.07], [s * 0.35, -0.04], [s * 0.33, -0.15], [s * 0.41, -0.27], [s * 0.39, -0.38]], 1), X([[s * 0.33, -0.15], [s * 0.43, -0.17], [s * 0.48, -0.25]], 0.7), X([[s * 0.42, 0.04], [s * 0.49, -0.03], [s * 0.50, -0.12]], 0.7)); b.web(M, { a: mark, b: mark, w: [1, 0.9, 0.62], over: o.over });
}
