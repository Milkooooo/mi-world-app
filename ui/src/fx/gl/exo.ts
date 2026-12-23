// 金 · 外骨骼。图上那一整条机械臂是穿戴完成的样子，分两部分：贴着手臂的外骨骼（八件），和从里头弹出来的爪刃、臂刃。
// 八件甲片各自成件，能一件件飞过来扣上；底下是手臂本人，先裹一层液态金属，甲片再往上锁。
// 尺子：图上一格 = 0.007，图上手朝下，这边手朝上（整张图转半圈）；手背朝着人，拇指在左。臂刃那根轴在 AXLE。
import type { V3 } from '../../scene/gl';
import { at, curve, Forge, gon, round, slab, type Mesh, type P2 } from './mesh';
import type { Stuff } from './steel';

const K = 0.007, PI = Math.PI, P = (x: number, y: number): P2 => [(250 - x) * K, (y - 392) * K + 0.4], mix = (a: number, b: number, k: number) => a + (b - a) * k, line = (a: V3, b: V3, n: number): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => [mix(a[0], b[0], i / n), mix(a[1], b[1], i / n), mix(a[2], b[2], i / n)]);
/** 臂刃的轴：手肘外侧 */
export const AXLE: V3 = [0.336, -1.602, 0.12];
/** 手臂每一截多粗：[高, 半宽, 半厚] */
const LIMB: [number, number, number][] = [[-4.2, 0.30, 0.30], [-2.6, 0.245, 0.25], [-2.05, 0.215, 0.215], [-1.75, 0.195, 0.20], [-1.45, 0.225, 0.215], [-1.15, 0.225, 0.205], [-0.8, 0.185, 0.165], [-0.45, 0.140, 0.115], [-0.26, 0.126, 0.098], [-0.14, 0.132, 0.092]];
const W = (y: number) => at(LIMB.map((l) => [l[0], l[1]]), y), D = (y: number) => at(LIMB.map((l) => [l[0], l[2]]), y);
/** 贴着手臂、离开 g 的一点。a 是角度：90 正对着人、0 在外侧、180 在拇指那侧 */
const skin = (a: number, y: number, g: number): V3 => { const r = (a * PI) / 180; return [Math.cos(r) * (W(y) + g), y, Math.sin(r) * (D(y) + g)]; };
/** 四根手指和拇指：根在哪儿、往拇指那边斜多少、多长、多粗。爪刃长在同一个地方 */
export const DIGITS: { at: V3; rz: number; len: number; r: number }[] = [{ at: [0.200, 0.43, 0.0], rz: 0.02, len: 0.44, r: 0.047 }, { at: [0.080, 0.46, 0.012], rz: 0.10, len: 0.58, r: 0.052 }, { at: [-0.050, 0.44, 0.014], rz: 0.20, len: 0.63, r: 0.054 }, { at: [-0.185, 0.36, 0.008], rz: 0.33, len: 0.57, r: 0.052 }];
/** 指节连成的那条斜线：拇指那边低一点 */
const knuckle = (x: number) => mix(0.34, 0.475, Math.max(0, Math.min(1, (x + 0.22) / 0.36)));

