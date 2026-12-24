// 电：雷影长鞭。黑柄金箍，鞭身是一丛拧在一起的金色荆棘，裹着一根紫白的电芯。亮相、甩圈、两记响鞭，第二记抽在你眼前。
import { back, inn, io, out, TAU } from '../kit';
import { flash, snaps, tree } from './arcs';
import { boxes } from './boxes';
import { hurl, twang, type Rope } from './lash';
import type { ModelOpt } from './lab';
import { camera, HOME, norm, point, pose, ring, run, rush, swish, type Key } from './move';
import { clamp, go, jolt, lerp, recede, safe, span } from './stage';
import { hump, seg, turn, type Line, type Scene, type V3 } from './scene';
import type { Box, Slab } from './page';
import { edgeAt, flick, mid, trail, under, type Play } from './sig-kit';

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
export type Whip = { /** 柄口在哪儿、柄朝哪边（0 朝上，负的往右歪） */ tip: V3; ang: number; size: number; ry?: number; /** 柄口朝哪儿、绕自己转多少（给了就不看 ang 和 ry） */ d?: V3; roll?: number; smear?: ModelOpt['smear']; blur?: number; rope: Rope; /** 鞭身亮出来几成 */ len: number; hot?: number; k?: number; key?: V3; spin?: number; thick?: number };
/** 整条长鞭。size 是柄的半长 */
export function whip(b: Scene, o: Whip) {
  const { t } = b, k = o.k ?? 1, z = o.size, hot = o.hot ?? 0.3, th = (o.thick ?? 1) * z, ry = o.ry ?? 0, u: V3 = o.d ? norm(o.d) : [-Math.sin(o.ang) * Math.cos(ry), Math.cos(o.ang), Math.sin(o.ang) * Math.sin(ry)], tip = o.tip, c: V3 = [tip[0] - u[0] * z, tip[1] - u[1] * z, tip[2] - u[2] * z], len = clamp(o.len), S = b.see(tip);
  if (len > 0.015) {
    const N = 104, P: V3[] = Array.from({ length: N }, (_, i) => o.rope((i / (N - 1)) * len)), nor = P.map((_, i): V3 => b.side(P[Math.max(0, i - 1)], P[Math.min(N - 1, i + 1)])), wd = (f: number) => (1 - 0.5 * f * len) * (1 - Math.max(0, f - 0.96) * 18), tick = Math.floor(t * 9);
    // 外头一圈紫光，里头一根紫白的电芯，一节亮一节暗
    b.band(P, { wide: (f) => 0.17 * th * wd(f), mat: 0, k: 0.2 * k * (0.6 + hot), a: VIO, w: VIO }).band(P, { wide: (f) => 0.062 * th * wd(f), mat: 0, k: k * (0.5 + 0.7 * hot), fade: (f) => 0.28 + 0.85 * (0.5 + 0.5 * Math.sin(f * 23 * len + 1.3)) ** 2 + 1.2 * Math.exp(-(((f - ((t * 0.9) % 1.2)) * 9) ** 2)), a: VIO, w: WHITE });
    // 两股金荆棘绕着它：拐角是硬的，前半圈压在上头，后半圈在底下
    const strand = (id: number, amp: number, every: number, front: boolean) => { let L: V3[] = []; const all: V3[][] = []; for (let i = id % every; i < N; i += every) { const n = i / every, r = b.r(i + id * 131, 200) - 0.5, s = Math.sin(n * 1.9 + id * 2.1 + r * 1.2), zed = Math.cos(n * 1.9 + id * 2.1), w = amp * th * wd(i / N) * (0.75 + 0.7 * Math.abs(r)), q: V3 = [P[i][0] + nor[i][0] * s * w, P[i][1] + nor[i][1] * s * w, P[i][2] + nor[i][2] * s * w + zed * 0.03 * th]; if (zed > 0 === front) L.push(q); else { L.push(q); if (L.length > 1) all.push(L); L = []; } } if (L.length > 1) all.push(L); return all; };
    const wire = (L: V3[][], w: number, lit: number) => L.forEach((q) => b.band(q, { wide: () => w * th, mat: 15, k, a: [GOLD[0] * lit, GOLD[1] * lit, GOLD[2] * lit], w: PALE }));
    b.band(P, { wide: (f) => 0.0135 * th * wd(f), mat: 15, k, a: GOLD, w: PALE }); wire([...strand(1, 0.05, 2, false), ...strand(2, 0.062, 3, false)], 0.0085, 0.55); wire([...strand(1, 0.05, 2, true), ...strand(2, 0.062, 3, true)], 0.0105, 1.15);
    // 荆棘刺：一根根往外岔，刺尖上挂着一点光；跟着电一跳一跳地换
    const T: Line[] = []; for (let i = 2; i < N - 2; i += 3) { const j = i + ((i * 7 + tick) % 5 === 0 ? tick * 31 : 0), sg = b.r(i, 201) > 0.5 ? 1 : -1, l = (0.06 + 0.11 * b.r(j, 202)) * th * wd(i / N), e = P[Math.min(N - 1, i + 2)], g = norm([e[0] - P[i][0], e[1] - P[i][1], e[2] - P[i][2]]), to = (v: V3, x: number, y: number): V3 => [v[0] + nor[i][0] * sg * x + g[0] * y, v[1] + nor[i][1] * sg * x + g[1] * y, v[2] + nor[i][2] * sg * x + g[2] * y], a = to(P[i], 0.03 * th, 0), m = to(a, l * 0.5, l * 0.75), q = to(m, l * 0.55, l * (b.r(j, 203) - 0.4)); T.push({ p: [a, m, q], k: 0.55 + 0.7 * hot, w: 0.02 * th, fade: (f) => 1 - 0.65 * f }); }
    b.web(T, { a: GOLD, b: GOLD, w: PALE, k });
    // 结点上的星芒
    for (let i = 0; i < 9; i++) { const f = (i + 0.35 + 0.5 * b.r(i, 204)) / 9, q = b.see(P[Math.round(f * (N - 1))]), v = (0.35 + 0.65 * Math.sin(t * (2 + i * 0.37) + i * 2.4) ** 2) * (0.55 + hot); b.star(q[0], q[1], 0.17 * th * q[2] * (0.7 + v), 1.35 * v * k, WHITE).glow(q[0], q[1], 0.26 * th * q[2], 0.5 * v * k, i % 2 ? VIO : GOLD); }
    if (len < 0.985) { const q = b.see(P[N - 1]); b.star(q[0], q[1], 0.34 * th * q[2], 2.2 * k, WHITE).glow(q[0], q[1], 0.5 * th * q[2], 1 * k, VIO); }
  }
  // 黑柄、金箍、菱形柄尾
  b.model([{ id: 'whip', m: o.d ? point(u, o.roll) : turn(0.06, ry, o.ang), at: c, size: z }], { k, smear: o.smear, blur: o.blur, em: 0.7 + 1.6 * hot, shadow: [0.06, -0.09, 0.55], spin: o.spin, key: o.key, edge: [0.62, 0.36, 1] });
  b.glow(S[0], S[1], 0.5 * z * S[2], (0.35 + 0.6 * hot) * k * clamp(len * 20), VIO);
}
/** 烙在屏幕上的一整片电纹：从一点往四面爬开，慢慢凉下来 */
function scar(b: Scene, at: V3, g: number, k: number, n = 11, r = 2.6): Line[] { const L: Line[] = []; if (g <= 0 || k <= 0.02) return L; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + b.r(i, 205) * 0.5, l = r * (0.62 + 0.5 * b.r(i, 206)); for (const q of tree(b, at, [at[0] + Math.cos(a) * l * 0.85, at[1] + Math.sin(a) * l * 1.15, 0], 900 + i, { g, k: k * (0.8 + 0.3 * Math.sin(b.t * 13 + i * 3)), fork: 7, w: 0.05, amp: 0.24 })) L.push(q); } return L; }
export const braid = (u: Rope, v: Rope, k: number): Rope => (k <= 0 ? u : k >= 1 ? v : (f) => go(u(f), v(f), k));

