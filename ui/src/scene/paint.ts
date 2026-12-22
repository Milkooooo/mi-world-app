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

/** 烫金：斜着有明有暗 */
export function gilt(c: C2, W: number, H: number, a = 1) {
  const g = c.createLinearGradient(0, 0, W, H);
  for (const [k, v] of [[0, '#fff3cf'], [0.16, '#d9a95a'], [0.34, '#fbe6ae'], [0.5, '#b17a35'], [0.66, '#f6dc9c'], [0.84, '#c08d43'], [1, '#ffefc4']] as [number, string][]) g.addColorStop(k, v);
  c.globalAlpha = a;
  return g;
}

/** 人物卡面：典藏卡的样子——烫金双线框、四角小菱花、底下一块名牌。tone 是 TA 所在世界的颜色 */
export function face(c: C2, W: number, H: number, o: { name: string; role: string; hue: number; tone?: number; img?: CanvasImageSource & { width: number; height: number } | null; frame?: Frame }) {
  const u = W / 144, tone = o.tone ?? o.hue, m = 5 * u, iw = W - m * 2, ih = H - m * 2;
  c.save();
  c.clearRect(0, 0, W, H);
  const b = c.createLinearGradient(0, 0, W, H);
  b.addColorStop(0, `hsl(${tone} 34% 17%)`); b.addColorStop(0.5, `hsl(${tone} 38% 8%)`); b.addColorStop(1, `hsl(${(tone + 30) % 360} 34% 15%)`);
  c.fillStyle = b; c.fillRect(0, 0, W, H);

  c.save();
  round(c, m, m, iw, ih, 4.5 * u); c.clip();
  if (o.img) {
    const f = place(o.frame, W / H), k = Math.max(W / o.img.width, H / o.img.height) * f.z, w = o.img.width * k, h = o.img.height * k;
    c.imageSmoothingQuality = 'high';
    c.drawImage(o.img, (W - w) * f.x, (H - h) * f.y, w, h);
  } else {
    const g = c.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, `hsl(${o.hue} 40% 40%)`); g.addColorStop(0.5, `hsl(${o.hue} 40% 23%)`); g.addColorStop(1, `hsl(${(o.hue + 34) % 360} 44% 11%)`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.4, r = c.createRadialGradient(cx, cy, 0, cx, cy, W * 0.6);
    r.addColorStop(0, `hsl(${o.hue} 70% 78% / .5)`); r.addColorStop(1, 'transparent');
    c.fillStyle = r; c.fillRect(0, 0, W, H);
    // 没有图的人：名字首字坐在一面小星盘里
    c.strokeStyle = gilt(c, W, H, 0.5); c.lineWidth = 0.7 * u;
    for (const q of [50, 46.5, 36]) { c.beginPath(); c.arc(cx, cy, q * u, 0, 7); c.stroke(); }
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, q = i % 4 ? 48.4 : 43; c.beginPath(); c.moveTo(cx + Math.cos(a) * q * u, cy + Math.sin(a) * q * u); c.lineTo(cx + Math.cos(a) * 50 * u, cy + Math.sin(a) * 50 * u); c.stroke(); }
    c.globalAlpha = 0.3;
    c.beginPath(); for (let i = 0; i <= 8; i++) { const a = ((i * 3) / 8) * Math.PI * 2 - Math.PI / 2; c.lineTo(cx + Math.cos(a) * 46.5 * u, cy + Math.sin(a) * 46.5 * u); } c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = `hsl(${o.hue} 70% 91%)`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = serif(47 * u); c.shadowColor = 'rgba(8,4,20,.6)'; c.shadowBlur = 8 * u; c.fillText(monogram(o.name), cx, cy + 1.5 * u); c.shadowBlur = 0;
  }
  // 四边压一点暗，图和框就贴得住
  const v = c.createRadialGradient(W / 2, H * 0.42, W * 0.42, W / 2, H * 0.46, H * 0.66);
  v.addColorStop(0, 'transparent'); v.addColorStop(1, 'rgba(8,4,18,.34)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  const s = c.createLinearGradient(0, H * 0.6, 0, H);
  s.addColorStop(0, 'rgba(10,6,20,0)'); s.addColorStop(0.46, 'rgba(10,6,20,.74)'); s.addColorStop(1, 'rgba(10,6,20,.95)');
  c.fillStyle = s; c.fillRect(0, H * 0.6, W, H * 0.4);
  c.restore();

  /* 框 */
  c.strokeStyle = gilt(c, W, H); c.lineWidth = 1.15 * u; round(c, m, m, iw, ih, 4.5 * u); c.stroke();
  c.strokeStyle = gilt(c, W, H, 0.5); c.lineWidth = 0.55 * u; round(c, m + 2.6 * u, m + 2.6 * u, iw - 5.2 * u, ih - 5.2 * u, 3 * u); c.stroke();
  c.fillStyle = gilt(c, W, H);
  for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
    const p = (a: number, d: number): [number, number] => [x + sx * a * u, y + sy * d * u];
    c.beginPath(); c.moveTo(...p(0.4, 0.4)); c.lineTo(...p(13, 0.4)); c.quadraticCurveTo(...p(5.6, 2.6), ...p(4.6, 4.6)); c.quadraticCurveTo(...p(2.6, 5.6), ...p(0.4, 13)); c.closePath(); c.fill();
    const [dx, dy] = p(7.4, 7.4); c.beginPath(); c.moveTo(dx, dy - 2.5 * u); c.lineTo(dx + 2.5 * u, dy); c.lineTo(dx, dy + 2.5 * u); c.lineTo(dx - 2.5 * u, dy); c.closePath(); c.fill();
  }

  /* 名牌 */
  const ny = H - 45 * u, cx = W / 2;
  c.strokeStyle = gilt(c, W, H, 0.85); c.lineWidth = 0.7 * u;
  c.beginPath(); c.moveTo(16 * u, ny); c.lineTo(cx - 7 * u, ny); c.moveTo(cx + 7 * u, ny); c.lineTo(W - 16 * u, ny); c.stroke();
  c.fillStyle = gilt(c, W, H); c.beginPath(); c.moveTo(cx, ny - 3.4 * u); c.lineTo(cx + 3.4 * u, ny); c.lineTo(cx, ny + 3.4 * u); c.lineTo(cx - 3.4 * u, ny); c.closePath(); c.fill();
  c.globalAlpha = 1;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff8ea';
  let px = 18.5 * u; c.font = serif(px); while (px > 12 * u && c.measureText(o.name).width > W - 26 * u) { px -= u; c.font = serif(px); }
  c.fillText(fit(c, o.name, W - 24 * u), cx, H - 25 * u);
  c.fillStyle = `hsl(${o.hue} 60% 84%)`; c.font = sans(9 * u); c.fillText(fit(c, o.role, W - 28 * u), cx, H - 11.4 * u);
  c.restore();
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
