// 舞台：管画布、镜头、手势、文字标签和换场。每个场景（宇宙、星系、隧道、卡牌塔、图书馆）只管自己画什么。
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';
import type { Held, Near } from '../motion/unfold';
import { makePost, type Post } from './post';
import { add, allBrewed, dotCloud, dot, hsl, lookAt, makeInks, mul4, mulS, nebulaTex, norm, persp, sub, cross, type Inks, type M4, type Mesh, type V3 } from './gl';

export type Item = { table: string; id: string };
export type Label = { id: string; text: string; sub?: string; pos: V3; /** 越大越先显示 */ rank: number; /** 往下挪多少像素 */ dy?: number; hue?: number; big?: boolean; on?: boolean; hide?: boolean };
export type Mood = { c1: V3; c2: V3; base: V3; k: number };

export interface Scene {
  mood: Mood;
  draw(t: number, dt: number): void;
  labels?: Label[];
  /** 屏幕最下面这么高的一截被名牌占着，标签别往那儿放 */
  low?: number;
  pan?(dx: number, dy: number, x: number, y: number): void;
  fling?(vx: number, vy: number): void;
  pinch?(k: number, x: number, y: number): void;
  down?(x: number, y: number): void;
  /** off：不算数（第二根手指按下来了，或者被系统打断） */
  up?(off?: boolean): void;
  tap?(x: number, y: number): void;
  /** 选中 / 放回去（null）。now：别飞，直接就位（在档案里翻到了别人，合上时手里得已经是这位） */
  focus(id: string | null, now?: boolean): void;
  /** 手里拿着的是不是它；是的话，它在屏幕上什么样 */
  held?(id: string): Held | null;
  /** 手里这件借去翻开了：先别画，还回来再画 */
  lend?(on: boolean): void;
  /** 按这个场景里的先后，它的上一份、下一份 */
  near?(id: string): Near | null;
  /** 上一个 / 下一个 */
  step?(d: number): void;
  jump?(k: number): void;
  /** 闭着眼睛抽一张 */
  lucky?(): void;
  /** 拉开幕布之前：每帧叫一次，眼前的东西备齐了返回 true */
  prep?(): boolean;
  drop(): void;
  /** 测试和排查用 */
  probe?(): Record<string, unknown>;
}
export type Host = {
  /** 选中了谁（null：放回去） */
  pick(x: Item | null): void;
  /** 选中之后又点了一下：翻开它的档案 */
  open(x: Item): void;
  /** 手里的正被往上拎：0…1，到 1 就是松手会翻开 */
  arm?(k: number): void;
  /** 走到哪儿了（时间线第几段、图书馆哪个书架） */
  tell(x: { at: number; total?: number }): void;
  /** 换到另一个场景 */
  enter(kind: string, pid: string, id?: string): void;
};

/* 画面多细才顺，每个场景各记各的 */
const QKEY = 'mi_scene_q', START = 0.85;
const loadQ = (): Record<string, number> => { try { const v = JSON.parse(localStorage.getItem(QKEY) || '{}'), out: Record<string, number> = {}; for (const [k, q] of Object.entries(v)) if (typeof q === 'number' && q >= 0.55 && q <= 1) out[k] = q; return out; } catch { return {}; } };
const saveQ = (key: string, q: number) => { if (key) try { localStorage.setItem(QKEY, JSON.stringify({ ...loadQ(), [key]: +q.toFixed(2) })); } catch { /* 记不住就下次再试 */ } };