/** 电沿着一个个真的框往上爬：边框一圈圈亮起来，框和框之间自己跳过去，最后跳回她手里，回路就合上了。手指划到哪个框，哪个框也跟着亮 */
function climb(b: Scene, p: number, o: { L: Box[]; hitPx: [number, number]; c1: number; c2: number; trip: number; H: V3; web: Line[]; gold: Line[] }) {
  const { L, c1, c2, trip, web, gold } = o, n = L.length, near = (at: V3) => { const a = b.px(at); return L.slice().sort((u, v) => dist(edgeAt(u, ...a), a) - dist(edgeAt(v, ...a), a))[0]; }, R: { q: Box; g: number; k: number; from: [number, number] }[] = []; let from = o.hitPx;
  // 起手的静电：离她最近的框“嗒、嗒”亮两下
  const q0 = n ? near([0.5, -0.2, 0]) : null; if (q0) for (const t0 of [0.05, 0.085, 0.15]) { const e = p - t0; if (e > 0 && e < 0.09) { const h: V3 = [0.62, -0.1, 0.1], at = edgeAt(q0, ...b.px(h)); R.push({ q: q0, g: 1, k: Math.exp(-e * 45) * 1.5, from: at }); if (e < 0.018) gold.push(...tree(b, h, b.on(...at), Math.round(t0 * 1000), { k: 1.4, fork: 3, w: 0.035, amp: 0.24 })); } }
  if (p > c1 && p < trip) {
    L.forEach((q, i) => { const s0 = c1 + 0.004 + (c2 - c1 - 0.045) * (i / Math.max(1, n - 1)) ** 0.85, at = edgeAt(q, ...from), g = seg(p, s0, s0 + 0.045), d = p - s0;
      if (i && d > -0.008) { const v = Math.exp(-Math.max(0, d) * 34); if (v > 0.04) gold.push(...tree(b, b.on(...from), b.on(...at), 400 + i * 7 + (Math.floor(b.t * 18) % 5), { g: (d + 0.008) / 0.008, k: v * 1.3, fork: 2, w: 0.036, amp: 0.26 })); }
      const m = mid(q); from = edgeAt(q, clamp(at[0] + (m[0] - at[0]) * 1.6, q[0], q[0] + q[2]), clamp(at[1] + (m[1] - at[1]) * 1.9, q[1], q[1] + q[3]));
      if (g > 0) R.push({ q, g, from: at, k: 0.42 + 1.5 * Math.exp(-Math.max(0, d - 0.045) * 26) + 0.12 * Math.sin(b.t * 31 + i * 2) + 1.3 * hump(p, c2 - 0.01, c2, c2 + 0.05) }); });
    const e = p - (c2 - 0.03); if (e > 0 && n) gold.push(...tree(b, b.on(...from), o.H, 700 + (Math.floor(b.t * 16) % 4), { g: e / 0.02, k: 1.4 * Math.exp(-Math.max(0, e - 0.03) * 20), fork: 5, w: 0.05, amp: 0.22 }));
  }
  for (const q of b.touch) { const h = b.px([q.x, q.y, 0]), f = under(L, ...h); if (f) R.push({ q: f, g: 1, from: edgeAt(f, ...h), k: Math.exp(-q.s * 4) }); }
  for (const r of R) for (const l of b.rim(r.q, r.from, r.g, r.q[4] < 1 ? 4 : 0)) { const lead = r.g < 1; web.push({ p: l, k: 0.5 * r.k, w: 0.02, fade: lead ? (f) => 0.35 + 1.4 * f ** 6 : undefined }); gold.push({ p: l.map((v, i): V3 => { const j = (b.r(i * 5 + Math.floor(b.t * 24) * 11, 64) - 0.5) * 0.022; return [v[0] + j, v[1] - j, 0]; }), k: 0.42 * r.k, w: 0.016, fade: lead ? (f) => 0.2 + 2 * f ** 8 : undefined }); if (lead) { const e = l[l.length - 1]; b.star(e[0], e[1], 0.1, 1.7, PALE); } }
}
const dist = (a: [number, number], c: [number, number]) => Math.hypot(a[0] - c[0], a[1] - c[1]);
/** 跳闸以后：页面全黑，一个框一个框地重新亮，像楼道里的灯，闪两下才稳；她自己那块最后亮 */
function lamps(b: Scene, p: number, L: Box[], on0: number, on1: number) {
  const M: Slab[] = [], n = L.length, one = (q: Box, s: number, i: number) => { const e = flick(seg(p, s, s + 0.045), i); if (e > 0) M.push({ box: q[4] < 1 ? [q[0] - 6, q[1] - 5, q[2] + 12, q[3] + 10, 6] : q, thick: 0, k: 1, lit: e * (1 + 0.4 * Math.exp(-Math.max(0, p - s) * 40)) }); };
  L.forEach((q, i) => one(q, on0 + (on1 - on0 - 0.07) * (i / Math.max(1, n)), i)); if (b.plan?.hero) one(b.plan.hero, on1 - 0.045, 5); b.slabs(M);
}

