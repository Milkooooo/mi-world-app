// 特效的画笔。所有特效都是“时间的函数”：给一个时刻就能画出那一刻的样子，不记任何状态。
// 好处：随时能停、能接着放；动效调成「柔和」时只画一帧也好看；测试时能把每一刻单独画出来看。
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** p 走在 a～b 之间的哪儿（0…1） */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const out = (x: number) => 1 - (1 - x) ** 3;
export const inn = (x: number) => x * x * x;
export const io = (x: number) => x * x * (3 - 2 * x);
export const back = (x: number) => { const c = 1.9, y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; };
/** 先亮起来再灭掉：a 开始、m 最亮、b 灭 */
export const hump = (p: number, a: number, m: number, b: number) => (p < m ? seg(p, a, m) : 1 - seg(p, m, b));
export const mod = (x: number, m = 1) => ((x % m) + m) % m;

type G = CanvasRenderingContext2D;
export type Pt = [number, number];
const paths = new Map<string, Path2D>();
/** 单位方格（-1…1）里的形状 */
export const shapeOf = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
export const S = {
  spark: 'M0 -1C.08 -.2 .2 -.08 1 0C.2 .08 .08 .2 0 1C-.08 .2 -.2 .08 -1 0C-.2 -.08 -.08 -.2 0 -1Z',
  star: 'M0 -1L.27 -.35L.95 -.31L.43 .13L.59 .81L0 .45L-.59 .81L-.43 .13L-.95 -.31L-.27 -.35Z',
  petal: 'M0 -1C.75 -.55 .7 .45 0 1C-.7 .45 -.75 -.55 0 -1Z',
  leaf: 'M-.9 .5C-.7 -.6 .2 -1 .95 -.85C.9 .1 .3 .85 -.6 .6L-.95 .95Z',
  feather: 'M-.12 1L-.05 .55C-.42 .3 -.4 -.5 .12 -1C.42 -.45 .4 .3 .05 .55L.02 1Z',
  shard: 'M-.2 -1L.42 -.1L.12 1L-.5 .2Z',
  drop: 'M0 -1C.5 -.2 .62 .1 .6 .42A.6 .58 0 1 1 -.6 .42C-.62 .1 -.5 -.2 0 -1Z',
  heart: 'M0 .85C-1.5 -.2 -.75 -1.1 0 -.35C.75 -1.1 1.5 -.2 0 .85Z',
  dot: 'M-.6 0A.6 .6 0 1 0 .6 0A.6 .6 0 1 0 -.6 0Z',
  note: 'M-.15 .55A.38 .28 -20 1 1 -.2 .5L-.05 .42L-.05 -1C.3 -.8 .75 -.7 .7 -.1C.55 -.4 .3 -.45 .12 -.45L.12 .6Z',
  card: 'M-.6 -1L.6 -1Q.7 -1 .7 -.9L.7 .9Q.7 1 .6 1L-.6 1Q-.7 1 -.7 .9L-.7 -.9Q-.7 -1 -.6 -1Z',
  paper: 'M-.7 -.95L.4 -.95L.7 -.65L.7 .95L-.7 .95Z',
  bat: 'M0 -.18C.08 -.36 .14 -.36 .18 -.2C.45 -.5 .8 -.5 1 -.3C.8 -.18 .74 0 .76 .2C.6 .06 .44 .1 .36 .3C.24 .16 .1 .2 0 .45C-.1 .2 -.24 .16 -.36 .3C-.44 .1 -.6 .06 -.76 .2C-.74 0 -.8 -.18 -1 -.3C-.8 -.5 -.45 -.5 -.18 -.2C-.14 -.36 -.08 -.36 0 -.18Z',
  shell: 'M-.28 -1L.28 -1L.34 -.7L.34 1L-.34 1L-.34 -.7Z',
  plus: 'M-.3 -1L.3 -1L.3 -.3L1 -.3L1 .3L.3 .3L.3 1L-.3 1L-.3 .3L-1 .3L-1 -.3L-.3 -.3Z',
  bird: 'M-1 -.35C-.55 -.6 -.2 -.3 0 .12C.2 -.3 .55 -.6 1 -.35C.6 -.3 .25 0 .1 .38L0 .55L-.1 .38C-.25 0 -.6 -.3 -1 -.35Z',
  flame: 'M0 -1C.12 -.5 .62 -.3 .6 .28C.58 .78 .28 1 0 1C-.28 1 -.6 .78 -.6 .3C-.6 0 -.4 -.12 -.32 -.4C-.14 -.24 -.1 -.5 0 -1Z',
} as const;
export type Shape = keyof typeof S;

