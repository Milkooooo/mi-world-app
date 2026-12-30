// 余韵的管事：一件小玩意儿从头活到尾，在这儿替它数时间、递手指的动静、画出来。没人碰就慢下来，再没人碰就睡着，不费电。
import type { Aura } from '../catalog';
import type { Rub } from '../rub';
import type { Arm } from './wield';
import type { Bench } from './bench';
import { mid } from './pace';
import { idleInk, type Cast } from './direct';
import { RUB_H, RUB_W } from './lab';
import { World, type Act, type Buzz, type Hot, type Toy } from './stay';
import { toyFor } from './toys';

export type Stay = { w: number; h: number; dpr: number; aura: Aura; arm?: Arm; seed: number; opened: number; day: boolean; /** 刚放完整套大招 */ strong: boolean; /** 先把时间往前拨几秒（截图、自查用） */ skip?: number };
export type Heard = { k: 'live' } | { k: 'hot'; L: Hot[]; wet: [number, number, number][] } | { k: 'act'; L: Act[] } | { k: 'hum'; how: Buzz } | { k: 'egg'; slot: 'one' | 'two'; n: number; x: number; y: number } | { k: 'nap'; on: boolean };
/** 手指的一下：down 按下 move 划 up 抬起 off 被打断（开始滚动了）；g：抓着几号 */
export type Poke = { how: 'down' | 'move' | 'up' | 'off'; x: number; y: number; g?: number; at: number };

