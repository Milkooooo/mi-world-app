// 星辰与神话：圣衣、神明、宇宙里的那些招。
import { clamp, hue, hump, mixC, mulC, seg, turn, type Scene, type V3 } from './scene';
import { back, inn, io, out, TAU } from '../kit';
import { skyOf } from '../stars';
import { coil, vine, type Play } from './play1';
import { crackle, fall } from './arcs';
import { beast, serpent, wings } from './figure';

const WHT: V3 = [1, 1, 1], GOLD: [V3, V3, V3] = [[1, 0.98, 0.86], [1, 0.8, 0.36], [1, 0.52, 0.12]];
/** 一团会往上飘的小火苗 */
export const wisp = (b: Scene, x: number, y: number, r: number, k: number, seed = 0, z = 0) => b.bits({ n: 34, way: 'stream', at: [x, y, z], box: [r * 0.16, r * 0.06, r * 0.1], v: [r * 0.7, r * 1.7], w: r * 0.13, freq: 5, life: 0.75, size: [r * 0.12, r * 0.46], br: 0.75 * k, fin: 0.12, fout: 1.1, c: [b.W, b.A, b.B], seed: 90 + seed }).glow(x, y + r * 0.12, r * 1.5, 0.4 * k);
/** 天上往下划的流星 */
export const comets = (b: Scene, n: number, k: number, o: { dir?: [number, number]; sp?: number; len?: number; w?: number; seed?: number } = {}) => { const [dx, dy] = o.dir || [-0.62, -1]; for (let i = 0; i < n; i++) { const T = b.t * (o.sp ?? 0.9) + b.r(i, 61 + (o.seed || 0)) * 3, c = Math.floor(T), f = T - c, x0 = (b.r(i, c + 7) * 2.6 - 0.7) * b.ex, y0 = b.up + 0.7, L = (b.up + b.down + 1.4) * f, l = o.len ?? 1.2, x = x0 + dx * L, y = y0 + dy * L, z = 0.6 + b.r(i, 9) * 0.8; b.band([[x - dx * l * z, y - dy * l * z], [x, y]], { wide: (g) => (o.w ?? 0.05) * z * (0.2 + g), mat: 0, k: k * hump(f, 0, 0.3, 1), fade: (g) => g * g }).star(x, y, 0.16 * z, k * 1.6 * hump(f, 0, 0.3, 1)); } };
export const petals3 = (b: Scene, name: string, n: number, r: number, open: number, tilt: number, spin: number, size: number, y: number, k: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + spin, m0 = turn(tilt, 0, 0), lean = 0.35 + open * 1.0, x = Math.cos(a) * r, z = Math.sin(a) * r; void m0; b.prop('icon/' + name, { size, at: [x, y + size * 0.55 * Math.cos(lean), z], m: turn(lean * z / Math.max(r, 0.01), 0, -lean * x / Math.max(r, 0.01)), k, halo: 0.5, rim: 1.1, em: 0.35, light: [0, 0.2, 1.4] }); } };

