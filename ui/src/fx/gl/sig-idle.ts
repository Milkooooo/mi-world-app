// 平时的样子：兵器是主角，斜插在人身后、卡后头；一人一种天气。四种摆法共用一份：
// wide 横版列表卡、tile 小卡牌、poster 档案海报、card 手里拿着的那张卡（东西从卡后头探出来）。
import { back, inn, io, mod, out, TAU } from '../kit';
import { cutOf } from '../cut';
import { sigOf, type Sig } from '../sig';
import { coilAt, whip } from './act-bolt';
import { dirt, saw } from './act-earth';
import { wall } from './act-fire';
import { leaf, vine } from './act-grass';
import { cluster } from './act-ice';
import { plumes, wings } from './act-light';
import { limb, onArm, type ArmPose } from './act-metal';
import { bow } from './act-wind';
import { flash, tree } from './arcs';
import type { Cast } from './direct';
import { clamp, hump, seg, turn, type Line, type Scene, type Solid, type V3 } from './scene';
import { along, burst, flat, go, gun, hero, lerp, shafts } from './stage';

export type IdleIn = { k: number; /** 长出来几成 */ g: number; /** 被戳了一下，过了几秒（没有就是 -1） */ hit: number; /** 前头那张卡（像素）：中心、宽高 */ card?: number[] };
type Idle = (b: Scene, x: Cast, o: IdleIn, V: View) => void;
type Box4 = { l: number; r: number; t: number; d: number };
type View = { as: 'wide' | 'tile' | 'poster' | 'card'; /** 画布四边 */ q: Box4; /** 东西绕着哪个框长：卡，或者画布自己 */ f: Box4; at: V3; z: number; rz: number; /** 前头是张卡的时候，按卡有多高把别的东西一起放大缩小 */ u: number };
function view(b: Scene, card?: number[]): View {
  const q = { l: -b.cx / b.R, r: (b.w - b.cx) / b.R, t: b.up, d: -b.down };
  if (card) { const w = card[2] / 2 / b.R, h = card[3] / 2 / b.R, X = (card[0] - b.cx) / b.R, Y = (b.cy - card[1]) / b.R, f = { l: X - w, r: X + w, t: Y + h, d: Y - h }, a = w > h * 1.5 ? 1.2 : 0.2 + 0.16 * clamp(w / h); return { as: 'card', q, f, at: [X, Y + 0.05, -0.1], z: w > h * 1.5 ? w * 1.12 : (h * 1.44) / Math.cos(a), rz: -a, u: Math.max(h, w * 0.5) / 1.19 }; }
  if (b.w > b.h * 1.8) return { as: 'wide', q, f: q, at: [-0.25, 0, 0], z: 1.95, rz: -1.08, u: 1 };
  if (b.w > b.h) return { as: 'poster', q, f: q, at: [0.06, -0.02, -0.1], z: 1.86, rz: -0.93, u: 1 };
  return { as: 'tile', q, f: q, at: [0.04, 0.0, -0.1], z: 1.5, rz: -0.56, u: 1 };
}
/** 每隔 every 秒来一次：第几次、过了几秒 */
const every = (b: Scene, s: number, off = 0): [number, number] => { const x = b.t / s + b.seed * 7 + off, n = Math.floor(x); return [n, (x - n) * s]; };
const by = <T,>(V: View, wide: T, tile: T, poster: T, card: T): T => ({ wide, tile, poster, card })[V.as];
/** 兵器：慢慢地晃，隔几秒一道光从头扫到尾，尖上闪一下 */
function hold(b: Scene, x: Cast, kind: string, V: View, o: IdleIn, u: { rim?: number; em?: number; tone?: V3; met?: number; tip?: number; key?: V3; ry?: number; halo?: number; drift?: number } = {}) {
  const { t } = b, [n, s] = every(b, 5.6), h = o.hit >= 0 && o.hit < 1.4 ? o.hit : -1, e = clamp(o.g * 1.5), m = turn(0.06 * Math.sin(t * 0.7), (u.ry ?? 0) + 0.3 * Math.sin(t * 0.55), V.rz + 0.025 * Math.sin(t * 0.8) + (h >= 0 ? 0.09 * Math.sin(h * 19) * Math.exp(-h * 4.5) : 0)), at: V3 = [V.at[0], V.at[1] + (u.drift ?? 0.03) * Math.sin(t * 1.2) + (1 - back(e)) * -0.35, V.at[2] + 0.12 * (h >= 0 ? Math.exp(-h * 5) : 0)], sw = h >= 0 ? -1.4 + 2.9 * seg(h, 0, 0.4) : -1.4 + 2.9 * seg(s, 0.3, 1.5), T = u.tip ?? 0.96;
  hero(b, x, kind, { size: V.z, m, at, k: o.k * clamp(e * 1.6), dis: e < 1 ? 1 - e : undefined, sweep: sw, flash: h >= 0 ? 0.35 * Math.exp(-h * 9) : 0, rim: u.rim, em: u.em, tone: u.tone, met: u.met, key: u.key, halo: u.halo ?? 0.16, shadow: [0.06, -0.09, 0.4] });
  const tip = along(m, at, V.z * T), f = flat(tip), g = h >= 0 ? hump(h, 0.24, 0.36, 0.75) * 1.5 : hump(s, 1.25, 1.45, 2.1); if (g > 0.02) b.star(f[0], f[1], 0.2 * V.z ** 0.5, 1.5 * g * o.k, b.W); void n;
  return { m, at, tip };
}
const N = (b: Scene, n: number) => Math.max(1, Math.round(n * Math.min(1, 0.5 + 0.5 * b.dense)));