/* ---------- 手臂 ---------- */
function arm(): Mesh {
  const f = new Forge(), n = 26, sec = (w: number, d: number): P2[] => round(1, n).map(([x, z]): P2 => [x * w, z * d]);
  const T = curve(LIMB.map(([y, a, b]): V3 => [a, y, b]), 40), R: V3[][] = T.map(([a, y, b]) => sec(a, b).map(([x, z]): V3 => [x, y, z]));
  // 手掌：扁下来、宽开去，尽头跟着指节斜
  for (const [v, w, d, x0] of [[0.18, 0.152, 0.090, 0], [0.40, 0.196, 0.084, 0.004], [0.64, 0.228, 0.078, 0.006], [0.86, 0.238, 0.068, 0.006], [0.97, 0.226, 0.052, 0.006], [1, 0.19, 0.030, 0.006]] as const) R.push(round(1, n).map(([c, s]): V3 => { const q = (e: number, p: number) => Math.sign(e) * Math.abs(e) ** p, x = x0 + q(c, 0.8) * w; return [x, mix(-0.14, knuckle(x) + 0.02, v), q(s, 0.75) * d]; }));
  f.loft(R, 0, { a: false });
  // 拇指根
  f.sweep(curve([[-0.02, -0.14, -0.01], [-0.12, -0.05, -0.02], [-0.225, 0.06, -0.03], [-0.335, 0.185, -0.03]], 12), (u) => round(at([[0, 0.05], [0.3, 0.092], [0.7, 0.078], [1, 0.056]], u), 14, 0.86), 0);
  return f.done(70);
}
/** 手指：指节那儿鼓一点，自然地往里弯 */
function digits(): Mesh {
  const f = new Forge(), one = (P: V3[], r: number) => f.sweep(curve(P, 22), (u) => { const c = Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.93) / 0.07) ** 2)); return round(Math.max(1e-3, r * at([[0, 0.7], [0.18, 1.02], [0.30, 1.14], [0.44, 0.98], [0.54, 1.04], [0.66, 0.9], [0.76, 0.95], [0.88, 0.86], [1, 0.8]], u) * c), 14, 0.92); }, 0);
  for (const d of DIGITS) { const s = Math.sin(d.rz), c = Math.cos(d.rz), q = (u: number, z: number): V3 => [d.at[0] - s * u * d.len, d.at[1] + c * u * d.len, d.at[2] + z]; one([q(-0.42, -0.012), q(-0.05, 0.016), q(0.12, 0.004), q(0.42, -0.004), q(0.74, -0.045), q(1, -0.105)], d.r); }
  one([[-0.24, 0.08, -0.03], [-0.34, 0.19, -0.028], [-0.435, 0.33, -0.035], [-0.485, 0.48, -0.06]], 0.056);
  return f.done(70);
}

