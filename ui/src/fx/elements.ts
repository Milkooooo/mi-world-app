// 元素与星辰：电、光、暗、金、草、水、火、风、土、冰，以及各种宇宙级的招式。
// 每一招两个样子：idle 是平时淡淡地飘着，hit 是放出来那一下（q 从 0 到 1）。
import { hump, inn, io, mod, out, seg, TAU, back, clamp, type Brush, type Pt } from './kit';
import { serpent, tail, wings } from './figures';
import { skyOf } from './stars';
import type { Draw } from './moves';

const { cos, sin, PI, floor, max, min } = Math;

/** 六角雪花：g 是长到多大 */
export function flake(b: Brush, x: number, y: number, r: number, rot: number, a: number, g = 1, w = 0.9) {
  const c = b.g; c.beginPath();
  for (let i = 0; i < 6; i++) {
    const q = rot + (i / 6) * TAU, X = cos(q), Y = sin(q); c.moveTo(x, y); c.lineTo(x + X * r * g, y + Y * r * g);
    for (const [f, l] of [[0.42, 0.3], [0.68, 0.22]] as Pt[]) if (g > f) { const e = min(1, (g - f) * 3) * l * r; for (const s of [-1, 1]) { c.moveTo(x + X * r * f, y + Y * r * f); c.lineTo(x + X * r * f + cos(q + s * 0.95) * e, y + Y * r * f + sin(q + s * 0.95) * e); } }
  }
  b.neon(w * b.z, a);
}
/** 一排起伏的水面 */
export function waves(b: Brush, y: number, amp: number, a: number, n = 3, dh = 0) {
  const g = b.g;
  for (let k = 0; k < n; k++) {
    g.beginPath(); g.moveTo(0, b.h);
    for (let i = 0; i <= 24; i++) { const x = (i / 24) * b.w; g.lineTo(x, y + k * amp * 0.8 + sin(i * 0.52 + b.t * (1.1 + k * 0.3) + k * 2) * amp + sin(i * 0.23 - b.t * 0.8 + k) * amp * 0.7); }
    g.lineTo(b.w, b.h); g.closePath(); b.fill(48, a * 0.16, dh + k * 10);
    g.beginPath(); for (let i = 0; i <= 24; i++) { const x = (i / 24) * b.w, Y = y + k * amp * 0.8 + sin(i * 0.52 + b.t * (1.1 + k * 0.3) + k * 2) * amp + sin(i * 0.23 - b.t * 0.8 + k) * amp * 0.7; if (i) g.lineTo(x, Y); else g.moveTo(x, Y); } b.ink(1.1 * b.z, 82, a * (0.8 - k * 0.2), dh + k * 10);
  }
}
/** 从底下往上窜的火苗 */
export function flames(b: Brush, y: number, h: number, a: number, n = 9, dh = 0) {
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = f * b.w, k = 0.6 + 0.4 * sin(b.t * (5 + b.r(i, 1) * 4) + i * 2), s = h * (0.5 + b.r(i, 2) * 0.7) * k; b.shape('flame', x + sin(b.t * 3 + i) * h * 0.08, y - s * 0.7, s, sin(b.t * 2.4 + i) * 0.12, 56, a * 0.35, dh + b.r(i, 3) * 26, 0.72); b.shape('flame', x, y - s * 0.45, s * 0.55, 0, 74, a * 0.45, dh + 24, 0.7); }
}
/** 地面裂开的纹 */
export function cracks(b: Brush, x: number, y: number, r: number, q: number, a: number, n = 7, sq = 1) {
  const g = b.g; g.beginPath();
  for (let i = 0; i < n; i++) { let q0 = (i / n + b.r(i, 71) * 0.09) * TAU, px = x, py = y; g.moveTo(px, py); for (let k = 0; k < 6 * q; k++) { q0 += (b.r(i * 9 + k, 72) - 0.5) * 1.1; const l = (r / 6) * (0.6 + b.r(i * 9 + k, 73) * 0.8); px += cos(q0) * l; py += sin(q0) * l * sq; g.lineTo(px, py); if (b.r(i * 9 + k, 74) > 0.62) { g.lineTo(px + cos(q0 + 0.9) * l * 0.7, py + sin(q0 + 0.9) * l * 0.7 * sq); g.moveTo(px, py); } } }
  b.neon(1 * b.z, a);
}
/** 圆阵：几圈刻度和多边形 */
export function seal(b: Brush, x: number, y: number, r: number, q: number, a: number, sides = 6, sq = 1, turn = 0.3) {
  if (q <= 0) return;
  b.arc(x, y, r, -PI / 2, -PI / 2 + TAU * q, sq).neon(1.1 * b.z, a);
  b.arc(x, y, r * 0.84, PI / 2, PI / 2 + TAU * q, sq).ink(0.8 * b.z, 78, a * 0.7);
  const P: Pt[] = [], t = b.t * turn;
  for (let i = 0; i < sides; i++) { const q1 = t + (i / sides) * TAU; P.push([x + cos(q1) * r * 0.84, y + sin(q1) * r * 0.84 * sq]); }
  if (sides >= 5) { const s = sides === 5 ? 2 : sides === 8 ? 3 : 2, g = b.g; g.beginPath(); for (let i = 0; i < sides; i++) { g.moveTo(...P[i]); g.lineTo(...P[(i + s) % sides]); } b.ink(0.8 * b.z, 74, a * q * 0.8); } else b.line(P, true).ink(0.8 * b.z, 74, a * q * 0.8);
  const g = b.g; g.beginPath(); for (let i = 0; i < 48 * q; i++) { const q1 = -t * 0.6 + (i / 48) * TAU, k = i % 4 ? 0.95 : 0.9; g.moveTo(x + cos(q1) * r * k, y + sin(q1) * r * k * sq); g.lineTo(x + cos(q1) * r, y + sin(q1) * r * sq); } b.ink(0.7 * b.z, 80, a * 0.7);
}