/** 雷：鞭子一圈圈松松地盘着，电芯一节一节地走；静电隔一会儿在两个角之间跳一下 */
const circuit: Idle = (b, x, o, V) => {
  const { k, g } = o, { f } = V, h = o.hit, t = b.t, GOLD: V3 = [1, 0.66, 0.2], PALE: V3 = [1, 0.95, 0.8]; b.A = [0.66, 0.38, 1]; b.key = [1.1, 1.02, 1.2]; b.edge = [0.62, 0.36, 1];
  if (x.arm?.kind === 'whip' || x.arm?.id) {
    const [z, S, tip, ang] = by<[number, number, V3, number]>(V, [0.86, 0.9, [0.7, -0.2, 0.2], 0.62], [0.62, 0.8, [0.6, -0.62, 0.1], 0.3], [0.72, 1.08, [1.22, -0.5, 0.05], 0.3], [0.6 * V.u, 1.06 * V.u, [f.r + 0.02, f.d + 0.1 * V.u, 0.1], 0.2]), hot = 0.32 + 0.2 * Math.sin(t * 1.1) ** 2 + (h >= 0 ? 0.9 * Math.exp(-h * 3) : 0), o0 = coilAt(0), q = back(clamp(g)), w = (u: number, a: number) => 0.02 * Math.sin(t * 1.3 + u * 11 + a);
    const rope = V.as === 'wide' ? (u: number): V3 => [tip[0] - 0.5 * u - 3.7 * u ** 1.25 + 0.42 * Math.sin(u * 13.5), tip[1] + 0.35 * u * 2 * Math.exp(-u * 3) + 0.74 * Math.sin(u * 13.5 + 0.35 * Math.sin(t * 0.8)) * Math.min(1, u * 5) * (1 - 0.35 * u), 0.05 + 0.2 * Math.cos(u * 13.5)] : (u: number): V3 => { const c = coilAt(u); return [tip[0] + (c[0] - o0[0]) * S * q + w(u, 0), tip[1] + (c[1] - o0[1]) * S * q + w(u, 2), tip[2] - 0.15 + c[2] * 0.4]; };
    whip(b, { tip, ang: ang + 0.03 * Math.sin(t * 0.9), size: z, rope, len: clamp(g * 1.1), hot, k, ry: 0.35, thick: by(V, 1.45, 1.3, 1.3, 1.7), spin: 0.3 * Math.sin(t * 0.5) });
  }
  // 角到角：贴着边走，一下就没了
  const L: Line[] = [], m = 0.08, C: V3[] = [[f.l + m, f.t - m, 0], [f.r - m, f.t - m, 0], [f.r - m, f.d + m, 0], [f.l + m, f.d + m, 0]], arc = (i: number, s: number, id: number, v: number) => { const a = C[i % 4], c = C[(i + 1) % 4], far = Math.hypot(a[0] - c[0], a[1] - c[1]), e: V3 = far > 2.4 ? go(a, c, 2.4 / far) : c; L.push(...tree(b, a, e, id % 4096, { g: s / 0.05, k: v, fork: 3, w: 0.024, amp: 0.1 })); };
  { const [n, s] = every(b, 3.1), v = flash(s, n % 5); if (v > 0.04) arc(Math.floor(b.r(n % 997, 31) * 4), s, n * 7, v * 0.9); } if (h >= 0) for (let i = 0; i < 4; i++) { const v = flash(h - i * 0.05, i); if (v > 0.04) arc(i, h - i * 0.05, i * 97 + 11, v * 1.3); } b.web(L, { k, a: GOLD, b: [0.7, 0.42, 1], w: PALE, over: true });
};
/** 光：翅膀半收着，慢慢地呼吸；锏立在当中，偶尔落一根羽毛 */
const gaze: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, p = h >= 0 ? hump(h, 0, 0.35, 1.3) : 0; b.A = [0.6, 0.77, 1]; b.W = [0.95, 0.98, 1]; b.key = [1.1, 1.15, 1.25]; b.edge = [0.62, 0.8, 1.15];
  const [at, z, open, lift] = by<[V3, number, number, number]>(V, [[1.0, -0.85, -0.3], 1.75, 0.95, 0.35], [[0, -0.28, -0.35], 0.92, 0.72, 0.3], [[0, -0.42, -0.35], 1.16, 0.78, 0.2], [[(V.f.l + V.f.r) / 2, (V.f.t + V.f.d) / 2 - 0.02, -0.25], 1.42 * V.u, 0.96, 0.35]);
  b.glow(at[0], at[1] + 0.4, z * 1.6, 0.2 * k * g * (1 + 2 * p), b.A); if (V.as !== 'wide') shafts(b, 0.3 * k * g, { n: 3, top: V.q.t + 0.2, len: V.q.t - V.q.d + 0.4, lean: 0.2, wide: 0.3, c: [0.72, 0.85, 1], seed: 4 });
  wings(b, { at, size: z, open: io(clamp(g * 1.2)) * (open + 0.05 * Math.sin(t * 0.8) + 0.12 * p), lift: lift + 0.05 * Math.sin(t * 0.8) + 0.25 * p, k: 0.96 * k, lit: 1 + 0.35 * p });
  hold(b, x, 'mace', V, o, { em: 0.5 + 0.12 * Math.sin(t * 0.9), tone: [0.8, 0.95, 1.2], met: 0.3 });
  const [n, s] = every(b, 6.5); plumes(b, 1, s + 0.7, { from: [(b.r(n % 997, 34) - 0.5) * 1.2, V.q.t + 0.1, 0.35], wide: 0.2, size: [0.13, 0.17], v: 0.5, k: k * (1 - seg(s, 4.4, 5.6)), seed: n % 97 }); if (h >= 0) plumes(b, N(b, 9), h * 1.6 + 0.5, { from: [at[0], at[1] + 1.0, 0.4], wide: 0.9, size: [0.09, 0.17], v: 0.7, k: k * (1 - seg(h, 0.8, 1.3)), seed: 3 });
  b.bits({ n: N(b, 26), way: 'fall', at: [(V.q.l + V.q.r) / 2, 0, 0.2], box: [(V.q.r - V.q.l) / 2, (V.q.t - V.q.d) / 2, 0.3], dir: [0.03, 1, 0], v: [0.03, 0.12], size: [0.006, 0.018], br: 1.1 * k, tw: 0.8 });
};
/** 水：两股水绕着戟慢慢盘上去，底下一汪水晃着，几颗水珠浮在半空 */
const tide: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q } = V, H = q.t - q.d; b.A = [0.3, 0.72, 1]; b.B = [0.05, 0.2, 0.45]; b.W = [0.9, 0.98, 1]; b.key = [0.95, 1.05, 1.15]; b.edge = [0.4, 0.72, 1.1];
  const level = (V.as === 'card' ? Math.max(0.1, V.f.d + 0.14 * V.u - q.d) : by(V, 0.34, 0.2, 0.3, 0.2) * H) * out(g) * (1 + (h >= 0 ? 0.25 * Math.sin(h * 9) * Math.exp(-h * 2.6) : 0)); b.sea = [level * b.R, 0.05 * Math.sin(t * 0.5), 0.35 + (h >= 0 ? 0.8 * Math.exp(-h * 2.5) : 0), 0.35];
  const A = hold(b, x, 'trident', V, o, { rim: 0.28 }), z = V.z; for (let j = 0; j < 2; j++) { const P: V3[] = Array.from({ length: 34 }, (_, i) => { const f = (i / 33) * clamp(g * 1.3), a = f * 9.5 - t * 1.5 + j * Math.PI, r = z * (0.13 + 0.07 * Math.sin(f * 3)) * (1 + (h >= 0 ? 0.5 * Math.exp(-h * 4) : 0)); return along(A.m, A.at, lerp(-0.72, 0.66, f) * z, Math.cos(a) * r, Math.sin(a) * r); }); b.stream(P, { wide: (f) => z * 0.052 * (0.5 + 0.7 * Math.sin(f * 2.8)), k: k * 0.95, fade: (f) => clamp(f * 7) * clamp((1 - f) * 7), seed: j, len: 4 }); }
  // 手里那张卡：两股水绕着卡边慢慢游
  if (V.as === 'card') { const { f, u } = V, X = (f.l + f.r) / 2, Y = (f.t + f.d) / 2, w = (f.r - f.l) / 2 + 0.15 * u, l = (f.t - f.d) / 2 + 0.13 * u; for (let j = 0; j < 2; j++) b.stream(Array.from({ length: 40 }, (_, i) => { const a = (i / 39) * 2.1 * clamp(g * 1.2) + t * 0.5 + j * Math.PI, c = Math.cos(a), d = Math.sin(a), e = 1 / (Math.abs(c) ** 3.4 + Math.abs(d) ** 3.4) ** (1 / 3.4), o = 1 + 0.05 * Math.sin(a * 5 - t * 2 + j); return [X + c * e * w * o, Y + d * e * l * o, 0.1] as V3; }), { wide: (y) => u * 0.075 * (0.35 + 0.8 * Math.sin(y * 2.9)), k: k * 0.95, fade: (y) => clamp(y * 5) * clamp((1 - y) * 6), seed: j + 4, len: 4 }); }
  const D = Array.from({ length: N(b, 9) }, (_, i) => { const r = (j: number) => b.r(i, 341 + j), a = t * (0.12 + 0.1 * r(0)) + r(1) * TAU; return { at: [V.at[0] + Math.cos(a) * z * (0.45 + 0.35 * r(2)), V.at[1] + z * (0.55 * (r(3) * 2 - 1)) + 0.05 * Math.sin(t * 1.1 + i), 0.25 * r(4)] as V3, size: z * (0.012 + 0.032 * r(5) ** 2), k: k * g, long: 1 + 0.12 * Math.sin(t * 3 + i) }; });
  if (h >= 0 && h < 1.3) for (let i = 0; i < N(b, 22); i++) { const r = (j: number) => b.r(i, 351 + j), a = r(0) * TAU, v = (0.6 + 1.8 * r(1)) * z, e = 1 - Math.exp(-h * 2.4); D.push({ at: [A.tip[0] + Math.cos(a) * v * e * 0.5, A.tip[1] + Math.sin(a) * v * e * 0.5 - 1.6 * h * h, 0.3 * r(2)], size: z * (0.01 + 0.03 * r(3) ** 2), k: k * (1 - seg(h, 0.8, 1.3)), long: 1.3 }); } b.drops(D);
};
/** 冰：冰晶从四角顶出来，霜花沿着边长；手指按过的地方化开，过一会儿又长回来 */
function rime(b: Scene, at: V3, a0: number, z: number, g: number, id: number, thaw: (x: number, y: number) => number): Line[] {
  const L: Line[] = [], arm_ = (p: V3, a: number, l: number, k: number, lv: number, id2: number) => {
    if (l < 0.035) return; const n = 9, P: V3[] = []; for (let i = 0; i <= n; i++) { const f = i / n; P.push([p[0] + Math.cos(a) * l * f, p[1] + Math.sin(a) * l * f, 0]); }
    const m = P[n >> 1], v = k * thaw(m[0], m[1]); if (v > 0.03) L.push({ p: P, k: v, w: lv ? 0.018 : 0.026, fade: (f) => 1 - 0.65 * f });
    if (lv < 2) for (let i = 1; i < (lv ? 4 : 7); i++) { const f = i / (lv ? 4.4 : 7.4), c = P[Math.min(n, Math.round(f * n))]; for (const s of [-1, 1]) arm_(c, a + s * 1.047, l * (lv ? 0.3 : 0.42) * (1 - f * 0.75) * (0.7 + 0.5 * b.r(id2 * 9 + i * 2 + s, 35)), k * 0.72, lv + 1, id2 * 3 + i); }
  };
  for (let i = -1; i <= 1; i++) arm_(at, a0 + i * 0.56, z * (i ? 0.72 : 1) * g * (0.85 + 0.3 * b.r(id + i + 1, 36)), i ? 0.75 : 1, 0, id * 5 + i + 2); return L;
}
const lattice: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, { f, q } = V, t = b.t; b.A = [0.5, 0.82, 1]; b.W = [0.9, 0.97, 1]; b.key = [1, 1.1, 1.22]; b.edge = [0.42, 0.72, 1.15];
  const thaw = (X: number, Y: number) => { let v = 1; for (const p of b.touch) v = Math.min(v, 1 - (1 - io(clamp((p.s - 0.25) / 0.85))) * clamp(1.5 - Math.hypot(X - p.x, Y - p.y) / 0.42)); return v; }, u = V.as === 'card' ? 1 : -1, z = by(V, 1.0, 0.62, 0.86, 0.5 * V.u), w = V.as === 'wide' ? 1.5 : f.r - f.l;
  const at: [V3, number][] = [[[f.r, f.t, 0], 0.785], [[f.l, f.d, 0], -2.356], [[f.r, f.d, 0], -0.785], [[f.l, f.t, 0], 2.356]], use = V.as === 'wide' ? [0, 2] : [0, 1, 2, 3], L: Line[] = [], C: Solid[] = [];
  for (const i of use) { const [p, a] = at[i], d = u > 0 ? a : a + Math.PI; if (u < 0) L.push(...rime(b, [p[0], p[1], 0], d, Math.min(1.1, w * 0.6), out(clamp(g * 1.2 - 0.1 * i)) * (0.9 + 0.1 * Math.sin(t * 0.35 + i)), 3 + i * 4, thaw)); if (u < 0 && (V.as === 'poster' ? i === 1 || i === 2 : i > 1 && V.as === 'tile')) { C.push(...cluster(b, [p[0], p[1] - 0.05, 0.05], clamp(g * 1.4) * thaw(p[0], p[1]), { n: 5, size: z * 0.62, dir: d, cone: 1.5, seed: i + 3, toward: 0.5 })); continue; } C.push(...cluster(b, [p[0] - (u > 0 ? Math.cos(a) * 0.12 : 0), p[1] - (u > 0 ? Math.sin(a) * 0.12 : 0), -0.05], clamp(g * 1.4 - 0.08 * i) * thaw(p[0], p[1]), { n: u > 0 ? 8 : 5, size: z * (i % 2 ? 0.8 : 1) * (1 + (h >= 0 ? 0.18 * Math.sin(h * 14) * Math.exp(-h * 5) : 0)), dir: d, cone: u > 0 ? 2.7 : 1.5, seed: i, toward: 0.5 })); }
  if (u > 0) for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, y = lerp(f.d + 0.35, f.t - 0.4, (i >> 1) / 2 + 0.1 * b.r(i, 361)); C.push(...cluster(b, [sd > 0 ? f.r - 0.05 : f.l + 0.05, y, -0.05], clamp(g * 1.5 - 0.1 * i), { n: 3, size: 0.17 * V.u, dir: sd > 0 ? 0 : Math.PI, cone: 1.5, seed: i + 9 })); }
  b.web(L, { k: 0.75 * k, len: 1.6 }); hold(b, x, 'kunai', V, o, { rim: 0.28, met: 0.8, em: 0.08 }); b.solids(C, { k, spin: 0.5 * Math.sin(t * 0.4) });
  b.bits({ n: N(b, 40), way: 'fall', at: [(q.l + q.r) / 2, (q.t + q.d) / 2, 0.2], box: [(q.r - q.l) / 2, (q.t - q.d) / 2, 0.4], dir: [0.15, -1, 0], v: [0.05, 0.18], spr: 'snow', size: [0.016, 0.05], br: 1.0 * k, tw: 0.7 });
  if (h >= 0) burst(b, ['ice0', 'ice1', 'ice2', 'ice3'], h, { n: N(b, 16), at: [V.at[0], V.at[1], 0.2], box: [0.3, 0.3, 0.1], v: [0.8, 3], size: [0.03, 0.12], mat: 'ice', c: () => [0.65, 0.88, 1], grav: 3.2, life: 1.2, toward: 1.2, seed: 7 });
};
/** 火：两把枪架着，枪口还是烫的；底下一排小火苗，火星往上飘。戳一下，两把轮着开 */
const chainfire: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, HOT: V3 = [1, 0.86, 0.6], RED: V3 = [1, 0.22, 0.07], ORG: V3 = [1, 0.5, 0.14], e = back(clamp(g * 1.3)); b.A = RED; b.B = ORG; b.W = HOT; b.key = [1.15, 0.98, 0.9]; b.edge = [1.2, 0.42, 0.16];
  const base = V.as === 'card' ? f.d - 0.44 * V.u : q.d - 0.02; b.glow((V.f.l + V.f.r) / 2, base, by(V, 2.4, 1.3, 1.9, 1.5), 0.4 * k * g, RED); if (V.as === 'wide') { b.puffs('fire', Array.from({ length: 4 }, (_, i) => ({ at: [1.35 - i * 0.62, q.d + 0.24, -0.2] as V3, size: 0.42 + 0.14 * b.r(i, 371), wide: 1.35, f: t * 24 + i * 13, flip: i % 2 > 0, k: 0.9 - 0.18 * i, seed: i, heat: 0.55 })), { k: k * g, a: RED, b: ORG, w: HOT }); } else wall(b, base, by(V, 0.4, 0.3, 0.38, 0.46 * V.u), 0.95 * k * g, by(V, 4, 3, 6, 6), V.as === 'card' ? 0.86 : 1);
  // 火舌顺着卡的两边往上舔
  if (V.as === 'card') b.puffs('fire', Array.from({ length: 6 }, (_, i) => { const u = (i >> 1) / 3, z = (0.34 - 0.07 * u) * V.u; return { at: [i % 2 ? f.r - 0.02 : f.l + 0.02, lerp(f.d + 0.1, f.t - 0.5, u) + 0.05 * Math.sin(t * 1.3 + i), -0.1] as V3, size: z, wide: 1.2, f: t * 25 + i * 17, flip: i % 2 > 0, k: 0.85 - 0.45 * u, seed: i + 5, heat: 0.6 }; }), { k: k * g, a: RED, b: ORG, w: HOT });
  const [n, s0] = every(b, 6.2), G = by<[V3, number][]>(V, [[[-0.42, 0.18, 0], 1.18], [[0.62, -0.28, 0.12], 1.02]], [[[-0.42, -0.12, 0], 0.42], [[0.5, -0.12, 0.05], -0.42]], [[[-1.02, -0.02, 0], 0.5], [[1.06, -0.02, 0.05], -0.5]], [[[f.l + 0.12 * V.u, f.t - 0.08 * V.u, 0], 0.34], [[f.r - 0.12 * V.u, f.t - 0.08 * V.u, 0.05], -0.34]]), z = by(V, 1.0, 0.92, 1.12, 0.72 * V.u);
  G.forEach(([p, a], i) => { const s = h >= 0 ? h - i * 0.16 : n % 2 === i ? s0 - 2 : -1, r = s > 0 ? Math.exp(-s * 7) * Math.min(1, s * 40) : 0, an = a * (1 + 0.04 * Math.sin(t * 0.8 + i)) + 0.12 * r * (i ? -1 : 1), M = gun(b, x, i as 0 | 1, { at: [p[0] + Math.sin(an) * 0.1 * r, p[1] - Math.cos(an) * 0.1 * r + 0.02 * Math.sin(t * 1.1 + i * 2) - 0.4 * (1 - e), p[2]], size: z, ang: an, ry: (i ? -0.25 : 0.25) + 0.16 * Math.sin(t * 0.6 + i), k: k * clamp(g * 1.6), sweep: -1.4 + 2.9 * seg(s0, 0.2 + i * 0.3, 1.5 + i * 0.3), shadow: [0.05, -0.08, 0.4], halo: 0.1 }), c = flat(M);
    b.glow(c[0], c[1], 0.34 * z, (0.28 + 0.12 * Math.sin(t * 5 + i)) * k * g, RED); if (s > 0 && s < 0.6 && (h >= 0 || V.as !== 'card')) { b.puffs('muzzle', [{ at: [M[0] - Math.sin(an) * 0.36 * z, M[1] + Math.cos(an) * 0.36 * z, M[2] + 0.05], size: 0.34 * z, rot: an + Math.PI / 2, f: s * 46, k: 1, heat: 0.9 }], { k, a: RED, b: ORG, w: HOT }).star(c[0], c[1], 0.4 * z, 2 * Math.exp(-s * 16) * k, HOT).bits({ n: N(b, 70), age: s, life: 0.6, at: M, dir: [-Math.sin(an), Math.cos(an), 0.3], cone: 0.5, v: [0.8, 4], drag: 2.4, grav: 1.6, size: [0.005, 0.016], long: 1.8, br: 2.2 * k, c: [HOT, ORG, RED], seed: i }); } });
  b.bits({ n: N(b, 60), life: 2.6, box: [(q.r - q.l) / 2, 0.1, 0.3], at: [(q.l + q.r) / 2, base, 0.1], dir: [0, 1, 0.1], cone: 0.5, v: [0.12, 0.8], grav: -0.2, turb: 0.35, size: [0.005, 0.018], br: 1.6 * k * g, tw: 0.8, spr: 'ember', c: [HOT, ORG, RED] });
};
/** 金：小臂竖着，三条爪刃就亮在外头；隔一会儿收回骨头里，又「锵」一声弹出来 */
const forge: Idle = (b, _x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, [n, s0] = every(b, 7.4), s = h >= 0 ? h : s0 - 3.2, shut = h >= 0 ? hump(h, -0.01, 0.06, 0.16) : seg(s0, 2.4, 2.8) * (1 - seg(s0, 3.18, 3.24)), RIM: V3 = [0.55, 0.78, 1.2], PALE: V3 = [1, 0.95, 0.82], MOLT: V3 = [1, 0.5, 0.12]; b.A = RIM; b.W = [1, 1, 1]; b.key = [1.15, 1.18, 1.25]; b.edge = RIM;
  const e = out(clamp(g * 1.3)), [at, z, rz, ry] = by<[V3, number, number, number]>(V, [[0.42, -0.3, 0], 0.98, 1.12, 0.35], [[0.36, -0.62, -0.1], 0.72, -0.24, 0.35], [[1.0, -0.86, -0.1], 0.96, -0.3, 0.35], [[f.r - 0.36 * V.u, f.t - 0.62 * V.u, -0.1], 0.74 * V.u, -0.16, 0.3]), P: ArmPose = { at: [at[0], at[1] + 0.02 * Math.sin(t * 1.2) - 0.8 * (1 - e), at[2]], size: z, rx: 0.04 * Math.sin(t * 0.8), ry: ry + 0.12 * Math.sin(t * 0.5), rz: rz + 0.02 * Math.sin(t * 0.9), claw: g < 0.7 ? 0 : (1 - shut) * back(clamp((g - 0.7) * 4)), blade: g < 0.8 ? 0 : (1 - 0.0 * shut) * back(clamp((g - 0.8) * 5)), scan: 1.02 * clamp(g * 1.3), bone: 0.16 + 0.3 * (s > 0 ? Math.exp(-s * 4) : 0) + 0.3 * shut, spin: -0.6 + 1.6 * mod(t * 0.07), k, lit: 0.42 };
  b.glow(at[0], at[1] + z, 1.2 * z, 0.16 * k * g, RIM); if (V.as === 'card') { const Q: ArmPose = { ...P, at: [f.l + 0.36 * V.u, f.d + 0.62 * V.u - 0.02 * Math.sin(t * 1.1) + 0.8 * (1 - e), -0.1], rz: Math.PI - 0.12, ry: -(P.ry || 0) }; limb(b, Q); }
  limb(b, P); if (s > 0 && s < 1 && g > 0.9) for (let i = 0; i < 3; i++) { const a = onArm(P, -0.25 + i * 0.22, 0.46), c = flat(onArm(P, -0.36 + i * 0.42, 1.78 + 0.22 * (i === 1 ? 1 : 0))), v = flat(a), d = onArm(P, -0.25 + i * 0.22, 1.4); b.bits({ n: N(b, 46), age: s, life: 0.6, at: a, dir: [d[0] - a[0], d[1] - a[1], 0.4], cone: 0.5, v: [0.6, 3.4], drag: 3, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4 * k, c: [PALE, MOLT, MOLT], seed: i }).star(v[0], v[1], 0.2 * z, 1.5 * k * Math.exp(-s * 14), PALE).star(c[0], c[1], 0.26 * z, 2 * k * Math.exp(-Math.max(0, s - 0.05 - i * 0.04) * 7) * clamp((s - 0.03) * 25), [1, 1, 1]); } void n; void q;
};
/** 土：刀盘像一弯月亮悬着，慢慢地转；碎石绕着它浮，一拍一拍地跳 */
const stomp: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, [n, s] = every(b, 0.92), hard = n % 4 === 0 ? 1 : 0.5, jump = 0.05 * hard * Math.max(0, Math.sin(clamp(s / 0.3) * Math.PI)) + (h >= 0 ? 0.18 * Math.sin(clamp(h / 0.45) * Math.PI) : 0), spin = h >= 0 ? TAU * io(clamp(h / 0.9)) : 0; b.A = [0.93, 0.66, 0.24]; b.W = [1, 0.86, 0.52]; b.key = [1.28, 1.08, 0.8]; b.edge = [1.1, 0.66, 0.28];
  const e = back(clamp(g * 1.2)), [at, z, rz] = by<[V3, number, number]>(V, [[0.2, -0.02, 0], 1.5, 0.42], [[0.0, 0.1, -0.2], 1.12, 0.62], [[0.0, 0.12, -0.2], 1.62, 0.5], [[f.r - 0.4 * V.u, f.t - 0.32 * V.u, -0.2], 1.0 * V.u, -0.72]), low = V.as === 'card' ? f.d - 0.1 : q.d;
  b.glow(at[0], at[1], z * 1.2, 0.26 * k * g, [1, 0.62, 0.24]); if (h >= 0) dirt(b, h, { at: [(f.l + f.r) / 2, low, 0.2], n: N(b, 8), wide: by(V, 1.2, 0.8, 1.3, 0.8), v: 0.4, size: 0.4, life: 1.2, up: 0.15, k: 0.8 * k, seed: 2 });
  saw(b, x, { at: [at[0], at[1] + 0.5 * jump - 0.5 * (1 - e), at[2]], size: z, rx: -0.1, ry: 0.22 * Math.sin(t * 0.5), rz: rz + 0.12 * Math.sin(t * 0.4) - spin - (1 - e) * 2, fast: h >= 0 ? 0.6 * hump(h, 0, 0.3, 0.8) : 0, k: k * clamp(g * 1.6), sweep: -1.4 + 2.9 * seg(every(b, 5.6)[1], 0.3, 1.5), shadow: [0.06, -0.09, 0.4] });
  const R: Solid[] = Array.from({ length: N(b, V.as === 'wide' ? 9 : 13) }, (_, i) => { const r = (j: number) => b.r(i, 381 + j), a = t * 0.1 * (1 + r(0)) + i * 2.4, u = by(V, 1.35, 0.98, 1.4, 0.96 * V.u) * (0.72 + 0.4 * r(1)), y = V.as === 'card' ? (i % 2 ? f.t + (0.12 + 0.5 * r(2)) * V.u : f.d - (0.12 + 0.4 * r(2)) * V.u) : at[1] + Math.sin(a) * u * 0.8; return { id: (['rock0', 'rock1', 'rock2', 'rock3'] as const)[i % 4], at: [at[0] * (V.as === 'card' ? 0 : 1) + Math.cos(a) * u, y + jump * (0.6 + r(3)) + 0.03 * Math.sin(t + i), 0.1 + 0.3 * Math.sin(a)] as V3, size: (0.035 + 0.11 * r(4) ** 2) * e * V.u, rot: [0.6 * Math.sin(t * 0.6 + i), 0.6 * Math.cos(t * 0.5 + i), r(5) * 6 + t * 0.2] as V3, mat: 'rock' as const, c: ([[0.62, 0.52, 0.42], [0.48, 0.4, 0.33], [0.7, 0.57, 0.42]] as V3[])[i % 3], k, seed: r(6) * 9 }; }); b.solids(R.sort((u, v) => u.at[2] - v.at[2]), { shadow: [0.04, -0.06, 0.35] });
  b.bits({ n: N(b, 40), age: s, life: 0.85, at: [(f.l + f.r) / 2, low, 0.1], box: [(V.as === 'wide' ? 1.6 : (f.r - f.l) / 2), 0.02, 0.1], dir: [0, 1, 0.1], cone: 0.4, v: [0.3, 1.4 * hard], drag: 1.6, grav: 2.4, size: [0.005, 0.018], br: 1.1 * k * g, c: [[1, 0.88, 0.6], b.A, [0.5, 0.33, 0.14]], seed: n % 31 });
};
/** 风：弓斜倚着。平时几乎没有风，隔一会儿来一阵，带着一两根羽毛过去，弦跟着轻轻一响 */
const vacuum: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q } = V, [n, s] = every(b, 5.6), W = Math.min(q.r - q.l, 5), l = q.r - W, H = q.t - q.d, AIR: V3 = [0.5, 0.95, 0.84]; b.A = AIR; b.B = [0.1, 0.5, 0.48]; b.W = [0.93, 1, 0.98]; b.key = [1, 1.16, 1.14]; b.edge = [0.45, 0.95, 0.88];
  const hum = h >= 0 ? (h < 0.35 ? 0 : Math.exp(-(h - 0.35) * 5) * Math.sin((h - 0.35) * 60)) : 0.35 * Math.exp(-Math.max(0, s - 0.9) * 4) * Math.sin(Math.max(0, s - 0.9) * 50), pull = h >= 0 ? io(clamp(h / 0.33)) * +(h < 0.35) : 0, z = by(V, 1.85, 1.35, 1.7, V.z), e = clamp(g * 1.5);
  bow(b, x, { at: [V.at[0] + by(V, 0.15, 0.1, 0.08, 0), V.at[1] + 0.03 * Math.sin(t * 1.1) - 0.3 * (1 - back(e)), V.at[2]], size: z, rz: by(V, -1.02, -0.42, -0.8, -0.24) + 0.03 * Math.sin(t * 0.7), ry: 0.3 * Math.sin(t * 0.5), pull, shake: hum, k: k * e, dis: 1 - e, sweep: -1.4 + 2.9 * seg(s, 0.3, 1.5) });
  // 一阵风：几道长长的弧，绕过兵器走
  const gust = (u0: number, seed: number, kk: number) => { for (let i = 0; i < 6; i++) { const e = (u0 - i * 0.08) / 1.25; if (e <= 0 || e >= 1) continue; const y = q.t - H * (0.12 + 0.78 * b.r((seed + i) % 997, 38)), bow_ = 0.3 * (b.r(i + seed, 39) - 0.5) * H, P = (f: number): V3 => [l + W * f, y + bow_ * Math.sin(clamp(f) * Math.PI) + 0.03 * Math.sin(f * 9 + i), 0.15]; b.band(Array.from({ length: 14 }, (_, j) => P(e * 1.5 - 0.45 * (1 - j / 13))), { wide: (f) => (0.018 + 0.05 * b.r(i + seed, 40)) * f, mat: i % 3 ? 0 : 6, k: k * g * kk * Math.sin(e * Math.PI), fade: (f) => f * (2 - f) * clamp((1 - f) * 8 + 0.2), a: AIR, b: b.B }); } }; gust(s - 0.25, n * 7, 0.75); if (h >= 0) gust((h - 0.35) * 1.5, 41, 1.1);
  const F: Solid[] = []; for (let i = 0; i < 2; i++) { const e = (s - 0.35 - i * 0.24) / 2.3; if (e <= 0 || e >= 1) continue; const r = b.r((n * 5 + i) % 997, 40), tw = s * 3.4 + i * 2; F.push({ id: 'feather', at: [l + W * out(e) * 1.12, q.t - H * (0.2 + 0.45 * r) - 0.16 * H * e + 0.07 * Math.sin(tw), 0.35], size: by(V, 0.3, 0.17, 0.2, 0.15), rot: [0.6 * Math.sin(tw), 0.6 * Math.cos(tw * 0.8), 1.3 + 0.6 * Math.sin(tw)], mat: 'feather', c: [0.8, 0.98, 0.95], k: k * g * clamp((1 - e) * 4), seed: i }); } b.solids(F, { shadow: [0.05, -0.08, 0.3] }); if (h > 0.35) plumes(b, N(b, 7), (h - 0.35) * 1.6 + 0.4, { from: [V.at[0], V.at[1] + 0.7, 0.4], wide: 1, size: [0.08, 0.16], v: 0.6, k: k * (1 - seg(h, 0.9, 1.35)), seed: 5 });
};
/** 草：镰刀靠着，一根藤顺着边往上攀，每翻开 TA 一次就多一片叶子；叶子满了开花 */
const overgrow: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, out_ = V.as === 'card', m = out_ ? -0.05 : 0.07, f = V.as === 'wide' ? { ...V.f, l: V.f.r - 3.4 } : V.f, W = f.r - f.l - 2 * m, H = f.t - f.d - 2 * m, th = by(V, 0.055, 0.04, 0.045, 0.042 * V.u); b.A = [0.4, 0.85, 0.3]; b.W = [0.92, 1, 0.76]; b.key = [1.1, 1.12, 0.92]; b.edge = [0.5, 0.9, 0.4]; b.sun = [-0.5, 0.85, 0.7];
  hold(b, x, 'scythe', V, o);
  // 两根藤：一根从左下角往上、再顺着顶边走；一根从右下角往上
  const step = by(V, 0.24, 0.2, 0.2, 0.17 * V.u), P = (id: number, s: number): V3 => { const w = 0.045 * Math.sin(s * 5.5 + id * 2) + 0.012 * Math.sin(t * 0.9 + s * 2), R = 0.16; let X: number, Y: number; if (V.as === 'wide') { X = f.r + 0.1 - s; Y = (id ? f.t - m : f.d + m) + (id ? -1 : 1) * w; return [X, Y, 0.05]; } if (s < H - R) { X = m + w; Y = f.d + m + s; } else { const u = s - (H - R); if (u < R * 1.57) { const a = u / R; X = m + R - Math.cos(a) * R + w * 0.6; Y = f.t - m - R + Math.sin(a) * R; } else { X = m + R + (u - R * 1.57); Y = f.t - m + w; } } return [id ? f.r - X : f.l + X, Y, 0.05]; };
  const many = 6 + (x.leaf || 0), S: Solid[] = [], shake = h >= 0 ? Math.sin(h * 16) * Math.exp(-h * 3.5) : 0; for (let id = 0; id < 2; id++) { const far = V.as === 'wide' ? 3.1 : id ? H * 0.72 : H + W * 0.72, max = Math.floor(far / step), n = Math.min(max, Math.ceil(many * (id ? 0.6 : 1))), len = Math.min(far, (n + 1.6) * step) * out(g); if (len < 0.1) continue; const M = Math.max(10, Math.round(len * 11)), Q = Array.from({ length: M + 1 }, (_, i) => P(id, (i / M) * len)); vine(b, Q, (u) => th * (1 - 0.72 * u), { k, seed: id, young: 0.35, lit: 1.05 }); vine(b, Q.map((p, i): V3 => { const a = i * 0.95 + id; return [p[0] + Math.cos(a) * th * 1.1, p[1] + Math.sin(a) * th * 0.7, p[2] + 0.04]; }), (u) => th * 0.34 * (1 - u ** 4), { k, seed: id + 5, young: 0.9 });
    for (let i = 0; i < n; i++) { const s = 0.1 + i * step; if (s > len) break; const a = P(id, s), c = P(id, s + 0.05), d = Math.atan2(c[1] - a[1], c[0] - a[0]), sd = i % 2 ? 1 : -1, e = back(clamp((len - s) * 4)); S.push(leaf(b, i + id * 30, a, d + sd * (0.95 + 0.14 * Math.sin(t * 1.3 + i) + 0.3 * shake), step * (0.72 + 0.35 * b.r(i + id * 30, 107)), e, { k })); }
    const more = Math.min(4, Math.floor(Math.max(0, many * (id ? 0.6 : 1) - max) / 2) + (id ? 0 : 1)); for (let i = 0; i < more; i++) { const p = P(id, len * (0.94 - 0.24 * i)), e = back(clamp(g * 1.6 - 0.6)); S.push({ id: 'flower', at: [p[0], p[1], 0.12], size: step * (0.62 + 0.1 * Math.sin(t + i)) * e, rot: [0.25 * Math.sin(t * 0.9 + i), 0.25 * Math.cos(t * 0.8 + i), i * 1.7], mat: 'petal', c: i % 2 ? [1, 0.74, 0.84] : [1, 0.96, 0.86], k, seed: i }); } }
  b.solids(S, { shadow: [0.03, -0.05, 0.4], spin: 0.3 * Math.sin(t * 0.4) }); if (h >= 0) burst(b, ['leaf0', 'leaf1', 'leaf2'], h, { n: N(b, 16), at: [V.at[0], V.at[1] + 0.2, 0.3], box: [0.5, 0.5, 0.1], v: [0.4, 2], size: [0.05, 0.13], mat: 'leaf', c: (i) => (i % 2 ? [0.3, 0.66, 0.1] : [0.42, 0.8, 0.14]), grav: 1.2, drag: 2, life: 1.3, seed: 9, spin: 3 });
  b.bits({ n: N(b, 26), way: 'fall', at: [(V.q.l + V.q.r) / 2, 0, 0.2], box: [(V.q.r - V.q.l) / 2, (V.q.t - V.q.d) / 2, 0.3], dir: [0.1, 1, 0], v: [0.03, 0.12], size: [0.007, 0.02], br: 1.0 * k, tw: 0.9, c: [[0.95, 1, 0.7], [0.6, 0.95, 0.4], [0.4, 0.8, 0.3]] });
};
/** 黑剑：剑悬着，身边隔一会儿被划开一道小口，里头是黑的，两边一线冷光，又慢慢合上 */
const rift: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, { q, f } = V, slit = (X: number, Y: number, an: number, L: number, e: number, hot: number) => { if (e < 0.02) return; const c = Math.cos(an), d = Math.sin(an), P = (u: number, w: number): V3 => [X + c * u - d * w, Y + d * u + c * w, 0.05], w = (u: number) => Math.sin(u * Math.PI) ** 0.8 * L * 0.15 * e; b.band(Array.from({ length: 15 }, (_, i) => P((i / 14 - 0.5) * 2 * L * Math.min(1, e + 0.25), 0)), { wide: (u) => w(u) * 1.15, mat: 13, k, a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0 }); for (const sg of [-1, 1]) b.band(Array.from({ length: 15 }, (_, i) => P((i / 14 - 0.5) * 2 * L * Math.min(1, e + 0.25), sg * w(i / 14))), { wide: () => 0.02, mat: 0, k: k * (0.9 + 1.6 * hot) * clamp(e), a: b.A, w: b.W }); b.bits({ n: N(b, 50), way: 'gather', at: [X, Y, 0.1], life: 0.9, r: [0.3, 1.0], w: 1.6, drag: 2, size: [0.005, 0.016], long: 1.6, br: 1.4 * e * k, fin: 0.3, fout: 0.1 }); };
  const [n, s] = every(b, 6.4), e = Math.max(0, back(seg(s, 0.5, 0.72))) * (1 - inn(seg(s, 3.1, 3.5))) * g, sd = n % 2 ? 1 : -1, wide = V.as === 'wide'; slit(wide ? -0.9 - 1.2 * b.r(n % 997, 391) : sd * (V.as === 'card' ? f.r - 0.05 : q.r * 0.62), wide ? 0.1 : lerp(f.d + 0.4, f.t - 0.3, b.r(n % 997, 392)), sd * 1.1 + 1.57, by(V, 0.7, 0.42, 0.55, 0.5), e, Math.exp(-(s - 0.5) * 6)); if (h >= 0) slit(V.at[0], V.at[1], 0.62, V.z * 0.95, back(clamp(h * 7)) * (1 - inn(seg(h, 0.7, 1.1))) * 0.7, Math.exp(-h * 6));
  hold(b, x, 'sword', V, o, { em: 0.12, rim: 0.3 });
};

const LOOK: Record<Sig, Idle> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow };
/** 这张卡有没有自己的平时样子 */
export const idleOf = (x: Cast): ((b: Scene, x: Cast, o: IdleIn) => void) | null => { const s = sigOf(x), f = s ? LOOK[s] : x.arm?.id && cutOf(x, x.main)?.gap === 0.1 && x.main === 'void' ? rift : null; return f && ((b, x, o) => f(b, x, o, view(b, o.card))); };
