// 拓一张页面：放大招的那一瞬间，把眼前这一页（框、字、图、图标）照着画一张，连同每个框在哪儿一起交给显卡。
// 有了它，招式才能真的动到页面：水漫进来字会晃，冰能把框冻住，框能被掀起来、拆开、再装回去。
// 只读不改：真页面一根指头也不碰。画得不全也不要紧，开头和结尾都是淡进淡出地换过来。
import { topModal } from '../motion/modals';
import type { Held } from '../motion/unfold';
import { FINE } from './gl/pace';

export type Box = [x: number, y: number, w: number, h: number, r: number];
/** 后台那边要用的几何：都是屏幕像素。blocks 最外层的一块块（互不重叠），inner 嵌在里面的小框，lines 一行行字，hero 人物大图（face 是整张图铺在哪儿，有一部分露在外面） */
export type Plan = { w: number; h: number; blocks: Box[]; inner: Box[]; lines: Box[]; hero: Box | null; face?: [number, number, number, number]; bg: string; ink: string; /** 按钮、图、输入框在哪儿：别挡着人家 */ keep?: Box[] };
export type Rub = { plan: Plan; pic: ImageBitmap; map: ImageBitmap };

/** 纵览的画布：会自己当场再画一帧，也说得出手里那张卡在哪儿 */
export type Backdrop = HTMLCanvasElement & { mi?: { still(): void; held(): Held | null } };

type C2 = OffscreenCanvasRenderingContext2D;
type R4 = { l: number; t: number; r: number; b: number };
const MAX_MS = 260, CHARS = 2600;
const clear = (c: string) => !c || c === 'transparent' || /^rgba\([^)]*,\s*0\)$/.test(c) || /\/\s*0\)$/.test(c);
/** 按最外层的逗号拆 */
function split(s: string): string[] { const out: string[] = []; let d = 0, a = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { out.push(s.slice(a, i).trim()); a = i + 1; } } out.push(s.slice(a).trim()); return out; }