/* ---------- 八件甲 ---------- */
/** 料：0 银 1 亮边 2 暗的里子 3 灰银 4 深灰 */
const ball = (f: Forge, c: V3, r: number, m = 1) => f.push(c).lathe([[1e-4, -r], [r * 0.5, -r * 0.87], [r * 0.87, -r * 0.5], [r, 0], [r * 0.87, r * 0.5], [r * 0.5, r * 0.87], [1e-4, r]], m, 14).pop();
const rod = (f: Forge, a: V3, b: V3, r: (u: number) => number, m: number, n = 6, s = 12) => f.sweep(line(a, b, n), (u) => round(r(u), s), m, { up: [0.3, 0.2, 1] });
/** 肘罩：切出棱面的一顶硬盔，外侧压着一片折角甲，拇指那侧开一格散热槽 */
function cap(): Mesh {
  const f = new Forge();
  f.stack([[-1.80, slab(0.205, 0.205, 0.06)], [-1.745, slab(0.252, 0.245, 0.075)], [-1.63, slab(0.282, 0.272, 0.095)], [-1.50, slab(0.268, 0.264, 0.09)], [-1.385, slab(0.252, 0.246, 0.085)], [-1.37, slab(0.236, 0.230, 0.08)], [-1.40, slab(0.22, 0.215, 0.075)]], (i) => (i > 3 ? 1 : 0), { a: false, b: false });
  // 折角甲
  const q = (x: number, y: number): P2 => [(222 - x) * K, (y - 112) * K]; f.push([0.150, -1.565, 0.262], 0, 0.42).plate([[q(209, 96), q(215, 88), q(236, 91), q(244, 102), q(242, 110), q(222, 129), q(200, 135), q(198, 122)]], [[0, 0.012], [0.012, 0.030], [0.05, 0.036]], (e) => (e ? 1 : 0), { step: 0.05 }).pop();
  // 散热槽
  f.push([-0.268, -1.535, 0.115], 0, -1.02); f.box([0, 0, 0.004], 0.062, 0.098, 0.016, 0.008, 1).box([0, 0, 0.012], 0.048, 0.083, 0.012, 0.004, 2); for (const y of [-0.05, 0, 0.05]) f.box([0, y, 0.024], 0.044, 0.011, 0.008, 0.004, 3); f.pop();
  
  return f.done(24);
}
/** 前臂主壳：拇指那半边一整片、背后一片，朝着人的这面开一扇长窗，看得见底下 */
function shell(): Mesh {
  const f = new Forge(), wave = (u: number) => 0.045 * Math.sin(u * PI * 1.6 + 0.4);
  f.shell((u, v) => { const y = mix(-1.44 + wave(u), -0.40 - 0.10 * Math.sin(u * PI), v), a = mix(mix(118, 104, Math.min(1, v * 1.6)), mix(262, 246, v), u); return skin(a, y, 0.052); }, 0.014, 12, 14, 0, { lip: 1, bevel: 0.035 });
  f.shell((u, v) => skin(mix(272, 352, u), mix(-1.38, -0.56 + 0.12 * u, v), 0.048), 0.013, 7, 10, 3, { lip: 1, bevel: 0.05 });
  // 窗框：一圈压边
  const M = 30, F: V3[] = Array.from({ length: M }, (_, i) => { const a = (i / M) * PI * 2, c = Math.cos(a), s = Math.sin(a), y = -0.94 + Math.sign(s) * Math.abs(s) ** 0.75 * 0.40; return skin(70 + Math.sign(c) * Math.abs(c) ** 0.7 * mix(38, 27, (y + 1.35) / 0.8), y, 0.062); }); f.sweep(F, () => slab(0.022, 0.018, 0.008), 1, { ring: true, up: [0.3, 0, 1] });
  // 窗框上头的拱，接到肘罩
  f.shell((u, v) => skin(mix(24, 122, u), mix(-1.45 + 0.05 * Math.sin(u * PI), -1.30 + 0.05 * Math.sin(u * PI), v), 0.060), 0.014, 9, 3, 0, { lip: 1, bevel: 0.08 });
  ball(f, [0.028, -1.375, 0.285], 0.027);
  // 窗里头那块亮板
  f.shell((u, v) => skin(mix(38, 104, u), mix(-1.32, -0.55, v), 0.026), 0.008, 8, 8, 1);
  // 窗里斜着的一根细杆
  rod(f, [0.168, -0.90, 0.222], [-0.035, -0.42, 0.176], () => 0.011, 1, 4, 8);
  return f.done(38);
}
/** 外侧的瓢形甲：上沿一道波浪，球头接着从轴上下来的撑杆 */
function scoop(): Mesh {
  const f = new Forge(), top = (u: number) => at([[0, 207], [0.25, 202], [0.55, 190], [0.8, 181], [1, 187]], u), low = (u: number) => at([[0, 266], [0.3, 277], [0.6, 283], [0.85, 280], [1, 270]], u);
  f.shell((u, v) => { const y = mix(top(u), low(u), v), p = P(mix(mix(182, 201, v), mix(224, 226, v), u), y); return [p[0], p[1], 0.175 + 0.150 * Math.sin(u * 2.5 + 0.12) - 0.03 * v]; }, 0.017, 10, 12, 0, { lip: 1, bevel: 0.05, away: () => [0.4, 0, 1] });
  rod(f, [0.336, -1.56, 0.20], [0.245, -1.09, 0.335], (u) => (u < 0.12 ? 0.040 : 0.031 + 0.006 * Math.sin(u * PI)), 3, 10); ball(f, [0.245, -1.09, 0.338], 0.044);
  // 甲片底下的支脚
  rod(f, [0.27, -0.96, 0.27], [0.19, -0.92, 0.12], () => 0.024, 4, 3); rod(f, [0.25, -0.60, 0.26], [0.13, -0.56, 0.10], () => 0.024, 4, 3);
  return f.done(38);
}
/** 再外头一块侧甲：折成一道槽，外壁立着 */
function panel(): Mesh {
  const f = new Forge(), S = (u: number, v: number): V3 => { const p = P(mix(mix(157, 180, v), mix(190, 199, v), u), mix(at([[0, 200], [0.18, 194], [0.32, 184], [1, 186]], u), at([[0, 301], [0.3, 296], [1, 288]], u), v)); return [p[0], p[1], mix(-0.02, 0.135, Math.sin(u * PI * 0.5))]; };
  f.shell(S, 0.016, 8, 10, 0, { lip: 1, away: () => [0.8, 0, 1] });
  f.shell((u, v) => { const p = S(0, mix(0.03, 0.97, v)); return [p[0] - 0.03 * u, p[1], p[2] - 0.19 * u]; }, 0.014, 3, 10, 3, { lip: 1, away: () => [1, 0, 0] });
  f.shell((u, v) => { const p = S(mix(0.16, 0.5, u), mix(0.20, 0.86, v)); return [p[0] + 0.012, p[1], p[2] + 0.018]; }, 0.007, 3, 6, 2, { away: () => [0.8, 0, 1] });
  rod(f, [0.42, -0.98, 0.03], [0.20, -0.95, 0.0], () => 0.026, 4, 3); rod(f, [0.37, -0.42, 0.03], [0.12, -0.45, 0.02], () => 0.026, 4, 3);
  return f.done(38);
}
/** 手腕：横着一串盘子叠成的铰链，头上一颗大螺栓；底下几道箍 */
function hinge(): Mesh {
  const f = new Forge(), R = (r: number, y: number, h: number): [number, P2[]][] => [[y - h, round(r * 0.93, 22, 0.8)], [y - h * 0.55, round(r, 22, 0.8)], [y + h * 0.55, round(r, 22, 0.8)], [y + h, round(r * 0.93, 22, 0.8)]];
  f.stack([[-0.42, round(0.128, 22, 0.8)], [-0.12, round(0.132, 22, 0.74)]], 4, { a: false, b: false }); for (const [y, h] of [[-0.325, 0.030], [-0.245, 0.030], [-0.165, 0.030]] as const) f.stack(R(0.153, y, h), 0, { a: false, b: false });
  const a: V3 = [0.30, -0.345, 0.12], b: V3 = [-0.035, -0.455, 0.175]; for (let i = 0; i < 5; i++) { const u0 = i / 5, u1 = (i + 0.86) / 5, g = (u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)]; rod(f, g(u0), g(u1), (u) => (u < 0.2 || u > 0.8 ? 0.058 : 0.072), i % 2 ? 3 : 0, 5, 16); } rod(f, a, b, () => 0.045, 4, 3);
  f.push([-0.062, -0.462, 0.200], PI / 2).stack([[-0.05, gon(0.078, 6)], [0.02, gon(0.078, 6)], [0.034, gon(0.066, 6)]], 0).lathe([[0.050, 0.03], [0.054, 0.046], [0.046, 0.058], [0.030, 0.058], [0.026, 0.042], [1e-4, 0.042]], (i) => (i > 3 ? 2 : 1), 16).pop();
  return f.done(30);
}
/** 拇指那侧的一根直筒，筒口朝手；筒根上一枚小尖刺 */
function tube(): Mesh {
  const f = new Forge(), a: V3 = [-0.212, -0.78, 0.055], b: V3 = [-0.268, -0.285, 0.050], n = 16, sec = (r: number) => round(r, n); const L = line(a, b, 24);
  f.sweep(L, (u) => sec(at([[0, 0.050], [0.05, 0.084], [0.50, 0.088], [0.52, 0.098], [0.60, 0.098], [0.62, 0.088], [0.97, 0.092], [1, 0.084]], u)), (i) => (i > 11 && i < 15 ? 1 : 0), { b: false }); f.sweep(line([-0.264, -0.32, 0.05], [-0.2675, -0.288, 0.05], 2), (u) => sec(mix(0.076, 0.084, u)), 2, { b: false }); f.sweep(line([-0.262, -0.335, 0.05], [-0.264, -0.32, 0.05], 2), () => sec(0.078), 4);
  rod(f, [-0.175, -0.80, 0.135], [-0.262, -0.29, 0.146], () => 0.009, 1, 4, 6);
  f.sweep(curve([[-0.17, -0.77, 0.07], [-0.28, -0.80, 0.085], [-0.42, -0.865, 0.09]], 8), (u) => { const w = at([[0, 0.030], [0.25, 0.058], [1, 1e-3]], u); return [[w, 0], [0, w * 0.55], [-w, 0], [0, -w * 0.55]]; }, 0, { up: [0, 0, 1] });
  return f.done(30);
}
/** 手背甲：圆角的一块弧面，靠指节那头翻出一道唇 */
function back(): Mesh {
  const f = new Forge(), q = (x: number, y: number): P2 => { const p = P(95 + x / 3.4, 260 + y / 3.4); return [p[0] - 0.03, p[1] - 0.03]; }, line_ = (L: [number, number][]) => curve(L.map(([x, y]): V3 => [...q(x, y), 0]), 24), pick = (L: V3[], u: number): V3 => { const k = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(k)), g = k - i; return [mix(L[i][0], L[i + 1][0], g), mix(L[i][1], L[i + 1][1], g), 0]; };
  const T = line_([[352, 172], [392, 142], [455, 134], [515, 156], [552, 206]]), B = line_([[408, 300], [432, 326], [490, 312], [545, 278], [584, 246]]), M_ = line_([[352, 214], [404, 226], [462, 230], [520, 226], [576, 222]]);
  f.shell((u, v) => { const a = pick(T, u), m = pick(M_, u), b = pick(B, u), w0 = 2 * (v - 0.5) * (v - 1), w1 = 4 * v * (1 - v), w2 = 2 * v * (v - 0.5); return [a[0] * w0 + m[0] * w1 + b[0] * w2, a[1] * w0 + m[1] * w1 + b[1] * w2, 0.085 + 0.085 * (1 - (2 * u - 1) ** 2) ** 0.8 * (0.55 + 0.45 * Math.sin(v * PI)) + 0.02 * v]; }, 0.016, 16, 12, 0, { lip: 1, bevel: 0.045, away: () => [0, 0, 1] });
  f.sweep(curve(([[418, 340], [478, 334], [540, 304], [596, 258]] as const).map(([x, y], i): V3 => { const p = q(x, y); return [p[0], p[1], [0.098, 0.135, 0.135, 0.098][i]]; }), 14), () => slab(0.028, 0.018, 0.008), 1, { up: [0, 0, 1] });
  return f.done(40);
}
/** 掌骨：包着手掌的一层，背上几道筋，一直拉到四颗指节的圆珠 */
function palm(): Mesh {
  const f = new Forge(), n = 28, q = (e: number, p: number) => Math.sign(e) * Math.abs(e) ** p, ring = (v: number, w: number, d: number): V3[] => round(1, n).map(([c, s]): V3 => { const x = 0.005 + q(c, 0.72) * w; return [x, mix(-0.15, knuckle(x) - 0.012, v), q(s, 0.62) * d]; });
  f.loft([ring(0, 0.140, 0.092), ring(0.2, 0.170, 0.100), ring(0.45, 0.222, 0.096), ring(0.8, 0.252, 0.088), ring(0.95, 0.256, 0.078), ring(1, 0.245, 0.062)], (i) => (i === 4 ? 1 : 0), { a: false });
  f.sweep(curve([[-0.03, -0.14, 0.0], [-0.13, -0.05, -0.008], [-0.225, 0.05, -0.018], [-0.315, 0.145, -0.020]], 12), (u) => round(at([[0, 0.06], [0.3, 0.108], [0.72, 0.094], [0.93, 0.076], [1, 0.062]], u), 16, 0.88), (i) => (i > 10 ? 1 : 0));
  const B: [V3, number, V3][] = [[[0.216, 0.425, 0.056], 0.032, [0.175, 0.02, 0.040]], [[0.100, 0.455, 0.070], 0.036, [0.085, 0.02, 0.056]], [[-0.040, 0.425, 0.072], 0.036, [-0.008, 0.04, 0.058]], [[-0.205, 0.300, 0.068], 0.058, [-0.105, 0.04, 0.050]]];
  for (const [c, r, a] of B) { ball(f, c, r); rod(f, a, [c[0], c[1] - r * 0.4, c[2] - 0.018], (u) => mix(0.050, 0.046, u), 0, 6, 14); }
  return f.done(44);
}

