// 每个人的大招都当一支短片来拍：兵器是主角，页面是布景。这里是大家共用的机位、灯和道具。
import { io, TAU } from '../kit';
import type { Cast } from './direct';
import { clamp, mixC, mulM, PAIR, seg, turn, type PropOpt, type Scene, type Solid, type V3 } from './scene';
import { armName, type Arm } from './wield';

/** 各种兵器是什么料：多像金属、多厚、自己发多少光 */
const STUFF: Record<string, { met: number; deep: number; em: number; rim: number; /** 压暗多少：参考图本来就很亮的，照上灯会白成一片 */ dim?: number }> = {
  trident: { met: 0.5, deep: 0.11, em: 0.1, rim: 0.4, dim: 0.6 }, mace: { met: 0.2, deep: 0.07, em: 0.7, rim: 0.8 }, kunai: { met: 0.5, deep: 0.1, em: 0.1, rim: 0.4, dim: 0.6 }, guns: { met: 0.62, deep: 0.13, em: 0.14, rim: 0.35 },
  disc: { met: 0.62, deep: 0.1, em: 0.1, rim: 0.3 }, bow: { met: 0.42, deep: 0.08, em: 0.2, rim: 0.45, dim: 0.85 }, scythe: { met: 0.5, deep: 0.09, em: 0.12, rim: 0.14, dim: 0.62 }, sword: { met: 0.55, deep: 0.08, em: 0.24, rim: 0.7 }, foil: { met: 0.55, deep: 0.05, em: 0.24, rim: 0.7 }, claw: { met: 0.8, deep: 0.12, em: 0.08, rim: 0.4 },
};
export type HeroOpt = Omit<PropOpt, 'size'> & { size?: number };
/** 主角登场：有厚度、照得出灯、有影子的那把兵器 */
export function hero(b: Scene, x: Pick<Cast, 'arm'>, kind: string, o: HeroOpt = {}) {
  const a = (x.arm?.id || x.arm?.kind ? x.arm : { kind }) as Arm, S = STUFF[a.kind || kind] || STUFF.sword;
  return b.prop(armName(a), { size: 1.6, met: S.met, deep: S.deep, em: S.em, rim: S.rim, tone: S.dim ? [S.dim, S.dim, S.dim] : undefined, ...o });
}
/** 双枪里的一把：at 是枪身中心，枪口朝着 ang（0 朝上，正的往左歪）。返回枪口在哪儿 */
export function gun(b: Scene, x: Pick<Cast, 'arm'>, side: 0 | 1, o: Omit<HeroOpt, 'at' | 'm' | 'size'> & { at: V3; size: number; ang: number; rx?: number; ry?: number }): V3 {
  const a = (x.arm?.id || x.arm?.kind ? x.arm : { kind: 'guns' }) as Arm, P = PAIR.get(armName(a)), g = P?.two[side], { ang, rx = 0, ry = 0, at, size, ...rest } = o, z = g ? size / g.len : size, m = mulM(turn(rx, ry, 0), turn(0, 0, ang + (g?.ang || 0))), c: V3 = g ? along(m, at, -g.y * z, -g.x * z) : at;
  hero(b, x, 'guns', { ...rest, size: z, m, at: c, half: g ? side : undefined });
  return along(mulM(turn(rx, ry, 0), turn(0, 0, ang)), at, size * 1.02);
}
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