export class Stage {
  gl: WebGL2RenderingContext;
  ink: Inks;
  scene: Scene | null = null;
  w = 1; h = 1; dpr = 1;
  /** 镜头 */
  eye: V3 = [0, 0, 6]; V: M4 = lookAt([0, 0, 6], [0, 0, 0]); P: M4 = persp(0.9, 1, 0.1, 200); VP: M4 = mul4(this.P, this.V);
  R: V3 = [1, 0, 0]; U: V3 = [0, 1, 0]; F: V3 = [0, 0, -1]; tan = 0.5;
  /** 0…1：场景的明暗；换场时先暗后亮 */
  fade = 0;
  time = 0;
  frames = 0;
  /** 飞得快的时候拉出光丝（0…1） */
  rush = 0; rushC: V3 = [0.8, 0.85, 1];
  /** 手机往哪边歪了一点（-1…1）：画面跟着错开一点，像隔着一扇窗往里看 */
  lean: [number, number] = [0, 0];
  /** 亮的地方晕开多少；0 = 省掉 */
  bloom = 0.85;
  /** 幕布：东西还没备齐（true）、备齐了（false） */
  onHold: (on: boolean) => void = () => {};
  /** 从换场到拉开幕布等了多久（毫秒） */
  waited = 0;
  private hold = 0; private key = ''; private fence: WebGLSync | null = null; private dry = 0;
  private win = 0; private winN = 0;
  private raf = 0; private last = 0; private slow = 0; private fine = 0; private tries = 0; private born = 0; private q = START; private stop: (() => void)[] = [];
  private paused = new Set<string>();
  private swap: { t: number; make: (() => Scene) | null; warp: number; color: V3 } | null = null;
  private nebula: ReturnType<typeof nebulaTex>; private stars: Mesh; private post: Post;
  private taps: { x: number; y: number; t: number }[] = []; private sparks: Mesh; private bursts: { p: V3; c: V3; r: number; t: number }[] = []; private falls: { a: [number, number]; b: [number, number]; t: number; k: number }[] = []; private nextFall = 3; private flash = 0; private flashC: V3 = [1, 1, 1];
  private tags = new Map<string, HTMLElement & { _on?: boolean; _w?: number; _h?: number; _key?: string }>();
  private tick = 0; private dt = 0.016;
  mood: Mood = { c1: hsl(268, 0.6, 0.4), c2: hsl(210, 0.6, 0.34), base: [0.02, 0.016, 0.045], k: 0.6 };