/* ---------- 弹出来的爪刃 ---------- */
/** 根在 0，尖在 len；前半截还是手指粗的一段硬壳，过了那道小台阶才收成刃，往拇指那边弯（-x）。脊不在正中，两面一亮一暗 */
const claw = (len: number, w: number, bend: number, fat = 0.062) => (): Mesh => {
  const f = new Forge(), Y = (u: number) => mix(-0.10, len, u), C = curve([0, 0.2, 0.42, 0.62, 0.82, 1].map((u): V3 => [-bend * len * u ** 2.2, Y(u), -0.05 * len * u * u]), 34);
  f.sweep(C, (u) => { const a = w * at([[0, 0.80], [0.06, 1.0], [0.30, 0.98], [0.425, 0.92], [0.44, 0.80], [0.60, 0.74], [0.80, 0.50], [0.93, 0.22], [1, 0.004]], u), t = at([[0, fat * 0.8], [0.06, fat], [0.28, fat * 0.96], [0.425, fat * 0.62], [0.44, fat * 0.50], [0.7, fat * 0.36], [0.9, fat * 0.18], [1, 5e-4]], u), k = at([[0.2, 0.62], [0.45, 0.16]], u); return [[a, 0], [a * mix(0.2, 0.86, k), t * mix(0.95, 0.8, k)], [-a * 0.28 * (1 + k), t], [-a, t * k * 0.35], [-a, -t * k * 0.35], [-a * 0.28 * (1 + k), -t], [a * mix(0.2, 0.86, k), -t * mix(0.95, 0.8, k)]]; }, (_, j) => (j === 1 || j === 2 ? 1 : 0), { up: [0, 0, 1] });
  return f.done(24);
};
/** 拇指上那一枚：先往外拱，再往里勾 */
function pollex(): Mesh {
  const f = new Forge(), C = curve([[-0.25, 0.07, -0.02], [-0.385, 0.165, -0.012], [-0.545, 0.285, -0.016], [-0.650, 0.44, -0.035], [-0.700, 0.665, -0.07]], 26);
  f.sweep(C, (u) => { const a = at([[0, 0.070], [0.12, 0.090], [0.40, 0.084], [0.43, 0.072], [0.7, 0.056], [0.9, 0.024], [1, 5e-4]], u), t = at([[0, 0.058], [0.3, 0.062], [0.43, 0.038], [0.8, 0.018], [1, 5e-4]], u), k = at([[0.2, 0.6], [0.45, 0.14]], u); return [[a, 0], [a * mix(0.15, 0.8, k), t * 0.9], [-a * 0.35, t], [-a, t * k * 0.3], [-a, -t * k * 0.3], [-a * 0.35, -t], [a * mix(0.15, 0.8, k), -t * 0.9]]; }, (_, j) => (j === 1 || j === 2 ? 1 : 0), { up: [0, 0, 1] });
  return f.done(24);
}

