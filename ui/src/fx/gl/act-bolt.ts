// 电：雷影长鞭。黑柄金箍，鞭身是一丛拧在一起的金色荆棘，裹着一根紫白的电芯。亮相、甩圈、两记响鞭，第二记抽在你眼前。
import { back, inn, io, out, TAU } from '../kit';
import { flash, snaps, tree } from './arcs';
import { loop, taut, type Rope } from './lash';
import { clamp, flat, go, jolt, lerp, recede, safe, span } from './stage';
import { hump, seg, turn, type Line, type Scene, type V3 } from './scene';
import { trail, type Play } from './sig-kit';

const GOLD: V3 = [1, 0.64, 0.2], PALE: V3 = [1, 0.94, 0.76], VIO: V3 = [0.56, 0.26, 1], WHITE: V3 = [1, 0.97, 1];
/** 设定图上那几个圈：从柄口出来，绕上去、绕回来。按弧长均匀取好 */
const LOOPS: V3[] = (() => {
  const P: [number, number][] = [[930, 1500], [1000, 1410], [1026, 1330], [985, 1330], [890, 1430], [760, 1560], [600, 1650], [440, 1722], [372, 1600], [398, 1390], [510, 1130], [640, 940], [790, 760], [920, 668], [1016, 762], [968, 930], [860, 1030], [715, 1105], [645, 1190], [630, 1330], [560, 1530], [440, 1665], [300, 1684], [192, 1600], [208, 1465], [320, 1350], [480, 1262], [650, 1200], [830, 1165], [945, 1108], [1002, 1200], [965, 1290], [905, 1330]], O: V3[] = [], m = P.length - 1;
  for (let i = 0; i < m; i++) for (let j = 0; j < 12; j++) { const u = j / 12, q = (k: number) => P[Math.max(0, Math.min(m, k))], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2), h = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); O.push([((h(0) - 605) / 425) * 1.06, ((1300 - h(1)) / 425) * 1.06, 0]); }
  const L = [0]; for (let i = 1; i < O.length; i++) L.push(L[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]));
  const R: V3[] = []; let j = 0; for (let i = 0; i <= 160; i++) { const w = (L[L.length - 1] * i) / 160; while (j < L.length - 2 && L[j + 1] < w) j++; const u = (w - L[j]) / Math.max(1e-4, L[j + 1] - L[j]); R.push([lerp(O[j][0], O[j + 1][0], u), lerp(O[j][1], O[j + 1][1], u), 0.3 * Math.sin((i / 160) * 17 + 0.6)]); }
  return R;
})();
/** 设定图上那几个圈：0 是柄口，1 是鞭梢 */
export const coilAt = (f: number): V3 => { const x = clamp(f) * 160, i = Math.min(159, Math.floor(x)); return go(LOOPS[i], LOOPS[i + 1], x - i); };
export type Whip = { /** 柄口在哪儿、柄朝哪边（0 朝上，负的往右歪） */ tip: V3; ang: number; size: number; ry?: number; rope: Rope; /** 鞭身亮出来几成 */ len: number; hot?: number; k?: number; swing?: number; key?: V3; spin?: number; charm?: boolean; thick?: number };
/** 整条长鞭。size 是柄的半长 */
export function whip(b: Scene, o: Whip) {
  const { t } = b, k = o.k ?? 1, z = o.size, hot = o.hot ?? 0.3, th = (o.thick ?? 1) * z, ry = o.ry ?? 0, u: V3 = [-Math.sin(o.ang) * Math.cos(ry), Math.cos(o.ang), Math.sin(o.ang) * Math.sin(ry)], tip = o.tip, c: V3 = [tip[0] - u[0] * z, tip[1] - u[1] * z, tip[2] - u[2] * z], len = clamp(o.len), S = flat(tip);
  if (len > 0.015) {
    const N = 104, P: V3[] = Array.from({ length: N }, (_, i) => o.rope((i / (N - 1)) * len)), nor = P.map((_, i): [number, number] => { const a = P[Math.max(0, i - 1)], e = P[Math.min(N - 1, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1; return [-(e[1] - a[1]) / l, (e[0] - a[0]) / l]; }), wd = (f: number) => (1 - 0.5 * f * len) * (1 - Math.max(0, f - 0.96) * 18), tick = Math.floor(t * 9);
    // 外头一圈紫光，里头一根紫白的电芯，一节亮一节暗
    b.band(P, { wide: (f) => 0.17 * th * wd(f), mat: 0, k: 0.2 * k * (0.6 + hot), a: VIO, w: VIO }).band(P, { wide: (f) => 0.062 * th * wd(f), mat: 0, k: k * (0.5 + 0.7 * hot), fade: (f) => 0.28 + 0.85 * (0.5 + 0.5 * Math.sin(f * 23 * len + 1.3)) ** 2 + 1.2 * Math.exp(-(((f - ((t * 0.9) % 1.2)) * 9) ** 2)), a: VIO, w: WHITE });
    // 两股金荆棘绕着它：拐角是硬的，前半圈压在上头，后半圈在底下
    const strand = (id: number, amp: number, every: number, front: boolean) => { let L: V3[] = []; const all: V3[][] = []; for (let i = id % every; i < N; i += every) { const n = i / every, r = b.r(i + id * 131, 200) - 0.5, s = Math.sin(n * 1.9 + id * 2.1 + r * 1.2), zed = Math.cos(n * 1.9 + id * 2.1), w = amp * th * wd(i / N) * (0.75 + 0.7 * Math.abs(r)), q: V3 = [P[i][0] + nor[i][0] * s * w, P[i][1] + nor[i][1] * s * w, P[i][2] + zed * 0.03 * th]; if (zed > 0 === front) L.push(q); else { L.push(q); if (L.length > 1) all.push(L); L = []; } } if (L.length > 1) all.push(L); return all; };
    const wire = (L: V3[][], w: number, lit: number) => L.forEach((q) => b.band(q, { wide: () => w * th, mat: 15, k, a: [GOLD[0] * lit, GOLD[1] * lit, GOLD[2] * lit], w: PALE }));
    b.band(P, { wide: (f) => 0.0135 * th * wd(f), mat: 15, k, a: GOLD, w: PALE }); wire([...strand(1, 0.05, 2, false), ...strand(2, 0.062, 3, false)], 0.0085, 0.55); wire([...strand(1, 0.05, 2, true), ...strand(2, 0.062, 3, true)], 0.0105, 1.15);
    // 荆棘刺：一根根往外岔，刺尖上挂着一点光；跟着电一跳一跳地换
    const T: Line[] = []; for (let i = 2; i < N - 2; i += 3) { const j = i + ((i * 7 + tick) % 5 === 0 ? tick * 31 : 0), sg = b.r(i, 201) > 0.5 ? 1 : -1, l = (0.06 + 0.11 * b.r(j, 202)) * th * wd(i / N), e = P[Math.min(N - 1, i + 2)], dx = e[0] - P[i][0], dy = e[1] - P[i][1], d = Math.hypot(dx, dy) || 1, a: V3 = [P[i][0] + nor[i][0] * sg * 0.03 * th, P[i][1] + nor[i][1] * sg * 0.03 * th, P[i][2] + 0.02], m: V3 = [a[0] + nor[i][0] * sg * l * 0.5 + (dx / d) * l * 0.75, a[1] + nor[i][1] * sg * l * 0.5 + (dy / d) * l * 0.75, a[2]], q: V3 = [m[0] + nor[i][0] * sg * l * 0.55 + (dx / d) * l * (b.r(j, 203) - 0.4), m[1] + nor[i][1] * sg * l * 0.55 + (dy / d) * l * (b.r(j, 203) - 0.4), a[2]]; T.push({ p: [a, m, q], k: 0.55 + 0.7 * hot, w: 0.02 * th, fade: (f) => 1 - 0.65 * f }); }
    b.web(T, { a: GOLD, b: GOLD, w: PALE, k });
    // 结点上的星芒
    for (let i = 0; i < 9; i++) { const f = (i + 0.35 + 0.5 * b.r(i, 204)) / 9, q = flat(P[Math.round(f * (N - 1))]), v = (0.35 + 0.65 * Math.sin(t * (2 + i * 0.37) + i * 2.4) ** 2) * (0.55 + hot); b.star(q[0], q[1], 0.17 * th * q[2] * (0.7 + v), 1.35 * v * k, WHITE).glow(q[0], q[1], 0.26 * th * q[2], 0.5 * v * k, i % 2 ? VIO : GOLD); }
    if (len < 0.985) { const q = flat(P[N - 1]); b.star(q[0], q[1], 0.34 * th * q[2], 2.2 * k, WHITE).glow(q[0], q[1], 0.5 * th * q[2], 1 * k, VIO); }
  }
  // 黑柄、金箍、菱形柄尾；环上挂的坠子自己晃
  const rot: V3 = [0.06, ry, o.ang]; b.solids([{ id: 'grip', at: c, size: z * 1.0, rot, mat: 'mixed', c: [0.6, 0.32, 1], p: 0.4 + 0.5 * hot, k }], { shadow: [0.06, -0.09, 0.55], spin: o.spin, key: o.key, edge: [0.62, 0.36, 1] });
  b.glow(S[0], S[1], 0.5 * z * S[2], (0.35 + 0.6 * hot) * k * clamp(len * 20), VIO);
  if (o.charm !== false) { const sw = (o.swing ?? 0) + 0.10 * Math.sin(t * 2.1), l = 0.36 * z, a0: V3 = [tip[0] - u[0] * z * 0.08, tip[1] - u[1] * z * 0.08, tip[2] + 0.06], e: V3 = [a0[0] + Math.sin(sw) * l, a0[1] - Math.cos(sw) * l, a0[2]], n = 7; b.hoop(0.075 * z, turn(0.3, 0.5, 0), a0, 0.008 * z, k, { mat: 15, n: 26, c: GOLD });
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, p: V3 = [lerp(a0[0], e[0], f), lerp(a0[1], e[1], f) - 0.05 * z, a0[2]]; b.hoop(0.021 * z, turn(i % 2 ? 1.1 : 0.1, i % 2 ? 0.2 : 0.7, sw), p, 0.0052 * z, k, { mat: 15, n: 12, c: GOLD }); }
    const d = (y: number): V3 => [e[0] + Math.sin(sw * 1.3) * y * z, e[1] - Math.cos(sw * 1.3) * y * z - 0.05 * z, a0[2]]; for (let i = 0; i < 7; i++) { const x = (i / 6 - 0.5) * 2; b.band([d(0.19), [d(0.3)[0] + x * 0.045 * z, d(0.3)[1], a0[2]], [d(0.46)[0] + x * 0.075 * z, d(0.46)[1] + 0.012 * z * Math.abs(x), a0[2]]], { wide: (f) => (0.008 + 0.012 * f) * z, mat: 6, k, a: i % 3 === 1 ? [0.10, 0.07, 0.15] : [0.26, 0.14, 0.44], b: [0.4, 0.24, 0.66], w: [0.6, 0.4, 0.9], seed: i }); }
    b.solids([{ id: 'charm', at: d(0.08), size: 0.085 * z, rot: [0, 0.5 * Math.sin(t * 1.3), sw], mat: 'mixed', c: [0.6, 0.32, 1], k }], { key: o.key }); }
}
/** 烙在屏幕上的一整片电纹：从一点往四面爬开，慢慢凉下来 */
function scar(b: Scene, at: V3, g: number, k: number, n = 11, r = 2.6): Line[] { const L: Line[] = []; if (g <= 0 || k <= 0.02) return L; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + b.r(i, 205) * 0.5, l = r * (0.62 + 0.5 * b.r(i, 206)); for (const q of tree(b, at, [at[0] + Math.cos(a) * l * 0.85, at[1] + Math.sin(a) * l * 1.15, 0], 900 + i, { g, k: k * (0.8 + 0.3 * Math.sin(b.t * 13 + i * 3)), fork: 7, w: 0.05, amp: 0.24 })) L.push(q); } return L; }
const mix = (u: Rope, v: Rope, k: number): Rope => (k <= 0 ? u : k >= 1 ? v : (f) => go(u(f), v(f), k));

