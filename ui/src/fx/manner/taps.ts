// 各人的脾气 · 点一下：按钮、标签、照片、折叠条，点在谁的档案里，就按谁的脾气回一声。
// 每样都不到一秒，画在那块框自己周围，不挡字、不拦手；真按钮只用位移和缩放动一动。
import { bead, bloom, boxed, clamp, dice, ember, glow, into, jag, leaf, line, mix, nearRim, needle, out, pebble, plume, pop, puff, rim, slit, ss, star, TAU, tongue, type, volt, type C, type Ink, type P2, type Rect } from './brush';

export type Flair = 'bolt' | 'light' | 'water' | 'ice' | 'fire' | 'metal' | 'earth' | 'wind' | 'grass' | 'void';
export type Hit = { /** 被点的框 */ b: Rect; /** 手指 */ x: number; y: number; I: Ink; /** 这一下的种子 */ n: number };
type Tap = { ms: number; draw(c: C, f: number, t: number, q: Hit): void; /** 真框自己怎么动 */ move?: Keyframe[]; /** 动多久 */ for?: number };
const GLYPH = '01{}[]()<>=;+*/!?&|#$%';

export const TAPS: Record<Flair, Tap> = {
  /* 电从手指底下窜出来，贴着框边两头跑，在对面撞上，啪 */
  bolt: { ms: 620, for: 260, move: [{ translate: '0 0' }, { translate: '1.6px -1px' }, { translate: '-1.6px 1px' }, { translate: '1px 0' }, { translate: '0 0' }], draw(c, f, t, q) {
    const u0 = nearRim(q.b, q.x, q.y), head = ss(0, 0.52, f) * 0.5, tail = ss(0.18, 0.74, f) * 0.5, n = Math.floor(t / 0.045) + q.n, a = 1 - ss(0.72, 1, f);
    if (f < 0.4) { const p = rim(q.b, u0); volt(c, jag([q.x, q.y], [p[0], p[1]], 7, n, 7), q.I, 1 - f / 0.4); }
    for (const s of [-1, 1]) { const L: P2[] = []; for (let i = 0; i <= 26; i++) { const u = mix(tail, head, i / 26), p = rim(q.b, u0 + s * u), o = (dice(i + n * 3, s + 2) - 0.5) * 5.4; L.push([p[0] + p[2] * o, p[1] + p[3] * o]); } if (head - tail > 0.004) { volt(c, L, q.I, a, 0.9); glow(c, L[26][0], L[26][1], 13, q.I, 0.7 * a, 82); } }
    if (f > 0.46) { const p = rim(q.b, u0 + 0.5), k = (f - 0.46) / 0.54; glow(c, p[0], p[1], 26 * (0.5 + k), q.I, 0.8 * (1 - k)); for (let i = 0; i < 7; i++) { const v = dice(i, q.n) * TAU, r = 5 + 24 * out(k) * (0.5 + dice(i, 3)); line(c, [[p[0] + Math.cos(v) * r * 0.6, p[1] + Math.sin(v) * r * 0.6], [p[0] + Math.cos(v) * r, p[1] + Math.sin(v) * r]], 1.3, q.I(94, 1 - k)); } }
  } },
  /* 一道光斜斜地从框面上滑过去，手指底下亮起一颗星 */
  light: { ms: 820, for: 420, move: [{ translate: '0 0' }, { translate: '0 -1.5px', offset: 0.4 }, { translate: '0 0' }], draw(c, f, _t, q) {
    const { b, I } = q, k = ss(0, 0.72, f), X = b.x - b.h - 30 + (b.w + 2 * b.h + 60) * k; c.save(); boxed(c, b); c.clip(); const g = c.createLinearGradient(X - 26, b.y, X + 26, b.y + 20); g.addColorStop(0, I(96, 0)); g.addColorStop(0.5, `hsl(${I.h} ${I.s}% 97% / ${0.55 * (1 - f)})`); g.addColorStop(1, I(96, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(X - 26, b.y + b.h); c.lineTo(X + 6, b.y); c.lineTo(X + 40, b.y); c.lineTo(X + 8, b.y + b.h); c.fill(); c.restore();
    boxed(c, b); c.lineWidth = 1.2; const e = c.createRadialGradient(X, b.y + b.h / 2, 0, X, b.y + b.h / 2, 90); e.addColorStop(0, I(94, 0.95 * (1 - f))); e.addColorStop(1, I(80, 0.1 * (1 - f))); c.strokeStyle = e; c.stroke();
    const s = pop(f / 0.34) * (1 - ss(0.45, 1, f)); glow(c, q.x, q.y, 30 * s, I, 0.75); star(c, q.x, q.y, 25 * s, I(96, 0.96), f * 0.5); star(c, q.x, q.y, 11 * s, I(99, 0.9), Math.PI / 4 + f * 0.5, 0.2);
    for (let i = 0; i < 6; i++) { const v = dice(i, q.n) * TAU, r = 10 + 34 * out(f) * (0.4 + dice(i, 5)); star(c, q.x + Math.cos(v) * r, q.y + Math.sin(v) * r - 8 * f, 3.6 * Math.sin(clamp(f * 1.2) * Math.PI), I(95, 0.9), v); }
  } },
  /* 框面是一汪水：涟漪荡到边上弹回来，溅起几颗水珠 */
  water: { ms: 900, for: 520, move: [{ scale: '1 1' }, { scale: '1.012 .965', offset: 0.22 }, { scale: '.994 1.018', offset: 0.52 }, { scale: '1 1' }], draw(c, f, t, q) {
    const { b, I } = q; c.save(); boxed(c, b); c.clip(); c.fillStyle = `hsl(${I.h} 80% 62% / ${0.13 * (1 - f)})`; c.fillRect(b.x, b.y, b.w, b.h);
    for (let i = 0; i < 4; i++) { const k = clamp((t - i * 0.1) / 0.72); if (!k) continue; const r = 4 + Math.max(60, Math.min(190, b.w * 0.8)) * out(k), a = (1 - k) * (1 - i * 0.18); for (const [d, l, w] of [[-1.6, 30, 2.2], [0, 96, 1.5]] as const) { c.beginPath(); c.ellipse(q.x, q.y, r + d, (r + d) * 0.72, 0, 0, TAU); c.lineWidth = w; c.strokeStyle = `hsl(${I.h} 85% ${l}% / ${(l > 50 ? 0.85 : 0.35) * a})`; c.stroke(); } } c.restore();
    for (let i = 0; i < 8; i++) { const k = t / (0.55 + 0.3 * dice(i, q.n)); if (k > 1) continue; const vx = (dice(i, 2 + q.n) - 0.5) * 130, vy = -110 - 90 * dice(i, 4); bead(c, q.x + vx * t, q.y + vy * t + 330 * t * t, (1.6 + 2.8 * dice(i, 6)) * (1 - into(k)), I, 1, 1.12); }
  } },
  /* 指头底下结霜，霜花顺着框边长开，一会儿就化 */
  ice: { ms: 1150, for: 200, move: [{ scale: '1' }, { scale: '.985' }, { scale: '1' }], draw(c, f, _t, q) {
    const { b, I } = q, k = ss(0, 0.42, f), a = 1 - ss(0.62, 1, f), u0 = nearRim(b, q.x, q.y); c.save(); boxed(c, b); c.clip(); const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 74 * k + 1); g.addColorStop(0, `hsl(${I.h} 60% 94% / ${0.42 * a})`); g.addColorStop(0.7, `hsl(${I.h} 60% 88% / ${0.15 * a})`); g.addColorStop(1, `hsl(${I.h} 60% 88% / 0)`); c.fillStyle = g; c.fillRect(b.x, b.y, b.w, b.h);
    for (let i = 0; i < 6; i++) needle(c, q.x, q.y, 20 + 13 * dice(i, q.n), (i / 6) * TAU + 0.26 + q.n, k * 1.1, I, a, i + q.n); c.restore();
    for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, d = Math.floor(i / 2) * 0.03, p = rim(b, u0 + s * d), lean = Math.atan2(-p[3], -p[2]) + s * (0.7 + 0.5 * dice(i, q.n)); needle(c, p[0], p[1], 11 + 13 * dice(i, 7 + q.n), lean, clamp((f - 0.06 - d * 1.6) / 0.3), I, a, i); }
    if (f > 0.6) for (let i = 0; i < 4; i++) { const p = rim(b, 0.55 + 0.4 * dice(i, q.n)), y = into((f - 0.6) / 0.4); bead(c, p[0], b.y + b.h + 22 * y, 2.2 * (1 - y * 0.5), I, 1 - y, 1.3); }
  } },
  /* 从手指那儿点着，火顺着上沿舔开，底下留一道烧红的边 */
  fire: { ms: 880, for: 300, move: [{ translate: '0 0' }, { translate: '0 2px', offset: 0.25 }, { translate: '0 -1px', offset: 0.6 }, { translate: '0 0' }], draw(c, f, t, q) {
    const { b } = q, X = clamp(q.x, b.x + 8, b.x + b.w - 8), wide = Math.min(b.w / 2 + 20, 24 + 150 * out(f / 0.5)), a = 1 - ss(0.55, 1, f); c.save(); boxed(c, b); c.clip(); const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, wide); g.addColorStop(0, `rgb(255 170 70 / ${0.5 * a})`); g.addColorStop(0.55, `rgb(236 74 16 / ${0.24 * a})`); g.addColorStop(1, 'rgb(160 24 4 / 0)'); c.fillStyle = g; c.fillRect(b.x, b.y, b.w, b.h); c.restore();
    const e = c.createLinearGradient(X - wide, 0, X + wide, 0); e.addColorStop(0, 'rgb(255 80 20 / 0)'); e.addColorStop(0.5, `rgb(255 214 130 / ${a})`); e.addColorStop(1, 'rgb(255 80 20 / 0)'); boxed(c, b); c.lineWidth = 1.8; c.strokeStyle = e; c.stroke();
    const hot = ss(0, 0.16, f) * (1 - ss(0.4, 0.86, f)); for (let i = 0; i < 9; i++) { const x = X + (i - 4) * Math.min(13, wide / 5) + 4 * dice(i, q.n); if (x < b.x + 4 || x > b.x + b.w - 4) continue; const h = (13 + 17 * dice(i, 3 + q.n)) * hot * (1 - Math.abs(i - 4) / 6) * (0.75 + 0.35 * Math.sin(t * 26 + i * 2.4)); tongue(c, x, b.y + 1.5, 10 + 3 * dice(i, 5), h, 4 * Math.sin(t * 13 + i), 0.95); }
    for (let i = 0; i < 16; i++) { const k = (t - 0.03 * dice(i, 1)) / (0.5 + 0.38 * dice(i, 2)); if (k < 0 || k > 1) continue; ember(c, X + (dice(i, 3 + q.n) - 0.5) * wide * 1.1 + 7 * Math.sin(t * 9 + i), b.y + 3 - (32 + 46 * dice(i, 4)) * out(k), 1 + 1.2 * dice(i, 6), 1 - k); }
  } },
  /* 四个角“咔”地卡紧，一道扫描线带着代码从左跑到右 */
  metal: { ms: 720, for: 240, move: [{ scale: '1' }, { scale: '.972' }, { scale: '1.008' }, { scale: '1' }], draw(c, f, t, q) {
    const { b, I } = q, k = pop(f / 0.26), o = 12 * (1 - k), a = ss(0, 0.08, f) * (1 - ss(0.66, 1, f)), l = Math.min(13, b.h * 0.34); c.strokeStyle = I(88, a); c.lineWidth = 2.2; c.lineCap = 'butt';
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = b.x - 4 - o + sx * (b.w + 8 + 2 * o), y = b.y - 4 - o + sy * (b.h + 8 + 2 * o), dx = sx ? -1 : 1, dy = sy ? -1 : 1; c.beginPath(); c.moveTo(x + dx * l, y); c.lineTo(x, y); c.lineTo(x, y + dy * l); c.stroke(); }
    const X = b.x + b.w * ss(0.14, 0.62, f); if (f > 0.12 && f < 0.7) { c.save(); boxed(c, b); c.clip(); const g = c.createLinearGradient(X - 58, 0, X, 0); g.addColorStop(0, I(80, 0)); g.addColorStop(1, I(84, 0.32)); c.fillStyle = g; c.fillRect(X - 58, b.y, 58, b.h); c.fillStyle = I(97, 0.95); c.fillRect(X - 1, b.y, 1.6, b.h); const rows = Math.max(1, Math.floor(b.h / 12)); for (let i = 0; i < 6; i++) for (let j = 0; j < rows; j++) type(c, GLYPH[Math.floor(dice(i + Math.floor(t * 24), j + q.n) * GLYPH.length)], X - 8 - i * 9, b.y + (j + 0.5) * (b.h / rows), 9.5, I(92, 0.85 * (1 - i / 6)), 'center'); c.restore(); }
    if (f > 0.24) for (let i = 0; i < 10; i++) { const s = i % 4, x = b.x - 4 + (s % 2) * (b.w + 8), y = b.y - 4 + (s > 1 ? 1 : 0) * (b.h + 8), r = (f - 0.24) * 46 * (0.4 + dice(i, q.n)), v = Math.atan2(s > 1 ? 1 : -1, s % 2 ? 1 : -1) + (dice(i, 8) - 0.5) * 1.7; line(c, [[x + Math.cos(v) * r * 0.6, y + Math.sin(v) * r * 0.6], [x + Math.cos(v) * r, y + Math.sin(v) * r]], 1.1, `hsl(42 95% 74% / ${clamp(1 - (f - 0.24) * 2.6)})`); }
  } },
  /* 一拳砸进框里：从手指那儿裂开，沉下去一截，边上掉碎渣 */
  earth: { ms: 980, for: 340, move: [{ translate: '0 0', scale: '1', easing: 'cubic-bezier(.1,.8,.3,1)' }, { translate: '0 4.5px', scale: '1 .97', offset: 0.16 }, { translate: '0 -2px', scale: '1', offset: 0.5 }, { translate: '0 0', scale: '1' }], draw(c, f, t, q) {
    const { b, I } = q, k = out(f / 0.2), a = 1 - ss(0.6, 1, f); c.save(); boxed(c, b); c.clip(); for (let i = 0; i < 7; i++) { let v = (i / 7) * TAU + dice(i, q.n) * 0.7, x = q.x, y = q.y; const L: P2[] = [[x, y]], far = 26 + 62 * dice(i, 3 + q.n); for (let j = 0; j < 6; j++) { v += (dice(i * 7 + j, q.n) - 0.5) * 1.25; x += Math.cos(v) * far * k / 6; y += Math.sin(v) * far * k / 6; L.push([x, y]); } line(c, L.map((p) => [p[0] + 0.8, p[1] + 1]), 2.6 - i * 0.12, `rgb(255 226 188 / ${(I.dark ? 0.72 : 0.3) * a})`); line(c, L, 2 - i * 0.14, I.dark ? `rgb(12 7 3 / ${0.9 * a})` : `rgb(74 48 26 / ${0.85 * a})`); } c.restore();
    for (let i = 0; i < 7; i++) puff(c, b.x + b.w * ((i + 0.5) / 7) + 8 * (dice(i, q.n) - 0.5), b.y + b.h + 2 + 5 * f, 9 + 20 * out(f) * (0.6 + 0.5 * dice(i, 4)), 0.42 * (1 - f) * ss(0.02, 0.1, f));
    for (let i = 0; i < 9; i++) { const x0 = b.x + b.w * dice(i, 11 + q.n), vx = (dice(i, 12) - 0.5) * 80, vy = -60 - 70 * dice(i, 13); pebble(c, x0 + vx * t, b.y + b.h - 3 + vy * t + 380 * t * t, 1.8 + 2.5 * dice(i, 14), t * 9 * (dice(i, 15) - 0.5) * 2, i, 1 - ss(0.5, 0.95, f)); }
  } },
  /* 一阵风贴着框掠过去，把框吹得一晃，捎走一根羽毛 */
  wind: { ms: 900, for: 620, move: [{ translate: '0 0', rotate: '0deg' }, { translate: '4px -1px', rotate: '.7deg', offset: 0.28 }, { translate: '-1.6px 0', rotate: '-.3deg', offset: 0.62 }, { translate: '0 0', rotate: '0deg' }], draw(c, f, t, q) {
    const { b, I } = q, k = ss(0, 0.6, f); for (let i = 0; i < 5; i++) { const y0 = b.y + b.h * (0.02 + 0.24 * i), X = b.x - 34 + (b.w + 90) * clamp(k * 1.25 - i * 0.06), long = 74 + 46 * dice(i, q.n), a = Math.sin(clamp(f * 1.35 - i * 0.05) * Math.PI) * (0.85 - i * 0.1); if (a <= 0) continue; const L: P2[] = []; for (let j = 0; j <= 12; j++) { const u = j / 12; L.push([X - long * (1 - u), y0 + Math.sin((X - long * (1 - u)) * 0.03 + i * 1.7) * 5]); }
      for (let j = 0; j < 12; j++) line(c, [L[j], L[j + 1]], 0.4 + 2.1 * Math.sin((j / 12) * Math.PI), I(94, a * (j / 12))); if (i === 1) { const e = L[12]; c.beginPath(); c.arc(e[0], e[1] - 7, 7, Math.PI / 2, Math.PI / 2 - 4.4 * ss(0.2, 0.7, f), true); c.lineWidth = 1.8; c.strokeStyle = I(94, a); c.stroke(); } }
    const u = out(f), fx = q.x + (b.x + b.w + 26 - q.x) * u, fy = q.y - 30 * Math.sin(u * 2.6) - 6 * u; plume(c, fx, fy, 11, -0.5 + 1.5 * Math.sin(t * 5), 1 - ss(0.72, 1, f), q.n % 2 === 1);
  } },
  /* 底下两角冒出藤来，顺着框边爬，叶子一片片打开，末了开一朵花 */
  grass: { ms: 1350, for: 420, move: [{ scale: '1' }, { scale: '.975 1.02', offset: 0.3 }, { scale: '1.01 .99', offset: 0.65 }, { scale: '1' }], draw(c, f, t, q) {
    const { b, I } = q, k = ss(0, 0.42, f) * (1 - ss(0.74, 1, f)); if (k <= 0.004) return; const u0 = nearRim(b, q.x, b.y + b.h); for (const s of [-1, 1]) { const L: P2[] = [], N = 24, far = Math.min(0.26, 120 / (b.w + b.h)) * k * (s > 0 ? 1 : 0.8); for (let i = 0; i <= N; i++) { const p = rim(b, u0 + s * far * (i / N)), o = 1.5 + 2.6 * Math.sin(i * 0.9 + s); L.push([p[0] + p[2] * o, p[1] + p[3] * o]); }
      for (let i = 0; i < N; i++) line(c, [L[i], L[i + 1]], 2.6 * (1 - i / N) + 0.7, `hsl(${I.h - 26} 42% ${I.dark ? 40 : 32}%)`); for (let i = 3; i < N; i += 3) { const p = L[i], d = L[i + 1], v = Math.atan2(d[1] - p[1], d[0] - p[0]), g = clamp(k * 1.7 - i / N); leaf(c, p[0], p[1], (6 + 5 * dice(i, q.n)) * pop(g), v + (i % 2 ? 1 : -1) * (0.9 + 0.12 * Math.sin(t * 6 + i)), I, 1, dice(i, 3)); }
      if (s > 0) bloom(c, L[N][0], L[N][1], 8, t * 0.5, pop(clamp((f - 0.36) / 0.2)) * (1 - ss(0.78, 0.95, f))); }
  } },
  /* 手指底下裂开一道缝，框上的碎屑被吸进去，合上 */
  void: { ms: 880, for: 360, move: [{ scale: '1' }, { scale: '.982', offset: 0.35 }, { scale: '1.012', offset: 0.75 }, { scale: '1' }], draw(c, f, t, q) {
    const { b, I } = q, k = pop(f / 0.24) * (1 - ss(0.62, 0.86, f)), tilt = -1.05 + 0.3 * (dice(q.n, 2) - 0.5); glow(c, q.x, q.y, 52 * k, I, 0.42, 58);
    for (let i = 0; i < 16; i++) { const g = clamp((f - 0.1 - 0.16 * dice(i, 1)) / 0.5); if (!g || g >= 1) continue; const p = rim(b, dice(i, 2 + q.n)), e = into(g), sw = 0.9 * g, x = mix(p[0], q.x, e), y = mix(p[1], q.y, e), dx = x - q.x, dy = y - q.y; c.save(); c.translate(q.x + dx * Math.cos(sw) - dy * Math.sin(sw), q.y + dx * Math.sin(sw) + dy * Math.cos(sw)); c.rotate(t * 8 + i); const r = (2 + 3.4 * dice(i, 4)) * (1 - e * 0.7); c.fillStyle = I(i % 3 ? 74 : 92, 0.9); c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * 0.7, r * 0.7); c.lineTo(-r * 0.4, -r * 0.9); c.fill(); c.restore(); }
    slit(c, q.x, q.y, Math.max(0, 66 * k), Math.max(0, 15 * k), tilt, I, 1, q.n); if (f > 0.8) { const e = (f - 0.8) / 0.2; line(c, [[q.x - Math.cos(tilt) * 34 * (1 - e), q.y - Math.sin(tilt) * 34 * (1 - e)], [q.x + Math.cos(tilt) * 34 * (1 - e), q.y + Math.sin(tilt) * 34 * (1 - e)]], 1.6, I(97, 1 - e)); }
  } },
};
