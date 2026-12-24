// 金：分两步。先穿外骨骼——页面上的框拆成钢条飞过来，化成液态金属从肩膀漫到指尖，八件甲一件件扣上；再弹刃——五枚爪刃从指节里顶出来，臂刃从手肘的轴上甩开，像螳螂的两把镰，然后撕开屏幕。
import { back, inn, io, out, TAU } from '../kit';
import { biggest, boxes, rims } from './boxes';
import type { ModelOpt, Part } from './lab';
import type { Box, Slab } from './page';
import { clamp, jolt, lerp, mulM, safe, shafts, span } from './stage';
import { hump, seg, turn, type Scene, type V3 } from './scene';
import { REACH } from './smith';
import { AXLE, DIGITS, SUIT } from './exo';
import { mid, trail, type Play } from './sig-kit';
import { camera, HOME, point, pose as posed, ring, run, rush, sail, swish, type Key, type Pose } from './move';

export type ArmPose = { at: V3; size: number; /** 指尖朝哪儿、绕着小臂转多少（给了就不看下面三个转角） */ d?: V3; roll?: number; rx?: number; ry?: number; rz?: number; /** 爪刃弹出来几成 */ claw?: number; /** 臂刃翻开几成 */ blade?: number; /** 臂刃往前勾多少（1 是正对着你勾下来） */ hook?: number; /** 液态金属裹到哪儿：0 还是自己的胳膊，1 整条裹好 */ coat?: number; /** 甲片扣上几成：0 一片没有，1 全穿好 */ suit?: number; k?: number; spin?: number; key?: V3; edge?: V3; blur?: number; /** 左手：照镜子 */ flip?: boolean; smear?: ModelOpt['smear']; ghost?: boolean; tone?: V3; flash?: number };
const pose = (o: ArmPose) => { const S = o.flip ? -1 : 1; return mulM(o.d ? point(o.d, o.roll) : turn(o.rx || 0, o.ry || 0, o.rz || 0), new Float32Array([S, 0, 0, 0, 1, 0, 0, 0, 1])); }, by = (m: Float32Array, v: V3, s = 1): V3 => [(m[0] * v[0] + m[3] * v[1] + m[6] * v[2]) * s, (m[1] * v[0] + m[4] * v[1] + m[7] * v[2]) * s, (m[2] * v[0] + m[5] * v[1] + m[8] * v[2]) * s], plus = (a: V3, c: V3): V3 => [a[0] + c[0], a[1] + c[1], a[2] + c[2]];
/** 台上的位置：把手臂自己坐标里的一点变到台上（指节在 0.4，手肘在 -1.6） */
export const onArm = (o: ArmPose, x: number, y: number, z = 0): V3 => plus(o.at, by(pose(o), [x, y, z], o.size));
/** 臂刃怎么摆：收着的时候刀尖朝后、贴着上臂；一翻，从外侧绕过来，弓着背往前勾。和螳螂那两把镰一个动作 */
const scythe = (o: ArmPose, B: number) => mulM(pose(o), mulM(turn(-0.10 * (o.hook ?? 0.7), 1.15 * (o.hook ?? 0.7), 0), turn(0, 0, (1 - B) * -2.9)));
/** 臂刃上的一点（0 在轴上，1 在刀尖），给火星和星芒用 */
export const onBlade = (o: ArmPose, u: number): V3 => plus(onArm(o, ...AXLE), by(scythe(o, o.blade ?? 1), [u > 0.98 ? -0.30 : 0.62 * Math.sin(Math.min(1, u * 1.1) * 2.6), REACH * u, 0], o.size));
/** 第 i 条爪刃的尖（0 小指 … 3 食指） */
export const onTip = (o: ArmPose, i: number): V3 => { const d = DIGITS[i], l = i ? 1.42 * CLAW[i] : 0.64, b = i ? 0.2 : 0.1; return onArm(o, d.at[0] - Math.sin(d.rz) * l - Math.cos(d.rz) * b * l, d.at[1] + Math.cos(d.rz) * l - Math.sin(d.rz) * b * l, 0); };
const CLAW = [1, 0.92, 1, 0.97];
/** 每件甲从哪边飞过来、边飞边转多少 */
const FROM: Record<(typeof SUIT)[number], [V3, V3]> = { xcap: [[0.1, -1.3, 0.7], [0.4, 1.2, 0]], xshell: [[-1.6, 0.2, 0.5], [0, -1.1, 0.3]], xpanel: [[1.7, 0.3, 0.3], [0, 1.3, -0.5]], xscoop: [[1.1, -0.2, 1.3], [0.9, 0.6, 0]], xtube: [[-1.5, -0.5, 0.5], [0, 0, 1.1]], xhinge: [[0.5, 0, 1.4], [0, 1.6, 0.4]], xpalm: [[0, 1.5, 0.3], [0, 0.9, 0]], xback: [[0.2, 0.7, 1.4], [-1.0, 0, 0.4]] };
/** 第 i 件是在 suit 走到几成时扣上的 */
export const latch = (i: number) => (i + LAP) / (SUIT.length - 1 + LAP); const LAP = 1.9;
/** 每件甲扣上的那一点（手臂自己的坐标），火星从那儿出 */
export const CLICK: V3[] = [[0.05, -1.5, 0.26], [-0.15, -0.95, 0.18], [0.45, -0.9, 0.12], [0.26, -0.95, 0.32], [-0.24, -0.55, 0.12], [0.1, -0.38, 0.18], [0, 0.35, 0.08], [0.1, 0.02, 0.18]];
export function limb(b: Scene, o: ArmPose) {
  const M = pose(o), k = o.k ?? 1, e = clamp(o.claw ?? 0, 0, 1.2), B = o.blade ?? 0, S = o.size, coat = o.coat ?? 1, suit = o.suit ?? 1, L: Part[] = [], fly: [Part, number][] = [], lamp: ModelOpt = { k, spin: o.spin, key: o.key, edge: o.edge, blur: o.blur, smear: o.smear, tone: o.tone, flash: o.flash };
  const put = (id: string, x: Partial<Part> = {}): Part => ({ id, m: M, at: o.at, size: S, ...x }), Y = lerp(-4.4, 1.35, coat), fingers = e < 0.3;
  // 底下是她自己的胳膊；液态金属从肩膀那头漫下来，漫到哪儿哪儿就是金属的
  if (coat < 1) { L.push(put('arm', { cut: [Y, 2] })); if (fingers) L.push(put('digits', { cut: [Y, 2] })); } if (coat > 0) { const cut: [number, number] | undefined = coat < 1 ? [Y, -2] : undefined; L.push(put('armq', { cut })); if (fingers) L.push(put('digitsq', { cut })); }
  // 八件甲，一件件飞过来扣上：先慢后快，最后那一下是砸上去的
  SUIT.forEach((id, i) => { const u = clamp((suit * (SUIT.length - 1 + LAP) - i) / LAP); if (u <= 0) return; if (u >= 1) return void L.push(put(id)); const f = 1 - inn(u) ** 0.9, [d, r] = FROM[id], g = by(M, d, S * f); fly.push([put(id, { m: mulM(M, turn(r[0] * f, r[1] * f, r[2] * f)), at: plus(o.at, g) }), u]); });
  // 爪刃顺着手指往外顶：根一直藏在指节里
  if (e > 0.01) { DIGITS.forEach((d, i) => { const len = i ? 1.44 : 0.66, z = CLAW[i], back_ = len * Math.max(0, 1 - e), m = mulM(M, turn(0, 0, d.rz)), at = plus(o.at, plus(by(M, [d.at[0], d.at[1] - 0.05, d.at[2] + 0.01], S), by(m, [0, -back_ * z, 0], S))); L.push({ id: i ? 'talon' : 'pinky', m, at, size: S * z, cut: e < 0.995 ? [back_ - 0.06, 1] : undefined }); }); const f = Math.max(0, 1 - e); L.push(put('pollex', { at: plus(o.at, by(M, [0.40 * f, -0.56 * f, 0], S)), cut: e < 0.995 ? [0.10 + 0.54 * f, 1] : undefined })); }
  // 臂刃，和推着它翻出来的两根杆
  if (B > 0.01) { const m = scythe(o, B), H = onArm(o, ...AXLE); if (B > 0.6) for (const [q, a] of [[[0.25, 0.27, -0.02], [0.43, -1.04, 0.0]], [[0.30, 0.36, 0.03], [0.375, -1.03, 0.08]]] as [V3, V3][]) { const Q = onArm(o, ...a), T = plus(H, by(m, q, S)), v: V3 = [T[0] - Q[0], T[1] - Q[1], T[2] - Q[2]], l = Math.hypot(...v) || 1; L.push({ id: 'piston', m: toward([v[0] / l, v[1] / l, v[2] / l], l / S), at: Q, size: S }); } L.push({ id: 'mantis', m, at: H, size: S * (0.55 + 0.45 * clamp(B * 2.5)) }); }
  b.model(L, lamp); for (const [p, u] of fly) b.model([p], { ...lamp, k: k * clamp(u * 5), hot: 0.75 * (1 - u) ** 1.5 + 0.12, blur: (o.blur || 0) + 2.2 * u ** 3 });
}
/** 让一根杆朝着 u 立起来，拉到 l 那么长 */
const toward = (u: V3, l: number) => { const a: V3 = Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], x: V3 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]], n = Math.hypot(...x) || 1, X: V3 = [x[0] / n, x[1] / n, x[2] / n], Z: V3 = [X[1] * u[2] - X[2] * u[1], X[2] * u[0] - X[0] * u[2], X[0] * u[1] - X[1] * u[0]]; return new Float32Array([...X, u[0] * l, u[1] * l, u[2] * l, ...Z]); };
const COLD: V3 = [0.98, 0.99, 1.06], RIM: V3 = [0.42, 0.6, 1], /** 甲片侧面的反光：银里带一点点淡紫 */ SHEEN: V3 = [0.30, 0.34, 0.54], MOLT: V3 = [1, 0.4, 0.1], PALE: V3 = [1, 0.86, 0.6];
/** 彩蛋：一条永远走不完的进度条。飞快冲到九成九，然后就卡在那儿；最后好不容易满了，又从头来过 */
function loading(b: Scene, p: number) {
  const w = b.w * 0.62, x = (b.w - w) / 2, y = b.h * 0.115, f = seg(p, 0.03, 0.07) * (1 - seg(p, 0.975, 0.995)), v = p < 0.925 ? 0.99 * out(seg(p, 0.05, 0.22)) + 0.002 * Math.sin(b.t * 9) * +(p > 0.22) : p < 0.945 ? 1 : 0.03, at = (u: number): V3 => b.on(x + 5 + (w - 10) * u, y + 8), stuck = p > 0.22 && p < 0.925 ? 0.6 + 0.4 * Math.sin(b.t * 5) : 1;
  rims(b, [{ q: [x, y, w, 16, 8], k: 0.8 * f, w: 0.028 }], { a: RIM, b: RIM, w: [1, 1, 1] }); b.band(Array.from({ length: 14 }, (_, i) => at((v * i) / 13)), { wide: () => 0.045, mat: 0, k: 1.5 * f * stuck, a: p > 0.925 && p < 0.945 ? [0.5, 1, 0.7] : RIM, w: [1, 1, 1], over: true }); const e = at(v); b.star(e[0], e[1], 0.14, f * stuck);
  // 卡在 99% 的工夫，杯子端上来了，冒着热气
  const c = back(seg(p, 0.25, 0.29)) * (1 - io(seg(p, 0.93, 0.955))); if (c > 0.02) { const z = 0.155 * c, m: V3 = b.on(x + w - 30, y - 2, 0.35); m[1] += z * 0.74; b.puffs('boom', [0, 1, 2].map((i) => { const u = (b.t * 0.45 + i / 3) % 1; return { at: [m[0] - 0.02 + 0.05 * Math.sin(u * 7 + i), m[1] + z * 0.8 + u * 0.42, 0.3] as V3, size: 0.07 + 0.10 * u, f: 8 + 18 * u, k: 0.42 * c * Math.sin(u * Math.PI), seed: i, heat: 0, smoke: 0.7, rot: i * 2 }; }), { ash: [0.86, 0.86, 0.9], sun: [1, 1, 1] }).model([{ id: 'mug', at: m, size: z, m: turn(0.62, -0.5 + 0.06 * Math.sin(b.t), 0) }], { shadow: [0.03, -0.04, 0.5], halo: 0.1, layer: 'over' }); }
}

