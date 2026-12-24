// 每个人的大招都当一支短片来拍：兵器是主角，页面是布景。这里是大家共用的机位、灯和道具。
import { io, TAU } from '../kit';
import type { ModelOpt, Part } from './lab';
import { clamp, mixC, mulM, seg, turn, type PropOpt, type Scene, type Solid, type V3 } from './scene';
import { LINK, MUZZLE } from './smith';
import { Grove, type GroveOpt } from './flora';
import { twine } from './vines';

/** 照参考图打好的那几件（见 smith.ts）。比原先放大多少：杆子、身子加长了的，尖还留在原来的地方，多出来的往柄那头长 */
const FORGED: Record<string, number> = { mace: 1.3, sword: 1, trident: 1.26, kunai: 1, disc: 1, bow: 1, scythe: 1.06 };
export type HeroOpt = { at?: V3; m?: Float32Array; /** 半高 */ size?: number; ghosts?: { m: Float32Array; at?: V3; k: number; size?: number }[]; out?: number; layer?: PropOpt['layer']; floor?: boolean; /** 跟它挂在一起的零件（链子），前后遮挡才对得上 */ also?: Part[]; /** 缠在它身上的藤 */ grove?: Grove; bush?: GroveOpt } & Omit<ModelOpt, 'ghosts'>;
/** 主角登场：真的有棱有刃、转得过去的那把兵器 */
export function hero(b: Scene, _x: unknown, kind: string, o: HeroOpt = {}) {
  const g = FORGED[kind] ?? 1, { at = [0, 0, 0], m = turn(0, 0, 0), size = 1.6, ghosts, out: showing, also = [], ...rest } = o, put = (M: Float32Array, p: V3, z: number): Part => ({ id: kind, m: M, at: along(M, p, -(g - 1) * z), size: z * g, out: showing });
  if (kind === 'scythe') rest.grove = twine(rest.grove || new Grove(), b, m, along(m, at, -(g - 1) * size), size * g);
  return b.model([put(m, at, size), ...also], { ...rest, halo: (rest.halo ?? 0) * 0.6, ghosts: ghosts?.map((q) => ({ parts: [put(q.m, q.at || at, q.size ?? size)], k: q.k })) });
}
/** 顺着一条路挂一串链子：一环横、一环竖地扣着。z 是一环的大小（跟着兵器走），太长就把环放大一点，免得挂太多 */
export function chain(P: V3[], z: number, most = 60): Part[] {
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); const all = D[D.length - 1], s = Math.max(z, all / most / LINK), step = s * LINK, L: Part[] = [];
  const at = (d: number): V3 => { let i = 1; while (i < P.length - 1 && D[i] < d) i++; return go(P[i - 1], P[i], clamp((d - D[i - 1]) / (D[i] - D[i - 1] || 1))); };
  for (let n = 0, d = step / 2; d < all; d += step, n++) { const a = at(d - step * 0.5), c = at(Math.min(all, d + step * 0.5)), l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1, T: V3 = [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l], up: V3 = Math.abs(T[2]) > 0.93 ? [1, 0, 0] : [0.12, 0.05, 1], x: V3 = [T[1] * up[2] - T[2] * up[1], T[2] * up[0] - T[0] * up[2], T[0] * up[1] - T[1] * up[0]], q = Math.hypot(...x) || 1, X: V3 = [x[0] / q, x[1] / q, x[2] / q], Z: V3 = [X[1] * T[2] - X[2] * T[1], X[2] * T[0] - X[0] * T[2], X[0] * T[1] - X[1] * T[0]]; L.push({ id: 'link', m: new Float32Array(n % 2 ? [...Z, ...T, -X[0], -X[1], -X[2]] : [...X, ...T, ...Z]), at: at(d), size: s }); }
  return L;
}
/** 双枪里的一把：at 是枪身中心，枪口朝着 ang（0 朝上，正的往左歪）。返回枪口在哪儿 */
export function gun(b: Scene, _x: unknown, side: 0 | 1, o: Omit<HeroOpt, 'at' | 'm' | 'size' | 'ghosts'> & { at: V3; size: number; ang?: number; rx?: number; ry?: number; /** 直接给朝向 */ m?: Float32Array }): V3 {
  const { ang = 0, rx = 0, ry = 0, m: M, at, size, ...rest } = o, m = M || mulM(turn(rx, ry, 0), turn(0, 0, ang)); b.model([{ id: side ? 'gunA' : 'gunB', m, at, size }], { ...rest, halo: (rest.halo ?? 0) * 0.6 });
  return muzzle(side, m, at, size);
}
export const muzzle = (side: 0 | 1, m: Float32Array, at: V3, size: number): V3 => along(m, at, MUZZLE[1] * size, (side ? 1 : -1) * MUZZLE[0] * size);
export const aim = (rx: number, ry: number, rz: number) => turn(rx, ry, rz);
/** 沿着兵器自己的长边挪：u 往尖上，v 往旁边 */
export const along = (m: Float32Array, at: V3, u: number, v = 0, w = 0): V3 => [at[0] + m[3] * u + m[0] * v + m[6] * w, at[1] + m[4] * u + m[1] * v + m[7] * w, at[2] + m[5] * u + m[2] * v + m[8] * w];
/** 台上一点落在画面上哪儿（光斑和冲击波是平贴的，得自己算远近），第三个数是放大几倍 */
export const flat = (p: V3): [number, number, number] => { const s = 3.2 / Math.max(0.2, 3.2 - p[2]); return [p[0] * s, p[1] * s, s]; };
/** 画面晃：s 是撞上以后过了几秒 */
export function jolt(b: Scene, s: number, k = 1, hz = 13) { if (s < 0 || s > 1.2) return; const e = Math.exp(-s * 6.5) * k, L = b.lens; L.x += Math.sin(s * hz * TAU) * 0.008 * e; L.y += Math.cos(s * hz * 5.1 + 0.6) * 0.011 * e; L.roll += Math.sin(s * hz * 4.3) * 0.010 * e; L.zoom += (0.05 * Math.exp(-s * 9) + 0.02 * e) * k; L.blur += 0.11 * Math.exp(-s * 13) * k; }
/** 推近一点点也别露边：晃多少就补多少 */
export function safe(b: Scene) { const L = b.lens; L.zoom += 2 * Math.max(Math.abs(L.x), Math.abs(L.y)) + Math.abs(L.roll) * 1.1; }
/** 页面退到后头去：暗几成、虚几成、褪色几成 */
export function recede(b: Scene, dark: number, blur = 0, grey = 0, vig = 0) { b.amb *= 1 - dark; b.post.front = Math.max(b.post.front, clamp(dark * 3)); b.sheet('plain', [0, blur, grey, vig]); }
/** 整张画面的明暗：从 a 到 b 渐起，到 c 开始退，d 退完 */
export const span = (p: number, a: number, b: number, c: number, d: number) => io(seg(p, a, b)) * (1 - io(seg(p, c, d)));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const go = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** 从天上斜着打下来的几道光。x：从哪儿下来，y0→y1 */
export function shafts(b: Scene, k: number, o: { n?: number; x?: number; top?: number; len?: number; lean?: number; wide?: number; c?: V3; seed?: number } = {}) {
  if (k <= 0.01) return; const n = o.n ?? 6, top = o.top ?? b.up + 0.3, len = o.len ?? b.up + b.down + 0.4, t = b.t;
  for (let i = 0; i < n; i++) { const x = (o.x ?? 0) + ((i + 0.5) / n - 0.5) * 2.6 * b.ex + Math.sin(t * 0.23 + i * 2.1) * 0.16, w = (o.wide ?? 0.3) * (0.5 + b.r(i, 120 + (o.seed || 0))), lean = (o.lean ?? 0.35) + (b.r(i, 121) - 0.5) * 0.12, v = 0.45 + 0.55 * Math.sin(t * (0.5 + b.r(i, 122) * 0.5) + i * 1.9) ** 2; b.band([0, 0.33, 0.66, 1].map((f): V3 => [x + lean * len * f, top - len * f, -0.6]), { wide: (f) => w * (0.45 + f), mat: 17, k: k * v, fade: (f) => Math.sin(Math.min(1, f * 1.15 + 0.12) * 3.05) * (1 - f * 0.6), a: o.c }); }
}
/** 一堆东西炸开：每件从哪儿来、飞到哪儿、怎么翻，都从一个编号算出来 */
export function burst(b: Scene, ids: Solid['id'][], s: number, o: { n: number; at: V3; v: [number, number]; size: [number, number]; mat: Solid['mat']; c?: (i: number) => V3; grav?: number; drag?: number; life?: number; dir?: V3; cone?: number; spin?: number; seed?: number; box?: V3; p?: number; toward?: number; edge?: V3; shadow?: V3; tilt?: number }) {
  if (s <= 0 || s > (o.life ?? 1.6)) return; const L: Solid[] = [], D = o.drag ?? 1.4, d = o.dir || [0, 0.4, 0.3], sd = (o.seed || 0) * 100, n = Math.max(3, Math.round(o.n * Math.min(1, 0.45 + 0.55 * b.dense)));
  for (let i = 0; i < n; i++) {
    const r = (j: number) => b.r(i + sd, 130 + j), a = r(1) * TAU, z = r(2) * 2 - 1, q = Math.sqrt(1 - z * z), c = o.cone ?? 1, u: V3 = [Math.cos(a) * q * c + d[0], Math.sin(a) * q * c + d[1], (z * c * 0.5 + d[2]) * (o.toward ?? 1)], v = lerp(o.v[0], o.v[1], r(3)), e = (v * (1 - Math.exp(-D * s))) / D, B = o.box || [0, 0, 0];
    const at: V3 = [o.at[0] + (r(4) - 0.5) * 2 * B[0] + u[0] * e, o.at[1] + (r(5) - 0.5) * 2 * B[1] + u[1] * e - 0.5 * (o.grav ?? 2) * s * s, Math.min(2.3, o.at[2] + (r(6) - 0.5) * 2 * B[2] + u[2] * e)], w = (o.spin ?? 4) * (0.4 + r(7)), T = o.tilt ?? 0.95;
    L.push({ id: ids[i % ids.length], at, size: lerp(o.size[0], o.size[1], r(8) ** 2), rot: [Math.sin(s * w + r(9) * 6) * T, Math.sin(s * w * 0.8 + r(10) * 6) * T, r(11) * TAU + s * w * (r(12) > 0.5 ? 1 : -1)], mat: o.mat, c: o.c?.(i), p: o.p, k: Math.min(1, s * 20) * (1 - seg(s, (o.life ?? 1.6) * 0.72, o.life ?? 1.6)), blur: at[2] > 1.3 ? (at[2] - 1.3) * 2.6 : 0, seed: r(13) * 9, flip: r(14) > 0.5 });
  }
  b.solids(L.sort((p, q) => p.at[2] - q.at[2]), { edge: o.edge, shadow: o.shadow });
}
export type CloudOpt = { at: V3; n: number; wide?: number; v?: number; size?: number; life?: number; up?: number; k?: number; seed?: number; /** 往四面八方铺开，不然是往上扑 */ ring?: boolean; ash?: V3; sun?: V3 };
/** 一团团滚开的烟：土、雾、水汽都是它，换个颜色 */
export function cloud(b: Scene, s: number, o: CloudOpt) {
  const life = o.life ?? 1.5; if (s <= 0 || s > life) return; const sd = (o.seed || 0) * 20 + 300, e = 1 - Math.exp(-s * 2.6), u = s / life;
  b.puffs('boom', Array.from({ length: o.n }, (_, i) => { const r = (j: number) => b.r(i + sd, 260 + j), f = o.n > 1 ? i / (o.n - 1) : 0.5, a = o.ring ? (i / o.n) * TAU + r(0) : lerp(2.75, 0.4, f) + (r(0) - 0.5) * 0.3, v = (o.v ?? 1) * (0.6 + 0.6 * r(1)); return { at: [o.at[0] + (o.ring ? 0 : (f - 0.5) * 2 * (o.wide ?? 1)) + Math.cos(a) * v * e, o.at[1] + Math.sin(a) * v * e * (o.ring ? 0.8 : 1) + (o.up ?? 0.25) * s, o.at[2] + 0.3 * (r(2) - 0.5) + (o.ring ? 0.5 * e * r(3) : 0)] as V3, size: (o.size ?? 0.7) * (0.7 + 0.6 * r(4)) * (0.55 + 0.75 * e), f: 5 + 27 * u ** 0.75, k: 0.62 * (o.k ?? 1) * (1 - u) ** 0.8 * Math.min(1, s * 14), heat: 0, smoke: 0.95 - 0.5 * u, rot: r(5) * TAU + s * 0.3, flip: r(6) > 0.5 }; }), { ash: o.ash || [0.7, 0.74, 0.78], sun: o.sun || [1.05, 1.1, 1.15] });
}
export { clamp, mixC, mulM };
