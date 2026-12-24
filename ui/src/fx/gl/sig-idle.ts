// 平时的样子：兵器是主角，斜插在人身后、卡后头；一人一种天气。四种摆法共用一份：
// wide 横版列表卡、tile 小卡牌、poster 档案海报、card 手里拿着的那张卡（东西从卡后头探出来）。
import { back, inn, io, mod, out, TAU } from '../kit';
import { cutOf } from '../cut';
import { sigOf, type Sig } from '../sig';
import { braid, coilAt, whip } from './act-bolt';
import { dirt, faced, saw } from './act-earth';
import { flower, levelled, wall } from './act-fire';
import { cluster, rime } from './act-ice';
import { hurl, twang, type Rope } from './lash';
import { norm, point, run, rush, swish, upon, type Key, type Pose } from './move';
import { plume, plumes, wings } from './plumage';
import { CLICK, limb, onArm, onTip, type ArmPose } from './act-metal';
import { DIGITS } from './exo';
import { bolt, bow, bowed } from './act-wind';
import { flash, tree } from './arcs';
import { FLAIR } from './flair';
import type { Cast } from './direct';
import { clamp, hump, seg, type Line, type Scene, type Solid, type V3 } from './scene';
import { along, burst, go, gun, hero, lerp, shafts } from './stage';
import { crown, drop, tube } from './water';
import { thicket } from './vines';

export type IdleIn = { k: number; /** 长出来几成 */ g: number; /** 被戳了一下，过了几秒（没有就是 -1） */ hit: number; /** 前头那张卡（像素）：中心、宽高 */ card?: number[]; /** 卡面里头那一层（不写就是卡后头、卡外头） */ face?: boolean; /** 手里的卡往右歪了多少（弧度）、拎起来多高、使劲晃过之后几秒（没有就是 -1） */ lean: number; up: number; fall: number };
export type Idle = (b: Scene, x: Cast, o: IdleIn, V: View) => void;
type Box4 = { l: number; r: number; t: number; d: number };
export type View = { /** 画的是卡面里头那一层 */ face?: boolean; as: 'wide' | 'tile' | 'poster' | 'card'; /** 画布四边 */ q: Box4; /** 东西绕着哪个框长：卡，或者画布自己 */ f: Box4; at: V3; z: number; rz: number; /** 前头是张卡的时候，按卡有多高把别的东西一起放大缩小 */ u: number };
function view(b: Scene, card?: number[], face?: boolean): View {
  const q = { l: -b.cx / b.R, r: (b.w - b.cx) / b.R, t: b.up, d: -b.down };
  if (card) { const w = card[2] / 2 / b.R, h = card[3] / 2 / b.R, X = (card[0] - b.cx) / b.R, Y = (b.cy - card[1]) / b.R, f = { l: X - w, r: X + w, t: Y + h, d: Y - h }, a = w > h * 1.5 ? 1.2 : 0.2 + 0.16 * clamp(w / h); return { as: 'card', face, q, f, at: [X, Y + 0.05, -0.1], z: w > h * 1.5 ? w * 1.12 : (h * 1.44) / Math.cos(a), rz: -a, u: Math.max(h, w * 0.5) / 1.19 }; }
  if (b.w > b.h * 1.8) return { as: 'wide', q, f: q, at: [-0.25, 0, 0], z: 1.95, rz: -1.08, u: 1 };
  if (b.w > b.h) return { as: 'poster', q, f: q, at: [0.06, -0.02, -0.1], z: 1.86, rz: -0.93, u: 1 };
  return { as: 'tile', q, f: q, at: [0.04, 0.0, -0.1], z: 1.5, rz: -0.56, u: 1 };
}
/** 每隔 every 秒来一次：第几次、过了几秒 */
const every = (b: Scene, s: number, off = 0): [number, number] => { const x = b.t / s + b.seed * 7 + off, n = Math.floor(x); return [n, (x - n) * s]; };
const by = <T,>(V: View, wide: T, tile: T, poster: T, card: T): T => ({ wide, tile, poster, card })[V.as];
/** 平时闲着的那点动静：先往深处收一口气，再往前一送，尖都快戳到你鼻子了，然后慢慢荡回来。[尖往前倾多少, 左右甩, 绕自己转, 往前送] */
const LAZY: Key[] = [[0.25, [0, 0, 0, 0]], [0.80, [-0.30, 0.09, -0.55, -0.30]], [1.06, [0.28, -0.08, 0.50, 0.30], 'whip'], [1.30, [0.22, -0.05, 0.42, 0.24]], [2.6, [0, 0, 0, 0]]];
/** 被你戳了一下：同一个动作，又快又狠 */
const JAB: Key[] = [[0, [0, 0, 0, 0]], [0.13, [-0.40, 0.15, -0.8, -0.42], 'out'], [0.27, [0.36, -0.12, 0.7, 0.55], 'whip'], [0.42, [0.30, -0.08, 0.6, 0.44]], [1.05, [0, 0, 0, 0]]];
/** 这一刻的动静。h 是戳了之后几秒，s 是这一轮过了几秒 */
const stir = (s: number, h: number): number[] => (h >= 0 ? run(h, JAB) : run(s, LAZY));
/** 兵器：柄在深处、尖冲着你斜出来，慢慢地晃；隔几秒往前一送，一道光从头扫到尾，尖上闪一下 */
function hold(b: Scene, x: Cast, kind: string, V: View, o: IdleIn, u: { em?: number; tip?: number; key?: V3; halo?: number; drift?: number; /** 尖往前倾多少（弧度） */ lean?: number; /** 正面朝哪边偏 */ roll?: number; /** 往柄那头退多少，免得尖戳出画面 */ back?: number; /** 站到哪儿去：离原来的位置多远 */ off?: V3; /** 再转正一点 */ rz?: number; /** 影子多深 */ dark?: number } = {}) {
  const { t } = b, [, s] = every(b, 5.6), h = o.hit >= 0 && o.hit < 1.4 ? o.hit : -1, e = clamp(o.g * 1.5), L0 = u.lean ?? by(V, 0.40, 0.50, 0.46, 0.44), z = V.z * by(V, 0.80, 0.84, 0.84, 0.88);
  const F = (q: number): Pose => { const w = stir(h < 0 ? s + q : s, h >= 0 ? h + q : -1), T = t + q, L = L0 + 0.09 * Math.sin(T * 0.7) + w[0], a = V.rz + (u.rz ?? 0) + 0.05 * Math.sin(T * 0.55 + 1) + w[1], d: V3 = [-Math.sin(a) * Math.cos(L), Math.cos(a) * Math.cos(L), Math.sin(L)], roll = (u.roll ?? 0) + 0.38 * Math.sin(T * 0.5) + w[2], c = (w[3] * 0.5 - (u.back ?? by(V, 0.02, 0.05, 0.08, 0.17))) * z; return { at: [V.at[0] + (u.off?.[0] ?? 0) + d[0] * c, V.at[1] + (u.off?.[1] ?? 0) + (u.drift ?? 0.03) * Math.sin(T * 1.2) + d[1] * c - 0.5 * (1 - back(e)), V.at[2] + (u.off?.[2] ?? 0) + d[2] * c - 1.2 * (1 - out(e))], d, roll, size: z, m: point(d, roll) }; }, n = F(0);
  hero(b, x, kind, { size: z, m: n.m, at: n.at, ...(h >= 0 ? swish(b, F, 0, 0.022, 1) : {}), k: o.k * clamp(e * 1.6), dis: e < 1 ? 1 - e : undefined, sweep: h >= 0 ? -1.4 + 2.9 * seg(h, 0.1, 0.5) : -1.4 + 2.9 * seg(s, 0.7, 1.7), flash: h >= 0 ? 0.35 * Math.exp(-Math.abs(h - 0.26) * 9) : 0, em: u.em, key: u.key, halo: u.halo ?? 0.16, shadow: [0.06, -0.09, u.dark ?? 0.4] });
  const tip = upon(n, z * (u.tip ?? 0.96)), f = b.see(tip), g = h >= 0 ? hump(h, 0.2, 0.28, 0.8) * 1.6 : hump(s, 0.98, 1.12, 2.0); if (g > 0.02) b.star(f[0], f[1], 0.18 * z ** 0.5 * Math.min(1.8, f[2]), 1.5 * g * o.k, b.W); if (h >= 0) rush(b, 0.45 * o.k * hump(h, 0.16, 0.28, 0.7), { v: 9, r: [0.3, 1.7], n: 22, c: b.W, w: 0.010 });
  return { m: n.m, at: n.at, tip, z };
}
const N = (b: Scene, n: number) => Math.max(1, Math.round(n * Math.min(1, 0.5 + 0.5 * b.dense)));