/** 框拆成四根钢条，一根根飞进手里：home 是还在框上几成（1 是好好待着，0 是已经嵌进手里） */
function bars(b: Scene, L: Box[], home: (i: number, j: number) => number, to: (i: number, j: number) => V3): Slab[] {
  const M: Slab[] = [];
  L.forEach((q, i) => { const w = 9; ([[q[0], q[1], q[2], w, 3], [q[0], q[1] + q[3] - w, q[2], w, 3], [q[0], q[1], w, q[3], 3], [q[0] + q[2] - w, q[1], w, q[3], 3]] as Box[]).forEach((v, j) => {
    const h = home(i, j); if (h >= 1 || h <= 0) return; const f = 1 - h, c = b.on(...mid(v)), T = to(i, j), a = Math.sin(f * Math.PI), r = (n: number) => b.r(i * 4 + j, 74 + n) - 0.5;
    M.push({ box: v, at: [(T[0] - c[0]) * f + r(0) * 1.1 * a, (T[1] - c[1]) * f + (0.25 + 0.5 * r(1)) * a, 0.75 * a + 0.3 * f], m: turn(r(2) * 5 * a, r(3) * 5 * a, (r(4) * 5 + (j < 2 ? 1.57 : 0)) * f), size: Math.max(0.16, 1 - 0.82 * f ** 1.6), thick: 7, mat: 1, lit: 1.3 / Math.max(0.3, b.amb), em: 0.35 * a, k: Math.min(1, a * 8) }); }); });
  return M;
}
/** 右臂的姿势：[手腕 x y z，指尖朝哪儿 x y z，绕小臂转，多大]。先从你眼前伸进去穿甲，再掉过头来冲着你弹爪，横过镜头撕下去 */
const RIGHT: Key[] = [[0.02, [0.5, -3.4, 1.0, -0.1, 0.8, -0.6, 1.2, 0.98]], [0.12, [0.16, -0.10, -0.10, -0.10, 0.74, -0.66, 0.5, 0.98], 'over'], [0.25, [0.10, -0.12, 0.0, 0.05, 0.78, -0.62, -0.25, 1.0]], [0.325, [0.12, -0.30, 0.05, 0.02, 0.86, -0.50, 0.15, 1.02]],
  [0.36, [0.22, -1.10, -0.45, 0.06, 0.90, 0.10, 0.45, 1.02]], [0.378, [0.06, -0.92, -0.05, -0.12, 0.72, 0.68, -0.05, 1.05], 'whip'], [0.42, [0.10, -0.95, -0.12, -0.10, 0.78, 0.60, 0.12, 1.05], 'over'], [0.455, [0.30, -1.05, 0.0, 0.10, 0.92, 0.34, 0.45, 1.04], 'over'], [0.53, [0.42, -1.10, 0.10, -0.30, 0.86, 0.42, 0.25, 1.04]],
  [0.579, [1.15, 0.05, -0.75, 0.52, 0.76, 0.40, -0.75, 1.15]], [0.619, [-0.95, -1.75, 0.15, -0.80, -0.30, 0.55, 0.55, 1.15], 'whip'], [0.645, [-1.9, -3.4, 0.5, -0.86, -0.50, 0.40, 0.8, 1.15], 'out'], [0.66, [0.9, -4.6, 0.6, 0.1, 0.9, -0.3, 0.6, 1.0], 'lin'], [0.70, [0.9, -4.6, 0.6, 0.1, 0.9, -0.3, 0.6, 1.0]], [0.77, [0.60, -1.72, 0.12, -0.02, 0.94, -0.34, 0.28, 1.0]], [0.925, [0.60, -1.72, 0.12, -0.02, 0.94, -0.34, 0.20, 1.0]], [0.975, [0.8, -5.0, 0.6, 0, 0.9, -0.4, 0.5, 1.0], 'in']];