/** 柄的姿势：[柄口 x y z，柄口朝哪儿 x y z，绕自己转，多大] */
const GRIP: Key[] = [[0.01, [1.5, -2.6, 1.4, -0.2, 0.5, -0.8, 1.8, 0.95]], [0.12, [0.42, 0.02, -0.42, 0.10, 0.50, -0.86, 0.25, 0.95], 'over'], [0.285, [0.40, 0.06, -0.36, 0.02, 0.54, -0.84, -0.45, 0.95]],
  [0.355, [0.78, 0.62, 1.10, 0.30, 0.66, 0.68, -1.0, 0.95]], [0.374, [0.84, 0.70, 1.18, 0.34, 0.62, 0.72, -1.05, 0.95]], [0.416, [0.34, -0.42, 0.86, -0.26, -0.62, -0.74, 0.5, 0.95], 'whip'], [0.50, [0.44, -0.30, 0.80, -0.20, -0.42, -0.88, 0.25, 0.95], 'over'],
  [0.565, [0.72, -0.95, -0.30, 0.30, 0.90, -0.30, -0.8, 0.95]], [0.582, [0.78, -0.98, -0.42, 0.36, 0.88, -0.36, -0.9, 0.95]], [0.622, [0.46, -0.92, 0.20, -0.20, 0.46, 0.86, 0.6, 0.95], 'whip'], [0.70, [0.50, -0.95, 0.16, -0.22, 0.60, 0.74, 0.4, 0.95], 'over'],
  [0.79, [0.42, 0.02, -0.42, 0.10, 0.50, -0.86, 0.1, 0.95]], [0.885, [0.42, 0.04, -0.40, 0.08, 0.52, -0.85, -0.2, 0.95]], [0.96, [1.8, -3.0, 1.6, -0.3, 0.5, -0.8, -2.2, 0.95], 'in']];
