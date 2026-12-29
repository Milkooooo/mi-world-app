// 余韵：大招放完，东西还留在页面上，手指能玩。这里是大家共用的那一份：
// 世界（页面在哪儿、手指在干嘛、手机歪没歪、页面滑得多快）和一件小玩意儿该长什么样（走一步、画一帧、哪几处能抓）。
// 位置一律用屏幕像素，画的时候再换成台上的尺度。
import type { Box, Plan } from './page';
import { clamp, type Scene, type V3 } from './scene';

/** 能抓的一处：第几号、在哪儿、多大 */
export type Hot = [id: number, x: number, y: number, r: number];
/** 让页面上真的那块框动一下：第几块、怎么动、多大劲、等多久（秒）、往哪边 */
export type Act = { i: number; how: 'hop' | 'crook' | 'fix' | 'sway' | 'bow' | 'hang'; v: number; wait?: number; dir?: number };
export type Buzz = 'tick' | 'tap' | 'thud' | 'done';
export type Toy = {
  /** 过了一小会儿 */ step(w: World): void;
  /** 画一帧 */ draw(b: Scene, w: World): void;
  /** 哪几处能抓、能拖 */ hot?(w: World): Hot[];
  /** 手指落在这几圈里头横着划，是在玩（擦水珠、拨藤蔓），不是要翻页 */ wet?(w: World): [x: number, y: number, r: number][];
  /** 0 没动静，可以睡了；1 慢慢动着；2 正热闹 */ pace(w: World): 0 | 1 | 2;
  /** 换了一页（划到别处了，或者刚又放完一招） */ fresh(w: World): void;
  /** 自查用：还烧着的框角都在哪儿 */ coals?(): [number, number][];
  /** 玻璃上的那种：页面往上滑了 d 像素，钉在框上的东西跟着挪 */ shift?(d: number): void;
};
export class World {
  /** 过了多久、这一步多长（秒） */ t = 0; dt = 0; w = 0; h = 0; plan: Plan = { w: 0, h: 0, blocks: [], inner: [], lines: [], hero: null, bg: '', ink: '' };
  /** 白天的浅色界面 */ day = false; seed = 0; /** 这份档案翻开过几次 */ opened = 0; /** 刚放完整套大招（不是翻开时那一小下） */ strong = false; /** 换到这一页多久了 */ age = 0;
  /** 手指：按着没有、在哪儿、多快（像素每秒）、按了多久 */ hand = { on: false, x: 0, y: 0, vx: 0, vy: 0, held: 0, far: 0 };
  /** 这一步里手指划过的几截 */ segs: [number, number, number, number][] = [];
  /** 这一步里点了哪儿 */ taps: [number, number][] = [];
  /** 正抓着几号 */ grab = -1; /** 刚松开几号 */ let = -1;
  /** 从拓下来那会儿到现在，页面滑过去多少像素（往下看是正的）、这一步滑了多少、滑得多快 */ roll = 0; rolled = 0; gust = 0; /** 换新拓的一页时，跟上一页比往下走了多少（同一份档案里滑远了，点亮的还得亮着） */ slid = 0;
  /** 往哪边是“下”：手机竖着拿是 (0, 1) */ tilt: [number, number] = [0, 1];
  /** 多久没人碰了 */ quiet = 0;
  /** 手指擦过哪儿：每格 0～255 */ mark: Uint8Array; marked = false;
  acts: Act[] = []; hum: Buzz | null = null;
  /** 这一步里露馅的彩蛋：哪一个、说第几句 */ eggs: ['one' | 'two', number][] = [];
  /** 彩蛋露馅了；n：同一个彩蛋的后话 */ egg(s: 'one' | 'two', n = 0) { this.eggs.push([s, n]); this.buzz(n ? 'tap' : 'done'); }
  constructor(readonly mw: number, readonly mh: number) { this.mark = new Uint8Array(mw * mh); }
  buzz(k: Buzz) { const v = { tick: 0, tap: 1, thud: 2, done: 3 }; if (!this.hum || v[k] > v[this.hum]) this.hum = k; }
  act(a: Act) { this.acts.push(a); }
  /** 所有露在外面的框一起动 */ all(f: (p: Prop, n: number) => Omit<Act, 'i'> | null) { props(this, 34, 24, 16).forEach((p, n) => { const a = f(p, n); if (a) this.act({ i: p.i, ...a }); }); }
  private n = 1;
  /** 一个接一个的随机数，每个人每次都不一样 */
  rnd(a = 1, b?: number) { this.n = (Math.imul(this.n, 1664525) + 1013904223) >>> 0; const r = ((this.n ^ (this.n >>> 15)) >>> 0) / 4294967296; return b === undefined ? r * a : a + (b - a) * r; }
  salt(s: number) { this.n = (Math.floor(s * 1e9) ^ 0x5bd1e995) >>> 0; for (let i = 0; i < 4; i++) this.rnd(); }
  pick<T>(L: T[]): T | undefined { return L[Math.floor(this.rnd() * L.length)]; }
  /** 这儿底下有没有按钮、图、输入框：有的话别挡着人家 */
  clear(x: number, y: number, r = 0) { return !(this.plan.keep || []).some((q) => x > q[0] - r && x < q[0] + q[2] + r && y > q[1] - r && y < q[1] + q[3] + r); }
  /** 这儿有没有字 */
  inky(x: number, y: number, r = 4) { return this.plan.lines.some((q) => x > q[0] - r && x < q[0] + q[2] + r && y > q[1] - r && y < q[1] + q[3] + r); }
  /** 手指这一步有没有从 (x, y) 旁边经过：返回离得多近（0…1，1 是正中） */
  near(x: number, y: number, r: number) { let k = 0; for (const [ax, ay, bx, by] of this.segs) k = Math.max(k, 1 - gapTo(x, y, ax, ay, bx, by) / r); if (this.hand.on) k = Math.max(k, 1 - Math.hypot(this.hand.x - x, this.hand.y - y) / r); return clamp(k); }
  /** 擦掉 (x, y) 周围这一圈 */
  wipe(ax: number, ay: number, bx: number, by: number, R: number, soft = 520) {
    const { mw, mh, mark } = this, kx = mw / this.w, ky = mh / this.h, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 9));
    for (let i = 0; i <= n; i++) {
      const cx = (ax + ((bx - ax) * i) / n) * kx, cy = (ay + ((by - ay) * i) / n) * ky, rx = R * kx, ry = R * ky;
      for (let v = Math.max(0, Math.floor(cy - ry)); v <= Math.min(mh - 1, cy + ry); v++) for (let u = Math.max(0, Math.floor(cx - rx)); u <= Math.min(mw - 1, cx + rx); u++) { const d = 1 - Math.hypot((u - cx) / rx, (v - cy) / ry), j = v * mw + u; if (d > 0) mark[j] = Math.max(mark[j], Math.min(255, d * soft)); }
    }
    this.marked = true;
  }
  /** 擦过的地方慢慢长回来：每秒退掉多少（0～255） */
  private owe = 0;
  heal(v: number) { this.owe += v * this.dt; const k = Math.floor(this.owe); if (k < 3) return; this.owe -= k; let any = false; const { mark } = this; for (let i = 0; i < mark.length; i++) if (mark[i]) { mark[i] = Math.max(0, mark[i] - k); any = true; } if (any) this.marked = true; }
  /** 擦过几成（0…1） */
  at(x: number, y: number) { const u = Math.floor((x / this.w) * this.mw), v = Math.floor((y / this.h) * this.mh); return u < 0 || v < 0 || u >= this.mw || v >= this.mh ? 0 : this.mark[v * this.mw + u] / 255; }
}
/** 点到线段有多远 */
export function gapTo(x: number, y: number, ax: number, ay: number, bx: number, by: number) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l) : 0; return Math.hypot(x - ax - dx * k, y - ay - dy * k); }
/** 两条线段有没有碰上 */
export function cross(a: [number, number], b: [number, number], s: [number, number, number, number]) { const d = (b[0] - a[0]) * (s[3] - s[1]) - (b[1] - a[1]) * (s[2] - s[0]); if (Math.abs(d) < 1e-6) return false; const u = ((s[0] - a[0]) * (s[3] - s[1]) - (s[1] - a[1]) * (s[2] - s[0])) / d, v = ((s[0] - a[0]) * (b[1] - a[1]) - (s[1] - a[1]) * (b[0] - a[0])) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1; }
/** 弹簧：往 to 靠，k 多硬，c 多涩。返回 [位置, 速度] */
export const spring = (x: number, v: number, to: number, k: number, c: number, dt: number): [number, number] => { v += ((to - x) * k - v * c) * dt; return [x + v * dt, v]; };
/** 页面上当道具用的框：露在外面够大的那些，从大到小；第几块跟界面那边对得上 */
export type Prop = { i: number; q: Box };
export const props = (w: World, minW = 60, minH = 30, max = 12): Prop[] => { const L = w.plan.blocks.map((q, i) => ({ i, q })).filter(({ q }) => q[2] >= minW && q[3] >= minH && q[1] > 4 && q[1] + q[3] < w.h - 4 && q[2] * q[3] < w.w * w.h * 0.6), F = L.filter(({ q }) => q[4] >= 2); /* 没有圆角的多半是一行字，看不见框：够用就不拿它当道具 */ return (F.length > 1 ? F : L).sort((a, b) => b.q[2] * b.q[3] - a.q[2] * a.q[3]).slice(0, max); };
/** 屏幕像素换成台上的长度 */
export const len = (b: Scene, px: number) => px / b.R;
export const P = (b: Scene, x: number, y: number, z = 0): V3 => b.on(x, y, z);