const LEFT: Key[] = [[0.455, [-1.5, -3.6, 0.9, 0.1, 0.8, -0.5, -0.6, 1.04]], [0.53, [-0.42, -1.10, -0.10, 0.30, 0.86, 0.42, -0.25, 1.04], 'over'], [0.579, [-0.80, -1.75, -0.5, -0.05, 0.95, 0.25, -0.35, 1.06]], [0.615, [-0.95, -2.3, -0.6, -0.15, 0.95, 0.25, -0.3, 1.06]], [0.671, [-1.20, -0.35, -1.20, -0.62, 0.70, 0.30, 0.7, 1.12]], [0.711, [0.55, -1.75, -0.75, 0.80, 0.10, 0.52, -0.4, 1.12], 'whip'], [0.735, [1.9, -3.6, -0.5, 0.9, -0.4, 0.2, -0.8, 1.12], 'out'], [0.747, [-0.9, -4.6, 0.6, -0.1, 0.9, -0.3, -0.6, 1.0], 'lin'], [0.82, [-0.60, -1.72, 0.12, 0.02, 0.94, -0.34, -0.28, 1.0]], [0.925, [-0.60, -1.72, 0.12, 0.02, 0.94, -0.34, -0.2, 1.0]], [0.975, [-0.8, -5.0, 0.6, 0, 0.9, -0.4, -0.5, 1.0], 'in']];
const SHOT: Key[] = [[0, HOME], [0.12, [0.32, -0.10, -0.03, 0, 0, 0, 1.45], 'out'], [0.325, [-0.30, 0.06, 0.02, 0, 0, 0.12, 1.55]], [0.362, [-0.20, 0.10, 0.03, 0, 0, -0.2, 1.7]], [0.382, [0.06, -0.20, -0.04, 0, 0, 0.28, 1.95], 'whip'], [0.45, [0.10, -0.16, -0.02, 0, 0, 0.12, 1.7]], [0.53, [0, -0.26, 0, 0, 0, 0.10, 1.65]], [0.579, [0.34, -0.10, 0.10, 0, 0, -0.10, 1.75]], [0.619, [-0.26, 0.14, -0.10, 0, 0, 0.05, 1.8], 'whip'], [0.671, [-0.36, -0.06, -0.10, 0, 0, -0.10, 1.75]], [0.711, [0.26, 0.10, 0.10, 0, 0, 0.05, 1.8], 'whip'], [0.78, [0.10, 0.04, 0.02, 0, 0, 0, 1.35]], [0.885, HOME], [1, HOME]];