function gradient(g: C2, css: string, x: number, y: number, w: number, h: number): CanvasGradient | null {
  const m = /^(repeating-)?(linear|radial)-gradient\((.*)\)$/s.exec(css);
  if (!m || m[1]) return null;
  const parts = split(m[3]);
  let fill: CanvasGradient;
  if (m[2] === 'linear') {
    let a = Math.PI;
    const deg = /^(-?[\d.]+)deg$/.exec(parts[0]), to = /^to (.+)$/.exec(parts[0]);
    if (deg) { a = (Number(deg[1]) * Math.PI) / 180; parts.shift(); } else if (to) { const s = to[1], u = +s.includes('right') - +s.includes('left'), v = +s.includes('top') - +s.includes('bottom'); a = Math.atan2(u, v); parts.shift(); }
    const L = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)), dx = (Math.sin(a) * L) / 2, dy = (-Math.cos(a) * L) / 2, cx = x + w / 2, cy = y + h / 2;
    fill = g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  } else {
    let cx = 0.5, cy = 0.5, rad = Math.hypot(w, h) / 2;
    if (/\bat\b|circle|ellipse|px |% /.test(parts[0]) && !/^(rgb|#|color|oklab|oklch|hsl)/.test(parts[0])) { const at = /at ([-\d.]+)(%|px) ([-\d.]+)(%|px)/.exec(parts[0]), sz = /^(?:circle |ellipse )?([\d.]+)(px|%)/.exec(parts[0]); if (at) { cx = at[2] === '%' ? Number(at[1]) / 100 : Number(at[1]) / w; cy = at[4] === '%' ? Number(at[3]) / 100 : Number(at[3]) / h; } if (sz) rad = sz[2] === 'px' ? Number(sz[1]) : (Number(sz[1]) / 100) * w; else rad = Math.hypot(Math.max(cx, 1 - cx) * w, Math.max(cy, 1 - cy) * h); parts.shift(); }
    fill = g.createRadialGradient(x + cx * w, y + cy * h, 0, x + cx * w, y + cy * h, Math.max(1, rad));
  }
  const stops = parts.map((p) => { const k = /^(.*?)\s+(-?[\d.]+)(%|px)(?:\s+(-?[\d.]+)(%|px))?$/s.exec(p); return k ? { c: k[1], at: k[3] === '%' ? Number(k[2]) / 100 : Number(k[2]) / Math.max(1, h) } : { c: p, at: NaN }; });
  stops.forEach((s, i) => { if (Number.isNaN(s.at)) s.at = stops.length > 1 ? i / (stops.length - 1) : 0; });
  let last = 0;
  for (const s of stops) { last = Math.min(1, Math.max(last, s.at)); try { fill.addColorStop(last, s.c === 'transparent' ? 'rgba(0,0,0,0)' : s.c); } catch { return null; } }
  return fill;
}

/** scale：一个屏幕像素画几个点。only：只要弹层里的这一截（翻页用），底下垫着的不画，快一半 */
export function rub(scale: number, only?: { x: number; y: number; w: number; h: number }): Rubbed | null { const it = rubbing(scale, only); for (;;) { const r = it.next(); if (r.done) return r.value; } }
type Rubbed = Omit<Rub, 'pic' | 'map'> & { cv: OffscreenCanvas; rel: OffscreenCanvas; els: Map<Box, Element> };
/** 一样一样地画，画完一样就让一让：谁来催、催多紧由外面定 */
function* rubbing(scale: number, only?: { x: number; y: number; w: number; h: number }): Generator<void, Rubbed | null> {
  const W = innerWidth, H = innerHeight, t0 = performance.now();
  const ox = only?.x || 0, oy = only?.y || 0, cw = only?.w || W, ch = only?.h || H, cv = new OffscreenCanvas(Math.round(cw * scale), Math.round(ch * scale)), half = only ? 0.25 : Math.max(0.5, scale / 2), rel = new OffscreenCanvas(Math.round(W * half), Math.round(H * half));
  const g0 = cv.getContext('2d', { alpha: false }), m0 = rel.getContext('2d', { alpha: false });
  if (!g0 || !m0) return null;
  const m: C2 = m0;
  let g: C2 = g0; // 遇到边上渐隐的（海报），先画在另一张上再淡掉
  g.scale(scale, scale); g.translate(-ox, -oy); m.scale(half, half); m.globalCompositeOperation = 'lighter';
  g.imageSmoothingQuality = 'medium';
  const blocks: Box[] = [], inner: Box[] = [], lines: Box[] = [], range = document.createRange(), fonts = new Map<string, [number, number]>();
  let hero: Box | null = null, face: [number, number, number, number] | undefined, chars = 0, seen = 0;
  const body = getComputedStyle(document.body), root = getComputedStyle(document.documentElement), bg = [body.backgroundColor, root.backgroundColor, root.getPropertyValue('--b').trim()].find((c) => c && !clear(c)) || '#0b0813';
  g.fillStyle = '#0b0813'; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const meet = (a: R4, b: R4): R4 => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) }), empty = (a: R4) => a.r - a.l < 1 || a.b - a.t < 1;
  const path = (c: C2, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); if (r > 0.5) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); };

  /** 一段字：先按行分开，再一行行照着原来的位置画 */
  function text(node: Text, cs: CSSStyleDeclaration, clip: R4, boxed: boolean) {
    const s = node.data;
    if (!s.trim() || chars > CHARS) return;
    range.selectNodeContents(node);
    const all = range.getClientRects();
    if (!all.length) return;
    const first = all[0], last = all[all.length - 1];
    if (last.bottom < clip.t || first.top > clip.b) return;
    const topAt = (i: number) => { range.setStart(node, i); range.setEnd(node, i + 1); const q = range.getClientRects(); return q.length ? q[q.length - 1] : null; };
    const fill = cs.webkitTextFillColor && !clear(cs.webkitTextFillColor) ? cs.webkitTextFillColor : cs.color, f0 = `${cs.fontStyle} ${cs.fontWeight} `, z0 = parseFloat(cs.fontSize) || 14, spacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const one = (a: number, b: number, x: number, y: number, w: number, h: number) => {
      let str = s.slice(a, b).replace(/\s+/g, ' ');
      if (!str.trim() || y + h < clip.t || y > clip.b || x > clip.r || x + w < clip.l) return;
      if (cs.textTransform === 'uppercase') str = str.toUpperCase();
      chars += str.length;
      const key = f0 + cs.fontFamily;
      let M = fonts.get(key);
      if (!M) { g.font = f0 + '100px ' + cs.fontFamily; const k = g.measureText('国g'); fonts.set(key, M = [k.fontBoundingBoxAscent / 100, k.fontBoundingBoxDescent / 100]); }
      // 手机把字放大过的话，算出来的字号和真画出来的不一样：以真占的高度为准
      const z = Math.abs(h / ((M[0] + M[1]) * z0) - 1) > 0.05 && h > z0 ? h / (M[0] + M[1]) : z0, base = y + (h - (M[0] + M[1]) * z) / 2 + M[0] * z;
      // 头尾的空格有时占地方有时不占：量一下，哪种对得上就用哪种
      if (str !== str.trim()) { g.font = f0 + z + 'px ' + cs.fontFamily; g.letterSpacing = spacing; const t = str.trim(); if (g.measureText(str).width > w + 1.5) str = g.measureText(str.trimEnd()).width > w + 1.5 ? t : str.trimEnd(); }
      for (const c of only ? [g] : [g, m]) { c.font = f0 + z + 'px ' + cs.fontFamily; c.letterSpacing = spacing; c.fillStyle = c === g ? fill : '#0f0'; c.fillText(str, x, base, w * 1.04 + 2); }
      const v = meet({ l: x, t: y, r: x + w, b: y + h }, clip);
      if (!empty(v) && lines.length < 90) { lines.push([v.l, v.t, v.r - v.l, v.b - v.t, 0]); if (!boxed) loose.push([v.l, v.t, v.r - v.l, v.b - v.t, 0]); }
    };
    // 只占一行的（多数）
    const tall = last.bottom - first.top;
    if (all.length === 1 || tall < first.height * 1.4) return one(0, s.length, first.left, first.top, Math.max(...[...all].map((r) => r.right)) - first.left, first.height);
    // 换过行的：二分找每一行从哪个字开始
    let a = 0;
    for (let guard = 0; a < s.length && guard < 60; guard++) {
      while (a < s.length && !topAt(a)) a++;
      if (a >= s.length) break;
      const r0 = topAt(a)!, mid = r0.top + r0.height / 2;
      if (r0.top > clip.b) break;
      let lo = a, hi = s.length - 1;
      while (lo < hi) { const c = (lo + hi + 1) >> 1; let k = c, r = topAt(k); while (!r && k > lo) r = topAt(--k); if (!r || r.top < mid) lo = c; else hi = c - 1; }
      let e = lo, r1 = topAt(e); while (!r1 && e > a) r1 = topAt(--e);
      one(a, lo + 1, r0.left, r0.top, (r1 || r0).right - r0.left, r0.height);
      a = lo + 1;
    }
  }
  const loose: Box[] = [], els = new Map<Box, Element>();
  let hand = null as Held | null;
  let fading = false;
  const gradientOf = (cs: CSSStyleDeclaration) => { const k = cs.maskImage || cs.webkitMaskImage; return k && /^linear-gradient/.test(k) && split(k).length === 1 ? k : ''; };
  /** 输入框、下拉框里的字不在页面里，得自己写上去 */
  function field(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, cs: CSSStyleDeclaration, r: DOMRect) {
    const pick = el instanceof HTMLSelectElement, str = pick ? el.selectedOptions[0]?.text || '' : el.value || el.placeholder, z = (parseFloat(cs.fontSize) || 14) * Math.max(1, Math.min(1.6, (r.height - 14) / ((parseFloat(cs.fontSize) || 14) * 1.35) > 1.9 ? 1.3 : 1)), x = r.left + (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0), w = r.right - x - (parseFloat(cs.paddingRight) || 0), a = g.globalAlpha;
    if (!str) return;
    g.save(); path(g, r.left, r.top, r.width, r.height, 0); g.clip(); g.font = `${cs.fontWeight} ${z}px ${cs.fontFamily}`; g.textBaseline = 'middle'; g.fillStyle = cs.color; if (!pick && !el.value) g.globalAlpha = a * 0.55;
    let t = str; while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -1);
    g.fillText(t, x, r.top + (el instanceof HTMLTextAreaElement ? z : r.height / 2) + 0.5);
    if (pick) { g.globalAlpha = a * 0.8; g.beginPath(); g.moveTo(r.right - 21, r.top + r.height / 2 - 2.5); g.lineTo(r.right - 12, r.top + r.height / 2 - 2.5); g.lineTo(r.right - 16.5, r.top + r.height / 2 + 3); g.fill(); }
    g.restore();
  }
  function icon(el: SVGSVGElement, cs: CSSStyleDeclaration, r: DOMRect) {
    const vb = el.viewBox.baseVal, vw = vb?.width || r.width, vh = vb?.height || r.height, k = Math.min(r.width / vw, r.height / vh);
    g.save(); g.translate(r.left + (r.width - vw * k) / 2, r.top + (r.height - vh * k) / 2); g.scale(k, k); g.translate(-(vb?.x || 0), -(vb?.y || 0));
    let n = 0;
    for (const s of el.querySelectorAll<SVGElement>('path,circle,ellipse,rect,line,polyline,polygon')) {
      if (++n > 40) break;
      const c = getComputedStyle(s), num = (a: string) => parseFloat(s.getAttribute(a) || '0'), p = new Path2D(s.tagName === 'path' ? s.getAttribute('d') || '' : undefined);
      if (s.tagName === 'circle') p.arc(num('cx'), num('cy'), num('r'), 0, 7); else if (s.tagName === 'ellipse') p.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), 0, 0, 7); else if (s.tagName === 'rect') p.roundRect(num('x'), num('y'), num('width'), num('height'), num('rx')); else if (s.tagName === 'line') { p.moveTo(num('x1'), num('y1')); p.lineTo(num('x2'), num('y2')); } else if (s.tagName.startsWith('poly')) { const q = (s.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); for (let i = 0; i + 1 < q.length; i += 2) if (i) p.lineTo(q[i], q[i + 1]); else p.moveTo(q[i], q[i + 1]); if (s.tagName === 'polygon') p.closePath(); }
      const a0 = g.globalAlpha; g.globalAlpha = a0 * (parseFloat(c.opacity) || 0);
      if (c.fill !== 'none' && !c.fill.startsWith('url') && !clear(c.fill)) { g.fillStyle = c.fill; g.fill(p); }
      if (c.stroke !== 'none' && !c.stroke.startsWith('url') && !clear(c.stroke)) { g.strokeStyle = c.stroke; g.lineWidth = parseFloat(c.strokeWidth) || 1; g.lineCap = (c.strokeLinecap as CanvasLineCap) || 'round'; g.lineJoin = 'round'; g.stroke(p); }
      g.globalAlpha = a0;
    }
    g.restore(); void cs;
  }
  function pic(el: HTMLImageElement | HTMLCanvasElement, cs: CSSStyleDeclaration, r: DOMRect, rad: number) {
    const im = el instanceof HTMLImageElement, iw = im ? el.naturalWidth : el.width, ih = im ? el.naturalHeight : el.height;
    if (!iw || !ih || (im && !/^(data|blob):/.test(el.currentSrc || el.src) && new URL(el.src, location.href).origin !== location.origin)) return;
    const live = (el as Backdrop).mi;
    if (live) { live.still(); hand = live.held(); }
    g.save(); path(g, r.left, r.top, r.width, r.height, rad); g.clip();
    const fit = im ? cs.objectFit : 'fill', z = parseFloat(cs.scale) || 1, [px, py] = cs.objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    // getBoundingClientRect 已经算上了放大，照片本来就比框大
    const k = fit === 'contain' ? Math.min(r.width / iw, r.height / ih) : Math.max(r.width / iw, r.height / ih); void z;
    if (!face && el.closest('.poster')) face = [r.left + (r.width - iw * k) * px, r.top + (r.height - ih * k) * py, iw * k, ih * k];
    try { if (fit === 'fill') g.drawImage(el, r.left, r.top, r.width, r.height); else g.drawImage(el, r.left + (r.width - iw * k) * px, r.top + (r.height - ih * k) * py, iw * k, ih * k); } catch { /* 这张画不了就空着 */ }
    g.restore();
  }
  /** 卡牌背过去的那一面：现在看不见，不用画 */
  function turned(el: Element, cs: CSSStyleDeclaration) {
    if (cs.backfaceVisibility !== 'hidden') return false;
    const own = (c: CSSStyleDeclaration) => { const M = new DOMMatrix(c.transform === 'none' ? '' : c.transform), r = /^(?:y|0 1 0) (-?[\d.]+)deg$/.exec(c.rotate); return r ? new DOMMatrix().rotateAxisAngleSelf(0, 1, 0, Number(r[1])).multiplySelf(M) : M; };
    let M = own(cs), p = el.parentElement;
    for (; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.transformStyle !== 'preserve-3d') break; M = own(c).multiply(M); }
    return M.m33 < 0;
  }
  /** 一个元素连同它里面的。cover：上面压着的弹层，整个被盖住的就不用画了 */
  function* walk(el: Element, clip: R4, boxed: boolean, cover: R4 | null): Generator<void, void> {
    if (el.tagName === 'DIALOG' && el !== top_ || el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.classList.contains('cast-all') || el.classList.contains('entrance') || el.classList.contains('stay') || el.classList.contains('poster-tip') || (only ? ++seen > 4000 : performance.now() - t0 > MAX_MS)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.contentVisibility === 'hidden' || turned(el, cs)) return;
    const r = el.getBoundingClientRect(), loud = cs.display !== 'contents' && (r.width > 0 || r.height > 0);
    if (loud) { if (r.bottom < clip.t || r.top > clip.b || r.right < clip.l || r.left > clip.r) return; if (cover && r.left >= cover.l && r.right <= cover.r && r.top >= cover.t && r.bottom <= cover.b) return; }
    const mask = loud && r.height > 60 ? gradientOf(cs) : '';
    if (mask && !fading) {
      const v = meet({ l: r.left, t: r.top, r: r.right, b: r.bottom }, { l: ox, t: oy, r: ox + cw, b: oy + ch }); if (empty(v)) return;
      const lw = Math.ceil((v.r - v.l) * scale), lh = Math.ceil((v.b - v.t) * scale), l = new OffscreenCanvas(lw, lh), was = g, h = l.getContext('2d')!; h.scale(scale, scale); h.translate(-v.l, -v.t); h.imageSmoothingQuality = 'medium'; g = h; fading = true; yield* walk(el, clip, boxed, cover); fading = false; g = was;
      h.globalAlpha = 1; h.globalCompositeOperation = 'destination-in'; const f = gradient(h, mask, r.left, r.top, r.width, r.height); if (f) { h.fillStyle = f; h.fillRect(0, 0, W, H); }
      was.drawImage(l, v.l, v.t, lw / scale, lh / scale); return;
    }
    const a0 = g.globalAlpha, a1 = a0 * parseFloat(cs.opacity), rad = parseFloat(cs.borderTopLeftRadius) || 0, R = cs.borderTopLeftRadius.endsWith('%') ? (Math.min(r.width, r.height) * rad) / 100 : rad;
    g.globalAlpha = m.globalAlpha = a1;
    let mine = boxed;
    if (loud) {
      const paint = !clear(cs.backgroundColor), img = cs.backgroundImage !== 'none', bw = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0, bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, edge = (bw && !clear(cs.borderTopColor)) || (bb && !clear(cs.borderBottomColor));
      if (paint || img || edge) {
        path(g, r.left, r.top, r.width, r.height, R);
        if (paint) { const sh = /^(rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(cs.boxShadow); if (sh && r.height > 40) { g.shadowColor = sh[1]; g.shadowOffsetX = Number(sh[2]) * scale; g.shadowOffsetY = Number(sh[3]) * scale; g.shadowBlur = Number(sh[4]) * scale * 0.8; } g.fillStyle = cs.backgroundColor; g.fill(); g.shadowColor = 'rgba(0,0,0,0)'; }
        if (img && !/no-repeat/.test(cs.backgroundRepeat)) for (const one of split(cs.backgroundImage).reverse()) { const f = gradient(g, one, r.left, r.top, r.width, r.height); if (f && cs.webkitBackgroundClip !== 'text') { g.fillStyle = f; g.fill(); } }
        if (edge) { if (bw && bb && bl && br) { path(g, r.left + bw / 2, r.top + bw / 2, r.width - bw, r.height - bw, R - bw / 2); g.strokeStyle = cs.borderTopColor; g.lineWidth = bw; g.stroke(); } else { if (bw) { g.fillStyle = cs.borderTopColor; g.fillRect(r.left, r.top, r.width, bw); } if (bb) { g.fillStyle = cs.borderBottomColor; g.fillRect(r.left, r.bottom - bb, r.width, bb); } } }
        const v = meet({ l: r.left, t: r.top, r: r.right, b: r.bottom }, clip), vw = v.r - v.l, vh = v.b - v.t;
        if (vw >= 34 && vh >= 20 && r.width * r.height < W * H * 0.5 && vh > Math.min(r.height * 0.3, 90) && !/poster|fx|cs-under|blankback/.test(el.className) && (paint || edge)) {
          const B: Box = [v.l, v.t, vw, vh, Math.min(R, vw / 2, vh / 2)];
          if (!boxed && blocks.length < 26) { blocks.push(B); els.set(B, el); mine = true; path(m, B[0], B[1], B[2], B[3], B[4]); m.fillStyle = '#700'; m.fill(); } else if (inner.length < 40) inner.push(B);
          path(m, B[0] + 0.75, B[1] + 0.75, B[2] - 1.5, B[3] - 1.5, B[4]); m.strokeStyle = boxed ? '#007' : '#00f'; m.lineWidth = 1.5; m.stroke();
        }
      }
      if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement) pic(el, cs, r, R);
      else if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) { if (!/checkbox|radio|range|file|color/.test(el.type)) field(el, cs, r); g.globalAlpha = m.globalAlpha = a0; return; }
      else if (el.tagName === 'svg') { icon(el as unknown as SVGSVGElement, cs, r); g.globalAlpha = m.globalAlpha = a0; return; }
      if (/(^| )(poster|cs-front)( |$)/.test(String((el as HTMLElement).className)) && !hero) { const v = meet({ l: r.left, t: r.top, r: r.right, b: r.bottom }, clip); const i = el.classList.contains('poster') ? 0 : 5; /* 鉴赏里的卡：里圈站人，外圈照样是个能掀能亮的框 */ if (!empty(v)) hero = [v.l + i, v.t + i, v.r - v.l - i * 2, v.b - v.t - i * 2, 0]; }
    }
    const cut = cs.overflowX !== 'visible' && loud, next = cut ? meet(clip, { l: r.left, t: r.top, r: r.right, b: r.bottom }) : clip;
    if (cut) { if (empty(next)) { g.globalAlpha = m.globalAlpha = a0; return; } for (const c of [g, m]) { c.save(); path(c, r.left, r.top, r.width, r.height, R); c.clip(); } }
    let kids: Node[] = [...el.childNodes];
    if (kids.length > 1) { const z = kids.map((k) => { if (k.nodeType !== 1) return 0; const c = getComputedStyle(k as Element); return c.position === 'static' ? 0 : parseInt(c.zIndex) || 0.5; }); if (z.some((v) => v)) kids = kids.map((k, i) => [k, z[i], i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((a) => a[0]); }
    for (const k of kids) if (k.nodeType === 3) text(k as Text, cs, next, mine); else if (k.nodeType === 1) { yield* walk(k as Element, next, mine, cover); yield; }
    if (cut) { g.restore(); m.restore(); }
    g.globalAlpha = m.globalAlpha = a0;
  }
  const full: R4 = { l: 0, t: 0, r: W, b: H }, top_ = topModal() as Element | null, over = top_?.getBoundingClientRect(), solid = top_ && over && !clear(getComputedStyle(top_).backgroundColor) ? { l: over.left - 1, t: over.top, r: over.right + 1, b: over.bottom + 1 } : null;
  // 弹层后面垫着的那一页：只画露在外面的，框也不算进去
  if (!only || !top_) yield* walk(document.body, full, !!top_, solid);
  if (top_) {
    blocks.length = inner.length = lines.length = loose.length = 0; hero = null;
    m.globalCompositeOperation = 'source-over'; m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'lighter';
    const back = getComputedStyle(top_, '::backdrop').backgroundColor; g.globalAlpha = 1; if (!only && !clear(back)) { g.fillStyle = back; g.fillRect(0, 0, W, H); }
    yield* walk(top_, full, false, null);
  }
  // 纵览里手里拿着的卡画在画布里，页面上找不到它：自己报上来
  if (hand?.face && !hero) {
    const k = hand, B: Box = [k.x - k.w / 2, k.y - k.h / 2, k.w, k.h, k.round ?? 14];
    blocks.push(B); path(m, ...B); m.fillStyle = '#700'; m.fill(); path(m, B[0] + 0.75, B[1] + 0.75, B[2] - 1.5, B[3] - 1.5, B[4]); m.strokeStyle = '#00f'; m.lineWidth = 1.5; m.stroke();
    hero = [B[0] + 5, B[1] + 5, B[2] - 10, B[3] - 10, 0];
  }
  // 没有框的字：挨着的几行归成一块，也能一起被掀起来
  loose.sort((a, b) => a[1] - b[1]);
  for (const l of loose) {
    if (hero && l[1] + l[3] < hero[1] + hero[3]) continue;
    const near = blocks.find((k) => k[4] === -1 && l[1] - (k[1] + k[3]) < 14 && l[1] + l[3] - k[1] < 150);
    if (near) { const x = Math.min(near[0], l[0] - 6), r = Math.max(near[0] + near[2], l[0] + l[2] + 6), b = Math.max(near[1] + near[3], l[1] + l[3] + 3); near[0] = x; near[2] = r - x; near[3] = b - near[1]; }
    else if (blocks.length < 26) blocks.push([l[0] - 6, l[1] - 3, l[2] + 12, l[3] + 6, -1]);
  }
  for (const k of blocks) if (k[4] < 0) k[4] = 0.01;
  blocks.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return { plan: { w: W, h: H, blocks, inner, lines, hero, face, bg, ink: body.color }, cv, rel, els };
}
/** 拓好了直接打包成能送去后台的。整屏放招时字全靠这一张，手机屏多密就拓多密，拓粗了招里的字就是糊的 */
export function rubbed(scale = Math.min(FINE[0], Math.max(1.4, devicePixelRatio || 1))): (Rub & { ms: number }) | null {
  const t0 = performance.now();
  try {
    const r = rub(scale);
    return r && { plan: r.plan, pic: r.cv.transferToImageBitmap(), map: r.rel.transferToImageBitmap(), ms: performance.now() - t0 };
  } catch (e) { console.warn('页面没拓下来', e); return null; }
}

