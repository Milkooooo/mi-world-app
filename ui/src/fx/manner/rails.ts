// 各人的脾气 · 读到哪儿了：往下翻的时候，右边冒出一根 TA 自己的东西，跟着你走到底；头一回到底，再来一下收尾。
import { bead, bloom, clamp, dice, dot, ember, flow, glow, into, jag, leaf, line, mix, out, pebble, plume, pop, puff, slit, ss, star, TAU, type, volt, type C, type Ink, type P2 } from './brush';
import type { Flair } from './taps';

/** w、h：这条边有多宽多长；p：读到几成；v：这会儿翻得多快（-1 到 1） */
export type Rail = (c: C, w: number, h: number, p: number, t: number, v: number, I: Ink) => void;
const faint = (c: C, x: number, h: number, I: Ink, dash: number[] = [2, 7]) => { c.setLineDash(dash); line(c, [[x, 6], [x, h - 6]], 1.2, I(70, 0.3)); c.setLineDash([]); };

export const RAILS: Record<Flair, Rail> = {
  /* 一格一格充上电 */
  bolt(c, w, h, p, t, v, I) {
    const x = w - 11, y = 8 + (h - 16) * p, n = Math.floor(t / 0.06); faint(c, x, h, I); if (p > 0.01) { const L = jag([x, 8], [x, y], 2.6 + 2 * Math.abs(v), n, 11); line(c, L, 5, I(68, 0.22)); line(c, L, 1.4, I(94, 0.95)); }
    for (let i = 0; i <= 6; i++) { const q = 8 + ((h - 16) * i) / 6, on = p >= i / 6 - 0.004; c.save(); c.translate(x, q); c.rotate(Math.PI / 4); c.fillStyle = on ? I(92, 0.95) : I(50, 0.5); const r = on ? 3.6 : 2.6; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); if (on) glow(c, x, q, 10, I, 0.4); }
    glow(c, x, y, 15 + 5 * Math.sin(t * 31), I, 0.85); dot(c, x, y, 2.6, I(98)); for (let i = 0; i < 2; i++) line(c, jag([x, y], [x - 9 - 9 * dice(n, i), y + 22 * (dice(n, i + 4) - 0.5)], 4, n + i, 5), 1, I(92, 0.8));
  },
  /* 一颗星坠下来，身后拖着尾巴 */
  light(c, w, h, p, t, v, I) {
    const x = w - 11, y = 8 + (h - 16) * p; line(c, [[x, 6], [x, h - 6]], 1, I(76, 0.2)); const g = c.createLinearGradient(0, Math.max(0, y - 130 - 120 * Math.abs(v)), 0, y); g.addColorStop(0, I(84, 0)); g.addColorStop(1, I(95, 0.95)); c.fillStyle = g; const len = Math.min(y, 130 + 120 * Math.abs(v)); c.beginPath(); c.moveTo(x, y - len); c.lineTo(x + 2.6, y); c.lineTo(x - 2.6, y); c.fill();
    for (let i = 0; i < 9; i++) { const q = 8 + (h - 16) * ((i + 0.5) / 9); if (q < y - 6) star(c, x, q, 2.4 + 1.5 * Math.sin(t * 2.4 + i * 1.9), I(90, 0.75), 0, 0.2); }
    glow(c, x, y, 17, I, 0.9, 82); star(c, x, y, 12 + 2 * Math.sin(t * 5), I(98), 0, 0.13);
  },
  /* 一管水，从底下慢慢涨上来 */
  water(c, w, h, p, t, v, I) {
    const x = w - 17, W = 11, top = h - 8 - (h - 16) * p; c.beginPath(); c.roundRect(x, 6, W, h - 12, 6); c.fillStyle = I.dark ? 'rgb(255 255 255 / .06)' : 'rgb(20 60 90 / .07)'; c.fill(); c.save(); c.clip(); const g = c.createLinearGradient(0, top, 0, h); g.addColorStop(0, `hsl(${I.h - 8} 84% 72% / .92)`); g.addColorStop(1, `hsl(${I.h + 8} 88% 40% / .95)`); c.fillStyle = g; c.beginPath(); c.moveTo(x, h); for (let i = 0; i <= 8; i++) c.lineTo(x + (W * i) / 8, top + (1.6 + 5 * Math.abs(v)) * Math.sin(t * 7 + i * 0.9) + v * 5 * (i / 8 - 0.5)); c.lineTo(x + W, h); c.fill();
    for (let i = 0; i < 9; i++) { const q = (t * (0.16 + 0.12 * dice(i, 1)) + dice(i, 2)) % 1, y = mix(h, top, q); c.beginPath(); c.arc(x + W * (0.25 + 0.5 * dice(i, 3)) + 1.5 * Math.sin(t * 4 + i), y, 1 + 1.3 * dice(i, 4), 0, TAU); c.lineWidth = 0.8; c.strokeStyle = 'rgb(255 255 255 / .8)'; c.stroke(); } c.restore();
    c.beginPath(); c.roundRect(x, 6, W, h - 12, 6); c.lineWidth = 1; c.strokeStyle = I(84, 0.6); c.stroke(); line(c, [[x + 2.6, 13], [x + 2.6, h - 14]], 1.2, 'rgb(255 255 255 / .5)');
  },
  /* 冰溜子从上头一直长下来 */
  ice(c, w, h, p, t, _v, I) {
    const x = w - 11, y = 10 + (h - 20) * p, N = 16, L: P2[] = [], R: P2[] = []; for (let i = 0; i <= N; i++) { const u = i / N, r = (8.5 * (1 - u) ** 0.75 + 0.5) * (0.82 + 0.4 * dice(i, 5)); L.push([x - r, 2 + (y - 2) * u]); R.push([x + r * 0.86, 2 + (y - 2) * u]); }
    const all = [...L, ...R.reverse()]; c.beginPath(); all.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); const g = c.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, `hsl(${I.h} 78% 92% / .95)`); g.addColorStop(0.36, `hsl(${I.h} 74% 72% / .7)`); g.addColorStop(0.62, `hsl(${I.h + 8} 62% 46% / .72)`); g.addColorStop(1, `hsl(${I.h} 80% 88% / .9)`); c.fillStyle = g; c.fill(); c.lineWidth = 0.8; c.strokeStyle = `hsl(${I.h} 90% 96% / .9)`; c.stroke();
    c.lineWidth = 0.9; c.strokeStyle = 'rgb(255 255 255 / .55)'; c.beginPath(); for (let i = 1; i < 9; i++) { const q = (y * i) / 9.5; c.moveTo(x - 4 * (1 - i / 9), q); c.lineTo(x + 3 * (1 - i / 9), q + 9 * (dice(i, 2) - 0.3)); } c.stroke();
    const k = (t % 2.2) / 2.2; star(c, x, y, 5 * Math.sin(Math.min(1, k * 2) * Math.PI), I(98, 0.95), 0.3); if (k > 0.55 && p > 0.05) bead(c, x, y + 26 * into((k - 0.55) / 0.45), 1.9, I, 1 - into((k - 0.55) / 0.45), 1.3);
  },
  /* 引信：火星子顺着往下烧 */
  fire(c, w, h, p, t, v, I) {
    const x = w - 11, y = 8 + (h - 16) * p, at = (q: number) => x + 2.2 * Math.sin(q * 0.045); const L: P2[] = []; for (let q = y; q <= h - 8; q += 7) L.push([at(q), q]); L.push([at(h - 6), h - 6]); flow(c, L, 4, I.dark ? '#8d7355' : '#7a5f42'); c.lineWidth = 1; c.strokeStyle = 'rgb(255 236 200 / .55)'; c.beginPath(); for (let q = y + 4; q < h - 8; q += 6) { c.moveTo(at(q) - 1.8, q + 2.4); c.lineTo(at(q) + 1.8, q - 2.4); } c.stroke();
    for (let q = 10; q < y - 6; q += 9) dot(c, at(q) + 2 * (dice(q, 2) - 0.5), q, 1.1 + 0.8 * dice(q, 1), I.dark ? 'rgb(120 104 100 / .6)' : 'rgb(60 44 40 / .45)'); const hot = Math.min(42, y); const g = c.createLinearGradient(0, y - hot, 0, y); g.addColorStop(0, 'rgb(255 70 20 / 0)'); g.addColorStop(1, 'rgb(255 140 50 / .9)'); line(c, [[at(y - hot), y - hot], [at(y), y]], 2.2, g);
    for (let i = 0; i < 15; i++) { const k = (t * (1.7 + dice(i, 1)) + dice(i, 2)) % 1, a = dice(i + Math.floor(t * (1.7 + dice(i, 1)) + dice(i, 2)), 3) * TAU, r = (9 + 12 * Math.abs(v) + 9 * dice(i, 4)) * out(k); ember(c, at(y) + Math.cos(a) * r, y + Math.sin(a) * r * 0.9 + 6 * k * k, 1.1, 1 - k); } const e = c.createRadialGradient(at(y), y, 0, at(y), y, 14); e.addColorStop(0, 'rgb(255 250 225 / .98)'); e.addColorStop(0.35, 'rgb(255 180 70 / .6)'); e.addColorStop(1, 'rgb(255 90 20 / 0)'); c.fillStyle = e; c.fillRect(at(y) - 14, y - 14, 28, 28);
  },
  /* 一条很正经的进度条，不过到了 99% 就不动了 */
  metal(c, w, h, p, t, v, I) {
    const x = w - 11, N = Math.floor((h - 20) / 9), n = Math.floor(N * p), top = 10; for (let i = 0; i <= N; i++) { const y = top + i * 9, on = i <= n; c.fillStyle = on ? I(i === n ? 97 : 80, i === n ? 1 : 0.82) : I(58, 0.28); const W = i % 5 ? 6 : 10; c.fillRect(x + 5 - W, y, W, 4.5); }
    const y = top + n * 9 + 2, s = `${Math.min(99, Math.round(p * 100))}%`; c.fillStyle = I.dark ? 'rgb(14 17 22 / .82)' : 'rgb(255 255 255 / .9)'; c.beginPath(); c.roundRect(x - 41, y - 9, 33, 18, 4); c.fill(); c.lineWidth = 1; c.strokeStyle = I(76, 0.6); c.stroke(); type(c, s, x - 24.5, y + 0.6, 10.5, I(94), 'center', true); if (Math.abs(v) > 0.06) for (let i = 1; i < 5; i++) type(c, '01'[Math.floor(dice(i, Math.floor(t * 18)) * 2)], x - 24, y - Math.sign(v) * (9 + i * 10), 9, I(84, 0.7 - i * 0.14), 'center');
  },
  /* 一道裂缝往下蹿，边上硌出石头 */
  earth(c, w, h, p, _t, v, I) {
    const x = w - 11, y = 6 + (h - 12) * p, at = (q: number) => x + 7 * (dice(Math.round(q / 13), 3) - 0.5), L: P2[] = []; for (let q = 0; q < y; q += 13) L.push([at(q), q]); L.push([x, y]); line(c, L.map((q) => [q[0] + 1.4, q[1]]), 4.8, I.dark ? 'rgb(214 184 146 / .82)' : 'rgb(150 116 80 / .5)'); line(c, L, 3, I.dark ? '#120c07' : '#4a321c');
    for (let i = 1; i < L.length - 1; i += 3) { const s = i % 2 ? 1 : -1, q = L[i], B: P2[] = [q, [q[0] + s * 6, q[1] + 5], [q[0] + s * 9, q[1] + 12]]; if (I.dark) line(c, B.map((v) => [v[0] + 1, v[1] + 1]), 1.8, 'rgb(214 184 146 / .55)'); line(c, B, 1.3, I.dark ? '#120c07' : '#4a321c'); } for (let i = 0; i < 9; i++) { const q = ((i + 0.5) / 9) * h; if (q < y) pebble(c, x + (i % 2 ? 9 : -10), q, (2.6 + 2.4 * dice(i, 1)) * pop((y - q) / 40), i * 1.3, i); }
    puff(c, x, y, 13 + 15 * Math.abs(v), 0.3 + 0.3 * Math.abs(v));
  },
  /* 一支箭往下飞 */
  wind(c, w, h, p, t, v, I) {
    const x = w - 11, y = 34 + (h - 42) * p, up = v < -0.05 ? -1 : 1; for (let i = 0; i < 3; i++) { const L: P2[] = []; for (let j = 0; j <= 10; j++) { const q = y - up * (34 + i * 9 + j * (9 + 13 * Math.abs(v))); L.push([x + (i - 1) * 4 + 2.4 * Math.sin(q * 0.05 + t * 5 + i * 2), q]); } for (let j = 0; j < 10; j++) line(c, [L[j], L[j + 1]], 1.4 * (1 - j / 10) + 0.3, I(92, (0.28 + 0.5 * Math.abs(v)) * (1 - j / 10))); }
    c.save(); c.translate(x, y); c.scale(1, up); line(c, [[0, -34], [0, -4]], 1.7, I.dark ? '#d8e6e6' : '#4c5f63'); c.fillStyle = I(97); c.beginPath(); c.moveTo(0, 7); c.lineTo(4.2, -5); c.lineTo(0, -2.2); c.lineTo(-4.2, -5); c.fill(); for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#ffffff' : '#3a3f4b'; c.beginPath(); c.moveTo(0, -23); c.lineTo(s * 5.4, -29); c.lineTo(s * 5.4, -38); c.lineTo(0, -33); c.fill(); } c.restore();
  },
  /* 一根藤往下长，长一截出一片叶 */
  grass(c, w, h, p, t, v, I) {
    const x = w - 12, y = 8 + (h - 18) * p, at = (q: number) => x + 4.6 * Math.sin(q * 0.034) + (1.2 + 3 * v) * Math.sin(t * 1.8 + q * 0.02), L: P2[] = []; for (let q = 0; q < y; q += 10) L.push([at(q), q]); L.push([at(y), y]); for (let i = 0; i < L.length - 1; i++) line(c, [L[i], L[i + 1]], mix(3.4, 1.1, i / L.length), `hsl(${I.h - 28} 40% ${I.dark ? 38 : 30}%)`);
    for (let q = 18, i = 0; q < y; q += 21, i++) { const s = i % 2 ? 1 : -1; leaf(c, at(q), q, (8 + 5 * dice(i, 1)) * pop((y - q) / 46), (s > 0 ? 0.55 : Math.PI - 0.55) + 0.12 * Math.sin(t * 2 + i), I, 1, dice(i, 2)); }
    c.lineWidth = 1.2; c.strokeStyle = `hsl(${I.h - 24} 50% ${I.dark ? 58 : 38}%)`; c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i * 0.45, r = 5 - i * 0.3, X = at(y) + 4 + Math.cos(a + 2.6) * r, Y = y + 3 + Math.sin(a + 2.6) * r; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.stroke();
  },
  /* 一道缝越拉越长 */
  void(c, w, h, p, t, v, I) {
    const x = w - 11, y = 10 + (h - 20) * p, len = y - 4; line(c, [[x, y], [x, h - 6]], 1, I(66, 0.24)); slit(c, x, 4 + len / 2, len, 7 + 5 * Math.abs(v) + 1.2 * Math.sin(t * 3), Math.PI / 2, I, 1, 3);
    for (let i = 0; i < 11; i++) { const k = (t * 0.5 + dice(i, 1)) % 1, q = 10 + len * dice(i, 2), s = i % 2 ? 1 : -1; c.save(); c.translate(x + s * 16 * (1 - into(k)), q); c.rotate(k * 7 + i); const r = 2.6 * (1 - k * 0.8); c.fillStyle = I(82, 0.75 * Math.sin(k * Math.PI)); c.fillRect(-r / 2, -r, r, r * 2); c.restore(); }
  },
};

