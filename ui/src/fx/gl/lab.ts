// 显卡画特效的工作台：一块看不见的画布，所有卡片和整屏放招都在它上面画，画完再分发出去。
// 手机一般只让同时开几块显卡画布，所以不能一张卡开一块。
import { brewed, guard, makeProg, type Prog } from '../../scene/gl';
import { BEAST } from '../figures';
import { BAND_FS, BAND_VS, cordOf, pairOf, cutOut, drawArm, drawIcon, drawSpirit, forge, PROP_FS, PROP_VS, PTS_H, PTS_W, type Glint, type Thing } from './arms';
import { BITS_FS, BITS_VS, drawGlyphs, drawSprites, noiseBytes } from './bits';
import { DECK_FS, DECK_VS, drawDeck, LEAF_N, SEG } from './deck';
import { FIELD_VS, fieldSrc } from './fields';
import { HAND_FS, HAND_VS } from './hand';
import { FUR_FS, LAYERS, PAGE_VS, pageSrc, SLAB_FS, SLAB_N, SLAB_VS, TUFT_FS, TUFT_N, TUFT_VS } from './page';
import { unpack, type ArtId } from './art';
import { AQUA_FS, FLOWW_FS, PUFF_FS, PUFF_N, PUFF_VS, SOLID_FS, SOLID_N, SOLID_VS } from './real';
import { CELL_FS, DOWN_FS, EYE_VS, FINAL_FS, FULL_VS, RAYS_FS, UP_FS } from './post';
import type { Scene } from './scene';
import { CORD, PAIR, RATIO } from './scene';

export type Buf = { w: number; h: number; tex: WebGLTexture; fb: WebGLFramebuffer };
/** 光要照在哪张图上：map 把画布上的位置换成图上的位置（u = x·a + c，v = y·b + d）；foot：图从哪儿开始往下淡掉 */
export type PicOn = { id: string; map: [number, number, number, number]; foot?: [number, number] };
export type Real = { tex: WebGLTexture; nrm: WebGLTexture; pts: WebGLTexture; cols: WebGLTexture; n: number; w: number; h: number; glint?: Glint; ink?: number };

