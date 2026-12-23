// 把一张卡的特效画到一块画布上。只管“这一刻长什么样”，什么时候画、画谁由外面说了算（见 live.ts）。
import { Brush, clamp, out, seg } from './kit';
import { castMs, type Aura, type MoveId } from './catalog';
import { drawCast, drawIdle, MOVES, tint, wear } from './moves';

import type { PicOn } from './gl/lab';
export type Look = {
  /** 画布在屏幕上多大（像素），清晰度几倍 */
  w: number; h: number; dpr: number;
  aura: Aura;
  /** 每张卡一个固定的数：同一种特效在两张卡上也不会一模一样地动 */
  seed: number;
  /** 兵器插在哪张卡后头（像素）：中心、宽高。没写的话，绕着卡边画的那几种就用 hole */
  card?: number[]; /** 画的是卡面里头那一层（卡外头另有一层） */ face?: boolean;
  dark: boolean;
  /** 浓淡 */
  k: number;
  /** 要不要画星座、星兽 */
  figure: boolean;
  /** 主角的位置和大小；不给就按卡片形状自己找 */
  at?: [number, number, number];
  /** 副招缩在哪儿；null：不画 */
  side?: [number, number, number] | null;
  /** 哪儿要淡掉，把字和脸让出来：left 左边淡、corner 只留右上角、face 中间淡、foot 底下淡、edge 四边淡、base 快到底才淡 */
  shade?: 'left' | 'corner' | 'face' | 'foot' | 'edge' | 'base' | 'around';
  /** 这一页的底色和要往上面靠几成：特效暗下去的地方带着这个颜色 */ tone?: [number, number, number, number];
  /** 卡片的圆角：给了就让卡边也被照亮 */ edge?: number;
  /** 光照在哪张图上 */ pic?: PicOn;
  /** hole 只用来算远近，不真的挖空 */ whole?: boolean;
  /** 前面站着一件东西（卡、星球），这一块不画，看着就像特效在它身后：x、y（中心）、宽、高、圆角 */
  hole?: [number, number, number, number, number];
  /** 随身兵器：参考图编号、种类 */
  arm?: { id?: string; kind?: string };
  /** 正被拎着走的卡：卡本身的宽、高 */
  lift?: [number, number];
};
export type Beat = { t: number; born: number; /** 被按了一下的时刻 */ poke: number; /** 蓄力到几成 */ charge: number; still: boolean };
type G = CanvasRenderingContext2D;
const B = new Brush();
/** 按一下，卡里就小小地放一招，用这么久（秒） */
export const POKE_S = 1.25;

function start(g: G, L: Pick<Look, 'w' | 'h' | 'dpr' | 'seed' | 'dark' | 'at'>, t: number) {
  g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, L.w, L.h);
  B.set(g, L.w, L.h, { t: t + L.seed * 97, seed: L.seed, hue: 260, hue2: 300, sat: 80, dark: L.dark, k: 1 });
  if (L.at) B.at(...L.at);
}
export function paint(g: G, L: Look, b: Beat) {
  start(g, L, b.t);
  const { cx, cy, R } = B, x = L.aura, age = b.still ? 9 : b.t - b.born, main = MOVES[x.main] || MOVES.starry;
  // 一点底光，让整张卡带上自己的颜色
  tint(B, x.main, L.k); wear(B, x); B.glow(cx, cy, R * 2.7, 0.2, 58);
  drawIdle(B, x, L.k * clamp(age / 0.45, 0, 1) * (1 + b.charge * 0.5), L.figure, b.still ? 1 : out(clamp((age - 0.1) / 1.5)), L.side);
  if (b.charge > 0) {
    tint(B, x.main); wear(B, x);
    const c = b.charge;
    for (let i = 0; i < 26; i++) { const k = (b.t * (0.7 + c) + B.r(i, 41)) % 1, a = B.r(i, 42) * Math.PI * 2 + k * 1.6, r = R * (2.1 - 1.25 * k); B.glow(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 7 * B.z * (1 - k * 0.5), Math.min(1, k * 4, (1 - k) * 3) * c, 70); }
  }
  const q = (b.t - b.poke) / POKE_S;
  if (q > 0 && q < 1 && !b.still) { tint(B, x.main, 0.95); wear(B, x); main.hit(B, q); }
  if (L.shade) shade(g, L, seg(q, 0, 0.2) * (1 - seg(q, 0.75, 1)));
  if (L.hole && !L.whole) {
    const [x, y, w, h, r] = L.hole;
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.3)'; g.fillStyle = '#000'; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(x - w / 2 + 6, y - h / 2 + 6, Math.max(0, w - 12), Math.max(0, h - 12), Math.max(0, r - 6));
    for (const s of [16, 11, 6, 2]) { g.lineWidth = s; g.stroke(); }
    g.fill();
  }
}
/** loud：正在放招，多露出来一点 */
function shade(g: G, L: Look, loud: number) {
  const { w, h } = L, { cx, cy, R } = B, hide = (r: CanvasGradient, op: GlobalCompositeOperation) => { g.globalCompositeOperation = op; g.globalAlpha = 1; g.fillStyle = r; g.fillRect(0, 0, w, h); }, ink = (a: number) => `rgba(0,0,0,${a.toFixed(3)})`;
  if (L.shade === 'left') { const r = g.createLinearGradient(w * 0.16, 0, w - h * 0.55, 0); r.addColorStop(0, ink(0.1 + loud * 0.4)); r.addColorStop(0.45, ink(0.3 + loud * 0.4)); r.addColorStop(1, ink(1)); hide(r, 'destination-in'); }
  else if (L.shade === 'corner') { const r = g.createRadialGradient(cx, cy, R * 0.5, cx, cy, Math.max(w * 0.8, R * 3)); r.addColorStop(0, ink(1)); r.addColorStop(0.3, ink(0.8)); r.addColorStop(0.62, ink(0.24 + loud * 0.4)); r.addColorStop(1, ink(0.07 + loud * 0.2)); hide(r, 'destination-in'); }
  else if (L.shade === 'face') { const r = g.createRadialGradient(w / 2, h * 0.36, 0, w / 2, h * 0.36, h * 0.46); r.addColorStop(0, ink(0.72 * (1 - loud))); r.addColorStop(0.55, ink(0.5 * (1 - loud))); r.addColorStop(1, ink(0)); hide(r, 'destination-out'); }
  else { const r = g.createLinearGradient(0, h * 0.45, 0, h); r.addColorStop(0, ink(1)); r.addColorStop(1, ink(0)); hide(r, 'destination-in'); }
}

export type Show = {
  w: number; h: number; dpr: number; aura: Aura; move: MoveId; seed: number; arm?: { id?: string; kind?: string };
  /** 打开档案时的入场招：短，盖不住底下的字 */ lite?: boolean; /** 放多久（毫秒） */ ms?: number; /** 主角在哪儿、多大 */ at?: [number, number, number];
  pic?: PicOn;
  /** 连着放的第几次 */ combo?: number;
  /** 你在屏幕上敲过的节奏，0 到 1 */ beat?: number[];
};
export { castMs };
/** 整屏放招的一帧。底下永远是黑的，所以都按深色画 */
export function paintCast(g: G, s: Show, p: number, sec: number) {
  start(g, { ...s, dark: true, at: s.at || [s.w / 2, s.h * (s.w > s.h ? 0.46 : 0.4), Math.min(s.w * 0.4, s.h * 0.27)] }, sec);
  drawCast(B, s.aura, s.move, p);
}
