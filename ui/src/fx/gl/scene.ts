// 一幕：导演用的工具箱。每一招写成“这一刻台上有什么”，全是时间的函数：给一个时刻就能画出那一刻，不记任何状态。
// 坐标都以主角为圆心、主角半径为 1，y 朝上，z 朝着镜头。
import { hsl, type V3 } from '../../scene/gl';
import { clamp, hump, mod, seg, TAU } from '../kit';
import { PTS_W, type Pair } from './arms';
import { spriteAt, WAY, type Sprite, type Way } from './bits';
import { LEAF_N, pack, type Leaf } from './deck';
import { SOFT } from './fields';
import { frame, joints, type HandOpt } from './hand';
import type { Buf, Lab, ModelOpt, Part, Real } from './lab';
import { packPuffs, packSolids, PUFF_N, quat, SOLID_N, type Puff, type Solid } from './real';
import { reel, type Reel } from './art';
import { basin, Body, type Basin, type PoolIn } from './water';
import { Grove, isSoft, scatter, type GroveOpt, type Sown } from './flora';
import { packSlabs, packTufts, SLAB_N, TUFT_N, type Box, type Plan, type Slab, type Tuft } from './page';

export type { Box, Plan, Puff, Slab, Solid, Tuft, V3 };
type Layer = 'soft' | 'back' | 'main' | 'over' | /** 在水的前面 */ 'dry';
type M3 = Float32Array;
type Ink = (lab: Lab, scale: number, b: Buf) => void;
export type FieldOpt = { /** 浓淡 */ k?: number; /** 有多旺 */ g?: number; q?: number; x?: number[]; y?: number[]; /** 圆心挪到哪儿 */ at?: [number, number]; /** 半径放大几倍 */ r?: number; ro?: number; a?: V3; b?: V3; w?: V3; /** 盖在兵器前面 */ over?: boolean; seed?: number };
type Spr = Sprite | 'glow' | 'disc' | 'bubble';
export type BitOpt = {
  n: number; way?: Way; /** 什么样子；给几种就平分着用 */ spr?: Spr | Spr[]; kinds?: number;
  /** 过了多少秒；不给就一直循环 */ age?: number; life?: number; spread?: number;
  v?: [number, number]; r?: [number, number]; box?: V3; dir?: V3; cone?: number; drag?: number; grav?: number; turb?: number; freq?: number;
  size?: [number, number]; /** 飞得快时拖多长 */ long?: number; spin?: number; tw?: number; /** 会翻身 */ flip?: number; fin?: number; fout?: number; w?: number; br?: number; /** 实心的（花瓣、石头），会挡住后面；给小数就是半透明 */ solid?: boolean | number;
  at?: V3; m?: M3; /** 副色占几成 */ mix?: number; arms?: number; c?: [V3, V3, V3]; thing?: string; fit?: [number, number, number, number]; /** 用实物自己的颜色 */ warm?: number; seed?: number; over?: boolean; k?: number; /** 要在上面加密还是照样 */ fixed?: boolean; layer?: Layer; /** 位置已经是画面上的了，别再过一遍机位 */ raw?: boolean;
};
export type PropOpt = { at?: V3; m?: M3; /** 半高 */ size: number; k?: number; em?: number; rim?: number; sweep?: number; /** 烧掉几成 */ dis?: number; halo?: number; flash?: number; spirit?: boolean; tone?: V3; ghosts?: { m: M3; k: number; at?: V3; size?: number }[]; light?: V3; /** 从这一竖往外不画（弓自己的弦，要换成拉得动的）。负数是从左边数 */ crop?: number; /** 从尖上数，露出来几成（从缝里往外钻） */ out?: number; /** 像金属几成：照出灯和环境来 */ met?: number; /** 有多厚 */ deep?: number; /** 一对里只画左边（0）或右边（1）那把 */ half?: 0 | 1; /** 离焦虚掉 */ blur?: number; /** 影子落在哪儿、多深 */ shadow?: V3; /** 高光转到哪儿了 */ spin?: number; key?: V3; edge?: V3; layer?: Layer };
/** 每件兵器的宽高比，抠好图以后记在这儿 */
export const RATIO = new Map<string, number>();
/** 弓弦在图上的哪一竖（0 左 1 右），找不到就没有 */
export const CORD = new Map<string, number>();
/** 一张图里画着一对的（双枪），每一把在哪儿 */
export const PAIR = new Map<string, Pair>();
export type Pt3 = [number, number, number?];
/** 电丝网里的一根：路、多亮、光晕多宽、沿路怎么变 */
export type Line = { p: V3[]; k: number; w: number; fade?: (f: number) => number };

export function turn(rx = 0, ry = 0, rz = 0): M3 {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  // Rx · Ry · Rz，按列排
  return new Float32Array([c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c]);
}
const FLAT = turn();
export const mulM = (a: M3, b: M3): M3 => { const r = new Float32Array(9); for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) r[c * 3 + i] = a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2]; return r; };
const SIDES: [M3, V3][] = [[turn(0, 0, 0), [0, 0, 1]], [turn(0, Math.PI, 0), [0, 0, -1]], [turn(0, Math.PI / 2, 0), [1, 0, 0]], [turn(0, -Math.PI / 2, 0), [-1, 0, 0]], [turn(-Math.PI / 2, 0, 0), [0, 1, 0]], [turn(Math.PI / 2, 0, 0), [0, -1, 0]]];
export const mixC = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const mulC = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const hue = (h: number, s = 80, l = 56): V3 => hsl(mod(h, 360), s / 100, l / 100);
export const CAM = 3.2;

/** 刚迸出来那几帧光点全挤在一小块里，叠起来就是一个白饼：按散开的面积来定亮度，散得开了才亮足 */
function thin(o: BitOpt) {
  if (o.age === undefined || o.solid || o.fixed || o.n < 200) return 1;
  const D = o.drag ?? 2, v = o.v?.[1] ?? 2, ext = (e: number) => (v * (1 - Math.exp(-D * e))) / D, near = clamp(((ext(o.age) * (0.45 + 0.55 * Math.min(1, o.cone ?? 1))) / Math.min(1.5, ext(o.life ?? 1.2) * 0.62)) * Math.min(1, Math.sqrt(500 / o.n) + 0.25));
  return 0.04 + 0.96 * near ** 1.7;
}
export type Shot = { yaw?: number; pitch?: number; roll?: number; x?: number; y?: number; z?: number; wide?: number; piv?: V3 };
const spin3 = (m: M3, p: V3): V3 => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
export type Flow = '' | 'up' | 'down' | 'left' | 'right' | 'front' | 'spin';
/** 从哪儿、往哪儿、散多开、快几倍 */
const LAYERS = ['soft', 'back', 'main', 'wet', 'over', 'dry'] as const;
const FLOW: Partial<Record<Flow, [V3, V3, number, number]>> = { up: [[0, -1, 0], [0, 1, 0.15], 0.42, 1.35], down: [[0, -1, 0], [0, 0.45, 0.25], 0.8, 1.15], left: [[0.5, 0, 0], [-1, 0.12, 0.2], 0.45, 1.3], right: [[-0.5, 0, 0], [1, 0.12, 0.2], 0.45, 1.3], front: [[0, 0, 0], [0, 0, 1], 0.55, 1.2] };