const SMALL: Key[] = [[0, [0.6, -3.0, 0.9, -0.1, 0.8, -0.6, 1.2, 0.62]], [0.14, [0.24, -0.18, -0.10, -0.12, 0.76, -0.64, 0.5, 0.62], 'over'], [0.33, [0.22, -0.20, -0.02, 0.02, 0.80, -0.60, -0.2, 0.63]], [0.375, [0.32, -0.80, -0.40, 0.08, 0.92, 0.10, 0.4, 0.63]], [0.405, [0.14, -0.72, -0.10, -0.12, 0.74, 0.66, -0.05, 0.65], 'whip'], [0.46, [0.16, -0.74, -0.14, -0.10, 0.78, 0.62, 0.1, 0.65], 'over'], [0.565, [0.98, 0.20, -0.62, 0.52, 0.76, 0.40, -0.7, 0.72]], [0.655, [-0.72, -1.10, 0.10, -0.80, -0.28, 0.55, 0.5, 0.72], 'whip'], [0.76, [-1.9, -2.4, 0.4, -0.86, -0.50, 0.40, 0.8, 0.72], 'in'], [1, [-3, -4, 0.4, -0.86, -0.50, 0.40, 0.8, 0.72]]];
export const forge: Play = {
  cast(b, p) {
    const D = b.dur, t = b.t, w = b.w, h = b.h, suit0 = 0.150, suit1 = 0.325, snikt = 0.372, swing = 0.424, pop2 = 0.497, c1 = 0.605, c2 = 0.697, screw = 0.952, egg = b.combo >= 3, L = boxes(b, 14, 30, 14), n = L.length; b.key = COLD; b.edge = SHEEN; b.B = [0.35, 0.62, 1]; b.W = [0.9, 0.97, 1]; b.sun = [-0.55, 0.8, 0.7];
    { const q = run(p, SHOT); q[1] += 0.05 * ring((p - snikt) * D, 5, 6) + 0.09 * ring((p - c1) * D, 3.4, 4); q[0] += 0.08 * ring((p - c2) * D, 3.4, 4); camera(b, 0, [[0, q]], { piv: [0, -0.2, 0], hand: 1 }); }
    const dark = 0.76 * span(p, 0.01, 0.13, 0.84, 0.96), s1 = (p - snikt) * D, s2 = (p - swing) * D, s3 = (p - pop2) * D, r1 = (p - c1) * D, r2 = (p - c2) * D;
    // 整页的字从上往下变成指令；最后再一行行变回来
    const code = clamp(seg(p, 0.015, 0.03)) * (1 - io(seg(p, 0.85, 0.94))), swept = seg(p, 0.015, 0.14) * (h + 70);
    if (p > c1 - 0.03) { const open = clamp(out(seg(r1, 0, 0.16))) * (1 + 0.1 * Math.sin(p * 60) * Math.exp(-Math.max(0, r1) * 5)), heat = 0.30 + 1.1 * Math.exp(-Math.max(0, Math.min(r1, r2 > 0 ? r2 : 9)) * 1.9); b.amb = 1 - dark * 0.8; b.post.front = clamp(dark * 3); b.sheet('rend', [seg(p, c1 - 0.022, c1 + 0.008), 30 * open, heat * (1 - seg(p, 0.92, 0.955)), seg(p, 0.80, 0.915)], [w * 0.5, h * 0.42, 1.02, w * 0.17], [h * 0.5, 3, 0, 0.7], [w * 0.52, h * 0.5, -0.5, seg(p, c2 - 0.022, c2 + 0.008)], [1, code, h * 2]); }
    else { b.amb = 1 - dark; b.post.front = clamp(dark * 3); b.sheet('forge', [code, swept, 0, 0]); }
    shafts(b, 0.42 * dark, { n: 3, lean: 0.28, wide: 0.5, c: [0.55, 0.72, 1], seed: 8 }); b.dust(0.8 * dark, 70);

    // 右臂先来：光着的胳膊升起来，裹上金属，一件件扣好，弹爪，翻刃；左臂从另一边上来，两把螳螂刀交叉架起；右手一爪，左臂回手一刀；收刃，卸甲，垂下去
    const cross = io(seg(p, 0.455, 0.53)), w2 = io(seg(p, c1 + 0.012, c2 - 0.026)), rest2 = io(seg(p, c2 + 0.03, 0.80)), P = posed(p, RIGHT), Q = posed(p, LEFT);
    const tense = hump(p, 0.335, snikt - 0.006, snikt), away = (a: number, z: number) => 1 - io(seg(p, a, z)), still: V3 = [0.015 * Math.sin(t * 1.3) + 0.012 * tense * Math.sin(t * 90), 0.018 * Math.sin(t * 1.7), 0], flashy = 1 + 0.5 * Math.exp(-Math.max(0, s1) * 5) * +(s1 > 0), key: V3 = [COLD[0] * flashy, COLD[1], COLD[2]], strip = (a: number) => 1 - seg(p, a, a + 0.075), skin = (a: number) => 1 - io(seg(p, a, a + 0.055));
    const A1: ArmPose = { key, at: plus(P.at, still), size: P.size, d: P.d, roll: P.roll, hook: lerp(0.35, 0.12, cross), claw: p < 0.8 ? back(seg(p, snikt - 0.004, snikt + 0.016)) : away(0.825, 0.846), blade: p < 0.8 ? back(seg(p, swing - 0.02, swing + 0.014)) : away(0.803, 0.830), coat: p < 0.5 ? io(seg(p, 0.085, 0.185)) : skin(0.885), suit: p < 0.5 ? seg(p, suit0, suit1) : strip(0.845), spin: -0.8 + p * 3.4 + 0.9 * out(clamp(s1 * 2.4)) * +(s1 > 0) };
    const A2: ArmPose = { key, at: [Q.at[0] - still[0], Q.at[1] + 0.018 * Math.sin(t * 1.7 + 1), Q.at[2]], size: Q.size, d: Q.d, roll: Q.roll, flip: true, hook: lerp(0.12, 0.45, w2) * (1 - 0.5 * rest2), claw: p < 0.8 ? back(seg(p, pop2 - 0.004, pop2 + 0.016)) : away(0.837, 0.858), blade: p < 0.8 ? back(seg(p, pop2 - 0.022, pop2 + 0.012)) : away(0.815, 0.842), coat: p < 0.6 ? 1 : skin(0.895), suit: p < 0.6 ? seg(p, 0.42, pop2 - 0.012) : strip(0.857), spin: 0.8 - p * 3.4 };
    // 框的钢条：先一根根飞进右臂，最后两条手臂再把它们送回原处
    const kn = (i: number, j: number): V3 => onArm(A1, ...CLICK[(i * 4 + j) % CLICK.length]), F = (i: number, j: number) => 0.050 + 0.125 * (1 - i / Math.max(1, n)) + 0.007 * j, B_ = (i: number, j: number) => 0.825 + 0.075 * (i / Math.max(1, n)) + 0.004 * j;
    b.slabs(p < 0.5 ? bars(b, L, (i, j) => 1 - io(seg(p, F(i, j), F(i, j) + 0.075)), kn) : bars(b, L, (i, j) => io(seg(p, B_(i, j), B_(i, j) + 0.06)), (i, j) => onArm(i % 2 ? A1 : A2, ...CLICK[(i * 4 + j) % CLICK.length])));
    rims(b, L.map((q, i) => { const on = seg(p, 0.02 + 0.06 * (1 - i / Math.max(1, n)), 0.05 + 0.06 * (1 - i / Math.max(1, n))), off = seg(p, F(i, 0), F(i, 0) + 0.02), home = seg(p, B_(i, 3) + 0.05, B_(i, 3) + 0.062), z = (p - B_(i, 3) - 0.058) * D; return { q, k: on * (p < 0.5 ? 0.75 - 0.6 * off : 0.15 * (1 - home) + (z > 0 ? 1.1 * Math.exp(-z * 5) : 0)), w: 0.017 }; }), { a: [0.6, 0.72, 0.85], b: [0.6, 0.72, 0.85], w: [0.94, 0.98, 1] });
    for (let i = 0; i < n; i++) { const s = (p - F(i, 1) - 0.075) * D; if (s > 0 && s < 0.5) { const a = kn(i, 1), f = b.see(a); b.star(f[0], f[1], 0.16, 1.5 * Math.exp(-s * 16), [1, 1, 1]).bits({ n: 26, age: s, life: 0.45, at: a, v: [0.4, 2.6], drag: 3, grav: 3, size: [0.004, 0.012], long: 1.6, br: 2.2, c: [PALE, MOLT, RIM], seed: i }); jolt(b, s, 0.16, 20); } }
    // 装回去的时候，焊点沿着口子往下走
    { const e = seg(p, 0.80, 0.915); if (e > 0 && e < 1) for (let i = 0; i < 3; i++) { const f = e * 2.6 - 1.3 - i * 0.05, o = (i - 1) * w * 0.17; if (Math.abs(f) > 0.96) continue; const c = b.on(w * 0.5 + Math.cos(1.02) * f * h * 0.5 - Math.sin(1.02) * o, h * 0.42 + Math.sin(1.02) * f * h * 0.5 + Math.cos(1.02) * o, 0.1); b.star(c[0], c[1], 0.14 + 0.06 * Math.sin(t * 70 + i), 2, [0.9, 0.96, 1]).glow(c[0], c[1], 0.24, 0.9, [1, 0.7, 0.4]).bits({ n: 46, at: c, life: 0.45, v: [0.5, 2.6], drag: 2, grav: 4, size: [0.004, 0.013], long: 1.6, br: 2, c: [PALE, MOLT, MOLT], seed: i }); } }

    // 左臂在后头、右臂压在前头；挥起来的时候带着残影
    const drag = (o: ArmPose, K: Key[]) => limb(b, { ...o, ...swish(b, (q) => posed(q, K), p, 0.0055, 1.7) });
    if (p < 0.975) { const left = () => { if (p > 0.45) drag(A2, LEFT); }, right = () => { if (p > 0.02) drag(A1, RIGHT); }; if (p < 0.65) { left(); right(); } else { right(); left(); } }
    // 金属漫到哪儿，哪儿有一圈亮边、溅几滴
    { const c = A1.coat ?? 1; if (p < 0.5 && c > 0.55 && c < 1) { const y = lerp(-4.4, 1.35, c), a = onArm(A1, 0, y, 0.1), f = b.see(a); b.glow(f[0], f[1], 0.42, 0.55, RIM).bits({ n: 40, life: 0.4, at: a, box: [0.16, 0.03, 0.1], dir: [0, 1, 0.3], cone: 0.9, v: [0.2, 1.4], drag: 2, grav: 3, size: [0.006, 0.02], br: 1.3, c: [[1, 1, 1], [0.75, 0.82, 0.95], RIM] }); } }
    // 咔、咔、咔：每扣上一件，那儿一点火星，手臂跟着一震；全扣好，一道光从手肘走到指节
    for (const [A, a, z, k] of [[A1, suit0, suit1, 1], [A2, 0.42, pop2 - 0.012, 0.6]] as const) for (let i = 0; i < CLICK.length; i++) { const s = (p - lerp(a, z, latch(i))) * D; if (s < 0 || s > 0.6 || p > 0.6) continue; const c = onArm(A, ...CLICK[i]), f = b.see(c); jolt(b, s, (i === 7 ? 0.6 : 0.3) * k, 20); b.star(f[0], f[1], 0.24, 1.7 * k * Math.exp(-s * 16), PALE).glow(f[0], f[1], 0.4, 0.7 * k * Math.exp(-s * 10), RIM).bits({ n: 44 * k, age: s, life: 0.5, at: c, dir: [CLICK[i][0] * (A.flip ? -2 : 2), 0.4, 0.7], cone: 0.9, v: [0.5, 3.2], drag: 3, grav: 3.4, size: [0.004, 0.012], long: 1.7, br: 2.4, c: [PALE, MOLT, MOLT], seed: i + 31 }); }
    { const s = (p - suit1) * D, e = seg(s, 0.02, 0.34); if (e > 0 && e < 1) { const f = b.see(onArm(A1, 0.05, lerp(-1.6, 0.5, e))); b.glow(f[0], f[1], 0.6, 0.8 * Math.sin(e * Math.PI), RIM); } if (s > 0) b.wave(seg(s, 0, 0.4), 1.5, { at: b.see(onArm(A1, 0, -0.5)).slice(0, 2) as [number, number], w: 0.05, push: 0.02, k: 0.07 }); }
    // 锵：五枚爪刃。先右手，再左手
    for (const [s, A, k, until] of [[s1, A1, 1, 0.55], [s3, A2, 0.8, 0.57]] as const) if (s > 0 && p < until + 0.1) { jolt(b, s, 1.05 * k, 18); for (let i = 0; i < 4; i++) { const d = DIGITS[i], a = onArm(A, d.at[0], d.at[1], 0.05), f = b.see(a), q = b.see(onTip(A, i)), e = Math.max(0, s - 0.04 - i * 0.03), v: V3 = [q[0] - f[0], q[1] - f[1], 0.4]; if (s < 0.9) b.bits({ n: 84 * k, age: s, life: 0.6, at: a, dir: v, cone: 0.5, v: [0.8, 5], drag: 3, grav: 3.6, size: [0.004, 0.014], long: 1.8, br: 2.6, c: [PALE, MOLT, MOLT], seed: i }).star(f[0], f[1], 0.3, 1.5 * k * Math.exp(-s * 16), PALE); if (p < until) b.star(q[0], q[1], i ? 0.34 : 0.22, 2 * k * Math.exp(-e * 8) * clamp(e * 30), [1, 1, 1]); } const c = b.see(onArm(A, 0, 0.5)); b.wave(seg(s, 0, 0.35), 1.7, { at: [c[0], c[1]], w: 0.05, push: 0.04 * k, k: 0.1 }); b.post.flash = Math.max(b.post.flash, 0.12 * k * Math.exp(-s * 20)); }
    // 铛：臂刃翻到位，一点寒光从根走到尖
    for (const [s0, A] of [[s2, A1], [s3 - 0.03, A2]] as const) if (s0 > 0 && s0 < 1) { jolt(b, s0, 1.1, 15); const a = onArm(A, ...AXLE), f = b.see(a), e = seg(s0, 0.05, 0.45), m = b.see(onBlade(A, e)); b.bits({ n: 220, age: s0, life: 0.7, at: a, dir: [A.flip ? -0.7 : 0.7, 0.8, 0.4], cone: 0.6, v: [0.8, 5.6], drag: 2.6, grav: 4, size: [0.004, 0.016], long: 1.8, br: 2.6, c: [PALE, MOLT, MOLT], seed: 11 }).star(f[0], f[1], 0.5, 2 * Math.exp(-s0 * 13), PALE); if (p < 0.57) b.star(m[0], m[1], 0.3, 2 * Math.sin(e * Math.PI), [1, 1, 1]); }
    // 两把刀交叉架住的那一下，刀尖上一点星
    { const e = hump(p, 0.522, 0.542, 0.572); if (e > 0) { const q = b.see(onBlade(A1, 1)); b.star(q[0], q[1], 0.42, 1.9 * e, [1, 1, 1]).glow(0, 0.1, 1.6, 0.25 * e, RIM); } }
    // 两下：三道爪痕，一道弯刀
    const H1 = seg(p, c1 - 0.022, c1 + 0.01), H2 = seg(p, c2 - 0.022, c2 + 0.01), f1 = Math.exp(-Math.max(0, r1) * 9), f2 = Math.exp(-Math.max(0, r2) * 8);
    const was = (K: Key[], q: number, flip: boolean): ArmPose => { const o: Pose = posed(q, K); return { at: o.at, size: o.size, d: o.d, roll: o.roll, flip, hook: flip ? 0.4 : 0.12, blade: 1 }; };
    if (H1 > 0 && f1 > 0.02) { const h = Math.min(p, c1 + 0.012), L = Array.from({ length: 48 }, (_, i) => was(RIGHT, h - 0.034 * (1 - i / 47), false)); for (let c = 0; c < 4; c++) sail(b, (u) => { const o = L[Math.round(u * 47)], e = onTip(o, c), g = onArm(o, DIGITS[c].at[0], DIGITS[c].at[1]), m = 0.3; return [[lerp(e[0], g[0], m), lerp(e[1], g[1], m), lerp(e[2], g[2], m)], e]; }, { k: 0.62 * f1, n: 48, a: RIM, w: [1, 1, 1], seed: c }); }
    if (H2 > 0 && f2 > 0.02) { const h = Math.min(p, c2 + 0.014), L = Array.from({ length: 48 }, (_, i) => was(LEFT, h - 0.036 * (1 - i / 47), true)); sail(b, (u) => { const o = L[Math.round(u * 47)]; return [onBlade(o, 0.25), onBlade(o, 1)]; }, { k: 0.8 * f2, n: 48, a: RIM, w: [1, 1, 1], seed: 7 }); }
    rush(b, 0.8 * hump(p, snikt - 0.02, snikt + 0.004, snikt + 0.05) + 0.8 * Math.max(hump(p, c1 - 0.026, c1, c1 + 0.04), hump(p, c2 - 0.026, c2, c2 + 0.04)), { c: RIM, v: 12, r: [0.7, 2.6] });
    for (const [s, sd] of [[r1, 1], [r2, 2]] as const) if (s > 0) { jolt(b, s, 1.5, 12); b.post.flash = Math.max(b.post.flash, 0.26 * Math.exp(-s * 16)); b.post.chroma += 0.006 * Math.exp(-s * 8);
      // 口子里漏出来的不光是火星，还有一个个字：方的，亮蓝的
      for (let i = 0; i < 7; i++) { const f = (i + b.r(i, 150 + sd)) / 7, a: V3 = sd === 1 ? [1.15 - 2.2 * f + (b.r(i, 151) - 0.5) * 0.7, 1.7 - 3.4 * f, 0.15] : [-1.3 + 2.6 * f, 0.6 - 1.3 * f, 0.2], dir: V3 = sd === 1 ? [-0.7, -0.5, 0.7] : [0.8, -0.2, 0.7]; b.bits({ n: 60, age: s, life: 1.25, at: a, dir, cone: 0.8, v: [0.6, 6], drag: 2, grav: 4.6, size: [0.004, 0.018], long: 1.9, br: 2.7, c: [PALE, MOLT, [1, 0.2, 0.04]], seed: i + sd * 9 }).bits({ n: 26, age: s, life: 1.5, at: a, dir, cone: 0.9, v: [0.4, 2.8], drag: 2.2, grav: 0.4, spr: 'square', size: [0.012, 0.034], br: 1.5, c: [[0.92, 0.98, 1], RIM, [0.2, 0.42, 0.9]], seed: i + sd * 19 }); } }
    // 收刃：咔、咔；甲一件件松开飞走，最后一颗螺丝拧进框角
    for (const [at, A] of [[0.846, A1], [0.858, A2]] as const) { const s = (p - at) * D; if (s > 0 && s < 0.5) { jolt(b, s, 0.35, 20); const c = b.see(onArm(A, 0, 0.5)); b.star(c[0], c[1], 0.3, 1.3 * Math.exp(-s * 15), [1, 1, 1]); } }
    if (n) { const q = L[biggest(L)], e = seg(p, 0.892, screw), c = b.on(q[0] + q[2] - 13, q[1] + 13, 0.2), z = (p - screw) * D; if (e > 0) b.prop('icon/gear', { size: 0.095, at: [c[0], c[1] + 0.34 * (1 - out(e)), 0.2 + 0.7 * (1 - out(e))], m: turn(0, 0, -11 * out(e)), k: Math.min(1, e * 6) * (1 - seg(p, 0.975, 0.995)), tone: [0.8, 0.88, 1], rim: 0.6, flash: 0.9 * hump(p, screw - 0.01, screw, screw + 0.02) }); if (z > 0) { b.star(c[0], c[1], 0.24, 1.8 * Math.exp(-z * 10)); jolt(b, z, 0.3, 22); } }
    if (egg) loading(b, p);
    b.post.bloom = 0.5; safe(b); void TAU;
    trail(b, { c: [PALE, MOLT, MOLT] });
  },
  lite(b, p) {
    // 短的一版：手臂从你眼前伸进去，一路扣甲；翻过来冲着你弹出爪刃，再翻开臂刃横着一撕
    const D = 1.9, pop = 0.40, sw = 0.50, hit = 0.635, s1 = (p - pop) * D, s2 = (p - sw) * D, s3 = (p - hit) * D, F = (q: number): Pose => posed(q, SMALL), arm = (q: number): ArmPose => { const v = run(q, SMALL); return { at: [v[0], v[1], v[2]], d: [v[3], v[4], v[5]], roll: v[6], size: v[7], hook: 0.35, claw: back(seg(q, pop - 0.008, pop + 0.025)), blade: back(seg(q, sw - 0.045, sw)), coat: io(seg(q, 0.02, 0.16)), suit: seg(q, 0.08, 0.33), spin: -0.6 + q * 3, k: 1 }; }, A = arm(p); b.key = COLD; b.edge = SHEEN; b.look({ wide: 1.75, yaw: 0.22 - 0.36 * io(seg(p, 0.05, 0.56)), roll: 0.04 * Math.sin(p * 7) }); limb(b, { ...A, ...swish(b, F, p, 0.010, 1.3) });
    for (let i = 0; i < CLICK.length; i++) { const s = (p - lerp(0.08, 0.33, latch(i))) * D; if (s < 0 || s > 0.5) continue; const c = onArm(A, ...CLICK[i]), q = b.see(c); b.star(q[0], q[1], 0.18, 1.3 * Math.exp(-s * 16), PALE).bits({ n: 22, age: s, life: 0.45, at: c, dir: [CLICK[i][0] * 2, 0.4, 0.7], cone: 0.9, v: [0.4, 2.2], drag: 3, grav: 3, size: [0.004, 0.011], long: 1.6, br: 2.1, c: [PALE, MOLT, MOLT], seed: i }); }
    if (s1 > 0 && s3 < 0.1) for (let i = 0; i < 4; i++) { const d = DIGITS[i], a = onArm(A, d.at[0], d.at[1], 0.05), c = b.see(a), t = onTip(A, i), g = b.see(t); b.bits({ n: 54, age: s1, life: 0.6, at: a, dir: [t[0] - a[0], t[1] - a[1], t[2] - a[2]], cone: 0.6, v: [0.6, 3.6], drag: 3, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4, c: [PALE, MOLT, MOLT], seed: i }).star(c[0], c[1], 0.22, 1.2 * Math.exp(-s1 * 14), PALE); if (i) b.star(g[0], g[1], 0.24 * Math.min(2, g[2]), 1.8 * Math.exp(-Math.max(0, s1 - 0.05 - i * 0.03) * 7) * clamp((s1 - 0.03) * 20), [1, 1, 1]); }
    rush(b, 0.7 * hump(p, pop - 0.01, pop + 0.02, pop + 0.10), { v: 12, c: [0.8, 0.9, 1], r: [0.4, 2.2] });
    if (s2 > 0) { const a = onArm(A, ...AXLE), c = b.see(a); b.bits({ n: 160, age: s2, life: 0.6, at: a, dir: [0.7, 0.8, 0.3], cone: 0.6, v: [0.6, 4], drag: 2.8, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4, c: [PALE, MOLT, MOLT], seed: 3 }).star(c[0], c[1], 0.32, 1.7 * Math.exp(-s2 * 12), PALE); }
    // 四道爪痕
    const k = clamp((p - 0.585) / 0.01) * (1 - seg(p, 0.655, 0.80)); if (k > 0) { const h = Math.min(p, 0.665), L = Array.from({ length: 40 }, (_, i) => arm(Math.max(0.575, h - 0.06) + (h - Math.max(0.575, h - 0.06)) * (i / 39))); for (let c = 0; c < 4; c++) sail(b, (u) => { const o = L[Math.round(u * 39)], e = onTip(o, c), g = onArm(o, DIGITS[c].at[0], DIGITS[c].at[1]); return [[lerp(e[0], g[0], 0.3), lerp(e[1], g[1], 0.3), lerp(e[2], g[2], 0.3)], e]; }, { k: 0.65 * k, n: 40, a: RIM, w: [1, 1, 1], seed: c }); }
    if (s3 > 0) { jolt(b, s3, 0.8, 12); const c = b.see([-0.1, -0.1, 0.4]); b.wave(seg(s3, 0, 0.4), 2.2, { at: [c[0], c[1]], w: 0.05, push: 0.05, k: 0.1 }).bits({ n: 260, age: s3, life: 0.8, at: [-0.1, -0.1, 0.4], box: [0.7, 0.3, 0.1], dir: [-0.8, -0.5, 0.4], cone: 0.7, v: [0.6, 5], drag: 2.4, grav: 3, size: [0.004, 0.014], long: 2, br: 2.4, c: [PALE, MOLT, MOLT], seed: 9 }); }
  },
};
