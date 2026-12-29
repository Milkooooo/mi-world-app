// 各人的脾气 · 画具：小块画布（用的时候才有，画完就收），和十个人都用得上的几样笔触。
// 都是一闪就过的小东西，用普通画布就够：不占显卡那条线，也不会跟大招、小把戏抢。
export type C = CanvasRenderingContext2D;
export type P2 = [number, number];
/** 一支笔：什么颜色由这个人的元素定，亮暗跟着日夜主题走 */
export type Ink = { /** l：在夜里有多亮（0-100），白天自动换成压得住纸色的深度 */ (l: number, a?: number, dh?: number, ds?: number): string; dark: boolean; h: number; s: number };
export const inkOf = (h: number, s: number, dark: boolean): Ink => Object.assign((l: number, a = 1, dh = 0, ds = 1) => `hsl(${h + dh} ${Math.min(100, s * ds)}% ${dark ? l : 97 - l * 0.6}% / ${a})`, { dark, h, s });
/** 冷白的光在白纸上：芯子还是白的，靠一圈蓝晕衬出来 */
export const paleInk = (h: number, s: number): Ink => Object.assign((l: number, a = 1) => (l >= 96 ? `hsl(${h} 100% 99.5% / ${a})` : `hsl(${h} ${Math.min(100, s * 2.6)}% ${104 - l * 0.46}% / ${Math.min(1, a * 1.15)})`), { dark: false, h, s });

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** a 到 b 之间从 0 走到 1，两头圆滑 */
export const ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
export const out = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const into = (t: number) => clamp(t) ** 3;
/** 冒头一下再落稳 */
export const pop = (t: number) => { const k = clamp(t) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k * k; };
/** 固定的骰子：同一颗种子每一帧掷出来都一样 */
export const dice = (i: number, j = 0) => { let v = Math.imul(Math.floor(i * 16) ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(Math.floor(j * 16) + 0x9e37, 0x165667b1); v = Math.imul(v ^ (v >>> 15), 0x85ebca6b); v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };

/* ---------- 小块画布 ---------- */
type Draw = (c: C, t: number, dt: number) => boolean | void;
const live = new Set<Pane>(); let raf = 0, last = 0;
const tick = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; for (const p of live) p.step(now, dt); raf = live.size ? requestAnimationFrame(tick) : 0; };
export class Pane {
  readonly cv = document.createElement('canvas'); readonly c: C; private t0 = 0; private k: number;
  /** f 返回 false 就是画完了，画布自己拿走 */
  constructor(host: HTMLElement, public x: number, public y: number, public w: number, public h: number, private f: Draw, private done?: () => void, sharp = 2) {
    this.k = Math.min(sharp, devicePixelRatio || 1, Math.sqrt(1.5e6 / Math.max(1, w * h))); this.cv.width = Math.max(1, Math.round(w * this.k)); this.cv.height = Math.max(1, Math.round(h * this.k)); this.cv.style.cssText = `position:absolute;pointer-events:none;max-width:none;left:${x}px;top:${y}px;width:${w}px;height:${h}px`; this.c = this.cv.getContext('2d')!; host.append(this.cv); this.wake();
  }
  wake() { live.add(this); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  step(now: number, dt: number) { if (!this.t0) this.t0 = now; const c = this.c; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, this.w, this.h); c.lineCap = c.lineJoin = 'round'; if (this.f(c, (now - this.t0) / 1000, dt) === false) this.end(); }
  /** 先不画了，画布留着 */ rest() { live.delete(this); }
  end() { if (!live.delete(this) && !this.cv.isConnected) return; this.cv.remove(); this.done?.(); }
}