/** 只要弹层里露着的那一截（给余韵用）：r 是那一截在屏幕上的位置。另外交代每块框是页面上的哪个元素、哪儿有按钮 */
export function rubbedIn(d: HTMLElement, r: { x: number; y: number; w: number; h: number }, scale = 1): { rub: Rub; els: (HTMLElement | null)[] } | null {
  try {
    const a = rub(scale); if (!a) return null;
    const crop = (c: OffscreenCanvas) => { const k = c.width / innerWidth, o = new OffscreenCanvas(Math.max(1, Math.round(r.w * k)), Math.max(1, Math.round(r.h * k))); o.getContext('2d', { alpha: false })!.drawImage(c, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, o.width, o.height); return o.transferToImageBitmap(); };
    const mv = (q: Box): Box => { const x = Math.max(0, q[0] - r.x), y = Math.max(0, q[1] - r.y); return [x, y, Math.min(r.w, q[0] + q[2] - r.x) - x, Math.min(r.h, q[1] + q[3] - r.y) - y, q[4]]; }, ok = (q: Box) => q[2] > 4 && q[3] > 4, all = (L: Box[]) => L.map(mv).filter(ok);
    const els: (HTMLElement | null)[] = [], blocks: Box[] = []; for (const q of a.plan.blocks) { const b = mv(q); if (ok(b)) { blocks.push(b); els.push((a.els.get(q) as HTMLElement) || null); } }
    const keep: Box[] = []; for (const e of d.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [role="button"], .record-body img')) { if (keep.length > 70) break; const q = e.getBoundingClientRect(); if (q.width > 2 && q.height > 2 && q.bottom > r.y && q.top < r.y + r.h) keep.push(mv([q.left, q.top, q.width, q.height, 0])); }
    const P = a.plan; return { rub: { plan: { ...P, w: r.w, h: r.h, blocks, inner: all(P.inner), lines: all(P.lines), hero: P.hero && ok(mv(P.hero)) ? mv(P.hero) : null, face: P.face && [P.face[0] - r.x, P.face[1] - r.y, P.face[2], P.face[3]], keep }, pic: crop(a.cv), map: crop(a.rel) }, els };
  } catch (e) { console.warn('页面没拓下来', e); return null; }
}

/** 翻页用的：只要这份档案露着的那一截，连同大招留在页面上的东西（水珠、藤蔓）一起拓下来。一点点来，中间随时能停 */
export function* rubLeaf(d: HTMLElement, r: { x: number; y: number; w: number; h: number }, scale: number): Generator<void, { pic: ImageBitmap; plan: Plan } | null> {
  try {
    const a = yield* rubbing(scale, r); if (!a) return null;
    const g = a.cv.getContext('2d')!; g.setTransform(scale, 0, 0, scale, -r.x * scale, -r.y * scale); g.globalAlpha = 1;
    for (const c of d.querySelectorAll<HTMLCanvasElement>('.stay.up canvas')) { const q = c.getBoundingClientRect(); try { if (q.width && c.width) g.drawImage(c, q.left, q.top, q.width, q.height); } catch { /* 这会儿抄不了就算了 */ } }
    return { pic: a.cv.transferToImageBitmap(), plan: a.plan };
  } catch (e) { console.warn('页面没拓下来', e); return null; }
}