export class Linger {
  w = new World(RUB_W, RUB_H); private toy: Toy | null; private off = false; private nap = false; private hold = true; private g; private flying = 0; private last = 0; private timer: ReturnType<typeof setTimeout> | undefined; private live = false; private hots = ''; private hotAt = 0; private ready = false; private born = 0; private slow: number[] = []; private z = 1; private from = 0;
  constructor(private b: Bench, private cv: OffscreenCanvas, private o: Stay, private x: Cast, private say: (m: Heard) => void) {
    this.g = cv.getContext('2d')!; const { w } = this; w.w = o.w; w.h = o.h; w.day = o.day; w.seed = o.seed; w.opened = o.opened; w.salt(o.seed + performance.now() / 1e7); this.toy = toyFor(x); this.born = performance.now(); this.from = o.seed * 40;
  }
  get can() { return !!this.toy; }
  /** 正画着吗（显卡这会儿不只伺候小卡片） */
  get awake() { return !this.nap && !this.hold && !this.paused && !this.hushed; }
  /** 换上新拓的一页。soft：只是滑了一小截，东西都还在原来的地方，别重来 */
  page(p: Rub, o: { soft?: boolean; strong?: boolean }) {
    const { w } = this; this.b.lab.givePage(p.pic as TexImageSource, p.map as TexImageSource); p.pic.close(); p.map.close(); w.plan = p.plan; if (o.soft && w.roll) this.toy?.shift?.(w.roll); w.slid = w.roll; w.roll = w.rolled = 0;
    if (!o.soft) { w.strong = !!o.strong; w.age = 0; w.mark.fill(0); w.marked = true; this.toy?.fresh(w); if (this.o.skip) { for (let i = 0; i < this.o.skip * 24; i++) this.step(1 / 24); w.acts = []; w.eggs = []; w.hum = null; } }
    this.hold = false; this.wake();
  }
  /** 台子让给别人了（正放大招） */
  yield() { this.hold = true; clearTimeout(this.timer); }
  stop() { this.off = true; clearTimeout(this.timer); }
  /** 停一停 / 接着来 */
  rest(on: boolean) { this.paused = on; if (on) clearTimeout(this.timer); else this.wake(); }
  private paused = false; private hushed = false;
  /** 正翻着页：先停笔 */
  calm(on: boolean) { if (this.hushed === on) return; this.hushed = on; if (on) clearTimeout(this.timer); else this.wake(); }
  private wake() { this.w.quiet = 0; if (this.off || this.hold || this.paused || this.hushed) return; if (this.nap) { this.nap = false; this.say({ k: 'nap', on: false }); this.last = 0; } clearTimeout(this.timer); this.timer = setTimeout(this.frame, 0); }
  private down: [number, number, number] | null = null; private seen = 0;
  poke(p: Poke) {
    const { w } = this, H = w.hand, dt = Math.max(0.008, Math.min(0.12, (p.at - this.seen) / 1000)); this.seen = p.at;
    if (p.how === 'down') { Object.assign(H, { on: true, x: p.x, y: p.y, vx: 0, vy: 0, held: 0, far: 0 }); this.down = [p.x, p.y, p.at]; if (p.g !== undefined) w.grab = p.g; }
    else if (p.how === 'move') { if (!H.on) return; const dx = p.x - H.x, dy = p.y - H.y; w.segs.push([H.x, H.y, p.x, p.y]); H.vx = H.vx * 0.5 + (dx / dt) * 0.5; H.vy = H.vy * 0.5 + (dy / dt) * 0.5; H.x = p.x; H.y = p.y; H.far += Math.hypot(dx, dy); }
    else { if (p.how === 'up' && this.down && H.far < 9 && p.at - this.down[2] < 420) w.taps.push([p.x, p.y]); H.on = false; if (w.grab >= 0) { w.let = w.grab; w.grab = -1; } this.down = null; }
    this.wake();
  }
  roll(y: number, d: number) { const { w } = this; w.roll = y; w.rolled += d; if (this.nap && Math.abs(d) < 2) return; this.wake(); }
  tilt(x: number, y: number) { const { w } = this, far = Math.hypot(x - w.tilt[0], y - w.tilt[1]); w.tilt = [x, y]; if (far > 0.06) this.wake(); }
  private step(dt: number) {
    const { w } = this; w.dt = dt; w.t += dt; w.age += dt; w.quiet += dt; if (w.hand.on) { w.hand.held += dt; w.quiet = 0; }
    w.gust += ((dt > 0 ? w.rolled / dt : 0) - w.gust) * Math.min(1, dt * 9); if (Math.abs(w.gust) < 1) w.gust = 0; if (!w.segs.length) { const k = Math.exp(-dt * 12); w.hand.vx *= k; w.hand.vy *= k; }
    this.toy!.step(w); w.segs = []; w.taps = []; w.let = -1; w.rolled = 0;
  }
  private frame = () => {
    if (this.off || this.hold || !this.toy) return; const { b, w, toy } = this, now = performance.now(); if (b.lab.lost) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60; this.last = now; this.step(dt);
    if (w.acts.length) { this.say({ k: 'act', L: w.acts }); w.acts = []; } if (w.hum) { this.say({ k: 'hum', how: w.hum }); w.hum = null; } for (const [slot, n] of w.eggs) this.say({ k: 'egg', slot, n, x: w.hand.x, y: w.hand.y }); w.eggs = [];
    if (now - this.hotAt > 90 && !w.hand.on) { const L = (toy.hot?.(w) || []).map((q) => q.map((v) => Math.round(v)) as Hot), wet = (toy.wet?.(w) || []).slice(0, 60).map((q) => q.map(Math.round) as [number, number, number]), s = L.map((q) => [q[0], q[1] >> 1, q[2] >> 1, q[3]].join()).join(';') + '|' + wet.map((q) => [q[0] >> 3, q[1] >> 3].join()).join(';'); if (s !== this.hots) { this.hots = s; this.hotAt = now; this.say({ k: 'hot', L, wet }); } }
    if (this.flying < this.b.lane) this.draw();
    const p = toy.pace(w), busy = p === 2 || w.hand.on || w.quiet < 0.6;
    if (this.ready && w.quiet > (p ? 26 : 7) && !w.hand.on) { this.nap = true; this.say({ k: 'nap', on: true }); return; }
    this.timer = setTimeout(this.frame, Math.max(4, (busy ? 32 : 66) - (performance.now() - now)));
  };
  private draw() {
    const { b, w, o } = this, { s, lab } = b; s.begin(o.w, o.h, this.from + w.t, o.seed); s.day = false; if (o.day) { s.onPaper = true; s.post.bloom = this.x.main === 'water' ? 0.2 : 0.6; } s.at(o.w / 2, o.h * 0.44, Math.min(o.w * 0.4, o.h * 0.27)); s.dense = 0.8; s.plan = w.plan; s.fake = false; s.need.clear(); idleInk(s, this.x); s.sheet('plain'); this.toy!.draw(s, w);
    if (!this.ready) { if (!lab.ready(s.need) || !lab.ready(['down', 'up', 'rays', 'final'])) { if (performance.now() - this.born > 20000) this.off = true; return; } this.ready = true; } else if (!lab.ready(s.need)) return;
    if (w.marked) { lab.giveRub(w.mark as Uint8Array<ArrayBuffer>); w.marked = false; }
    const z = o.dpr * this.z, W = Math.round(o.w * z), H = Math.round(o.h * z), y = lab.cast(s, z, undefined, 0, true); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    const pic = lab.cv.transferToImageBitmap(); this.g.globalCompositeOperation = 'copy'; this.g.drawImage(pic, 0, y, W, H, 0, 0, W, H); pic.close(); this.flying++;
    b.after((ms) => { this.flying--; if (b.fixed) return; /* 一直慢才画粗一点，偶尔顿一下不算 */ this.slow.push(ms); if (this.slow.length < 9) return; const m = mid(this.slow); this.slow.shift(); if (m > 28 && this.z > 0.6) { this.z = Math.max(m > 90 ? 0.4 : 0.6, this.z * 0.86); this.slow = []; } });
    if (!this.live) { this.live = true; this.say({ k: 'live' }); }
  }
}
