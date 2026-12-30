// 显卡画特效的工作台：一块看不见的画布，所有卡片和整屏放招都在它上面画，画完再分发出去。
// 手机一般只让同时开几块显卡画布，所以不能一张卡开一块。
import { recipe } from './film/brew';
import { brewed, guard, makeProg, type Prog, type V3 } from '../../scene/gl';
import { BEAST } from '../figures';
import { clamp } from '../kit';
import { BAND_FS, BAND_VS, cordOf, pairOf, cutOut, drawArm, drawIcon, drawSpirit, forge, PROP_FS, PROP_VS, PTS_H, PTS_W, type Glint, type Thing } from './arms';
import { BITS_FS, BITS_VS, drawGlyphs, drawSprites, noiseBytes } from './bits';
import { DECK_FS, DECK_VS, drawDeck, LEAF_N, SEG } from './deck';
import { FIELD_VS, fieldSrc } from './fields';
import { HAND_FS, HAND_VS } from './hand';
import { FUR_FS, LAYERS, PAGE_VS, pageSrc, SLAB_FS, SLAB_N, SLAB_VS, TUFT_FS, TUFT_N, TUFT_VS } from './page';
import { LOOPS, unpack, type ArtId } from './art';
import { AQUA_FS, FLOWW_FS, PUFF_FS, PUFF_N, PUFF_VS, SOLID_FS, SOLID_N, SOLID_VS } from './real';
import { CELL_FS, DOWN_FS, EYE_VS, FINAL_FS, FULL_VS, RAYS_FS, TILT_FS, UP_FS } from './post';
import type { Scene } from './scene';
import { MESH_N, type Mesh } from './mesh';
import { WORKS } from './smith';
import { MATS, MELD_FS, STEEL_FS, STEEL_VS } from './steel';
import { CORD, PAIR, RATIO } from './scene';
import { fixFlora, lampOf, LEAF_FS, LEAF_VS, leafGrid, SPRAY_N, STEM_FS, STEM_N, STEM_VS, WALL_FS, type Grove, type GroveOpt, type Sown } from './flora';
import { poolRect, LIQ_FS, LIQ_N, LIQ_VS, POOL_FS, RIPPLE_FS, type Body, type PoolIn } from './water';

export type Buf = { w: number; h: number; tex: WebGLTexture; fb: WebGLFramebuffer };
/** 光要照在哪张图上：map 把画布上的位置换成图上的位置（u = x·a + c，v = y·b + d）；foot：图从哪儿开始往下淡掉 */
export type PicOn = { id: string; map: [number, number, number, number]; foot?: [number, number] };
export type Real = { tex: WebGLTexture; nrm: WebGLTexture; pts: WebGLTexture; cols: WebGLTexture; n: number; w: number; h: number; glint?: Glint; ink?: number };

/** 手指擦过的印子记多细 */
export const RUB_W = 96, RUB_H = 208;
const HEAD: Record<string, string> = { 'head/dragon': 'M-.8 -.5L-.2 -.62L-.9 -1.4L.1 -.72L.5 -.4L1.3 -.24L1.5 .02L1.1 .1L1.36 .3L.6 .42L-.1 .6L-.8 .5L-1.3 .9L-1 .2L-1.5 0ZM.36 -.24L.62 -.12L.4 -.06Z', 'head/snake': 'M-.9 -.42C-.2 -.8 .7 -.5 1.2 0C.7 .5 -.2 .8 -.9 .42ZM.42 -.26L.66 -.12L.44 -.08Z' };