export const MYTH: Record<string, Play> = {
  cosmo: {
    idle(b) { b.field('aura', { k: 0.95, x: [0.78, 0.8] }).field('spiral', { k: 0.6, x: [1.15, 0.35, 0.42], y: [0.3], g: 0.7 }).bits({ n: 90, way: 'stream', box: [0.9, 0.9, 0.5], v: [0.4, 1.4], w: 0.1, life: 1.4, size: [0.01, 0.04], long: 1, br: 2, tw: 0.4 }); },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.64, 1), g = out(seg(q, 0, 0.35));
      b.field('spiral', { k: 1.25 * f, x: [1.2 + 2.2 * g, 0.35 + q, 0.6], y: [1.5], g: 1 }).field('aura', { k: 1.25 * f, x: [0.85 + 0.5 * g, 1.7], g: 1.2 }).field('warp', { k: 0.8 * f, x: [30, 1.4, 0.5], g: 1 });
      b.bits({ n: 1300, way: 'disk', r: [0.1, 3 * g], w: 2.2, size: [0.006, 0.028], br: 2 * f, tw: 0.4, m: turn(0.95, 0, 0.35 + q) }).spray(s, { n: 1400, v: 6, grav: -0.3, life: 1.8 });
      for (let i = 0; i < 9; i++) { const d = clamp(q * 1.6 - i * 0.05); if (d > 0 && d < 1) { const a = b.r(i, 1) * TAU, r = out(d) * (2 + b.r(i, 2) * 1.6); b.star(Math.cos(a) * r, Math.sin(a) * r, 0.5 * (1 - d) + 0.1, 3 * (1 - d)); } }
      b.wave(seg(q, 0, 0.36), 3.4).wave(seg(q, 0.12, 0.5), 3, { w: 0.15, k: 0.7 }); b.post.rays = 0.9 * f;
    },
  },
  needle: {
    idle(b) { b.star(0, 0, 0.95, 1.5, b.A).glow(0, 0, 1.1, 0.5); for (let i = 0; i < 5; i++) { const a = b.t * 0.7 + (i / 5) * TAU, x = Math.cos(a) * 0.88, z = Math.sin(a) * 0.7; b.prop('icon/needle', { size: 0.34, at: [x, Math.sin(a) * 0.2, z], m: turn(0, 0, -0.5 - x * 0.4), k: 0.7 + z * 0.4, halo: 0.9, rim: 1.2, em: 0.8 }); } b.bits({ n: 50, way: 'orbit', r: [0.4, 1.3], box: [0, 0.6, 0], w: 0.8, size: [0.01, 0.03], tw: 1, br: 1.8 }); },
    // 十四针依次扎在天蝎的十四颗星上，最后一针是心宿二
    hit(b, q) {
      const S = skyOf('Sco')!, n = Math.min(14, S.stars.length), P = S.stars.slice(0, n).map((p) => [p.x * 1.6, 0.25 - p.y * 1.7] as [number, number]), f = 1 - seg(q, 0.88, 1), fin = 0.62, dur = b.dur;
      b.field('mist', { k: 0.6 * f, x: [1, 0.8, 0.25, 0.3], g: 0.6 });
      // 第一针迎面刺过来：从正中间直直扎向屏幕外
      const s0 = b.s, z0 = clamp(s0 * 2.6); if (z0 < 1) { b.field('warp', { k: 1.4 * (1 - z0), x: [30, 4, 0.12], g: 1 }).star(0, 0, 0.5 + 1.1 * Math.exp(-s0 * 7), 4 * Math.exp(-s0 * 6)).band([[0.02, 0.02, -1], [-0.25 * z0, -0.5 * z0, 0.2 + z0], [-0.7 * z0, -1.5 * z0, 0.4 + z0 * 2]], { wide: (g) => 0.02 + g * 0.16, mat: 0, k: 2 * (1 - z0), fade: (g) => 1 - g * 0.3, over: true }).spray(s0, { at: [0, 0, 0.1], n: 420, v: 4.4, life: 0.8, seed: 77 }); }
      for (let i = 0; i < n; i++) { const at = 0.02 + (i / n) * 0.5, d = (q - at) * dur, [x, y] = P[i]; if (d < 0) continue; const on = q < fin ? 1 : 1 - seg(q, 0.8, 1); if (i) b.wire([P[i - 1], [P[i - 1][0] + (x - P[i - 1][0]) * clamp(d * 9), P[i - 1][1] + (y - P[i - 1][1]) * clamp(d * 9)]], 0.05, 0.9 * on, { mat: 5 }); b.star(x, y, 0.2 + 0.7 * Math.exp(-d * 9), (1 + 4 * Math.exp(-d * 9)) * on).glow(x, y, 0.4, 0.7 * on);
        const z = 1 - clamp(d * 11); if (z > 0) { const ox = x * 0.4 + (b.r(i, 3) - 0.5) * 2, oy = -b.down; b.band([[ox + (x - ox) * (1 - z) * 0.55, oy + (y - oy) * (1 - z) * 0.55], [ox + (x - ox) * (1 - z * 0.6), oy + (y - oy) * (1 - z * 0.6)]], { wide: (g) => 0.02 + g * 0.05, mat: 0, k: 2, fade: (g) => g, over: true }); }
        b.spray(d, { at: [x, y, 0.1], n: 170, v: 2.6, life: 0.7, grav: 2.4, seed: i, turb: 0.05 }); if (b.full && d < 0.3 && d > 0) b.post.waves.push([(b.cx + x * b.R) / b.w, 1 - (b.cy - y * b.R) / b.h, d * 0.35, 0.03 * (1 - d / 0.3)]); }
      const d = q - fin; if (d > -0.14) { const [x, y] = P[Math.min(n - 1, 5)], e = seg(q, fin - 0.14, fin), s = d * dur; if (d < 0) b.prop('icon/needle', { size: 1.5 - e * 0.9, at: [x * e, -2.2 + (y + 2.2) * e, 2.2 - e * 2.1], m: turn(-0.7 * (1 - e), 0, 0), halo: 1.6, rim: 1.6, em: 1.2 }); else { b.field('flare', { at: [x, y], k: 2 * Math.exp(-s * 3.6), g: 1.1, over: true }).wave(seg(q, fin, 0.95), 3.6, { at: [x, y], w: 0.3, push: 0.09 }).spray(s, { at: [x, y, 0], n: 1700, v: 6.4, life: 1.2, grav: 0.5, seed: 30 }); b.post.flash = Math.max(b.post.flash, Math.exp(-s * 18) * 0.7); b.field('beam', { x: [3, 0.7, 0.2 * Math.exp(-s * 2), 0.8], k: Math.exp(-s * 2.5) }); } }
      b.post.rays = 0.8 * f;
    },
  },
  galaxy: {
    idle(b) { b.field('spiral', { k: 1.15, x: [1.05, 0.4, 0.45], y: [0.35], g: 0.95 }).bits({ n: 200, way: 'disk', r: [0.06, 1.35], w: 0.5, size: [0.005, 0.02], br: 1.5, tw: 0.6, m: turn(1.05, 0, 0.4) }); for (let i = 0; i < 2; i++) { const a = b.t * (0.5 + i * 0.2) + i * 2.4; b.field('orb', { x: [3, 0.12 + i * 0.05], at: [Math.cos(a) * 1.05, Math.sin(a) * 0.42], k: 0.9, a: i ? b.B : b.A, over: true, seed: i }); } },
    // 群星被掀起来砸过去，一颗接一颗炸开
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = out(seg(q, 0, 0.3)), dur = b.dur;
      b.field('spiral', { k: 1.4 * f, x: [1.4 + 2.4 * g, 0.4 + q * 1.6, 0.62], y: [2.4], g: 1 }).field('warp', { k: 0.9 * f, x: [36, 1.7, 0.45], g: 1.1 });
      b.bits({ n: 1900, way: 'disk', r: [0.08, 3.4 * g], w: 3.4, arms: 3, size: [0.006, 0.03], br: 2 * f, tw: 0.4, m: turn(0.9, 0, 0.4 + q * 1.6) });
      for (let i = 0; i < 6; i++) { const t0 = 0.02 + i * 0.09, e = seg(q, t0, t0 + 0.26), a = b.r(i, 1) * TAU + i, far = 1.1 + b.r(i, 2) * 1.1, r = 0.3 + inn(e) * far, x = Math.cos(a) * r, y = Math.sin(a) * r * 1.25, z = 0.14 + e * 0.32; if (e > 0 && e < 1) { b.field('orb', { x: [3, z], at: [x, y], a: i % 2 ? b.A : i % 3 ? b.B : [1, 0.6, 0.25], g: 1.1, over: true, seed: i * 0.17 }); b.band(Array.from({ length: 7 }, (_, j) => { const k = Math.max(0, r - (1 - j / 6) * 0.9 * e); return [Math.cos(a) * k, Math.sin(a) * k * 1.25] as [number, number]; }), { wide: (k) => z * k, mat: 4, k: 0.9 }); } else if (e >= 1) { const d = (q - t0 - 0.26) * dur; if (d < 0.9) b.field('boom', { at: [x, y], q: d / 0.9, x: [1], over: true, seed: i * 0.21, a: i % 2 ? b.A : [1, 0.42, 0.1] }).wave(d / 0.8, 1.6, { at: [x, y], w: 0.14, k: 0.8 }).spray(d, { at: [x, y, 0], n: 420, v: 3.6, life: 0.9, seed: 40 + i }); } }
      b.spray(s, { n: 1200, v: 6.4, life: 1.6, grav: 0 }).wave(seg(q, 0, 0.34), 3.6); b.post.rays = 0.7 * f;
    },
  },
  rift: {
    seal: 0,
    idle(b) { b.field('rift', { k: 1, g: 0.8, x: [0.36, 1.02] }).bits({ n: 90, way: 'gather', life: 1.5, r: [1, 1.7], w: 1.6, size: [0.006, 0.024], long: 1.6, br: 1.6, box: [1, 1, 0.6] }); },
    // 空间撕开一个大口子，方块、碎石、星星全被卷进去，然后合上
    hit(b, q) {
      const s = b.s, o_ = back(seg(q, 0, 0.26)) * (1 - inn(seg(q, 0.66, 0.8))), f = 1 - seg(q, 0.84, 1);
      b.field('mist', { k: 0.8 * f, x: [1, 0.8, 0.22, 0.3], g: 0.8 }).field('holo', { x: [4], k: 0.4 * o_ });
      if (o_ > 0.01) b.field('rift', { k: 1.2, g: 0.25 + o_ * 1.6, x: [0.55, 1.6] });
      for (let i = 0; i < 9; i++) { const e = (b.t * 0.5 + b.r(i, 3)) % 1, a = b.r(i, 4) * TAU + e * 2.2, r = (1 - e) ** 0.8 * 2.7, z = (0.12 + b.r(i, 5) * 0.12) * (1 - e * 0.8); if (q > 0.06 && q < 0.74) b.cube([Math.cos(a) * r, Math.sin(a) * r * 1.2, 0.4 - e * 1.4], z, turn(b.t * 2 + i, b.t * 1.4 + i * 2, 0), { k: Math.min(1, e * 6) * f, rim: 1, em: 0.3 }); }
      b.bits({ n: 1700 * o_, way: 'gather', life: 1.1, r: [1.8, 4], w: 2.6, size: [0.007, 0.028], long: 2, br: 2.2, box: [1, 1.1, 1] }).bits({ n: 40 * o_, way: 'gather', life: 1.4, r: [2, 3.6], w: 2, spr: 'rock', solid: true, size: [0.04, 0.12], spin: 5, flip: 3 });
      if (q > 0.78) { const d = (q - 0.78) * b.dur; b.wave(seg(q, 0.78, 1), 3.6, { w: 0.16, push: 0.1 }).field('flare', { k: 1.6 * Math.exp(-d * 6), over: true }).spray(d, { n: 1200, v: 6, life: 0.8 }); }
      b.wave(seg(q, 0, 0.3), 3, { w: 0.2 }); b.post.chroma += 0.006 * o_; if (b.full) b.post.waves.push([b.cx / b.w, 1 - b.cy / b.h, 0.24 * o_, -0.045 * o_]); void s;
    },
  },
  illusion: {
    idle(b) { b.field('ink', { k: 0.85, x: [1, 0.35], g: 0.85 }).field('veil', { k: 0.5, x: [-0.5], g: 0.7 }).bits({ n: 14, way: 'orbit', r: [0.4, 1.2], box: [0, 0.6, 0], w: 0.6, spr: 'eye', size: [0.05, 0.12], br: 1.1, tw: 1 }).bits({ n: 60, way: 'orbit', r: [0.3, 1.3], box: [0, 0.8, 0], w: -0.7, size: [0.01, 0.035], tw: 0.8, br: 1.6 }); },
    // 画面自己开始扭，一圈圈往里陷，中间睁开一只眼
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), o_ = hump(q, 0.06, 0.26, 0.86);
      b.field('ink', { k: 1.05 * f, x: [1.8 + q * 0.8, 0.45], g: 0.6 + out(q) }).field('veil', { k: 0.7 * f, x: [-1.4], g: 1 });
      for (let i = 0; i < 6; i++) { const e = (b.t * 0.55 + i / 6) % 1; b.hoop(0.25 + (1 - e) * 2.6, turn(0.2 * Math.sin(b.t + i), 0.25 * Math.cos(b.t * 0.8 + i), 0), [0, 0, 0], 0.05 + 0.05 * (1 - e), 0.9 * f * hump(e, 0, 0.5, 1)); }
      b.glow(0, 0, 1.6, 0.5 * o_, b.B).field('eye', { x: [Math.min(1.1, 0.12 + o_), Math.sin(b.t * 1.1) * 0.5, Math.sin(b.t * 0.7) * 0.25, 1.15], k: o_, g: 1.1, over: true });
      b.bits({ n: 40, way: 'orbit', r: [1, 2.8], box: [0, 1.8, 0], w: 1.4, spr: 'mask', solid: 0.7, size: [0.08, 0.2], flip: 1.4, br: 1.2 * f }).spray(s, { n: 900, v: 3.4, life: 2, grav: -0.2, turb: 0.6 });
      b.post.heat = 1.5 * f; b.post.chroma += 0.004 * f; b.wave(seg(q, 0, 0.4), 3).wave(seg(q, 0.25, 0.7), 3, { k: 0.6 }); if (b.full) b.post.waves.push([b.cx / b.w, 1 - b.cy / b.h, 0.18 + 0.05 * Math.sin(b.t * 7), 0.03 * f]);
    },
  },
  diamond: {
    seal: 6,
    idle(b) { b.field('veil', { k: 0.8, x: [-0.4], g: 0.8, b: hue(158) }).field('ice', { k: 0.75, g: 0.6, x: [7, 0.2] }).bits({ n: 110, way: 'fall', box: [b.full ? b.ex : 1.5, 1.4, 0.8], dir: [0.1, -1, 0], v: [0.1, 0.4], w: 0.12, size: [0.008, 0.04], br: 1.9, tw: 1 }).bits({ n: 10, way: 'fall', spr: 'spark', box: [b.full ? b.ex : 1.5, 1.4, 0.8], v: [-0.2, 0.1], size: [0.06, 0.16], br: 1.4, tw: 1 }); },
    // 双手举过头顶，冻气从上往下倾泻，一路结成冰
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = out(seg(q, 0, 0.35));
      b.field('veil', { k: 1.1 * f, x: [-0.6], g: 1.15, b: hue(158) }).field('beam', { k: 0.9 * f, x: [b.up + 0.2, 0.7, 0.2 * hump(q, 0, 0.1, 0.6), 1] }).field('ice', { k: 0.95 * (1 - seg(q, 0.5, 0.6)), g: 0.3 + g * 1.3, x: [15, 0.2], at: [0, -0.7] }).field('flake', { k: 0.7 * f, g: out(seg(q, 0.06, 0.5)), x: [2.1, -b.t * 0.1] });
      b.bits({ n: 2200, way: 'stream', at: [0, b.up, 0], box: [0.25, 0.1, 0.25], dir: [0, -1, 0], v: [3.4, 6.5], w: 0.75, freq: 2.2, life: 1.0, size: [0.008, 0.034], long: 1.2, br: 2.1 * f }).bits({ n: 500, way: 'fall', box: [b.ex, b.up + 0.6, 1.5], dir: [0.2, -1, 0], v: [0.3, 1.3], w: 0.2, size: [0.008, 0.045], br: 1.9 * f, tw: 1 }).bits({ n: 46, way: 'fall', spr: 'spark', box: [b.ex, b.up, 1.3], v: [0.1, 0.4], size: [0.06, 0.22], br: 1.9 * f, tw: 1 });
      const d = (q - 0.5) * b.dur; b.bits({ n: 170, way: 'burst', age: d, life: 1.5, at: [0, -0.5, 0], r: [0.5, 0], v: [1.2, 5.2], drag: 1.6, grav: 1.2, spr: 'shard', solid: true, size: [0.05, 0.2], spin: 6, flip: 5, br: 1.5, fout: 0.6, c: [WHT, b.W, b.A] });
      b.wave(seg(q, 0, 0.36), 3.2, { w: 0.2 }).wave(seg(q, 0.5, 0.85), 3.2, { at: [0, -0.5] }).spray(s, { n: 700, v: 4, life: 1.4 }); b.post.rays = 0.6 * f;
    },
  },
  lotus: {
    seal: 0,
    idle(b) { const o_ = 0.55 + 0.16 * Math.sin(b.t * 0.9); b.glow(0, 0, 1.3, 0.5, b.B); petals3(b, 'lotus', 8, 0.46, o_ + 0.35, 0, b.t * 0.12, 0.4, -0.42, 0.95); petals3(b, 'lotus', 6, 0.22, o_ - 0.1, 0, -b.t * 0.1, 0.36, -0.34, 0.95); b.field('sigil', { x: [8, 0.72, 0.4, 1.2], at: [0, -0.5], g: 1, k: 0.7 }).bits({ n: 60, way: 'stream', at: [0, -0.3, 0], box: [0.5, 0.1, 0.4], v: [0.2, 0.8], w: 0.1, life: 2.2, size: [0.01, 0.04], br: 1.9, tw: 0.6 }); },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.72, 1), g = back(seg(q, 0, 0.3));
      b.field('beam', { k: 0.85 * f, x: [b.up + 0.4, 0.8, 0.14, 1.1] }); for (let i = 0; i < 3; i++) b.field('sigil', { x: [[8, 12, 6][i], 0.72, [0.5, -0.8, 1.1][i], [2.1, 1.5, 0.9][i]], at: [0, -1.05 + i * 0.34 * g], g: out(seg(q, i * 0.06, 0.3 + i * 0.06)) * 1.2, k: 0.8 * f, seed: i * 0.3, a: i % 2 ? b.B : b.A });
      if (f > 0) { petals3(b, 'lotus', 10, 1.02 * g, 0.75, 0, b.t * 0.3, 0.66 * g, -0.85, f); petals3(b, 'lotus', 8, 0.62 * g, 0.42, 0, -b.t * 0.26, 0.6 * g, -0.72, f); petals3(b, 'lotus', 5, 0.28 * g, 0.12, 0, b.t * 0.2, 0.5 * g, -0.6, f); }
      // 背后的光轮
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + b.t * 0.12, r0 = 1.0 * g, r1 = r0 + 0.55 * g * (i % 2 ? 1 : 0.6); b.wire([[Math.cos(a) * r0, 0.45 + Math.sin(a) * r0], [Math.cos(a) * r1, 0.45 + Math.sin(a) * r1]], 0.05, 0.9 * f); } b.hoop(1.0 * g, turn(), [0, 0.45, -0.2], 0.05, 1.1 * f).hoop(0.86 * g, turn(), [0, 0.45, -0.2], 0.03, 0.8 * f);
      b.bits({ n: 170, way: 'burst', age: s, life: 2.6, at: [0, -0.3, 0], v: [0.7, 3.6], drag: 1.5, grav: 0.25, turb: 0.4, spr: 'petal', solid: 0.8, size: [0.05, 0.14], spin: 3, flip: 3, br: 1.6, c: [WHT, b.B, [1, 0.8, 0.45]], fout: 0.6 }).bits({ n: 500, way: 'helix', r: [1.1, 0.3], box: [0, 2, 0], w: 1.2, arms: 4, cone: 0.5, life: 1.8, size: [0.01, 0.035], br: 2.2 * f, c: GOLD }).spray(s, { n: 1100, v: 4, grav: -0.3, life: 2, c: GOLD });
      b.wave(seg(q, 0, 0.4), 3).wave(seg(q, 0.08, 0.6), 3, { flat: 0.24, at: [0, -1] }); b.post.rays = 1 * f;
    },
  },
  crystal: {
    idle(b) { b.field('glass', { k: 0.75, x: [2.6, 0.05, 0.9, 0.3], g: 0.85 }).field('veil', { k: 0.4, x: [-0.6], g: 0.7 }).bits({ n: 80, way: 'orbit', r: [0.2, 1.3], box: [0, 0.9, 0], w: 0.4, size: [0.008, 0.035], tw: 1, br: 2, c: [WHT, b.B, b.A] }).bits({ n: 9, way: 'orbit', r: [0.4, 1.2], box: [0, 0.7, 0], w: 0.3, spr: 'shard', solid: 0.6, size: [0.06, 0.16], flip: 1.2, br: 1.4 }); },
    // 先立起一面墙把攻击弹回去，再化成星屑旋转着压过去
    hit(b, q) {
      const s = b.s, up = back(seg(q, 0, 0.18)), br = seg(q, 0.42, 0.72), f = 1 - seg(q, 0.76, 1);
      b.field('glass', { k: 1.05 * up * (1 - br), x: [2.2, br * 2.2, 1.2, 0.2], g: 1.1 }).field('spiral', { k: 1 * seg(q, 0.36, 0.6) * f, x: [2.6, 0.5 + q, 0.7], y: [2], g: 0.9 });
      for (let i = 0; i < 4; i++) { const d = (q - 0.1 - i * 0.075) * b.dur; if (d > 0 && d < 0.6) { const x = (b.r(i, 1) - 0.5) * 1.8, y = (b.r(i, 2) - 0.5) * 2; b.wave(d / 0.6, 1.1, { at: [x, y], w: 0.1, k: 1 }).star(x, y, 0.6 * (1 - d / 0.6), 3 * (1 - d / 0.6)).spray(d, { at: [x, y, 0.2], n: 260, v: 3.4, life: 0.6, seed: i }); } }
      const d = (q - 0.42) * b.dur; b.bits({ n: 190, way: 'burst', age: d, life: 1.8, r: [0.9, 0], v: [1, 5], drag: 1.4, grav: 0.3, spr: 'shard', solid: 0.75, size: [0.05, 0.26], spin: 5, flip: 5, br: 1.6, fout: 0.6, c: [WHT, b.W, b.B] }).spray(d, { n: 1700, v: 5.4, life: 1.7, grav: 0, c: [WHT, b.B, b.A] });
      b.bits({ n: 1400, way: 'disk', r: [0.1, 3], w: 2.6, size: [0.007, 0.032], br: 2.2 * seg(q, 0.4, 0.6) * f, tw: 0.7, m: turn(0.9, 0, 0.5 + q), c: [WHT, b.B, b.A] }).wave(seg(q, 0.42, 0.8), 3.4, { push: 0.09 }).wave(seg(q, 0, 0.3), 2.4, { k: 0.6 }); b.post.rays = 0.7 * f; b.post.chroma += 0.004 * f; void s;
    },
  },
  dragon: {
    seal: 0,
    idle(b) { b.field('mist', { k: 0.5, x: [1.5, 1, 0.5, 0.2], g: 0.5 }); serpent(b, 0.98, 1, 0.95, true); b.bits({ n: 60, way: 'helix', r: [0.9, 0.6], box: [0, 1, 0], w: 1, arms: 2, cone: 1.4, life: 2, size: [0.01, 0.04], br: 1.7, tw: 0.4 }); },
    // 水柱冲天，龙顺着水柱一口气升上去
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.72, 1), g = out(seg(q, 0, 0.5)), rise = io(seg(q, 0.3, 0.95)) * 3.4;
      b.field('wind', { k: 0.75 * f, g: 0.5 + g, r: 1.2 }).field('beam', { k: 0.8 * f, x: [b.up + 0.4, 0.6, 0.22 * hump(q, 0, 0.15, 0.8), 0.7] }); fall(b, 3, { k: 0.8 * hump(q, 0.05, 0.2, 0.6) });
      for (let i = 0; i < 3; i++) b.band(coil(54, b.t * 4 + i * 2.1, { r: (x) => 0.5 + 0.5 * x, y: (x) => -b.down + x * (b.up + b.down) * g, turns: 1.6, flat: 0.3 }), { wide: (x) => 0.2 * Math.sin(x * Math.PI) ** 0.8, mat: 1, k: 0.6 * f, seed: i, a: mixC(b.A, [0.2, 0.7, 1], 0.4) });
      serpent(b, 1.5, clamp(q * 3.4 + 0.1), f, true, [0, -1.1 + rise, 0.3], 2.1);
      b.bits({ n: 1100, way: 'burst', age: s, life: 1.8, at: [0, -1.2, 0], dir: [0, 1, 0], cone: 0.5, v: [1.6, 7], drag: 0.8, grav: 3.6, size: [0.01, 0.045], long: 0.8, br: 1.9 }).bits({ n: 900, way: 'helix', r: [1.3, 0.5], box: [0, 2.6, 0], w: 2, arms: 3, cone: 0.9, life: 1.1, size: [0.008, 0.034], long: 0.5, br: 1.8 * f, c: [b.W, b.B, b.A] });
      b.wave(seg(q, 0, 0.36), 3.2).wave(seg(q, 0.05, 0.6), 3.2, { flat: 0.24, at: [0, -1.2] }); b.post.rays = 0.6 * f;
    },
  },
  arrow: {
    idle(b) { wings(b, 0.95, 0.8 + 0.12 * Math.sin(b.t * 1.4), 0.7, [0, 0.1, -0.2]); b.prop('icon/arrow', { size: 0.92, at: [0, Math.sin(b.t * 1.2) * 0.05, 0.1], m: turn(0, Math.sin(b.t * 0.7) * 0.5, -0.6), halo: 1.2, rim: 1, em: 0.55, sweep: (b.t * 0.4) % 2.2 - 0.4 }).bits({ n: 60, way: 'orbit', r: [0.3, 1.2], box: [0, 0.8, 0], w: 0.7, size: [0.01, 0.035], tw: 0.9, br: 1.9, c: GOLD }); },
    // 箭从远处射来，贴着脸穿过去，拖一整条光
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 1), e = clamp(q / 0.3), an = -0.72, dx = Math.sin(-an), dy = Math.cos(an);
      wings(b, 2.1, out(seg(q, 0, 0.25)), 1.1 * f, [0, 0.1, -0.5]);
      b.field('warp', { k: 0.8 * f, x: [30, 2.2, 0.35], g: 1.1 }).field('beam', { k: 0.6 * f, x: [b.up + 0.3, 0.8, 0, 1] });
      const L = (e - 0.35) * 7; if (e < 1) b.prop('icon/arrow', { size: 1.5, at: [dx * L, dy * L, -1 + e * 2.4], m: turn(0, 0, an), halo: 2, rim: 1.6, em: 1.2, flash: 0.3 });
      b.band(Array.from({ length: 14 }, (_, i) => { const l = -3.4 + (i / 13) * (L + 3.4); return [dx * l, dy * l] as [number, number]; }), { wide: (g) => 0.06 + g * 0.2, mat: 0, k: 1.8 * (1 - seg(q, 0.2, 0.7)), fade: (g) => 0.25 + g * g, over: true });
      for (let i = 0; i < 6; i++) { const h = q - 0.1 - i * 0.06, x = (i - 2.5) * 0.7, v = clamp(h * 6); if (h > 0 && v < 1) b.band([[x - dx * 1.4 + dx * v * 6 - dx * 3, dy * (v * 6 - 3) - dy * 1.4], [x + dx * (v * 6 - 3), dy * (v * 6 - 3)]], { wide: (g) => 0.03 + g * 0.06, mat: 0, k: 1.6 * (1 - v), fade: (g) => g }); }
      b.spray(s, { n: 1500, v: 5.4, life: 1.7, c: GOLD, grav: 1 }).bits({ n: 60, way: 'burst', age: s, life: 2.3, v: [1, 3.6], drag: 1.7, grav: 0.5, turb: 0.3, spr: 'feather', solid: 0.6, size: [0.06, 0.16], spin: 3, flip: 3, br: 1.8, c: GOLD, fout: 0.7 }).wave(seg(q, 0, 0.34), 3.4).wave(seg(q, 0.1, 0.5), 2.6, { k: 0.6, w: 0.14 }); b.post.rays = 0.8 * f;
    },
  },
  plasma: {
    seal: 0,
    idle(b) { b.field('orb', { k: 0.9, x: [0, 0.46], g: 1 }); crackle(b, { n: 4, r: 1.1, k: 0.7 }); for (let i = 0; i < 7; i++) { const T = b.t * 2.6 + i * 0.37, c = Math.floor(T), f = T - c, a = b.r(i, c) * TAU, x = (b.r(i, c + 1) - 0.5) * 1.2, y = (b.r(i, c + 2) - 0.5) * 1.2; b.wire([[x - Math.cos(a) * 1.2, y - Math.sin(a) * 1.2], [x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2]], 0.03, (1 - f) ** 2 * 1.4); } },
    // 一秒一亿拳：光线从四面八方织成一张网
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.62, 0.95), N = 34;
      crackle(b, { n: 7, r0: 0.2, r: 1.9, k: f, fork: 5, every: 0.3 }).field('warp', { k: 0.8 * f, x: [44, 3, 0.2], g: 1 });
      for (let i = 0; i < N; i++) { const T = s * 5.2 + b.r(i, 1), c = Math.floor(T), e = T - c, a = (Math.floor(b.r(i, c + 3) * 6) / 6) * Math.PI + (b.r(i, c + 5) - 0.5) * 0.2, o_ = (b.r(i, c + 7) - 0.5) * 4.4, nx = -Math.sin(a), ny = Math.cos(a), L = 5.4, k = (1 - e) ** 1.6 * 2 * f, z = clamp(e * 7), x0 = nx * o_ - Math.cos(a) * L, y0 = ny * o_ - Math.sin(a) * L; if (k > 0.03) b.wire([[x0, y0], [x0 + Math.cos(a) * 2 * L * z, y0 + Math.sin(a) * 2 * L * z]], 0.045 + 0.05 * b.r(i, 6), k, { c: i % 4 ? b.A : b.B }); if (e < 0.4 && i % 3 === 0) { const l = (b.r(i, c + 9) - 0.5) * 3; b.star(nx * o_ + Math.cos(a) * l, ny * o_ + Math.sin(a) * l, 0.6 * (1 - e * 2.5), 3 * f); } }
      b.spray(s, { n: 1600, v: 7, life: 1, grav: 0 }).spray(s - 0.3, { n: 900, v: 6, life: 0.9, seed: 3 }).wave(seg(q, 0, 0.26), 3.4, { w: 0.14 }).wave(seg(q, 0.16, 0.44), 3.2, { w: 0.12 }).wave(seg(q, 0.32, 0.62), 3, { w: 0.12 }); b.post.rays = 0.6 * f; b.post.chroma += 0.004 * f;
    },
  },
  soul: {
    idle(b) { b.field('mist', { k: 0.55, x: [1.4, 0.9, 0.5, 0.25], g: 0.4 }); for (let i = 0; i < 4; i++) { const a = b.t * 0.6 + (i / 4) * TAU; wisp(b, Math.cos(a) * 0.72, Math.sin(a) * 0.3 - 0.05, 0.42, 0.9, i, Math.sin(a) * 0.5); } b.prop('icon/skull', { size: 0.42, at: [0, 0.05 + Math.sin(b.t) * 0.05, 0], m: turn(0, Math.sin(b.t * 0.6) * 0.5, 0), k: 0.8, spirit: true, halo: 1 }); },
    // 魂火从地下一道道冒上来，绕着积尸气的漩涡往里吸
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = out(seg(q, 0, 0.35));
      b.field('mist', { k: 1.05 * f, x: [1, 0.8, 0.22, 0.4], g: 0.9 }).field('spiral', { k: 0.95 * f, x: [2.4 * g, 0.2, 0.42], y: [-2.2], g: 0.9, at: [0, 0.9] });
      for (let i = 0; i < 11; i++) { const e = (b.t * 0.42 + b.r(i, 1)) % 1, a = b.r(i, 2) * TAU + e * 2.4, r = (1 - e) * 1.9 + 0.12, P: V3[] = []; for (let j = 0; j <= 26; j++) { const h = Math.max(0, e - (1 - j / 26) * 0.4), aa = b.r(i, 2) * TAU + h * 2.4, rr = (1 - h) * 1.9 + 0.12; P.push([Math.cos(aa) * rr + Math.sin(h * 11 + i) * 0.1, -2.3 + h * 3.2 + Math.sin(aa) * rr * 0.18, Math.sin(aa) * rr * 0.5]); } b.band(P, { wide: (x) => 0.27 * Math.sin(Math.min(1, x * 0.97) ** 1.6 * Math.PI), len: 1.8, mat: 4, k: 1.3 * f * hump(e, 0, 0.3, 1.1), seed: i }); const z = P[26]; if (i % 2) b.prop('icon/skull', { size: 0.2, at: z, m: turn(0, a, 0.3 * Math.sin(b.t * 3 + i)), k: f * hump(e, 0, 0.3, 1), spirit: true, halo: 1 }); else b.glow(z[0], z[1], 0.4, f * hump(e, 0, 0.3, 1)); void r; }
      b.bits({ n: 900 * f, way: 'gather', at: [0, 0.9, 0], life: 1.5, r: [1.6, 3.4], w: 3, size: [0.008, 0.03], long: 1.4, br: 1.9, box: [1, 0.7, 1] }).spray(s, { n: 800, v: 3.2, life: 2, grav: -0.8, turb: 0.5 }).wave(seg(q, 0, 0.42), 3, { k: 0.8 }); b.post.rays = 0.5 * f; b.post.heat = 0.8 * f;
    },
  },
  phoenix: {
    idle(b) { wings(b, 1.05, 0.85 + 0.12 * Math.sin(b.t * 1.7), 0.95, [0, -0.05, -0.1], 'fire'); b.field('fire', { k: 0.8, g: 0.62, x: [0, 1.1] }).bits({ n: 70, way: 'stream', box: [0.9, 0.3, 0.4], at: [0, -0.5, 0], v: [0.5, 1.6], w: 0.16, freq: 4, life: 1.6, size: [0.012, 0.045], long: 1, br: 2.2, tw: 0.4, c: [b.W, b.B, b.A] }); b.post.heat = 0.4; },
    // 展翅，整个人冲进镜头，身后一片火海
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.68, 1), g = back(seg(q, 0, 0.26)), z = 1 + inn(seg(q, 0.35, 0.75)) * 1.6;
      b.field('fire', { x: [1, 1.7], g: 1.7 * hump(q, 0, 0.3, 1.1), k: 1.05 * f }).field('fire', { x: [2, 1.5, 0.3 + out(seg(q, 0, 0.7)) * 2.4, 0.4], g: 1.3 * (1 - seg(q, 0.3, 0.8)) });
      wings(b, 2 * z, g, 1.25 * f, [0, -0.15 + q * 0.4, -0.2 + q * 0.5], 'fire'); beast(b, 'wing', 0.62 * z, 1, f, [0, 0.1 + q * 0.5, 0.2]);
      for (let i = -2; i < 3; i++) { const P: V3[] = Array.from({ length: 22 }, (_, j) => { const h = j / 21; return [i * (0.05 + h ** 1.5 * 0.62) + Math.sin(b.t * 3 + h * 4 + i) * 0.14 * h, -0.3 + q * 0.4 - h * (2 - Math.abs(i) * 0.3) * z, -0.1]; }); b.band(P, { wide: (h) => 0.03 + 0.12 * h ** 2, mat: 4, k: 1.3 * f, seed: i + 4, len: 1.6 }); const e = P[21]; b.glow(e[0], e[1], 0.34, 1.3 * f, b.B).star(e[0], e[1], 0.26, 1.5 * f); }
      b.bits({ n: 90, way: 'burst', age: s, life: 2.5, v: [1, 4.2], drag: 1.6, grav: 0.2, turb: 0.4, spr: 'feather', solid: 0.35, size: [0.07, 0.2], spin: 3, flip: 3, br: 2.2, c: [b.W, b.B, b.A], fout: 0.7 }).spray(s, { n: 1700, v: 5.6, life: 1.9, grav: -0.7, turb: 0.35, c: [b.W, b.B, b.A] }).bits({ n: 500, way: 'stream', at: [0, -b.down, 0], box: [b.ex, 0.3, 1], v: [1.4, 4], w: 0.3, life: 1.6, size: [0.01, 0.05], long: 1.4, br: 2.6 * f, c: [b.W, b.B, b.A] });
      b.wave(seg(q, 0, 0.4), 3.4).wave(seg(q, 0.36, 0.74), 3.6, { push: 0.08 }); b.post.heat = 1.5 * f; b.post.rays = 0.7 * f;
    },
  },
  rose: {
    seal: 0,
    idle(b) { for (let i = 0; i < 2; i++) b.band(vine(b, 1.2 + i * 1.5, 1.3, i, 1, 0.1, -0.85), { wide: (f) => 0.035 * (1 - f * 0.6), mat: 6, a: hue(130, 60, 40), b: hue(110, 50, 45), k: 0.9, seed: i }); b.glow(0, 0, 1.2, 0.22).prop('icon/rose', { size: 0.62, at: [0, 0.08, 0.1], m: turn(-0.3 + Math.sin(b.t * 0.6) * 0.15, Math.sin(b.t * 0.5) * 0.35, b.t * 0.1), halo: 0.45, rim: 0.25, em: 0.12 }).bits({ n: 34, way: 'fall', box: [b.full ? b.ex : 1.4, 1.4, 0.7], dir: [0.2, -1, 0], v: [0.12, 0.4], w: 0.2, freq: 1.2, spr: 'petal', solid: 0.85, size: [0.05, 0.12], spin: 1, flip: 1.6, br: 1.3, c: [[1, 0.5, 0.6], b.A, [0.7, 0.05, 0.2]] }); },
    // 三朵玫瑰脱手飞出：红的、黑的、白的，花瓣成风暴
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), red: [V3, V3, V3] = [[1, 0.55, 0.66], b.A, [0.62, 0.03, 0.16]];
      b.field('wind', { k: 0.5 * f, g: 1.3, r: 1.2 }).field('mist', { k: 0.7 * f, x: [1.1, 0.8, 0.26, 0.25], g: 0.8 });
      for (let i = 0; i < 3; i++) { const e = clamp((q - i * 0.07) / 0.42), a = 2.3 - i * 0.75, r = out(e) * 1.9; if (e > 0 && e < 1) { const x = Math.cos(a) * r, y = Math.sin(a) * r - 0.2; b.band(Array.from({ length: 8 }, (_, j) => { const h = r * (j / 7); return [Math.cos(a) * h, Math.sin(a) * h - 0.2] as [number, number]; }), { wide: (h) => h * 0.12, mat: 0, k: 1.2 * (1 - e), fade: (h) => h * h }); b.prop(i === 1 ? 'icon/blackrose' : 'icon/rose', { size: 0.4 + e * 0.5, at: [x, y, e * 1.1], m: turn(-0.3, 0.3 * Math.sin(s * 6), s * 9), k: 1 - inn(e), dis: seg(e, 0.6, 1), halo: 0.9, rim: 0.5, em: 0.2, tone: i === 2 ? [1.6, 1.5, 1.5] : [1, 1, 1] }); } }
      b.bits({ n: 420, way: 'orbit', r: [0.3, 2.9 * out(seg(q, 0, 0.4)) + 0.2], box: [0, 2.2, 0], w: 3.2, spr: 'petal', solid: 0.9, size: [0.05, 0.17], spin: 4, flip: 3.4, br: 1.5 * f, c: red, turb: 0.3 }).bits({ n: 160, way: 'burst', age: s, life: 2.4, v: [1, 5], drag: 1.6, grav: 0.4, turb: 0.4, spr: 'petal', solid: 0.9, size: [0.06, 0.2], spin: 5, flip: 4, br: 1.6, c: red, fout: 0.6 }).spray(s, { n: 1000, v: 4.4, life: 1.6, grav: 0.2 });
      b.wave(seg(q, 0, 0.4), 3.2).wave(seg(q, 0.18, 0.6), 2.8, { k: 0.6 }); b.post.rays = 0.5 * f;
    },
  },
  horn: {
    seal: 0,
    idle(b) { const w = Math.sin(b.t * 0.9) * 0.06; b.field('aura', { k: 0.7, x: [0.85, 0.9] }); for (const s of [-1, 1]) b.prop('icon/horn', { size: 0.62, at: [s * 0.46, 0.05 + w, 0], m: turn(0, s < 0 ? 0 : Math.PI, 0), halo: 1, rim: 0.9, em: 0.35, sweep: (b.t * 0.35) % 2.2 - 0.4 }); b.bits({ n: 60, way: 'orbit', r: [0.4, 1.3], box: [0, 0.6, 0], w: 0.6, size: [0.01, 0.035], tw: 0.8, br: 1.9, c: GOLD }); },
    // 抱着双臂不动，下一瞬整面空气被撞出去
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.62, 0.95), e = out(seg(q, 0, 0.2)), z = 0.75 + inn(seg(q, 0, 0.36)) * 1.5;
      b.field('warp', { k: 1.25 * f, x: [26, 3.4, 0.3], g: 1.4 }).field('quake', { k: 0.8 * f, x: [-1.0], g: 1.1 * e }).field('mist', { k: 0.6 * f, x: [1.1, 0.8, 0.25, 0.2], g: 1 });
      if (q < 0.46) for (const m of [-1, 1]) b.prop('icon/horn', { size: 0.85 * z, at: [m * 0.62 * z, 0.05, Math.min(1.2, (z - 0.75) * 0.7)], m: turn(0, m < 0 ? 0 : Math.PI, 0), k: 1 - seg(q, 0.24, 0.36), dis: seg(q, 0.2, 0.36), halo: 1.3, rim: 0.8, em: 0.4, flash: Math.exp(-s * 12) * 0.6 });
      for (let i = 0; i < 4; i++) b.wave(seg(q, i * 0.075, 0.28 + i * 0.1), 3.8, { w: 0.34, push: 0.1, k: 1.1 - i * 0.15 });
      b.spray(s, { n: 2000, v: 8, life: 1.2, c: GOLD, grav: 0.6 }).bits({ n: 90, way: 'burst', age: s, life: 1.8, at: [0, -0.9, 0], dir: [0, 0.7, 0.3], cone: 0.6, v: [2, 7], drag: 0.8, grav: 3.6, spr: 'rock', solid: true, size: [0.05, 0.22], spin: 7, flip: 4, br: 1.3, c: [[1, 0.88, 0.66], [0.66, 0.5, 0.34], [0.3, 0.22, 0.16]] }); b.post.rays = 1 * f; b.post.chroma += 0.006 * f;
    },
  },
  sword: {
    seal: 4,
    idle(b) { b.field('beam', { k: 0.6, x: [2, 0.4, 0.05, 0.7] }).prop('arm/sword', { size: 1, at: [0, Math.sin(b.t) * 0.04, 0.1], m: turn(0, Math.sin(b.t * 0.6) * 0.6, 0), halo: 1.3, rim: 1.1, em: 0.6, sweep: (b.t * 0.4) % 2.2 - 0.4 }).bits({ n: 70, way: 'stream', at: [0, -0.4, 0], box: [0.5, 0.6, 0.4], v: [0.3, 1.2], w: 0.08, life: 1.6, size: [0.008, 0.03], long: 1.4, br: 2.1, tw: 0.5 }); },
    // 一刀从天劈到地，画面沿着刀口错开
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 1), e = out(clamp(q / 0.1)), an = 0.16, w = Math.exp(-s * 3.4), P: V3[] = Array.from({ length: 12 }, (_, i) => { const y = b.up + 0.4 - (i / 11) * (b.up + b.down + 0.8) * e; return [y * Math.sin(-an) * 1, y, 0.1]; });
      b.band(P, { wide: () => 0.05 + 0.5 * w, mat: 0, k: 2.4 * (0.25 + w) * f, over: true }).field('glass', { k: 0.6 * hump(q, 0.06, 0.16, 0.6), x: [1.8, 0.2 + q * 1.4, 0.7, 0.2], g: 1 }).field('quake', { k: 0.9 * f, x: [-1.05], g: 1.2 * out(seg(q, 0.06, 0.4)) }).field('beam', { k: 0.6 * f, x: [b.up + 0.4, 0.6, 0, 1] });
      b.field('slash', { x: [4, clamp((q - 0.08) / 0.6), 1.9, 0.9], y: [1.7, 0.18, 0], k: 1.2, over: true }).prop('arm/sword', { size: 1.9, at: [-0.2 * (1 - e), 1.6 - e * 2.1, 0.3], m: turn(0, 0, an + Math.PI), k: 1 - seg(q, 0.12, 0.3), dis: seg(q, 0.12, 0.3), halo: 2, rim: 1.6, em: 1.4, flash: 0.4 });
      for (const m of [-1, 1]) b.spray(s, { n: 900, v: 5.6, life: 1.4, dir: [m, 0.25, 0], cone: 0.4, seed: m + 3 }); b.bits({ n: 70, way: 'burst', age: s, life: 1.9, at: [0, -1, 0], dir: [0, 1, 0], cone: 0.55, v: [1.4, 5.6], drag: 0.7, grav: 4, spr: 'rock', solid: true, size: [0.04, 0.18], spin: 6, flip: 4, br: 1.3 }).spray(s, { n: 900, v: 5, at: [0, -1, 0], dir: [0, 1, 0], cone: 0.5, life: 1.4, grav: 2.4, seed: 8 });
      b.wave(seg(q, 0, 0.34), 3.4, { push: 0.09 }).wave(seg(q, 0.05, 0.5), 3.4, { flat: 0.22, at: [0, -1.1] }); b.post.rays = 0.8 * f;
    },
  },
  meteor: {
    seal: 0,
    idle(b) { b.field('aura', { k: 0.7, x: [0.72, 0.9] }).glow(0, 0, 0.9, 0.5); comets(b, 7, 1.1, { sp: 0.75, len: 0.7, w: 0.04 }); b.bits({ n: 70, way: 'burst', life: 1.1, v: [0.5, 2.4], size: [0.01, 0.034], long: 1.6, br: 2 }); },
    // 数不清的拳头从远处冲着镜头来
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 0.96), dur = b.dur;
      b.field('warp', { k: 1.05 * f, x: [40, 2.6, 0.12], g: 1.2 });
      for (let i = 0; i < 26; i++) { const t0 = (i / 26) * 0.62, d = (q - t0) * dur; if (d < 0 || d > 0.42) continue; const e = d / 0.42, a = i * 2.4 + b.r(i, 1), r1 = 0.4 + b.r(i, 2) * 1.7, x = Math.cos(a) * r1, y = Math.sin(a) * r1 * 1.3, z = -2.4 + inn(Math.min(1, e * 1.5)) * 4.4; if (e < 0.66) { b.band([[x * 0.2, y * 0.2, -3], [x, y, z]], { wide: (g) => 0.03 + g * 0.12, mat: 0, k: 1.7, fade: (g) => g * g, a: i % 3 ? b.A : b.B }); b.glow(x * 3.2 / Math.max(0.3, 3.2 - z), y * 3.2 / Math.max(0.3, 3.2 - z), 0.35 + e * 0.5, 1.1).star(x * 3.2 / Math.max(0.3, 3.2 - z), y * 3.2 / Math.max(0.3, 3.2 - z), 0.3 + e * 0.7, 1.6); } else { const X = x * 2, Y = y * 2; b.wave((e - 0.66) / 0.34, 1.2, { at: [X, Y], w: 0.12, k: 0.9, push: 0.04 }); } b.spray(d - 0.24, { at: [x * 1.8, y * 1.8, 0.4], n: 150, v: 4, life: 0.55, seed: i }); }
      const g = seg(q, 0.62, 0.78); if (g > 0) { const d = (q - 0.7) * dur; if (d < 0) b.glow(0, 0, 0.4 + g * 2, 2.4, b.W); else b.field('boom', { q: d / 0.9, x: [2.2], over: true }).field('flare', { k: 1.7 * Math.exp(-d * 5), over: true }).wave(d / 0.7, 3.6, { push: 0.1 }).spray(d, { n: 1700, v: 7, life: 1.2, seed: 60 }); }
      b.post.rays = 0.7 * f; void s;
    },
  },
  chain: {
    idle(b) { for (let i = 0; i < 2; i++) b.band(coil(60, b.t * (i ? -0.7 : 0.7), { r: () => 0.86 - i * 0.2, y: (f) => -0.75 + f * 1.5, turns: 1.5, ph: i * 2, flat: 0.32 }), { wide: () => 0.11, mat: 7, k: 1, seed: i, fade: (f) => Math.min(1, f * 8, (1 - f) * 8) }); b.field('spiral', { k: 0.5, x: [0.8, 0.2, 0.4], y: [0.6] }).bits({ n: 60, way: 'orbit', r: [0.5, 1.3], box: [0, 0.7, 0], w: 0.7, size: [0.01, 0.035], tw: 0.9, br: 1.8 }); },
    // 锁链从星云里一条条射出来，绞成一张网，再一收
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.72, 1), pull = inn(seg(q, 0.5, 0.64));
      b.field('spiral', { k: 1 * f, x: [2.6, 0.3 + q, 0.7], y: [1.4], g: 0.9 });
      for (let i = 0; i < 9; i++) { const e = out(clamp((q - i * 0.028) * 5)), a = (i / 9) * TAU + b.r(i, 1) * 0.5, L = 3.8 * e * (1 - pull * 0.45), bend = (b.r(i, 2) - 0.5) * 1.4; if (e <= 0) continue; const P: V3[] = Array.from({ length: 30 }, (_, j) => { const h = j / 29, aa = a + bend * h * (1 - pull) + Math.sin(h * 7 - b.t * 5 + i) * 0.05 * (1 - e * 0.6); return [Math.cos(aa) * L * h, Math.sin(aa) * L * h, Math.sin(h * 3 + i) * 0.6]; }); b.band(P, { wide: (h) => 0.09 + h * 0.07, mat: 7, k: f, seed: i }); const z = P[29]; b.star(z[0], z[1], 0.4, 1.6 * (1 - seg(q, 0.1, 0.4))); }
      for (let i = 0; i < 2; i++) b.hoop(1.5 - pull * 0.9, turn(1.1 + i * 0.5, 0.3 * i, b.t * (i ? -1.4 : 1.4)), [0, 0, 0], 0.14, f * seg(q, 0.12, 0.3), { mat: 7 });
      const d = (q - 0.62) * b.dur; b.wave(seg(q, 0.62, 0.95), 3.4, { push: 0.09 }).spray(d, { n: 1500, v: 6, life: 1.3, seed: 4 }).spray(s, { n: 1000, v: 5, life: 1.3 }).wave(seg(q, 0, 0.3), 3).bits({ n: 60, way: 'burst', age: d, life: 1.6, v: [1.4, 5], drag: 1.2, grav: 2.4, spr: 'link', solid: true, size: [0.06, 0.14], spin: 8, flip: 5, br: 1.4 }); if (d > 0) b.field('flare', { k: 1.5 * Math.exp(-d * 6), over: true }); b.post.rays = 0.6 * f;
    },
  },
  goddess: {
    seal: 12,
    idle(b) { b.field('beam', { k: 0.75, x: [2, 0.6, 0.05, 0.9] }); wings(b, 0.95, 0.9, 0.65, [0, 0, -0.2]); b.prop('icon/shield', { size: 0.5, at: [0, 0, 0.1], m: turn(0, Math.sin(b.t * 0.7) * 0.45, 0), tone: [1.15, 1, 0.75], halo: 1.2, rim: 1, em: 0.35, sweep: (b.t * 0.36) % 2.2 - 0.4 }).hoop(0.9, turn(1.2, 0, 0.1), [0, 0.62, 0], 0.035, 1).bits({ n: 70, way: 'stream', box: [0.8, 0.9, 0.4], v: [0.15, 0.6], w: 0.08, life: 2.2, size: [0.01, 0.04], tw: 0.7, br: 1.9, c: GOLD }); },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = back(seg(q, 0, 0.3));
      b.field('beam', { k: 1 * f, x: [b.up + 0.4, 0.95, 0.24 * hump(q, 0, 0.12, 0.9), 1.1] }).field('orb', { x: [1, 1.5 * g], k: 0.8 * f, q: seg(q, 0, 0.5), g: 1 });
      for (let i = 0; i < 2; i++) b.field('sigil', { x: [12 - i * 4, 0.72, i ? -0.7 : 0.6, 2.2 - i * 0.7], at: [0, -1.2 + i * 2.7], g: out(seg(q, i * 0.1, 0.4)) * 1.2, k: 0.75 * f, seed: i * 0.3 });
      wings(b, 2.3, g, 1.05 * f, [0, 0, -0.5]); b.prop('icon/shield', { size: 0.86 * g, at: [0, 0, 0.4], m: turn(0, (1 - out(seg(q, 0, 0.4))) * 5, 0), tone: [1.2, 1, 0.72], k: f, halo: 1.8, rim: 1.4, em: 0.6, sweep: q * 3 - 0.3 });
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + b.t * 0.1, r0 = 1.75, r1 = r0 + (i % 2 ? 0.9 : 0.5) * g; b.wire([[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * r1, Math.sin(a) * r1]], 0.045, 0.8 * f); }
      b.bits({ n: 80, way: 'burst', age: s, life: 2.6, v: [0.9, 3.8], drag: 1.6, grav: 0.35, turb: 0.3, spr: 'feather', solid: 0.6, size: [0.06, 0.17], spin: 3, flip: 3, br: 1.9, c: [WHT, b.W, [1, 0.86, 0.5]], fout: 0.7 }).spray(s, { n: 1500, v: 4.6, life: 2, grav: -0.3, c: GOLD }).wave(seg(q, 0, 0.42), 3.4).wave(seg(q, 0.14, 0.6), 3.2, { k: 0.7 }); b.post.rays = 1.1 * f;
    },
  },
  odin: {
    seal: 0,
    idle(b) { b.field('veil', { k: 1.05, x: [-0.5], g: 0.9 }).prop('arm/sword', { size: 0.92, at: [0, 0.02 + Math.sin(b.t * 0.8) * 0.03, 0.1], m: turn(0, Math.sin(b.t * 0.5) * 0.55, Math.PI), tone: [0.72, 1, 1.1], halo: 1.1, rim: 1.1, em: 0.45, sweep: (b.t * 0.36) % 2.2 - 0.4 }).bits({ n: 90, way: 'fall', box: [b.full ? b.ex : 1.4, 1.4, 0.8], dir: [0.3, -1, 0], v: [0.2, 0.7], w: 0.14, size: [0.01, 0.036], br: 1.6, tw: 0.4, c: [WHT, b.W, b.A] }); },
    // 极光垂到地面，巨剑从天上落下来插进冰原
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.72, 1), e = inn(clamp(q / 0.16)), d = (q - 0.16) * b.dur;
      b.field('veil', { k: 1.35 * f, x: [-1.1], g: 1.25 }).prop('arm/sword', { size: 2, at: [0, 3.6 - e * 3.5, -0.1], m: turn(0, 0.2, Math.PI), k: f, dis: seg(q, 0.66, 0.92), tone: [0.75, 1.05, 1.15], halo: 1.7, rim: 1.5, em: 0.8, flash: d > 0 ? Math.exp(-d * 9) * 0.7 : 0 });
      if (d > 0) { b.field('ice', { k: 0.95 * f, g: 0.3 + back(seg(d, 0, 0.35)) * 0.95, x: [13, 0.2], at: [0, -1.55] }).field('quake', { k: 0.8 * f, x: [-1.35], g: 1.25 * out(seg(d, 0, 0.6)) }); for (let i = 0; i < 2; i++) b.field('sigil', { x: [i ? 3 : 9, 0.74, i ? 0.9 : -0.5, 2.1 - i * 0.8], at: [0, -1.5 + i * 0.4], g: out(seg(d, 0.05 + i * 0.1, 0.6)) * 1.2, k: 0.9 * f, seed: i * 0.4 }); b.wave(d / 0.8, 3.6, { at: [0, -1.5], push: 0.09 }).wave(d / 1, 3.6, { flat: 0.22, at: [0, -1.5] }).spray(d, { n: 1500, at: [0, -1.5, 0], dir: [0, 1, 0], cone: 0.6, v: 6, life: 1.7, grav: 2 }).bits({ n: 120, way: 'burst', age: d, at: [0, -1.5, 0], dir: [0, 1, 0], cone: 0.5, life: 1.8, v: [1.4, 5.8], drag: 1, grav: 2.8, spr: 'shard', solid: 0.85, size: [0.05, 0.22], spin: 6, flip: 5, br: 1.5, c: [WHT, b.W, b.A], fout: 0.5 }); b.post.flash = Math.max(b.post.flash, Math.exp(-d * 18) * 0.6); }
      b.bits({ n: 420, way: 'fall', box: [b.ex, b.up + 0.6, 1.5], dir: [0.5, -1, 0], v: [0.6, 2], w: 0.2, size: [0.01, 0.045], br: 1.6 * f, c: [WHT, b.W, b.A] }); b.post.rays = 0.6 * f; void s;
    },
  },
  hades: {
    seal: 5,
    idle(b) { b.field('mist', { k: 0.8, x: [1.3, 0.9, 0.45, 0.45], g: 0.45 }).field('hole', { k: 0.85, x: [0.42, 0.25, 0.3], at: [0, 0.35], over: true }); wings(b, 1, 0.85 + 0.1 * Math.sin(b.t), 0.9, [0, -0.05, -0.2], 'dark'); b.bits({ n: 26, way: 'fall', box: [b.full ? b.ex : 1.4, 1.4, 0.7], dir: [0.1, -1, 0], v: [0.12, 0.36], w: 0.2, spr: 'feather', solid: true, size: [0.06, 0.14], spin: 1, flip: 1.5, br: 0.42, c: [mulC(b.A, 0.5), mulC(b.B, 0.35), b.A] }).bits({ n: 50, way: 'orbit', r: [0.4, 1.3], box: [0, 0.7, 0], w: -0.6, size: [0.01, 0.034], tw: 0.9, br: 1.6 }); },
    // 日蚀：黑日升起来，六翼张开，黑羽像下雪
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.72, 1), g = out(seg(q, 0, 0.36));
      b.field('mist', { k: 1.15 * f, x: [0.95, 0.75, 0.2, 0.6], g: 0.7 }).field('hole', { k: 1 * f, x: [0.35 + 0.75 * g, 0.2 + q * 0.3, 0.24], at: [0, 0.75], g: 1.15 }); for (let i = 0; i < 3; i++) wings(b, (2.4 - i * 0.55) * (0.5 + 0.5 * g), g, (1.1 - i * 0.12) * f, [0, -0.1 - i * 0.42, -0.4 + i * 0.12], 'dark');
      b.field('sigil', { x: [5, 0.72, -0.7, 2.2], at: [0, -1.3], g: g * 1.2, k: 0.9 * f }); fall(b, 3, { k: 0.8 * hump(q, 0.02, 0.15, 0.6), seed: 3 });
      b.bits({ n: 210, way: 'fall', box: [b.ex, b.up + 0.6, 1.3], dir: [0.15, -1, 0], v: [0.4, 1.4], w: 0.3, spr: 'feather', solid: true, size: [0.07, 0.24], spin: 2, flip: 2, br: 0.55 * f, c: [mulC(b.A, 0.6), mulC(b.B, 0.4), b.A] }).bits({ n: 120, way: 'burst', age: s, life: 2.4, v: [1, 4.6], drag: 1.5, grav: 0.4, turb: 0.4, spr: 'feather', solid: true, size: [0.07, 0.2], spin: 4, flip: 3, br: 0.7, c: [b.A, mulC(b.B, 0.4), mulC(b.A, 0.3)] }).bits({ n: 1000 * f, way: 'gather', at: [0, 0.75, 0], life: 1.3, r: [1.6, 3.6], w: 2.6, size: [0.007, 0.028], long: 1.7, br: 2 }).spray(s, { n: 800, v: 4.6, life: 1.6 });
      b.wave(seg(q, 0, 0.42), 3.2).wave(seg(q, 0.2, 0.65), 3.2, { k: 0.6 }); b.post.rays = 0.7 * f;
    },
  },
  foxfire: {
    idle(b) { b.field('mist', { k: 0.4, x: [1.5, 0.9, 0.6, 0.15], g: 0.5 }); for (let i = 0; i < 6; i++) { const a = b.t * 0.8 + (i / 6) * TAU, z = Math.sin(a); wisp(b, Math.cos(a) * 0.86, z * 0.26 - 0.05 + Math.sin(b.t * 1.6 + i) * 0.06, 0.34 + z * 0.08, 0.95, i, z * 0.5); } b.glow(0, 0, 0.8, 0.4); },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.68, 1), g = out(seg(q, 0, 0.3)), burst = seg(q, 0.42, 0.95);
      b.field('fire', { x: [2, 1.4, 0.3 + out(seg(q, 0.4, 0.9)) * 2.4, 0.42], g: 1.5 * hump(q, 0.36, 0.48, 0.9), a: b.A, b: b.B }).field('mist', { k: 0.7 * f, x: [1.1, 0.8, 0.28, 0.2], g: 0.9 });
      for (let i = 0; i < 9; i++) { const a = b.t * 2.6 + (i / 9) * TAU, r = (0.6 + 1.0 * g) * (1 - inn(seg(q, 0.34, 0.42)) * 0.8) + burst * 2.6, z = Math.sin(a) * 0.6; if (burst < 1) { wisp(b, Math.cos(a) * r, Math.sin(a) * r * 0.5, 0.62 + z * 0.12, 1.25 * (1 - burst), i, z); b.band(Array.from({ length: 12 }, (_, j) => { const aa = a - (1 - j / 11) * 0.9; return [Math.cos(aa) * r, Math.sin(aa) * r * 0.5, z] as V3; }), { wide: (h) => 0.1 * h, mat: 0, k: 0.9 * (1 - burst), seed: i, fade: (h) => h * h }); } }
      const d = (q - 0.42) * b.dur; if (d > 0) b.field('flare', { k: 1.6 * Math.exp(-d * 6), over: true }); b.wave(seg(q, 0.42, 0.8), 3.4, { push: 0.08 }).wave(seg(q, 0, 0.3), 2.4, { k: 0.6 }).spray(d, { n: 1700, v: 6, life: 1.6, grav: -0.6, turb: 0.4 }).spray(s, { n: 700, v: 3.6, life: 1.4, grav: -0.5 }); b.post.heat = 0.9 * f; b.post.rays = 0.6 * f;
    },
  },
  orbit: {
    idle(b) { const t = b.t, ps: [number, number, V3][] = [[0.62, 0.07, b.A], [0.88, 0.11, b.B], [1.16, 0.09, mixC(b.A, WHT, 0.4)]]; b.field('orb', { x: [3, 0.26], k: 1, a: b.B, b: mixC(b.B, WHT, 0.4), g: 1 }); ps.forEach(([r, z, c], i) => { const m = turn(1.15 + i * 0.07, 0.2, 0.25); b.hoop(r, m, [0, 0, 0], 0.012, 0.55); const a = t * (0.9 - i * 0.22) + i * 2.1, x = Math.cos(a) * r, y = Math.sin(a) * r, X = m[0] * x + m[3] * y, Y = m[1] * x + m[4] * y; b.field('moon', { x: [z, 0, 0, -X * 2], at: [X, Y], a: c, w: mixC(c, WHT, 0.5), k: 1, g: 1.1, over: m[2] * x + m[5] * y > 0, seed: i * 0.3 }); }); b.bits({ n: 90, way: 'fall', box: [b.full ? b.ex : 1.6, 1.5, 0.8], v: [0.01, 0.05], size: [0.005, 0.022], tw: 1, br: 1.4 }); },
    // 行星连成一线，引力一紧，光环炸开
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = io(seg(q, 0, 0.36)), d = (q - 0.4) * b.dur;
      b.field('warp', { k: 0.8 * f, x: [34, 1.6, 0.6], g: 1.1 }).field('orb', { x: [3, 0.42 + 0.2 * g + (d > 0 ? 0.25 * Math.exp(-d * 2) : 0)], k: f, a: b.B, b: mixC(b.B, WHT, 0.4), g: 1.2 });
      for (let i = 0; i < 5; i++) { const r = 0.85 + i * 0.42, m = turn(1.05 + (1 - g) * i * 0.12, 0.2, 0.3), a = (1 - g) * (3 + i) + 0.95, x = Math.cos(a) * r, y = Math.sin(a) * r, X = m[0] * x + m[3] * y, Y = m[1] * x + m[4] * y, c = [b.A, b.B, [1, 0.8, 0.55] as V3, mixC(b.A, WHT, 0.5), hue(280)][i]; b.hoop(r * (1 + (d > 0 ? d * 0.4 : 0)), m, [0, 0, 0], 0.018 + (d > 0 ? 0.05 * Math.exp(-d * 3) : 0), (0.7 + (d > 0 ? 2 * Math.exp(-d * 3) : 0)) * f); if (f > 0) b.field('moon', { x: [0.1 + (i % 3) * 0.06, 0, 0, -X], at: [X, Y], a: c, w: mixC(c, WHT, 0.5), k: f, g: 1.1, over: true, seed: i * 0.23 }); }
      if (d > 0) { b.field('flare', { k: 1.7 * Math.exp(-d * 4.5), over: true }).wave(d / 0.8, 3.8, { push: 0.1 }).wave(d / 1.1, 3.6, { flat: 0.3, k: 1.1 }).spray(d, { n: 1700, v: 6.4, life: 1.6, grav: 0 }); }
      b.bits({ n: 1200, way: 'disk', r: [0.5, 2.8], w: 1.6, size: [0.006, 0.026], br: 1.7 * f, tw: 0.4, m: turn(1.05, 0.2, 0.3) }).spray(s, { n: 500, v: 4, life: 1.2 }); b.post.rays = 0.8 * f;
    },
  },
  starry: {
    idle(b) { b.field('mist', { k: 0.55, x: [1.3, 0.9, 0.5, 0.1], g: 0.6 }).bits({ n: 320, way: 'disk', r: [0.05, 1.35], w: 0.6, size: [0.006, 0.026], br: 1.7, tw: 0.7, m: turn(1.1, 0, 0.35) }).bits({ n: 16, way: 'orbit', r: [0.3, 1.2], box: [0, 0.5, 0], w: 0.4, spr: 'spark', size: [0.06, 0.2], tw: 1, br: 1.8 }).glow(0, 0, 0.55, 0.9, b.W); },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), g = out(seg(q, 0, 0.4));
      b.field('mist', { k: 1 * f, x: [1, 0.8, 0.22, 0.1], g: 1 }).field('spiral', { k: 0.9 * f, x: [2.6 * g + 0.3, 0.35 + q, 0.55], y: [1.2], g: 0.9 }); comets(b, 16, 1.5 * f, { sp: 1.1, len: 1.5, w: 0.07 });
      b.bits({ n: 2000, way: 'disk', r: [0.1, 3.3 * g], w: 1.9, arms: 3, size: [0.007, 0.034], br: 2 * f, tw: 0.6, m: turn(0.95, 0, 0.35 + q) }).bits({ n: 70, way: 'burst', age: s, life: 2.4, v: [0.8, 4], drag: 1.7, grav: 0.2, spr: 'spark', size: [0.08, 0.32], br: 2.4, tw: 0.9, spin: 1 }).spray(s, { n: 1300, v: 5, life: 1.9, grav: 0.1 });
      b.wave(seg(q, 0, 0.42), 3.3).wave(seg(q, 0.16, 0.6), 3, { k: 0.6, w: 0.16 }); b.post.rays = 0.7 * f;
    },
  },
};
