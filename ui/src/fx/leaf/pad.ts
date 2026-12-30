// 垫在底下的那一页：掀起一角的时候，真的那页还没排出来，先照着它会长成的样子画一张：
// 封面、头像、名字都是真的，下面的正文先是淡淡的一格格。真页面一排好就悄悄换上。
import { cardIndex } from '../../lib/indexes';
import { fit } from '../../lib/frame';
import { previews } from '../../lib/photos';
import type { Archive } from '../../data/types';
import type { Box, Plan } from '../rub';

type Word = { x: number; y: number; w: number; h: number; font: string; ink: string };
/** 这一类档案的版式：从眼前这一页量下来 */
export type Look = { w: number; h: number; night: boolean; paper: string; soft: string; round: number; poster: number; face: Box | null; words: { kind: Word | null; name: Word | null; sub: Word | null }; boxes: Box[]; bars: Box[] };
type R4 = { x: number; y: number; w: number; h: number };

/** 照着现在这页量一量（得是没往下翻的时候） */
export function lookOf(d: HTMLElement, R: R4, P: Plan): Look {
  const css = getComputedStyle(d), at = (e: Element | null): Box | null => { if (!e) return null; const q = e.getBoundingClientRect(); return q.width ? [q.left - R.x, q.top - R.y, q.width, q.height, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0] : null; };
  const word = (s: string): Word | null => { const e = d.querySelector(s), b = at(e); if (!e || !b) return null; const c = getComputedStyle(e); return { x: b[0], y: b[1], w: b[2], h: b[3], font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, ink: c.color }; };
  const poster = d.querySelector('.poster.pic'), name = word('.dhead .dtitle'), low = Math.max(name ? name.y + name.h + 24 : 60, poster ? 260 : 0), mv = (b: Box): Box => [b[0] - R.x, b[1] - R.y, b[2], b[3], b[4]], under = (b: Box) => b[1] > low && b[3] < R.h * 0.8;
  return { w: R.w, h: R.h, night: document.documentElement.dataset.miTheme === 'night', paper: css.backgroundColor, soft: css.getPropertyValue('--soft').trim() || '#8882', round: 14, poster: poster ? poster.getBoundingClientRect().height : 0, face: at(d.querySelector('.rhead-face .face, .rhead-face .mono, .rhead-face')), words: { kind: word('.rhead .kind'), name, sub: word('.rhead .muted.small') }, boxes: P.blocks.map(mv).filter(under), bars: P.lines.map(mv).filter(under) };
}

const cut = (g: OffscreenCanvasRenderingContext2D, s: string, w: number) => { let t = s; if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
export async function padOf(L: Look, a: Archive | null, table: string, id: string, name: string, scale: number): Promise<ImageBitmap | null> {
  const cv = new OffscreenCanvas(Math.round(L.w * scale), Math.round(L.h * scale)), g = cv.getContext('2d', { alpha: false }); if (!g) return null;
  g.scale(scale, scale); g.fillStyle = L.paper; g.fillRect(0, 0, L.w, L.h);
  const idx = cardIndex(a), src = table === 'characters' && a ? previews.get(a.ownerId + '/' + idx.cover.get(id)) : undefined; let im: HTMLImageElement | null = null;
  if (src) { im = new Image(); im.src = src; try { await im.decode(); } catch { im = null; } }
  const put = (x: number, y: number, w: number, h: number, b: number, eye?: number) => { if (!im) return; const f = idx.frame.get(id), p = f ? fit(f, b, eye) : { x: 0.5, y: 0.24, z: 1 }, W = w * p.z, H = h * p.z, k = Math.max(W / im.naturalWidth, H / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; g.drawImage(im, x - (W - w) * p.x + (W - iw) * p.x, y - (H - h) * p.y + (H - ih) * p.y, iw, ih); };
  if (im && L.poster) {
    const l = new OffscreenCanvas(cv.width, Math.round(L.poster * scale)), h = l.getContext('2d')!;
    // 和样式表里的那道渐隐一样
    g.save(); g.beginPath(); g.rect(0, 0, L.w, L.poster); g.clip(); put(0, 0, L.w, L.poster, 1.42, 0.27); g.restore(); h.drawImage(cv, 0, 0); g.fillStyle = L.paper; g.fillRect(0, 0, L.w, L.poster);
    h.globalCompositeOperation = 'destination-in'; const f = h.createLinearGradient(0, 0, 0, l.height); for (const [o, v] of [[0.34, 1], [0.47, 0.8], [0.62, 0.2], [0.74, 0.067], [0.88, 0]]) f.addColorStop(o, `rgb(0 0 0 / ${v})`); h.fillStyle = f; h.fillRect(0, 0, l.width, l.height); g.drawImage(l, 0, 0, L.w, L.poster);
  }
  if (L.face && im) { const [x, y, w, h, r] = L.face; g.save(); g.beginPath(); g.roundRect(x, y, w, h, r || 12); g.clip(); put(x, y, w, h, 1); g.restore(); }
  g.textBaseline = 'alphabetic';
  const say = (q: Word | null, s: string) => { if (!q || !s) return; g.font = q.font; const m = g.measureText('国g'), H = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent, line = Math.min(q.h, H * 1.5); g.fillStyle = q.ink; g.fillText(cut(g, s, L.w - q.x - 90), q.x, q.y + (line - H) / 2 + m.fontBoundingBoxAscent); };
  say(L.words.name, name);
  // 正文先是几格淡淡的影子：和这一类档案的版式一样
  g.fillStyle = L.soft; for (const [x, y, w, h, r] of L.boxes) { g.globalAlpha = 0.62; g.beginPath(); g.roundRect(x, y, w, h, Math.max(4, Math.min(r, w / 2, h / 2))); g.fill(); }
  for (const [x, y, w, h] of L.bars) { g.globalAlpha = 0.8; g.beginPath(); g.roundRect(x, y + h * 0.28, w, Math.max(4, h * 0.44), h * 0.22); g.fill(); } g.globalAlpha = 1;
  return cv.transferToImageBitmap();
}