type Pic = HTMLCanvasElement | OffscreenCanvas;
const sprites = new Map<string, Pic>();
/** 一团光：先画好存着，用的时候只是贴图 */
function glowOf(h: number, s: number, l: number): Pic {
  const H = Math.round(mod(h, 360) / 8) * 8, L = Math.round(l / 8) * 8, SS = Math.round(s / 20) * 20, key = H + ',' + SS + ',' + L;
  let c = sprites.get(key);
  if (!c) {
    if (sprites.size > 260) sprites.clear();
    c = typeof document === 'undefined' ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const g = c.getContext('2d') as G, r = g.createRadialGradient(32, 32, 0, 32, 32, 32), a = (v: number, x = 0) => `hsla(${H},${SS}%,${Math.min(98, L + x)}%,${v})`;
    r.addColorStop(0, a(1, 22)); r.addColorStop(0.16, a(0.62, 10)); r.addColorStop(0.42, a(0.2)); r.addColorStop(1, a(0));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    sprites.set(key, c);
  }
  return c;
}

export type Drift = { v?: Pt; sway?: number; size?: Pt; l?: number; a?: number; spin?: number; dh?: number; hues?: number[]; y?: Pt; x?: Pt; tw?: number };

/** 一支画笔：画在 w×h 的格子里，t 是时刻（秒）。dark：底下是不是深色（深色底上光是叠加的，浅色底上改用更浓的颜色画） */
export class Brush {
  g!: G; w = 0; h = 0; t = 0; seed = 1; hue = 260; hue2 = 300; sat = 80; dark = true; k = 1;
  /** 大小的尺子：小卡片 1 左右，整屏 2 左右 */
  z = 1; cx = 0; cy = 0; R = 0;
  set(g: G, w: number, h: number, o: { t: number; seed: number; hue: number; hue2: number; sat: number; dark: boolean; k: number }) {
    this.g = g; this.w = w; this.h = h; Object.assign(this, o);
    this.z = clamp(Math.min(w, h) / 118, 0.75, 1.9);
    // 主角待在哪儿：横着的卡片在右边（左边要让给头像和字），竖着的在中间偏上
    if (w > h * 1.8) this.at(w - h * 0.66, h * 0.5, h * 0.42); else this.at(w / 2, h * 0.44, Math.min(w * 0.44, h * 0.3));
    g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalCompositeOperation = this.dark ? 'lighter' : 'source-over';
    return this;
  }
  at(x: number, y: number, r: number) { this.cx = x; this.cy = y; this.R = r; return this; }
  /** 固定的“随机数”：同样的编号永远得到同样的数 */
  r(i: number, j = 0) { let x = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.floor(this.seed * 1e9)) | 0; x = Math.imul(x ^ (x >>> 15), 2246822519); x = Math.imul(x ^ (x >>> 13), 3266489917); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
  /** 按面积给个数，小卡片少画点 */
  n(base: number) { return Math.max(2, Math.round(base * clamp(Math.sqrt(this.w * this.h) / 210, 0.55, 2.4))); }
  col(l = 70, a = 1, dh = 0, s = this.sat) { return `hsla(${mod(this.hue + dh, 360).toFixed(0)},${s}%,${this.dark ? l : (l * 0.5 + 12).toFixed(0)}%,${clamp(a * this.k * (this.dark ? 1 : 0.85)).toFixed(3)})`; }
  /** 正常盖上去（不叠亮）：黑洞、夜蝠、墨这类暗的东西用 */
  over(f: () => void) { const g = this.g, o = g.globalCompositeOperation; g.globalCompositeOperation = 'source-over'; f(); g.globalCompositeOperation = o; }
  glow(x: number, y: number, r: number, a = 0.6, l = 62, dh = 0, s = this.sat) {
    const v = clamp(a * this.k * (this.dark ? 1 : 0.62));
    if (v < 0.012 || r < 0.5) return;
    this.g.globalAlpha = v;
    this.g.drawImage(glowOf(this.hue + dh, s, this.dark ? l : l * 0.75), x - r, y - r, r * 2, r * 2);
    this.g.globalAlpha = 1;
  }
  line(pts: Pt[], close = false) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); return this; }
  arc(x: number, y: number, r: number, a0 = 0, a1 = TAU, sq = 1, rot = 0) { const g = this.g; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, r * sq), rot, a0, a1); return this; }
  ink(w: number, l = 70, a = 1, dh = 0, s = this.sat) { const g = this.g; g.lineWidth = w; g.strokeStyle = this.col(l, a, dh, s); g.stroke(); return this; }
  fill(l = 60, a = 1, dh = 0, s = this.sat) { this.g.fillStyle = this.col(l, a, dh, s); this.g.fill(); return this; }
  /** 发光的线：宽而淡的一层 + 细而亮的一层 */
  neon(w: number, a = 1, dh = 0, l = 62) { if (a < 0.015) return this; this.ink(w * 5, l, a * 0.13, dh); this.ink(w * 2.3, l, a * 0.3, dh); this.ink(w, Math.min(96, l + 26), a, dh); return this; }
  shape(d: Shape | Path2D, x: number, y: number, s: number, rot = 0, l = 66, a = 1, dh = 0, sx = 1, line = 0) {
    if (a < 0.015 || s < 0.3) return;
    const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * (Math.abs(sx) < 0.04 ? 0.04 : sx), s);
    const p = typeof d === 'string' ? shapeOf(S[d]) : d;
    if (line) { g.lineWidth = line / s; g.strokeStyle = this.col(l, a, dh); g.stroke(p); } else { g.fillStyle = this.col(l, a, dh); g.fill(p); }
    g.restore();
  }
  text(s: string, x: number, y: number, size: number, l = 70, a = 1, dh = 0, font = 'serif', align: CanvasTextAlign = 'center') { const g = this.g; g.font = `600 ${size.toFixed(1)}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = this.col(l, a, dh); g.fillText(s, x, y); }

  /* ---------- 常用的一群 ---------- */
  /** 飘着的一群东西，出了边从另一头回来 */
  drift(d: Shape | 'glow' | ((x: number, y: number, s: number, i: number, a: number) => void), count: number, o: Drift = {}) {
    const [vx, vy] = o.v || [0, 10], [s0, s1] = o.size || [2, 4], m = s1 * this.z + 6, X0 = this.w * (o.x?.[0] ?? 0), X1 = this.w * (o.x?.[1] ?? 1), Y0 = this.h * (o.y?.[0] ?? 0), Y1 = this.h * (o.y?.[1] ?? 1), W = X1 - X0 + m * 2, H = Y1 - Y0 + m * 2, n = this.n(count);
    for (let i = 0; i < n; i++) {
      const q = 0.55 + this.r(i, 3) * 0.9, sz = (s0 + (s1 - s0) * this.r(i, 4)) * this.z;
      const x = X0 - m + mod(this.r(i, 1) * W + vx * this.z * q * this.t, W) + Math.sin(this.t * (0.6 + this.r(i, 5)) + i * 2.1) * (o.sway ?? 6) * this.z, yy = mod(this.r(i, 2) * H + vy * this.z * q * this.t, H), y = Y0 - m + yy;
      const edge = Math.min(1, (yy / H) * 5, (1 - yy / H) * 5), a = (o.a ?? 0.8) * edge * (1 - (o.tw ?? 0.4) * (0.5 + 0.5 * Math.sin(this.t * (1.6 + this.r(i, 6) * 2) + i * 4))), dh = o.hues ? o.hues[i % o.hues.length] : (this.r(i, 7) - 0.5) * (o.dh ?? 20), rot = i * 1.7 + this.t * (o.spin ?? 0.8) * (this.r(i, 8) - 0.5) * 2;
      if (d === 'glow') this.glow(x, y, sz * 2.2, a, o.l ?? 66, dh);
      else if (typeof d === 'function') d(x, y, sz, i, a);
      else this.shape(d, x, y, sz, rot, o.l ?? 68, a, dh, Math.cos(this.t * (o.spin ?? 0.8) * 1.3 + i * 2));
    }
  }
  /** 往中间聚：蓄力 */
  gather(q: number, n: number, R = this.R * 1.7, d: Shape | 'glow' = 'glow', size = 5, dh = 0, cx = this.cx, cy = this.cy) {
    if (q <= 0 || q >= 1) return;
    for (let i = 0; i < n; i++) {
      const k = mod(q * 1.5 + this.r(i, 11)), a = this.r(i, 12) * TAU + k * 2.2, r = R * (1 - k) ** 1.4, v = Math.min(1, k * 4) * (1 - k * 0.3) * Math.min(1, q * 5, (1 - q) * 6);
      if (d === 'glow') this.glow(cx + Math.cos(a) * r, cy + Math.sin(a) * r, size * this.z * (1.4 - k * 0.8), v, 68, dh + (this.r(i, 13) - 0.5) * 24);
      else this.shape(d, cx + Math.cos(a) * r, cy + Math.sin(a) * r, size * this.z * (1.1 - k * 0.6), a + k * 5, 72, v, dh + (this.r(i, 13) - 0.5) * 24);
    }
  }
  /** 从中间迸开 */
  boom(q: number, n: number, R = this.R * 2.2, d: Shape | 'glow' = 'spark', size = 6, dh = 0, fall = 0, cx = this.cx, cy = this.cy) {
    if (q <= 0 || q >= 1) return;
    const e = out(q);
    for (let i = 0; i < n; i++) {
      const a = this.r(i, 21) * TAU, r = R * e * (0.25 + this.r(i, 22) * 0.85), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r + fall * q * q * this.h * 0.4, v = (1 - q) ** 0.8, s = size * this.z * (0.5 + this.r(i, 23)) * (1 - q * 0.4), h = dh + (this.r(i, 24) - 0.5) * 36;
      if (d === 'glow') this.glow(x, y, s * 1.7, v, 64, h); else this.shape(d, x, y, s, a + q * 7 * (this.r(i, 25) - 0.5), 74, v, h, Math.cos(q * 9 + i));
    }
  }
  /** 冲击波 */
  shock(q: number, R = this.R * 2.4, w = 3, dh = 0, sq = 1, cx = this.cx, cy = this.cy) { if (q > 0 && q < 1) this.arc(cx, cy, R * out(q), 0, TAU, sq).neon(w * this.z * (1 - q) + 0.3, (1 - q) ** 1.2, dh); }
  /** 四面八方的光线 */
  rays(q: number, n: number, r0: number, r1: number, w = 1.5, a = 1, dh = 0, turn = 0, cx = this.cx, cy = this.cy) {
    if (q <= 0 || q >= 1) return;
    const g = this.g; g.beginPath();
    for (let i = 0; i < n; i++) { const b = (i / n + this.r(i, 31) * 0.6 / n) * TAU + turn, k = 0.5 + this.r(i, 32) * 0.5, A = r0 + (r1 - r0) * clamp(q * 1.4 - 0.4) * k, B = r0 + (r1 - r0) * clamp(q * 1.2) * k; g.moveTo(cx + Math.cos(b) * A, cy + Math.sin(b) * A); g.lineTo(cx + Math.cos(b) * B, cy + Math.sin(b) * B); }
    this.neon(w * this.z, a * (1 - q ** 3), dh);
  }
  flash(p: number, at: number, len = 0.14, l = 92, dh = 0) { const q = seg(p, at, at + len); if (p >= at && q < 1) { const v = (1 - q) ** 2; this.g.fillStyle = this.col(Math.min(l, 74), v * 0.5, dh, Math.max(this.sat, 60)); this.g.fillRect(0, 0, this.w, this.h); this.glow(this.cx, this.cy, Math.hypot(this.w, this.h) * 0.6, v, l, dh); } }
  /** 一道闪电（折线）；每换一个 s 就是另一道 */
  bolt(x1: number, y1: number, x2: number, y2: number, s: number, amp = 0.22, steps = 4): Pt[] {
    let p: Pt[] = [[x1, y1], [x2, y2]];
    for (let d = 0, a = amp; d < steps; d++, a *= 0.62) { const o: Pt[] = [p[0]]; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], q = (this.r(i + d * 37, s) - 0.5) * 2 * a * 1.6; o.push([(ax + bx) / 2 - (by - ay) * q, (ay + by) / 2 + (bx - ax) * q], p[i]); } p = o; }
    return p;
  }
  /** 柔柔的一团烟 */
  smoke(x: number, y: number, r: number, a: number, l = 50, dh = 0, s = 12) { for (let i = 0; i < 4; i++) this.glow(x + (this.r(i, 41) - 0.5) * r, y + (this.r(i, 42) - 0.5) * r * 0.7, r * (0.7 + this.r(i, 43) * 0.6), a * 0.5, l, dh, s); }
  /** 斜着的光柱 */
  beam(x: number, y: number, ang: number, len: number, w0: number, w1: number, a: number, l = 70, dh = 0) {
    const g = this.g; g.save(); g.translate(x, y); g.rotate(ang);
    const f = g.createLinearGradient(0, 0, 0, len); f.addColorStop(0, this.col(l, a * 0.42, dh)); f.addColorStop(1, this.col(l, 0, dh)); g.fillStyle = f;
    // 三层套着画，边缘就软了
    for (const k of [1, 0.72, 0.42]) { g.beginPath(); g.moveTo(-w0 * k, 0); g.lineTo(w0 * k, 0); g.lineTo(w1 * k, len); g.lineTo(-w1 * k, len); g.closePath(); g.fill(); }
    g.restore();
  }
}