/** 雷：鞭子一圈圈松松地盘着，电芯一节一节地走；静电隔一会儿在两个角之间跳一下 */
const circuit: Idle = (b, x, o, V) => {
  const { k, g } = o, { f } = V, h = o.hit, t = b.t, GOLD: V3 = [1, 0.66, 0.2], PALE: V3 = [1, 0.95, 0.8]; b.A = [0.66, 0.38, 1]; b.key = [1.24, 1.14, 1.02]; b.edge = [0.36, 0.21, 0.62];
  if (x.arm?.kind === 'whip' || x.arm?.id) {
    const [z, S, tip, ang] = by<[number, number, V3, number]>(V, [0.86, 0.9, [0.7, -0.2, 0.2], 0.62], [0.62, 0.8, [0.6, -0.62, 0.1], 0.3], [0.72, 1.08, [1.22, -0.5, 0.05], 0.3], [0.6 * V.u, 1.06 * V.u, [f.r + 0.02, f.d + 0.1 * V.u, 0.1], 0.2]), hot = 0.32 + 0.2 * Math.sin(t * 1.1) ** 2 + (h >= 0 ? 0.9 * Math.exp(-h * 3) : 0), o0 = coilAt(0), q = back(clamp(g)), w = (u: number, a: number) => 0.02 * Math.sin(t * 1.3 + u * 11 + a);
    const rope = V.as === 'wide' ? (u: number): V3 => [tip[0] - 0.5 * u - 3.7 * u ** 1.25 + 0.42 * Math.sin(u * 13.5), tip[1] + 0.35 * u * 2 * Math.exp(-u * 3) + 0.74 * Math.sin(u * 13.5 + 0.35 * Math.sin(t * 0.8)) * Math.min(1, u * 5) * (1 - 0.35 * u), 0.05 + 0.2 * Math.cos(u * 13.5)] : (u: number): V3 => { const c = coilAt(u); return [tip[0] + (c[0] - o0[0]) * S * q + w(u, 0), tip[1] + (c[1] - o0[1]) * S * q + w(u, 2), tip[2] - 0.15 + c[2] * 0.4]; };
    // 柄尾巴凑在你眼前，柄口往里指；戳一下，鞭子收到背后，再冲着你手指的地方抽过来
    const a0 = ang + 0.05 * Math.sin(t * 0.9), w_ = h >= 0 ? io(clamp(h / 0.14)) * (1 - seg(h, 0.14, 0.24)) : 0, T: V3 = b.touch[0] ? [b.touch[0].x * 0.8, b.touch[0].y * 0.8, 0.45] : [-0.1, 0.15, 0.8], s1 = h - 0.24, d = norm([-Math.sin(a0) * 0.86 + 0.5 * w_, Math.cos(a0) * 0.86, -0.50 + 0.6 * w_ + (s1 > 0 ? 1.0 * Math.exp(-s1 * 3) : 0)]), H: V3 = [tip[0], tip[1], tip[2] + 0.12], up: V3 = [0.5, 0.8, 0.1], rest: Rope = V.as === 'wide' ? rope : (u) => { const p = rope(u); return [p[0], p[1], p[2] + 0.12 + coilAt(u)[2] * 1.2]; }, bh: Rope = (u) => [H[0] + 0.5 * u - 0.9 * u * u * (1 - u), H[1] + 1.2 * Math.sin(u * 1.9) * (0.4 + 0.6 * u), H[2] - 1.3 * u];
    const R: Rope = h < 0 || h > 1.25 ? rest : s1 > 0 ? braid(twang(H, T, s1, up, 0.22), rest, io(seg(s1, 0.35, 0.95))) : h > 0.14 ? braid(bh, hurl(H, T, inn(clamp((h - 0.14) / 0.10)), up, 0.7), io(clamp((h - 0.14) / 0.05))) : braid(rest, bh, io(clamp(h / 0.14)));
    whip(b, { tip: H, ang: a0, d, roll: 0.35 + 0.2 * Math.sin(t * 0.5), size: z, rope: R, len: clamp(g * 1.1), hot, k, thick: by(V, 2.1, 1.7, 1.5, 1.7), wall: V.as === 'card' ? undefined : -0.3, spin: 0.3 * Math.sin(t * 0.5) });
    if (s1 > 0 && s1 < 0.9) { const c = b.see(T), G: Line[] = []; for (let i = 0; i < 6; i++) { const q = i * 1.05 + 0.2, l = 0.35 + 0.4 * b.r(i, 211); G.push(...tree(b, T, [T[0] + Math.cos(q) * l, T[1] + Math.sin(q) * l, 0.2], 300 + i, { g: s1 / 0.04, k: 1.3 * flash(s1, i), fork: 3, w: 0.03 })); } b.web(G, { k, a: GOLD, b: [0.7, 0.42, 1], w: PALE, over: true }).star(c[0], c[1], 0.5, 2.2 * k * Math.exp(-s1 * 12), PALE).bits({ n: 60, age: s1, life: 0.7, at: T, v: [0.4, 2.2], drag: 2.6, grav: 1.4, size: [0.004, 0.012], long: 1.7, br: 2.2 * k, c: [PALE, GOLD, [0.7, 0.42, 1]], seed: 8 }); }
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
  wings(b, { at, size: z, open: io(clamp(g * 1.2)) * (open + 0.05 * Math.sin(t * 0.8) + 0.12 * p), lift: lift + 0.07 * Math.sin(t * 0.8) + 0.30 * p, curl: 0.42 + 0.10 * Math.sin(t * 0.8 - 0.9) + 0.30 * p, k: 0.96 * k, lit: 1 + 0.35 * p });
  /* 锏立在人旁边，整根都看得见 */ hold(b, x, 'mace', V, o, { em: 1.2, lean: by(V, 0.40, 0.26, 0.26, 0.24), rz: by(V, 0, 0.30, 0.55, 0.20), off: by<V3>(V, [0, 0, 0], [0.42, 0.0, 0.42], [1.02, 0.10, 0.50], [0.70 * V.u, 0.02 * V.u, 0.40]), key: [1.0, 1.02, 1.08], halo: 0.04, dark: 0.85 });
  const [n, s] = every(b, 6.5); plumes(b, 1, s + 0.7, { from: [(b.r(n % 997, 34) - 0.5) * 1.2, V.q.t + 0.1, 0.35], wide: 0.2, size: [0.13, 0.17], v: 0.5, k: k * (1 - seg(s, 4.4, 5.6)), seed: n % 97 }); if (h >= 0) plumes(b, N(b, 9), h * 1.6 + 0.5, { from: [at[0], at[1] + 1.0, 0.4], wide: 0.9, size: [0.09, 0.17], v: 0.7, k: k * (1 - seg(h, 0.8, 1.3)), seed: 3 });
  b.bits({ n: N(b, 26), way: 'fall', at: [(V.q.l + V.q.r) / 2, 0, 0.2], box: [(V.q.r - V.q.l) / 2, (V.q.t - V.q.d) / 2, 0.3], dir: [0.03, 1, 0], v: [0.03, 0.12], size: [0.006, 0.018], br: 1.1 * k, tw: 0.8 });
};
/** 水：卡立在一汪水里，镜头斜着往下看得见水面；三叉戟插在水里，两股粗细不匀的水绕着它往上盘，水珠落回去漾开一圈圈涟漪 */
const tide: Idle = (b, x, o, V) => {
  const { k, g, hit: h, fall } = o, t = b.t, { q, f } = V, H = q.t - q.d, big = V.as === 'card', u = big ? V.u : 1; b.A = [0.3, 0.72, 1]; b.B = [0.05, 0.2, 0.45]; b.W = [0.9, 0.98, 1]; b.key = [0.95, 1.05, 1.15]; b.edge = [0.4, 0.72, 1.1]; b.sun = [-0.5, 0.95, 0.55]; b.halo = 0.3;
  // 卡歪了，水面不歪；拎起来，水留在原地
  const A = hold(b, x, 'trident', V, o, { halo: 0.05 }), z = A.z, y0 = (big ? f.d + 0.16 * u : f.d + by(V, 0.34, 0.24, 0.13, 0.24) * H), pool = b.basin(lerp(f.d - 0.5, y0, out(g)) - o.up, by(V, 0.36, 0.36, 0.36, 0.35), clamp(o.lean, -0.6, 0.6)), foot = pool.foot(b.E(along(A.m, A.at, -z)), b.E(A.tip)), F: [number, number] = foot || [0, 0.1];
  // 滴进水里的：戟杆上往下滴的、手指点的、晃出来的
  const T = 1.15, stir = (c: number, dt: number) => { const L: [number, number, number, number][] = [], due = (e: number) => e > c - dt && e <= c, n = Math.floor(c / T + b.seed * 9); if (due((n - b.seed * 9) * T)) { const r = (j: number) => b.r(n % 997, 401 + j), a = r(0) * TAU, w = 0.10 + 0.42 * r(1); L.push([F[0] + Math.cos(a) * w, F[1] + Math.sin(a) * w * 0.8, 0.10 * u, 0.32 + 0.4 * r(2)]); } /* 杆子立在水里，自己也在轻轻地晃 */ L.push([F[0], F[1], 0.11 * u, 0.030 * Math.sin(c * 5.2)]);
    for (const p of b.touch) if (due(t - p.s)) { const w = pool.poke(p.x, p.y); if (w) L.push([w[0], w[1], 0.13 * u, 0.9]); } if (h >= 0 && due(t - h + 0.27)) L.push([F[0], F[1], 0.24 * u, 1.3]); if (fall >= 0 && fall < 1.3) for (let i = 0; i < 3; i++) if (due(t - fall + 0.12 * i + 0.1)) L.push([(b.r(i, 411) - 0.5) * 2 * u, (b.r(i, 412) - 0.5) * u, 0.2 * u, 1]); return L; };
  const wake = (h >= 0 ? Math.exp(-h * 1.8) : 0) + (fall >= 0 ? Math.exp(-fall * 1.4) : 0) + Math.min(1, Math.abs(o.up) * 2);
  // 拎起来、歪着的时候画布跟着卡走，水留在原地：底下那摊水的前沿最多铺到画布边以内，不然会被裁成一刀平
  let front = 0.5 * u; if (big) for (const e of [-0.85, -0.5, 0, 0.5, 0.85]) { const w = pool.poke((f.l + f.r) / 2 + e * (f.r - f.l) * 0.63, f.d - 0.15 * (f.t - f.d)), m = 1.16 * Math.sqrt(1 - e * e); if (w) front = Math.min(front, (0.62 * u * (1 - m) - 2 * w[1]) / (1 + m)); }
  front = Math.max(-0.1 * u, front);
  b.pool(pool, { card: big ? [f.l, f.d, f.r, f.t] : undefined, z: big && V.face ? [0, 60] : undefined, size: 3.6 * u, swell: 0.15 + 0.14 * wake, amp: by(V, 0.26, 0.24, 0.17, 0.28) * u, fine: 0.42 / u, far: by(V, 1.5, 1.2, 0.95, 2.0) * u, shaft: foot ? [F[0], F[1], 0.055 * z, 0.75] : [0, 0, 0, 0.75], thick: by(V, 0.86, 0.9, 0.9, 0.92), soft: big && !V.face ? 18 : 1, rim: by<[number, number, number, number] | undefined>(V, [F[0] + 0.3, 0.1, 2.5, 1.7], undefined, undefined, [(f.l + f.r) / 2, (0.62 * u - front) / 2, (f.r - f.l) * 0.63, (0.62 * u + front) / 2]), k: k / 0.85, stir });
  // 绕着戟往上盘的水：根在水面上，粗；越往上越细，到头断成几颗珠子
  const G = clamp(g * 1.25), depth = b.E(A.at)[2], coil = (j: number, n = 40): V3[] => Array.from({ length: n + 1 }, (_, i) => { const e = (i / n) * G, a = e * 8.6 - t * 1.35 + j * Math.PI, r = z * (0.17 + 0.05 * Math.sin(e * 5 + t * 0.9 + j) - 0.05 * e) * (1 + (h >= 0 ? 0.5 * Math.exp(-h * 4) : 0)); return along(A.m, A.at, lerp(-0.66, 0.40 - 0.10 * j, e) * z, Math.cos(a) * r, Math.sin(a) * r); });
  b.liquid((B) => {
    for (let j = 0; j < 2; j++) { const P = coil(j), W = z * (0.040 - 0.012 * j); tube(B, P.map((p) => b.E(p)), t, { wide: (e) => W * (0.35 + 0.9 * Math.sin(Math.min(1, e * 1.15 + 0.12) * 2.75)) * Math.sqrt(clamp((1 - e) * 5) * clamp(e * 12)), seed: j + 1, v: 1.4, flat: 0.6, lump: 1.2, sway: 0.35, foam: (e) => 0.55 * clamp(1 - e * 5) }); const c = P[P.length - 1]; for (let i = 0; i < 3; i++) { const e = mod(t * 0.7 + i / 3 + j * 0.4); drop(B, b.E([c[0] + 0.05 * z * Math.sin(i * 4 + t), c[1] + z * (0.16 * e - 0.10 * e * e), c[2]]), W * (0.62 - 0.14 * i) * Math.sin(e * 3.1), [0.2, 1, 0], 1.15); } }
    // 往下滴的那几颗：正好落在漾开涟漪的地方
    for (let i = -1; i < 1; i++) { const n = Math.floor(t / T + b.seed * 9) - i, at = (n - b.seed * 9) * T, s = at - t; if (s < 0 || s > 0.62) continue; const r = (j: number) => b.r(n % 997, 401 + j), a = r(0) * TAU, w = 0.10 + 0.42 * r(1), y = 0.9 * u - 2.35 * u * (0.62 - s) ** 2; drop(B, pool.pt(F[0] + Math.cos(a) * w, F[1] + Math.sin(a) * w * 0.8, y), (0.020 + 0.012 * r(2)) * u, [0, 1, 0], 1.2, 9); }
    if (h >= 0 && h < 1.3) { crown(B, pool.pt(F[0], F[1], 0.01), h - 0.24, { size: 0.42 * u, up: pool.up, seed: 3, life: 0.8 }); for (let i = 0; i < 14; i++) { const r = (j: number) => b.r(i, 351 + j), a = r(0) * TAU, v = (0.5 + 1.2 * r(1)) * z, e = 1 - Math.exp(-h * 2.4); drop(B, b.E([A.tip[0] + Math.cos(a) * v * e * 0.5, A.tip[1] + Math.sin(a) * v * e * 0.5 - 1.6 * h * h, A.tip[2] - 0.3 * r(2)]), z * (0.008 + 0.018 * r(3) ** 2) * (1 - seg(h, 0.8, 1.3)), [Math.cos(a), Math.sin(a) - h * 2, 0], 1.3); } }
  }, b.folk ? { whole: true, behind: true, k: k / 0.85, layer: 'back' } : { at: depth, k: k / 0.85, layer: 'dry' }); // 封面上有人：水从人身后绕过去，不许糊在脸上
};
/** 冰：冰晶从四角顶出来，霜花沿着边长；手指按过的地方化开，过一会儿又长回来 */
const lattice: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, { f, q } = V, t = b.t; b.A = [0.5, 0.82, 1]; b.W = [0.9, 0.97, 1]; b.key = [1, 1.1, 1.22]; b.edge = [0.42, 0.72, 1.15];
  const thaw = (X: number, Y: number) => { let v = 1; for (const p of b.touch) v = Math.min(v, 1 - (1 - io(clamp((p.s - 0.25) / 0.85))) * clamp(1.5 - Math.hypot(X - p.x, Y - p.y) / 0.42)); return v; }, u = V.as === 'card' ? 1 : -1, z = by(V, 1.0, 0.62, 0.86, 0.5 * V.u), w = V.as === 'wide' ? 1.5 : f.r - f.l;
  const at: [V3, number][] = [[[f.r, f.t, 0], 0.785], [[f.l, f.d, 0], -2.356], [[f.r, f.d, 0], -0.785], [[f.l, f.t, 0], 2.356]], use = V.as === 'wide' ? [0, 2] : [0, 1, 2, 3], L: Line[] = [], C: Solid[] = [];
  for (const i of use) { const [p, a] = at[i], d = u > 0 ? a : a + Math.PI; if (u < 0) L.push(...rime(b, [p[0], p[1], 0], d, Math.min(1.1, w * 0.6), out(clamp(g * 1.2 - 0.1 * i)) * (0.9 + 0.1 * Math.sin(t * 0.35 + i)), 3 + i * 4, thaw)); if (u < 0 && (V.as === 'poster' ? i === 1 || i === 2 : i > 1 && V.as === 'tile')) { C.push(...cluster(b, [p[0], p[1] - 0.05, 0.05], clamp(g * 1.4) * thaw(p[0], p[1]), { n: 5, size: z * 0.62, dir: d, cone: 1.5, seed: i + 3, toward: 0.5 })); continue; } C.push(...cluster(b, [p[0] - (u > 0 ? Math.cos(a) * 0.12 : 0), p[1] - (u > 0 ? Math.sin(a) * 0.12 : 0), -0.05], clamp(g * 1.4 - 0.08 * i) * thaw(p[0], p[1]), { n: u > 0 ? 8 : 5, size: z * (i % 2 ? 0.8 : 1) * (1 + (h >= 0 ? 0.18 * Math.sin(h * 14) * Math.exp(-h * 5) : 0)), dir: d, cone: u > 0 ? 2.7 : 1.5, seed: i, toward: 0.5 })); }
  if (u > 0) for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, y = lerp(f.d + 0.35, f.t - 0.4, (i >> 1) / 2 + 0.1 * b.r(i, 361)); C.push(...cluster(b, [sd > 0 ? f.r - 0.05 : f.l + 0.05, y, -0.05], clamp(g * 1.5 - 0.1 * i), { n: 3, size: 0.17 * V.u, dir: sd > 0 ? 0 : Math.PI, cone: 1.5, seed: i + 9 })); }
  b.web(L, { k: 0.75 * k, len: 1.6 }); hold(b, x, 'kunai', V, o); b.solids(C, { k, spin: 0.5 * Math.sin(t * 0.4) });
  b.bits({ n: N(b, 40), way: 'fall', at: [(q.l + q.r) / 2, (q.t + q.d) / 2, 0.2], box: [(q.r - q.l) / 2, (q.t - q.d) / 2, 0.4], dir: [0.15, -1, 0], v: [0.05, 0.18], spr: 'snow', size: [0.016, 0.05], br: 1.0 * k, tw: 0.7 });
  if (h >= 0) burst(b, ['ice0', 'ice1', 'ice2', 'ice3'], h, { n: N(b, 16), at: [V.at[0], V.at[1], 0.2], box: [0.3, 0.3, 0.1], v: [0.8, 3], size: [0.03, 0.12], mat: 'ice', c: () => [0.65, 0.88, 1], grav: 3.2, life: 1.2, toward: 1.2, seed: 7 });
};
/** 火：两把枪架着，枪口还是烫的；底下一排小火苗，火星往上飘。戳一下，两把轮着开 */
const chainfire: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, HOT: V3 = [1, 0.86, 0.6], RED: V3 = [1, 0.22, 0.07], ORG: V3 = [1, 0.5, 0.14], e = back(clamp(g * 1.3)); b.A = RED; b.B = ORG; b.W = HOT; b.key = [1.0, 0.95, 0.93]; b.edge = [0.62, 0.20, 0.09];
  /* 火是从卡底边上烧起来的，卡后头一排高的，卡面前头一排矮的（见 flair） */ const base = V.as === 'card' ? f.d - 0.10 * V.u : q.d - 0.02; b.glow((V.f.l + V.f.r) / 2, base, by(V, 2.4, 1.3, 1.9, 1.5), 0.4 * k * g, RED); if (V.as === 'wide') { b.puffs('blaze', [0, 1].map((i) => ({ at: [1.05, q.d + 0.30 - 0.10 * i, -0.2 + 0.3 * i] as V3, size: 0.44 - 0.14 * i, wide: 1.9 + 0.6 * i, f: t * (21 + 4 * i) + i * 13, flip: i > 0, k: 0.8 + 0.2 * i, seed: i * 2.3, heat: 0.7 + 0.2 * i })), { k: k * g, a: RED, b: ORG, w: HOT }); } else wall(b, base, by(V, 0.4, 0.30, 0.50, 0.44 * V.u), 0.95 * k * g, by(V, 4, 3, 6, 6), V.as === 'card' ? 0.80 : 1, V.as === 'card' ? -0.05 : -0.2, V.as === 'card' ? 0.1 : 1);
  // 火舌顺着卡的两边往上舔
  if (V.as === 'card') b.puffs('fire', Array.from({ length: 6 }, (_, i) => { const u = (i >> 1) / 3, z = (0.34 - 0.07 * u) * V.u; return { at: [i % 2 ? f.r - 0.02 : f.l + 0.02, lerp(f.d + 0.36 * V.u, f.t - 0.5, u) + 0.05 * Math.sin(t * 1.3 + i), -0.1] as V3, size: z, wide: 1.2, f: t * 25 + i * 17, flip: i % 2 > 0, k: 0.85 - 0.45 * u, seed: i + 5, heat: 0.6 }; }), { k: k * g, a: RED, b: ORG, w: HOT });
  const [n, s0] = every(b, 6.2), G = by<[V3, number][]>(V, [[[-0.42, 0.18, 0], 1.18], [[0.62, -0.28, 0.12], 1.02]], [[[-0.42, -0.12, 0], 0.42], [[0.5, -0.12, 0.05], -0.42]], [[[-1.02, -0.02, 0], 0.5], [[1.06, -0.02, 0.05], -0.5]], [[[f.l + 0.20 * V.u, f.t - 0.46 * V.u, 0], 0.36], [[f.r - 0.20 * V.u, f.t - 0.46 * V.u, 0.05], -0.36]]), z = by(V, 1.0, 0.92, 1.12, 0.82 * V.u);
  G.forEach(([p, a], i) => {
    const s = h >= 0 ? h - 0.12 - i * 0.16 : n % 2 === i ? s0 - 2 : -1, side = i as 0 | 1, sg = i ? -1 : 1, F = (q: number): Pose => { const S = s + q, r = S > 0 ? Math.exp(-S * 7) * Math.min(1, S * 40) : 0, T = t + q, w = S > -0.35 && S < 0 ? io((S + 0.35) / 0.35) : S >= 0 ? 1 - io(seg(S, 0.3, 1.0)) : 0, L = 0.46 + 0.10 * Math.sin(T * 0.6 + i * 2) + 0.36 * w - 0.5 * r, an = a * (1 - 0.25 * w + 0.05 * Math.sin(T * 0.8 + i)), d: V3 = [-Math.sin(an) * Math.cos(L), Math.cos(an) * Math.cos(L), Math.sin(L)]; return { at: [p[0], p[1] + 0.03 * Math.sin(T * 1.1 + i * 2) - 0.4 * (1 - e), p[2] + 0.12 * w - 0.22 * r], d, roll: 0, size: z, m: levelled(d, V.as === 'wide' ? [sg, 0.2 * sg, 0.1] : [0.8 * sg, -0.62, 0.15], side) }; };
    const P = F(0), M = gun(b, x, side, { at: P.at, m: P.m, size: z, ...(s > -0.3 && s < 0.5 ? swish(b, F, 0, 0.02, 0.85) : {}), k: k * clamp(g * 1.6), sweep: -1.4 + 2.9 * seg(s0, 0.2 + i * 0.3, 1.5 + i * 0.3), shadow: [0.05, -0.08, 0.4], halo: 0.1 }), c = b.see(M);
    b.glow(c[0], c[1], 0.34 * z, (0.28 + 0.12 * Math.sin(t * 5 + i)) * k * g, RED); if (s > 0 && s < 0.6 && (h >= 0 || V.as !== 'card')) { flower(b, P, M, s, i, 0.62 * z); b.bits({ n: N(b, 70), age: s, life: 0.6, at: M, dir: P.d, cone: 0.5, v: [0.8, 4], drag: 2.4, grav: 1.6, size: [0.005, 0.016], long: 1.8, br: 2.2 * k, c: [HOT, ORG, RED], seed: i }); }
  }); if (h >= 0) rush(b, 0.45 * k * hump(h, 0.10, 0.16, 0.5), { v: 11, r: [0.3, 1.7], n: 22, c: ORG, w: 0.010 });
  b.bits({ n: N(b, 60), life: 2.6, box: [(q.r - q.l) / 2, 0.1, 0.3], at: [(q.l + q.r) / 2, base, 0.1], dir: [0, 1, 0.1], cone: 0.5, v: [0.12, 0.8], grav: -0.2, turb: 0.35, size: [0.005, 0.018], br: 1.6 * k * g, tw: 0.8, spr: 'ember', c: [HOT, ORG, RED] });
};
/** 金：穿好外骨骼的手臂竖着，爪刃亮在外头；隔一会儿收回去，又「锵」一声弹出来。点一下：甲片散开再一件件扣回来，才弹刃 */
const forge: Idle = (b, _x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, [, s0] = every(b, 7.4), s = h >= 0 ? h - 0.62 : s0 - 3.2, shut = h >= 0 ? clamp(h * 14) * (1 - seg(h, 0.60, 0.64)) : seg(s0, 2.4, 2.8) * (1 - seg(s0, 3.18, 3.24)), RIM: V3 = [0.55, 0.78, 1.2], PALE: V3 = [1, 0.95, 0.82], MOLT: V3 = [1, 0.5, 0.12]; b.A = RIM; b.W = [1, 1, 1]; b.key = V.as === 'card' ? [0.84, 0.85, 0.89] : [0.98, 0.99, 1.03]; b.edge = [0.24, 0.34, 0.54];
  const e = out(clamp(g * 1.3)), [at, z, rz, ry] = by<[V3, number, number, number]>(V, [[0.62, -0.16, 0], 0.98, 1.12, 0.1], [[0.22, -0.36, -0.1], 0.70, -0.06, 0.12], [[0.88, -0.50, -0.1], 0.86, 0.02, 0.15], [[f.r - 0.44 * V.u, f.t - 0.56 * V.u, -0.1], 0.72 * V.u, -0.02, 0.1]), suit = h >= 0 ? 1 - 0.75 * hump(h, 0, 0.16, 0.56) : clamp((g - 0.3) * 1.7), w = stir(s0 - 2.3, h >= 0 ? h - 0.36 : -1), lean = by(V, 0.34, 0.44, 0.42, 0.34) + 0.08 * Math.sin(t * 0.6) + (h >= 0 && h < 0.36 ? 0 : w[0]), an = rz + 0.05 * Math.sin(t * 0.45) + w[1], P: ArmPose = { at: [at[0], at[1] + 0.02 * Math.sin(t * 1.2) - 0.8 * (1 - e) + 0.10 * w[3], at[2] - 0.05 + 0.35 * w[3]], size: z * 0.92, /* 手冲着你伸过来，胳膊往深处去 */ d: [-Math.sin(an) * Math.cos(lean), Math.cos(an) * Math.cos(lean), Math.sin(lean)], roll: -ry - 0.22 * Math.sin(t * 0.5) + 0.5 * w[2], claw: g < 0.9 ? 0 : (1 - shut) * back(clamp((g - 0.9) * 10)), blade: g < 0.92 ? 0 : back(clamp((g - 0.92) * 12)), coat: clamp(g * 2), suit, hook: 0.12, spin: -0.6 + 1.6 * mod(t * 0.07), k };
  b.glow(at[0], at[1] + z, 1.2 * z, by(V, 0.16, 0.16, 0.16, 0.07) * k * g, RIM); if (V.as === 'card' && !V.face) limb(b, { ...P, size: 0.46 * V.u, at: [f.l + 0.27 * V.u, f.d + 0.2 * V.u - 0.02 * Math.sin(t * 1.1) + 0.8 * (1 - e), -0.1], d: [0.10 * Math.cos(lean), -Math.cos(lean), Math.sin(lean)], roll: 0.2 * Math.sin(t * 0.5 + 1) });
  limb(b, P); if (h > 0.16 && h < 0.7) for (let i = 1; i < 8; i++) { const u = h - lerp(0.16, 0.56, i / 7); if (u > 0 && u < 0.25) { const c = b.see(onArm(P, ...CLICK[i])); b.star(c[0], c[1], 0.2 * z, 1.3 * k * Math.exp(-u * 16), PALE); } }
  if (s > 0 && s < 1 && g > 0.9) for (let i = 0; i < 4; i++) { const d = DIGITS[i], a = onArm(P, d.at[0], d.at[1], 0.05), c = b.see(onTip(P, i)), v = b.see(a); b.bits({ n: N(b, 36), age: s, life: 0.6, at: a, dir: [c[0] - v[0], c[1] - v[1], 0.4], cone: 0.5, v: [0.6, 3.4], drag: 3, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4 * k, c: [PALE, MOLT, MOLT], seed: i }).star(v[0], v[1], 0.18 * z, 1.3 * k * Math.exp(-s * 14), PALE); if (i) b.star(c[0], c[1], 0.26 * z, 1.8 * k * Math.exp(-Math.max(0, s - 0.05 - i * 0.04) * 7) * clamp((s - 0.03) * 25), [1, 1, 1]); } void q;
};
/** 土：刀盘像一弯月亮悬着，慢慢地转；碎石绕着它浮，一拍一拍地跳 */
const stomp: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q, f } = V, [n, s] = every(b, 0.92), hard = n % 4 === 0 ? 1 : 0.5, jump = 0.05 * hard * Math.max(0, Math.sin(clamp(s / 0.3) * Math.PI)) + (h >= 0 ? 0.18 * Math.sin(clamp(h / 0.45) * Math.PI) : 0), spin = h >= 0 ? TAU * io(clamp(h / 0.9)) : 0; b.A = [0.93, 0.66, 0.24]; b.W = [1, 0.86, 0.52]; b.key = [1.14, 1.08, 1.0]; b.edge = [0.55, 0.36, 0.20];
  const e = back(clamp(g * 1.2)), [at, z, rz] = by<[V3, number, number]>(V, [[0.2, -0.02, 0], 1.5, 0.42], [[-0.22, 0.12, -0.2], 1.12, 0.62], [[-0.62, 0.10, -0.2], 1.50, 0.42], /* 弯月从左边抱住人，链子垂在外侧 */ [[f.l + 0.52 * V.u, f.t - 0.78 * V.u, -0.2], 1.20 * V.u, 0.02]), low = V.as === 'card' ? f.d - 0.1 : q.d;
  b.glow(at[0], at[1], z * 1.2, 0.26 * k * g, [1, 0.62, 0.24]); if (h >= 0) dirt(b, h, { at: [(f.l + f.r) / 2, low, 0.2], n: N(b, 8), wide: by(V, 1.2, 0.8, 1.3, 0.8), v: 0.4, size: 0.4, life: 1.2, up: 0.15, k: 0.8 * k, seed: 2 });
  /* 盘子不再平平地对着你：斜着，近的那一牙大、远的那一牙小；戳一下，整个往前翻一个跟头 */ const tip_ = h >= 0 ? TAU * io(clamp(h / 0.85)) : 0, ny = -0.46 + 0.12 * Math.sin(t * 0.42), nx = by(V, 0.42, 0.40, 0.44, -0.40) + 0.16 * Math.sin(t * 0.5), c_ = Math.cos(tip_), s_ = Math.sin(tip_), up_: V3 = [0, c_, s_], fn: V3 = [nx, ny * c_ - 0.86 * s_, ny * s_ + 0.86 * c_];
  saw(b, x, { at: [at[0], at[1] + 0.5 * jump - 0.5 * (1 - e), at[2] + 0.25 * hump(h, 0, 0.4, 0.85)], size: z * 0.96, face: faced(fn, up_), rz: rz + 0.12 * Math.sin(t * 0.4) - 0.5 * spin - (1 - e) * 2, fast: h >= 0 ? 0.6 * hump(h, 0, 0.3, 0.8) : 0, tail: 1.15, sway: h >= 0 ? Math.sin(h * 9) * Math.exp(-h * 2) : 0, k: k * clamp(g * 1.6), sweep: -1.4 + 2.9 * seg(every(b, 5.6)[1], 0.3, 1.5), shadow: [0.06, -0.09, 0.4] });
  const R: Solid[] = Array.from({ length: N(b, V.as === 'wide' ? 9 : 13) }, (_, i) => { const r = (j: number) => b.r(i, 381 + j), a = t * 0.1 * (1 + r(0)) + i * 2.4, u = by(V, 1.35, 0.98, 1.4, 0.96 * V.u) * (0.72 + 0.4 * r(1)), y = V.as === 'card' ? (i % 4 === 1 ? f.t + (0.34 + 0.4 * r(2)) * V.u : f.d - (0.12 + 0.4 * r(2)) * V.u) : at[1] + Math.sin(a) * u * 0.8; return { id: (['rock0', 'rock1', 'rock2', 'rock3'] as const)[i % 4], at: [at[0] * (V.as === 'card' ? 0 : 1) + Math.cos(a) * u, y + jump * (0.6 + r(3)) + 0.03 * Math.sin(t + i), 0.1 + 0.3 * Math.sin(a)] as V3, size: (0.035 + 0.11 * r(4) ** 2) * e * V.u, rot: [0.6 * Math.sin(t * 0.6 + i), 0.6 * Math.cos(t * 0.5 + i), r(5) * 6 + t * 0.2] as V3, mat: 'rock' as const, c: ([[0.62, 0.52, 0.42], [0.48, 0.4, 0.33], [0.7, 0.57, 0.42]] as V3[])[i % 3], k, seed: r(6) * 9 }; }); b.solids(R.sort((u, v) => u.at[2] - v.at[2]), { shadow: [0.04, -0.06, 0.35] });
  b.bits({ n: N(b, 40), age: s, life: 0.85, at: [(f.l + f.r) / 2, low, 0.1], box: [(V.as === 'wide' ? 1.6 : (f.r - f.l) / 2), 0.02, 0.1], dir: [0, 1, 0.1], cone: 0.4, v: [0.3, 1.4 * hard], drag: 1.6, grav: 2.4, size: [0.005, 0.018], br: 1.1 * k * g, c: [[1, 0.88, 0.6], b.A, [0.5, 0.33, 0.14]], seed: n % 31 });
};
/** 风：弓斜倚着。平时几乎没有风，隔一会儿来一阵，带着一两根羽毛过去，弦跟着轻轻一响 */
const vacuum: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, t = b.t, { q } = V, [n, s] = every(b, 5.6), W = Math.min(q.r - q.l, 5), l = q.r - W, H = q.t - q.d, AIR: V3 = [0.5, 0.95, 0.84]; b.A = AIR; b.B = [0.1, 0.5, 0.48]; b.W = [0.93, 1, 0.98]; b.key = [1, 1.16, 1.14]; b.edge = [0.45, 0.95, 0.88];
  const hum = h >= 0 ? (h < 0.35 ? 0 : Math.exp(-(h - 0.35) * 5) * Math.sin((h - 0.35) * 60)) : 0.35 * Math.exp(-Math.max(0, s - 0.9) * 4) * Math.sin(Math.max(0, s - 0.9) * 50), pull = h >= 0 ? io(clamp(h / 0.33)) * +(h < 0.35) : 0, z = by(V, 1.85, 1.35, 1.7, V.z), e = clamp(g * 1.5);
  // 白飞羽、黑覆羽，在背后半收着；一来风就张开一点
  if (V.as !== 'wide') { const p = h >= 0 ? hump(h, 0, 0.34, 1.3) : 0.5 * hump(s, 0.3, 0.9, 2.4), [w0, wz, wo] = by<[V3, number, number]>(V, [[0, 0, 0], 1, 1], [[0, -0.28, -0.40], 0.90, 0.70], [[0, -0.42, -0.40], 1.14, 0.76], [[(V.f.l + V.f.r) / 2, (V.f.t + V.f.d) / 2 - 0.02, -0.30], 1.38 * V.u, 0.92]); wings(b, { who: 'wind', at: w0, size: wz, open: io(clamp(g * 1.2)) * (wo + 0.05 * Math.sin(t * 0.9) + 0.14 * p), lift: 0.24 + 0.07 * Math.sin(t * 0.9) + 0.30 * p, curl: 0.40 + 0.10 * Math.sin(t * 0.9 - 0.9) + 0.30 * p, k: 0.96 * k, lit: 1 + 0.2 * p }); }
  // 弓斜着拿，弓背冲着你凸出来；戳一下就拉满、放箭，箭从你耳边过去
  const a0 = by(V, 0.55, 0.62, 0.62, 0.62) + 0.10 * Math.sin(t * 0.5) + 0.25 * pull, dir = norm([-Math.cos(a0), 0.14 + 0.05 * Math.sin(t * 0.6), Math.sin(a0)]), Fm = bowed([0, 0, 0, ...dir, by(V, 1.5, 0.22, 0.50, 0.10) + 0.04 * Math.sin(t * 0.7), 1, 0.05]), zb = z * 0.92, B = bow(b, x, { at: along(Fm, [/* 站到人旁边去，别从脸上横过来 */ V.at[0] + by(V, 0.15, 0.40, 0.86, 0.66 * V.u), V.at[1] + by(V, 0, 0.02, 0, -0.04 * V.u) + 0.03 * Math.sin(t * 1.1) - 0.3 * (1 - back(e)), V.at[2] + by(V, 0.12, -0.16, -0.30, 0.12)], 0, 0.2 * zb, 0), size: zb, face: Fm, pull, shake: hum, k: k * e, dis: 1 - e, sweep: -1.4 + 2.9 * seg(s, 0.3, 1.5) }), pt = (l: number): V3 => go(B.nock, B.grip, l);
  if (pull > 0.05) { bolt(b, B.nock, pt(0.6 + 0.9 * pull), { k: pull * k, r: 0.10 * zb }); const c = b.see(pt(1.5)); b.star(c[0], c[1], 0.2 * Math.min(2, c[2]), pull ** 2 * k, b.W); } else if (h > 0.35 && h < 0.52) { const l = 1.4 + 26 * (h - 0.35); bolt(b, pt(Math.max(0, l - 1.6)), pt(l), { k, r: 0.13 * zb, n: 4, spin: 24 }); } if (h >= 0) rush(b, 0.5 * k * hump(h, 0.33, 0.42, 0.8), { v: 12, r: [0.3, 1.7], n: 24, c: b.W, w: 0.010 });
  // 一阵风：几道长长的弧，绕过兵器走
  const gust = (u0: number, seed: number, kk: number) => { for (let i = 0; i < 6; i++) { const e = (u0 - i * 0.08) / 1.25; if (e <= 0 || e >= 1) continue; const y = q.t - H * (0.12 + 0.78 * b.r((seed + i) % 997, 38)), bow_ = 0.3 * (b.r(i + seed, 39) - 0.5) * H, P = (f: number): V3 => [l + W * f, y + bow_ * Math.sin(clamp(f) * Math.PI) + 0.03 * Math.sin(f * 9 + i), 0.15]; b.band(Array.from({ length: 14 }, (_, j) => P(e * 1.5 - 0.45 * (1 - j / 13))), { wide: (f) => (0.018 + 0.05 * b.r(i + seed, 40)) * f, mat: i % 3 ? 0 : 6, k: k * g * kk * Math.sin(e * Math.PI), fade: (f) => f * (2 - f) * clamp((1 - f) * 8 + 0.2), a: AIR, b: b.B }); } }; gust(s - 0.25, n * 7, 0.75); if (h >= 0) gust((h - 0.35) * 1.5, 41, 1.1);
  const F: Solid[] = []; for (let i = 0; i < 2; i++) { const e = (s - 0.35 - i * 0.24) / 2.3; if (e <= 0 || e >= 1) continue; const r = b.r((n * 5 + i) % 997, 40), tw = s * 3.4 + i * 2; F.push({ id: 'feather', at: [l + W * out(e) * 1.12, q.t - H * (0.2 + 0.45 * r) - 0.16 * H * e + 0.07 * Math.sin(tw), 0.35], size: by(V, 0.3, 0.17, 0.2, 0.15), rot: [0.6 * Math.sin(tw), 0.6 * Math.cos(tw * 0.8), 1.3 + 0.6 * Math.sin(tw)], ...plume('wind', i ? 2 : 0), k: k * g * clamp((1 - e) * 4), seed: i }); } b.solids(F, { shadow: [0.05, -0.08, 0.3] }); if (h > 0.35) plumes(b, N(b, 7), (h - 0.35) * 1.6 + 0.4, { who: 'wind', deep: 1.6, from: [V.at[0], V.at[1] + 0.7, 0.4], wide: 1, size: [0.08, 0.16], v: 0.6, k: k * (1 - seg(h, 0.9, 1.35)), seed: 5 });
};
/** 草：镰刀靠着，一根藤顺着边往上攀，每翻开 TA 一次就多一片叶子；叶子满了开花 */
const overgrow: Idle = (b, x, o, V) => {
  const { k, hit: h } = o, { q } = V, u = V.as === 'card' ? V.u : 1; b.A = [0.4, 0.85, 0.3]; b.W = [0.92, 1, 0.76]; b.key = [1.24, 1.20, 1.0]; b.edge = [0.5, 0.9, 0.4]; b.sun = [-0.5, 0.72, 0.8];
  hold(b, x, 'scythe', V, o, { lean: by(V, 0.34, 0.42, 0.40, 0.36), back: by(V, 0.10, 0.12, 0.16, 0.25) });
  if (!V.face) thicket(b, x, o, V);
  if (h >= 0) burst(b, ['leaf0'], h, { n: N(b, 14), at: [V.at[0], V.at[1] + 0.2, 0.3], box: [0.5, 0.5, 0.1], v: [0.4, 2], size: [0.05 * u, 0.13 * u], mat: 'leaf', c: (i) => (i % 2 ? [0.3, 0.66, 0.1] : [0.42, 0.8, 0.14]), grav: 1.2, drag: 2, life: 1.3, seed: 9, spin: 3 });
  b.bits({ n: N(b, 20), way: 'fall', at: [(q.l + q.r) / 2, 0, 0.2], box: [(q.r - q.l) / 2, (q.t - q.d) / 2, 0.3], dir: [0.1, 1, 0], v: [0.03, 0.12], size: [0.006, 0.016], br: 0.8 * k, tw: 0.9, c: [[0.95, 1, 0.7], [0.6, 0.95, 0.4], [0.4, 0.8, 0.3]] });
};
/** 黑剑：剑悬着，身边隔一会儿被划开一道小口，里头是黑的，两边一线冷光，又慢慢合上 */
const rift: Idle = (b, x, o, V) => {
  const { k, g, hit: h } = o, { q, f } = V, slit = (X: number, Y: number, an: number, L: number, e: number, hot: number) => { if (e < 0.02) return; const c = Math.cos(an), d = Math.sin(an), P = (u: number, w: number): V3 => [X + c * u - d * w, Y + d * u + c * w, 0.05], w = (u: number) => Math.sin(u * Math.PI) ** 0.8 * L * 0.15 * e; b.band(Array.from({ length: 15 }, (_, i) => P((i / 14 - 0.5) * 2 * L * Math.min(1, e + 0.25), 0)), { wide: (u) => w(u) * 1.15, mat: 13, k, a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0 }); for (const sg of [-1, 1]) b.band(Array.from({ length: 15 }, (_, i) => P((i / 14 - 0.5) * 2 * L * Math.min(1, e + 0.25), sg * w(i / 14))), { wide: () => 0.02, mat: 0, k: k * (0.9 + 1.6 * hot) * clamp(e), a: b.A, w: b.W }); b.bits({ n: N(b, 50), way: 'gather', at: [X, Y, 0.1], life: 0.9, r: [0.3, 1.0], w: 1.6, drag: 2, size: [0.005, 0.016], long: 1.6, br: 1.4 * e * k, fin: 0.3, fout: 0.1 }); };
  const [n, s] = every(b, 6.4), e = Math.max(0, back(seg(s, 0.5, 0.72))) * (1 - inn(seg(s, 3.1, 3.5))) * g, sd = n % 2 ? 1 : -1, wide = V.as === 'wide'; slit(wide ? -0.9 - 1.2 * b.r(n % 997, 391) : sd * (V.as === 'card' ? f.r - 0.05 : q.r * 0.62), wide ? 0.1 : lerp(f.d + 0.4, f.t - 0.3, b.r(n % 997, 392)), sd * 1.1 + 1.57, by(V, 0.7, 0.42, 0.55, 0.5), e, Math.exp(-(s - 0.5) * 6)); if (h >= 0) slit(V.at[0], V.at[1], 0.62, V.z * 0.95, back(clamp(h * 7)) * (1 - inn(seg(h, 0.7, 1.1))) * 0.7, Math.exp(-h * 6));
  hold(b, x, 'sword', V, o);
};