/** 手指擦过的印子记多细 */
export const RUB_W = 96, RUB_H = 208;
const HEAD: Record<string, string> = { 'head/dragon': 'M-.8 -.5L-.2 -.62L-.9 -1.4L.1 -.72L.5 -.4L1.3 -.24L1.5 .02L1.1 .1L1.36 .3L.6 .42L-.1 .6L-.8 .5L-1.3 .9L-1 .2L-1.5 0ZM.36 -.24L.62 -.12L.4 -.06Z', 'head/snake': 'M-.9 -.42C-.2 -.8 .7 -.5 1.2 0C.7 .5 -.2 .8 -.9 .42ZM.42 -.26L.66 -.12L.44 -.08Z' };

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
      const [vs, fs] = key.startsWith('f:') ? [FIELD_VS, fieldSrc(key.slice(2))] : key === 'bits' ? [BITS_VS, BITS_FS] : key === 'prop' ? [PROP_VS, PROP_FS] : key === 'band' ? [BAND_VS, BAND_FS] : key === 'puff' ? [PUFF_VS, PUFF_FS] : key === 'solid' ? [SOLID_VS, SOLID_FS] : key === 'floww' ? [BAND_VS, FLOWW_FS] : key === 'aqua' ? [FULL_VS, AQUA_FS] : key === 'hand' ? [HAND_VS, HAND_FS] : key === 'deck' ? [DECK_VS, DECK_FS] : key === 'slab' ? [SLAB_VS, SLAB_FS] : key === 'fur' ? [BAND_VS, FUR_FS] : key === 'tuft' ? [TUFT_VS, TUFT_FS] : key.startsWith('p:') ? [PAGE_VS, pageSrc(key.slice(2))] : key === 'final' ? [EYE_VS, FINAL_FS] : [FULL_VS, { down: DOWN_FS, up: UP_FS, rays: RAYS_FS, cell: CELL_FS }[key]!];
      this.progs.set(key, p = makeProg(this.gl, vs, guard(fs), this.soft));
    }
    return p;
  }
  /** 这几样都调好了没有；没叫过的顺手开始调 */
  ready(keys: Iterable<string>) { let ok = true; for (const k of keys) if (k.startsWith('art:')) { this.art(k.slice(4) as ArtId); if (this.arts.get(k.slice(4) as ArtId) === 'wait') ok = false; } else if (!brewed(this.gl, this.prog(k).p)) ok = false; return ok; }
  /* ---------- 提前算好的素材 ---------- */
  private arts = new Map<ArtId, 'wait' | 'none' | { tex: WebGLTexture; more?: WebGLTexture }>(); private wait: Promise<void>[] = [];
  /** 要用哪一张。第一次要的时候才解开，解开之前先是空的 */
  art(id: ArtId) {
    const x = this.arts.get(id); if (x) return typeof x === 'string' ? null : x;
    this.arts.set(id, 'wait');
    this.wait.push(unpack(id).then((p) => {
      const { gl } = this; if (this.lost) return;
      const mk = (d: Uint8Array<ArrayBuffer>, one: boolean, mip: boolean) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, one ? gl.R8 : gl.RGBA, p.w, p.h, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (mip) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); gl.generateMipmap(gl.TEXTURE_2D); } for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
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
    if (b && b.w === w && b.h === h) return b;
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
  /** 拓下来的那一页；用完了传 null 收掉 */
  givePage(pic: TexImageSource | null, map?: TexImageSource) {
    const { gl } = this;
    if (this.pg) { for (const t of Object.values(this.pg)) gl.deleteTexture(t); this.pg = null; }
    if (!pic || !map) return;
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
    this.bind(p, 'uPg', 1, pg.pic); this.bind(p, 'uMp', 2, pg.map); this.bind(p, 'uTc', 3, pg.rub); this.noiseTo(p, 0); if (P.id === 'forge') this.glyphTo(p, 4); if (P.id === 'frost') { const g = this.art('grain'); this.bind(p, 'uGn', 4, g ? g.tex : this.noise); }
    const v = (n: string, a: number[] = []) => p.v4(n, a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0);
    p.v2('uS', s.w, s.h).f('uT', s.t % 100).v3('cA', s.A).v3('cB', s.B).v3('cW', s.W); v('uX', P.x); v('uY', P.y); v('uZ', P.z); v('uV', P.v);
    this.square();
    gl.enable(gl.BLEND);
    if (s.tiles) { const q = this.prog('slab').use(); this.bind(q, 'uPg', 1, pg.pic); this.noiseTo(q, 0); q.v2('uO', s.cx, s.cy).v2('uS', s.w, s.h).f('uR', s.R).f('uCam', 3.2).f('uT', s.t % 100).v3('cA', s.A).v3('cB', s.B).v3('cW', s.W).v3('uL', s.sun); q.i('uLay', 1); this.slabs(s.tiles.one, 1); q.i('uLay', LAYERS); this.slabs(s.tiles.many, LAYERS); }
    return b;
  }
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
  /** 装页面颜色的画布：不用存很亮的光，省一半地方 */
  private buf8(name: string, w: number, h: number): Buf { const was = this.hdr; this.hdr = false; const b = this.buf(name, w, h); this.hdr = was; return b; }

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
  private picTo(p: Prog, pic: PicOn | undefined, px: number, back = 1) {
    const t = pic && this.pics.get(pic.id), m = pic?.map;
    this.bind(p, 'uPic', 5, t || this.noise);
    p.f('uPk', t ? back : 0).v4('uPm', m ? m[0] / px : 0, m ? m[1] / px : 0, m ? m[2] : 0, m ? m[3] : 0).v2('uPf', (pic?.foot?.[0] || 0) * px, (pic?.foot?.[1] || 0) * px);
  }
  /** 整屏：画到工作台上。scale：一个屏幕像素画几个点；see：底下的页面被照亮几成 */
  cast(s: Scene, scale: number, pic?: PicOn, see = 0) {
    const { gl } = this, w = Math.max(8, Math.round(s.w * scale)), h = Math.max(8, Math.round(s.h * scale));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const G = this.page = this.sheetOf(s, w, h), wet = s.wet.length > 0 || s.sea[0] > 0.5, H = this.buf(wet ? 'main2' : 'main', w, h);
    if (wet) this.water(s, this.buf('main', w, h), H, scale, true); else this.draw(s, H, scale, true);
    this.page = null;
    // 泛光：一层层缩小，再一层层放大叠回来
    const L: Buf[] = [];
    let from = H;
    gl.disable(gl.BLEND);
    for (let i = 0; i < 5; i++) { const b = this.buf('b' + i, Math.max(2, from.w >> 1), Math.max(2, from.h >> 1)); this.into(b, false); const p = this.prog('down').use(); this.bind(p, 'uH', 1, from.tex); p.v2('uPx', 0.5 / from.w * (i ? 2 : 1), 0.5 / from.h * (i ? 2 : 1)).f('uTh', i ? 0 : 0.75); this.square(); L.push(b); from = b; }
    const Y = this.buf('rays', L[1].w, L[1].h), P = s.post;
    this.into(Y); if (P.rays > 0.01) { const p = this.prog('rays').use(); this.bind(p, 'uH', 1, L[1].tex); p.v2('uC', s.cx / s.w, 1 - s.cy / s.h).f('uLen', P.reach); this.square(); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 4; i > 0; i--) { this.into(L[i - 1], false); const p = this.prog('up').use(); this.bind(p, 'uH', 1, L[i].tex); p.v2('uPx', 1 / L[i].w, 1 / L[i].h).f('uK', 0.86); this.square(); }
    gl.disable(gl.BLEND);
    this.into(null, true, w, h);
    const p = this.prog('final').use();
    this.noiseTo(p); this.bind(p, 'uH', 1, H.tex); this.bind(p, 'uB', 2, L[0].tex); this.bind(p, 'uY', 3, Y.tex); this.bind(p, 'uAv', 4, L[4].tex);
    p.v2('uS', w, h).v2('uC', s.cx / s.w, 1 - s.cy / s.h).f('uCh', P.chroma).f('uHeat', P.heat).f('uBl', P.bloom * 0.4).f('uRa', P.rays).f('uEx', P.light).f('uDim', P.dim).f('uFl', P.flash).f('uT', s.t % 100).f('uGr', 0.018 * P.dim).v3('uTint', P.tint).v3('uFlC', s.W).f('uSee', see);
    const Q = s.cut; p.v4('uCa', Q ? Q.x : 0, Q ? 1 - Q.y : 0, Q ? Math.cos(Q.ang) : 1, Q ? Math.sin(Q.ang) : 0).v4('uCb', Q ? Q.gap : 0, Q ? Q.slide : 0, Q ? Q.run : 0, Q ? Q.hot : 0).v3('uSA', s.A).v3('uSB', s.B);
    const V = s.lens; p.v4('uLe', 1 / (1 + Math.max(0, V.zoom)), V.roll, V.x, V.y).f('uMb', V.blur);
    this.picTo(p, pic, scale, 1 - P.front);
    this.bind(p, 'uPg', 6, G ? G.tex : this.noise); this.bind(p, 'uMp', 7, G ? this.pg!.map : this.noise); p.v4('uPa', G ? 1 : 0, s.amb, s.lit, s.fake ? 1 : 0);
    for (let i = 0; i < 4; i++) { const k = P.waves[i]; p.v4(`uW[${i}]`, k ? k[0] : 0, k ? k[1] : 0, k ? k[2] : 0, k ? k[3] : 0); }
    this.square();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** 一张小卡片：画到工作台的 (x, y) 那一块 */
  cell(s: Scene, scale: number, x: number, y: number, o: { dark: boolean; shade: number; loud: number; hole?: number[]; cut?: boolean; edge?: number; tone?: number[]; pic?: PicOn }) {
    const { gl } = this, w = Math.max(4, Math.round(s.w * scale)), h = Math.max(4, Math.round(s.h * scale)), H = this.buf('cell', w, h, true);
    if (s.wet.length || s.sea[0] > 0.5) this.water(s, this.buf('dip', w, h), H, scale, false); else this.draw(s, H, scale, false);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, H.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, this.cv.height - y - h, w, h);
    const p = this.prog('cell').use(), q = o.hole;
    this.bind(p, 'uH', 1, H.tex);
    p.v2('uS', s.w, s.h).v2('uC', s.cx, s.cy).f('uR', s.R).f('uDark', o.dark ? 1 : 0).f('uLoud', o.loud).f('uFur', s.furry ? 1 : 0).i('uShade', o.pic && !o.shade && !this.pics.has(o.pic.id) ? 3 : o.shade).v4('uHole', q?.[0] || 0, q?.[1] || 0, q ? q[2] : 0, q ? q[3] : 0).f('uHr', q?.[4] || 0).f('uCut', q && o.cut !== false ? 1 : 0).f('uEdge', o.edge || 0).v4('uTone', ...((o.tone || [1, 1, 1, 0]) as [number, number, number, number]));
    this.picTo(p, o.pic, 1);
    this.square();
    gl.enable(gl.BLEND);
    return [w, h];
  }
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
      const q = this.buf('soft', Math.max(4, H.w >> 1), Math.max(4, H.h >> 1));
      this.into(q); for (const d of s.soft) d(this, scale * (q.w / H.w), q);
      this.into(H); gl.disable(gl.BLEND); const p = this.prog('up').use(); this.bind(p, 'uH', 1, q.tex); p.v2('uPx', 0.75 / q.w, 0.75 / q.h).f('uK', 1); this.square(); gl.enable(gl.BLEND);
    } else { this.into(H); for (const d of s.soft) d(this, scale, H); }
    for (const d of s.back) d(this, scale, H);
    for (const d of s.main) d(this, scale, H);
    for (const d of s.over) d(this, scale, H);
    for (const d of s.dry) d(this, scale, H);
  }
}