export const ELEMENTS: Record<string, Draw> = {
  bolt: {
    idle(b) {
      for (let i = 0; i < 2; i++) {
        const c = b.t * 0.95 + i * 0.47, s = floor(c), f = mod(c), v = f < 0.34 ? (1 - f / 0.34) * (mod(f * 20) > 0.35 ? 1 : 0.3) : 0.0, a = b.r(s, i) * TAU, x = b.cx + cos(a) * b.R * 1.25, y = b.cy + sin(a) * b.R * 1.15;
        if (v > 0.02) { b.line(b.bolt(b.cx + cos(a) * b.R * 0.15, b.cy + sin(a) * b.R * 0.15, x, y, s * 7 + i)).neon(1.1 * b.z, v); b.glow(x, y, b.R * 0.3, v * 0.8); }
      }
      b.glow(b.cx, b.cy, b.R * 0.75, 0.16 + 0.06 * sin(b.t * 7)); b.drift('spark', 9, { v: [2, -7], size: [1.4, 3.4], tw: 1, l: 84 });
    },
    hit(b, q) {
      const k = floor(q * 24);
      if (q < 0.62) for (let i = 0; i < 5; i++) { const x = b.w * (0.1 + b.r(k, i) * 0.8), p = b.bolt(x, -10, b.cx + (b.r(k, i + 9) - 0.5) * b.R, b.cy + b.R * 0.2, k * 11 + i, 0.2, 5); b.line(p).neon((i ? 1.2 : 2.4) * b.z, (i ? 0.7 : 1) * (1 - q * 0.6)); const m = p[floor(p.length * 0.45)]; if (m) b.line(b.bolt(m[0], m[1], m[0] + (b.r(k, i + 20) - 0.5) * b.w * 0.7, m[1] + b.h * 0.18, k * 13 + i, 0.25, 3)).neon(0.8 * b.z, 0.55); }
      b.glow(b.cx, b.cy, b.R * (1.2 + q), (1 - q) * 0.9, 70); b.shock(seg(q, 0.05, 0.7), b.R * 2.5, 4); b.shock(seg(q, 0.2, 0.9), b.R * 2.9, 2, 40);
      for (let i = 0; i < 9; i++) { const v = hump(q, 0.3, 0.5, 1), a = (i / 9) * TAU + b.r(k, 40) * 0.4; if (v > 0) b.line(b.bolt(b.cx, b.cy, b.cx + cos(a) * b.R * 1.9 * out(q), b.cy + sin(a) * b.R * 1.9 * out(q), k * 5 + i, 0.16)).neon(b.z, v * 0.8); }
      b.boom(q, 34, b.R * 2.3, 'spark', 5); b.flash(q, 0, 0.16); b.flash(q, 0.22, 0.1);
    },
  },
  light: {
    idle(b) { b.glow(b.cx, b.cy, b.R * 1.15, 0.24 + 0.05 * sin(b.t * 1.3), 74); b.glow(b.cx, b.cy, b.R * 0.34, 0.8, 90); b.rays(0.62, 18, b.R * 0.24, b.R * 1.4, 0.55, 0.5, 0, b.t * 0.12); b.arc(b.cx, b.cy, b.R * 0.62, b.t * 0.4, b.t * 0.4 + 4.4, 0.32, -0.4).ink(0.8 * b.z, 82, 0.5); b.drift('glow', 12, { v: [0, -9], size: [1, 2.6], l: 84, tw: 0.8 }); },
    hit(b, q) {
      const g = out(seg(q, 0, 0.35)), v = 1 - inn(q); b.glow(b.cx, b.cy, b.R * 3 * g, v, 78); b.glow(b.cx, b.cy, b.R * 1.1 * g, v, 96); b.rays(q, 40, b.R * 0.4, b.R * 4, 1.7, v, 0, q * 0.5); b.rays(seg(q, 0.12, 1), 26, b.R * 0.3, b.R * 3.2, 0.9, v, 160, -q * 0.7);
      for (const [y, l] of [[0, 2.6], [-0.2, 1.4], [0.26, 1]] as Pt[]) { b.g.beginPath(); b.g.moveTo(b.cx - b.R * l * g, b.cy + b.R * y); b.g.lineTo(b.cx + b.R * l * g, b.cy + b.R * y); b.neon(1.6 * b.z, v * 0.8, y * 90); }
      b.shock(seg(q, 0.12, 0.8), b.R * 3, 5); b.shock(seg(q, 0.3, 1), b.R * 3.4, 2.4, 170); b.boom(q, 40, b.R * 2.8, 'glow', 4); b.flash(q, 0.05, 0.34, 97);
    },
  },
  void: {
    idle(b) {
      hole(b, b.cx, b.cy, b.R * 0.36, 0.95);
      for (let i = 0; i < b.n(20); i++) { const k = mod(b.t * 0.11 + b.r(i, 1)), a = b.r(i, 2) * TAU + k * 7, r = b.R * (1.75 * (1 - k) + 0.36), v = min(1, k * 4, (1 - k) * 5); b.glow(b.cx + cos(a) * r, b.cy + sin(a) * r * 0.5, 2.6 * b.z, v * 0.8, 74, b.r(i, 3) * 60); }
    },
    hit(b, q) {
      const g = back(seg(q, 0, 0.3)) * (1 - inn(seg(q, 0.62, 0.78))), n = 46, v = 1 - seg(q, 0.7, 0.86);
      for (let i = 0; i < n; i++) { const k = mod(q * 1.9 + b.r(i, 1)), a0 = b.r(i, 2) * TAU + k * 5.4, r = b.R * (3.1 * (1 - k) ** 1.5 + 0.4), a1 = a0 - 0.34 * (1 - k * 0.5), r1 = r * 1.16, P: Pt[] = []; for (let j = 0; j <= 5; j++) { const f = j / 5; P.push([b.cx + cos(a0 + (a1 - a0) * f) * (r + (r1 - r) * f), b.cy + sin(a0 + (a1 - a0) * f) * (r + (r1 - r) * f) * 0.72]); } b.line(P).neon(1.1 * b.z, v * min(1, k * 3) * 0.7, b.r(i, 3) * 70 - 20); }
      hole(b, b.cx, b.cy, b.R * 0.95 * g, v);
      for (let i = 0; i < 7; i++) { const e = seg(q, 0.02 + i * 0.05, 0.6 + i * 0.05); if (e > 0 && e < 1) b.arc(b.cx, b.cy, b.R * (2.6 - e * 2.2), 0, TAU, 0.72, e).ink(1.2 * b.z, 70, hump(e, 0, 0.3, 1) * 0.55, i * 12); }
      const e = seg(q, 0.72, 1); b.shock(e, b.R * 3.4, 6); b.shock(seg(q, 0.76, 1), b.R * 2.4, 3, 50); b.boom(e, 46, b.R * 2.9, 'glow', 4, 20); b.flash(q, 0.72, 0.2, 86);
    },
  },
  metal: {
    idle(b) {
      for (let i = 0; i < 9; i++) { const a = b.t * 0.32 + (i / 9) * TAU, d = sin(a), x = b.cx + cos(a) * b.R * 1.05, y = b.cy + d * b.R * 0.42, s = b.R * (0.13 + b.r(i, 1) * 0.1) * (0.8 + d * 0.3), gl = max(0, sin(b.t * 1.7 + i * 2.3)) ** 12; b.shape('shard', x, y, s, a * 0.6 + i, 62 + d * 14, 0.55 + d * 0.25, 0); b.shape('shard', x, y, s, a * 0.6 + i, 92, 0.6, 0, 1, 0.7 * b.z); if (gl > 0.05) b.shape('spark', x, y - s * 0.4, s * 1.1 * gl, 0, 96, gl); }
      const e = mod(b.t * 0.22); b.g.save(); b.beam(b.w * (e * 1.6 - 0.3), -4, 0.42, b.h * 1.3, 4 * b.z, 9 * b.z, 0.17 * hump(e, 0, 0.5, 1), 86, 160); b.g.restore();
    },
    hit(b, q) {
      const n = 26, c = b.g;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.12, on = out(seg(q, (i / n) * 0.16, 0.16 + (i / n) * 0.16)), go = inn(seg(q, 0.36, 0.66)), r = b.R * (0.9 + go * 3.4), v = on * (1 - seg(q, 0.55, 0.72)), x = b.cx + cos(a) * r, y = b.cy + sin(a) * r; if (v > 0.02) { b.shape('shard', x, y, b.R * 0.24 * on, a + PI / 2, 66, v * 0.7); b.shape('shard', x, y, b.R * 0.24 * on, a + PI / 2, 95, v, 0, 1, b.z); if (go > 0) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - cos(a) * b.R * go, y - sin(a) * b.R * go); b.neon(b.z, v * 0.6); } } }
      for (let i = 0; i < 3; i++) { const e = out(seg(q, 0.42 + i * 0.07, 0.62 + i * 0.07)), v = 1 - seg(q, 0.62 + i * 0.07, 0.96), o = (i - 1) * b.R * 0.5; if (e > 0) { const x0 = b.cx + b.R * 1.3 + o, y0 = b.cy - b.R * 1.6 + o * 0.4, x1 = b.cx - b.R * 1.3 + o, y1 = b.cy + b.R * 1.5 + o * 0.4; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(b.cx + o + b.R * 0.3, b.cy + o * 0.4 - b.R * 0.1, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); b.neon(3.4 * b.z * v + 0.2, v); } }
      b.boom(seg(q, 0.44, 1), 40, b.R * 2.3, 'spark', 5, 0, 0.5); b.shock(seg(q, 0.44, 0.9), b.R * 2.4, 3, 160); b.flash(q, 0.44, 0.14, 96);
    },
  },
  grass: {
    idle(b) { for (let i = 0; i < 3; i++) vine(b, b.cx + b.R * (0.9 - i * 0.75), b.h + 4, -1.75 + i * 0.22, b.R * (1.9 - i * 0.35), 1, 0.65, i); b.glow(b.cx, b.cy + b.R * 0.5, b.R, 0.16); b.drift('leaf', 7, { v: [7, 9], sway: 14, size: [2.6, 5], dh: 50, a: 0.75 }); b.drift('glow', 6, { v: [0, -8], size: [1, 2], l: 80, tw: 1 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.72, 1);
      for (let i = 0; i < 9; i++) vine(b, b.w * (0.06 + i * 0.11), b.h + 8, -PI / 2 + (4 - i) * 0.09, b.h * (0.5 + b.r(i, 1) * 0.36), out(seg(q, i * 0.02, 0.5 + i * 0.02)), v, i, 1.7);
      for (let i = 0; i < 7; i++) bloom(b, b.cx + (b.r(i, 2) - 0.5) * b.w * 0.8, b.cy + (b.r(i, 3) - 0.4) * b.R * 2.4, b.R * (0.15 + b.r(i, 4) * 0.13), back(seg(q, 0.3 + i * 0.05, 0.55 + i * 0.05)), v, 150 + b.r(i, 5) * 80);
      b.glow(b.cx, b.cy, b.R * 1.7, hump(q, 0.1, 0.5, 1) * 0.7, 70); b.boom(seg(q, 0.3, 1), 34, b.R * 2.5, 'leaf', 7, 0, 0.35);
      for (let i = 0; i < 9; i++) { const e = seg(q, 0.35 + b.r(i, 6) * 0.25, 1); if (e > 0 && e < 1) b.shape('plus', b.cx + (b.r(i, 7) - 0.5) * b.R * 2.3, b.cy + b.R * (0.9 - e * 1.7), 6 * b.z * (1 - e * 0.4), 0, 86, hump(e, 0, 0.25, 1)); }
      b.shock(seg(q, 0.3, 0.85), b.R * 2.4, 3);
    },
  },
  water: {
    idle(b) { waves(b, b.h - 11 * b.z, 3.6 * b.z, 0.8, 3); for (let i = 0; i < 3; i++) { const e = mod(b.t * 0.28 + i / 3); b.arc(b.cx, b.cy + b.R * 0.2, b.R * (0.2 + e), 0, TAU, 0.34).ink(b.z, 80, hump(e, 0, 0.2, 1) * 0.6); } b.drift((x, y, s, _i, a) => { b.arc(x, y, s).ink(0.8 * b.z, 82, a * 0.8); b.arc(x - s * 0.3, y - s * 0.3, s * 0.22).fill(94, a); }, 9, { v: [0, -11], size: [1.6, 4.4], sway: 5 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.7, 1), up = out(seg(q, 0, 0.5)), g = b.g;
      for (let k = 0; k < 4; k++) { const P: Pt[] = []; for (let i = 0; i <= 60 * up; i++) { const f = i / 60, a = f * TAU * 2.4 + k * TAU / 4 + q * 6, r = b.R * (0.35 + f * 1.05); P.push([b.cx + cos(a) * r, b.h * 0.86 - f * b.h * 0.86 + sin(a) * r * 0.24]); } if (P.length > 1) b.line(P).neon((3.4 - k * 0.5) * b.z, v * (0.9 - k * 0.13), k * 9 - 14); }
      for (let i = 0; i < 7; i++) { const e = seg(q, i * 0.06, 0.55 + i * 0.06); if (e > 0 && e < 1) b.arc(b.cx, b.h * (0.84 - i * 0.1), b.R * (0.4 + out(e) * 1.4), 0, TAU, 0.22).neon(1.4 * b.z * (1 - e) + 0.2, 1 - e); }
      waves(b, b.h * (1.02 - 0.26 * hump(q, 0.1, 0.55, 1.1)), 13 * b.z, v, 4);
      b.boom(seg(q, 0.32, 1), 44, b.R * 2.4, 'drop', 6, 0, 0.9); b.glow(b.cx, b.cy, b.R * 1.6, hump(q, 0, 0.4, 1) * 0.6); g.globalAlpha = 1; b.flash(q, 0.32, 0.16, 90);
    },
  },
  fire: {
    idle(b) { flames(b, b.h + 4 * b.z, 15 * b.z, 0.85, b.n(10)); b.glow(b.cx, b.cy + b.R * 0.4, b.R * 1.1, 0.26 + 0.07 * sin(b.t * 6), 56); flameAt(b, b.cx, b.cy + b.R * 0.35, b.R * 0.62, 0.8); b.drift('glow', 13, { v: [3, -24], sway: 9, size: [0.8, 2.2], l: 72, dh: 36, tw: 0.8 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.66, 1), e = out(seg(q, 0, 0.5)); flames(b, b.h + 6, b.h * 0.3 * hump(q, 0, 0.42, 1.05), v * 0.9, 11);
      for (let k = 0; k < 3; k++) { const P: Pt[] = []; for (let i = 0; i <= 50 * e; i++) { const f = i / 50, a = f * TAU * 2 + k * TAU / 3 + q * 8, r = b.R * (1.25 - f * 0.8); P.push([b.cx + cos(a) * r, b.cy + b.R * 1.5 - f * b.R * 3 + sin(a) * r * 0.3]); } if (P.length > 1) b.line(P).neon(4.5 * b.z, v * 0.8, k * 8 - 6, 52); }
      const x = seg(q, 0.34, 1); b.glow(b.cx, b.cy, b.R * (0.6 + out(x) * 2.2), v * 0.95, 60, 10); b.glow(b.cx, b.cy, b.R * (0.3 + out(x)), v * (1 - x), 84, 30); b.boom(x, 60, b.R * 2.8, 'glow', 5, 14, -0.7); b.boom(x, 22, b.R * 2.2, 'flame', 9, 10); b.shock(x, b.R * 2.7, 6, 14); b.flash(q, 0.34, 0.2, 84, 26);
    },
  },
  wind: {
    idle(b) { breeze(b, 5, 0.75); b.drift('feather', 6, { v: [20, 5], sway: 12, size: [3, 6.4], spin: 0.7, l: 88, a: 0.8 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.72, 1);
      for (let k = 0; k < 10; k++) { const a0 = q * 13 + k * 0.72, r = b.R * (0.3 + (k / 10) * 1.9) * out(seg(q, 0, 0.45)); b.arc(b.cx, b.cy + b.R * 1.3 - k * b.R * 0.28, r, a0, a0 + 2.5, 0.27).neon((1 + k * 0.16) * b.z, v * 0.75, k * 5); }
      for (let i = 0; i < 8; i++) { const e = seg(q, 0.22 + i * 0.05, 0.56 + i * 0.05); if (e > 0 && e < 1) { const dir = i % 2 ? 1 : -1, x = b.cx + dir * b.R * (e * 3.8 - 1.6), y = b.cy + (b.r(i, 1) - 0.5) * b.R * 2.6, r = b.R * 0.55; b.arc(x - dir * r * 0.5, y, r, dir > 0 ? -1.1 : PI - 1.1, dir > 0 ? 1.1 : PI + 1.1, 1, (b.r(i, 2) - 0.5) * 0.6).neon(3.6 * b.z * hump(e, 0, 0.4, 1) + 0.2, hump(e, 0, 0.3, 1)); } }
      b.boom(seg(q, 0.18, 1), 26, b.R * 2.8, 'feather', 9, 10); b.shock(seg(q, 0.25, 0.8), b.R * 2.7, 2.4, 0, 0.5);
    },
  },
  earth: {
    idle(b) { for (let i = 0; i < 8; i++) { const a = b.t * 0.16 + (i / 8) * TAU, x = b.cx + cos(a) * b.R * (0.75 + b.r(i, 1) * 0.5), y = b.cy + b.R * 0.15 + sin(a) * b.R * 0.34 + sin(b.t * 1.1 + i * 2) * b.R * 0.09; rock(b, x, y, b.R * (0.09 + b.r(i, 2) * 0.12), i + b.t * 0.2, 0.85); } b.arc(b.cx, b.cy + b.R * 0.86, b.R * 0.95, 0, TAU, 0.2).ink(b.z, 66, 0.4 + 0.15 * sin(b.t * 2)); b.drift('glow', 11, { v: [4, -5], size: [0.8, 2], l: 62, tw: 0.6 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.76, 1), y0 = b.h * 0.8, n = 13;
      cracks(b, b.cx, y0, b.w * 0.8, out(seg(q, 0, 0.3)), v, 11, 0.3);
      for (let i = 0; i < n; i++) { const d = Math.abs(i - (n - 1) / 2), e = back(seg(q, 0.1 + d * 0.035, 0.34 + d * 0.035)), h = b.h * (0.42 - d * 0.04) * (0.75 + b.r(i, 1) * 0.4) * e, x = b.cx + (i - (n - 1) / 2) * b.w * 0.083, w = b.w * 0.055, y = y0 + (i % 3) * 12, tp = x + (i - (n - 1) / 2) * 7; if (h < 1) continue; b.line([[x - w, y], [tp - w * 0.1, y - h], [x + w, y]], true); b.over(() => { b.fill(30, v * 0.9, 0, 34); }); b.line([[tp, y - h], [x + w * 0.15, y], [x + w, y]], true); b.fill(46, v * 0.5); b.line([[x - w, y], [tp, y - h], [x + w, y]]).neon(b.z, v * 0.75); }
      for (let i = 0; i < 16; i++) { const e = seg(q, 0.14 + b.r(i, 2) * 0.2, 1); if (e > 0 && e < 1) rock(b, b.cx + (b.r(i, 3) - 0.5) * b.w * 1.1, y0 - sin(e * PI) * b.h * (0.25 + b.r(i, 4) * 0.4), b.R * (0.05 + b.r(i, 5) * 0.1), i + e * 7, v); }
      b.shock(seg(q, 0.1, 0.6), b.w * 0.9, 5, 0, 0.26, b.cx, y0); b.smoke(b.cx, y0, b.R * 1.7, v * hump(q, 0.1, 0.4, 1) * 0.7, 46, 0, 30); b.boom(seg(q, 0.12, 1), 30, b.R * 2.4, 'glow', 3, 10, 0.4, b.cx, y0);
    },
  },
  ice: {
    idle(b) { flake(b, b.cx, b.cy, b.R * 0.82, b.t * 0.12, 0.55 + 0.12 * sin(b.t * 1.4)); b.glow(b.cx, b.cy, b.R, 0.14); b.drift((x, y, s, i, a) => (s > 3.6 ? flake(b, x, y, s * 1.2, b.t * 0.5 + i, a, 1, 0.5) : b.glow(x, y, s, a, 90)), 13, { v: [3, 12], sway: 9, size: [1.2, 5] }); frost(b, 0.5); },
    hit(b, q) {
      const v = 1 - seg(q, 0.6, 0.78), g = out(seg(q, 0, 0.5)); flake(b, b.cx, b.cy, b.R * 1.75, q * 0.35, v, g, 2.2); flake(b, b.cx, b.cy, b.R * 1.05, PI / 6 - q * 0.3, v * 0.7, g, 1.3); b.glow(b.cx, b.cy, b.R * 2.1 * g, v * 0.7, 74);
      for (let i = 0; i < 14; i++) { const e = back(seg(q, 0.06 + i * 0.02, 0.34 + i * 0.02)), up = i % 2, x = (i / 13) * b.w, h = b.h * (0.12 + b.r(i, 1) * 0.17) * e, y = up ? 0 : b.h, d = up ? 1 : -1; b.line([[x - 16 * b.z, y], [x + (b.r(i, 2) - 0.5) * 20, y + d * h], [x + 16 * b.z, y]]); b.fill(70, v * 0.2); b.neon(b.z, v * 0.75); }
      const x = seg(q, 0.58, 1); b.boom(x, 54, b.R * 2.8, 'shard', 10); b.boom(x, 40, b.R * 3, 'spark', 5); b.shock(x, b.R * 3, 4); b.flash(q, 0.58, 0.18, 96);
    },
  },

  /* ---------- 星辰与小宇宙 ---------- */
  cosmo: {
    idle(b) { aura(b, 0.55); b.drift('glow', 13, { v: [0, -17], size: [0.9, 2.4], l: 80, tw: 0.8 }); b.drift('spark', 4, { v: [0, -8], size: [2.4, 4.6], tw: 1, l: 90 }); },
    hit(b, q) { const v = 1 - seg(q, 0.7, 1); aura(b, v * hump(q, -0.3, 0.3, 1.2), 1 + out(q) * 0.9); b.rays(q, 36, b.R * 0.4, b.R * 3.5, 1.5, v); for (let i = 0; i < 3; i++) b.shock(seg(q, i * 0.12, 0.55 + i * 0.14), b.R * (2 + i * 0.6), 4 - i, i * 16); b.boom(q, 56, b.R * 3, 'glow', 4, 0, -0.5); b.boom(q, 24, b.R * 2.5, 'star', 6); b.flash(q, 0, 0.24, 92); },
  },
  needle: {
    idle(b) { for (let i = 0; i < 3; i++) { const c = b.t * 0.42 + i / 3, s = floor(c), f = mod(c), e = inn(seg(f, 0, 0.3)), y = b.cy + (b.r(s, i) - 0.5) * b.R * 1.6, x1 = b.cx + (b.r(s, i + 5) - 0.4) * b.R, x = b.w * 1.1 + (x1 - b.w * 1.1) * e, v = f < 0.3 ? 1 : 1 - seg(f, 0.3, 0.8); if (f < 0.34) { b.g.beginPath(); b.g.moveTo(x + b.R * 0.9, y - b.R * 0.22); b.g.lineTo(x, y); b.neon(1.2 * b.z, 0.9); } else { b.glow(x1, y, b.R * 0.24 * v, v * 0.9, 60); b.arc(x1, y, b.R * 0.4 * seg(f, 0.3, 0.8)).ink(b.z, 66, v * 0.7); } } b.glow(b.cx, b.cy, b.R * 0.9, 0.12); b.drift('glow', 8, { v: [0, -9], size: [0.8, 1.9], tw: 0.9 }); },
    hit(b, q) {
      // 十五针，一针一针钉在天蝎的十五颗星上；最后一针是心脏那颗
      const S = skyOf('Sco')!.stars, at = [0, 1, 2, 3, 5, 14, 6, 7, 8, 9, 10, 11, 12, 13, 4]; // 序号 14 是补的一颗，在蝎子的腰上
      for (let i = 0; i < 15; i++) { const last = i === 14, t0 = last ? 0.56 : i * 0.032, f = seg(q, t0, t0 + 0.09), s = S[at[i]] || { x: (S[5].x + S[6].x) / 2 + 0.05, y: (S[5].y + S[6].y) / 2 }, x = b.cx + s.x * b.R * 1.22, y = b.cy - b.R * 0.1 + s.y * b.R * 1.22, a = 0.5 + b.r(i, 1) * 0.7, L = b.R * 3; if (f <= 0) continue; const e = inn(f), hx = x + cos(-a) * L * (1 - e), hy = y + sin(-a) * L * (1 - e), v = last ? 1 - seg(q, 0.8, 1) : 1 - seg(q, 0.72, 0.95); if (f < 1) { b.g.beginPath(); b.g.moveTo(hx + cos(-a) * b.R * 0.8, hy + sin(-a) * b.R * 0.8); b.g.lineTo(hx, hy); b.neon((last ? 3.4 : 1.7) * b.z, 1); } else { b.glow(x, y, b.R * (last ? 0.75 : 0.22), v, 62); b.shape('spark', x, y, b.R * (last ? 0.5 : 0.12), 0, 95, v); b.shock(seg(q, t0 + 0.09, t0 + 0.24), b.R * (last ? 2.8 : 0.42), last ? 5 : 1.4, 0, 1, x, y); } }
      const x = seg(q, 0.65, 1); b.boom(x, 44, b.R * 2.6, 'spark', 5); b.rays(x, 24, b.R * 0.3, b.R * 3, 1.5, 1); b.flash(q, 0.65, 0.2, 70);
    },
  },
  galaxy: {
    idle(b) { spiral(b, b.cx, b.cy, b.R * 1.05, b.t * 0.22, 0.85); orb(b, b.cx - b.R * 0.95, b.cy - b.R * 0.42, b.R * 0.17, 0.85, 40); orb(b, b.cx + b.R * 0.9 + sin(b.t * 0.4) * 3, b.cy + b.R * 0.5, b.R * 0.11, 0.8, 160); b.drift('glow', 9, { v: [-3, 1], size: [0.7, 1.6], l: 88, tw: 1, dh: 80 }); },
    hit(b, q) {
      const a = 1 - seg(q, 0.36, 0.5), go = inn(seg(q, 0.05, 0.42));
      spiral(b, b.cx, b.cy, b.R * (1.3 + go), q * 5, a, 2);
      for (let i = 0; i < 7; i++) { const an = (i / 7) * TAU + q * 1.6, r = b.R * 1.9 * (1 - go), z = b.R * (0.16 + b.r(i, 1) * 0.2); if (a > 0) orb(b, b.cx + cos(an) * r, b.cy + sin(an) * r * 0.8, z * (1 - go * 0.4), a, [-26, 24, 60, 168, 190, 110, 0][i]); }
      const x = seg(q, 0.42, 1), v = 1 - inn(x);
      if (x > 0) { b.glow(b.cx, b.cy, b.R * 3.4 * out(x), v * 0.9, 70); b.glow(b.cx, b.cy, b.R * 1.5 * out(x), v, 95); b.rays(x, 54, b.R * 0.3, b.R * 4.4, 1.7, v); b.boom(x, 60, b.R * 3.2, 'glow', 5, 40); b.boom(x, 34, b.R * 2.7, 'shard', 11, 20); for (let i = 0; i < 3; i++) b.shock(seg(q, 0.42 + i * 0.08, 0.86 + i * 0.07), b.R * (2.8 + i * 0.4), 6 - i, i * 40, i === 1 ? 0.35 : 1); b.flash(q, 0.42, 0.26, 96); }
    },
  },
  rift: {
    idle(b) { grid(b, b.cx, b.cy, b.R * 1.35, b.t * 0.12, 0.6); b.over(() => { b.g.fillStyle = `rgba(8,4,22,${0.5 * b.k})`; b.arc(b.cx, b.cy, b.R * 0.3, 0, TAU, 0.72); b.g.fill(); }); b.arc(b.cx, b.cy, b.R * 0.32, 0, TAU, 0.72, sin(b.t) * 0.1).neon(b.z, 0.8, 40); b.drift('glow', 8, { v: [4, -4], size: [0.8, 1.8], dh: 90, tw: 1 }); },
    hit(b, q) {
      const o = io(seg(q, 0, 0.35)) * (1 - inn(seg(q, 0.72, 0.9))), v = min(1, o * 2);
      b.over(() => { b.g.fillStyle = `rgba(6,3,20,${0.75 * v * b.k})`; b.g.beginPath(); b.g.ellipse(b.cx, b.cy, b.R * 2.6 * o, b.R * 2.1 * o, 0.2, 0, TAU); b.g.fill(); });
      grid(b, b.cx, b.cy, b.R * 3.2 * o + 1, q * 1.6, v); b.arc(b.cx, b.cy, b.R * 2.6 * o, 0, TAU, 0.8, 0.2).neon(2.4 * b.z, v, 40);
      for (let i = 0; i < 9; i++) { const k = mod(q * 1.5 + b.r(i, 1)), a = b.r(i, 2) * TAU + k * 2, r = b.R * 2.3 * (1 - k); if (v > 0.3) orb(b, b.cx + cos(a) * r, b.cy + sin(a) * r * 0.8, b.R * 0.2 * (1 - k) + 1, v * min(1, k * 5), b.r(i, 3) * 300); }
      const x = seg(q, 0.82, 1); b.shock(x, b.R * 3, 4, 40); b.boom(x, 30, b.R * 2.6, 'spark', 5, 40); b.flash(q, 0.84, 0.14, 88);
    },
  },
  illusion: {
    idle(b) { for (let i = 0; i < 5; i++) { const e = mod(b.t * 0.14 + i / 5); b.arc(b.cx, b.cy, b.R * e * 1.4, 0, TAU, 0.6 + 0.2 * sin(b.t + i), sin(b.t * 0.4 + i) * 0.4).ink(1.1 * b.z, 70, hump(e, 0, 0.3, 1) * 0.6, i * 14); } eye(b, b.cx, b.cy, b.R * 0.5, 0.75, 0.7 + 0.3 * sin(b.t * 0.8)); b.drift('glow', 7, { v: [0, -6], size: [0.8, 1.7], tw: 1 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.74, 1), f = seg(q, 0, 0.16); b.g.beginPath(); b.g.moveTo(-10, b.cy + b.R * 0.4); b.g.lineTo(-10 + (b.w + 20) * inn(f), b.cy + b.R * 0.4 - b.R * 0.4 * f); b.neon(2.2 * b.z, 1 - seg(q, 0.16, 0.3));
      for (let i = 0; i < 12; i++) { const e = mod(q * 1.3 + i / 12), P: Pt[] = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * TAU, r = b.R * 2.6 * e * (1 + 0.09 * sin(a * 5 + b.t * 3 + i)); P.push([b.cx + cos(a) * r, b.cy + sin(a) * r * 0.86]); } b.line(P).neon(1.3 * b.z, hump(e, 0, 0.4, 1) * v * min(1, q * 6) * 0.8, i * 11); }
      eye(b, b.cx, b.cy, b.R * 1.15 * out(seg(q, 0.12, 0.3)), v, out(seg(q, 0.18, 0.4))); for (let i = 0; i < 6; i++) { const e = hump(q, 0.3 + i * 0.05, 0.42 + i * 0.05, 0.6 + i * 0.05); if (e > 0) eye(b, b.w * b.r(i, 1), b.h * (0.1 + b.r(i, 2) * 0.8), b.R * 0.3, e * 0.7, e); }
      b.shock(seg(q, 0.16, 0.6), b.R * 2.8, 4); b.boom(seg(q, 0.7, 1), 30, b.R * 2.4, 'spark', 5); b.flash(q, 0.16, 0.16, 84);
    },
  },
  diamond: {
    idle(b) { curtain(b, b.h * 0.46, b.h * 0.6, 0.5); b.drift((x, y, s, i, a) => { b.shape('shard', x, y, s * 0.8, i + b.t * 0.4, 88, a * 0.75, 0, cos(b.t + i)); if (i % 3 === 0) b.shape('spark', x, y, s * 0.9, 0, 96, a * max(0, sin(b.t * 2 + i)) ** 3); }, 14, { v: [-9, 9], size: [1.4, 4] }); b.arc(b.cx, b.cy, b.R * 0.9, b.t * 0.7, b.t * 0.7 + 3.4, 0.3, -0.35).neon(b.z, 0.6); b.arc(b.cx, b.cy, b.R * 0.9, b.t * 0.7 + 3.6, b.t * 0.7 + 6, 0.3, -0.35).neon(b.z, 0.4); },
    hit(b, q) {
      const v = 1 - seg(q, 0.66, 0.9); curtain(b, b.h * 0.3, b.h * 0.7, v * out(seg(q, 0, 0.3)), 1.6);
      for (let i = 0; i < 5; i++) { const e = seg(q, i * 0.05, 0.4 + i * 0.05); if (e > 0) b.arc(b.cx, b.cy + (i - 2) * b.R * 0.5, b.R * (1.9 - 0.8 * out(e)), q * 9 + i, q * 9 + i + 4.6, 0.26, -0.12).neon(2 * b.z, hump(e, 0, 0.4, 1.4) * v, i * 5); }
      const w = seg(q, 0.24, 0.5) * v; if (w > 0) { b.beam(b.cx, b.cy - b.R * 1.9, 0, b.h, b.R * 0.12, b.R * 1.15 * w, 0.85 * w, 86); b.beam(b.cx, b.cy - b.R * 1.9, 0, b.h, b.R * 0.05, b.R * 0.5 * w, w, 96); }
      for (let i = 0; i < 80; i++) { const k = mod(q * 2.2 + b.r(i, 1)), a = PI / 2 + (b.r(i, 2) - 0.5) * 1.5, r = b.R * 3.6 * k; b.shape(i % 4 ? 'shard' : 'spark', b.cx + cos(a) * r, b.cy - b.R * 1.7 + sin(a) * r, b.z * (2 + b.r(i, 3) * 5), i + k * 6, 90, hump(k, 0, 0.2, 1) * v * min(1, q * 5), 0, cos(k * 20 + i)); }
      // 冰棺合拢
      const c = back(seg(q, 0.5, 0.66)), cv = 1 - seg(q, 0.8, 0.9), W = b.R * 0.78 * c, H = b.R * 1.35 * c; if (c > 0 && cv > 0) { b.line([[b.cx - W * 0.6, b.cy - H], [b.cx + W * 0.6, b.cy - H], [b.cx + W, b.cy - H * 0.5], [b.cx + W, b.cy + H], [b.cx - W, b.cy + H], [b.cx - W, b.cy - H * 0.5]], true); b.fill(74, cv * 0.22); b.neon(1.6 * b.z, cv); b.line([[b.cx - W * 0.6, b.cy - H], [b.cx - W * 0.3, b.cy - H * 0.4], [b.cx - W * 0.4, b.cy + H]]).ink(b.z, 92, cv * 0.6); b.line([[b.cx + W * 0.6, b.cy - H], [b.cx + W * 0.4, b.cy - H * 0.3], [b.cx + W * 0.3, b.cy + H]]).ink(b.z, 92, cv * 0.6); }
      const x = seg(q, 0.8, 1); b.boom(x, 60, b.R * 3, 'shard', 9); b.shock(x, b.R * 3, 4); b.flash(q, 0.8, 0.16, 97);
    },
  },
  lotus: {
    idle(b) { wheel(b, b.cx, b.cy, b.R * 1.02, b.t * 0.1, 0.55); lotus(b, b.cx, b.cy + b.R * 0.35, b.R * 0.55, 0.85 + 0.15 * sin(b.t * 0.9), 0.8); b.drift('petal', 7, { v: [3, 8], sway: 12, size: [2.4, 4.6], l: 78, dh: 0, hues: [280, 290, 300] }); b.drift('glow', 7, { v: [0, -9], size: [0.8, 1.7], tw: 1, l: 84 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.76, 1); for (let i = 0; i < 3; i++) wheel(b, b.cx, b.cy, b.R * (0.95 + i * 0.6), (i % 2 ? -1 : 1) * q * (2.2 - i * 0.4), v * out(seg(q, i * 0.08, 0.3 + i * 0.08)) * (1 - i * 0.18), 8 + i * 8);
      lotus(b, b.cx, b.cy + b.R * 0.75, b.R * 1.15, back(seg(q, 0.05, 0.4)), v); b.rays(q, 28, b.R * 0.5, b.R * 3.6, 1.3, v * 0.9, 0, q); b.glow(b.cx, b.cy, b.R * 2.2, v * 0.6, 74);
      for (let i = 0; i < 6; i++) { const a = -PI / 2 + (i / 6) * TAU, e = out(seg(q, 0.3 + i * 0.05, 0.5 + i * 0.05)), x = b.cx + cos(a) * b.R * 1.55 * e, y = b.cy + sin(a) * b.R * 1.55 * e; if (e > 0) { b.glow(x, y, b.R * 0.32, v * e, 70, i * 52); b.arc(x, y, b.R * 0.17).neon(1.2 * b.z, v * e, i * 52); } }
      b.boom(seg(q, 0.3, 1), 40, b.R * 2.8, 'petal', 8, 290, 0.5); b.shock(seg(q, 0.55, 1), b.R * 3, 4); b.flash(q, 0.55, 0.2, 94);
    },
  },
  crystal: {
    idle(b) { hexwall(b, 0.6, b.t); b.drift('spark', 7, { v: [5, -7], size: [1.8, 3.8], l: 90, tw: 1, hues: [0, 120, 0] }); starstream(b, 0.35, b.t * 0.16); },
    hit(b, q) {
      const v = 1 - seg(q, 0.56, 0.7); hexwall(b, v * out(seg(q, 0, 0.2)), q * 6, out(seg(q, 0, 0.36))); starstream(b, hump(q, 0.2, 0.6, 1.1), q * 1.4, 70);
      const x = seg(q, 0.58, 1); b.boom(x, 46, b.R * 2.8, 'shard', 11, 20); b.boom(x, 44, b.R * 3, 'star', 5, 120); b.rays(x, 30, b.R * 0.3, b.R * 3.4, 1.3, 1 - x, 120); b.shock(x, b.R * 3, 4, 120); b.glow(b.cx, b.cy, b.R * 2.6, (1 - x) * min(1, x * 9) * 0.8, 80, 120); b.flash(q, 0.58, 0.22, 95);
    },
  },
  dragon: {
    idle(b) { serpent(b, b.cx, b.cy, b.R * 1.02, 1, 0.75, true, 1.7); fall(b, b.cx + b.R * 1.15, 0.5); b.drift('glow', 8, { v: [0, -14], size: [0.8, 1.8], tw: 0.9, l: 80 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.76, 1), up = io(seg(q, 0.02, 0.62)); for (let i = 0; i < 5; i++) fall(b, b.w * (0.12 + i * 0.19), v * 0.9, -5, 1.6);
      serpent(b, b.cx, b.cy + b.R * 0.2 - seg(q, 0.55, 1) * b.R * 0.9, b.R * 1.75, up, v, true, 2.6); for (let i = 0; i < 6; i++) { const e = seg(q, 0.42 + i * 0.05, 0.8 + i * 0.03), x = b.w * (0.08 + b.r(i, 1) * 0.84); if (e > 0 && e < 1) { const y = b.h * (1.1 - e * 1.3); b.line(Array.from({ length: 14 }, (_, k) => [x + sin(k * 0.6 + e * 9) * 12 * b.z, y + k * 13 * b.z] as Pt)).neon(2.4 * b.z, hump(e, 0, 0.4, 1) * 0.8, i * 8); } }
      b.glow(b.cx, b.cy, b.R * 2, hump(q, 0.1, 0.55, 1) * 0.6); b.boom(seg(q, 0.55, 1), 50, b.R * 2.9, 'glow', 4, 0, -0.6); b.shock(seg(q, 0.55, 1), b.R * 2.9, 5); b.flash(q, 0.55, 0.2, 90);
    },
  },
  arrow: {
    idle(b) { wings(b, b.cx, b.cy, b.R * 0.92, 0.9 + 0.08 * sin(b.t), 0.5, 8); arrowAt(b, b.cx, b.cy + b.R * 0.1, b.R * 0.95, -0.6, 0.9); b.drift('glow', 9, { v: [6, -12], size: [0.8, 1.9], l: 82, tw: 0.9 }); },
    hit(b, q) {
      const d = out(seg(q, 0, 0.3)), v = 1 - seg(q, 0.72, 1), g = b.g, fly = inn(seg(q, 0.36, 0.56)); wings(b, b.cx, b.cy + b.R * 0.3, b.R * 1.9, d, v * 0.8, 12);
      const bv = 1 - seg(q, 0.44, 0.6); g.save(); g.translate(b.cx, b.cy); g.rotate(-0.62); g.beginPath(); g.moveTo(b.R * 0.1, -b.R * 1.25); g.quadraticCurveTo(b.R * 1.05, 0, b.R * 0.1, b.R * 1.25); b.neon(3 * b.z, d * bv); const s = q < 0.36 ? -b.R * 0.75 * d : b.R * 0.1; g.beginPath(); g.moveTo(b.R * 0.1, -b.R * 1.25); g.lineTo(s, 0); g.lineTo(b.R * 0.1, b.R * 1.25); b.ink(b.z, 92, d * bv); g.restore();
      const o = q < 0.36 ? -b.R * 0.75 * d + b.R * 0.8 : b.R * 0.8 + fly * b.R * 4.4, x = b.cx + cos(-0.62) * o, y = b.cy + sin(-0.62) * o; if (fly < 1) { arrowAt(b, x, y, b.R * 1.5, -0.62, d); if (fly > 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - cos(-0.62) * b.R * 3 * fly, y - sin(-0.62) * b.R * 3 * fly); b.neon(4 * b.z, 1 - fly * 0.4); } }
      const e = seg(q, 0.5, 1); for (let i = 0; i < 26; i++) { const k = seg(q, 0.42 + b.r(i, 1) * 0.12, 0.72 + b.r(i, 1) * 0.2), a = -0.62 + (b.r(i, 2) - 0.5) * 1.3, r = b.R * 3.6 * out(k); if (k > 0 && k < 1) { g.beginPath(); g.moveTo(b.cx + cos(a) * r, b.cy + sin(a) * r); g.lineTo(b.cx + cos(a) * r * 0.7, b.cy + sin(a) * r * 0.7); b.neon(1.3 * b.z, 1 - k); } }
      b.boom(e, 40, b.R * 2.9, 'feather', 8); b.shock(seg(q, 0.36, 0.8), b.R * 2.6, 4); b.flash(q, 0.5, 0.2, 94);
    },
  },
  plasma: {
    idle(b) { const s = floor(b.t * 7); for (let i = 0; i < 4; i++) { const c = b.t * 1.2 + i * 0.29, k = floor(c), f = mod(c), v = f < 0.24 ? 1 - f / 0.24 : 0; if (v) { const y = b.cy + (b.r(k, i) - 0.5) * b.R * 2, a = -0.3 + b.r(k, i + 4) * 0.6; b.g.beginPath(); b.g.moveTo(b.cx - cos(a) * b.R * 1.4, y - sin(a) * b.R * 1.4); b.g.lineTo(b.cx + cos(a) * b.R * 1.4, y + sin(a) * b.R * 1.4); b.neon(1.1 * b.z, v * 0.9); } } b.line(b.bolt(b.cx - b.R * 0.5, b.cy, b.cx + b.R * 0.5, b.cy, s, 0.3)).neon(0.8 * b.z, 0.5); b.glow(b.cx, b.cy, b.R * 0.8, 0.22); b.drift('spark', 8, { v: [12, -3], size: [1.4, 3], tw: 1, l: 88 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.66, 0.86), k = floor(q * 30); for (let i = 0; i < 30; i++) { const a = (i % 2 ? 0.62 : -0.62) + (b.r(k, i) - 0.5) * 0.24, o = (b.r(k, i + 40) - 0.5) * b.w * 1.5, x = b.cx + cos(a + PI / 2) * o, y = b.cy + sin(a + PI / 2) * o; if (b.r(k, i + 80) < min(1, q * 3.4)) { b.g.beginPath(); b.g.moveTo(x - cos(a) * b.h, y - sin(a) * b.h); b.g.lineTo(x + cos(a) * b.h, y + sin(a) * b.h); if (i % 3) b.ink(b.z, 88, v * 0.7, i % 2 ? 0 : 155); else b.neon(1.4 * b.z, v, i % 2 ? 0 : 155); } }
      for (let i = 0; i < 4; i++) b.line(b.bolt(b.cx, b.cy, b.w * b.r(k, i + 90), b.h * b.r(k, i + 95), k * 3 + i, 0.2)).neon(1.5 * b.z, v * 0.9); b.glow(b.cx, b.cy, b.R * 1.7, v * 0.7, 74); const x = seg(q, 0.66, 1); b.boom(x, 54, b.R * 3, 'spark', 7); b.shock(x, b.R * 3, 5); b.rays(x, 30, b.R * 0.3, b.R * 3.6, 1.6, 1); b.flash(q, 0.66, 0.2, 96);
    },
  },
  soul: {
    idle(b) { for (let i = 0; i < 6; i++) { const e = mod(b.t * 0.13 + i / 6), a = e * 5 + i, r = b.R * (1.2 - e * 0.9); wisp(b, b.cx + cos(a) * r, b.cy + b.R * 0.9 - e * b.R * 1.8, b.R * 0.19, hump(e, 0, 0.3, 1) * 0.85, i); } for (let i = 0; i < 3; i++) b.arc(b.cx, b.cy - b.R * 0.55, b.R * (0.3 + i * 0.22), b.t * (1 - i * 0.2) + i, b.t * (1 - i * 0.2) + i + 4, 0.32).ink(b.z, 72, 0.5 - i * 0.1, i * 16); b.drift('glow', 7, { v: [0, -10], size: [0.8, 1.7], tw: 1 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.76, 1), o = out(seg(q, 0, 0.35)), y = b.cy - b.R * 1.15; for (let i = 0; i < 9; i++) b.arc(b.cx, y, b.R * (0.24 + i * 0.2) * o, q * (12 - i) + i, q * (12 - i) + i + 4.6, 0.36).neon((2.6 - i * 0.2) * b.z, v * (0.9 - i * 0.07), i * 8);
      b.over(() => { b.g.fillStyle = `rgba(4,8,24,${0.8 * v * b.k})`; b.arc(b.cx, y, b.R * 0.24 * o, 0, TAU, 0.36); b.g.fill(); });
      for (let i = 0; i < 26; i++) { const k = mod(q * 1.5 + b.r(i, 1)), a = b.r(i, 2) * TAU + k * 6, r = b.R * 2.1 * (1 - k); wisp(b, b.cx + cos(a) * r, b.h * 0.95 + (y - b.h * 0.95) * k + sin(a) * r * 0.2, b.R * 0.24 * (1 - k * 0.6), hump(k, 0, 0.25, 1) * v * min(1, q * 5), i); }
      b.beam(b.cx, y, 0, b.h, b.R * 0.2, b.R * 1.3, v * o * 0.35, 70); b.shock(seg(q, 0.7, 1), b.R * 2.8, 4, 0, 0.36, b.cx, y); b.boom(seg(q, 0.72, 1), 34, b.R * 2.5, 'glow', 5, 40, 0, b.cx, y); b.flash(q, 0.72, 0.18, 88);
    },
  },
  phoenix: {
    idle(b) { wings(b, b.cx, b.cy + b.R * 0.2, b.R * 1.12, 0.92 + 0.08 * sin(b.t * 1.4), 0.7, 9, 0, true); for (let i = 0; i < 3; i++) tail(b, b.cx, b.cy + b.R * 0.2, 1.2 + i * 0.35, b.R * 0.8, i, 1, 0.5, 0.12, 14); b.drift('glow', 12, { v: [2, -19], size: [0.8, 2], l: 72, dh: 30, tw: 0.8 }); },
    hit(b, q) {
      const v = 1 - seg(q, 0.76, 1), o = back(seg(q, 0, 0.4)), y = b.cy + b.R * 0.7 - io(seg(q, 0.3, 1)) * b.R * 0.9; flames(b, b.h + 6, b.h * 0.24 * hump(q, 0, 0.4, 1.1), v, 11);
      wings(b, b.cx, y, b.R * 2.25, o, v, 14, 0, true); for (let i = 0; i < 5; i++) tail(b, b.cx, y + b.R * 0.1, 0.9 + i * 0.34, b.R * 1.9 * o, i, o, v * 0.85, 0.12, i * 7); b.shape('bird', b.cx, y - b.R * 0.05, b.R * 0.34 * o, 0, 92, v, 20); b.glow(b.cx, y, b.R * 1.8 * o, v * 0.7, 62, 10);
      b.boom(seg(q, 0.36, 1), 60, b.R * 3, 'glow', 5, 16, -0.8); b.boom(seg(q, 0.36, 1), 24, b.R * 2.7, 'feather', 10, 12); b.shock(seg(q, 0.36, 0.9), b.R * 2.9, 5, 16); b.flash(q, 0.36, 0.2, 86, 24);
    },
  },
  foxfire: {
    idle(b) { for (let i = 0; i < 7; i++) { const a = b.t * 0.4 + (i / 7) * TAU; flameAt(b, b.cx + cos(a) * b.R * 1.0, b.cy + b.R * 0.15 + sin(a) * b.R * 0.4, b.R * 0.17, 0.7 + 0.2 * sin(a), i * 9); } b.drift('glow', 9, { v: [0, -10], size: [0.8, 1.9], tw: 0.9 }); },
    hit(b, q) { const v = 1 - seg(q, 0.76, 1); for (let i = 0; i < 9; i++) { const o = out(seg(q, i * 0.03, 0.3 + i * 0.03)), a = -PI / 2 + (i / 9) * TAU + q * 3.4, r = b.R * (1.5 + 0.7 * inn(seg(q, 0.5, 0.75))) * o; flameAt(b, b.cx + cos(a) * r, b.cy + sin(a) * r * 0.9, b.R * 0.34 * o, v, i * 10); } b.glow(b.cx, b.cy, b.R * 1.8, v * 0.5, 66, 30); const x = seg(q, 0.6, 1); b.boom(x, 56, b.R * 3, 'glow', 5, 20, -0.5); b.shock(x, b.R * 3, 4, 40); b.shock(seg(q, 0.05, 0.5), b.R * 2.2, 2, 0, 0.4); b.flash(q, 0.6, 0.2, 90); },
  },
  starry: {
    idle(b) { octa(b, b.cx, b.cy, b.R * 0.72, b.t * 0.14, 0.5); b.drift('glow', 13, { v: [-3, -6], size: [0.8, 2.2], l: 82, dh: 70, tw: 1 }); b.drift('spark', 5, { v: [-2, -4], size: [2.4, 4.6], l: 90, tw: 1 }); },
    hit(b, q) { const v = 1 - seg(q, 0.72, 1); octa(b, b.cx, b.cy, b.R * 1.5 * back(seg(q, 0, 0.35)), q * 2.4, v, 2.2); octa(b, b.cx, b.cy, b.R * 0.8 * back(seg(q, 0.1, 0.45)), -q * 3, v, 1.4); b.rays(q, 32, b.R * 0.4, b.R * 3.4, 1.2, v); b.boom(seg(q, 0.2, 1), 40, b.R * 2.8, 'star', 7, 0, 0.35); b.boom(seg(q, 0.2, 1), 46, b.R * 3, 'glow', 4, 60); b.shock(seg(q, 0.2, 0.8), b.R * 2.8, 4); b.flash(q, 0.2, 0.2, 92); },
  },
  orbit: {
    idle(b) { orb(b, b.cx, b.cy, b.R * 0.4, 0.95, 0); for (let i = 0; i < 3; i++) { const r = b.R * (0.7 + i * 0.27), a = b.t * (0.7 - i * 0.16) + i * 2, sq = 0.34, ro = -0.32; b.arc(b.cx, b.cy, r, 0, TAU, sq, ro).ink(0.7 * b.z, 72, 0.4, i * 40); const x = cos(a) * r, y = sin(a) * r * sq; orb(b, b.cx + x * cos(ro) - y * sin(ro), b.cy + x * sin(ro) + y * cos(ro), b.R * (0.09 - i * 0.015), 0.95, 60 + i * 100); } const c = b.t * 0.2, f = mod(c), y = b.cy - b.R + b.r(floor(c), 1) * b.R; if (f < 0.4) { const x = b.w * (1.1 - f * 3); b.g.beginPath(); b.g.moveTo(x, y + f * 40); b.g.lineTo(x + 26 * b.z, y + f * 40 - 7 * b.z); b.neon(b.z, 0.8 * hump(f, 0, 0.2, 0.4)); } b.drift('glow', 8, { v: [-2, 0], size: [0.7, 1.5], l: 88, tw: 1 }); },
    hit(b, q) {
      // 跃迁：满天星星拉成线，穿过去，停在一颗星球前
      const w = hump(q, 0, 0.42, 0.66); for (let i = 0; i < 90; i++) { const a = b.r(i, 1) * TAU, k = mod(b.r(i, 2) + q * 2.6), r = b.R * 4 * k * k; b.g.beginPath(); b.g.moveTo(b.cx + cos(a) * r, b.cy + sin(a) * r); b.g.lineTo(b.cx + cos(a) * r * (1 + w * 0.7 + 0.02), b.cy + sin(a) * r * (1 + w * 0.7 + 0.02)); b.ink((0.8 + k * 2) * b.z, 88, (0.35 + w * 1.4) * Math.sqrt(k) * (1 - seg(q, 0.86, 1)), b.r(i, 3) * 60 - 30); }
      const o = back(seg(q, 0.56, 0.8)), v = 1 - seg(q, 0.9, 1); if (o > 0) { orb(b, b.cx, b.cy, b.R * 0.75 * o, v, 0); b.arc(b.cx, b.cy, b.R * 1.35 * o, 0, TAU, 0.26, -0.3).neon(3 * b.z, v * 0.8, 170); b.arc(b.cx, b.cy, b.R * 1.55 * o, 0, TAU, 0.26, -0.3).neon(1.2 * b.z, v * 0.7, 170); } b.shock(seg(q, 0.56, 1), b.R * 3, 4); b.flash(q, 0.54, 0.2, 95);
    },
  },
};

/* ---------- 上面用到的小零件 ---------- */
function hole(b: Brush, x: number, y: number, r: number, a: number) {
  if (r < 1 || a <= 0) return;
  b.glow(x, y, r * 2.6, a * 0.55, 58); for (let i = 0; i < 3; i++) b.arc(x, y, r * (1.5 + i * 0.32), b.t * (1.6 - i * 0.3) + i * 2, b.t * (1.6 - i * 0.3) + i * 2 + 4.4, 0.34, -0.32).neon((1.7 - i * 0.4) * b.z, a * (0.9 - i * 0.22), i * 26);
  b.over(() => { b.g.fillStyle = `rgba(4,2,12,${(0.94 * a * b.k).toFixed(2)})`; b.arc(x, y, r); b.g.fill(); });
  b.arc(x, y, r * 1.04).neon(1.1 * b.z, a, 30); b.arc(x, y, r * 1.5, 0.35, 2.5, 0.34, -0.32).neon(1.8 * b.z, a, 40);
}
export function vine(b: Brush, x: number, y: number, ang: number, len: number, q: number, a: number, i: number, w = 1) {
  const P: Pt[] = [], n = 22, m = floor(n * q); let t = ang, px = x, py = y;
  for (let k = 0; k <= m; k++) { P.push([px, py]); t += sin(k * 0.55 + i * 1.7) * 0.2 + sin(b.t * 0.9 + k * 0.2 + i) * 0.012; px += cos(t) * (len / n); py += sin(t) * (len / n); }
  if (P.length < 2) return; b.line(P).neon(1.1 * b.z * w, a * 0.75);
  for (let k = 3; k < P.length; k += 3) { const s = k % 2 ? 1 : -1, g = min(1, (m - k) / 4); b.shape('leaf', P[k][0] + s * 3.4 * b.z * w, P[k][1] - 2, 4.2 * b.z * w * g, s > 0 ? -0.1 : -1.6, 58, a * 0.85, (k % 5) * 9 - 14); }
}
export function bloom(b: Brush, x: number, y: number, r: number, q: number, a: number, dh: number, n = 6) { if (q <= 0) return; for (let i = 0; i < n; i++) { const t = (i / n) * TAU + b.t * 0.2; b.shape('petal', x + cos(t) * r * 0.55 * q, y + sin(t) * r * 0.55 * q, r * 0.62 * q, t + PI / 2, 74, a * 0.75, dh); } b.glow(x, y, r * 0.5 * q, a, 84, -80); }
export function flameAt(b: Brush, x: number, y: number, s: number, a: number, dh = 0) { const k = 0.9 + 0.1 * sin(b.t * 9 + x); b.glow(x, y, s * 1.9, a * 0.5, 58, dh); b.shape('flame', x, y - s * 0.5 * k, s * k, sin(b.t * 3.3 + x) * 0.1, 56, a * 0.55, dh, 0.86); b.shape('flame', x, y - s * 0.24, s * 0.6 * k, sin(b.t * 4 + x) * 0.12, 80, a * 0.75, dh + 18, 0.8); }
export function breeze(b: Brush, n: number, a: number, dh = 0) {
  for (let i = 0; i < n; i++) { const c = b.t * (0.15 + b.r(i, 1) * 0.1) + b.r(i, 2), f = mod(c), y = b.h * (0.12 + (i / n) * 0.8), P: Pt[] = []; for (let k = 0; k <= 16; k++) { const u = f * 1.7 - 0.35 - (k / 16) * 0.42; P.push([b.w * u, y + sin(u * 7 + i * 2) * 6 * b.z - (k < 5 && i % 2 ? (5 - k) ** 2 * 0.5 * b.z : 0)]); } b.line(P).neon(0.8 * b.z, a * hump(f, 0, 0.4, 1) * 0.8, dh + i * 6); }
}
export function rock(b: Brush, x: number, y: number, r: number, rot: number, a: number) { const P: Pt[] = [], n = 6; for (let i = 0; i < n; i++) { const t = rot + (i / n) * TAU, q = r * (0.75 + b.r(i + floor(r * 7), 9) * 0.45); P.push([x + cos(t) * q, y + sin(t) * q]); } b.line(P, true); b.over(() => b.fill(36, a * 0.85, 0, 30)); b.ink(0.8 * b.z, 76, a * 0.8); b.line([P[0], [x, y], P[2]]).ink(0.6 * b.z, 70, a * 0.5); }
export function frost(b: Brush, a: number) { const g = b.g; for (const [x, y, dx, dy] of [[0, 0, 1, 1], [b.w, b.h, -1, -1]]) { g.beginPath(); for (let i = 0; i < 7; i++) { const l = (6 + b.r(i, x + 1) * 13) * b.z, q = (i / 6) * 1.57; g.moveTo(x, y); g.lineTo(x + dx * cos(q) * l, y + dy * sin(q) * l); } b.ink(0.7 * b.z, 88, a * 0.6); } }
/** 身后那层往上升的气焰 */
export function aura(b: Brush, a: number, k = 1, dh = 0) {
  const y0 = b.cy + b.R * 0.95 * k, W = b.R * 0.95 * k; b.glow(b.cx, b.cy + b.R * 0.1, b.R * 1.25 * k, a * 0.55, 58, dh); b.glow(b.cx, y0, W * 0.9, a * 0.6, 66, dh);
  for (let i = 0; i < 15; i++) { const f = (i + 0.5) / 15 - 0.5, fl = 0.72 + 0.28 * sin(b.t * (4.5 + (i % 4)) + i * 1.9), l = b.R * k * (2.15 - Math.abs(f) * 2.3) * fl; b.beam(b.cx + f * W * 2, y0, PI + f * 0.22, l, W * 0.085, W * 0.02, a * (0.95 - Math.abs(f)), 66, dh - 6 + (i % 3) * 7); }
}
export function spiral(b: Brush, x: number, y: number, r: number, rot: number, a: number, dense = 1) { if (a <= 0) return; b.glow(x, y, r * 0.95, a * 0.24, 60, 40); b.glow(x, y, r * 0.34, a * 0.85, 86); const n = b.n(46) * dense; for (let i = 0; i < n; i++) { const f = (i / n) ** 0.75, arm = i % 2, t = rot + arm * PI + f * 4.6 + (b.r(i, 1) - 0.5) * 0.7, R = r * (0.12 + f) + (b.r(i, 2) - 0.5) * r * 0.12, px = cos(t) * R, py = sin(t) * R * 0.46; b.glow(x + px * 0.94 - py * 0.32, y + px * 0.32 + py * 0.94, (1.1 + b.r(i, 3) * 1.7) * b.z * (dense > 1 ? 1.4 : 1), a * (1 - f * 0.6) * (0.6 + 0.4 * sin(b.t * 2 + i)), 80, b.r(i, 4) * 90 - 20); } }
export function orb(b: Brush, x: number, y: number, r: number, a: number, dh: number) { if (r < 0.6 || a <= 0) return; const g = b.g; b.glow(x, y, r * 1.9, a * 0.4, 58, dh); b.over(() => { const f = g.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); f.addColorStop(0, b.col(86, a, dh, 60)); f.addColorStop(0.45, b.col(54, a, dh, 54)); f.addColorStop(1, b.col(13, a, dh, 58)); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); if (r > 9) for (let i = 0; i < 3; i++) b.arc(x, y + r * (i - 1) * 0.42, r * Math.sqrt(1 - ((i - 1) * 0.42) ** 2) * 0.96, 0.2, 2.9, 0.16).ink(r * 0.05, 78, a * 0.4, dh); }
/** 异次元：弯曲的棋盘空间 */
function grid(b: Brush, x: number, y: number, r: number, t: number, a: number) { const g = b.g; g.beginPath(); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU + t; for (let k = 0; k <= 8; k++) { const f = k / 8, R = r * f, w = q + f * f * 1.1; const px = x + cos(w) * R, py = y + sin(w) * R * 0.78; if (k) g.lineTo(px, py); else g.moveTo(px, py); } } b.ink(0.8 * b.z, 70, a * 0.7); for (let i = 0; i < 6; i++) { const f = mod(i / 6 - t * 1.6); b.arc(x, y, r * f * f, 0, TAU, 0.78).ink(0.8 * b.z, 72, a * f * (1 - f) * 3, 30); } }
export function eye(b: Brush, x: number, y: number, r: number, a: number, open: number) { if (r < 1 || a <= 0) return; const g = b.g, h = r * 0.62 * max(0.03, open); g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - h * 1.7, x + r, y); g.quadraticCurveTo(x, y + h * 1.7, x - r, y); g.closePath(); b.fill(50, a * 0.14); b.neon(1.2 * b.z, a); const i = min(r * 0.42, h * 0.8); if (i > 0.5) { b.arc(x, y, i).neon(b.z, a, 20); b.glow(x, y, i * 1.8, a * 0.8, 66, 20); b.arc(x, y, i * 0.4).fill(96, a); g.beginPath(); for (let k = 0; k < 10; k++) { const q = (k / 10) * TAU + b.t * 0.5; g.moveTo(x + cos(q) * i * 0.5, y + sin(q) * i * 0.5); g.lineTo(x + cos(q) * i * 0.92, y + sin(q) * i * 0.92); } b.ink(0.7 * b.z, 82, a * 0.8, 20); } }
/** 极光：竖着飘的光幕 */
export function curtain(b: Brush, y: number, h: number, a: number, k = 1, dh = 0) { const g = b.g, n = 26; for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) { const f = i / (n - 1), x = f * b.w, w = (b.w / n) * 1.5, yy = y + sin(f * 6 + b.t * 0.5 + l * 2) * 9 * b.z * k - l * 8 * b.z, hh = h * (0.45 + 0.4 * sin(f * 9 - b.t * 0.7 + l * 3) ** 2), v = a * (0.34 + 0.26 * sin(f * 13 + b.t + l)); if (v < 0.02) continue; const r = g.createLinearGradient(0, yy, 0, yy - hh); r.addColorStop(0, b.col(66, v, dh - 34 + l * 30)); r.addColorStop(0.35, b.col(60, v * 0.55, dh + l * 40)); r.addColorStop(1, b.col(54, 0, dh + 70)); g.fillStyle = r; g.fillRect(x - w / 2, yy - hh, w, hh); } }
function wheel(b: Brush, x: number, y: number, r: number, t: number, a: number, n = 8) { if (a <= 0) return; b.arc(x, y, r).neon(b.z, a); b.arc(x, y, r * 0.8).ink(0.8 * b.z, 76, a * 0.7); b.arc(x, y, r * 0.26).ink(0.8 * b.z, 82, a * 0.8); const g = b.g; g.beginPath(); for (let i = 0; i < n; i++) { const q = t + (i / n) * TAU; g.moveTo(x + cos(q) * r * 0.26, y + sin(q) * r * 0.26); g.lineTo(x + cos(q) * r * 0.8, y + sin(q) * r * 0.8); } b.ink(0.8 * b.z, 78, a * 0.7); for (let i = 0; i < n * 2; i++) { const q = t + (i / (n * 2)) * TAU; b.shape('petal', x + cos(q) * r * 0.9, y + sin(q) * r * 0.9, r * 0.1, q + PI / 2, 80, a * 0.7, i % 2 ? 290 : 0); } }
function lotus(b: Brush, x: number, y: number, r: number, q: number, a: number) { if (q <= 0) return; for (let l = 2; l >= 0; l--) { const n = 5 + l * 2; for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) - 0.5 : 0, t = f * (1.5 + l * 0.55) * q, s = r * (0.62 + l * 0.13); const px = x + sin(t) * s * 0.7, py = y - cos(t) * s * 0.55; b.shape('petal', px, py, s * 0.62, t, 62 + l * 4, a * 0.18, 290 - l * 8, 0.8); b.shape('petal', px, py, s * 0.62, t, 86, a * 0.75, 290 - l * 8, 0.8, 0.9 * b.z); } } b.glow(x, y - r * 0.3, r * 0.6, a * 0.7, 82); }
function hexwall(b: Brush, a: number, t: number, q = 1) { if (a <= 0) return; if (b.h > 300) a *= 1.7; const s = max(13 * b.z, b.R * 0.24), w = s * 1.732, g = b.g; for (let r = -1; r * s * 1.5 < b.h + s; r++) for (let c = -1; c * w < b.w + w; c++) { const x = c * w + (r & 1 ? w / 2 : 0), y = r * s * 1.5, d = Math.hypot(x - b.cx, y - b.cy) / (b.R * 1.9), v = a * clamp(1.15 - d * (b.w > b.h * 1.5 || b.h > 300 ? 0.62 : 0.9)) * (0.4 + 0.6 * max(0, sin(d * 5 - t * 1.6)) ** 3) * (d < q * 3 ? 1 : 0); if (v < 0.03) continue; g.beginPath(); for (let i = 0; i < 6; i++) { const k = PI / 6 + (i / 6) * TAU, X = x + cos(k) * s * 0.94, Y = y + sin(k) * s * 0.94; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.closePath(); b.fill(70, v * 0.16); b.ink(b.z, 86, v * 0.85, d * 40); } }
function starstream(b: Brush, a: number, t: number, n = 14) { if (a <= 0) return; for (let i = 0; i < n; i++) { const k = mod(t + b.r(i, 61)), x = b.w * (1.1 - k * 1.3) + b.r(i, 62) * 40, y = b.h * (b.r(i, 63) * 1.1 - 0.2 + k * 0.3), v = hump(k, 0, 0.3, 1) * a; b.g.beginPath(); b.g.moveTo(x, y); b.g.lineTo(x + 22 * b.z, y - 7 * b.z); b.ink(b.z, 86, v * 0.6, 120); b.shape('star', x, y, 2.8 * b.z, i, 90, v, 120); } }
/** 瀑布：往下（v 为负就是逆流而上） */
function fall(b: Brush, x: number, a: number, v = 1, w = 1) { const g = b.g; for (let i = 0; i < 9; i++) { const k = mod(b.t * v * 0.55 + b.r(i, 81)), px = x + (b.r(i, 82) - 0.5) * 20 * b.z * w, l = b.h * (0.14 + b.r(i, 83) * 0.16), y = -l + k * (b.h + l * 2); g.beginPath(); g.moveTo(px, y); g.lineTo(px, y - l); b.ink(b.z * w, 84, a * hump(k, 0, 0.5, 1) * 0.75, 30); } }
export function arrowAt(b: Brush, x: number, y: number, l: number, rot: number, a: number) { const g = b.g; g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.1, 0); b.neon(1.5 * b.z, a); g.beginPath(); g.moveTo(l * 0.26, 0); g.lineTo(0, -l * 0.09); g.lineTo(l * 0.06, 0); g.lineTo(0, l * 0.09); g.closePath(); b.fill(90, a); g.beginPath(); for (let i = 0; i < 4; i++) { const k = -l + i * l * 0.07; g.moveTo(k, 0); g.lineTo(k - l * 0.09, -l * 0.09); g.moveTo(k, 0); g.lineTo(k - l * 0.09, l * 0.09); } b.ink(b.z, 84, a * 0.9); g.restore(); b.glow(x + cos(rot) * l * 0.12, y + sin(rot) * l * 0.12, l * 0.26, a * 0.9, 80); }
function wisp(b: Brush, x: number, y: number, r: number, a: number, i: number) { if (a < 0.03) return; b.glow(x, y, r * 1.8, a * 0.6, 62, (i % 3) * 20); b.shape('flame', x, y - r * 0.4, r, sin(b.t * 2 + i) * 0.3, 78, a * 0.5, (i % 3) * 20, 0.8); b.over(() => { b.g.fillStyle = `rgba(6,12,34,${(a * 0.8 * b.k).toFixed(2)})`; for (const s of [-1, 1]) { b.arc(x + s * r * 0.17, y - r * 0.08, r * 0.09, 0, TAU, 1.5); b.g.fill(); } }); }
/** 米の世界的八芒星 */
export function octa(b: Brush, x: number, y: number, r: number, t: number, a: number, w = 1) { if (r < 1 || a <= 0) return; b.glow(x, y, r * 1.2, a * 0.3); const g = b.g; g.beginPath(); for (let i = 0; i < 8; i++) { const q = t + (i / 8) * TAU, k = i % 2 ? 0.76 : 1; g.moveTo(x + cos(q) * r * 0.2, y + sin(q) * r * 0.2); g.lineTo(x + cos(q) * r * k, y + sin(q) * r * k); } b.neon(1.5 * b.z * w, a); b.arc(x, y, r * 0.12).fill(94, a); }