/** 机位：[左右转，上下转，歪，横挪，竖挪，凑近，镜头多广] */
const SHOT: Key[] = [[0, HOME], [0.13, [-0.34, 0.12, 0.03, 0, 0, 0, 1.55], 'out'], [0.285, [0.24, 0.05, -0.02, 0, 0, 0.05, 1.6]], [0.36, [0.46, -0.24, 0.10, -0.1, 0, 0.1, 1.7]], [0.42, [-0.12, 0.46, -0.06, 0, 0.35, -0.1, 1.75], 'whip'], [0.50, [-0.18, 0.26, 0, 0, 0.1, -0.05, 1.5]], [0.575, [-0.40, -0.10, -0.09, 0.05, 0, -0.35, 1.7]], [0.626, [0.12, -0.24, 0.06, 0, 0, 0.18, 1.8], 'whip'], [0.69, [0.14, 0.06, 0, 0, 0, 0, 1.4]], [0.79, [-0.12, 0.05, 0, 0, 0, 0, 1.4]], [0.885, HOME], [1, HOME]];

const SMALL: Key[] = [[0, [1.5, -2.4, 1.0, -0.2, 0.6, -0.7, 1.5, 0.58]], [0.17, [0.56, -0.42, -0.10, 0.10, 0.62, -0.72, 0.2, 0.60], 'over'], [0.40, [0.54, -0.40, -0.06, 0.05, 0.64, -0.70, -0.2, 0.60]], [0.53, [0.78, -0.30, 0.05, 0.55, 0.78, -0.10, 0.5, 0.62]], [0.62, [0.40, -0.46, 0.38, -0.48, 0.56, 0.66, 0, 0.62], 'whip'], [1, [0.46, -0.54, 0.34, -0.44, 0.62, 0.62, 0, 0.62]]];
export const circuit: Play = {
  cast(b, p) {
    const D = b.dur, t = b.t, c1 = 0.425, c2 = 0.628, trip = c2 + 0.055, s1 = (p - c1) * D, s2 = (p - c2) * D, over = b.combo >= 3; b.A = VIO; b.key = [1.1, 0.98, 1.08]; b.edge = [0.6, 0.36, 1];
    const L = boxes(b, 20, 26, 14), low: Box = L[0] || [20, b.h - 60, b.w - 40, 40, 12], hitPx: [number, number] = [low[0] + low[2] * 0.36, low[1]], on0 = over ? 0.85 : trip + 0.03, on1 = over ? 0.90 : 0.875, black = p > trip && p < on1 + 0.03, full = black ? 1 - seg(p, on1, on1 + 0.03) : 0;
    const dark = 0.74 * span(p, 0.0, 0.1, 0.84, 0.97), blur = 0.5 * span(p, 0.03, 0.14, 0.36, 0.42), hit1 = s1 >= 0 ? flash(s1, 1) : 0, hit2 = s2 >= 0 ? flash(s2, 2) : 0, inv = s2 >= 0 && s2 < 0.09 ? 1 : 0;
    b.lit = 1 + 0.8 * (hit1 + hit2);
    { const q = run(p, SHOT); q[1] += 0.10 * ring(s1, 3.2, 4) + 0.07 * ring(s2, 3.6, 5); q[2] += 0.035 * ring(s1, 4.1, 4); camera(b, 0, [[0, q]], { piv: [0, -0.3, 0], hand: 1 }); }
    if (black) { b.amb = 1; b.post.front = 1; b.sheet('power', [0, 1 - full, 0, 0]); lamps(b, p, L, on0, on1); } else if (inv) { b.amb = lerp(1 - dark, 1, 0.5); b.post.front = 1; b.sheet('power', [0.92, 1, 0, 0]); } else recede(b, dark * (1 - 0.35 * clamp(hit1 + hit2)), blur, 0.4 * dark, 0.7 * dark);
    b.post.tint = [0.018 * dark, 0.006 * dark, 0.045 * dark]; b.dust(0.7 * dark, 60);
    const web: Line[] = [], gold: Line[] = [];
    // 亮相：柄尾杵在你眼前，柄口朝着里头，鞭子在远处一圈圈盘着通电；往后一收，人跟着让开；第一记抽进页面里，第二记从里头抽出来，炸在镜头上
    const len0 = io(seg(p, 0.1, 0.27)), un = io(seg(p, 0.285, 0.35)), g1 = seg(p, 0.372, c1), wind2 = io(seg(p, 0.50, 0.565)), g2 = seg(p, 0.582, c2), ret = io(seg(p, 0.70, 0.79)), eat = io(seg(p, 0.8, 0.875));
    const T1: V3 = b.on(...hitPx, 0.02), T2: V3 = [-0.06, 0.16, b.cam - 0.34], P_ = (q: number) => pose(q, GRIP), W = P_(p), H = W.at, z0 = W.size;
    const hang: Rope = (f) => { const q = coilAt(f), w = clamp(f * 6), far = 0.95 * Math.sin(f * 8.5 + 0.7) - 0.25; return [lerp(H[0], (q[0] - 0.05) * 0.95 + 0.05 * Math.sin(t * 1.4 + f * 7) * f, w), lerp(H[1], q[1] * 0.9 + 0.62 + 0.05 * Math.cos(t * 1.15 + f * 6) * f, w), lerp(H[2], far + 0.12 * Math.sin(t * 0.9 + f * 5), w)]; };
    // 收在身后：从柄口往镜头这边、往上甩出去，擦着镜头边上过
    const behind = (sg: number): Rope => (f) => [H[0] + sg * (0.55 * Math.sin(f * 2.6) + 0.5 * f), H[1] + 1.5 * Math.sin(f * 1.9) + 0.12 * Math.sin(f * 11 - t * 7) * f, H[2] + W.d[2] * f * 1.2 + 0.9 * Math.sin(f * 2.4)], deep = (sg: number): Rope => (f) => [H[0] + sg * (1.3 * Math.sin(f * 2.2)), H[1] + 1.9 * Math.sin(f * 1.7) - 0.3 * f, H[2] - 1.9 * f + 0.25 * Math.sin(f * 9 - t * 6) * f];
    const up1: V3 = [-0.9, 0.35, 0.35], up2: V3 = [-0.8, 0.75, 0];
    let R: Rope = hang; if (p > 0.285) R = braid(hang, behind(1), un); if (g1 > 0) R = braid(behind(1), hurl(H, T1, inn(g1), up1, 1.15), io(clamp(g1 * 1.8))); if (s1 >= 0) R = braid(twang(H, T1, s1, up1, 0.3), deep(1), wind2); if (g2 > 0) R = braid(deep(1), hurl(H, T2, inn(g2), up2, 1.2), io(clamp(g2 * 1.8))); if (s2 >= 0) R = braid(twang(H, T2, s2, up2, 0.34), hang, ret);
    const fast = Math.max(hump(p, 0.38, c1 - 0.004, c1 + 0.01), hump(p, 0.59, c2 - 0.004, c2 + 0.012)), len = len0 * (1 - eat), hot = clamp(0.16 + 0.4 * hump(p, 0.1, 0.2, 0.31) + 0.12 * un * (1 - seg(p, 0.7, 0.8)) + hit1 * 0.3 + hit2 * 0.3);
    // 甩起来的残影：前几刻的鞭子还没散干净
    if (fast > 0.04) for (let i = 1; i < 6; i++) { const q = p < 0.5 ? hurl(P_(p - i * 0.003).at, T1, inn(clamp(g1 - i * 0.05)), up1, 1.15) : hurl(P_(p - i * 0.003).at, T2, inn(clamp(g2 - i * 0.045)), up2, 1.2); b.band(Array.from({ length: 52 }, (_, j) => q(j / 51)), { wide: (f) => 0.10 * (0.3 + 0.7 * f), mat: 0, k: 0.55 * fast * (1 - i / 6), fade: (f) => 0.3 + 0.7 * f, a: VIO, w: VIO }); }
    rush(b, 0.75 * fast + 0.35 * hump(p, 0.30, 0.36, 0.39), { at: p < 0.5 ? T1 : [T2[0], T2[1], 0], c: VIO, v: p < 0.5 ? -9 : 11, r: [0.6, 2.6] });
    if (p < 0.965) whip(b, { tip: H, ang: 0, d: W.d, roll: W.roll, size: z0, rope: R, len, hot, spin: -0.7 + p * 2.6, thick: 1.35, ...swish(b, P_, p, 0.006, -1.9), key: [1.1 + 0.8 * (hit1 + hit2), 1 + 0.6 * (hit1 + hit2), 1.1 + 0.9 * (hit1 + hit2)] });
    // 通电的时候一节节往外噼啪
    if (len0 > 0 && len0 < 1) { const q = R(len0); gold.push(...snaps(b, 3, 0.16, (id) => { const a = b.r(id, 207) * TAU, l = 0.3 + 0.35 * b.r(id, 208); return [q, [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l, q[2]]]; }, { fork: 3, w: 0.034 })); }
    if (p > 0.24 && p < 0.7) web.push(...snaps(b, 3, 0.24, (id) => { const a = R(0.15 + 0.35 * b.r(id, 209)), z = R(0.55 + 0.42 * b.r(id, 210)); return [a, z]; }, { fork: 3, w: 0.032, k: 0.8 }));
    climb(b, p, { L, hitPx, c1, c2, trip, H, web, gold });
    // 第一记：抽在最底下那个框上，电从那一点往上窜
    if (s1 >= 0 && s1 < 0.9) { const c = b.see(T1); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.04 + 0.92 * (i / 8)), l = 0.7 + 1.0 * b.r(i, 211); gold.push(...tree(b, T1, [T1[0] + Math.cos(a) * l, T1[1] + Math.sin(a) * l, 0], 300 + i, { g: s1 / 0.04, k: 1.5 * flash(s1, i), fork: 6, w: 0.055, amp: 0.2 })); } b.star(c[0], c[1], 0.95, 2.4 * Math.exp(-s1 * 16), WHITE).glow(c[0], c[1], 1.5, 0.7 * Math.exp(-s1 * 8), VIO).glow(c[0], c[1], 0.5, 1 * Math.exp(-s1 * 10), PALE).bits({ n: 520, age: s1, life: 1, at: T1, v: [0.6, 6], dir: [0, 1, 0.4], drag: 2.4, grav: 2.6, size: [0.004, 0.018], long: 1.8, br: 2.6, c: [WHITE, GOLD, VIO], seed: 8 }).wave(seg(s1, 0, 0.45), 2.4, { at: [c[0], c[1]], w: 0.05, push: 0.06, k: 0.15 }); jolt(b, s1, 1.3, 15); b.post.flash = Math.max(b.post.flash, 0.12 * Math.exp(-s1 * 22)); }
    // 第二记：迎面抽过来，鞭梢炸在镜头上，电纹烙满全屏
    if (s2 >= 0) { const c = b.see([T2[0], T2[1], 0.5]), g = out(clamp(s2 / 0.16)), cool = seg(s2, 0.1, 1.15), k = (1 - seg(p, 0.8, 0.9)) * (0.5 + 1.3 * flash(s2) + 0.12 * Math.sin(t * 27)); const L = scar(b, [c[0], c[1], 0], g, k * (1 - 0.55 * cool)); (cool < 0.35 ? gold : web).push(...L);
      b.star(c[0], c[1], 1.5, 2.6 * Math.exp(-s2 * 15), WHITE).glow(c[0], c[1], 2.2, 0.8 * Math.exp(-s2 * 7), VIO); b.bits({ n: 1100, age: s2, life: 1.3, at: [T2[0], T2[1], 0.9], v: [0.6, 7], dir: [0, 0.1, 0.5], drag: 2, grav: 1.6, size: [0.004, 0.022], long: 1.8, br: 2.6, c: [WHITE, GOLD, VIO], seed: 21 }).wave(seg(s2, 0, 0.55), 3.6, { at: [c[0], c[1]], w: 0.06, push: 0.08, k: 0.18 }); jolt(b, s2, 2, 13); b.post.flash = Math.max(b.post.flash, 0.2 * Math.exp(-s2 * 18)); b.post.chroma += 0.012 * Math.exp(-s2 * 6); }
    // 收鞭：荆棘一节节缩回柄里，柄口吞掉最后一点光
    { const s = (p - 0.875) * D, q = b.see(H); if (s > 0 && s < 0.6) { b.star(q[0], q[1], 0.5, 1.9 * Math.exp(-s * 10), WHITE).bits({ n: 130, age: s, life: 0.6, at: H, v: [0.3, 2.6], drag: 3, size: [0.004, 0.014], long: 1.5, br: 2.2, c: [WHITE, GOLD, VIO], seed: 44 }); jolt(b, s, 0.35, 18); } }
    b.web(web, { over: true, a: VIO, b: VIO, w: WHITE }).web(gold, { over: true, a: GOLD, b: VIO, w: PALE });
    b.lens.blur += 0.10 * fast; b.post.bloom = 1.05; safe(b); void back;
    trail(b, { c: [PALE, GOLD, VIO] });
  },
  lite(b, p) {
    // 短的一版：鞭子绕着手盘出来，往后一收，鞭梢冲着镜头“啪”地炸开
    const D = 1.9, hit = 0.62, f = 1 - io(seg(p, 0.84, 0.97)), s = (p - hit) * D, T: V3 = [-0.14, 0.12, 1.12], F = (q: number) => pose(q, SMALL), n = F(p), H = n.at, k = 0.6, len = io(seg(p, 0.08, 0.36)), w = io(seg(p, 0.40, 0.53)), g = seg(p, 0.53, hit), up = [0.5, 0.8, 0.1] as V3; b.A = VIO; b.edge = [0.6, 0.36, 1]; b.look({ wide: 1.75, yaw: 0.16 - 0.32 * io(seg(p, 0.05, 0.6)), roll: 0.05 * Math.sin(p * 6) });
    const hang: Rope = (q) => { const v = coilAt(q), e = clamp(q * 8); return [lerp(H[0], v[0] * k, e), lerp(H[1], v[1] * k - 0.1, e), lerp(H[2], v[2] * k, e)]; }, bh: Rope = (q) => [H[0] + 0.7 * q - 1.1 * q * q * (1 - q), H[1] + 1.5 * Math.sin(q * 1.9) * (0.4 + 0.6 * q), H[2] - 1.6 * q - 0.5 * Math.sin(q * 5)];
    const R = s >= 0 ? twang(H, T, s, up, 0.2) : g > 0 ? braid(bh, hurl(H, T, inn(g), up, 0.8), io(clamp(g * 1.8))) : braid(hang, bh, w); whip(b, { tip: H, ang: 0, d: n.d, roll: n.roll, ...swish(b, F, p, 0.012, 0.5), size: n.size, rope: R, len, hot: 0.3 + 0.5 * w + (s > 0 ? flash(s) : 0), k: f, spin: -0.5 + p * 2.4, thick: 1.15 });
    rush(b, 0.8 * hump(p, 0.57, hit, hit + 0.1), { v: 13, c: PALE, r: [0.3, 2.2] });
    if (s >= 0) { const c = b.see(T), G: Line[] = []; for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, l = 0.5 + 0.7 * b.r(i, 211); G.push(...tree(b, T, [T[0] + Math.cos(a) * l * 0.8, T[1] + Math.sin(a) * l * 0.8, 0.2], 300 + i, { g: s / 0.04, k: 1.4 * flash(s, i) * f, fork: 4, w: 0.04 })); } b.web(G, { a: GOLD, b: VIO, w: PALE, over: true }).star(c[0], c[1], 0.9, 2.4 * Math.exp(-s * 12), WHITE).glow(c[0], c[1], 1.3, 1.1 * Math.exp(-s * 7), VIO).bits({ n: 260, age: s, life: 0.7, at: T, v: [0.4, 2.4], drag: 2.6, grav: 1.4, size: [0.003, 0.010], long: 1.7, br: 2.4, c: [WHITE, GOLD, VIO], seed: 8 }).wave(seg(s, 0, 0.4), 2.4, { at: [c[0], c[1]], w: 0.05, push: 0.05, k: 0.1 }); }
  },
};
