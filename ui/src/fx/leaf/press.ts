// 画纸的那台机器：自己一块画布、自己一块显卡，跟别的特效互不相干。页面那边再忙，纸照样顺着手指走。
import { brewed, guard, makeProg, rng, type Prog, type V3 } from '../../scene/gl';
import { drawGlyphs, noiseBytes } from '../gl/bits';
import { mix, moveOf, span, type Move, type Now, type Pose, type Run, type V2 } from './moves';
import { BAND_FS_, BAND_VS_, BITS_FS_, BITS_VS_, DUST_FS, DUST_VS, MAT, SHEET_FS, SHEET_VS, UNDER_FS, UNDER_VS, type Mat } from './paper';
import { chunks, shatter } from './shards';

export type Sheet = { /** 整块画布多大（屏幕像素） */ w: number; h: number; /** 屏幕本身一个像素几个点 */ top: number; /** 页面在哪儿 */ R: [x: number, y: number, w: number, h: number]; day: boolean; tint: V3; paper: V3 };
export type Under = -1 | 0 | 1;
type Geo = { vao: WebGLVertexArrayObject; vb: WebGLBuffer; n: number };
const COLS = 104, ROWS = 104;

export class Press {
  gl: WebGL2RenderingContext; lost = false; private progs = new Map<string, Prog>();
  private noise: WebGLTexture; private glyphs: WebGLTexture; private pg: WebGLTexture | null = null; private pgs = new Map<string, WebGLTexture>(); private un = new Map<number, WebGLTexture>(); private seat = new Map<number, string>();
  private grid: Geo; private quad: Geo; private bits: Geo & { top: number }; private seeds: Geo; private band: Geo; private bandAt = new Float32Array(8 * 6000);
  /** 正在翻的这一页的底细 */ s: Sheet | null = null;
  constructor(readonly cv: OffscreenCanvas) {
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('没有 WebGL2');
    this.gl = gl; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.noise = this.tex(gl.LINEAR, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBytes());
    this.glyphs = this.tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawGlyphs()); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const geo = (parts: [number, number][], stride: number, data?: Float32Array, div = 0): Geo => { const vao = gl.createVertexArray()!, vb = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let off = 0; for (const [i, c] of parts) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(i, div); off += c * 4; } return { vao, vb, n: 0 }; };
    const g: number[] = [], ix: number[] = [], N = COLS + 1; for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) { g.push(x / COLS, y / ROWS); if (x < COLS && y < ROWS) { const i = y * N + x; ix.push(i, i + 1, i + N, i + N, i + 1, i + N + 1); } }
    this.grid = geo([[0, 2]], 8, new Float32Array(g)); this.grid.n = ix.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); this.quad = geo([[0, 2]], 8, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); this.quad.n = 4;
    this.bits = Object.assign(geo([[0, 4], [1, 2], [2, 4]], 40), { top: 0 }); const R = rng(20261230); this.seeds = geo([[0, 4]], 16, new Float32Array(Array.from({ length: 4096 }, R)), 1); this.seeds.n = 1024;
    this.band = geo([[0, 4], [1, 4]], 32); gl.bindBuffer(gl.ARRAY_BUFFER, this.band.vb); gl.bufferData(gl.ARRAY_BUFFER, this.bandAt.byteLength, gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0);
  }
  /** 是真显卡，不是拿 CPU 假装的 */
  get real() { const { gl } = this, x = gl.getExtension('WEBGL_debug_renderer_info'); return !x || !/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL))); }
  private tex(min: number, wrap: number) { const { gl } = this, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  private prog(k: 'sheet' | 'under' | 'bits' | 'dust' | 'band') { let p = this.progs.get(k); if (!p) { const [v, f] = { sheet: [SHEET_VS, SHEET_FS], under: [UNDER_VS, UNDER_FS], bits: [BITS_VS_, BITS_FS_], dust: [DUST_VS, DUST_FS], band: [BAND_VS_, BAND_FS_] }[k]; this.progs.set(k, p = makeProg(this.gl, v, guard(f))); } return p; }
  /** 趁闲把颜料都调好，画第一笔的时候不用等。一次只调一种，调好了才调下一种（一口气全塞过去，整个屏幕都要跟着等），全好了返回 false */
  warm(): boolean { for (const k of ['sheet', 'under', 'bits', 'dust', 'band'] as const) { const p = this.progs.get(k); if (!p) { this.prog(k); this.since = performance.now(); return true; } if (!brewed(this.gl, p.p) && performance.now() - this.since < 12000) return true; } return false; }
  private since = 0;
  /** 在一块指甲盖大的画布上把这种纸翻一下、合一下。之后真要翻哪一页，都会重新 use / size */
  prime(mat: Mat) {
    const w = 16, h = 24, R: Sheet['R'] = [1, 2, 14, 20], seat = new Map(this.seat); this.size(w, h, 1); this.load('~', new OffscreenCanvas(4, 4).getContext('2d')!.canvas, { w, h, top: 1, R, day: false, tint: [0.5, 0.5, 0.5], paper: [0.5, 0.5, 0.5] }); this.use('~'); this.seat = new Map([[1, '~'], [-1, '~']]);
    this.lift({ ...liftBy(6, 1, 0, 14, 20, true), v: 0, at: [0, 0] }, 1, 0.5);
    for (const shut of [false, true]) { const r: Run = { mat, shut, w: 14, h: 20, from: { ...liftBy(6, 1, 0, 14, 20, true), v: 0, at: [0, 0] }, seed: 0.4 }, m = this.plan(r); for (const t of [0.3, 0.7]) this.play(m, r, m.T * t, shut ? 0 : 1, 0.5); }
    this.wipe(); this.seat = seat; this.drop('~');
  }
  private give(old: WebGLTexture | null | undefined, pic: ImageBitmap | OffscreenCanvas) { const { gl } = this; if (old) gl.deleteTexture(old); gl.activeTexture(gl.TEXTURE0); const t = this.tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); return t; }
  /** 收下一页的样子；正在翻的那一页不受影响 */
  load(id: string, pic: ImageBitmap | OffscreenCanvas, s: Sheet) { this.how.set(id, s); const old = this.pgs.get(id), t = this.give(old === this.pg ? null : old, pic); if (old && old === this.pg) this.stale = old; this.pgs.set(id, t); }
  private stale: WebGLTexture | null = null; private how = new Map<string, Sheet>();
  /** 现在翻的是哪一页 */
  use(id: string): boolean { const t = this.pgs.get(id), s = this.how.get(id); if (!t || !s) return false; this.s = s; if (this.stale && this.stale !== t) { this.gl.deleteTexture(this.stale); this.stale = null; } this.pg = t; return true; }
  drop(id: string) { const t = this.pgs.get(id); if (!t) return; this.pgs.delete(id); this.how.delete(id); if (t === this.pg) this.stale = t; else this.gl.deleteTexture(t); }
  /** 底下垫着的：上一份、下一份 */
  under(side: Under, pic: ImageBitmap | OffscreenCanvas | null, id?: string) { if (id) this.seat.set(side, id); else this.seat.delete(side); this.mat(side, id ? null : pic); }
  private mat(side: Under, pic: ImageBitmap | OffscreenCanvas | null) { const was = this.un.get(side); if (!pic) { if (was) this.gl.deleteTexture(was); this.un.delete(side); return; } this.un.set(side, this.give(was, pic)); }
  /** 画布多大：scale 是一个屏幕像素画几个点 */
  size(w: number, h: number, scale: number) { const W = Math.round(w * scale), H = Math.round(h * scale); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } }
  wipe() { const { gl } = this; gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }

  /** 松手：想好怎么走，要碎的先把裂纹排好 */
  plan(r: Run): Move { const m = moveOf(r); if (r.mat === 'ice' || r.mat === 'earth') { const { gl } = this, c = chunks(shatter(r.w, r.h, r.from.at, r.seed, r.mat === 'earth'), r.seed, r.mat === 'ice' ? 2.2 : 4); gl.bindBuffer(gl.ARRAY_BUFFER, this.bits.vb); gl.bufferData(gl.ARRAY_BUFFER, c.data, gl.STATIC_DRAW); this.bits.n = c.n; this.bits.top = c.top; } return m; }
  /** 手指还按着：页面掀到这儿。lit：过了线没有 */
  lift(p: Pose, side: Under, lit: number, bare = 0, seed = 0.5) { this.draw({ F: p.F, r: p.r, u: 0, k: 0, al: 1, path: [p.F, p.F, 0, 0], fr: [0, 0, 0, 1], cut: [0, 0, 0, 0], bits: 0, sheet: 1, sha: 1 }, { mat: 'paper', shut: false, w: this.s!.R[2], h: this.s!.R[3], from: p, seed }, null, 0, side, bare, lit); }
  /** 走到第 t 秒。over：叠在刚画好的上面（上一页还没走完，下一页又掀起来了） */
  play(m: Move, r: Run, t: number, side: Under, bare: number, over = false) { this.draw(m.at(t), r, m, t, side, bare, 0, over); }

  private draw(q: Now, r: Run, m: Move | null, t: number, side: Under, bare: number, lit: number, over = false) {
    const { gl } = this, S = this.s!, [x, y, w, h] = S.R; if (!this.pg) return; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); if (over) gl.clear(gl.DEPTH_BUFFER_BIT); else this.wipe();
    const bind = (p: Prog, n: string, i: number, tx: WebGLTexture | null) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); p.i(n, i); };
    const on = (k: 'sheet' | 'under' | 'bits' | 'dust' | 'band', part = 0) => {
      const p = this.prog(k).use(); bind(p, 'uN', 0, this.noise); p.v2('uView', S.w, S.h).v4('uR', x + w / 2, y + h / 2, w, h).v4('uCurl', r.from.n[0], r.from.n[1], q.F, q.r).v4('uTm', t, q.u, q.k, q.al).v4('uAt', r.from.at[0], r.from.at[1], r.seed, part).v4('uPath', ...q.path).v4('uFr', ...q.fr).v4('uCut', ...q.cut).f('uMs', m?.T || 1).i('uMat', MAT[r.mat]).i('uShut', r.shut ? 1 : 0).v3('uTi', S.tint).f('uDay', S.day ? 1 : 0); return p;
    };
    // 底下那页和落在它上面的影子
    const un = r.shut ? null : this.pgs.get(this.seat.get(side) || '') || this.un.get(side) || null; gl.depthMask(false); if (!r.shut || q.sha > 0.01) { const u = on('under'); bind(u, 'uUn', 1, un || this.noise); u.v3('uPa', S.paper).f('uBare', r.shut ? 1 : bare).f('uHas', un ? 1 : 0).f('uSha', q.sha * (r.shut ? 0.7 : 1)); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    const parts = r.mat === 'void' && m ? 2 : r.mat === 'metal' && r.shut ? 4 : 1;
    if (r.mat === 'void' && m) this.rift(on, r, q, t);
    if (q.bits && this.bits.n) {
      gl.bindVertexArray(this.bits.vao); const sh = 0.13 * Math.min(1, Math.max(0, (t - 0.18) / 0.2)) * q.al; if (sh > 0.01) { const p = on('bits'); bind(p, 'uPg', 1, this.pg); p.v3('uPa', S.paper).f('uRig', q.bits).f('uShade', 1 + sh); gl.drawArrays(gl.TRIANGLES, 0, this.bits.top); }
      gl.depthMask(true); const p = on('bits'); bind(p, 'uPg', 1, this.pg); p.v3('uPa', S.paper).f('uRig', q.bits).f('uShade', 0); gl.drawArrays(gl.TRIANGLES, 0, this.bits.n);
    }
    if (q.sheet) { gl.depthMask(true); gl.bindVertexArray(this.grid.vao); for (let i = 0; i < parts; i++) { const p = on('sheet', i); bind(p, 'uPg', 1, this.pg); bind(p, 'uGl', 2, this.glyphs); p.v3('uPa', S.paper).f('uLit', lit); gl.drawElements(gl.TRIANGLES, this.grid.n, gl.UNSIGNED_SHORT, 0); } }
    gl.depthMask(false);
    if (m) { if (r.mat === 'bolt') this.arcs(on, r, q, t); if (r.mat === 'grass') this.vines(on, r, q); if (r.mat === 'wind') this.breeze(on, r, q, t);
      let from = 0; for (const [kind, n] of m.dust) { const p = on('dust'); bind(p, 'uGl', 2, this.glyphs); p.i('uKind', kind).f('uDpr', this.cv.width / S.w); gl.bindVertexArray(this.seeds.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.seeds.vb); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, from * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(n, this.seeds.n - from)); from = (from + 170) % 340; } }
    gl.depthMask(true);
  }

  /* ---------- 一条条的带子 ---------- */
  private ribbon(L: { p: V3; w: number; k: number; s: number }[], kind: number, at: number): number {
    const D = this.bandAt; let n = at; const put = (i: number, e: number) => { const a = L[Math.max(0, i - 1)].p, b = L[Math.min(L.length - 1, i + 1)].p, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, q = L[i], o = n * 8; if (o + 8 > D.length) return; D[o] = q.p[0] - (dy / l) * q.w * e; D[o + 1] = q.p[1] + (dx / l) * q.w * e; D[o + 2] = q.p[2]; D[o + 3] = e; D[o + 4] = q.k; D[o + 5] = kind; D[o + 6] = q.s; D[o + 7] = q.w; n++; };
    for (let i = 0; i + 1 < L.length; i++) { put(i, -1); put(i, 1); put(i + 1, -1); put(i + 1, -1); put(i, 1); put(i + 1, 1); } return n;
  }
  private strips(on: (k: 'band') => Prog, n: number) { if (!n) return; const { gl } = this; on('band'); gl.bindVertexArray(this.band.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.band.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.bandAt, 0, n * 8); gl.drawArrays(gl.TRIANGLES, 0, n); }
  /** 电弧：贴着卷边跳，隔几十毫秒换一条路，还会往前后两边抽 */
  private arcs(on: (k: 'band') => Prog, r: Run, q: Now, t: number) {
    const [nx, ny] = r.from.n, L = span([-ny, nx], r.w, r.h); let n = 0; const tk = Math.floor(t * 21), R = rng(Math.floor(r.seed * 1e6) + tk * 977 + 3), hot = 1 - (t * 21 - tk) * 0.55;
    if (r.shut) { if (t < 0.05 || t > 0.33) return; const a = Math.min(1, t / 0.17), b = Math.max(0, (t - 0.16) / 0.15) ** 2, half = (r.w / 2) * (1 - b); for (let j = 0; j < 2; j++) { const P: { p: V3; w: number; k: number; s: number }[] = []; for (let i = 0; i <= 40; i++) { const f = i / 40 * 2 - 1; P.push({ p: [f * half, q.cut[1] * a + (R() - 0.5) * 26 * (1 - f * f) * (1 - b), 12], w: 7 + 7 * a, k: a * hot, s: f * half }); } n = this.ribbon(P, 0, n); } return this.strips(on, n); }
    const lineAt = (y: number, a: number): V3 => { const s = q.F + q.r * Math.sin(a); return [nx * s - ny * y, ny * s + nx * y, q.r * (1 - Math.cos(a)) + 4]; };
    for (let j = 0; j < 4; j++) { const y0 = (R() * 1.7 - 0.85) * L, len = (0.25 + 0.6 * R()) * L, P: { p: V3; w: number; k: number; s: number }[] = []; let a = 0.4 + R() * 1.6, off = 0; const N = 34; for (let i = 0; i <= N; i++) { const f = i / N; off += (R() - 0.5) * 13; off *= 0.93; a = Math.min(2.6, Math.max(0.1, a + (R() - 0.5) * 0.34)); const p = lineAt(y0 + f * len, a); p[0] += nx * off; p[1] += ny * off; P.push({ p, w: 9 * Math.sin(Math.PI * Math.min(1, f * 1.02)) ** 0.5 + 1.5, k: hot * q.k * (0.55 + 0.45 * R()), s: f * len }); } n = this.ribbon(P, 0, n);
      // 岔出去的：抽在底下那页和还没翻的那页上
      const m = P[6 + Math.floor(R() * 22)], dir = R() < 0.5 ? -1 : 1, B: typeof P = []; let bx = m.p[0], by = m.p[1]; const bl = 50 + 110 * R(), an = (R() - 0.5) * 1.6, K = 12; for (let i = 0; i <= K; i++) { const f = i / K; B.push({ p: [bx, by, mix(m.p[2], 3, f)], w: 6 * (1 - f) + 1.2, k: hot * q.k * 0.9 * (1 - f * 0.7), s: f * bl }); bx += (dir * nx * Math.cos(an) - ny * Math.sin(an)) * (bl / K) + (R() - 0.5) * 11; by += (dir * ny * Math.cos(an) + nx * Math.sin(an)) * (bl / K) + (R() - 0.5) * 11; } n = this.ribbon(B, 0, n); }
    this.strips(on, n);
  }
  /** 藤：缠着那一卷往前滚 */
  private vines(on: (k: 'band') => Prog, r: Run, q: Now) {
    const [nx, ny] = r.from.n, L = span([-ny, nx], r.w, r.h), R0 = q.r + 3, gone = (r.from.F - q.F) / q.r; let n = 0;
    for (let j = 0; j < 3; j++) { let P: { p: V3; w: number; k: number; s: number }[] = []; const ph = j * 2.1 + r.seed * 6, N = 110, sp = 0.021 + 0.006 * j; const flush = () => { if (P.length > 2) n = this.ribbon(P, 2, n); P = []; };
      for (let i = 0; i <= N; i++) { const f = i / N, yy = (f * 2 - 1) * L * 1.04, th = yy * sp + ph + gone * 0.9 + 0.5 * Math.sin(yy * 0.013 + j), z = R0 - R0 * Math.cos(th), s = q.F + R0 * Math.sin(th), grow = Math.min(1, q.k * 1.5 - Math.abs(f - 0.5 - 0.2 * (j - 1)) * 0.8); if (grow <= 0 || Math.cos(th) > 0.42) { flush(); continue; } P.push({ p: [nx * s - ny * yy, ny * s + nx * yy, z + 2], w: (4.6 - j * 1.1) * Math.min(1, grow * 2) * (0.8 + 0.3 * Math.sin(yy * 0.05 + j * 3)), k: 1, s: yy }); } flush(); }
    this.strips(on, n);
  }
  /** 风：几道弯弯的气流 */
  private breeze(on: (k: 'band') => Prog, r: Run, q: Now, t: number) {
    const R = rng(Math.floor(r.seed * 1e6) + 5), d = r.shut ? 1 : -r.from.n[0]; let n = 0;
    for (let j = 0; j < 9; j++) { const t0 = 0.02 + 0.32 * R(), y = (R() - 0.35) * r.h * 1.1, sp = 1100 + 900 * R(), len = 170 + 230 * R(), am = 14 + 26 * R(), z = 60 + 200 * R(), up = r.shut ? 0.62 : 0.24, h0 = (t - t0) * sp; if (h0 < 0) continue; const P: { p: V3; w: number; k: number; s: number }[] = [], N = 26; for (let i = 0; i <= N; i++) { const f = i / N, s = h0 - f * len; P.push({ p: [d * (s - r.w * 0.75), y - s * up + am * Math.sin(s * 0.012 + j), z], w: 0.8 + 1.7 * Math.sin(Math.PI * f), k: 0.55 * Math.sin(Math.PI * f) * q.al * Math.min(1, (t - t0) * 9), s }); } n = this.ribbon(P, 1, n); }
    this.strips(on, n);
  }
  /** 那道缝：一刀划开，中间最宽，两头收尖，最后合上 */
  private rift(on: (k: 'band') => Prog, r: Run, q: Now, t: number) {
    const [cx, cy, a, op] = q.cut, dx = Math.cos(a), dy = Math.sin(a), L = Math.hypot(r.w, r.h) * 0.52, run = Math.min(1, t / 0.085), shutK = Math.max(0, (t - 0.52) / 0.22), P: { p: V3; w: number; k: number; s: number }[] = [], N = 60, sw = r.seed * 40, wide = (2.4 + op * 0.72 * Math.min(1, Math.max(0, (t - 0.06) / 0.16)) * (1 + 0.5 * Math.min(1, t * 2))) * (1 - Math.min(1, shutK) ** 2); if (wide < 0.3) return;
    for (let i = 0; i <= N; i++) { const f = i / N * 2 - 1, g = -1 + 2 * run, off = (Math.sin(f * 17 + sw) * 2.6 + Math.sin(f * 41 + sw * 2) * 1.5 + ((i * 7919) % 13 - 6) * 0.16) * Math.min(1, t * 8); if (f > g) break; const s = f * L; P.push({ p: [cx + dx * s - dy * off, cy + dy * s + dx * off, -2], w: wide * (1 - f * f) ** 0.7 * (0.9 + 0.16 * Math.sin(f * 23 + sw) + 0.1 * Math.sin(f * 61 + sw * 3)) + 0.6, k: 1, s }); }
    if (P.length > 2) this.strips(on, this.ribbon(P, 3, 0));
  }
}
/** 手指横着拽了 k 像素：页面卷成什么样。y：手指在页面多高的地方（上正下负，拽哪头哪头先起） */
export function liftBy(k: number, dir: -1 | 1, y: number, w: number, h: number, real: boolean): { n: V2; F: number; r: number } {
  const lean = Math.max(-1, Math.min(1, y / (h / 2))) * 0.2, l = Math.hypot(1, lean), n: V2 = [dir / l, lean / l], E = span(n, w, h), g = real ? k * 0.86 + 150 * (1 - Math.exp(-k / 260)) * 0.42 : 42 * (1 - Math.exp(-k / 120));
  return { n, F: E + 3 - g, r: 24 + 66 * (1 - Math.exp(-g / 150)) };
}
