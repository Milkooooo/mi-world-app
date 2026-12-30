// 工作台的管事：把要画的卡一张张摊到大画布上，用显卡画好，再分发到各自的画布；整屏放招也归它。
// 手机画不动就自动把颗粒放粗、粒子放少，记住这台手机的快慢，下次一上来就用合适的。
import type { Arm } from './wield';
import type { Look, Show } from '../paint';
import { POKE_S } from '../paint';
import { clamp, hump, seg } from './scene';
import { out } from '../kit';
import { Lab, RUB_H, RUB_W } from './lab';
import { blankPics, blankPlan, type Plan } from './page';
import type { Rub } from '../rub';
import { sigOf, SIGS } from '../sig';
import { castScene, idleScene, paintInk, type Cast } from './direct';
import { Scene } from './scene';
import { claim, spare } from './film/brew';
import { needsOf } from './film';
import { AIM, mid, Pace, START, type Level, type Wish } from './pace';
import { ENCORE } from './sigs';
import { KNOCK_S } from './knock';
import { aura as auraOut, sparks, TAP_S, type Tap } from './touch';

export type Sway = { a: number; v: number; to: number; up: number; high: number; t: number; shook: number };
/** 里头的水、挂着的东西跟着手走，但慢半拍，还会晃过头 */
function swing(s: Sway, t: number) { let d = Math.min(0.12, Math.max(0, t - s.t)); s.t = t; for (; d > 0; d -= 0.012) { const h = Math.min(d, 0.012); s.v += ((s.to - s.a) * 70 - s.v * 5.5) * h; s.a += s.v * h; s.up += (s.high - s.up) * Math.min(1, h * 9); } return { a: s.a, up: s.up, fall: t - s.shook < 2 ? t - s.shook : -1 }; }
export type Cel = {
  cv: OffscreenCanvas; g: OffscreenCanvasRenderingContext2D; look: Look; born: number; poke: number; charge: number; /** 自己放的小招：动静小一点，别盖住字 */ hush?: boolean;
  taps: Tap[]; /** 拎着的卡现在在哪儿 */ pos?: [number, number]; path: Tap[]; shown: boolean; /** 手里这张卡的姿势：往哪边歪（带点惯性）、拎起来多高、什么时候使劲晃过 */ sway?: Sway;
};
const SHADE = { left: 1, corner: 2, face: 3, foot: 4, edge: 5, base: 6, around: 7 };
const AFTER = ['down', 'up', 'rays', 'final'];
/** 先调哪些颜料：最常用的在前 */
const COMMON = ['cell', 'bits', 'f:mist', ...AFTER, 'prop', 'band', 'f:orb', 'f:sigil', 'f:flare', 'f:shock', 'f:fire', 'f:beam', 'f:spiral', 'f:boom', 'f:slash', 'f:holo', 'f:veil', 'f:stage', 'f:sea', 'f:aura', 'f:ice', 'f:rift'];