/** 头一回翻到底：在右下角来一下。W×H 的一小块，(x,y) 是那根东西的尽头 */
export type Finale = { ms: number; draw(c: C, W: number, H: number, x: number, y: number, f: number, t: number, I: Ink): void };
export const FINALES: Record<Flair, Finale> = {
  bolt: { ms: 900, draw(c, _W, _H, x, y, f, t, I) { const n = Math.floor(t / 0.05), a = (1 - f) * (dice(n, 9) > 0.25 ? 1 : 0.35); glow(c, x, y, 78 * (0.6 + 0.4 * f), I, 0.8 * a); for (let i = 0; i < 6; i++) { const v = Math.PI + (i / 5) * (Math.PI / 2), r = 40 + 80 * dice(i, 3); volt(c, jag([x, y], [x + Math.cos(v) * r, y + Math.sin(v) * r], 11, n + i, 9), I, a, 0.9); } } },
  light: { ms: 1500, draw(c, _W, _H, x, y, f, _t, I) { const k = pop(f / 0.3) * (1 - ss(0.55, 1, f)); glow(c, x, y, 110 * k, I, 0.7, 84); star(c, x, y, 92 * k, I(97, 0.95), 0, 0.05); star(c, x, y, 38 * k, I(99, 0.9), Math.PI / 4, 0.12); for (const q of [0.55, 0.9]) { c.beginPath(); c.arc(x, y, 120 * out(f) * q, 0, TAU); c.lineWidth = 1.1; c.strokeStyle = I(92, 0.45 * (1 - f)); c.stroke(); } } },
  water: { ms: 1300, draw(c, _W, _H, x, y, f, t, I) { for (let i = 0; i < 4; i++) { const k = clamp((t - i * 0.13) / 0.9); if (k) { c.beginPath(); c.ellipse(x, y, 104 * out(k), 34 * out(k), 0, 0, TAU); c.lineWidth = 1.7; c.strokeStyle = `hsl(${I.h} 85% ${I.dark ? 90 : 48}% / ${0.8 * (1 - k)})`; c.stroke(); } } for (let i = 0; i < 22; i++) { const vx = -20 - 125 * dice(i, 1), vy = -150 - 210 * dice(i, 2), Y = vy * t + 560 * t * t; if (Y < 14) bead(c, x + vx * t, y + Y, 2 + 4.6 * dice(i, 3), I, 1 - ss(0.8, 1, f), 1.15); } } },
  ice: { ms: 1200, draw(c, _W, _H, x, y, f, t, I) { const Y = y - 8 + 520 * t * t; if (Y < y + 60) { c.fillStyle = `hsl(${I.h} 80% 86% / .95)`; c.beginPath(); c.moveTo(x - 5, Y - 26); c.lineTo(x + 4, Y - 24); c.lineTo(x, Y + 6); c.fill(); } if (t > 0.18) for (let i = 0; i < 17; i++) { const k = t - 0.18, vx = (dice(i, 1) - 0.86) * 210, vy = -90 - 190 * dice(i, 2); c.save(); c.translate(x + vx * k, y + vy * k + 480 * k * k); c.rotate(k * 9 * (dice(i, 3) - 0.5) + i); const r = 3 + 6 * dice(i, 4); c.fillStyle = `hsl(${I.h} 80% ${74 + 20 * dice(i, 5)}% / ${0.9 * (1 - f)})`; c.beginPath(); c.moveTo(-r, r * 0.3); c.lineTo(r * 0.2, -r); c.lineTo(r, r * 0.6); c.fill(); c.strokeStyle = `rgb(255 255 255 / ${1 - f})`; c.lineWidth = 0.8; c.stroke(); c.restore(); } } },
  fire: { ms: 1900, draw(c, W, H, x, y, _f, t) { const X = W * 0.52, Y = H * 0.36, up = clamp(t / 0.42); if (up < 1) { const e = out(up); for (let i = 0; i < 9; i++) ember(c, mix(x, X, e) - (X - x) * i * 0.012, mix(y, Y, e) + i * 6, 1.8, 1 - i / 9); return; } const k = clamp((t - 0.42) / 1.4); puff(c, X, Y, 120, 0.4 * clamp(1 - k * 4), '255 214 150'); for (let i = 0; i < 74; i++) { const v = (i / 74) * TAU + dice(i, 1) * 0.2, r = (i % 2 ? 98 : 62) * out(k * 1.15) * (0.84 + 0.26 * dice(i, 2)), gx = X + Math.cos(v) * r, gy = Y + Math.sin(v) * r + 46 * k * k, a = (1 - k) * (k > 0.55 ? 0.45 + 0.55 * dice(i, Math.floor(t * 22)) : 1), r0 = r * 0.86; line(c, [[X + Math.cos(v) * r0, Y + Math.sin(v) * r0 + 40 * k * k], [gx, gy]], 1.4, i % 2 ? `rgb(255 190 92 / ${a})` : `rgb(255 104 60 / ${a})`); dot(c, gx, gy, 1.5, `rgb(255 246 214 / ${a})`); } } },
  metal: { ms: 1500, draw(c, _W, _H, x, y, f, t, I) { const a = ss(0, 0.06, f) * (1 - ss(0.8, 1, f)), on = f < 0.5 ? Math.floor(t * 7) % 2 === 0 : true, w = 104; c.fillStyle = I.dark ? `rgb(14 17 22 / ${0.86 * a})` : `rgb(255 255 255 / ${0.94 * a})`; c.beginPath(); c.roundRect(x - w - 6, y - 34, w, 25, 5); c.fill(); c.strokeStyle = I(76, 0.6 * a); c.lineWidth = 1; c.stroke(); type(c, '还差 1%', x - w + 5, y - 21, 12, I(94, a * (on ? 1 : 0.35)), 'left', true); for (let i = 0; i < 3; i++) dot(c, x - 34 + i * 7, y - 20, 1.6, I(94, a * (Math.floor(t * 5) % 3 === i ? 1 : 0.35))); } },
  earth: { ms: 1100, draw(c, _W, _H, x, y, f, t) { for (let i = 0; i < 9; i++) puff(c, x - (i * 15 + 22 * dice(i, 7)) * out(f), y - 4 - 34 * out(f) * dice(i, 1), (14 + 34 * out(f)) * (0.6 + 0.8 * dice(i, 8)), 0.34 * (1 - f)); for (let i = 0; i < 15; i++) { const vx = 20 - 190 * dice(i, 2), vy = -130 - 190 * dice(i, 3), Y = vy * t + 640 * t * t; if (Y < 6) pebble(c, x + vx * t, y + Y, 2.5 + 4.6 * dice(i, 4), t * 8 * (dice(i, 5) - 0.5) + i, i, 1 - ss(0.8, 1, f)); } } },
  wind: { ms: 1300, draw(c, _W, _H, x, y, f, t, I) { const b = 5 * Math.exp(-t * 5) * Math.sin(t * 58); c.save(); c.translate(x, y - 5); c.rotate(b * 0.05); line(c, [[0, -36], [0, 2]], 1.8, I.dark ? '#d8e6e6' : '#4c5f63'); for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#fff' : '#3a3f4b'; c.beginPath(); c.moveTo(0, -25); c.lineTo(s * 5.4, -31); c.lineTo(s * 5.4, -40); c.lineTo(0, -35); c.fill(); } c.restore(); for (const q of [1, 0.66, 0.34]) { const k = out(clamp(f * 1.6)); c.beginPath(); c.ellipse(x, y, 96 * k * q, 24 * k * q, 0, 0, TAU); c.lineWidth = 1.4; c.strokeStyle = I(92, 0.75 * (1 - f)); c.stroke(); } for (let i = 0; i < 5; i++) plume(c, x - 100 * out(f) * dice(i, 1) - 8, y - 84 * out(f * 1.1) * (0.4 + dice(i, 2)) + 56 * f * f, 8 + 4 * dice(i, 3), i + 2.4 * Math.sin(t * 3 + i), 1 - ss(0.7, 1, f), i % 3 === 0); } },
  grass: { ms: 2100, draw(c, _W, _H, x, y, f, t, I) { const g = 1 - ss(0.84, 1, f); for (let i = 0; i < 6; i++) { const k = pop(clamp((f - i * 0.05) / 0.22)) * g, a = Math.PI + 0.12 + i * 0.27; leaf(c, x, y - 4, (18 + 12 * dice(i, 1)) * k, a + 0.05 * Math.sin(t * 3 + i), I, 1, dice(i, 2)); } bloom(c, x - 6, y - 14, 21, 0.3 * Math.sin(t * 1.4), pop(clamp((f - 0.12) / 0.24)) * g); bloom(c, x - 40, y - 9, 13, 1 + 0.3 * Math.sin(t * 1.2), pop(clamp((f - 0.22) / 0.24)) * g, 330); bloom(c, x - 15, y - 47, 11, 2, pop(clamp((f - 0.3) / 0.24)) * g, 14); } },
  void: { ms: 1100, draw(c, _W, _H, x, y, f, t, I) { const k = pop(f / 0.3) * (1 - ss(0.5, 0.8, f)); for (let i = 0; i < 20; i++) { const g = clamp((f - 0.12 * dice(i, 1)) / 0.62); if (!g || g >= 1) continue; const v = Math.PI + dice(i, 2) * (Math.PI / 2) + g, r = 130 * (1 - into(g)) * (0.4 + 0.6 * dice(i, 3)); c.save(); c.translate(x - 34 + Math.cos(v) * r, y - 30 + Math.sin(v) * r); c.rotate(t * 7 + i); c.fillStyle = I(80, 0.85); const q = 2 + 4 * dice(i, 4) * (1 - g); c.beginPath(); c.moveTo(q, 0); c.lineTo(-q, q * 0.7); c.lineTo(-q * 0.4, -q); c.fill(); c.restore(); } glow(c, x - 34, y - 30, 70 * k, I, 0.5, 60); slit(c, x - 34, y - 30, 118 * k, 25 * k, -1.2, I, 1, 5); } },
};