const LOOK: Record<Sig, Idle> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow };
/** 这张卡有没有自己的平时样子 */
export const idleOf = (x: Cast): ((b: Scene, x: Cast, o: IdleIn) => void) | null => { const s = sigOf(x), dark = !s && !!x.arm?.id && cutOf(x, x.main)?.gap === 0.1 && x.main === 'void', f = s ? LOOK[s] : dark ? rift : null; return f && ((b, x, o) => { const V = view(b, o.card, o.face); /* 只有火星、电光这些发光的带光晕，兵器本身不许糊 */ b.post.bloom = 0.5; b.look({ wide: 1.7, yaw: 0.05 * Math.sin(b.t * 0.4) + clamp(o.lean, -0.5, 0.5) * 0.35, pitch: 0.03 * Math.sin(b.t * 0.33 + 1) }); /* 镜头广一点，前后的大小差才拉得开 */ if (o.hit < 0 && o.fall >= 0 && o.fall < 1.4) o = { ...o, hit: o.fall }; /* 晃一晃，跟戳一下是同一个反应，再加上各自掉下来的东西 */ /* 兵器从人背后斜着伸到前头来；玻璃面上的小把戏一直在最前头 */ b.ahead(() => f(b, x, o, V), 0.25); b.ahead(() => FLAIR[s || 'rift'](b, x, o, V), V.face ? -0.5 : 0.25); }); };