export const circuit: Play = {
  cast(b, p) {
    const D = b.dur, t = b.t, c1 = 0.452, c2 = 0.628, s1 = (p - c1) * D, s2 = (p - c2) * D, over = b.combo >= 3; b.A = VIO; b.key = [1.1, 0.98, 1.08]; b.edge = [0.6, 0.36, 1];
    const dark = 0.78 * span(p, 0.0, 0.1, 0.84, 0.97), blur = 0.5 * span(p, 0.03, 0.14, 0.5, 0.6), hit1 = s1 >= 0 ? flash(s1, 1) : 0, hit2 = s2 >= 0 ? flash(s2, 2) : 0, inv = (s1 >= 0 && s1 < 0.05) || (s2 >= 0 && s2 < 0.07) ? 1 : 0, gone = over ? seg(p, c2 + 0.02, c2 + 0.025) * (1 - seg(p, 0.86, 0.87)) : 0;
    b.lit = 1 + 0.8 * (hit1 + hit2); if (inv || gone) { b.amb = lerp(1 - dark, 1, inv ? 0.5 : 0); b.post.front = 1; b.sheet('power', [inv * 0.92, 1 - gone, 0, 0]); } else recede(b, dark * (1 - 0.35 * clamp(hit1 + hit2)), blur, 0.4 * dark, 0.7 * dark);
    b.post.tint = [0.018 * dark, 0.006 * dark, 0.045 * dark]; b.dust(0.7 * dark, 60);
    const web: Line[] = [], gold: Line[] = [];
    // 亮相：照着设定图那样盘着；一节节通上电
    const show = out(seg(p, 0.02, 0.13)), len0 = io(seg(p, 0.1, 0.27)), un = io(seg(p, 0.305, 0.385)), g1 = seg(p, 0.395, c1), wind2 = io(seg(p, 0.505, 0.575)), g2 = seg(p, 0.58, c2), ret = io(seg(p, 0.70, 0.79)), eat = io(seg(p, 0.8, 0.875)), bye = inn(seg(p, 0.885, 0.96));
    const T1: V3 = [-0.62, 1.15, 0.25], T2: V3 = [-0.05, 0.12, 1.75], H0: V3 = [0.81, -0.5, 0.05], dz = 0.94;
    let H: V3 = go([1.5, -3.6, 0.4], H0, show), ang = lerp(-2.2, -0.736, show), ry = lerp(1.0, 0.25 * Math.sin(p * 14), show);
    const Hw: V3 = [0.86, -0.95, 0.35], Hc: V3 = [0.78, -1.0, 0.5]; H = go(H, Hw, un); ang = lerp(ang, -1.25, un); H = go(H, Hc, inn(clamp(g1 * 1.3))); ang = lerp(ang, 0.42, inn(clamp(g1 * 1.25))); H = go(H, [0.8, -1.35, 0.45], wind2); ang = lerp(ang, -1.5, wind2); H = go(H, [0.72, -1.7, 0.6], inn(clamp(g2 * 1.3))); ang = lerp(ang, 0.3, inn(clamp(g2 * 1.25))); H = go(H, H0, ret); ang = lerp(ang, -0.736, ret); H = go(H, [1.6, -3.8, 0.5], bye); ang = lerp(ang, -2.6, bye); ry = lerp(ry, 0.12, un);
    const H_ = H, sway = (q: V3, f: number, a: number): V3 => [q[0] + a * Math.sin(t * 1.4 + f * 7) * f, q[1] + a * Math.cos(t * 1.15 + f * 6) * f, q[2] + 0.1 * Math.sin(t * 0.9 + f * 5)];
    const hang: Rope = (f) => { const q = coilAt(f), w = clamp(f * 8); return sway([q[0] + (H_[0] - H0[0]) * (1 - w), q[1] + (H_[1] - H0[1]) * (1 - w), q[2]], f, 0.035); }, behind = (sg: number): Rope => (f) => [H_[0] + 0.35 * f - 2.3 * f * f * (1 - f) * sg + 0.25 * Math.sin(f * 5), H_[1] + 3.9 * Math.sin(f * 1.6) * (0.55 + 0.45 * f), H_[2] + 0.75 * Math.sin(f * 3.4) - f * 0.7];
    let R: Rope = hang; if (p > 0.305) R = mix(hang, behind(1), un); if (g1 > 0) R = mix(behind(1), loop(H, T1, inn(g1), -1, 0.8), io(clamp(g1 * 1.7))); if (s1 >= 0) R = mix(taut(H, T1, s1, 0.26), behind(0.6), wind2); if (g2 > 0) R = mix(behind(0.6), loop(H, T2, inn(g2), -1, 0.75), io(clamp(g2 * 1.7))); if (s2 >= 0) R = mix(taut(H, T2, s2, 0.3), hang, ret);
    const fast = Math.max(hump(p, 0.41, c1 - 0.004, c1 + 0.01), hump(p, 0.59, c2 - 0.004, c2 + 0.012)), len = len0 * (1 - eat), hot = clamp(0.16 + 0.4 * hump(p, 0.1, 0.2, 0.31) + 0.12 * un * (1 - seg(p, 0.7, 0.8)) + hit1 * 0.3 + hit2 * 0.3);
    // 甩起来的残影
    if (fast > 0.04) for (let i = 1; i < 5; i++) { const q = p < 0.5 ? loop(H, T1, inn(clamp(g1 - i * 0.05)), -1, 0.8) : loop(H, T2, inn(clamp(g2 - i * 0.05)), -1, 0.75); b.band(Array.from({ length: 48 }, (_, j) => q(j / 47)), { wide: (f) => 0.09 * f, mat: 0, k: 0.5 * fast * (1 - i / 5), fade: (f) => f, a: VIO, w: VIO }); }
    if (p < 0.965) whip(b, { tip: H, ang, ry, size: dz, rope: R, len, hot, swing: 0.8 * Math.exp(-p * 26) * Math.sin(p * 60) + 0.5 * Math.sin(p * 40) * hump(p, 0.36, 0.5, 0.75) + 1.2 * bye, spin: -0.7 + p * 2.6, key: [1.1 + 0.8 * (hit1 + hit2), 1 + 0.6 * (hit1 + hit2), 1.1 + 0.9 * (hit1 + hit2)] });
    // 通电的时候一节节往外噼啪
    if (len0 > 0 && len0 < 1) { const q = R(len0); gold.push(...snaps(b, 3, 0.16, (id) => { const a = b.r(id, 207) * TAU, l = 0.3 + 0.35 * b.r(id, 208); return [q, [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l, q[2]]]; }, { fork: 3, w: 0.034 })); }
    if (p > 0.24 && p < 0.7) web.push(...snaps(b, 3, 0.24, (id) => { const a = R(0.15 + 0.35 * b.r(id, 209)), z = R(0.55 + 0.42 * b.r(id, 210)); return [a, z]; }, { fork: 3, w: 0.032, k: 0.8 }));
    // 第一记：抽在左上角，电从那一点劈满半屏
    if (s1 >= 0 && s1 < 0.9) { const c = flat(T1); for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.62, l = 1.1 + 1.5 * b.r(i, 211); gold.push(...tree(b, T1, [T1[0] + Math.cos(a) * l, T1[1] + Math.sin(a) * l, 0], 300 + i, { g: s1 / 0.04, k: 1.5 * flash(s1, i), fork: 6, w: 0.055, amp: 0.2 })); } b.star(c[0], c[1], 0.95, 2.4 * Math.exp(-s1 * 16), WHITE).glow(c[0], c[1], 1.5, 0.7 * Math.exp(-s1 * 8), VIO).glow(c[0], c[1], 0.5, 1 * Math.exp(-s1 * 10), PALE).bits({ n: 520, age: s1, life: 1, at: T1, v: [0.6, 6], dir: [-0.3, 0.3, 0.4], drag: 2.4, grav: 2.6, size: [0.004, 0.018], long: 1.8, br: 2.6, c: [WHITE, GOLD, VIO], seed: 8 }).wave(seg(s1, 0, 0.45), 2.4, { at: [c[0], c[1]], w: 0.05, push: 0.06, k: 0.15 }); jolt(b, s1, 1.3, 15); b.post.flash = Math.max(b.post.flash, 0.12 * Math.exp(-s1 * 22)); }
    // 第二记：迎面抽过来，鞭梢炸在镜头上，电纹烙满全屏
    if (s2 >= 0) { const c = flat([T2[0], T2[1], 0.5]), g = out(clamp(s2 / 0.16)), cool = seg(s2, 0.1, 1.15), k = (1 - seg(p, 0.8, 0.9)) * (0.5 + 1.3 * flash(s2) + 0.12 * Math.sin(t * 27)); const L = scar(b, [c[0], c[1], 0], g, k * (1 - 0.55 * cool)); (cool < 0.35 ? gold : web).push(...L);
      b.star(c[0], c[1], 1.5, 2.6 * Math.exp(-s2 * 15), WHITE).glow(c[0], c[1], 2.2, 0.8 * Math.exp(-s2 * 7), VIO); b.bits({ n: 1100, age: s2, life: 1.3, at: [T2[0], T2[1], 0.9], v: [0.6, 7], dir: [0, 0.1, 0.5], drag: 2, grav: 1.6, size: [0.004, 0.022], long: 1.8, br: 2.6, c: [WHITE, GOLD, VIO], seed: 21 }).wave(seg(s2, 0, 0.55), 3.6, { at: [c[0], c[1]], w: 0.06, push: 0.08, k: 0.18 }); jolt(b, s2, 2, 13); b.post.flash = Math.max(b.post.flash, 0.2 * Math.exp(-s2 * 18)); b.post.chroma += 0.012 * Math.exp(-s2 * 6); }
    // 收鞭：荆棘一节节缩回柄里，柄口吞掉最后一点光
    { const s = (p - 0.875) * D, q = flat(H); if (s > 0 && s < 0.6) { b.star(q[0], q[1], 0.5, 1.9 * Math.exp(-s * 10), WHITE).bits({ n: 130, age: s, life: 0.6, at: H, v: [0.3, 2.6], drag: 3, size: [0.004, 0.014], long: 1.5, br: 2.2, c: [WHITE, GOLD, VIO], seed: 44 }); jolt(b, s, 0.35, 18); } }
    b.web(web, { over: true, a: VIO, b: VIO, w: WHITE }).web(gold, { over: true, a: GOLD, b: VIO, w: PALE });
    b.lens.zoom += 0.12 * (1 - show) + 0.05 * io(seg(p, 0.1, 0.3)) * (1 - un) + 0.05 * wind2 * (1 - seg(p, c2, c2 + 0.03)); b.lens.roll += 0.035 * un * (1 - seg(p, c1, c1 + 0.03)) - 0.035 * wind2 * (1 - seg(p, c2, c2 + 0.03)); b.lens.blur += 0.12 * fast; b.post.bloom = 1.05; safe(b); void back;
    trail(b, { c: [PALE, GOLD, VIO] });
  },
  lite(b, p) {
    const D = 1.9, show = out(seg(p, 0, 0.16)), len = io(seg(p, 0.1, 0.4)), f = 1 - io(seg(p, 0.82, 0.97)), T: V3 = [-0.55, 0.62, 0.35], w = io(seg(p, 0.46, 0.58)), g = seg(p, 0.58, 0.68), s = (p - 0.68) * D, z = 0.56, k = 0.6; b.A = VIO; b.edge = [0.6, 0.36, 1];
    let H: V3 = go([1.1, -2.0, 0.2], [0.81 * k, -0.5 * k - 0.1, 0.05], show), ang = lerp(-2, -0.736, show); H = go(H, [0.66, -0.62, 0.2], w); ang = lerp(ang, -1.2, w); ang = lerp(ang, 0.4, inn(clamp(g * 1.2)));
    const hang: Rope = (q) => { const v = coilAt(q), e = clamp(q * 8); return [lerp(H[0], v[0] * k, e), lerp(H[1], v[1] * k - 0.1, e), v[2] * k]; }, bh: Rope = (q) => [H[0] + 0.2 * q - 1.3 * q * q * (1 - q), H[1] + 2 * Math.sin(q * 1.7) * (0.55 + 0.45 * q), H[2] + 0.4 * Math.sin(q * 3.4) - q * 0.4];
    const R = s >= 0 ? taut(H, T, s, 0.2) : g > 0 ? mix(bh, loop(H, T, inn(g), -1, 0.5), io(clamp(g * 1.7))) : mix(hang, bh, w); whip(b, { tip: H, ang, ry: 0.2, size: z, rope: R, len, hot: 0.3 + 0.5 * w + (s > 0 ? flash(s) : 0), k: f, spin: -0.5 + p * 2.4, thick: 1.15 });
    if (s >= 0) { const c = flat(T), G: Line[] = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, l = 0.55 + 0.6 * b.r(i, 211); G.push(...tree(b, T, [T[0] + Math.cos(a) * l, T[1] + Math.sin(a) * l, 0], 300 + i, { g: s / 0.04, k: 1.4 * flash(s, i) * f, fork: 4, w: 0.05 })); } b.web(G, { a: GOLD, b: VIO, w: PALE, over: true }).star(c[0], c[1], 0.7, 2.6 * Math.exp(-s * 12), WHITE).glow(c[0], c[1], 1, 1.2 * Math.exp(-s * 7), VIO).bits({ n: 260, age: s, life: 0.7, at: T, v: [0.5, 4], drag: 2.6, grav: 2, size: [0.004, 0.016], long: 1.7, br: 2.4, c: [WHITE, GOLD, VIO], seed: 8 }).wave(seg(s, 0, 0.4), 1.6, { at: [c[0], c[1]], w: 0.05, push: 0.03 }); }
  },
};