export class Bench {
  lab: Lab; s = new Scene();
  /** 卡片、整屏各画多细（0.45～1） */
  q = 1; /** 每一招上回画到哪一档 */ hd: Record<string, Level> = {}; /** 要高清还是要流畅 */ wish: Wish = 'hd'; /** 排查、截图用：画质钉住不变 */ fixed = false;
  private roof = 1; private slow: number[] = []; private calm = 0;
  constructor(arms: ReadonlyMap<string, { im: ImageData | null; kind: string }>, pics: ReadonlyMap<string, ImageData>, private keep: (q: number, hd: Record<string, Level>, last?: [number, number]) => void) {
    this.lab = new Lab(new OffscreenCanvas(64, 64), true);
    for (const [id, a] of arms) this.arm(id, a.im, a.kind);
    for (const [id, p] of pics) this.lab.givePic(id, p);
  }
  /** 有没有真的显卡：没有的话（电脑上的模拟器）还不如老办法画得快 */
  get real() { const { gl } = this.lab, x = gl.getExtension('WEBGL_debug_renderer_info'); return !x || !/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL))); }
  arm(id: string, im: ImageData | null, kind: string) { if (im) this.lab.giveArm(id, im, kind); else this.lab.noArm(id); }
  /** 趁闲着把颜料调好；还有没调的就返回 true */
  private brew = ''; private brewAt = 0;
  warm(n = 1) {
    // 一次只调一样：上一样还没好就等着。一口气全塞过去，显卡会被堵上好一会儿
    if (this.brew && performance.now() - this.brewAt < 5000 && !this.lab.ready([this.brew])) return true; this.brew = '';
    while (n-- > 0) { const k = this.soon.shift() || COMMON.shift(); if (!k) return false; if (!this.lab.ready([k])) { this.brew = k; this.brewAt = performance.now(); return true; } } return this.soon.length + COMMON.length > 0;
  }
  /** 多半马上要用的：一样一样慢慢调，不跟别的抢 */
  private soon: string[] = [];
  /** 这一招从哪一档画起 */
  private from(key: string): Level { return this.fixed ? [0, 0] : this.hd[key] || START[this.wish]; }

  who(L: Pick<Look, 'aura' | 'arm'>): Cast {
    let arm: Arm | undefined = L.arm;
    if (arm?.id && !this.lab.hasArm(arm.id)) arm = undefined; // 图还在路上：先不亮，免得闪一下别的
    else if (arm?.id && !this.lab.thing('arm:' + arm.id)) arm = arm.kind ? { kind: arm.kind } : undefined; // 图抠不出来：照种类画
    return { ...L.aura, arm };
  }
  /** 把一张卡排好；颜料没齐就返回 false */
  private lay(c: Cel, t: number, still: boolean) {
    const { s } = this, L = c.look, age = still ? 9 : t - c.born, q = still ? -1 : (t - c.poke) / POKE_S, x = this.who(L);
    s.begin(L.w, L.h, t + L.seed * 97, L.seed); s.need.clear(); s.day = !L.dark; s.folk = !!L.pic && this.lab.sees(L.pic);
    if (L.at) s.at(...L.at);
    s.dense = clamp((L.w * L.h) / 42000, 0.5, 1.5) * (0.55 + this.q * 0.45);
    if (L.lift) {
      const [bw, bh] = L.lift, k = clamp(age / 0.16, 0, 1), P = c.pos || [0, 0];
      paintInk(s, L.aura.main, x);
      auraOut(s, [bw / 2, bh / 2], k, c.path.map((p) => ({ x: p.x - P[0], y: p.y - P[1], t: p.t })), t);
      const d = s.dense; s.dense = d * 0.8; idleScene(s, x, { k: 0.95 * k, figure: false, side: null, poke: q }); s.dense = d;
    } else {
      s.touch = c.taps.filter((p) => t - p.t < TAP_S).map((p) => { const a = s.on(p.x, p.y); return { x: a[0], y: a[1], s: t - p.t }; });
      idleScene(s, x, { k: L.k * clamp(age / 0.45, 0, 1), figure: L.figure, face: L.face, sway: c.sway ? swing(c.sway, t) : L.card || L.hole ? { a: 0.05 * Math.sin(t * 0.8), up: 0, fall: -1 } : undefined, card: L.card || (L.shade === 'around' || L.shade === 'edge' ? L.hole : undefined), grown: still ? 1 : out(clamp((age - 0.1) / 1.5)), side: L.side, charge: c.charge, poke: q, punch: c.hush ? 0.55 : L.pic ? 0.5 : L.shade === 'around' ? 0.42 : 0.75 });
      if (c.taps.length) { c.taps = c.taps.filter((p) => t - p.t < TAP_S); paintInk(s, L.aura.main, x); sparks(s, c.taps, t); }
    }
    s.need.add('cell');
    return this.lab.ready(s.need);
  }
  /** 画一批卡。返回真的画出来了的那几张 */
  cells(list: Cel[], t: number, still = false): Cel[] {
    const { lab } = this, at: [Cel, number, number, number, number][] = [], k = still ? 1 : this.q, WIDE = 1536;
    // 摊开：一行放不下就换行
    let x = 0, y = 0, row = 0, far = 0;
    for (const c of list) { const z = c.look.dpr * k, w = Math.max(4, Math.round(c.look.w * z)), h = Math.max(4, Math.round(c.look.h * z)); if (x && x + w > WIDE) { x = 0; y += row + 2; row = 0; } at.push([c, x, y, w, h]); x += w + 2; far = Math.max(far, x); row = Math.max(row, h); }
    if (!at.length) return [];
    lab.sheet(far, y + row);
    const did: typeof at = [];
    for (const a of at) {
      const [c, x, y] = a, L = c.look;
      if (!this.lay(c, t, still)) continue;
      const q = (t - c.poke) / POKE_S;
      lab.cell(this.s, L.dpr * k, x, y, { dark: L.dark, shade: L.shade ? SHADE[L.shade] : 0, loud: Math.max(c.charge, seg(q, 0, 0.14) * (1 - seg(q, 0.7, 1)) * (c.hush ? 0.3 : 1), c.taps.length ? hump(t - c.taps[0].t, 0, 0.1, TAP_S) * 0.6 : 0), hole: L.hole, cut: !L.whole, edge: L.edge, tone: L.tone, pic: L.pic });
      did.push(a);
    }
    if (did.length) {
      const pic = lab.cv.transferToImageBitmap();
      for (const [c, x, y, w, h] of did) { const { g, cv } = c; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.drawImage(pic, x, y, w, h, 0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over'; }
      pic.close();
    }
    return did.map((a) => a[0]);
  }
  private lag = 0;
  /** 同时许几张画在排队：平时两张，画得慢就一张。慢的时候多排只会让手指的动静跟着一起等 */
  get lane() { return this.lag > 140 ? 1 : 2; }
  /** 等显卡真的画完再叫一声。没画完就一直等：当它画完了接着往里塞，活会越堆越多，整页都跟着卡死 */
  after(f: (ms: number) => void) {
    const { gl } = this.lab, t0 = performance.now(), s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!s) return f(0);
    gl.flush();
    const ask = () => { const ms = performance.now() - t0; if (!this.lab.lost && ms < 12000 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(ask, ms < 60 ? 2 : 8); gl.deleteSync(s); this.lag += (Math.min(ms, 1500) - this.lag) * 0.3; f(ms); };
    setTimeout(ask, 1);
  }
  /** 这一拍花了多久：太慢就画粗点，一直很闲再试着画细点 */
  judge(ms: number) {
    if (this.fixed) return;
    // 看中间那个数：偶尔顿一下（切页、来消息）不算慢
    this.slow.push(Math.min(ms, 1500)); if (this.slow.length < 9) return; const m = mid(this.slow); this.slow.shift();
    if (m > 28 && this.q > 0.6) { this.roof = this.q * 0.95; this.q = Math.max(m > 90 ? 0.4 : 0.6, this.q * 0.85); this.slow = []; this.calm = 0; this.keep(this.q, this.hd); }
    else if (m < 11) { if (++this.calm > 90 && this.q < this.roof) { this.q = Math.min(this.roof, this.q * 1.08); this.calm = 0; this.keep(this.q, this.hd); } } else this.calm = 0;
  }

  /* ---------- 整屏 ---------- */
  /** 眼前这一页、手指划过的路、擦过的地方 */
  private plan: Plan | null = null; private fake = false; private trail: { x: number; y: number; t: number }[] = []; private mark = new Uint8Array(RUB_W * RUB_H); private wet = false; private now = 0; private size: [number, number] = [1, 1]; private last: [number, number, number] | null = null;
  drag(x: number, y: number) {
    const l = this.last; this.last = [x, y, this.now];
    this.trail.push({ x, y, t: this.now }); if (this.trail.length > 40) this.trail.shift();
    // 从上一点到这一点，一路擦过去
    const [w, h] = this.size, go = l && this.now - l[2] < 0.2 ? Math.max(1, Math.ceil(Math.hypot(x - l[0], y - l[1]) / 10)) : 1, R = 25, kx = RUB_W / w, ky = RUB_H / h;
    for (let i = 1; i <= go; i++) {
      const cx = (go > 1 ? l![0] + ((x - l![0]) * i) / go : x) * kx, cy = (go > 1 ? l![1] + ((y - l![1]) * i) / go : y) * ky, rx = R * kx, ry = R * ky;
      for (let v = Math.max(0, Math.floor(cy - ry)); v <= Math.min(RUB_H - 1, cy + ry); v++) for (let u = Math.max(0, Math.floor(cx - rx)); u <= Math.min(RUB_W - 1, cx + rx); u++) { const d = 1 - Math.hypot((u - cx) / rx, (v - cy) / ry), j = v * RUB_W + u; if (d > 0) this.mark[j] = Math.max(this.mark[j], Math.min(255, d * 520)); }
    }
    this.wet = true;
  }
  /** 点过的地方 */
  private taps: { x: number; y: number; t: number; i: number }[] = []; private nth = 0;
  knock(x: number, y: number) { this.taps.push({ x, y, t: this.now, i: ++this.nth }); if (this.taps.length > 5) this.taps.shift(); }
  private stage(o: Show, x: Cast, p: number, sec: number, tier = 0) {
    const { s } = this;
    s.begin(o.w, o.h, sec + o.seed * 97, o.seed); s.day = false; s.folk = !!o.pic && this.lab.sees(o.pic);
    s.at(...(o.at || ([o.w / 2, o.h * (o.w > o.h ? 0.46 : 0.4), Math.min(o.w * 0.4, o.h * 0.27)] as [number, number, number])));
    s.dense = clamp(Math.sqrt((o.w * o.h) / 340000), 0.6, 1.4) * [1.05, 0.88, 0.72][tier];
    s.plan = this.plan; s.fake = this.fake; s.combo = o.combo || 0; s.beat = o.beat; s.touch = [];
    if (this.plan) for (const q of this.trail) { const e = this.now - q.t; if (e < 1.6) { const a = s.on(q.x, q.y); s.touch.push({ x: a[0], y: a[1], s: e }); } }
    s.knock = this.taps.map((q) => { const a = s.on(q.x, q.y); return { x: a[0], y: a[1], s: this.now - q.t, i: q.i }; }).filter((q) => q.s < KNOCK_S);
    castScene(s, x, o.move, p, { lite: o.lite, ms: o.ms });
  }
  /** 猜到马上要用的（刚翻开谁的档案）：先把 TA 那几招的颜料调上 */
  foresee(l: Pick<Look, 'aura' | 'arm'>) { this.s.need.clear(); const sig = sigOf(l.aura); for (const lite of sig ? [true] : [false]) for (const p of [0.2, 0.33, 0.5, 0.75]) this.stage({ w: 400, h: 860, dpr: 1, aura: l.aura, arm: l.arm, move: l.aura.main, seed: 0.5, lite }, this.who(l as Look), p, 2); this.lab.ready(this.s.need); this.lab.ready(AFTER); if (sig) this.soon = needsOf(sig, this.from(sig)[1]); }
  /** on：go 开演、end 散场。返回的函数用来叫停 */
  cast(cv: OffscreenCanvas, o: Show, still: boolean, ms: number, on: (m: 'go' | 'end') => void, next: (f: () => void) => void, page?: Rub): () => void {
    const g = cv.getContext('bitmaprenderer')!, { lab, s } = this, x = this.who(o as unknown as Look), need = new Set<string>(AFTER);
    let off = false, t0 = 0, flying = 0, drawn = 0, freed = 0;
    let began = 0;
    const born = performance.now(), close = () => { if (off) return; off = true; lab.givePage(null); this.plan = null; lab.shed(); if (!t0) return; if (!this.fixed) this.hd[key] = pace.then; /* 看了大半场才算数：一上来就跳过的不记 */ const ran = Math.min(ms, performance.now() - t0); if (!still && ran > ms * 0.6) this.keep(this.q, this.hd, o.lite ? undefined : [pace.fine, Math.round((drawn / ran) * 1000)]); };
    // 专属大招要拿这一页来折腾；没拓到就给它几块空框
    this.trail = []; this.taps = []; this.nth = 0; this.last = null; this.mark.fill(0); this.wet = false; this.now = 0; this.size = [o.w, o.h];
    if (!o.lite && (sigOf(o.aura, o.move) || page)) { this.fake = !page; this.plan = page?.plan || blankPlan(o.w, o.h); const b = page || blankPics(this.plan); lab.givePage(b.pic as TexImageSource, b.map as TexImageSource); } else this.plan = null;
    page?.pic.close(); page?.map.close();
    const sig = o.lite ? null : sigOf(o.aura, o.move), film = !!sig && !!this.plan && ((o.combo || 0) < 3 || !ENCORE[sig]), key = o.lite ? 'lite' : sig ? (film ? sig : sig + '+') : 'big', known = this.fixed || !!this.hd[key], pace = new Pace(this.from(key), o.dpr, AIM[this.wish]); let tier = pace.tier; claim(lab.gl); spare(tier);
    // 整页都画进来的那几套，封面也在页面里头了：别再给封面上的人让路，不然封面那一块会被压成一片黑
    if (film) o = { ...o, pic: undefined };
    /** 开演前先悄悄试画几帧：颜料、画布都热好了，也量出这台手机带得动多细 */
    const tries = still || this.fixed || (o.lite && known) ? [] : o.lite ? [0.3, 0.55, 0.3, 0.55] : known ? [0.3, 0.6, 0.85] : [0.3, 0.6, 0.85, 0.3, 0.6, 0.85], cost: [number, number][] = [];
    s.need.clear();
    // 大招用的颜料有现成的单子；别的先空演一遍，看看要用哪些
    if (film) for (const k of needsOf(sig!, tier)) need.add(k);
    else for (const p of [0.05, 0.12, 0.2, 0.3, 0.33, 0.4, 0.45, 0.5, 0.56, 0.62, 0.68, 0.75, 0.82, 0.9]) this.stage(o, x, p, 2);
    if (!o.lite) { this.knock(o.w / 2, o.h / 2); this.now = 0.12; this.stage(o, x, 0.5, 2); this.now = 0.9; this.stage(o, x, 0.5, 2); this.taps = []; this.nth = 0; this.now = 0; } // 点一下要用的颜料也先备着
    for (const k of s.need) need.add(k);
    const paint = (p: number, sec: number) => { this.now = sec; if (this.wet) { lab.giveRub(this.mark); this.wet = false; } this.stage(o, x, p, sec, tier); lab.cast(s, pace.fine, o.pic, o.lite ? 0.85 : 0.5, false, Math.min(o.dpr, Math.max(pace.fine, 2.2))); }, show = (p: number, sec: number) => { paint(p, sec); g.transferFromImageBitmap(lab.cv.transferToImageBitmap()); drawn++; };
    const frame = () => {
      if (off) return;
      if (lab.lost) { off = true; return on('end'); }
      const now = performance.now();
      if (!t0) {
        if (!lab.ready(need)) { if (now - born < (this.fixed ? 20000 : film ? 6000 : o.lite ? 2600 : 1600)) return void setTimeout(frame, 16); if (o.lite) { off = true; return on('end'); } } // 实在等不到：入场招就算了
        if (tries.length) {
          const p = tries.shift()!, a = performance.now(); began ||= a; paint(p, (p * ms) / 1000 + 2); const cpu = performance.now() - a;
          return this.after((gpu) => {
            if (off) return; cost.push([gpu, cpu]); if (performance.now() - began > 420) tries.length = 0;
            // 头一轮要现铺画布，不准；看第二轮里最费劲的那一帧
            if (!tries.length && !known) { const n = o.lite ? 2 : 3, L = cost.length > n ? cost.slice(n) : cost.slice(-1); pace.trial(Math.max(...L.map((q) => q[0])), Math.max(...L.map((q) => q[1]))); if (pace.tier > tier && (!film || lab.ready(needsOf(sig!, pace.tier)))) spare(tier = pace.tier); }
            this.now = 0; frame();
          });
        }
        t0 = performance.now(); on('go');
        if (still) { const g = !o.lite && sigOf(o.aura, o.move); show(g ? SIGS[g].pose : 0.46, 3); return; }
      } else {
        // 吃力：换省力的画法。先在旁边调好，调好了再换
        if (pace.tier > tier && (!film || lab.ready(needsOf(sig!, pace.tier)))) spare(tier = pace.tier, true);
      }
      const p = Math.max(0, (now - t0) / ms);
      if (p >= 1) { close(); g.transferFromImageBitmap(null); return on('end'); }
      if (flying < this.lane) { flying++; const a = performance.now(); show(p, (now - t0) / 1000 + 2); const b = performance.now(); this.after((wait) => { flying--; const end = b + wait; if (!this.fixed) pace.note(end - Math.max(b, freed), b - a); freed = end; }); }
      next(frame);
    };
    frame();
    return close;
  }
}
