// 往画布上画字和卡面，再贴到三维里：时间线的票根、人物卡、书脊、翻开的书页。
import { fit as place, type Frame } from '../lib/covers';
import { monogram } from '../lib/derive';

export type C2 = CanvasRenderingContext2D;
const SERIF = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';
const SANS = 'system-ui, -apple-system, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
export const serif = (px: number, w = 700) => `${w} ${px}px ${SERIF}`;
export const sans = (px: number, w = 400) => `${w} ${px}px ${SANS}`;

export function board(w: number, h: number): [HTMLCanvasElement, C2] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; }
export function round(c: C2, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }

/** 一行放不下就换行，超过 max 行末尾加省略号；返回画到了哪个高度 */
export function wrap(c: C2, text: string, x: number, y: number, w: number, lh: number, max: number): number {
  let line = '', n = 0;
  const out = (s: string) => { c.fillText(s, x, y + n * lh); n++; };
  for (const part of text.match(/[A-Za-z0-9'’.\-]+\s?|[\s\S]/gu) || []) {
    if (part === '\n') { if (line) { out(line); line = ''; } if (n >= max) return y + n * lh; continue; }
    if (c.measureText(line + part).width > w && line) {
      if (n === max - 1) { while (line && c.measureText(line + '…').width > w) line = line.slice(0, -1); out(line + '…'); return y + n * lh; }
      // 句号逗号不放在行首
      if (/^[，。、；：！？）」』”’…]/.test(part)) { out(line + part); line = ''; } else { out(line); line = part.trimStart(); }
      if (n >= max) return y + n * lh;
    } else line += part;
  }
  if (line && n < max) out(line);
  return y + n * lh;
}
export const fit = (c: C2, text: string, w: number) => { if (c.measureText(text).width <= w) return text; let s = text; while (s && c.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };

/** 时间线上的一段：像一张票根 */
export const TICKET: [number, number] = [640, 400];
export function ticket(c: C2, o: { no: string; title: string; tag: string; text: string; hue: number }) {
  const [W, H] = TICKET, g = c.createLinearGradient(0, 0, W, H);
  c.clearRect(0, 0, W, H);
  g.addColorStop(0, `hsl(${o.hue} 42% 21%)`); g.addColorStop(0.55, `hsl(${(o.hue + 338) % 360} 38% 13%)`); g.addColorStop(1, `hsl(${(o.hue + 315) % 360} 44% 19%)`);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = `hsl(${o.hue} 70% 78% / .1)`; c.font = serif(250); c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillText(o.no, W - 18, H - 14);
  c.textAlign = 'left'; c.fillStyle = `hsl(${o.hue} 80% 82%)`; c.font = sans(27, 600); c.fillText(fit(c, o.tag, W - 90), 44, 66);
  c.fillStyle = '#fff'; c.font = serif(46); const y = wrap(c, o.title, 44, 134, W - 88, 60, 2);
  c.fillStyle = 'rgba(255,255,255,.72)'; c.font = sans(27); wrap(c, o.text, 44, y + 8, W - 88, 41, Math.min(4, Math.floor((H - y - 20) / 41)));
  c.strokeStyle = `hsl(${o.hue} 70% 80% / .28)`; c.setLineDash([3, 9]); c.lineWidth = 3; c.beginPath(); c.moveTo(20, 30); c.lineTo(20, H - 30); c.stroke(); c.setLineDash([]);
}

/** 人物卡面。big：飞到面前看的那张 */
export function face(c: C2, W: number, H: number, o: { name: string; role: string; hue: number; img?: CanvasImageSource & { width: number; height: number } | null; frame?: Frame }) {
  const g = c.createLinearGradient(0, 0, W * 0.5, H), u = W / 144;
  c.clearRect(0, 0, W, H);
  g.addColorStop(0, `hsl(${o.hue} 40% 46%)`); g.addColorStop(0.5, `hsl(${o.hue} 38% 28%)`); g.addColorStop(1, `hsl(${(o.hue + 34) % 360} 42% 15%)`);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (o.img) {
    const f = place(o.frame, W / H), k = Math.max(W / o.img.width, H / o.img.height) * f.z, w = o.img.width * k, h = o.img.height * k;
    c.drawImage(o.img, (W - w) * f.x, (H - h) * f.y, w, h);
  } else {
    const r = c.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.38, W * 0.62);
    r.addColorStop(0, `hsl(${o.hue} 70% 80% / .5)`); r.addColorStop(1, 'transparent');
    c.fillStyle = r; c.fillRect(0, 0, W, H);
    c.fillStyle = `hsl(${o.hue} 75% 92%)`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = serif(66 * u); c.fillText(monogram(o.name), W / 2, H * 0.4);
  }
  const s = c.createLinearGradient(0, H * 0.52, 0, H);
  s.addColorStop(0, 'rgba(10,6,20,0)'); s.addColorStop(0.62, 'rgba(10,6,20,.74)'); s.addColorStop(1, 'rgba(10,6,20,.92)');
  c.fillStyle = s; c.fillRect(0, H * 0.5, W, H * 0.5);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
  let px = 21 * u; c.font = serif(px); while (px > 13 * u && c.measureText(o.name).width > W - 16 * u) { px -= u; c.font = serif(px); }
  c.fillText(fit(c, o.name, W - 12 * u), W / 2, H - 27 * u);
  c.fillStyle = `hsl(${o.hue} 70% 86%)`; c.font = sans(11.5 * u); c.fillText(fit(c, o.role, W - 14 * u), W / 2, H - 11 * u);
}

/** 书脊上竖着的书名：汉字一个个往下排，字母数字躺着 */
export const SPINE: [number, number] = [40, 232];
export function spine(c: C2, title: string, ink: string) {
  const [W, H] = SPINE;
  c.clearRect(0, 0, W, H);
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  const px = 25; let y = 12;
  c.font = serif(px, 600);
  for (const t of title.match(/[A-Za-z0-9][A-Za-z0-9 .:'\-]*|[^\s]/gu) || []) {
    if (y > H - 20) break;
    if (/^[A-Za-z0-9]/.test(t)) {
      c.font = sans(20, 600); const w = Math.min(c.measureText(t.trim()).width, H - y - 6);
      if (/^\d{1,2}$/.test(t.trim())) { c.fillText(t.trim(), W / 2, y + 12); y += 25; } else { c.save(); c.translate(W / 2, y + w / 2 + 2); c.rotate(Math.PI / 2); c.fillText(fit(c, t.trim(), w + 1), 0, 0); c.restore(); y += w + 6; }
      c.font = serif(px, 600);
    } else if (/[（(《「『〈【]/.test(t)) { y += 3; } else if (/[，。、；：！？）)》」』〉】…—·\-/／|]/.test(t)) { c.fillText('·', W / 2, y + 5); y += 12; } else { c.fillText(t, W / 2, y + px / 2); y += px + 2; }
  }
}

/** 翻开的那一页 */
export const PAGE: [number, number] = [720, 980];
export function page(c: C2, o: { kind: string; title: string; text: string; foot: string; hue: number }) {
  const [W, H] = PAGE;
  c.fillStyle = '#f6eedd'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(94,62,24,.42)'); g.addColorStop(0.07, 'rgba(94,62,24,.1)'); g.addColorStop(0.2, 'rgba(94,62,24,0)'); g.addColorStop(1, 'rgba(94,62,24,.12)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillStyle = `hsl(${o.hue} 38% 40%)`; c.font = sans(26, 600); c.fillText(fit(c, o.kind, W - 160), 84, 96);
  c.fillStyle = '#33271c'; c.font = serif(46); let y = wrap(c, o.title, 84, 164, W - 150, 62, 3);
  c.strokeStyle = `hsl(${o.hue} 38% 46% / .6)`; c.lineWidth = 2; c.beginPath(); c.moveTo(84, y - 22); c.lineTo(W - 66, y - 22); c.stroke();
  y += 28;
  c.fillStyle = '#4b3c2e'; c.font = serif(31, 400); wrap(c, o.text, 84, y, W - 150, 54, Math.floor((H - 90 - y) / 54));
  c.fillStyle = 'rgba(75,60,46,.62)'; c.font = sans(24); c.textAlign = 'right'; c.fillText(fit(c, o.foot, W - 160), W - 66, H - 44);
}