  constructor(private cv: HTMLCanvasElement, private layer: HTMLElement, private onLost: () => void, private onFail: (e: Error) => void = () => {}) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', depth: false });
    if (!gl) throw new Error('这台手机画不了三维画面');
    this.gl = gl;
    this.ink = makeInks(gl);
    this.post = makePost(gl);
    this.nebula = nebulaTex(gl);
    this.stars = dotCloud(gl, 900, 5, (r) => { const a = r() * Math.PI * 2, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), warm = r(); return { p: [Math.cos(a) * q * 60, y * 60, Math.sin(a) * q * 60], s: 0.1 + Math.pow(r(), 9) * 0.55, c: warm > 0.8 ? [1, 0.86, 0.68] : warm < 0.25 ? [0.72, 0.82, 1] : [0.94, 0.93, 1] }; });
    this.sparks = dotCloud(gl, 120, 17, (r) => { const a = r() * Math.PI * 2, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), v = 0.35 + 0.65 * r(); return { p: [Math.cos(a) * q * v, y * v + 0.14, Math.sin(a) * q * v], s: 0.022 + Math.pow(r(), 3) * 0.06, c: [r(), 0, 0] }; });
    const lost = (e: Event) => { e.preventDefault(); this.onLost(); };
    cv.addEventListener('webglcontextlost', lost);
    this.stop.push(() => cv.removeEventListener('webglcontextlost', lost));
    const ro = new ResizeObserver(() => this.size());
    ro.observe(cv);
    this.stop.push(() => ro.disconnect());
    const vis = () => this.pause('hidden', document.hidden);
    document.addEventListener('visibilitychange', vis);
    this.stop.push(() => document.removeEventListener('visibilitychange', vis));
    this.hands();
    this.tilt();
    this.size();
    this.run();
  }

  size() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2) * this.q;
    this.w = this.cv.clientWidth || 1; this.h = this.cv.clientHeight || 1;
    const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
  }

  private sharp(d: number) { this.q = Math.max(0.55, Math.min(1, this.q + d)); this.slow = this.fine = this.win = 0; this.winN = -5; this.size(); saveQ(this.key, this.q); }

  /** 有弹层盖在上面、或者切到后台：先停笔 */
  pause(why: string, on: boolean) { if (on) this.paused.add(why); else this.paused.delete(why); if (!this.paused.size) this.run(); }

  camera(eye: V3, at: V3, fov: number, up: V3 = [0, 1, 0]) {
    if (this.lean[0] || this.lean[1]) {
      const f = sub(at, eye), r = norm(cross(f, up)), u = norm(cross(r, f)), k = Math.min(1.6, Math.hypot(...f)) * 0.085;
      eye = add(eye, add(mulS(r, this.lean[0] * k), mulS(u, this.lean[1] * k)));
    }
    this.eye = eye;
    this.tan = Math.tan(fov / 2);
    this.P = persp(fov, this.w / this.h, 0.05, 140);
    this.V = lookAt(eye, at, up);
    this.VP = mul4(this.P, this.V);
    this.F = norm(sub(at, eye)); this.R = norm(cross(this.F, up)); this.U = cross(this.R, this.F);
  }
  project(p: V3): { x: number; y: number; z: number } {
    const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return { x: ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * this.w, y: (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * this.h, z: w };
  }
  /** 屏幕上这一点往里看的方向 */
  ray(x: number, y: number): V3 { const nx = (x / this.w * 2 - 1) * this.tan * this.w / this.h, ny = (1 - y / this.h * 2) * this.tan; return norm(add(this.F, add(mulS(this.R, nx), mulS(this.U, ny)))); }
  /** 离镜头这么远的地方，一像素是多大 */
  perPx(z: number) { return (2 * z * this.tan) / this.h; }

  /** 换场：暗下去（可以带跃迁的光丝），换好，再亮起来 */
  show(make: () => Scene, { warp = 0, color = [0.7, 0.75, 1] as V3, key = '' } = {}) {
    this.key = key; this.tries = 0;
    const q = loadQ()[key] ?? START; // 上次这个场景用多细的画面才顺，这次一上来就用它
    if (q !== this.q) { this.q = q; this.size(); }
    this.ink.brew(['ripple', 'spark', 'shafts', 'sigil', 'flare', 'streak', ...(warp ? ['warp' as const] : [])]);
    if (motionLevel() === 'off') { this.nebula.bake(true); this.scene?.drop(); this.clearTags(); this.scene = make(); this.fade = 1; this.swap = null; this.run(); return; }
    this.swap = { t: this.scene ? 0 : 0.5, make, warp: motionLevel() === 'full' ? warp : 0, color };
    this.run();
  }

  private run() { if (!this.raf && !this.paused.size) { this.last = 0; this.raf = requestAnimationFrame(this.frame); } }
  private frame = (now: number) => {
    this.raf = 0;
    if (this.paused.size) return;
    // 半路画不下去了：停笔、说一声，别留一块黑屏在那儿
    try { this.render(now); } catch (e) { this.paused.add('broken'); console.error(e); this.onFail(e as Error); }
  };
  /** 现在就画一帧，趁它还在画布上，好让别人照着抄一张 */
  still() { cancelAnimationFrame(this.raf); this.raf = 0; try { this.render(performance.now()); } catch { /* 抄不到就算了 */ } if (this.paused.size) { cancelAnimationFrame(this.raf); this.raf = 0; } }
  private render(now: number) {
    const gap = this.last ? now - this.last : 16;
    this.last = now;
    const dt = Math.min(0.05, Math.max(0.001, gap / 1000));
    this.dt = dt; this.time += dt; this.frames++;
    // 老掉帧就把画面调粗一点；手机发热时也不至于越来越卡。刚换场那一下本来就忙，不算；一直很顺就再调细回来
    if (this.swap) { this.born = this.time; this.win = 0; this.winN = -3; }
    if (this.time - this.born > 0.2) {
      // 一上来就明显带不动：十来帧就看得出来，马上调，别等人家看完一段卡的
      this.win += this.winN >= 0 ? Math.min(gap, 120) : 0;
      if (++this.winN >= 12) { const avg = this.win / 12; this.win = this.winN = 0; if (avg > 24 && this.q > 0.55) this.sharp(avg > 36 ? -0.3 : -0.15); }
      if (gap > 26) { this.slow++; this.fine = 0; } else { if (this.slow > 0) this.slow -= 0.34; if (gap < 19) this.fine += dt; }
      if (this.slow > 26 && this.q > 0.55) this.sharp(-0.15);
      else if (this.fine > 5 && this.q < 1 && this.tries < 3) { this.tries++; this.sharp(0.15); }
    }

    let warp = 0, color: V3 = [1, 1, 1];
    if (this.swap) {
      const s = this.swap, len = s.warp ? 1.15 : 0.5;
      if (!this.hold) s.t += dt / len;
      if (s.make && s.t >= 0.5) { this.scene?.drop(); this.clearTags(); this.scene = s.make(); s.make = null; s.t = 0.5; this.hold = now; this.onHold(true); }
      if (this.hold) {
        // 颜料调好、眼前的卡印好，再拉开幕布；实在太慢也不死等
        const set = this.scene?.prep?.() !== false, ink = allBrewed(this.gl), sky = this.nebula.bake();
        const late = now - this.hold > 3200;
        if (!(set && ink && sky) && !late) { this.raf = requestAnimationFrame(this.frame); return; }
        this.nebula.bake(true);
        // 先在幕布后面黑着画一帧：显卡头一回画总要多忙一阵，让它忙完再拉开
        if (!this.dry) { this.dry = 1; this.fade = 0; }
        else if (this.fence && !late && this.gl.getSyncParameter(this.fence, this.gl.SYNC_STATUS) !== this.gl.SIGNALED) { this.raf = requestAnimationFrame(this.frame); return; }
        else { this.gl.deleteSync(this.fence); this.fence = null; this.dry = 0; this.waited = now - this.hold; this.hold = 0; this.onHold(false); }
      }
      this.fade = this.dry ? 0 : s.t < 0.5 ? Math.max(0, 1 - s.t * 2.4) : Math.min(1, (s.t - 0.5) * 2.2);
      warp = s.warp * Math.sin(clamp(s.t, 0, 1) * Math.PI); color = s.color;
      if (s.t >= 1) { this.swap = null; this.fade = 1; }
    }
    const { gl, scene } = this;
    this.post.begin(this.cv.width, this.cv.height, this.q > 0.8);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (scene) {
      const k = 1 - Math.exp(-dt * 5), m = this.mood, to = scene.mood;
      for (const a of ['c1', 'c2', 'base'] as const) m[a] = [0, 1, 2].map((i) => m[a][i] + (to[a][i] - m[a][i]) * k) as V3;
      m.k += (to.k - m.k) * k;
      scene.draw(this.time, dt);
    }
    if (this.rush > warp) { warp = this.rush; color = this.rushC; }
    this.rush = 0;
    if (warp > 0.01) {
      gl.disable(gl.DEPTH_TEST);
      this.ink.warp.use().f('uW', warp).f('uTime', this.time * 1.4).f('uAsp', this.w / this.h).v2('uPx', 1 / this.w, 1 / this.h).v3('uC', color);
      gl.bindVertexArray(this.ink.rays.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ink.rays.count);
    }
    this.touches(dt);
    // 画面已经调到很粗还吃力的话，晕光就省了
    this.post.end({ glow: this.q > 0.6 ? this.bloom + this.flash * 0.5 : 0, dark: 0.62, split: warp * 0.09 + this.flash * 0.03, time: this.time });
    this.place();
    if (this.dry) { this.fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); this.gl.flush(); }
    this.raf = requestAnimationFrame(this.frame);
  }

  /** 天空 + 远处的星星：场景摆好镜头后先画它。last：实心的东西都画完了，只补露出来的地方（省得白画） */
  sky(stars = 1, last = false) {
    const { gl, ink, mood } = this;
    if (last) { gl.enable(gl.DEPTH_TEST); gl.depthMask(false); } else gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.nebula.tex);
    ink.sky.use().i('uN', 0).v3('uR', this.R).v3('uU', this.U).v3('uF', this.F).v3('uC1', mood.c1).v3('uC2', mood.c2).v3('uBase', mood.base).f('uAsp', this.w / this.h).f('uTan', this.tan).f('uK', mood.k).f('uFade', 0.35 + 0.65 * this.fade);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (stars) { this.dots(this.stars, { a: stars, at: this.eye }); this.meteors(stars); }
  }
  /** 隔一阵子划过一颗流星；给了位置就从那儿划过去 */
  meteor(x?: number, y?: number) {
    if (motionLevel() !== 'full') return;
    const r = Math.random, g = -0.5 - r() * 0.5 - (r() > 0.5 ? 1.55 : 0), l = 0.55 + r() * 0.5, cx = x === undefined ? r() * 1.4 - 0.7 : (x / this.w) * 2 - 1, cy = y === undefined ? 0.25 + r() * 0.6 : 1 - (y / this.h) * 2, dx = Math.cos(g) * l, dy = (Math.sin(g) * l * this.w) / this.h;
    if (this.falls.length < 6) this.falls.push({ a: [cx - dx, cy - dy], b: [cx + dx, cy + dy], t: 0, k: 0.7 + r() * 0.5 });
  }
  private meteors(a: number) {
    if (this.time > this.nextFall) { this.nextFall = this.time + 4 + Math.random() * 8; if (this.time - this.born > 1) this.meteor(); }
    if (!this.falls.length) return;
    const { gl, ink } = this;
    ink.streak.use().v2('uS', this.w, this.h).f('uLong', 0.42).v3('uC', [0.62, 0.72, 1]);
    gl.bindVertexArray(ink.quad.vao);
    this.falls = this.falls.filter((f) => { f.t += this.dt / 0.85; if (f.t >= 1) return false; ink.streak.v2('uA0', ...f.a).v2('uB0', ...f.b).f('uK', 1.42 * (1 - Math.pow(1 - f.t, 1.5))).f('uA', a * this.fade * f.k * 1.5 * Math.min(1, f.t * 6) * Math.min(1, (1 - f.t) * 3)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true; });
  }
  /** 在这儿炸开一把火星子 */
  burst(p: V3, c: V3, r = 0.8) { if (motionLevel() !== 'off') { if (this.bursts.length > 7) this.bursts.shift(); this.bursts.push({ p, c, r, t: 0 }); } }
  /** 星芒 */
  flare(p: V3, r: number, c: V3, a = 1, turn = 0) {
    const { gl, ink } = this;
    ink.flare.use().m4('uV', this.V).m4('uP', this.P).v3('uO', p).f('uR', r).v3('uC', c).f('uA', a * this.fade).f('uTurn', turn);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** 日冕：r 是球有多大，k 是往外伸到几倍 */
  corona(p: V3, r: number, c: V3, hot: V3, a = 1, k = 3) {
    const { gl, ink } = this;
    ink.corona.use().m4('uV', this.V).m4('uP', this.P).v3('uO', p).f('uR', r).f('uK', k).v3('uC', c).v3('uD', hot).f('uA', a * this.fade).f('uTime', this.time);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** 大钟盘；h、m 是两根针转到哪儿（弧度，顺时针） */
  dial(m4: M4, c: V3, hand: V3, a: number, h: number, m: number) {
    const { gl, ink } = this;
    ink.dial.use().m4('uV', this.V).m4('uP', this.P).m4('uM', m4).v3('uC', c).v3('uD', hand).f('uA', a * this.fade).f('uH', h).f('uMi', m).f('uTime', this.time);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** 隧道壁；go：飞得多快 */
  wall(r: number, z: number, len: number, c1: V3, c2: V3, a: number, go: number) {
    const { gl, ink } = this;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.nebula.tex);
    ink.wall.use().m4('uV', this.V).m4('uP', this.P).i('uN', 0).f('uR', r).f('uZ', z).f('uLen', len).v3('uC1', c1).v3('uC2', c2).f('uA', a * this.fade).f('uTime', this.time).f('uGo', go);
    gl.bindVertexArray(ink.pipe.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, ink.pipe.n);
  }
  /** 从屏幕上方照下来的光；o 是光源在屏幕上的位置（-1…1，可以在屏幕外） */
  shafts(c: V3, a: number, { o = [0.1, 1.25] as [number, number], spread = 1.1, len = 0.55, turn = 0 } = {}) {
    const { gl, ink } = this;
    ink.shafts.use().v3('uC', c).f('uA', a * this.fade).v2('uO', o[0], o[1]).f('uTime', this.time).f('uAsp', this.w / this.h).f('uSpread', spread).f('uLen', len).f('uTurn', turn);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** 一面法阵。grow：从中间往外画出来（0…1，满了就是整个）；star：几角星，0 = 不要；hole：中间空多大 */
  sigil(m: M4, c: V3, a: number, { spin = 0, grow = 2, star = 7, hole = 0 } = {}) {
    const { gl, ink } = this;
    ink.sigil.use().m4('uV', this.V).m4('uP', this.P).m4('uM', m).v3('uC', c).f('uA', a * this.fade).f('uSpin', spin).f('uGrow', grow).f('uHole', hole).f('uTime', this.time).i('uN', star);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** 整个画面亮一下 */
  blink(c: V3, k = 1) { if (motionLevel() === 'full') { this.flash = Math.max(this.flash, k); this.flashC = c; } }
  private touches(dt: number) {
    const { gl, ink } = this;
    this.taps = this.taps.filter((p) => (p.t += dt / 0.55) < 1);
    this.bursts = this.bursts.filter((b) => (b.t += dt / 1.15) < 1);
    if (this.bursts.length) {
      gl.disable(gl.DEPTH_TEST);
      ink.spark.use().m4('uV', this.V).m4('uP', this.P).f('uPx', (this.h * this.dpr) / this.tan / 2);
      gl.bindVertexArray(this.sparks.vao);
      for (const b of this.bursts) { ink.spark.v3('uO', b.p).f('uR', b.r).f('uK', b.t).v3('uC', b.c).f('uA', this.fade); gl.drawArrays(gl.POINTS, 0, this.sparks.n); }
    }
    this.flash = this.flash > 0.004 ? this.flash * Math.exp(-dt * 5) : 0;
    if (!this.taps.length && !this.flash) return;
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(ink.quad.vao);
    ink.ripple.use();
    for (const p of this.taps) { const R = 46; ink.ripple.v2('uO', (p.x / this.w) * 2 - 1, 1 - (p.y / this.h) * 2).v2('uS', (R * 2) / this.w, (R * 2) / this.h).v3('uC', [0.75, 0.68, 0.95]).f('uK', 1 - Math.pow(1 - p.t, 2.4)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (this.flash) { ink.ripple.v2('uO', 0, 0.1).v2('uS', 3.2, 3.2 * this.w / this.h).v3('uC', mulS(this.flashC, this.flash * 0.5)).f('uK', 0.02); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  }
  /** 光点。at：整片跟着镜头走（无穷远）；wrap：一个盒子里循环飘 */
  dots(m: Mesh, { a = 1, at, wrap, drift = 0, size = 1, disc = 0, spin = 0 }: { a?: number; at?: V3; wrap?: V3; drift?: number; size?: number; /** 1 = 焦外的圆斑 */ disc?: number; /** 整片绕着竖轴转过多少 */ spin?: number } = {}) {
    const { gl, ink } = this;
    let V = this.V;
    if (at) { V = new Float32Array(V); V[12] = V[13] = V[14] = 0; }
    if (spin) V = mul4(V, new Float32Array([Math.cos(spin), 0, -Math.sin(spin), 0, 0, 1, 0, 0, Math.sin(spin), 0, Math.cos(spin), 0, 0, 0, 0, 1]));
    ink.dots.use().m4('uV', V).m4('uP', this.P).f('uPx', (this.h * this.dpr * size) / this.tan / 2).f('uTime', this.time).f('uA', a * this.fade).f('uDrift', drift).f('uDisc', disc).v3('uWrap', wrap || [0, 0, 0]).v3('uO', wrap ? this.eye : [0, 0, 0]);
    gl.bindVertexArray(m.vao); gl.drawArrays(gl.POINTS, 0, m.n);
  }
  glow(p: V3, r: number, c: V3, a = 1, k = 2.2) {
    const { gl, ink } = this;
    ink.glow.use().m4('uV', this.V).m4('uP', this.P).v3('uO', p).f('uR', r).v3('uC', c).f('uA', a * this.fade).f('uK', k);
    gl.bindVertexArray(ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  private line(mode: number, o: LineOpt) {
    const { gl, ink } = this;
    return ink.curve.use().m4('uV', this.V).m4('uP', this.P).v2('uS', this.w, this.h).f('uW', o.w ?? 1).v3('uC', o.c).f('uA', (o.a ?? 1) * this.fade).f('uDash', o.dash ?? 0).f('uTail', o.tail ?? 0).f('uHead', o.head ?? 0).f('uFlow', o.flow ?? 0).f('uTime', this.time * (o.speed ?? 0.35)).f('uEnds', o.ends ?? 0).i('uM', mode) && gl;
  }
  private stroke() { this.gl.bindVertexArray(this.ink.strip.vao); this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, this.ink.strip.n); }
  circle(o: V3, r: number, x: V3, y: V3, opt: LineOpt) { this.line(0, opt); this.ink.curve.v3('uO', o).f('uR', r).v3('uX', x).v3('uY', y); this.stroke(); }
  arc(a: V3, mid: V3, b: V3, opt: LineOpt) { this.line(1, opt); this.ink.curve.v3('uO', a).v3('uB', mid).v3('uD', b); this.stroke(); }
  /** 绕着一根轴盘旋的带子：x、y 是两条半径，axis 是往哪边走 */
  helix(o: V3, x: V3, y: V3, axis: V3, t0: number, t1: number, turn: number, phase: number, gap: number, opt: LineOpt) { this.line(2, opt); this.ink.curve.v3('uO', o).f('uR', 1).v3('uX', x).v3('uY', y).v3('uD', axis).f('uT0', t0).f('uT1', t1).v3('uB', [turn, phase, gap]); this.stroke(); }

  /* ---------- 文字标签：用网页文字，跟着手机字号走，清楚 ---------- */
  private clearTags() { this.tags.forEach((el) => el.remove()); this.tags.clear(); }
  private place() {
    const list = this.scene?.labels || [], live = new Set<string>();
    const cull = this.tick++ % 5 === 0, taken: [number, number, number, number][] = [];
    const seen = list.map((l) => ({ l, p: this.project(l.pos) })).sort((a, b) => Number(!!b.l.on) - Number(!!a.l.on) || b.l.rank - a.l.rank);
    for (const { l, p } of seen) {
      live.add(l.id);
      let el = this.tags.get(l.id);
      const key = l.text + '|' + (l.sub || '') + '|' + (l.big ? 1 : 0) + (l.on ? 1 : 0);
      if (!el) { el = document.createElement('span'); this.layer.append(el); this.tags.set(l.id, el); }
      if (el._key !== key) {
        el._key = key; el._w = 0;
        el.className = 'sc-tag' + (l.big ? ' big' : '') + (l.on ? ' on' : '') + (el._on ? ' show' : '');
        el.dataset.tag = l.id;
        el.style.setProperty('--h', String(l.hue ?? 262));
        el.replaceChildren(Object.assign(document.createElement('b'), { textContent: l.text }), ...(l.sub ? [Object.assign(document.createElement('small'), { textContent: l.sub })] : []));
      }
      const out = l.hide || p.z < 0.2 || p.x < -40 || p.x > this.w + 40 || p.y < 40 || p.y > this.h - (this.scene?.low ?? 60) || this.fade < 0.5;
      if (cull || out) {
        let ok = !out;
        if (ok) {
          if (!el._w) { el._w = el.offsetWidth; el._h = el.offsetHeight; }
          const w = el._w, h = el._h!, x = clamp(p.x, w / 2 + 8, this.w - w / 2 - 8) - w / 2, y = p.y + (l.dy || 0);
          ok = !taken.some(([a, b, c, d]) => x < a + c + 6 && x + w + 6 > a && y < b + d + 2 && y + h + 2 > b);
          if (ok) taken.push([x, y, w, h]);
        }
        if (ok !== !!el._on) { el._on = ok; el.classList.toggle('show', ok); }
      }
      if (el._on) el.style.transform = `translate3d(${clamp(p.x, (el._w || 0) / 2 + 8, this.w - (el._w || 0) / 2 - 8).toFixed(1)}px, ${(p.y + (l.dy || 0)).toFixed(1)}px, 0) translateX(-50%)`;
    }
    this.tags.forEach((el, id) => { if (!live.has(id)) { el.remove(); this.tags.delete(id); } });
  }

  /** 手机歪一点，画面错开一点。以最近这几秒的拿法为准，换个姿势拿也不会一直偏着 */
  private tilt() {
    let b0: number | null = null, g0 = 0;
    const on = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null || motionLevel() !== 'full') { this.lean = [0, 0]; return; }
      let g = e.gamma, b = e.beta;
      if (Math.abs(b) > 78 && Math.abs(b) < 102) g = g0; // 手机立得笔直时这个数会乱跳
      if (b0 === null || Math.abs(b - b0) > 60) { b0 = b; g0 = g; }
      b0 += (b - b0) * 0.012; g0 += (g - g0) * 0.012;
      const to = [clamp((g - g0) / 16, -1, 1), clamp((b - b0) / 16, -1, 1)];
      this.lean = [this.lean[0] + (to[0] - this.lean[0]) * 0.12, this.lean[1] + (to[1] - this.lean[1]) * 0.12];
    };
    window.addEventListener('deviceorientation', on);
    this.stop.push(() => window.removeEventListener('deviceorientation', on));
  }

  /* ---------- 手势：一指拖、两指捏、点、甩 ---------- */
  private hands() {
    const cv = this.cv, at = new Map<number, { x: number; y: number }>();
    let moved = 0, t0 = 0, vx = 0, vy = 0, last = 0, gap = 0, two = false;
    const box = () => cv.getBoundingClientRect();
    const down = (e: PointerEvent) => {
      const b = box(), p = { x: e.clientX - b.left, y: e.clientY - b.top };
      at.set(e.pointerId, p);
      try { cv.setPointerCapture(e.pointerId); } catch { /* 有的浏览器不让 */ }
      if (at.size === 1) { moved = 0; two = false; t0 = last = e.timeStamp; vx = vy = 0; this.scene?.down?.(p.x, p.y); }
      else { two = true; const [a, c] = [...at.values()]; gap = Math.hypot(a.x - c.x, a.y - c.y); this.scene?.up?.(true); }
    };
    const move = (e: PointerEvent) => {
      const p = at.get(e.pointerId);
      if (!p) return;
      const b = box(), x = e.clientX - b.left, y = e.clientY - b.top, dx = x - p.x, dy = y - p.y;
      p.x = x; p.y = y;
      if (at.size >= 2) {
        const [a, c] = [...at.values()], g = Math.hypot(a.x - c.x, a.y - c.y);
        if (gap > 0 && g > 0) this.scene?.pinch?.(g / gap, (a.x + c.x) / 2, (a.y + c.y) / 2);
        gap = g;
        return;
      }
      if (two) return; // 两指松开一根：剩下那根不接着拖，免得画面一跳
      moved += Math.hypot(dx, dy);
      if (moved < 7) return;
      const now = e.timeStamp, dt = Math.max(1, now - last);
      last = now;
      vx = vx * 0.6 + (dx / dt) * 400; vy = vy * 0.6 + (dy / dt) * 400;
      this.scene?.pan?.(dx, dy, x, y);
    };
    const up = (e: PointerEvent) => {
      const p = at.get(e.pointerId);
      if (!p) return;
      at.delete(e.pointerId);
      if (at.size) return;
      this.scene?.up?.(two || e.type === 'pointercancel');
      if (two || e.type === 'pointercancel' || this.swap?.make) return; // 换场时，新画面一露出来就能点
      // 时间一律看手指真正按下、松开的那一刻：画面卡住时处理得晚，也不会把“点一下”当成长按丢掉
      if (moved < 7) { if (e.timeStamp - t0 < 600) { if (motionLevel() !== 'off') this.taps.push({ x: p.x, y: p.y, t: 0 }); this.scene?.tap?.(p.x, p.y); } }
      else if (e.timeStamp - last < 60) this.scene?.fling?.(clamp(vx, -4000, 4000), clamp(vy, -4000, 4000));
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const b = box(); this.scene?.pinch?.(Math.exp(-e.deltaY * 0.0015), e.clientX - b.left, e.clientY - b.top); };
    for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel]] as [string, (e: never) => void][]) {
      cv.addEventListener(n, f as EventListener, { passive: false });
      this.stop.push(() => cv.removeEventListener(n, f as EventListener));
    }
  }

  drop() {
    cancelAnimationFrame(this.raf);
    this.paused.add('gone');
    this.stop.forEach((f) => f());
    if (this.time - this.born > 2) saveQ(this.key, this.q);
    this.scene?.drop();
    this.post.drop();
    this.clearTags();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
export type LineOpt = { c: V3; a?: number; w?: number; /** 分成几段虚线 */ dash?: number; /** 彗尾：亮的那头在 head（0…1），越往后越淡 */ tail?: number; head?: number; /** 流光有几段 */ flow?: number; speed?: number; /** 两头淡出 */ ends?: number };

/** 往目标缓缓靠过去；k 越大越快。动效关掉时一步到位 */
export const ease = (x: number, to: number, dt: number, k = 5) => (motionLevel() === 'off' ? to : x + (to - x) * (1 - Math.exp(-dt * k)));
export const easeV = (a: V3, b: V3, dt: number, k = 5): V3 => [ease(a[0], b[0], dt, k), ease(a[1], b[1], dt, k), ease(a[2], b[2], dt, k)];
/** 射线离这一点最近有多远 */
export const missBy = (eye: V3, dir: V3, p: V3) => { const v = sub(p, eye), t = dot(v, dir); return t < 0 ? Infinity : Math.hypot(...sub(v, mulS(dir, t))); };