export const SILVER: Stuff[] = [{ c: [0.74, 0.74, 0.79], met: 1, rough: 0.17, kind: 11 }, { c: [0.96, 0.95, 0.97], met: 1, rough: 0.10, kind: 11 }, { c: [0.20, 0.215, 0.20], met: 0.8, rough: 0.42 }, { c: [0.56, 0.57, 0.64], met: 1, rough: 0.22, kind: 11 }, { c: [0.26, 0.275, 0.31], met: 1, rough: 0.3, kind: 11 }];
const STEEL = SILVER, FLESH: Stuff[] = [{ c: [1.25, 1.02, 0.92], kind: 9, rough: 0.5 }], LIQUID: Stuff[] = [{ c: [0.62, 0.65, 0.72], met: 1, rough: 0.05, kind: 10 }];
type Work = { mesh: () => Mesh; mats: Stuff[] };
/** 穿上去的先后：从手肘往手上走 */
export const SUIT = ['xcap', 'xshell', 'xpanel', 'xscoop', 'xtube', 'xhinge', 'xpalm', 'xback'] as const;
export const EXO: Record<string, Work> = {
  arm: { mesh: arm, mats: FLESH }, digits: { mesh: digits, mats: FLESH }, armq: { mesh: arm, mats: LIQUID }, digitsq: { mesh: digits, mats: LIQUID },
  xcap: { mesh: cap, mats: STEEL }, xshell: { mesh: shell, mats: STEEL }, xpanel: { mesh: panel, mats: STEEL }, xscoop: { mesh: scoop, mats: STEEL }, xtube: { mesh: tube, mats: STEEL }, xhinge: { mesh: hinge, mats: STEEL }, xpalm: { mesh: palm, mats: STEEL }, xback: { mesh: back, mats: STEEL },
  talon: { mesh: claw(1.44, 0.094, 0.20), mats: STEEL }, pinky: { mesh: claw(0.66, 0.074, 0.10, 0.052), mats: STEEL }, pollex: { mesh: pollex, mats: STEEL },
};