/* ---------- 笔触 ---------- */
export const line = (c: C, L: P2[], w: number, s: string | CanvasGradient) => { if (L.length < 2) return; c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length; i++) c.lineTo(L[i][0], L[i][1]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
/** 顺滑地连过去 */
export const flow = (c: C, L: P2[], w: number, s: string) => { if (L.length < 2) return; c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length - 1; i++) c.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2); const z = L[L.length - 1]; c.lineTo(z[0], z[1]); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
export const dot = (c: C, x: number, y: number, r: number, s: string) => { if (r <= 0) return; c.fillStyle = s; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
/** 一团光 */
export const glow = (c: C, x: number, y: number, r: number, I: Ink, a: number, l = 78) => { if (r <= 0.5 || a <= 0.004) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, I(l + 14, a)); g.addColorStop(0.35, I(l, a * 0.42)); g.addColorStop(1, I(l, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
/** 电走过的样子：两点之间哆哆嗦嗦的一道，n 是这一刻的种子 */
export const jag = (a: P2, b: P2, amp: number, n: number, step = 9): P2[] => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(2, Math.round(d / step)), nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1), L: P2[] = []; let o = 0; for (let i = 0; i <= k; i++) { const u = i / k; o = o * 0.45 + (dice(i + n * 7.3, n) - 0.5) * 2 * amp; const v = o * Math.min(1, Math.min(u, 1 - u) * 5); L.push([mix(a[0], b[0], u) + nx * v, mix(a[1], b[1], u) + ny * v]); } return L; };
export const volt = (c: C, L: P2[], I: Ink, a = 1, w = 1) => { line(c, L, 7 * w, I(66, 0.13 * a)); line(c, L, 3.2 * w, I(70, 0.34 * a)); line(c, L, 1.25 * w, I(95, a)); };
/** 四角星芒 */
export const star = (c: C, x: number, y: number, r: number, s: string, turn = 0, thin = 0.11) => { if (r <= 0.2) return; c.save(); c.translate(x, y); c.rotate(turn); c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * thin : i % 4 ? r * 0.62 : r, a = (i / 8) * TAU; if (i) c.lineTo(Math.cos(a) * q, Math.sin(a) * q); else c.moveTo(q, 0); } c.closePath(); c.fillStyle = s; c.fill(); c.restore(); };
/** 一颗水珠：透亮的，底下一弯亮边，顶上一点高光 */
export const bead = (c: C, x: number, y: number, r: number, I: Ink, a = 1, long = 1) => { if (r < 0.4) return; c.save(); c.translate(x, y); c.scale(1, long); const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, `hsl(${I.h} 70% 96% / ${0.5 * a})`); g.addColorStop(0.6, `hsl(${I.h} 80% 66% / ${0.2 * a})`); g.addColorStop(1, `hsl(${I.h} 80% 34% / ${0.62 * a})`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.lineWidth = Math.max(0.6, r * 0.16); c.strokeStyle = `hsl(${I.h} 90% 90% / ${0.72 * a})`; c.beginPath(); c.arc(0, 0, r * 0.76, 0.35, 1.9); c.stroke(); dot(c, -r * 0.34, -r * 0.4, r * 0.2, `rgb(255 255 255 / ${0.95 * a})`); c.restore(); };
/** 一片叶子：有折边、有叶脉 */
export const leaf = (c: C, x: number, y: number, r: number, turn: number, I: Ink, a = 1, tone = 0) => {
  if (r < 0.6) return; c.save(); c.translate(x, y); c.rotate(turn); c.globalAlpha *= a; const half = (s: number, f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.24, s * r * 0.5, r * 0.72, s * r * 0.42, r, 0); c.lineTo(0, 0); c.fill(); };
  half(-1, `hsl(${I.h - 22 + tone * 14} 52% ${46 + tone * 12}%)`); half(1, `hsl(${I.h - 4 + tone * 10} 48% ${31 + tone * 8}%)`); c.strokeStyle = `hsl(${I.h - 40} 60% 72% / .75)`; c.lineWidth = Math.max(0.5, r * 0.05); c.beginPath(); c.moveTo(0, 0); c.lineTo(r * 0.94, 0); for (const v of [0.3, 0.52, 0.72]) for (const s of [-1, 1]) { c.moveTo(r * v, 0); c.lineTo(r * (v + 0.13), s * r * 0.2 * (1.15 - v)); } c.stroke(); c.restore();
};
/** 一朵五瓣小花 */
export const bloom = (c: C, x: number, y: number, r: number, turn: number, k = 1, hue = 344) => { if (k <= 0.01) return; c.save(); c.translate(x, y); c.rotate(turn); for (let i = 0; i < 5; i++) { c.save(); c.rotate((i / 5) * TAU); const q = r * k, g = c.createLinearGradient(0, 0, q, 0); g.addColorStop(0, `hsl(${hue - 10} 74% 58%)`); g.addColorStop(1, `hsl(${hue} 78% 87%)`); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(q * 0.3, -q * 0.52, q * 0.95, -q * 0.46, q, 0); c.bezierCurveTo(q * 0.95, q * 0.46, q * 0.3, q * 0.52, 0, 0); c.fill(); c.restore(); } dot(c, 0, 0, r * 0.19 * k, 'hsl(48 92% 66%)'); c.restore(); };
/** 一根羽毛：有羽轴，两边羽片不一样宽，尾巴上有个小豁口 */
export const plume = (c: C, x: number, y: number, r: number, turn: number, a = 1, black = false) => {
  c.save(); c.translate(x, y); c.rotate(turn); c.globalAlpha *= a; const f = (s: number, w: number, k: string) => { c.fillStyle = k; c.beginPath(); c.moveTo(-r * 0.5, 0); c.bezierCurveTo(-r * 0.3, s * r * w, r * 0.62, s * r * w * 1.1, r, s * r * 0.02); c.lineTo(-r * 0.5, 0); c.fill(); };
  f(-1, 0.17, black ? '#4a4f5c' : '#ffffff'); f(1, 0.25, black ? '#2c303b' : '#dfe8ee'); c.strokeStyle = black ? '#0d0f14' : '#93a4b0'; c.lineWidth = Math.max(0.5, r * 0.035); c.beginPath(); c.moveTo(-r * 0.74, 0); c.quadraticCurveTo(0, r * 0.03, r * 0.97, 0); for (const v of [0.1, 0.42, 0.68]) { c.moveTo(r * v, r * 0.2 * (1.1 - v)); c.lineTo(r * (v - 0.12), r * 0.03); } c.stroke(); c.restore();
};
/** 冰针：主干带小岔，长到几成由 k 定 */
export const needle = (c: C, x: number, y: number, len: number, turn: number, k: number, I: Ink, a = 1, n = 1) => { if (k <= 0.02) return; c.save(); c.translate(x, y); c.rotate(turn); const L = len * k; c.lineWidth = 1.5; c.strokeStyle = I(92, 0.92 * a); c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.stroke(); c.lineWidth = 0.85; c.strokeStyle = I(84, 0.72 * a); c.beginPath(); for (let i = 1; i < 9; i++) { const u = i / 9, q = clamp((k - u) * 3) * len * 0.3 * (1 - u) * (0.65 + 0.6 * dice(i, n)); if (q > 0.5) for (const s of [-1, 1]) { c.moveTo(len * u, 0); c.lineTo(len * u + q * 0.55, s * q * 0.85); } } c.stroke(); c.restore(); };
/** 一条火舌 */
export const tongue = (c: C, x: number, y: number, w: number, h: number, bend: number, a = 1) => { if (h < 1) return; const one = (k: number, f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(x - (w * k) / 2, y); c.bezierCurveTo(x - w * k * 0.62, y - h * k * 0.42, x + bend * 0.3 - w * k * 0.1, y - h * k * 0.55, x + bend * k, y - h * k); c.bezierCurveTo(x + bend * 0.35 + w * k * 0.22, y - h * k * 0.6, x + w * k * 0.62, y - h * k * 0.36, x + (w * k) / 2, y); c.fill(); }; one(1, `rgb(214 52 12 / ${0.62 * a})`); one(0.72, `rgb(255 132 26 / ${0.82 * a})`); one(0.42, `rgb(255 226 138 / ${0.95 * a})`); };
/** 火星：刚出来是白的，慢慢变红变暗 */
export const ember = (c: C, x: number, y: number, r: number, life: number) => { const k = clamp(life); dot(c, x, y, r * 3, `rgb(255 ${Math.round(70 + 90 * k)} 20 / ${0.16 * k})`); dot(c, x, y, r, `rgb(255 ${Math.round(110 + 140 * k)} ${Math.round(30 + 170 * k * k)} / ${Math.min(1, k * 1.8)})`); };
/** 一块碎石 */
export const pebble = (c: C, x: number, y: number, r: number, turn: number, n: number, a = 1) => { c.save(); c.translate(x, y); c.rotate(turn); c.globalAlpha *= a; const L: P2[] = Array.from({ length: 6 }, (_, i) => { const q = r * (0.7 + 0.5 * dice(i, n)), u = (i / 6) * TAU; return [Math.cos(u) * q, Math.sin(u) * q]; }); c.fillStyle = '#6d5b49'; c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.fill(); c.fillStyle = '#a38c72'; c.beginPath(); c.moveTo(0, 0); for (const p of [L[3], L[4], L[5]]) c.lineTo(p[0], p[1]); c.fill(); c.restore(); };
export const puff = (c: C, x: number, y: number, r: number, a: number, tint = '196 178 156') => { if (a <= 0.004 || r < 1) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgb(${tint} / ${a})`); g.addColorStop(1, `rgb(${tint} / 0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
/** 裂隙：两头尖、中间鼓的一道黑口子，边上一圈冷光 */
export const slit = (c: C, x: number, y: number, len: number, wide: number, turn: number, I: Ink, a = 1, n = 0) => {
  if (len < 1) return; c.save(); c.translate(x, y); c.rotate(turn); const N = 12, up: P2[] = [], dn: P2[] = []; for (let i = 0; i <= N; i++) { const u = i / N, q = Math.sin(u * Math.PI) ** 0.8 * wide * 0.5; up.push([(u - 0.5) * len, -q * (0.8 + 0.45 * dice(i, n))]); dn.push([(u - 0.5) * len, q * (0.8 + 0.45 * dice(i, n + 9))]); }
  const L = [...up, ...dn.reverse()], path = () => { c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
  path(); c.lineWidth = 7; c.strokeStyle = I(62, 0.2 * a); c.stroke(); c.lineWidth = 3; c.strokeStyle = I(70, 0.55 * a); c.stroke(); const g = c.createLinearGradient(-len / 2, 0, len / 2, 0); g.addColorStop(0, `rgb(38 12 64 / ${a})`); g.addColorStop(0.5, `rgb(4 1 9 / ${a})`); g.addColorStop(1, `rgb(38 12 64 / ${a})`); c.fillStyle = g; c.fill(); c.lineWidth = 0.9; c.strokeStyle = `hsl(${I.h} 90% 92% / ${0.95 * a})`; c.stroke(); c.restore();
};
/** 等宽小字 */
export const type = (c: C, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', bold = false) => { c.font = `${bold ? 700 : 500} ${size}px ui-monospace, Menlo, Consolas, monospace`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(s, x, y); };

/* ---------- 沿着框边走 ---------- */
export type Rect = { x: number; y: number; w: number; h: number; r: number };
/** 从左上角顺时针走了 u 圈（0-1）时在哪儿，朝外的方向是哪边 */
export const rim = (b: Rect, u: number): [number, number, number, number] => {
  const r = Math.min(b.r, b.w / 2, b.h / 2), W = b.w - 2 * r, H = b.h - 2 * r, q = (Math.PI / 2) * r, all = 2 * (W + H) + 4 * q; let d = (((u % 1) + 1) % 1) * all;
  const arc = (cx: number, cy: number, a0: number): [number, number, number, number] => { const a = a0 + (r ? d / r : 0); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; };
  if (d < W) return [b.x + r + d, b.y, 0, -1]; d -= W; if (d < q) return arc(b.x + b.w - r, b.y + r, -Math.PI / 2); d -= q; if (d < H) return [b.x + b.w, b.y + r + d, 1, 0]; d -= H; if (d < q) return arc(b.x + b.w - r, b.y + b.h - r, 0); d -= q;
  if (d < W) return [b.x + b.w - r - d, b.y + b.h, 0, 1]; d -= W; if (d < q) return arc(b.x + r, b.y + b.h - r, Math.PI / 2); d -= q; if (d < H) return [b.x, b.y + b.h - r - d, -1, 0]; d -= H; return arc(b.x + r, b.y + r, Math.PI);
};
/** 离这一点最近的框边在哪儿 */
export const nearRim = (b: Rect, x: number, y: number) => { let u = 0, m = 1e9; for (let i = 0; i < 96; i++) { const p = rim(b, i / 96), d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; u = i / 96; } } return u; };
export const boxed = (c: C, b: Rect, grow = 0) => { c.beginPath(); c.roundRect(b.x - grow, b.y - grow, b.w + 2 * grow, b.h + 2 * grow, Math.max(0, b.r + grow)); };