export class Scene {
  w = 0; h = 0; cx = 0; cy = 0; R = 1; t = 0; seed = 0; A: V3 = [1, 1, 1]; B: V3 = [1, 1, 1]; W: V3 = [1, 1, 1];
  /** 整体浓淡 */ k = 1;
  /** 放出来以后：走到几成、过了几秒 */ q = -1; s = 0; dur = 1.9;
  /** 中间那团光有多亮，照在碎石花瓣上 */ core = 0.5;
  /** 粒子多少，跟着面积和手机快慢走 */ dense = 1;
  /** 整屏放招（不是小卡片） */ full = false; /** 通着电：鞭子上有电荷在跑 */ live = false; /** 手里拿的就是鞭子 */ whip = false; /** 这一招往哪边使劲：火花和冲击波跟着走 */ flow: Flow = '';
  soft: Ink[] = []; back: Ink[] = []; main: Ink[] = []; over: Ink[] = []; /** 水：这儿有多厚 */ wet: Ink[] = []; /** 不在水里的，画在水前头 */ dry: Ink[] = [];
  /** 一整片水：水面离底多高（像素）、往哪边斜、浪多大、多浑 */ sea: [number, number, number, number] = [0, 0, 0, 0];
  /** 主灯和勾边光的颜色 */ key: V3 = [1, 0.98, 0.95]; edge: V3 | null = null;
  /** 屏幕被划开：刀口过哪一点（占宽、占高）、多斜、张多宽、错多少（占高）、刀锋走到哪儿、边上多亮 */ cut: { x: number; y: number; ang: number; gap: number; slide: number; run: number; hot: number } | null = null;
  /** 镜头：zoom 推近几成、roll 歪多少、x/y 挪多少（占宽高）、blur 往中间糊多少 */ lens = { zoom: 0, roll: 0, x: 0, y: 0, blur: 0 };
  /** 机位（见 look）；cam 是镜头离台子多远 */ eye: { m: M3; q: number[]; at: V3 } | null = null; cam = CAM;
  /** 眼前这一页：框和字都在哪儿；没有真页面可拓就是几块空框（fake） */ plan: Plan | null = null; fake = false;
  /** 页面这一刻的样子：哪一种变法、几组数（见 page.ts） */ paper: { id: string; x?: number[]; y?: number[]; z?: number[]; v?: number[]; u?: number[] } | null = null;
  /** 拓下来以后页面又滑过去多少（像素） */ pan = 0;
  /** 掀起来的那些块 */ tiles: { one: Float32Array<ArrayBuffer>; many: Float32Array<ArrayBuffer> } | null = null; /** 照着它们的灯在哪边 */ sun: V3 = [-0.45, 0.75, 0.8];
  /** 页面自己还亮几成、被特效照亮几成 */ amb = 1; lit = 1;
  /** 画没画毛（毛是白的，别被光的颜色染了） */ furry = false; /** 画在白天的浅底子上 */ day = false; /** 整张页面画进了画面里 */ paged = false; /** 大招演到哪儿了：0 是刚接手、快收场，1 是正中间 */ mid = 1; /** 最后那道金棕下几成 */ tan = 1; /** 余韵铺在白天的页面上：光换成有颜色的墨 */ onPaper = false; /** 手指划过的点：在哪儿（以半径为 1）、过了几秒 */ touch: { x: number; y: number; s: number }[] = []; /** 放招时点过的地方：在哪儿、过了几秒、第几下 */ knock: { x: number; y: number; s: number; i: number }[] = []; /** 连着放第几次了 */ combo = 0; /** 你在屏幕上敲过的节奏，0 到 1 */ beat?: number[];
  need = new Set<string>(); /** 小卡片上光晕开多少：实打实的东西（水、金属）要留住明暗，少晕一点 */ halo = 1; /** 这一屏底下有一面水 */ pond = false;
  /** 这一帧底下有张照片，照片里认得出人 */ folk = false; /** 在人前面的那些（只记下哪儿挡住了人，见 ahead） */ fore: Scene['main'] = []; private slab: number | null = null;
  post = { bloom: 1, rays: 0, reach: 0.7, chroma: 0, heat: 0, light: 1, dim: 0, flash: 0, tint: [0, 0, 0] as V3, /** 冲到人物前面来几成 */ front: 0, /** 拖影：上一帧留下几成，抽、甩、扎的那一下才用 */ trail: 0, waves: [] as [number, number, number, number][] };
  begin(w: number, h: number, t: number, seed: number) {
    this.w = w; this.h = h; this.t = t; this.seed = seed; this.k = 1; this.q = -1; this.s = 0; this.core = 0.5; this.full = this.live = this.whip = this.furry = false; this.flow = '';
    this.soft = []; this.back = []; this.main = []; this.over = []; this.wet = []; this.dry = []; this.sea = [0, 0, 0, 0]; this.key = [1, 0.98, 0.95]; this.edge = null; this.cut = null; this.paper = this.tiles = null; this.amb = this.lit = 1; this.pan = 0; this.sun = [-0.45, 0.75, 0.8]; this.lens = { zoom: 0, roll: 0, x: 0, y: 0, blur: 0 };
    this.folk = false; this.halo = 1; this.pond = false; this.fore = []; this.slab = null; this.eye = null; this.cam = CAM; this.onPaper = false; this.paged = false; this.mid = 1; this.tan = 1; this.post = { bloom: 1, rays: 0, reach: 0.7, chroma: 0, heat: 0, light: 1, dim: 0, flash: 0, tint: [0, 0, 0], front: 0, trail: 0, waves: [] };
    if (w > h * 1.8) this.at(w - h * 0.66, h * 0.5, h * 0.42); else this.at(w / 2, h * 0.44, Math.min(w * 0.44, h * 0.3));
    return this;
  }
  at(x: number, y: number, r: number) { this.cx = x; this.cy = y; this.R = r; return this; }
  ink(h: number, h2 = h, sat = 80) { this.A = hue(h, Math.min(100, sat + 12), 55); this.B = hue(h2, Math.min(100, sat + 8), 58); this.W = mixC(hue(h, sat, 72), [1, 1, 1], 0.72); return this; }
  /** 屏幕四边离圆心多远（以半径为 1） */
  get ex() { return Math.max(this.cx, this.w - this.cx) / this.R; }
  get up() { return this.cy / this.R; }
  get down() { return (this.h - this.cy) / this.R; }
  r(i: number, j = 0) { let x = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.floor(this.seed * 1e9)) | 0; x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }

  /* ---------- 页面 ---------- */
  /** 屏幕像素 → 台上的位置，和反过来 */
  on(x: number, y: number, z = 0): V3 { return [(x - this.cx) / this.R, (this.cy - y) / this.R, z]; }
  px(p: V3): [number, number] { const s = this.cam / Math.max(0.2, this.cam - p[2]); return [this.cx + p[0] * s * this.R, this.cy - p[1] * s * this.R]; }
  /* ---------- 机位 ---------- */
  /** 架机位：台子和页面一起，绕着 piv 这一点转过去，再整个挪开。yaw 正的是左边退远、右边凑近，pitch 正的是上头凑近（下头退远），z 正的是整个凑近。
   *  wide 是镜头多广：越广，凑到跟前的东西越大、后头的越小，贴在页面上的不变。要在画任何东西之前架好 */
  look(o: Shot) {
    const { yaw = 0, pitch = 0, roll = 0, x = 0, y = 0, z = 0, piv = [0, 0, 0] } = o; this.cam = CAM / clamp(o.wide ?? 1, 0.5, 2.4);
    if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) + Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-4) { this.eye = null; return this; }
    const m = turn(pitch, yaw, roll), v = spin3(m, piv); this.eye = { m, q: quat(pitch, yaw, roll), at: [piv[0] - v[0] + x, piv[1] - v[1] + y, piv[2] - v[2] + z] }; return this;
  }
  /** 台上的一点，从现在的机位看过去在哪儿 */
  E(p: V3): V3 { const e = this.eye; if (!e) return p; const v = spin3(e.m, p); return [v[0] + e.at[0], v[1] + e.at[1], v[2] + e.at[2]]; }
  /** 反过来：镜头跟前的一点，在台上是哪儿（“攥在你手里”的东西要跟着镜头走） */
  un(v: V3): V3 { const e = this.eye; if (!e) return v; const { m, at } = e, x = v[0] - at[0], y = v[1] - at[1], z = v[2] - at[2]; return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]; }
  M(m?: M3): M3 { return this.eye ? (m ? mulM(this.eye.m, m) : this.eye.m) : m || FLAT; }
  /** 贴在玻璃上的（手指点出来的）：不管机位怎么歪都在手指底下 */
  glass(f: () => void) { const e = this.eye, c = this.cam; this.eye = null; this.cam = CAM; f(); this.eye = e; this.cam = c; return this; }
  /** 照片里的人是有厚薄的：f 里画的东西，比 z 离镜头近的那截挡在人前面，远的那截还在人背后。
   *  水绕着人转、藤从肩后绕到身前、兵器从背后抡到脸前，都靠它。做法是把近的那截另记一张小图，收尾时照着它把人让开 */
  ahead(f: () => void, z = -0.25) {
    if (!this.folk || this.slab !== null) { f(); return this; }
    const save = () => ({ ...this, post: { ...this.post, waves: [...this.post.waves] } }), a = save(); f(); const c = save(), E = LAYERS.map((l) => this[l]);
    Object.assign(this, a); LAYERS.forEach((l) => { this[l] = []; }); this.slab = z; f(); const got = LAYERS.flatMap((l) => this[l]);
    Object.assign(this, c); LAYERS.forEach((l, i) => { this[l] = E[i]; }); this.fore = [...this.fore, ...got]; return this;
  }
  /** 正在记“人前面”的时候：这一点算不算在前面（交界的地方过渡一下） */
  private fro(z: number) { return this.slab === null ? 1 : seg(z, this.slab - 0.07, this.slab + 0.07); }
  /** 落在画面上哪儿（光斑和冲击波是平贴的，用这个），第三个数是放大几倍 */
  see(p: V3): V3 { const q = this.E(p), s = this.cam / Math.max(0.2, this.cam - q[2]); return [q[0] * s, q[1] * s, s]; }
  /** 从 a 走到 c 的一条线，站在它旁边、又正对着镜头的那个方向（台上的坐标）。线往里走的时候也算得对 */
  side(a: V3, c: V3): V3 {
    const p = this.E(a), q = this.E(c), T = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], V = [p[0], p[1], p[2] - this.cam], x = V[1] * T[2] - V[2] * T[1], y = V[2] * T[0] - V[0] * T[2], z = V[0] * T[1] - V[1] * T[0], l = Math.hypot(x, y, z) || 1, m = this.eye?.m;
    return m ? [(m[0] * x + m[1] * y + m[2] * z) / l, (m[3] * x + m[4] * y + m[5] * z) / l, (m[6] * x + m[7] * y + m[8] * z) / l] : [x / l, y / l, z / l];
  }
  /** 一个个排好的小件：位置（和朝向）换成从机位看过去的 */
  private swing(d: Float32Array, step: number, at = 0, how?: 'quat' | 'mat', m = 0) {
    const e = this.eye; if (!e) return d;
    for (let i = 0; i < d.length; i += step) { const j = i + at, [x, y, z] = this.E([d[j], d[j + 1], d[j + 2]]); d[j] = x; d[j + 1] = y; d[j + 2] = z; const k = i + m; if (how === 'quat') { const [a, b, c, w] = e.q, p = d[k], q = d[k + 1], r = d[k + 2], u = d[k + 3]; d[k] = w * p + a * u + b * r - c * q; d[k + 1] = w * q - a * r + b * u + c * p; d[k + 2] = w * r + a * q - b * p + c * u; d[k + 3] = w * u - a * p - b * q - c * r; } else if (how === 'mat') d.set(mulM(e.m, d.subarray(k, k + 9) as M3), k); }
    return d;
  }
  /** 这一页怎么变。x y z v u：五组数，各种变法自己认 */
  sheet(id: string, x?: number[], y?: number[], z?: number[], v?: number[], u?: number[]) { this.need.add('p:' + id); if (id === 'frost' || id === 'rime') this.need.add('art:grain'); this.paper = { id, x, y, z, v, u }; return this; }
  /** 同一种块，但是当成画面里的东西画，不碰底下那一页 */
  loose(all: Slab[]) { if (!all.length) return this; this.need.add('slab'); const t = packSlabs(all, FLAT); if (this.eye) for (const d of [t.one, t.many]) for (let i = 0; i < d.length; i += SLAB_N) { const o = this.on(d[i] + d[i + 2] / 2, d[i + 1] + d[i + 3] / 2), q = this.E([o[0] + d[i + 4], o[1] + d[i + 5], d[i + 6]]); d[i + 4] = q[0] - o[0]; d[i + 5] = q[1] - o[1]; d[i + 6] = q[2]; d.set(mulM(this.eye.m, d.subarray(i + 8, i + 17)), i + 8); } this.main.push((lab) => lab.loose(this, t)); return this; }
  slabs(all: Slab[]) { if (!all.length) return this; this.need.add('slab'); const k = this.k; this.tiles = packSlabs(k < 1 ? all.map((s) => ({ ...s, k: (s.k ?? 1) * k })) : all, FLAT); return this; }
  /** 一撮撮的毛 / 羽毛 / 叶子 / 花瓣：实心的，会挡住后面。先给的先画 */
  tufts(L: Tuft[], o: { kind?: 0 | 1 | 2 | 3; k?: number; over?: boolean } = {}) {
    const k = (o.k ?? 1) * this.k; if (!L.length || k <= 0.01) return this;
    this.need.add('tuft'); const d = this.swing(packTufts(L), TUFT_N) as Float32Array<ArrayBuffer>, { cam, cx, cy, h, R, t, A, B, W } = this;
    (o.over ? this.over : this.main).push((lab, s, b) => { const p = lab.prog('tuft').use(); lab.noiseTo(p); p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).f('uT', t % 600).f('uK', k).i('uKind', o.kind || 0).v3('cA', A).v3('cB', B).v3('cW', W); lab.tufts(d); });
    return this;
  }
  /** 一条条毛尾巴。按给的先后叠。wide：身子加上毛尖一共多宽 */
  fur(L: { p: V3[]; wide: (f: number) => number; k?: number; lit?: number; rim?: number; seed?: number; long?: number }[], o: { k?: number; c?: V3; shade?: V3; over?: boolean; locks?: number } = {}) {
    const k = (o.k ?? 1) * this.k; if (!L.length || k <= 0.01) return this;
    this.furry = true; this.need.add('fur'); const { cx, cy, h, R, A, W } = this, D = L.map((l) => { const n = l.p.length, d = new Float32Array(n * 12), P = l.p.map(([x, y, z]) => { return this.see([x, y, z]); }); for (let i = 0; i < n; i++) { const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / q, ny = (c[0] - a[0]) / q, f = i / (n - 1), w = l.wide(f) * p[2]; d.set([p[0] + nx * w, p[1] + ny * w, f, 1, w, w, p[0] - nx * w, p[1] - ny * w, f, -1, -w, w], i * 12); } return d; });
    (o.over ? this.over : this.main).push((lab, s, b) => { const p = lab.prog('fur').use(); lab.noiseTo(p); p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).v3('cA', A).v3('cW', W).v3('uC', o.c || [0.97, 0.975, 1]).v3('uSh', o.shade || [0.42, 0.45, 0.62]); L.forEach((l, i) => { p.f('uK', k * (l.k ?? 1)).f('uSd', mod(l.seed ?? i * 0.37)).v4('uF', o.locks ?? 9, l.lit ?? 1, l.rim ?? 0.1, l.long ?? 8); lab.strip(D[i]); }); });
    return this;
  }
  /** 框的四边：从 (sx, sy) 最近的地方往两头走。g 走到几成 */
  rim(q: Box, from: [number, number] | null, g = 1, pad = 0): V3[][] {
    const [x, y, w, h] = [q[0] - pad, q[1] - pad, q[2] + pad * 2, q[3] + pad * 2], r = Math.min(q[4] + pad, w / 2, h / 2), P: [number, number][] = [], arc = (cx: number, cy: number, a: number) => { const n = r > 3 ? 5 : 1; for (let i = 0; i <= n; i++) P.push([cx + Math.cos(a + (i / n) * 1.5708) * r, cy + Math.sin(a + (i / n) * 1.5708) * r]); }, line = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 34)); for (let i = 1; i < n; i++) P.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); };
    arc(x + w - r, y + r, -1.5708); line(x + w, y + r, x + w, y + h - r); arc(x + w - r, y + h - r, 0); line(x + w - r, y + h, x + r, y + h); arc(x + r, y + h - r, 1.5708); line(x, y + h - r, x, y + r); arc(x + r, y + r, 3.1416); line(x + r, y, x + w - r, y);
    let i0 = 0; if (from) { let d = 1e9; P.forEach((p, i) => { const e = Math.hypot(p[0] - from[0], p[1] - from[1]); if (e < d) { d = e; i0 = i; } }); }
    const n = P.length, half = Math.ceil(n / 2), at = (i: number) => this.on(...P[((i % n) + n) % n]), m = half * Math.max(0, Math.min(1, g)), go = (s: number) => { const L: V3[] = [at(i0)]; for (let j = 1; j <= Math.floor(m); j++) L.push(at(i0 + j * s)); const f = m - Math.floor(m); if (f > 0.02 && m < half) { const a = at(i0 + Math.floor(m) * s), c = at(i0 + (Math.floor(m) + 1) * s); L.push([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, 0]); } return L; };
    return g >= 1 && !from ? [[...P.map((_, i) => at(i)), at(0)]] : [go(1), go(-1)];
  }
  /* ---------- 真火、真水、立体件 ---------- */
  /** 一团团火和烟。先给的先画（在后头）。loop：循环着烧 */
  puffs(id: Reel, L: Puff[], o: { k?: number; a?: V3; b?: V3; w?: V3; /** 烟是什么颜色 */ ash?: V3; /** 照在烟上的光 */ sun?: V3; layer?: Layer; wet?: number } = {}) {
    const k = (o.k ?? 1) * this.k, n = reel(id).n, loop = id === 'fire' || id === 'blaze'; L = L.filter((p) => (p.k ?? 1) > 0.004 && this.fro(p.at[2]) > 0.5 && (p.f < 0 || loop || p.f < n)); if (!L.length || k <= 0.004) return this;
    this.need.add('puff').add('art:' + id); const d = this.swing(packPuffs(id, L), PUFF_N) as Float32Array<ArrayBuffer>, { cam, cx, cy, h, R, t, A, B, W } = this, S = reel(id);
    (o.wet ? this.wet : this[o.layer || 'main']).push((lab, s, b) => {
      const T = lab.art(id); if (!T) return; const p = lab.prog('puff').use(); lab.noiseTo(p); lab.bind(p, 'uAr', 1, T.tex);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).f('uT', t % 600).f('uK', k).f('uWet', o.wet || 0).i('uLoop', loop ? 1 : 0).v4('uG', S.cols, Math.ceil(S.n / S.cols), S.n, S.e || 1).v3('cA', o.a || A).v3('cB', o.b || B).v3('cW', o.w || W).v3('uSm', o.ash || [0.36, 0.33, 0.34]).v3('uLc', o.sun || this.key); lab.puffs(d);
    });
    if (o.wet) this.need.add('aqua').add('art:grain');
    return this;
  }
  /** 水珠：圆的，飞得快就拉长 */
  drops(L: { at: V3; size: number; k?: number; long?: number; rot?: number }[], k = 1) { return this.puffs('slam', L.map((p) => ({ at: p.at, size: p.size * (p.long || 1), wide: 1 / (p.long || 1), rot: p.rot, f: -1, k: p.k })), { wet: 1, k }); }
  /** 一股水：记厚度，合成的时候才折射 */
  stream(pts: Pt3[], o: { wide: (f: number) => number; k?: number; fade?: (f: number) => number; len?: number; seed?: number }) {
    const k = (o.k ?? 1) * this.k; if (pts.length < 2 || k <= 0.004) return this; this.need.add('floww').add('aqua').add('art:grain'); const [d, long] = this.ribbon(pts, o.wide, o.fade), { cx, cy, h, R, t } = this;
    this.wet.push((lab, s, b) => { const p = lab.prog('floww').use(); lab.noiseTo(p); p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uT', t % 600).f('uK', k).f('uLen', o.len ?? long).f('uSd', mod(this.seed + (o.seed || 0) * 0.31)); lab.strip(d); });
    return this;
  }
  /** 摆一缸水：y 是水面跟卡（或者那一页）碰在多高；dip：往下看多少（弧度）；lean：卡歪了多少，水面不跟着歪 */
  basin(y: number, dip?: number, lean?: number, x?: number) { return basin(this.cam, y, dip, lean, x); }
  /** 一整面水，斜着往下看得见的那种。
   *  卡里头那一层、卡外头那一层用同一套数算，拼起来就是连着的。z：只画卡前头（正）或者后头（负）的那一段 */
  pool(A: Basin, o: { /** 立在水里的卡：左、下、右、上 */ card?: [number, number, number, number]; /** 涟漪算多大一块 */ size?: number; amp?: number; swell?: number; fine?: number; murk?: number; far?: number; soft?: number; thick?: number; shine?: number; shaft?: [number, number, number, number]; /** 只有一汪：中心、多宽、多深 */ rim?: [number, number, number, number]; z?: [number, number]; k?: number; id?: string; stir?: PoolIn['stir']; layer?: Layer }) {
    this.pond = true;
    const k = (o.k ?? 1) * this.k; if (k <= 0.004) return this; this.need.add('pool').add('ripple').add('art:sky').add('art:studio').add('art:swell').add('art:grain'); this.furry = true;
    const W = o.size ?? 3.4, fro = this.slab !== null, z: [number, number] = o.z ? [...o.z] : [-60, 60]; if (fro) { z[0] = Math.max(z[0], 0); if (z[0] >= z[1]) return this; }
    const q: PoolIn = { id: (o.id || 'pool') + this.seed.toFixed(5), t: this.t, cam: this.cam, at: A.at, up: A.up, ax: A.ax, fw: A.fw, box: [-W / 2, -W * 0.42, W, W * 0.84], card: o.card || [-60, -60, 60, 60], amp: o.amp ?? 0.10, swell: o.swell ?? 0.16, fine: o.fine ?? 0.42, murk: o.murk ?? 1, far: o.far ?? 2.2, soft: o.soft ?? 10, thick: o.thick ?? 0.55, shine: o.shine ?? 1, shaft: o.shaft || [0, 0, 0, 0.8], rim: o.rim || [0, 0, 0, 1], z, k, stir: o.stir || (() => []) };
    this[o.layer || 'over'].push((lab, s, b) => lab.pool(this, q, s, b)); return this;
  }
  /** 立体的水：f 往里添水带、水珠、水冠（位置都要先过一遍 b.E）。at：兵器在多深，比它远的画在兵器后头，比它近的画在前头 */
  liquid(f: (B: Body) => void, o: { k?: number; at?: number; spin?: number; flow?: number; layer?: Layer; back?: Layer; /** 不分前后，一回画完 */ whole?: boolean; /** 永远在人身后，不往脸前头绕 */ behind?: boolean } = {}) {
    const k = (o.k ?? 1) * this.k; if (k <= 0.01 || (o.behind && this.slab !== null)) return this; const B = new Body(); f(B); if (!B.ix.length) return this;
    this.need.add('liq').add('meld').add('art:sky').add('art:studio').add('art:swell').add('art:grain'); this.furry = true; const at = o.at ?? 0, near = this.slab ?? -60, z = { cam: this.cam, k, spin: o.spin ?? 0.35 + 0.25 * Math.sin(this.t * 0.5), flow: o.flow ?? 1, near };
    if (o.whole) { this[o.layer || 'over'].push((lab, s, b) => lab.liquid(this, B, { ...z, z: [-60, 60] }, s, b)); return this; }
    this[o.back || 'back'].push((lab, s, b) => lab.liquid(this, B, { ...z, z: [-60, at] }, s, b)); this[o.layer || 'over'].push((lab, s, b) => lab.liquid(this, B, { ...z, z: [at, 60] }, s, b)); return this;
  }
  /** 雕好的立体件。shadow：影子往哪儿偏、多深 */
  solids(L: Solid[], o: { k?: number; key?: V3; edge?: V3; sun?: V3; spin?: number; shadow?: V3; layer?: Layer; a?: V3 } = {}) {
    // 叶子、花、羽毛是真的薄片，另外一套画法：虚实差不多的归成一堆，一堆画一回
    if (L.some((s) => isSoft(s.mat))) { const F = L.filter((s) => isSoft(s.mat) && s.size > 0.001), B = (s: Solid) => ((s.blur ?? 0) < 0.8 ? 0 : (s.blur ?? 0) < 2.6 ? 1 : 2); for (const n of [2, 0, 1]) { const Q = F.filter((s) => B(s) === n); if (!Q.length) continue; const lo = Math.min(...Q.map((s) => s.at[2])); this.grove((G) => scatter(G, Q), { k: o.k, key: o.key, edge: o.edge, sun: o.sun && [o.sun[0], o.sun[1], o.sun[2]], layer: o.layer, wall: o.shadow && !n ? Math.min(0, lo - 0.05) : undefined, dark: o.shadow?.[2], blur: n ? Q.reduce((a, s) => a + s.blur!, 0) / Q.length : 0 }); } L = L.filter((s) => !isSoft(s.mat)); if (!L.length) return this; }
    const k = (o.k ?? 1) * this.k; L = L.filter((s) => (s.k ?? 1) > 0.004 && s.size > 0.001 && this.fro(s.at[2]) > 0.5); if (!L.length || k <= 0.004) return this;
    this.need.add('solid').add('art:carve'); const d = this.swing(packSolids(L), SOLID_N, 0, 'quat', 4) as Float32Array<ArrayBuffer>, { cam, cx, cy, h, R, t, A, W, key, edge, sun, amb } = this;
    this[o.layer || 'main'].push((lab, s, b) => {
      const T = lab.art('carve'); if (!T?.more) return; const p = lab.prog('solid').use(), pg = lab.page; lab.noiseTo(p); lab.bind(p, 'uC', 1, T.tex); lab.bind(p, 'uD', 2, T.more); lab.bind(p, 'uPg', 3, pg ? pg.tex : T.more);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).f('uT', t % 600).f('uK', k).f('uSpin', o.spin ?? 0.35 * Math.sin(t * 0.8)).f('uPk', pg ? amb : 0).f('uDy', this.day ? 1 : 0).v3('uL', o.sun || [sun[0] * 3, sun[1] * 3, sun[2] * 3]).v3('uKy', o.key || key).v3('uRm', o.edge || edge || A).v3('cA', o.a || A).v3('cW', W);
      if (o.shadow) { p.v3('uSh', o.shadow); lab.solids(d); } p.v3('uSh', [0, 0, 0]); lab.solids(d);
    });
    return this;
  }
  private ribbon(pts: Pt3[], wide: (f: number) => number, fade?: (f: number) => number): [Float32Array<ArrayBuffer>, number] {
    const n = pts.length, d = new Float32Array(n * 12), P = pts.map(([x, y, z = 0]) => { return this.see([x, y, z]); }); let long = 0;
    for (let i = 1; i < n; i++) long += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let i = 0; i < n; i++) { const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, f = i / (n - 1), w = wide(f) * p[2], v = (fade ? fade(f) : 1) * this.fro(pts[i][2] ?? 0); d.set([p[0] + nx * w, p[1] + ny * w, f, 1, v, w, p[0] - nx * w, p[1] - ny * w, f, -1, v, w], i * 12); }
    return [d, long];
  }
  /* ---------- 光、火、烟、水 ---------- */
  field(id: string, o: FieldOpt = {}) {
    const k = (o.k ?? 1) * this.k;
    if (k <= 0.004 || (this.slab !== null && !(id === 'fern' && this.slab < 0))) return this; if (id === 'fern') this.need.add('art:grain');
    const { w, h, cx, cy, t, A, B, W } = this, R = this.R * (o.r ?? 1), [ax, ay] = o.at || [0, 0], X = o.x || [], Y = o.y || [], sd = mod(this.seed + (o.seed || 0)), ox = cx + ax * this.R, oy = h - cy + ay * this.R, q = o.q ?? Math.max(0, this.q);
    this.need.add('f:' + id);
    (o.over ? this.over : SOFT.has(id) ? this.soft : this.back).push((lab, s, b) => {
      const p = lab.prog('f:' + id).use();
      lab.noiseTo(p); if (id === 'holo') lab.glyphTo(p, 1); if (id === 'fern' && !lab.grainTo(p)) return;
      p.v2('uO', ox * s, oy * s).v2('uS', b.w, b.h).f('uR', R * s).f('uRo', o.ro || 0).f('uT', t % 600).f('uQ', q).f('uG', o.g ?? 1).f('uK', k).f('uSd', sd).v3('cA', o.a || A).v3('cB', o.b || B).v3('cW', o.w || W)
        .v4('uX', X[0] || 0, X[1] || 0, X[2] || 0, X[3] || 0).v4('uY', Y[0] || 0, Y[1] || 0, Y[2] || 0, Y[3] || 0).v2('uE', w / 2 / R, h / 2 / R);
      lab.square();
    });
    return this;
  }
  /* ---------- 粒子 ---------- */
  bits(o: BitOpt): this {
    if (this.slab !== null && !(o.raw && o.spr === 'spark')) return this; // 散着的光点不算挡住人，兵器尖上那颗星算
    if (Array.isArray(o.spr)) { const L = o.spr; L.forEach((spr, i) => this.bits({ ...o, spr, n: o.n / L.length, seed: (o.seed || 0) + i * 3.7 })); return this; }
    const loop = o.age === undefined, life = o.life ?? 1.2;
    if (!loop && (o.age! < 0 || o.age! > life + (o.spread || 0))) return this;
    const k = (o.k ?? 1) * this.k * (o.way === undefined || o.way === 'burst' ? thin(o) : 1), n = o.fixed ? o.n : Math.max(1, Math.round(o.n * this.dense));
    if (k <= 0.004) return this;
    this.need.add('bits');
    const { cam, cx, cy, h, R, t, A, B, W, core: glow } = this, way = o.way || 'burst', at = o.raw ? o.at || [0, 0, 0] : this.E(o.at || [0, 0, 0]), c = o.c || [W, A, B], sd = mod(this.seed * 0.7 + (o.seed || 0) * 0.137 + 0.11), spr = !o.spr || o.spr === 'glow' ? -1 : o.spr === 'disc' ? -2 : o.spr === 'bubble' ? -3 : spriteAt(o.spr), m = o.raw ? o.m || FLAT : this.M(o.m);
    (o.layer ? this[o.layer] : o.over ? this.over : this.main).push((lab, s, b) => {
      const th: Real | null = o.thing ? lab.thing(o.thing) : null;
      if (o.thing && !th) return;
      const p = lab.prog('bits').use();
      lab.atlasTo(p, 1);
      if (th) { lab.bind(p, 'uPts', 2, th.pts); lab.bind(p, 'uPc', 3, th.cols); const F = o.fit || [1, 1, 0, 0]; p.i('uPw', PTS_W).i('uPn', th.n).v4('uFit', F[0] * (th.w / th.h), F[1], F[2], F[3]); }
      else { p.i('uPts', 2).i('uPc', 3).i('uPw', 1).i('uPn', 1); }
      p.f('uT', t % 600).f('uAge', loop ? t % 600 : o.age!).f('uLife', life).f('uSpread', o.spread ?? 0).f('uLoop', loop ? 1 : 0).f('uV0', o.v?.[0] ?? 0.5).f('uV1', o.v?.[1] ?? 2).f('uR0', o.r?.[0] ?? 0).f('uR1', o.r?.[1] ?? 1)
        .f('uDrag', o.drag ?? 2).f('uGrav', o.grav ?? 0).f('uTurb', o.turb ?? 0).f('uFreq', o.freq ?? 1.6).f('uS0', o.size?.[0] ?? 0.012).f('uS1', o.size?.[1] ?? 0.05).f('uLong', o.long ?? 0).f('uSpin', o.spin ?? 0).f('uTw', o.tw ?? 0).f('uFlip', o.flip ?? 0).f('uIn', o.fin ?? 0.06).f('uOut', o.fout ?? 1.4)
        .f('uCone', o.cone ?? 1).f('uW', o.w ?? 0).f('uSd', sd).f('uBr', o.br ?? 1).f('uSolid', Number(o.solid || 0)).f('uGlow', glow).f('uR', R * s).f('uK', k).f('uMixB', o.mix ?? 0.3).f('uCam', cam).f('uArms', o.arms ?? 2).f('uWarm', o.warm ?? 0)
        .v3('uPos', at).v3('uBox', o.box || (way === 'gather' ? [1, 1, 1] : [0, 0, 0])).v3('uDir', o.dir || [0, 1, 0]).v3('c0', c[0]).v3('c1', c[1]).v3('c2', c[2]).v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).i('uMode', WAY[way]).i('uSpr', spr).i('uSprN', o.kinds ?? 1);
      p.m3('uM', m);
      lab.many(n);
    });
    return this;
  }
  /* ---------- 实物 ---------- */
  prop(name: string, o: PropOpt) {
    const k = (o.k ?? 1) * this.k;
    if (k <= 0.01 || this.fro(o.at?.[2] ?? 0) < 0.5) return this;
    this.need.add('prop').add('band');
    const { cam, cx, cy, h, R, t, A, B, W, key, edge } = this; if (this.eye) o = { ...o, m: this.M(o.m), at: this.E(o.at || [0, 0, 0]), ghosts: o.ghosts?.map((g) => ({ ...g, m: this.M(g.m), at: this.E(g.at || o.at || [0, 0, 0]) })) };
    this[o.layer || 'main'].push((lab, s, b) => {
      const th = lab.thing(name);
      if (!th) return;
      const p = lab.prog('prop').use(), ar = th.w / th.h, pair = o.half !== undefined && PAIR.get(name);
      lab.noiseTo(p); lab.bind(p, 'uIm', 1, th.tex); lab.bind(p, 'uNo', 2, th.nrm);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).v3('cA', A).v3('cB', B).v3('cW', W).f('uT', t % 600).v3('uL', o.light || [Math.sin(t * 0.9) * 1.6, 1.5, 2]).v3('uTone', o.tone || [1, 1, 1]).f('uSpirit', o.spirit ? 1 : 0).f('uDis', o.dis ?? 0).f('uEm', o.em ?? 0.25).f('uRim', o.rim ?? 0.6).f('uSweep', o.sweep ?? -1).f('uFl', o.flash ?? 0).f('uInk', th.ink ?? 0).f('uCrop', o.crop ?? 2).f('uOut', o.out ?? 1).f('uMet', o.met ?? 0).f('uSide', 0).f('uShw', 0).f('uBl', o.blur ?? 0).f('uSpin', o.spin ?? 0.4 * Math.sin(t * 0.8)).v3('uKy', o.key || key).v3('uRm', o.edge || edge || A).v3('uHalf', pair ? [pair.x1, pair.x0, o.half ? 1 : -1] : [0, 0, 0]);
      const one = (m: M3, at: V3, size: number, pad: number, kk: number, halo: number, gh: number) => { p.v2('uZ', size * ar, size).v3('uPos', at).f('uPad', pad).f('uK', kk).f('uHalo', halo).f('uGh', gh); p.m3('uM', m); lab.square(); };
      const m = o.m || FLAT, at = o.at || [0, 0, 0];
      if (o.shadow) { p.f('uShw', o.shadow[2]); one(m, [at[0] + o.shadow[0], at[1] + o.shadow[1], at[2]], o.size, 1.12, k, 0, 0); p.f('uShw', 0); }
      if (o.halo) one(m, at, o.size, 1.35, k, o.halo * (1 - 0.72 * (th.ink ?? 0)), 0);
      for (const g of o.ghosts || []) one(g.m, g.at || at, g.size || o.size, 1, k, 0, g.k);
      // 厚度：往背后叠几层侧面，斜着看就是一件有棱有角的东西
      if (o.deep && k > 0.6) { const n = clamp(Math.ceil((Math.hypot(m[6], m[7]) * o.deep * o.size * R * s) / 1.4), 2, 9); /* 侧面露出来几个点就垫几层，正对着的时候用不着那么多 */ for (let i = n; i > 0; i--) { p.f('uSide', 0.35 + 0.65 * (1 - i / n)); const e = (o.deep * i) / n; one(m, [at[0] - m[6] * e, at[1] - m[7] * e, at[2] - m[8] * e], o.size, 1, k, 0, 0); } p.f('uSide', 0); }
      one(m, at, o.size, 1, k, 0, 0);
      // 护手上那道交叉的星芒：是光，会呼吸；兵器一闪它也跟着亮
      if (th.glint && !o.spirit) {
        const G = th.glint, z = o.size, pt = (x: number, y: number): V3 => { const X = x * ar * z, Y = y * z, Z = cam - (at[2] + m[2] * X + m[5] * Y), s = cam / Math.max(0.2, Z); return [(at[0] + m[0] * X + m[3] * Y) * s, (at[1] + m[1] * X + m[4] * Y) * s, s]; }, c = pt(G.x, G.y), q = lab.prog('band').use(), up = (0.7 + 0.3 * Math.sin(t * 2.3) + 0.35 * Math.max(0, Math.sin(t * 7.1)) ** 8 + (o.flash || 0) * 2) * k * (1 - Math.min(1, (o.dis ?? 0) * 1.6));
        lab.noiseTo(q); q.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).v3('cA', A).v3('cB', B).v3('cW', W).f('uT', t % 600).f('uK', up).f('uLen', s).f('uSd', 0).i('uMat', 10);
        G.tips.forEach(([x, y], i) => { const e = pt(x, y), g = 1.12 + 0.1 * Math.sin(t * 3.1 + i * 1.7), dx = (e[0] - c[0]) * g, dy = (e[1] - c[1]) * g, l = Math.hypot(dx, dy) || 1, N = 9, d = new Float32Array(N * 12); for (let j = 0; j < N; j++) { const f = j / (N - 1), w = z * c[2] * 0.045 * (1 - f) ** 0.8 + 0.004, v = 1.5 * (1 - f * f); d.set([c[0] + dx * f - (dy / l) * w, c[1] + dy * f + (dx / l) * w, f, 1, v, w, c[0] + dx * f + (dy / l) * w, c[1] + dy * f - (dx / l) * w, f, -1, v, w], j * 12); } lab.strip(d); });
      }
    });
    return this;
  }
  /** 真的藤、叶子、花、羽毛：f 往里添。at：兵器在多深，比它远的先画、比它近的后画（不写就一回画完）。z：只要这一段深浅 */
  grove(f: Grove | ((G: Grove) => void), o: GroveOpt & { k?: number; at?: number; z?: [number, number]; layer?: Layer; back?: Layer } = {}) {
    const k = (o.k ?? 1) * this.k; if (k <= 0.01) return this; let G: Grove; if (typeof f === 'function') f((G = new Grove())); else G = f; if (G.empty) return this; const sc = this.sown(), near = this.slab ?? -60, z = o.z || [-60, 60];
    const go = (a: number, c: number, l: Layer, wall?: number) => { if (a < c) this[l].push((lab, s, b) => lab.grove(sc, G, { ...o, wall, k, near, z: [a, c] }, s, b)); }; if (o.at === undefined) go(z[0], z[1], o.layer || 'main', o.wall); else { go(z[0], Math.min(z[1], o.at), o.back || 'back', o.wall); go(Math.max(z[0], o.at), z[1], o.layer || 'over'); } return this;
  }
  private sown(): Sown { this.need.add('leaf').add('stem').add('wall').add('meld').add('art:leaf').add('art:sky'); this.furry = true; const { cam, cx, cy, h, R, t, A, W, key, edge, amb, sun, eye, full } = this; return { cam, cx, cy, h, R, t, A, W, key, edge, amb, sun, eye, full }; }
  /** 立体的兵器：几件一起画，自己分前后 */
  model(L: Part[], o0: ModelOpt & { layer?: Layer; /** 扎进页面里：页面后头的那截不画 */ floor?: boolean; /** 缠在兵器上的藤和叶子：跟它一起画，谁挡谁都是真的 */ grove?: Grove; bush?: GroveOpt } = {}) {
    let o = o0; if (o0.floor || this.slab !== null) { const m = this.M(), n: V3 = [m[6], m[7], m[8]], q = this.E([0, 0, o0.floor ? Math.max(0, this.slab ?? 0) : this.slab!]); o = { ...o0, ...(this.slab !== null ? { halo: 0 } : {}), ground: [...n, n[0] * q[0] + n[1] * q[1] + n[2] * q[2]] }; }
    const k = (o.k ?? 1) * this.k; if (!L.length || k <= 0.01) return this;
    this.need.add('steel').add('meld').add('art:shop'); for (const p of L) this.need.add('mesh:' + p.id);
    const { cam, cx, cy, h, R, t, A, W, key, edge, amb } = this, via = (P: Part[]) => (this.eye ? P.map((q) => ({ ...q, m: this.M(q.m), at: this.E(q.at) })) : P), P = via(L), bush = o0.grove && !o0.grove.empty ? { sc: this.sown(), G: o0.grove, o: { dis: o0.dis, key: o0.key, edge: o0.edge, ...o0.bush, k, near: this.slab ?? -60, z: [-60, 60] as [number, number] } } : undefined, O = this.eye && o.ghosts ? { ...o, ghosts: o.ghosts.map((g) => ({ ...g, parts: via(g.parts) })) } : o; this[o.layer || 'main'].push((lab, s, b) => lab.steel({ cam, cx, cy, h, R, t, A, W, key, edge, amb }, P, O, k, s, b, bush)); return this;
  }
  /** 一只手。返回关节的位置，好让牌跟着指尖走 */
  hand(o: HandOpt) {
    const k = (o.k ?? 1) * this.k, d = joints(o);
    if (k <= 0.01) return d;
    this.need.add('hand');
    const { cam, cx, cy, h, R, t, A, B, W } = this, J = this.swing(d.slice(), 4), box = frame(J, cam, o.part);
    this.main.push((lab, s, b) => {
      const p = lab.prog('hand').use();
      lab.noiseTo(p);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).v4('uBox', ...box).f('uZ', o.size).f('uT', t % 600).f('uK', k).f('uTip', o.tip || 0).v3('cA', A).v3('cB', B).v3('cW', W).v3('uL', o.lit || [0, 0.6, 1.4]).i('uPart', o.part === 'rest' ? 1 : o.part === 'thumb' ? 2 : 0);
      for (let i = 0; i < 24; i++) p.v4(`uJ[${i}]`, J[i * 4], J[i * 4 + 1], J[i * 4 + 2], J[i * 4 + 3]);
      lab.square();
    });
    return d;
  }
  /** 一叠牌 */
  deck(all: Leaf[], o: { k?: number; over?: boolean; lit?: V3 } = {}) {
    const k = (o.k ?? 1) * this.k, d = this.swing(pack(all), LEAF_N, 0, 'mat', 4) as Float32Array<ArrayBuffer>;
    if (!d.length || k <= 0.01) return this;
    this.need.add('deck');
    const { cam, cx, cy, h, R, A, B, W } = this;
    (o.over ? this.over : this.main).push((lab, s, b) => { const p = lab.prog('deck').use(); p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).f('uCam', cam).f('uK', k).v3('cA', A).v3('cB', B).v3('cW', W).v3('uL', o.lit || [0, 0.8, 1.8]); lab.leaves(p, d); });
    return this;
  }
  /** 一条带子：沿着 pts 走。wide：从头到尾多宽；mat：0 光丝 1 水 2 龙鳞 3 皮鞭 4 火苗绸带 5 细线 */
  band(pts: Pt3[], o: { wide: (f: number) => number; mat?: number; k?: number; fade?: (f: number) => number; a?: V3; b?: V3; w?: V3; len?: number; over?: boolean; seed?: number; layer?: Layer }) {
    const n = pts.length, k = (o.k ?? 1) * this.k;
    if (n < 2 || k <= 0.004) return this;
    this.need.add('band');
    const d = new Float32Array(n * 12), P = pts.map(([x, y, z = 0]) => { return this.see([x, y, z]); });
    let long = 0;
    for (let i = 1; i < n; i++) long += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let i = 0; i < n; i++) {
      const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, f = i / (n - 1), w = o.wide(f) * p[2], v = (o.fade ? o.fade(f) : 1) * this.fro(pts[i][2] ?? 0);
      d.set([p[0] + nx * w, p[1] + ny * w, f, 1, v, w, p[0] - nx * w, p[1] - ny * w, f, -1, v, w], i * 12);
    }
    const { cx, cy, h, R, t, A, B, W } = this;
    (o.layer ? this[o.layer] : o.over ? this.over : this.main).push((lab, s, b) => {
      const p = lab.prog('band').use();
      lab.noiseTo(p);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).v3('cA', o.a || A).v3('cB', o.b || B).v3('cW', o.w || W).f('uT', t % 600).f('uK', k).f('uLen', o.len ?? long).f('uSd', mod(this.seed + (o.seed || 0) * 0.31)).i('uMat', o.mat ?? 0);
      lab.strip(d);
    });
    return this;
  }

  /** 夹在两条线中间的一整片：刃扫过的刀光。近的地方宽、远的地方窄，不用自己算 */
  sail(A_: Pt3[], B_: Pt3[], o: { k?: number; mat?: number; fade?: (u: number) => number; a?: V3; b?: V3; w?: V3; seed?: number; over?: boolean; layer?: Layer } = {}) {
    const n = A_.length, k = (o.k ?? 1) * this.k; if (n < 2 || k <= 0.004) return this; this.need.add('band');
    const d = new Float32Array(n * 12); for (let i = 0; i < n; i++) { const f = i / (n - 1), p = this.see([A_[i][0], A_[i][1], A_[i][2] ?? 0]), q = this.see([B_[i][0], B_[i][1], B_[i][2] ?? 0]), v = o.fade ? o.fade(f) : 1; d.set([q[0], q[1], f, 1, v * this.fro(B_[i][2] ?? 0), 1, p[0], p[1], f, -1, v * this.fro(A_[i][2] ?? 0), 1], i * 12); }
    const { cx, cy, h, R, t, A, B, W } = this;
    (o.layer ? this[o.layer] : o.over ? this.over : this.main).push((lab, s, b) => { const p = lab.prog('band').use(); lab.noiseTo(p); p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).v3('cA', o.a || A).v3('cB', o.b || o.a || B).v3('cW', o.w || W).f('uT', t % 600).f('uK', k).f('uLen', 1).f('uSd', mod(this.seed + (o.seed || 0) * 0.31)).i('uMat', o.mat ?? 18); lab.strip(d); });
    return this;
  }
  /** 一大把细丝，合成一条一次画完。芯子永远只有一两个像素粗，粗细全靠外面那层光晕。len：芯子多粗 */
  web(lines: Line[], o: { k?: number; over?: boolean; a?: V3; b?: V3; w?: V3; len?: number; mat?: number; seed?: number; layer?: Layer } = {}) {
    const k = (o.k ?? 1) * this.k, L = lines.filter((l) => l.p.length > 1 && l.k > 0.01);
    if (!L.length || k <= 0.004) return this;
    this.need.add('band');
    let n = 0; for (const l of L) n += l.p.length * 2 + 2;
    const d = new Float32Array(n * 6);
    let at = 0;
    for (const l of L) {
      const P = l.p.map(([x, y, z = 0]) => { return this.see([x, y, z]); }), m = P.length;
      for (let i = 0; i < m; i++) {
        const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(m - 1, i + 1)], q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / q, ny = (c[0] - a[0]) / q, f = i / (m - 1), w = l.w * p[2], v = l.k * (l.fade ? l.fade(f) : 1) * this.fro(l.p[i][2] ?? 0);
        // 一根接一根：中间用看不见的边连起来
        if (!i) { d.set([p[0] + nx * w, p[1] + ny * w, f, 1, 0, w], at); at += 6; }
        d.set([p[0] + nx * w, p[1] + ny * w, f, 1, v, w, p[0] - nx * w, p[1] - ny * w, f, -1, v, w], at); at += 12;
        if (i === m - 1) { d.set([p[0] - nx * w, p[1] - ny * w, f, -1, 0, w], at); at += 6; }
      }
    }
    const { cx, cy, h, R, t, A, B, W } = this;
    (o.layer ? this[o.layer] : o.over ? this.over : this.main).push((lab, s, b) => {
      const p = lab.prog('band').use();
      lab.noiseTo(p);
      p.v2('uO', cx * s, (h - cy) * s).v2('uS', b.w, b.h).f('uR', R * s).v3('cA', o.a || A).v3('cB', o.b || B).v3('cW', o.w || W).f('uT', t % 600).f('uK', k).f('uLen', o.mat === 14 || o.mat === 15 ? o.len ?? 1 : (o.len ?? 1) * s).f('uSd', o.seed ?? 0).i('uMat', o.mat ?? 10);
      lab.strip(d);
    });
    return this;
  }
  /** 一个立体方块：只画朝着镜头的那几面 */
  cube(at: V3, size: number, m: M3, o: Omit<PropOpt, 'size' | 'at' | 'm'> & { face?: string } = {}) {
    for (const [f, n] of SIDES) { const N: V3 = [m[0] * n[0] + m[3] * n[1] + m[6] * n[2], m[1] * n[0] + m[4] * n[1] + m[7] * n[2], m[2] * n[0] + m[5] * n[1] + m[8] * n[2]], c: V3 = [at[0] + N[0] * size * 0.9, at[1] + N[1] * size * 0.9, at[2] + N[2] * size * 0.9]; const e = this.E(c), g = this.eye ? spin3(this.eye.m, N) : N; if (g[2] * (this.cam - e[2]) - g[0] * e[0] - g[1] * e[1] > 0) this.prop(o.face || 'icon/tile', { ...o, at: c, size, m: mulM(m, f) }); }
    return this;
  }
  /** 连成一条的线，close：首尾接上 */
  wire(p: Pt3[], w = 0.03, k = 1, o: { mat?: number; close?: boolean; over?: boolean; c?: V3 } = {}) { return this.band(o.close ? [...p, p[0]] : p, { wide: () => w, mat: o.mat ?? 0, k, over: o.over, a: o.c }); }
  /** 空间里的一个圈 */
  hoop(r: number, m: M3 = FLAT, at: V3 = [0, 0, 0], w = 0.03, k = 1, o: { mat?: number; n?: number; part?: number; from?: number; c?: V3 } = {}) { const n = o.n || 48, part = o.part ?? 1; return this.band(Array.from({ length: n + 1 }, (_, i) => { const a = (o.from || 0) + (i / n) * TAU * part, x = Math.cos(a) * r, y = Math.sin(a) * r; return [at[0] + m[0] * x + m[3] * y, at[1] + m[1] * x + m[4] * y, at[2] + m[2] * x + m[5] * y] as Pt3; }), { wide: () => w, mat: o.mat ?? 0, k, a: o.c }); }

  /* ---------- 常用的几样 ---------- */
  /** 一团光 */
  glow(x: number, y: number, r: number, k: number, c: V3 = this.A) { return this.bits({ n: 1, raw: true, fixed: true, way: 'orbit', at: [x, y, 0], r: [0, 0], size: [r, r], br: k, c: [c, c, c] }); }
  /** 一颗大亮星，带星芒 */
  star(x: number, y: number, r: number, k: number, c: V3 = this.W, spr: Sprite = 'spark') { return this.bits({ n: 1, raw: true, fixed: true, way: 'orbit', at: [x, y, 0], r: [0, 0], size: [r, r], br: k, c: [c, c, c], spr }); }
  /** 冲击波：看得见的一圈光 + 把画面推歪 */
  wave(q: number, far = 2.6, o: { k?: number; w?: number; flat?: number; at?: [number, number]; push?: number } = {}) {
    if (q <= 0 || q >= 1 || this.slab !== null) return this;
    // 没写明怎么荡的，就顺着这一招的势头：往下砸的贴着地荡开，横着甩的往一边推，打转的斜着荡
    const free = !o.at && o.flat === undefined, fl = this.flow, low = free && (fl === 'down' || fl === 'up'), e = 1 - (1 - q) ** 2.4, [x, y] = o.at || (low ? [0, -1.1] : free && (fl === 'left' || fl === 'right') ? [(fl === 'left' ? -0.9 : 0.9) * e, 0] : [0, 0]), r = e * far, thin = Math.min(1, r / 0.8);
    this.field('shock', { k: (o.k ?? 1) * (1 - q) ** 1.5 * thin ** 1.5, x: [r, (o.w ?? 0.3) * (0.4 + e) * thin, o.flat ?? (low ? 0.26 : free && fl === 'spin' ? 0.5 : free && (fl === 'left' || fl === 'right') ? 0.55 : 1)], ro: free ? (fl === 'spin' ? 0.6 : fl === 'left' || fl === 'right' ? Math.PI / 2 : 0) : 0, at: [x, y], over: true });
    if (this.full && this.post.waves.length < 4) this.post.waves.push([(this.cx + x * this.R) / this.w, 1 - (this.cy - y * this.R) / this.h, (e * far * this.R) / this.h, Math.min((o.push ?? 0.055) * (1 - q) ** 1.6 * Math.min(1, (e * far) / 0.75) ** 2, (0.3 * e * far * this.R) / this.h)]); // 圈还很小的时候别推，不然中间会被放大成一个白饼
    return this;
  }
  /** 往外迸：细小的光点拖着尾巴 + 几颗大的慢慢飘 */
  spray(s: number, o: { n?: number; v?: number; life?: number; grav?: number; k?: number; size?: number; at?: V3; dir?: V3; cone?: number; turb?: number; seed?: number; c?: [V3, V3, V3]; mix?: number; drag?: number; r?: number } = {}) {
    // 没写明往哪儿迸的，也顺着这一招的势头
    if (!o.at && !o.dir && o.cone === undefined && this.flow) { const F = FLOW[this.flow]; if (F) o = { ...o, at: F[0], dir: F[1], cone: F[2], v: (o.v ?? 3.4) * F[3] }; }
    const n = o.n ?? 900, v = o.v ?? 3.4, life = o.life ?? 1.5, z = o.size ?? 1, all = { age: s, life, at: o.at, dir: o.dir, cone: o.cone, k: o.k, c: o.c, mix: o.mix, r: [o.r ?? 0.06, 0] as [number, number] };
    this.bits({ ...all, n, v: [v * 0.26, v], drag: o.drag ?? 2.4, grav: o.grav ?? 0.6, turb: o.turb ?? 0.1, size: [0.008 * z, 0.026 * z], long: 1.6, br: 2.3, tw: 0.3, seed: o.seed });
    this.bits({ ...all, n: n * 0.12, v: [v * 0.05, v * 0.6], drag: 3, grav: (o.grav ?? 0.6) * 0.3, turb: 0.35, size: [0.016 * z, 0.075 * z], br: 1.1, tw: 0.7, life: life * 1.25, seed: (o.seed || 0) + 3 });
    return this;
  }
  /** 空气里飘的浮尘，近处的虚成大光斑 */
  dust(k = 1, n = 90, up = 0.12) { return this.bits({ n, way: 'fall', box: [this.ex, Math.max(this.up, this.down), 1.6], dir: [0.1, 1, 0], v: [up * 0.3, up], size: [0.006, 0.03], br: 0.9 * k, tw: 0.9, w: 0.08, freq: 0.7, seed: 41 }).bits({ n: n * 0.12, way: 'fall', spr: 'disc', box: [this.ex, Math.max(this.up, this.down), 1.4], dir: [0, 1, 0.2], v: [up * 0.2, up], size: [0.03, 0.12], br: 0.16 * k, tw: 0.7, w: 0.05, seed: 42 }); }
  /** 往中间聚 */
  gather(c: number, o: { n?: number; k?: number; r?: number; w?: number; seed?: number; cs?: [V3, V3, V3] } = {}) {
    if (c <= 0 || c >= 1) return this;
    const k = (o.k ?? 1) * hump(c, 0, 0.25, 1) ** 0.5;
    this.bits({ n: o.n ?? 1100, way: 'gather', age: c * 1.6, life: 1.15, spread: 0.85, r: [1.4, o.r ?? 3.4], w: o.w ?? 1.5, drag: 2.4, size: [0.007, 0.024], long: 1.9, br: 2 * k, fin: 0.25, fout: 0.25, c: o.cs, seed: 61 + (o.seed || 0) });
    return this;
  }
}
export { clamp, hump, mod, seg };