const EYE = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
/** 立体的一件：哪件、在哪儿、怎么转、多大（半高）；out：从尖上数露出来几成 */
export type Part = { id: string; m?: Float32Array; at: V3; size: number; /** 露出来几成（从尖那头数） */ out?: number; /** 从这个高度截断：[高度, 1 留上头 / -1 留下头 / ±2 边是流动的] */ cut?: [number, number] };
export type ModelOpt = { k?: number; key?: V3; edge?: V3; light?: V3; tone?: V3; /** 屋子转了多少：金属上的光跟着流 */ spin?: number; em?: number; sweep?: number; flash?: number; dis?: number; hot?: number; halo?: number; /** 地面在哪儿：朝向和高度，后头的不画 */ ground?: [number, number, number, number]; /** 虚焦（屏幕像素） */ blur?: number; /** 影子往哪儿偏、多深 */ shadow?: V3; /** 挥起来的拖影：绕着哪一点转了多少，再加上挪了多少 */ smear?: { at: [number, number] | V3; ang?: number; grow?: number; mv?: [number, number] }; ghosts?: { parts: Part[]; k: number }[] };
export class Lab {
  gl: WebGL2RenderingContext; hdr = true; soft: boolean; lost = false;
  /** 画卡片用的那张大画布有多大 */
  cw = 0; ch = 0;
  private progs = new Map<string, Prog>(); private bufs = new Map<string, Buf>(); private things = new Map<string, Real | null>();
  private noise: WebGLTexture; private atlas: WebGLTexture; private glyphs: WebGLTexture;
  private pics = new Map<string, WebGLTexture>();
  private quad: WebGLVertexArrayObject; private band: WebGLVertexArrayObject; private bandBuf: WebGLBuffer;
  constructor(readonly cv: OffscreenCanvas, /** 颜料没调好就先不画那一样，别停下来等 */ soft = true) {
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('没有 WebGL2');
    this.gl = gl; this.soft = soft;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    const tex = (min: number, wrap: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    this.noise = tex(gl.LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBytes());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.atlas = tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawSprites()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.generateMipmap(gl.TEXTURE_2D);
    this.glyphs = tex(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawGlyphs());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.quad = gl.createVertexArray()!; gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.band = gl.createVertexArray()!; this.bandBuf = gl.createBuffer()!; gl.bindVertexArray(this.band); gl.bindBuffer(gl.ARRAY_BUFFER, this.bandBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindVertexArray(this.quad);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  }
  /* ---------- 颜料 ---------- */
  prog(key: string): Prog {
    let p = this.progs.get(key);
    if (!p) {
      const [vs, fs] = key.startsWith('x:') ? recipe(key) : key.startsWith('f:') ? [FIELD_VS, fieldSrc(key.slice(2))] : key === 'bits' ? [BITS_VS, BITS_FS] : key === 'prop' ? [PROP_VS, PROP_FS] : key === 'band' ? [BAND_VS, BAND_FS] : key === 'puff' ? [PUFF_VS, PUFF_FS] : key === 'solid' ? [SOLID_VS, SOLID_FS] : key === 'floww' ? [BAND_VS, FLOWW_FS] : key === 'aqua' ? [FULL_VS, AQUA_FS] : key === 'hand' ? [HAND_VS, HAND_FS] : key === 'deck' ? [DECK_VS, DECK_FS] : key === 'slab' ? [SLAB_VS, SLAB_FS] : key === 'fur' ? [BAND_VS, FUR_FS] : key === 'tuft' ? [TUFT_VS, TUFT_FS] : key.startsWith('p:') ? [PAGE_VS, pageSrc(key.slice(2))] : key === 'steel' ? [STEEL_VS, STEEL_FS] : key === 'meld' ? [FULL_VS, MELD_FS] : key === 'pool' ? [FULL_VS, POOL_FS] : key === 'ripple' ? [FULL_VS, RIPPLE_FS] : key === 'liq' ? [LIQ_VS, LIQ_FS] : key === 'leaf' ? [LEAF_VS, fixFlora(LEAF_FS)] : key === 'stem' ? [STEM_VS, fixFlora(STEM_FS)] : key === 'wall' ? [FULL_VS, fixFlora(WALL_FS)] : key === 'final' ? [EYE_VS, FINAL_FS] : key === 'tilt' ? [FULL_VS, TILT_FS] : [FULL_VS, { down: DOWN_FS, up: UP_FS, rays: RAYS_FS, cell: CELL_FS }[key]!];
      this.progs.set(key, p = makeProg(this.gl, vs, guard(fs), this.soft));
    }
    return p;
  }
  /** 这几样都调好了没有；没叫过的顺手开始调 */
  ready(keys: Iterable<string>) { let ok = true; for (const k of keys) if (k.startsWith('mesh:')) this.mesh(k.slice(5)); else if (k.startsWith('art:')) { this.art(k.slice(4) as ArtId); if (this.arts.get(k.slice(4) as ArtId) === 'wait') ok = false; } else if (!brewed(this.gl, this.prog(k).p)) ok = false; return ok; }
  /* ---------- 提前算好的素材 ---------- */
  private arts = new Map<ArtId, 'wait' | 'none' | { tex: WebGLTexture; more?: WebGLTexture }>(); private wait: Promise<void>[] = [];
  /** 要用哪一张。第一次要的时候才解开，解开之前先是空的 */
  art(id: ArtId) {
    const x = this.arts.get(id); if (x) return typeof x === 'string' ? null : x;
    this.arts.set(id, 'wait');
    this.wait.push(unpack(id).then((p) => {
      const { gl } = this; if (this.lost) return;
      const mk = (d: Uint8Array<ArrayBuffer>, one: boolean, mip: boolean) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, one ? gl.R8 : gl.RGBA, p.w, p.h, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (mip) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, LOOPS.has(id) ? 6 : 4); gl.generateMipmap(gl.TEXTURE_2D); } for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, LOOPS.has(id) ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, id === 'swell' ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
      this.arts.set(id, { tex: mk(p.px, p.one, id !== 'grain'), more: p.more && mk(p.more, true, true) });
    }).catch(() => { this.arts.set(id, 'none'); }));
    return null;
  }
  /** 等手头要的素材都解开（测试、截图用） */
  async settle() { while (this.wait.length) await this.wait.pop(); }
  /** 画卡片用的大画布至少要这么大 */
  sheet(w: number, h: number) { if (w > this.cw || h > this.ch) { this.cw = Math.max(this.cw, Math.ceil(w / 128) * 128); this.ch = Math.max(this.ch, Math.ceil(h / 128) * 128); } if (this.cv.width !== this.cw || this.cv.height !== this.ch) { this.cv.width = this.cw; this.cv.height = this.ch; } }
  /* ---------- 画布 ---------- */
  buf(name: string, w: number, h: number, mip = false): Buf {
    const { gl } = this, key = mip ? name + w + 'x' + h : name;
    let b = this.bufs.get(key);
    if (b && b.w === w && b.h === h) { if (mip) { this.bufs.delete(key); this.bufs.set(key, b); } return b; }
    if (b) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fb); }
    if (mip && this.bufs.size > 24) for (const [k, o] of this.bufs) if (k.startsWith('cell')) { gl.deleteTexture(o.tex); gl.deleteFramebuffer(o.fb); this.bufs.delete(k); break; }
    const tex = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const lv = mip ? Math.min(6, Math.floor(Math.log2(Math.max(w, h)))) : 0;
    gl.texStorage2D(gl.TEXTURE_2D, lv + 1, this.hdr ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    this.bufs.set(key, b = { w, h, tex, fb });
    return b;
  }
  into(b: Buf | null, clear = true, w = this.cv.width, h = this.cv.height) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, b ? b.fb : null); gl.viewport(0, 0, b ? b.w : w, b ? b.h : h); if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  bind(p: Prog, name: string, unit: number, t: WebGLTexture) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); p.i(name, unit); }
  noiseTo(p: Prog, unit = 0) { this.bind(p, 'uN', unit, this.noise); }
  /** 烤好的冰晶纹路。还没到就先别画 */
  grainTo(p: Prog) { const g = this.art('grain'); if (g) this.bind(p, 'uGl', 1, g.tex); return !!g; }
  glyphTo(p: Prog, unit: number) { this.bind(p, 'uGl', unit, this.glyphs); }
  atlasTo(p: Prog, unit: number) { this.bind(p, 'uAt', unit, this.atlas); }
  square() { this.gl.bindVertexArray(this.quad); this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); }
  many(n: number) { this.gl.bindVertexArray(this.quad); this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, n); }
  strip(d: Float32Array<ArrayBuffer>) { const { gl } = this; gl.bindVertexArray(this.band); gl.bindBuffer(gl.ARRAY_BUFFER, this.bandBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, d.length / 6); }

  private dk: { tex: WebGLTexture; vao: WebGLVertexArrayObject; buf: WebGLBuffer } | null = null;
  /** 一叠扑克牌：d 是 pack() 排好的 */
  leaves(p: Prog, d: Float32Array<ArrayBuffer>) {
    const { gl } = this;
    if (!this.dk) {
      const tex = gl.createTexture()!, vao = gl.createVertexArray()!, buf = gl.createBuffer()!, strip = new Float32Array((SEG + 1) * 4);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawDeck()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      for (let i = 0; i <= SEG; i++) strip.set([-1, (i / SEG) * 2 - 1, 1, (i / SEG) * 2 - 1], i * 4);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      ([[1, 4, 0], [2, 3, 4], [3, 3, 7], [4, 3, 10], [5, 4, 13], [6, 1, 17]] as const).forEach(([at, n, off]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, LEAF_N * 4, off * 4); gl.vertexAttribDivisor(at, 1); });
      this.dk = { tex, vao, buf };
    }
    this.bind(p, 'uDk', 1, this.dk.tex); gl.bindVertexArray(this.dk.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dk.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, d.length / LEAF_N);
  }

  /* ---------- 页面 ---------- */
  private pg: { pic: WebGLTexture; map: WebGLTexture; rub: WebGLTexture } | null = null;
  /** 拓下来的那一页有多白（0 到 1）；这一帧里纸上的白算多亮 */
  private paper = 0; wh = 1.7;
  /** 拓下来的那一页；用完了传 null 收掉 */
  givePage(pic: TexImageSource | null, map?: TexImageSource) {
    const { gl } = this;
    if (this.pg) { for (const t of Object.values(this.pg)) gl.deleteTexture(t); this.pg = null; }
    if (!pic || !map) return;
    { const c = new OffscreenCanvas(9, 16).getContext('2d', { willReadFrequently: true })!; c.imageSmoothingQuality = 'high'; c.drawImage(pic as CanvasImageSource, 0, 0, 9, 16); const d = c.getImageData(0, 0, 9, 16).data; let v = 0; for (let i = 0; i < d.length; i += 4) v += (d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2) * (d[i + 3] / 255); this.paper = v / (9 * 16 * 255); }
    gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const mk = (up: () => void, mip: boolean) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); up(); if (mip) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const put = (im: TexImageSource) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    this.pg = { pic: mk(put(pic), true), map: mk(put(map), true), rub: mk(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, RUB_W, RUB_H, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(RUB_W * RUB_H)), false) };
  }
  /** 手指擦过的地方 */
  giveRub(d: Uint8Array<ArrayBuffer>) { const { gl } = this; if (!this.pg) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pg.rub); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RUB_W, RUB_H, gl.RED, gl.UNSIGNED_BYTE, d); }
  /** 把这一页画成这一刻的样子：先整页，再是掀起来的那些块 */
  private sheetOf(s: Scene, w: number, h: number): Buf | null {
    const { gl, pg } = this, P = s.paper;
    if (!pg || !P) return null;
    const b = this.buf8('page', w, h), p = this.prog('p:' + P.id).use();
    this.into(b, false); gl.disable(gl.BLEND);
    this.bind(p, 'uPg', 1, pg.pic); this.bind(p, 'uMp', 2, pg.map); this.bind(p, 'uTc', 3, pg.rub); this.noiseTo(p, 0); if (P.id === 'forge' || P.id === 'rend' || P.id === 'code') this.glyphTo(p, 4); if (P.id === 'frost' || P.id === 'rime') { const g = this.art('grain'); this.bind(p, 'uGn', 4, g ? g.tex : this.noise); }
    const v = (n: string, a: number[] = []) => p.v4(n, a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0);
    p.v2('uS', s.w, s.h).f('uT', s.t % 100).f('uPan', s.pan).v3('cA', s.A).v3('cB', s.B).v3('cW', s.W); v('uX', P.x); v('uY', P.y); v('uZ', P.z); v('uV', P.v); v('uU', P.u);
    this.square();
    gl.enable(gl.BLEND);
    if (s.tiles) this.loose(s, s.tiles, false);
    if (!s.eye) return b;
    // 机位歪过去了：整页当成一块有厚度的玻璃，照着看过去的样子再摆一遍
    const c = this.buf8('page2', w, h), q = this.prog('tilt').use(); this.into(c, false); gl.disable(gl.BLEND); this.bind(q, 'uPg', 1, b.tex); q.v2('uS', s.w, s.h).v3('cA', s.A).v3('cW', s.W); this.aimTo(q, s); this.square(); gl.enable(gl.BLEND);
    return c;
  }
  /** 从屏幕上一点往页面上找，要用的几个数 */
  private aimTo(p: Prog, s: Scene) { const e = s.eye; p.v4('uAo', s.cx, s.cy, s.R, s.cam).f('uAe', e ? 1 : 0); p.m3('uAm', e ? e.m : EYE); if (e) { const v = [-e.at[0], -e.at[1], s.cam - e.at[2]], m = e.m; p.v3('uAt3', [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]); } }
  /** 不垫整页，只把这几块画进画面里：页面自己正被切成两半的时候用 */
  loose(s: Scene, t: { one: Float32Array<ArrayBuffer>; many: Float32Array<ArrayBuffer> }, on = true) { const { pg } = this; if (!pg) return; const q = this.prog('slab').use(); this.bind(q, 'uPg', 1, pg.pic); this.noiseTo(q, 0); q.v2('uO', s.cx, s.cy).v2('uS', s.w, s.h).f('uR', s.R).f('uCam', on ? s.cam : 3.2).f('uT', s.t % 100).v3('cA', s.A).v3('cB', s.B).v3('cW', s.W).v3('uL', s.sun); q.i('uLay', 1); this.slabs(t.one, 1); q.i('uLay', LAYERS); this.slabs(t.many, LAYERS); }
  private inst = new Map<string, { vao: WebGLVertexArrayObject; buf: WebGLBuffer }>();
  /** 一大批小块共用一套画法。parts：每一格占几个数 */
  private crowd(key: string, parts: number[], d: Float32Array<ArrayBuffer>, n: number, each: number) {
    if (!d.length) return;
    const { gl } = this, step = parts.reduce((a, b) => a + b, 0) * 4;
    let x = this.inst.get(key);
    if (!x) {
      this.inst.set(key, x = { vao: gl.createVertexArray()!, buf: gl.createBuffer()! });
      gl.bindVertexArray(x.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, x.buf); let off = 0; parts.forEach((c, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, c, gl.FLOAT, false, step, off); gl.vertexAttribDivisor(i + 1, each); off += c * 4; });
    }
    gl.bindVertexArray(x.vao); gl.bindBuffer(gl.ARRAY_BUFFER, x.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * each);
  }
  private slabs(d: Float32Array<ArrayBuffer>, each: number) { this.crowd('slab' + each, [4, 4, 3, 3, 3, 4, 3], d, d.length / SLAB_N, each); }
  puffs(d: Float32Array<ArrayBuffer>) { this.crowd('puff', [4, 4, 4, 4], d, d.length / PUFF_N, 1); }
  solids(d: Float32Array<ArrayBuffer>) { this.crowd('solid', [4, 4, 4, 4, 4, 4], d, d.length / SOLID_N, 1); }
  tufts(d: Float32Array<ArrayBuffer>) { this.crowd('tuft', [4, 4, 4, 4], d, d.length / TUFT_N, 1); }
  /** 眼下一个屏幕像素画几个点 */
  fine = 1;
  /** 本来就软的东西（光晕、影子、云、雾、虚焦）用多大的画布：k 是占整张的几成。画面再高清，它们也只按 1.5 倍的细度算，放大了看不出来，力气省给字和刀口。p 小一点就多跟着细一点 */
  half(k = 0.5, p = 1) { return k * Math.min(1, (1.5 / this.fine) ** p); }
  /** 装页面颜色的画布：不用存很亮的光，省一半地方 */
  private buf8(name: string, w: number, h: number): Buf { const was = this.hdr; this.hdr = false; const b = this.buf(name, w, h); this.hdr = was; return b; }

  /* ---------- 立体兵器 ---------- */
  private forged = new Map<string, { vao: WebGLVertexArrayObject; n: number; type: number; box: Mesh['box'] } | null>(); private anvil: { w: number; h: number; n: number; ms: WebGLFramebuffer; fb: WebGLFramebuffer; tex: WebGLTexture; rb: WebGLRenderbuffer[] } | null = null;
  /** 打好的兵器：第一次要用的时候才打，打一件十几毫秒 */
  mesh(id: string) {
    let x = this.forged.get(id); if (x !== undefined) return x;
    const W = WORKS[id], { gl } = this; if (!W) { this.forged.set(id, null); return null; }
    const M = W.mesh(), vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, M.d, gl.STATIC_DRAW);
    let off = 0; [3, 3, 2, 2].forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, MESH_N * 4, off); off += c * 4; });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.ix, gl.STATIC_DRAW); gl.bindVertexArray(this.quad);
    this.forged.set(id, x = { vao, n: M.ix.length, type: M.ix instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, box: M.box }); return x;
  }
  /** 打铁的台子：带远近、抗锯齿的一块画布，只增不减 */
  private table(w: number, h: number) {
    const { gl } = this, a = this.anvil; if (a && a.w >= w && a.h >= h && (a.n > 2 || this.fine > 2)) return a;
    const W = Math.ceil(Math.max(w, a?.w || 0) / 128) * 128, H = Math.ceil(Math.max(h, a?.h || 0) / 128) * 128; if (a) { gl.deleteTexture(a.tex); gl.deleteFramebuffer(a.ms); gl.deleteFramebuffer(a.fb); for (const r of a.rb) gl.deleteRenderbuffer(r); }
    /* 画面够细的时候，边上取两个点就很顺了 */ const n = Math.min(this.fine > 2 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) as number), tex = gl.createTexture()!, fb = gl.createFramebuffer()!, ms = gl.createFramebuffer()!, c = gl.createRenderbuffer()!, d = gl.createRenderbuffer()!;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return (this.anvil = { w: W, h: H, n, ms, fb, tex, rb: [c, d] });
  }
  /** 画几件立体的东西（它们之间自己分前后），再合进 b。s：一个屏幕像素几个点 */
  steel(sc: Pick<Scene, 'cam' | 'cx' | 'cy' | 'h' | 'R' | 't' | 'A' | 'W' | 'key' | 'edge' | 'amb'>, L: Part[], o: ModelOpt, k: number, s: number, b: Buf, bush?: { sc: Sown; G: Grove; o: GroveOpt & { near: number; z: [number, number]; k: number } }) {
    const { gl } = this, CAM = sc.cam, R = sc.R * s, ox = sc.cx * s, oy = (sc.h - sc.cy) * s, F = (m: Float32Array | undefined) => m || EYE;
    const rect = (P: Part[]): [number, number, number, number] | null => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of P) { const g = this.mesh(p.id), m = F(p.m); if (!g) continue; for (let i = 0; i < 8; i++) { const v = [g.box[i & 1][0] * p.size, g.box[(i >> 1) & 1][1] * p.size, g.box[i >> 2][2] * p.size], z = CAM / Math.max(0.12, CAM - (m[2] * v[0] + m[5] * v[1] + m[8] * v[2] + p.at[2])), x = ox + (m[0] * v[0] + m[3] * v[1] + m[6] * v[2] + p.at[0]) * z * R, y = oy + (m[1] * v[0] + m[4] * v[1] + m[7] * v[2] + p.at[1]) * z * R; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } x0 = Math.max(0, Math.floor(x0 - 3)); y0 = Math.max(0, Math.floor(y0 - 3)); x1 = Math.min(b.w, Math.ceil(x1 + 3)); y1 = Math.min(b.h, Math.ceil(y1 + 3)); return x1 - x0 < 1 || y1 - y0 < 1 ? null : [x0, y0, x1 - x0, y1 - y0]; };
    const g = bush && this.sow(bush.sc, bush.G, bush.o, s, b), p = this.prog('steel').use(), pg = this.page, one = (q: Part, gh: number) => {
      const g = this.mesh(q.id), M = WORKS[q.id]?.mats; if (!g || !M) return;
      for (let i = 0; i < Math.min(MATS, M.length); i++) { const m = M[i], e = m.kind === 2 ? m.deep || (m.c.map((v) => v * v) as V3) : m.em || [0, 0, 0]; p.v4(`uMa[${i}]`, m.c[0], m.c[1], m.c[2], m.met ?? 0).v4(`uMb[${i}]`, m.rough ?? 0.35, m.kind ?? 0, m.z ?? 8, m.thick ?? 0.05).v3(`uMc[${i}]`, e); }
      p.v3('uPos', q.at).f('uZ', q.size).f('uGh', gh).v2('uCut', ...(q.cut || (q.out === undefined ? [0, 0] : [1 - 2 * q.out, 1])) as [number, number]); p.m3('uM', F(q.m)); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, g.type, 0);
    };
    const stu = this.art('shop');
    this.noiseTo(p); this.bind(p, 'uPg', 1, pg ? pg.tex : this.noise); this.bind(p, 'uEv', 2, stu ? stu.tex : this.noise); p.f('uEk', stu ? 1 : 0);
    p.v2('uO', ox, oy).v2('uS', b.w, b.h).f('uR', R).f('uCam', CAM).f('uT', sc.t % 600).v3('cA', sc.A).v3('cW', sc.W).v3('uKy', o.key || sc.key).v3('uRm', o.edge || sc.edge || sc.A).v3('uL', o.light || [-1.5, 2.2, 2.6]).v3('uTone', o.tone || [1, 1, 1]).f('uPk', pg ? sc.amb : 0).f('uSpin', o.spin ?? 0.35 * Math.sin(sc.t * 0.8)).f('uEm', o.em ?? 1).f('uSweep', o.sweep ?? -9).f('uDis', o.dis ?? 0).f('uFl', o.flash ?? 0).f('uHot', o.hot ?? 0).v4('uGnd', ...(o.ground || [0, 0, 1, -99]) as [number, number, number, number]);
    for (const g of o.ghosts || []) for (const q of g.parts) one(q, g.k * k);
    let r = rect(L); if (g) { const q = g.r; if (!r) r = q; else { const x = Math.min(r[0], q[0]), y = Math.min(r[1], q[1]); r = [x, y, Math.max(r[0] + r[2], q[0] + q[2]) - x, Math.max(r[1] + r[3], q[1] + q[3]) - y]; } } if (!r) return;
    const T = this.table(b.w, b.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, b.w, b.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(...r); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    for (const q of L) one(q, 0); if (g) { g.paint(); gl.bindVertexArray(this.quad); }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    // 合的时候要往外多取一圈，旁边得是干净的
    const pad = 4; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fb); gl.clear(gl.COLOR_BUFFER_BIT); gl.blitFramebuffer(r[0], r[1], r[0] + r[2], r[1] + r[3], r[0], r[1], r[0] + r[2], r[1] + r[3], gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h);
    const q = this.prog('meld').use(), S = o.smear, c = S ? [ox + S.at[0] * R, oy + S.at[1] * R] : [0, 0], mv = S?.mv ? [S.mv[0] * R, S.mv[1] * R] : [0, 0], sh = o.shadow, far = pad + (sh ? Math.hypot(sh[0], sh[1]) * R * 1.6 + 6 : 0) + (o.halo ? 26 : 0) + (o.blur || 0) * s; this.bind(q, 'uH', 1, T.tex);
    q.v2('uPx', 1 / T.w, 1 / T.h).v2('uMv', mv[0], mv[1]).v4('uSm', c[0], c[1], S?.ang || 0, S?.grow || 0).v3('uSw', sh ? [sh[0] * R, sh[1] * R, sh[2]] : [0, 0, 0]).f('uHalo', o.halo ?? 0).f('uBl', (o.blur ?? 0) * s).f('uK', k).v3('cA', sc.A).v3('cW', sc.W);
    if (!S) { gl.enable(gl.SCISSOR_TEST); const x = Math.max(0, r[0] - far), y = Math.max(0, r[1] - far); gl.scissor(x, y, Math.max(0, Math.min(b.w, r[0] + r[2] + far) - x), Math.max(0, Math.min(b.h, r[1] + r[3] + far) - y)); }
    this.square(); gl.disable(gl.SCISSOR_TEST);
  }

  /* ---------- 真水 ---------- */
  private tanks = new Map<string, { w: number; h: number; t: number; a: Buf; b: Buf }>();
  /** 涟漪：接着上一次往下算，一秒六十步。隔得太久（或者倒回去了）就从头来，先空跑一会儿，免得一开始是死水 */
  private ripple(o: PoolIn): Buf | null {
    if (!this.hdr) return null; const { gl } = this, W = 128, H = Math.round(clamp((W * o.box[3]) / o.box[2], 32, 160)), STEP = 1 / 60, key = o.id + W + 'x' + H;
    let k = this.tanks.get(key), t1 = Math.floor(o.t / STEP);
    if (!k) {
      if (this.tanks.size > 14) { const [q, z] = this.tanks.entries().next().value!; for (const b of [z.a, z.b]) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fb); } this.tanks.delete(q); }
      const mk = (): Buf => { const tex = gl.createTexture()!, fb = gl.createFramebuffer()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { w: W, h: H, tex, fb }; };
      k = { w: W, h: H, t: -1e9, a: mk(), b: mk() };
    } else this.tanks.delete(key); this.tanks.set(key, k); // 刚用过的排到最后
    if (t1 < k.t || t1 - k.t > 75) { this.into(k.a); this.into(k.b); k.t = t1 - 96; }
    if (t1 > k.t) {
      gl.disable(gl.BLEND); const p = this.prog('ripple').use(); p.v2('uPx', 1 / W, 1 / H).f('uAs', o.box[2] / o.box[3]);
      for (; k.t < t1; k.t++) { const L = o.stir(k.t * STEP, STEP); for (let i = 0; i < 6; i++) { const q = L[i]; p.v4(`uD[${i}]`, q ? (q[0] - o.box[0]) / o.box[2] : 0, q ? (q[1] - o.box[1]) / o.box[3] : 0, q ? q[2] / o.box[3] : 0, q ? q[3] : 0); } this.into(k.b, false); this.bind(p, 'uH', 1, k.a.tex); this.square(); const z = k.a; k.a = k.b; k.b = z; }
      gl.enable(gl.BLEND);
    }
    return k.a;
  }
  /** 画布上现在有什么，拓一份下来（折射要用） */
  private copy(b: Buf): Buf { const { gl } = this, c = this.buf('cellbg', b.w, b.h, true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, b.w, b.h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return c; }
  /** 底下那张图：整屏放招时是这一页，小卡片上是封面照片 */
  private under(p: Prog, sc: Scene, s: number, u: number) { const G = this.page, pic = this.shot, t = !G && pic ? this.pics.get(pic.id) : null, m = pic?.map; this.bind(p, 'uPg', u, G ? G.tex : this.noise); this.bind(p, 'uPi', u + 1, t || this.noise); p.f('uPk', G ? 1 : t ? 2 : 0).f('uAmb', G ? sc.amb : 1).v4('uPm', t ? m![0] / s : 0, t ? m![1] / s : 0, t ? m![2] : 0, t ? m![3] : 0); }
  pool(sc: Scene, o: PoolIn, s: number, b: Buf) {
    const { gl } = this, sky = this.art('sky'), stu = this.art('studio'), sw = this.art('swell'), gn = this.art('grain'); if (!sky || !stu || !sw || !gn) return; const T = this.ripple(o), H = this.copy(b), p = this.prog('pool').use(); this.into(b, false);
    this.noiseTo(p); this.bind(p, 'uH', 1, H.tex); this.bind(p, 'uRi', 2, T ? T.tex : this.noise); this.bind(p, 'uSw', 3, sw.tex); this.bind(p, 'uSky', 4, sky.tex); this.bind(p, 'uGn', 5, gn.tex); this.bind(p, 'uStu', 8, stu.tex); this.under(p, sc, s, 6);
    p.v2('uO', sc.cx * s, (sc.h - sc.cy) * s).v2('uS', b.w, b.h).f('uR', sc.R * s).f('uCam', o.cam).f('uT', o.t % 600).f('uKo', o.k).v3('uUp', o.up).v3('uAx', o.ax).v3('uFw', o.fw).v3('uPo', o.at).v3('cA', sc.A).v3('cB', sc.B).v3('cW', sc.W).v3('uL', sc.sun);
    p.v4('uBox', ...o.box).v4('uCd', ...o.card).v4('uAmp', T ? o.amp : 0, o.swell, o.fine, o.murk).v4('uFar', o.far, o.soft * s, o.thick, o.shine).v4('uSh', ...o.shaft).v4('uRg', ...o.rim).v2('uZr', ...o.z);
    const r = o.k > 0 ? poolRect(o, sc.cx * s, (sc.h - sc.cy) * s, sc.R * s, b.w, b.h) : null; if (r === 'none') return;
    if (r) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...r); } gl.disable(gl.BLEND); this.square(); gl.enable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
  }
  private tub: { vao: WebGLVertexArrayObject; v: WebGLBuffer; i: WebGLBuffer } | null = null;
  /** 立体的水：送进显卡一次，分前后两回画（后一半在兵器后头） */
  liquid(sc: Scene, B: Body, o: { cam: number; z: [number, number]; k: number; spin: number; flow: number; /** 只要比这更近的 */ near: number }, s: number, b: Buf) {
    const { gl } = this, sky = this.art('sky'), stu = this.art('studio'), sw = this.art('swell'), gn = this.art('grain'); if (!sky || !stu || !sw || !gn || !B.ix.length) return;
    if (!this.tub) { this.tub = { vao: gl.createVertexArray()!, v: gl.createBuffer()!, i: gl.createBuffer()! }; gl.bindVertexArray(this.tub.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.tub.v); let off = 0; [3, 3, 3, 2].forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, LIQ_N * 4, off); off += c * 4; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.tub.i); }
    // 占画布上哪一块
    const R = sc.R * s, ox = sc.cx * s, oy = (sc.h - sc.cy) * s; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const D = B.d; for (let i = 0; i < D.length; i += LIQ_N) { if (D[i + 7] < o.z[0] || D[i + 7] >= o.z[1]) continue; const z = o.cam / Math.max(0.12, o.cam - D[i + 2]), x = ox + D[i] * z * R, y = oy + D[i + 1] * z * R; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, Math.floor(x0 - 3)); y0 = Math.max(0, Math.floor(y0 - 3)); x1 = Math.min(b.w, Math.ceil(x1 + 3)); y1 = Math.min(b.h, Math.ceil(y1 + 3)); if (x1 - x0 < 1 || y1 - y0 < 1) return;
    const H = this.copy(b), T = this.table(b.w, b.h), p = this.prog('liq').use(), r = [x0, y0, x1 - x0, y1 - y0] as const;
    gl.bindVertexArray(this.tub.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.tub.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.tub.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(B.ix), gl.DYNAMIC_DRAW);
    this.noiseTo(p); this.bind(p, 'uBg', 1, H.tex); this.bind(p, 'uSw', 2, sw.tex); this.bind(p, 'uSky', 3, sky.tex); this.bind(p, 'uStu', 4, stu.tex); this.bind(p, 'uGn', 5, gn.tex); this.under(p, sc, s, 6);
    p.v2('uO', ox, oy).v2('uS', b.w, b.h).f('uR', R).f('uCam', o.cam).f('uT', sc.t % 600).f('uSpin', o.spin).f('uFlow', o.flow).v3('cA', sc.A).v3('cB', sc.B).v3('cW', sc.W).v3('uL', sc.sun).v2('uZr', ...o.z).f('uNr', o.near);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, b.w, b.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(...r); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES, B.ix.length, gl.UNSIGNED_INT, 0); gl.bindVertexArray(this.quad); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    this.pour(T, b, r, o.k, sc);
  }
  private bush: { leaf: WebGLVertexArrayObject; /** 小叶子用的粗格子 */ tiny: WebGLVertexArrayObject; tn: number; big: number; li: WebGLBuffer; n: number; stem: WebGLVertexArrayObject; sv: WebGLBuffer; si: WebGLBuffer; fb: WebGLFramebuffer; dt: WebGLTexture; sa: WebGLTexture; dw: number } | null = null; private sown: Grove | null = null;
  /** 一丛藤（或者一身羽毛）先备好：送进显卡，从灯那边画一遍记下远近，再画落在卡面上的影子。at 前后分两回画的话，记远近那遍只画一次 */
  private sow(sc: Sown, G: Grove, o: GroveOpt & { near: number; z: [number, number]; k: number }, s: number, b: Buf): { r: [number, number, number, number]; paint: () => void } | null {
    const { gl } = this, art = this.art('leaf'), sky = this.art('sky'); if (!art?.more || !sky || G.empty) return null; const pl = this.prog('leaf'), ps = this.prog('stem');
    if (!this.bush) {
      const leaf = gl.createVertexArray()!, tiny = gl.createVertexArray()!, li = gl.createBuffer()!, stem = gl.createVertexArray()!, sv = gl.createBuffer()!, si = gl.createBuffer()!, M = leafGrid(), M2 = leafGrid(2, 3); for (const [v, m] of [[tiny, M2], [leaf, M]] as const) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix, gl.STATIC_DRAW); }
      gl.bindBuffer(gl.ARRAY_BUFFER, li); for (let i = 1; i <= 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPRAY_N * 4, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(stem); gl.bindBuffer(gl.ARRAY_BUFFER, sv); let off = 0; [3, 3, 2, 3].forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, STEM_N * 4, off); off += c * 4; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, si); gl.bindVertexArray(this.quad);
      this.bush = { leaf, tiny, tn: M2.ix.length, big: 0, li, n: M.ix.length, stem, sv, si, fb: gl.createFramebuffer()!, dt: gl.createTexture()!, sa: gl.createTexture()!, dw: 0 };
    }
    const U = this.bush, d_ = o.sun || sc.sun, l_ = Math.hypot(...d_) || 1, sun: V3 = [d_[0] / l_, d_[1] / l_, d_[2] / l_], n = G.L.length, rim = o.wall === undefined ? 0.03 : 0.16, lamp = lampOf(sun), e = sc.eye, em = e ? e.m : EYE, ea: V3 = e ? e.at : [0, 0, 0], corner: V3[] = Array.from({ length: 8 }, (_, i) => [i & 1 ? G.hi[0] : G.lo[0], i & 2 ? G.hi[1] : G.lo[1], i & 4 ? G.hi[2] : G.lo[2]]);
    const q = corner.map((c): V3 => [lamp.x[0] * c[0] + lamp.x[1] * c[1] + lamp.x[2] * c[2], lamp.y[0] * c[0] + lamp.y[1] * c[1] + lamp.y[2] * c[2], lamp.z[0] * c[0] + lamp.z[1] * c[1] + lamp.z[2] * c[2]]), mn = (i: number) => Math.min(...q.map((v) => v[i])), mx = (i: number) => Math.max(...q.map((v) => v[i])), lb: [number, number, number, number] = [(mn(0) + mx(0)) / 2, (mn(1) + mx(1)) / 2, (mx(0) - mn(0)) / 2 + rim, (mx(1) - mn(1)) / 2 + rim], lz: [number, number] = [mx(2) + 0.02, mx(2) - mn(2) + 0.04], R = sc.R * s, ox = sc.cx * s, oy = (sc.h - sc.cy) * s;
    const seen = (P: V3[], pad: number): [number, number, number, number] | null => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of P) { const v = [em[0] * c[0] + em[3] * c[1] + em[6] * c[2] + ea[0], em[1] * c[0] + em[4] * c[1] + em[7] * c[2] + ea[1], em[2] * c[0] + em[5] * c[1] + em[8] * c[2] + ea[2]], w = sc.cam / Math.max(0.12, sc.cam - v[2]), x = ox + v[0] * w * R, y = oy + v[1] * w * R; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad)); x1 = Math.min(b.w, Math.ceil(x1 + pad)); y1 = Math.min(b.h, Math.ceil(y1 + pad)); return x1 - x0 < 1 || y1 - y0 < 1 ? null : [x0, y0, x1 - x0, y1 - y0]; };
    const Le: V3 = [em[0] * sun[0] + em[3] * sun[1] + em[6] * sun[2], em[1] * sun[0] + em[4] * sun[1] + em[7] * sun[2], em[2] * sun[0] + em[5] * sun[1] + em[8] * sun[2]], cd = o.card || [0, 0, 0, 0], key = o.key || sc.key, edge = o.edge || sc.edge || sc.A;
    /* 虚在远处当背景的那些，影子看不出来，省下一遍 */ const faint = o.wall === undefined && (o.blur ?? 0) * s > 1.2; const dress = (p: Prog, dp: number) => { p.use(); this.noiseTo(p); this.bind(p, 'uSh', 1, dp ? this.noise : U.dt); this.bind(p, 'uSky', 2, sky.tex); p.v2('uO', ox, oy).v2('uS', b.w, b.h).f('uR', R).f('uCam', sc.cam).f('uDp', dp).f('uT', sc.t % 600).v3('uEa', ea).v4('uLb', ...lb).v2('uLz', ...lz).v2('uZr', ...o.z).f('uNr', o.near).f('uSo', faint ? 0 : 1).f('uAmb', (o.amb ?? 1) * (0.35 + 0.65 * sc.amb)).f('uDis', o.dis ?? 0).f('uWall', o.wall ?? 0).v3('uL', Le).v3('uLw', sun).v3('uKy', key).v3('uRm', edge).v4('uCd', ...cd); p.m3('uEm', em).m3('uEn', em).m3('uLm', lamp.m); return p; };
    const all = (dp: number) => { if (n) { const p = dress(pl, dp); this.bind(p, 'uLf', 3, art.tex); this.bind(p, 'uLm2', 4, art.more!); if (!dp) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (U.big) { gl.bindVertexArray(U.leaf); gl.drawElementsInstanced(gl.TRIANGLES, U.n, gl.UNSIGNED_SHORT, 0, U.big); } if (n > U.big) { if (!faint) p.f('uSo', 2); gl.bindVertexArray(U.tiny); gl.drawElementsInstanced(gl.TRIANGLES, U.tn, gl.UNSIGNED_SHORT, 0, n - U.big); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); } if (G.ni) { dress(ps, dp); gl.bindVertexArray(U.stem); gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_INT, 0); } };
    if (this.sown !== G) {
      this.sown = G; G.shade(); /* 离镜头近的先画，后头被挡住的就不用算了 */ { const zv = (l: { at: V3 }) => em[2] * l.at[0] + em[5] * l.at[1] + em[8] * l.at[2]; const far = new Map<object, boolean>(); U.big = 0; for (const l of G.L) { const f = sc.full && (l.size * sc.R * sc.cam) / Math.max(0.12, sc.cam - zv(l) - ea[2]) < ((l.slim ?? 1) < 0.5 ? 96 : 34); far.set(l, f); if (!f) U.big++; } G.L.sort((u, v) => Number(far.get(u)) - Number(far.get(v)) || zv(v) - zv(u)); } if (n) { gl.bindVertexArray(U.leaf); gl.bindBuffer(gl.ARRAY_BUFFER, U.li); gl.bufferData(gl.ARRAY_BUFFER, G.pack(), gl.DYNAMIC_DRAW); if (n > U.big) { gl.bindVertexArray(U.tiny); for (let i = 1; i <= 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, SPRAY_N * 4, U.big * SPRAY_N * 4 + (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } } } if (G.ni) { gl.bindVertexArray(U.stem); gl.bindBuffer(gl.ARRAY_BUFFER, U.sv); gl.bufferData(gl.ARRAY_BUFFER, G.v.subarray(0, G.nv * STEM_N), gl.DYNAMIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, G.ix.subarray(0, G.ni), gl.DYNAMIC_DRAW); }
      if (!faint) {
      const D = sc.full ? 1024 : 512; if (U.dw < D) { gl.deleteTexture(U.dt); U.dt = gl.createTexture()!; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, U.dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, D, D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, U.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, U.dt, 0); gl.deleteTexture(U.sa); U.sa = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, U.sa); gl.texStorage2D(gl.TEXTURE_2D, Math.log2(D) + 1, gl.RG8, D, D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, U.sa, 0); U.dw = D; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, U.fb); gl.viewport(0, 0, U.dw, U.dw); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); all(1); if (o.wall !== undefined) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, U.sa); gl.generateMipmap(gl.TEXTURE_2D); } gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); }
    }
    // 影子落在卡面上：把那一丛顺着光推到墙上，看盖住哪一块
    if (o.wall !== undefined && o.near < -50) { const W = o.wall, slide = (c: V3): V3 => { const t = Math.max(0, c[2] - W) / Math.max(0.2, lamp.z[2]); return [c[0] - lamp.z[0] * t, c[1] - lamp.z[1] * t, W]; }, w = seen(corner.map(slide), 0.18 * R); if (w) {
      /* 影子本来就是软的：画面大的时候只按一半的细度算，再放大铺上去，省四分之三 */
      const half = b.w * b.h > 150000, d = half ? this.buf8('dusk', Math.round(b.w * this.half()), Math.round(b.h * this.half())) : b, f = half ? d.w / b.w : 1; if (half) this.into(d); else { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); } gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(w[0] * f), Math.floor(w[1] * f), Math.ceil(w[2] * f) + 1, Math.ceil(w[3] * f) + 1);
      const p = dress(this.prog('wall'), 0); this.bind(p, 'uSa', 5, U.sa); p.f('uPx', (lb[2] + lb[3]) / U.dw).f('uK', (o.dark ?? 0.5) * o.k); if (half) p.v2('uO', ox * d.w / b.w, oy * d.h / b.h).v2('uS', d.w, d.h).f('uR', R * d.w / b.w); this.square();
      if (half) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); gl.scissor(...w); const q = this.prog('meld').use(); this.bind(q, 'uH', 1, d.tex); q.v2('uPx', 1 / b.w, 1 / b.h).v2('uMv', 0, 0).v4('uSm', 0, 0, 0, 0).v3('uSw', [0, 0, 0]).f('uHalo', 0).f('uBl', 0).f('uK', 1).v3('cA', sc.A).v3('cW', sc.W); this.square(); }
      gl.disable(gl.SCISSOR_TEST);
    } }
    const r = seen(corner, 3); return r && { r, paint: () => all(0) };
  }
  grove(sc: Sown, G: Grove, o: GroveOpt & { near: number; z: [number, number]; k: number }, s: number, b: Buf) {
    const { gl } = this, g = this.sow(sc, G, o, s, b); if (!g) return; const T = this.table(b.w, b.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, b.w, b.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(...g.r); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); g.paint(); gl.bindVertexArray(this.quad); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    this.pour(T, b, g.r, o.k, sc, (o.blur ?? 0) * s);
  }
  /** 台子上画好的那一块，原样合进画面 */
  private pour(T: { w: number; h: number; ms: WebGLFramebuffer; fb: WebGLFramebuffer; tex: WebGLTexture }, b: Buf, r: readonly [number, number, number, number], k: number, sc: Pick<Scene, 'A' | 'W'>, blur = 0) {
    const { gl } = this; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fb); gl.clear(gl.COLOR_BUFFER_BIT); gl.blitFramebuffer(r[0], r[1], r[0] + r[2], r[1] + r[3], r[0], r[1], r[0] + r[2], r[1] + r[3], gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb); gl.viewport(0, 0, b.w, b.h); gl.enable(gl.SCISSOR_TEST); { const x = Math.max(0, Math.floor(r[0] - blur)), y = Math.max(0, Math.floor(r[1] - blur)); gl.scissor(x, y, Math.min(b.w, Math.ceil(r[0] + r[2] + blur)) - x, Math.min(b.h, Math.ceil(r[1] + r[3] + blur)) - y); } const q = this.prog('meld').use(); this.bind(q, 'uH', 1, T.tex); q.v2('uPx', 1 / T.w, 1 / T.h).v2('uMv', 0, 0).v4('uSm', 0, 0, 0, 0).v3('uSw', [0, 0, 0]).f('uHalo', 0).f('uBl', blur).f('uK', k).v3('cA', sc.A).v3('cW', sc.W); this.square(); gl.disable(gl.SCISSOR_TEST);
  }

  /* ---------- 兵器、星兽 ---------- */
  /** 外面送来一张兵器参考图。抠不出来就记成没有 */
  giveArm(id: string, im: ImageData, kind: string): boolean { const c = cutOut(im), t = c && forge(c, kind); if (t) { RATIO.set('arm:' + id, t.w / t.h); if (kind === 'bow') CORD.set('arm:' + id, cordOf(t)); if (kind === 'guns') { const z = pairOf(t); if (z) PAIR.set('arm:' + id, z); } } this.things.set('arm:' + id, t ? this.real(t) : null); return !!t; }
  /** 图拿不到：别再等了 */
  noArm(id: string) { if (!this.things.get('arm:' + id)) this.things.set('arm:' + id, null); }
  hasArm(id: string) { return this.things.has('arm:' + id); }
  /** 名字：arm:图片编号 / arm/种类 / beast/哪只 */
  thing(name: string): Real | null {
    let x = this.things.get(name);
    if (x !== undefined) return x;
    if (name.startsWith('arm:')) return null; // 还没送来
    const id = name.split('/')[1], ic = name.startsWith('icon/') ? drawIcon(id) : null, t = ic ? forge(ic, id) : name.startsWith('arm/') ? forge(drawArm(id), id) : HEAD[name] ? forge(drawSpirit(HEAD[name], true, 0.6), id, false) : BEAST[id] ? forge(drawSpirit(BEAST[id]), id, false) : null;
    if (t) { RATIO.set(name, t.w / t.h); if (name === 'arm/guns') { const z = pairOf(t); if (z) PAIR.set(name, z); } } this.things.set(name, x = t && this.real(t));
    return x;
  }
  private real(t: Thing): Real {
    const { gl } = this, mk = (min: number, up: () => void, mip = false) => { const x = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, x); up(); if (mip) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, min === gl.NEAREST ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    gl.activeTexture(gl.TEXTURE0);
    return {
      tex: mk(gl.LINEAR_MIPMAP_LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.rgba), true),
      nrm: mk(gl.LINEAR_MIPMAP_LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.nrm), true),
      pts: mk(gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PTS_W, PTS_H, 0, gl.RGBA, gl.FLOAT, t.pts)),
      cols: mk(gl.NEAREST, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PTS_W, PTS_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.cols)),
      n: t.n, w: t.w, h: t.h, glint: t.glint, ink: t.ink,
    };
  }

  /* ---------- 画一幕 ---------- */
  /** 封面图也送进来一份（小小的，带着“哪儿是人”），光才能照在上面 */
  givePic(id: string, im: ImageData | null) {
    const { gl } = this, old = this.pics.get(id);
    if (old) gl.deleteTexture(old);
    this.pics.delete(id);
    if (!im) return;
    if (this.pics.size > 40) { const [k, t] = this.pics.entries().next().value!; gl.deleteTexture(t); this.pics.delete(k); }
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, im.width, im.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(im.data.buffer));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.pics.set(id, t);
  }
  /** px：这一步是按几倍的像素算的 */
  /** 这张照片送到了没有 */
  sees(pic: PicOn) { return this.pics.has(pic.id); }
  /** 挡在人前面的那些：画成一张小图，收尾的时候照着它把人让开 */
  private foreTo(s: Scene, H: Buf, scale: number, id: string): Buf | null {
    if (!s.fore.length) return null; const { gl } = this, z = Math.max(1, Math.round(Math.min(H.w, H.h) / 420)), q = this.buf(id, Math.max(4, Math.round(H.w / z)), Math.max(4, Math.round(H.h / z)));
    this.into(q); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const d of s.fore) d(this, (scale * q.w) / H.w, q); return q;
  }
  private picTo(p: Prog, pic: PicOn | undefined, px: number, back = 1, fo: Buf | null = null) {
    this.bind(p, 'uFo', 8, fo ? fo.tex : this.noise); p.f('uFk', fo ? 1 : 0);
    const t = pic && this.pics.get(pic.id), m = pic?.map;
    this.bind(p, 'uPic', 5, t || this.noise);
    p.f('uPk', t ? back : 0).v4('uPm', m ? m[0] / px : 0, m ? m[1] / px : 0, m ? m[2] : 0, m ? m[3] : 0).v2('uPf', (pic?.foot?.[0] || 0) * px, (pic?.foot?.[1] || 0) * px);
  }
  /** 整屏的大画布用完就还：高清的一套要两百多兆，不能一直占着 */
  shed() { const { gl } = this, a = this.anvil; for (const [k, b] of this.bufs) if (b.w * b.h > 6e5) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fb); this.bufs.delete(k); } if (a && a.w * a.h > 9e5) { gl.deleteTexture(a.tex); gl.deleteFramebuffer(a.ms); gl.deleteFramebuffer(a.fb); for (const r of a.rb) gl.deleteRenderbuffer(r); this.anvil = null; } }
  /** 整屏：画到工作台上。scale：一个屏幕像素画几个点；see：底下的页面被照亮几成；share：跟小卡片共用一张大画布，不改它的大小；crisp：最后交出去的那张每个屏幕像素几个点（比 scale 大就描细了再交）。返回画面从画布的哪一行开始 */
  private pastAt = -1e9;
  cast(s: Scene, scale: number, pic?: PicOn, see = 0, share = false, crisp = scale) {
    // 刚接手和快收场的时候，纸就是手机上那个白；中间收一收，给火光、刀光留出余地。白天的页面收得少些，不然一片灰
    if (s.paged) this.wh = 4.6 + ((this.paper > 0.5 ? 2.8 : 1.7) - 4.6) * s.mid;
    const { gl } = this, w = Math.max(8, Math.round(s.w * scale)), h = Math.max(8, Math.round(s.h * scale)), up = crisp > scale * 1.04, OW = up ? Math.round(s.w * crisp) : w, OH = up ? Math.round(s.h * crisp) : h, oz = up ? crisp : scale; this.fine = scale;
    if (share) this.sheet(OW, OH); else if (this.cv.width !== OW || this.cv.height !== OH) { this.cv.width = OW; this.cv.height = OH; }
    this.shot = pic; const G = this.page = this.sheetOf(s, OW, OH), wet = s.wet.length > 0 || s.sea[0] > 0.5, H = this.buf(wet ? 'main2' : 'main', w, h);
    if (wet) this.water(s, this.buf('main', w, h), H, scale, true); else this.draw(s, H, scale, true);
    this.page = null;
    const F = pic && this.pics.has(pic.id) && s.post.front < 1 ? this.foreTo(s, H, scale, 'fore') : null;
    // 拖影：上一帧淡淡地压在这一帧上头，再把这一帧存起来
    if (s.post.trail > 0.01) { const Z = this.buf('past', w, h), now = performance.now(); if (now - this.pastAt < 140) { const p = this.prog('up').use(); this.into(H, false); gl.enable(gl.BLEND); gl.colorMask(true, true, true, false); gl.blendColor(0, 0, 0, Math.min(0.8, s.post.trail)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); this.bind(p, 'uH', 1, Z.tex); p.v2('uPx', 0, 0).f('uK', 1); this.square(); gl.colorMask(true, true, true, true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } this.pastAt = now; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, H.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    // 泛光：一层层缩小，再一层层放大叠回来
    const L: Buf[] = [];
    let from = H;
    gl.disable(gl.BLEND);
    for (let i = 0; i < 5; i++) { const z = i ? 0.5 : this.half(), b = this.buf('b' + i, Math.max(2, i ? from.w >> 1 : Math.round(from.w * z)), Math.max(2, i ? from.h >> 1 : Math.round(from.h * z))); this.into(b, false); const p = this.prog('down').use(); this.bind(p, 'uH', 1, from.tex); p.v2('uPx', i ? 1 / from.w : 0.25 / z / from.w, i ? 1 / from.h : 0.25 / z / from.h).f('uTh', i ? 0 : /* 页面本来就一片白的时候，白纸不算“光”，不然整屏都在发光，最后一步还会以为炸了，把画面压暗 */ s.paged ? Math.max(0.75, this.wh - 1.4) : 0.75); this.square(); L.push(b); from = b; }
    const Y = this.buf('rays', L[1].w, L[1].h), P = s.post;
    this.into(Y); if (P.rays > 0.01) { const p = this.prog('rays').use(); this.bind(p, 'uH', 1, L[1].tex); p.v2('uC', s.cx / s.w, 1 - s.cy / s.h).f('uLen', P.reach); this.square(); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 4; i > 0; i--) { this.into(L[i - 1], false); const p = this.prog('up').use(); this.bind(p, 'uH', 1, L[i].tex); p.v2('uPx', 1 / L[i].w, 1 / L[i].h).f('uK', 0.86); this.square(); }
    gl.disable(gl.BLEND);
    this.into(null, true, OW, OH);
    const p = this.prog('final').use();
    this.noiseTo(p); this.bind(p, 'uH', 1, H.tex); this.bind(p, 'uB', 2, L[0].tex); this.bind(p, 'uY', 3, Y.tex); this.bind(p, 'uAv', 4, L[4].tex);
    p.v2('uS', OW, OH).f('uUp', up ? 1 : 0).v2('uC', s.cx / s.w, 1 - s.cy / s.h).f('uCh', P.chroma).f('uHeat', P.heat).f('uBl', P.bloom * 0.4).f('uRa', P.rays).f('uEx', P.light).f('uDim', P.dim).f('uFl', P.flash).f('uT', s.t % 100).f('uGr', 0.018 * P.dim).v3('uTint', P.tint).v3('uFlC', s.W).f('uSee', see).f('uWm', s.tan).f('uInk', s.onPaper ? 1 : 0);
    const Q = s.cut; p.v4('uCa', Q ? Q.x : 0, Q ? 1 - Q.y : 0, Q ? Math.cos(Q.ang) : 1, Q ? Math.sin(Q.ang) : 0).v4('uCb', Q ? Q.gap : 0, Q ? Q.slide : 0, Q ? Q.run : 0, Q ? Q.hot : 0).v3('uSA', s.A).v3('uSB', s.B);
    this.aimTo(p, s); const V = s.lens; p.v4('uLe', 1 / (1 + Math.max(0, V.zoom)), V.roll, V.x, V.y).f('uMb', V.blur);
    this.picTo(p, pic, oz, 1 - P.front, F);
    this.bind(p, 'uPg', 6, G ? G.tex : this.noise); this.bind(p, 'uMp', 7, G ? this.pg!.map : this.noise); p.v4('uPa', G ? 1 : 0, s.amb, s.lit, s.fake ? 1 : 0);
    for (let i = 0; i < 4; i++) { const k = P.waves[i]; p.v4(`uW[${i}]`, k ? k[0] : 0, k ? k[1] : 0, k ? k[2] : 0, k ? k[3] : 0); }
    this.square();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); return this.cv.height - OH;
  }
  /** 一张小卡片：画到工作台的 (x, y) 那一块 */
  cell(s: Scene, scale: number, x: number, y: number, o: { dark: boolean; shade: number; loud: number; hole?: number[]; cut?: boolean; edge?: number; tone?: number[]; pic?: PicOn }) {
    const { gl } = this, w = Math.max(4, Math.round(s.w * scale)), h = Math.max(4, Math.round(s.h * scale)), H = this.buf('cell', w, h, true); this.shot = o.pic; this.fine = scale;
    if (s.wet.length || s.sea[0] > 0.5) this.water(s, this.buf('dip', w, h), H, scale, false); else this.draw(s, H, scale, false);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, H.tex); gl.generateMipmap(gl.TEXTURE_2D);
    const F = o.pic && this.pics.has(o.pic.id) ? this.foreTo(s, H, scale, 'forec') : null;
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, this.cv.height - y - h, w, h);
    const p = this.prog('cell').use(), q = o.hole;
    this.bind(p, 'uH', 1, H.tex);
    p.v2('uS', s.w, s.h).v2('uC', s.cx, s.cy).f('uR', s.R).f('uDark', o.dark ? 1 : 0).f('uLoud', o.loud).f('uFur', s.furry ? 1 : 0).f('uGw', s.halo).f('uWet', s.pond ? 1 : 0).i('uShade', o.pic && !o.shade && !this.pics.has(o.pic.id) ? 3 : o.shade).v4('uHole', q?.[0] || 0, q?.[1] || 0, q ? q[2] : 0, q ? q[3] : 0).f('uHr', q?.[4] || 0).f('uCut', q && o.cut !== false ? 1 : 0).f('uEdge', o.edge || 0).v4('uTone', ...((o.tone || [1, 1, 1, 0]) as [number, number, number, number]));
    this.picTo(p, o.pic, 1, 1, F);
    this.square();
    gl.enable(gl.BLEND);
    return [w, h];
  }
  /** 这一帧底下那张封面照片（水面要映出来） */
  private shot?: PicOn;
  /** 这一帧底下那一页（给冰和水折射用） */
  page: Buf | null = null;
  /** 有水的一幕：先把别的画好（T），再记下哪儿有多厚的水，最后隔着水看一遍（H） */
  private water(s: Scene, T: Buf, H: Buf, scale: number, half: boolean) {
    const { gl } = this, G = this.page, z = half ? 0.5 : 1, q = this.buf(half ? 'wet' : 'wetc', Math.max(4, Math.round(T.w * z)), Math.max(4, Math.round(T.h * z))), dry = s.dry, sun = s.sun;
    s.dry = []; this.draw(s, T, scale, half); s.dry = dry;
    this.into(q); gl.blendFunc(gl.ONE, gl.ONE); for (const d of s.wet) d(this, (scale * q.w) / T.w, q); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.into(H); gl.disable(gl.BLEND); const p = this.prog('aqua').use(), grain = this.art('grain');
    this.noiseTo(p); this.bind(p, 'uH', 1, T.tex); this.bind(p, 'uWt', 2, q.tex); this.bind(p, 'uPg', 3, G ? G.tex : this.noise); this.bind(p, 'uGn', 4, grain ? grain.tex : this.noise);
    p.v2('uS', H.w, H.h).v4('uSea', s.sea[0] * scale, s.sea[1] * scale, s.sea[2] * scale, s.sea[3]).v3('cA', s.A).v3('cB', s.B).v3('cW', s.W).v3('uL', sun).f('uT', s.t % 100).f('uPk', G ? 1 : 0).f('uAmb', s.amb).f('uGk', grain ? 1 : 0); this.square(); gl.enable(gl.BLEND);
    for (const d of s.dry) d(this, scale, H);
  }
  private draw(s: Scene, H: Buf, scale: number, half: boolean) {
    const { gl } = this;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (half && s.soft.length) {
      const q = this.buf('soft', Math.max(4, Math.round(H.w * this.half())), Math.max(4, Math.round(H.h * this.half())));
      this.into(q); for (const d of s.soft) d(this, scale * (q.w / H.w), q);
      this.into(H); gl.disable(gl.BLEND); const p = this.prog('up').use(); this.bind(p, 'uH', 1, q.tex); p.v2('uPx', 0.75 / q.w, 0.75 / q.h).f('uK', 1); this.square(); gl.enable(gl.BLEND);
    } else { this.into(H); for (const d of s.soft) d(this, scale, H); }
    for (const d of s.back) d(this, scale, H);
    for (const d of s.main) d(this, scale, H);
    for (const d of s.over) d(this, scale, H);
    for (const d of s.dry) d(this, scale, H);
  }
}
