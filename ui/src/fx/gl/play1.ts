// 元素使的十二样。idle：平时待在卡上的样子；hit：放出来以后，q 从 0 走到 1。
import { creep, flash, snaps, tree } from './arcs';
import { clamp, hue, hump, mixC, mulC, seg, turn, type Line, type Scene, type V3 } from './scene';
import { back, inn, io, out, TAU } from '../kit';

export type Play = { idle(b: Scene): void; hit(b: Scene, q: number): void; /** 蓄力时脚下的法阵有几个角；0：不要 */ seal?: number; /** 炸开那一下、中间那团光留几成（不写就是全亮） */ calm?: number; /** 起手有自己的一套动作 */ wind?(b: Scene, c: number): void; /** 不要那些通用的聚光、光球、星芒 */ bare?: boolean };
const WHT: V3 = [1, 1, 1];
/** 一条绕着轴往上盘的路 */
export const coil = (n: number, t: number, o: { r: (f: number) => number; y: (f: number) => number; turns: number; flat?: number; ph?: number }): V3[] => Array.from({ length: n }, (_, i) => { const f = i / (n - 1), a = f * TAU * o.turns + t + (o.ph || 0), r = o.r(f); return [Math.cos(a) * r, o.y(f) + Math.sin(a) * r * (o.flat ?? 0.22), Math.sin(a) * r * 0.8]; });
/** 从 a 到 b 随便弯一弯的藤 / 触手 */
export const vine = (b: Scene, ang: number, len: number, i: number, wob = 1, x = 0, y = 0): V3[] => { const P: V3[] = [[x, y, 0]]; let a = ang; for (let k = 1; k <= 26; k++) { const f = k / 26; a += (Math.sin(f * 5 + b.r(i, 7) * 9 + b.t * 0.9) * 0.16 + (b.r(i, 8) - 0.5) * 0.1) * wob; const p = P[k - 1]; P.push([p[0] + Math.cos(a) * len / 26, p[1] + Math.sin(a) * len / 26, Math.sin(f * 4 + i) * 0.3]); } return P; };
export const grown = (P: V3[], k: number) => P.slice(0, Math.max(2, Math.round(P.length * clamp(k))));

/** 电的端点：绕着主角站一圈，自己慢慢飘 */
const nodes = (b: Scene): V3[] => Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + b.r(i, 91) * 0.6 + Math.sin(b.t * 0.23 + i) * 0.12, r = 0.75 + 0.5 * b.r(i, 92); return [Math.cos(a) * r, Math.sin(a) * r * 0.92, Math.sin(b.t * 0.4 + i * 2) * 0.35]; });

export const ELEMENTAL: Record<string, Play> = {
  fire: {
    idle(b) {
      b.field('fire', { k: 1.05, g: 0.8, x: [0, 1] }).field('fire', { k: 0.5, g: 0.42, x: [1, 0.85], seed: 0.4 });
      b.bits({ n: 70, way: 'stream', box: [0.6, 0.2, 0.4], at: [0, -0.7, 0], v: [0.5, 1.5], w: 0.16, freq: 4, life: 1.9, size: [0.012, 0.045], long: 1.2, br: 2.1, tw: 0.4, c: [b.W, b.B, b.A] });
      b.post.heat = 0.5;
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.55, 1);
      b.field('boom', { k: 1.15, q: seg(q, 0, 0.5), x: [2.1] });
      b.field('fire', { x: [2, 1.5, 0.3 + out(seg(q, 0, 0.75)) * 2.5, 0.5], g: 1.5 * (1 - seg(q, 0.3, 0.85)) });
      b.field('fire', { x: [0, 1.7], g: 1.9 * hump(q, 0.02, 0.25, 0.95), k: 1.1 * f, at: [0, -0.35], r: 1.25 });
      b.field('fire', { x: [1, 1.5], g: 1.3 * hump(q, 0.05, 0.3, 1), k: f, seed: 0.3 });
      b.wave(seg(q, 0, 0.4), 3).spray(s, { n: 1500, v: 5.2, grav: -0.5, life: 1.8, c: [b.W, b.B, b.A], turb: 0.35 });
      b.bits({ n: 420, way: 'stream', box: [b.ex, 0.3, 1.1], at: [0, -b.down, 0], v: [1.2, 3.6], w: 0.3, freq: 3, life: 1.7, size: [0.01, 0.05], long: 1.5, br: 2.6 * f, tw: 0.4, c: [b.W, b.B, b.A] });
      b.bits({ n: 26, way: 'burst', age: s, life: 1.9, v: [1, 3.6], grav: 2.2, drag: 1, spr: 'rock', solid: true, size: [0.03, 0.09], spin: 8, flip: 5, c: [b.B, mulC(b.A, 0.7), [0.05, 0.02, 0.02]], br: 1.6 });
      b.post.heat = 1.4 * f; b.post.rays = 0.5 * f;
    },
  },
  bolt: {
    seal: 0, calm: 0.35,
    // 平时：几个看不见的端点，电丝在它们之间慢慢爬，电荷顺着走；隔一阵子才啪地跳一下
    idle(b) {
      const N = nodes(b), small = b.R < 60;
      b.field('mist', { k: 0.26, x: [1.3, 1, 1.1, 0.08], g: 0.5 });
      b.web(creep(b, (small ? [[0, 3], [1, 4], [2, 5]] : [[0, 3], [1, 4], [2, 5], [3, 6], [4, 0]]).map(([i, j]) => [N[i], N[j]]), { k: 0.55, w: 0.045 }));
      b.web(snaps(b, small ? 2 : 3, 1.5, (id) => { const i = Math.floor(b.r(id, 71) * N.length), j = (i + 2 + Math.floor(b.r(id, 72) * 3)) % N.length; return [N[i], N[j]]; }, { fork: small ? 3 : 5, k: 0.95 }));
      b.bits({ n: 46, way: 'orbit', r: [0.35, 1.3], box: [0, 0.6, 0], w: 0.9, size: [0.006, 0.018], long: 1.2, tw: 0.8, br: 1.5, turb: 0.25, m: turn(0.5, 0, 0.3) });
    },
    // 放出来：先从中间劈到最近的几个点，再一个点接一个点连成一张网，最后整张网一起过载，电往天上走
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.6, 0.98), wide = Math.min(b.ex * 0.86, 1.9), P: V3[] = Array.from({ length: 11 }, (_, i) => { const a = i * 2.399 + 0.6 + b.r(i, 81) * 0.5, r = 0.35 + 0.65 * Math.sqrt((i + 0.6) / 11); return [Math.cos(a) * r * wide, Math.sin(a) * r * wide * 0.95 - 0.12, (b.r(i, 82) - 0.5) * 0.9]; }), L: Line[] = [], over = 0.46 * b.dur, go = 0.05;
      const link = (a: V3, z: V3, t0: number, id: number, k: number, fork: number, w = 0.06) => { const e = s - t0; if (e < 0) return; const last = Math.max(0, s - over), hum = 0.16 * f * (0.6 + 0.4 * Math.sin(b.t * 23 + id * 3)) * Math.exp(-last * 5), v = (e < go ? 0.45 : flash(e - go, id) + hum) * k + (s > over ? flash(s - over - 0.02 * (id % 4), id + 1) * k : 0); if (v > 0.015) L.push(...tree(b, a, z, id, { g: e / go, k: v, fork, w, amp: 0.17 })); };
      // 天上的和地上的碰上了：一道通天的主闪，跟着才往四面跳
      if (!b.whip) { link([0.25, b.up + 0.2, 0], [0, 0, 0], 0, 190, 1.2, 9, 0.11); link([0, 0, 0], [-0.15, -b.down - 0.2, 0], 0, 191, 1.2, 7, 0.11); }
      for (let i = 0; i < 3; i++) link([0, 0, 0], P[i], 0.012 * i, 200 + i, 1, 5, 0.075);
      for (let i = 3; i < P.length; i++) { let n = 0, d = 9; for (let j = 0; j < i; j++) { const l = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (l < d) { d = l; n = j; } } link(P[n], P[i], 0.07 + i * 0.034, 220 + i, 0.9, 3); if (i % 2) link(P[i - 2], P[i], 0.13 + i * 0.036, 260 + i, 0.55, 2); }
      // 过载：每个点都往外放
      if (s > over) for (let i = 0; i < 7; i++) { const e = s - over - i * 0.016, p = P[(i * 3 + 1) % P.length], a = Math.atan2(p[1] + 0.3, p[0]) + (b.r(i, 84) - 0.5) * 0.5, r = 1.5 + 1.5 * b.r(i, 85); if (e > 0) { const v = flash(e - go, i) * 0.95 + 0.4 * +(e < go); if (v > 0.015) L.push(...tree(b, p, [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r + 0.35, 0.3], 300 + i, { g: e / go, k: v, fork: 7, w: 0.085, amp: 0.15 })); } }
      b.web(L, { len: 1.25 }).web(creep(b, [[P[4], P[7]], [P[2], P[9]], [P[5], P[10]], [P[3], P[8]]], { k: 0.6 * f, speed: 1.1, w: 0.05 }));
      // 端点：打到的那一下亮个小圈
      P.forEach((p, i) => { const e = s - (i < 3 ? 0.05 : 0.12 + i * 0.034), g = e < 0 ? 0 : Math.exp(-e * 3.2) * f; if (g > 0.02) { b.star(p[0], p[1], 0.05 + 0.09 * g, 1.5 * g); const r = Math.min(1, e / 0.4); if (r < 1) b.hoop(0.04 + 0.2 * out(r), turn(-0.9, 0, 0), p, 0.014, 0.9 * (1 - r)); } });
      b.field('mist', { k: 0.3 * f, x: [1, 0.8, 0.34, 0.08], g: 0.35 + 0.9 * flash(s) + 1.1 * flash(s - over) });
      b.wave(seg(s, over, over + 0.55), 3.2, { w: 0.09, k: 0.4, push: 0.035 });
      b.spray(s, { n: 520, v: 4.6, grav: 1.4, life: 0.95, size: 0.7 }).spray(s - over, { n: 900, v: 5.4, grav: 1.8, life: 1.1, turb: 0.15, size: 0.75, seed: 9 });
      b.bits({ n: 150, way: 'stream', box: [wide, 1.4, 0.8], at: [0, -0.6, 0], v: [0.3, 1.3], w: 0.1, freq: 2, life: 1.3, size: [0.005, 0.017], long: 1.3, tw: 0.8, br: 1.7 * f });
      b.post.light *= 1 + 0.22 * flash(s - over); b.post.chroma += 0.0014 * flash(s - over); b.post.rays = 0.22 * f;
    },
  },
  light: {
    seal: 8,
    idle(b) {
      b.field('beam', { k: 0.85, x: [2, 0.55, 0.13, 0.75], g: 1 + 0.12 * Math.sin(b.t * 2) }).glow(0, 0.1, 1.1, 0.35);
      b.bits({ n: 70, way: 'stream', box: [0.7, 1.1, 0.5], v: [0.1, 0.5], w: 0.08, life: 2.6, size: [0.01, 0.045], br: 1.6, tw: 0.9 }).bits({ n: 9, way: 'fall', spr: 'feather', box: [b.full ? b.ex : 1.3, 1.4, 0.6], dir: [0.1, -1, 0], v: [0.12, 0.3], w: 0.2, freq: 1.3, size: [0.06, 0.12], spin: 1, flip: 1.4, br: 0.8, solid: true, c: [WHT, b.W, b.A] });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.62, 1), w = 0.12 + 0.42 * hump(q, 0, 0.12, 0.8);
      b.field('beam', { x: [b.up + 0.3, 0.95, w, 1], k: 1.1 * f, g: 1 }).field('sigil', { x: [8, 0.72, 0.6, 1.9], at: [0, -1.2], g: out(seg(q, 0, 0.3)) * 1.2, k: 0.95 * f }).field('sigil', { x: [5, 0.72, -1, 1.1], at: [0, 1.1], g: out(seg(q, 0.08, 0.4)) * 1.2, k: 0.7 * f, seed: 0.5 });
      b.field('flare', { k: 0.9 * (1 - seg(q, 0.05, 0.5)), g: 1.3, over: true }).wave(seg(q, 0, 0.42), 3.4, { w: 0.4 }).wave(seg(q, 0.12, 0.6), 2.8, { flat: 0.24, at: [0, -1.2], w: 0.2 });
      b.spray(s, { n: 1500, v: 4.6, grav: -0.25, life: 1.9 });
      b.bits({ n: 520, way: 'helix', r: [1.2, 0.5], box: [0, 2.6, 0], w: 1.6, arms: 3, cone: 0.6, life: 1.5, size: [0.01, 0.04], long: 1, br: 2.4 * f, tw: 0.3 });
      b.bits({ n: 60, way: 'burst', age: s, life: 2.4, v: [1.2, 4], drag: 1.9, grav: 0.5, turb: 0.3, spr: 'feather', size: [0.06, 0.17], spin: 3, flip: 3, solid: 0.6, br: 1.7 * f, c: [WHT, WHT, b.W], fout: 0.7 });
      b.post.rays = 1.2 * f; b.post.light *= 1 + 0.35 * (1 - seg(q, 0, 0.3));
    },
  },
  void: {
    idle(b) {
      b.field('mist', { k: 0.6, x: [1.4, 1, 0.55, 0.3], g: 0.5 }).field('hole', { k: 1, x: [0.7, -0.3 + Math.sin(b.t * 0.3) * 0.06, 0.27], over: true });
      b.bits({ n: 130, way: 'orbit', r: [0.55, 1.5], w: 1.1, size: [0.006, 0.026], long: 1.8, br: 1.6, tw: 0.3, box: [0, 0.03, 0], m: turn(1.28, 0, -0.3) });
    },
    hit(b, q) {
      const s = b.s, z = 0.5 + 0.85 * back(seg(q, 0, 0.3)) , gone = seg(q, 0.62, 0.74), k = 1 - gone, tilt = -0.3 + q * 0.5;
      b.field('mist', { k: 1.15 * (1 - seg(q, 0.7, 1)), x: [1, 0.75, 0.24, 0.35], g: 1 });
      if (k > 0) b.field('hole', { k: 1, x: [z * (1 - inn(gone)), tilt, 0.27], g: 1.1, over: true });
      // 周围的一切都往里掉
      b.bits({ n: 1900 * k, way: 'gather', life: 1.05, r: [2.2, 4.4], w: 3.4, drag: 2.2, size: [0.007, 0.028], long: 2.1, br: 2.3 * k, fin: 0.2, fout: 0.1, box: [1, 0.55, 1] }).bits({ n: 460, way: 'orbit', r: [0.62 * z * 1.6, 2.6 * z], w: 2.6, size: [0.006, 0.024], long: 1.6, br: 2 * k, m: turn(1.28, 0, tilt) });
      b.bits({ n: 34 * k, way: 'gather', life: 1.3, r: [2.4, 4], w: 2.6, drag: 2, size: [0.03, 0.11], spr: 'rock', solid: true, spin: 6, flip: 4, br: 0.9, fin: 0.2, fout: 0.1, c: [b.A, mulC(b.A, 0.5), mulC(b.B, 0.3)] });
      if (gone > 0) { const e = seg(q, 0.72, 1); b.wave(e, 3.6, { w: 0.22, push: 0.09 }).field('flare', { k: 1.4 * (1 - seg(e, 0, 0.6)), g: 1, over: true }).spray(s - 0.72 * b.dur, { n: 1500, v: 7, grav: 0, life: 0.8, seed: 4 }); }
      if (b.full && k > 0) b.post.waves.push([b.cx / b.w, 1 - b.cy / b.h, z * 0.6 * b.R / b.h, -0.05 * k]);
      b.post.chroma += 0.003 * k; b.post.light *= 0.94;
    },
  },
  metal: {
    idle(b) {
      b.field('chrome', { k: 1, g: 0.95, x: [0.62] });
      b.bits({ n: 26, way: 'orbit', r: [0.75, 1.25], box: [0, 0.3, 0], w: 0.7, spr: 'shard', solid: true, size: [0.035, 0.1], spin: 1.5, flip: 2, br: 1.15, c: [[0.9, 0.93, 1], [0.75, 0.78, 0.86], b.A], m: turn(0.5, 0, 0.35) }).bits({ n: 46, way: 'orbit', r: [0.5, 1.4], box: [0, 0.5, 0], w: 0.5, size: [0.008, 0.03], tw: 1, br: 1.6 });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.6, 1), sil: [V3, V3, V3] = [[1, 1, 1], [0.78, 0.82, 0.92], [0.4, 0.42, 0.5]];
      b.field('chrome', { k: 1 - seg(q, 0.3, 0.55), g: 1 + out(seg(q, 0, 0.3)) * 1.6, x: [0.62] });
      b.bits({ n: 150, way: 'burst', age: s, life: 2, v: [1.6, 6], drag: 1.8, grav: 0.8, spr: 'shard', solid: true, size: [0.05, 0.22], spin: 5, flip: 6, br: 1.35, c: sil, fout: 0.6 });
      // 打铁一样的火星子
      const gold: [V3, V3, V3] = [[1, 0.98, 0.85], [1, 0.7, 0.24], [0.9, 0.26, 0.06]];
      b.spray(s, { n: 1500, v: 7.2, grav: 4.2, life: 1.3, c: gold, drag: 1.3 }).spray(s - 0.25, { n: 800, v: 6, grav: 4.5, life: 1.2, at: [0.7, 0.3, 0.4], dir: [-1, 0.6, 0.2], cone: 0.5, c: gold, seed: 3 }).spray(s - 0.45, { n: 800, v: 6, grav: 4.5, life: 1.2, at: [-0.8, -0.2, 0.4], dir: [1, 0.7, 0.2], cone: 0.5, c: gold, seed: 5 });
      b.field('slash', { x: [3, clamp(q / 0.62), 1.9, 0.6], y: [2.2, 0.22, 0], k: 1.2, over: true, w: [1, 1, 1] });
      b.wave(seg(q, 0, 0.36), 3).wave(seg(q, 0.18, 0.5), 2.4, { w: 0.14, k: 0.7 }); b.post.rays = 0.4 * f;
    },
  },
  grass: {
    idle(b) {
      for (let i = 0; i < 3; i++) b.band(vine(b, 0.5 + i * 1.9, 1.5, i, 1.2, 0, -0.5), { wide: (f) => 0.05 * (1 - f * 0.8), mat: 6, k: 0.95, seed: i });
      b.field('aura', { k: 0.4, x: [0.8, 0.35] });
      b.bits({ n: 34, way: 'orbit', r: [0.35, 1.2], box: [0, 0.7, 0], w: 0.35, spr: 'leaf', solid: true, size: [0.055, 0.13], spin: 1.4, flip: 1.6, br: 1.1, m: turn(0.3, 0, 0.2), mix: 0.25 }).bits({ n: 60, way: 'stream', box: [1.2, 0.9, 0.4], v: [0.08, 0.35], w: 0.1, life: 2.6, size: [0.01, 0.035], br: 1.7, tw: 0.9 });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.62, 1), g = out(seg(q, 0, 0.42));
      b.field('beam', { x: [b.up, 0.8, 0, 1.1], k: 0.8 * f, g: 1 }).field('aura', { k: 0.7 * f, x: [1.5 * g, 0.5] }).field('sigil', { x: [6, 0.72, 0.5, 1.8], at: [0, -1.2], g: g * 1.2, k: 0.7 * f });
      for (let i = 0; i < 11; i++) { const P = grown(vine(b, -0.3 + i / 11 * TAU * 0.96 + b.r(i, 1) * 0.3, 3.1, i, 1.3, 0, -0.35), g * (0.7 + b.r(i, 2) * 0.4)), e = P.at(-1)!; b.band(P, { wide: (x) => 0.085 * (1 - x * 0.85), mat: 6, k: f, seed: i }); b.glow(e[0], e[1], 0.28, 0.8 * f); if (g > 0.7) b.bits({ n: 5, fixed: true, way: 'orbit', at: e, r: [0.03, 0.12], w: 0.4, spr: 'petal', solid: true, size: [0.1, 0.17], spin: 0.6, br: 1.3 * seg(g, 0.7, 1) * f, c: [[1, 0.85, 0.92], [1, 0.62, 0.78], b.W], seed: i }); }
      b.bits({ n: 260, way: 'burst', age: s, life: 2.6, v: [0.8, 4.4], drag: 1.7, grav: 0.35, turb: 0.5, spr: 'leaf', solid: true, size: [0.05, 0.16], spin: 4, flip: 4, br: 1.25, fout: 0.6, mix: 0.3 }).bits({ n: 90, way: 'burst', age: s - 0.15, life: 2.6, v: [0.6, 3.6], drag: 1.6, grav: 0.3, turb: 0.5, spr: 'petal', solid: true, size: [0.05, 0.12], spin: 4, flip: 4, br: 1.3, fout: 0.6, c: [[1, 0.9, 0.94], [1, 0.62, 0.76], [1, 0.8, 0.5]] });
      b.spray(s, { n: 1100, v: 3.6, grav: -0.3, life: 2, turb: 0.4 }).wave(seg(q, 0, 0.45), 3, { w: 0.35 }).wave(seg(q, 0.05, 0.5), 3, { flat: 0.25, at: [0, -1.2], k: 0.8 });
      b.post.rays = 0.6 * f;
    },
  },
  water: {
    seal: 0,
    idle(b) {
      for (let i = 0; i < 2; i++) b.band(coil(46, b.t * (1.1 + i * 0.2), { r: (f) => 0.5 + 0.35 * Math.sin(f * 3.1), y: (f) => -0.95 + f * 1.9, turns: 1.3, ph: i * Math.PI, flat: 0.3 }), { wide: (f) => 0.15 * Math.sin(f * Math.PI) ** 0.9, mat: 1, seed: i });
      b.field('sea', { k: 0.7, g: 0.7, x: [-b.down + 0.42, 0.3] });
      b.bits({ n: 60, way: 'orbit', r: [0.3, 1.2], box: [0, 0.8, 0], w: 0.9, size: [0.014, 0.05], br: 1.5, tw: 0.6 }).bits({ n: 12, way: 'stream', spr: 'bubble', box: [0.9, 1, 0.4], v: [0.15, 0.45], w: 0.1, life: 2.4, size: [0.04, 0.11], br: 0.8 });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 1), g = out(seg(q, 0, 0.4));
      b.field('sea', { k: Math.min(1, g * 1.4) * f, g: 0.9, x: [-b.down + 0.5 + 1.0 * hump(q, 0, 0.35, 1), 0.95] });
      for (let i = 0; i < 4; i++) { const P = coil(64, b.t * 3.2 + i, { r: (x) => (0.35 + 0.95 * x) * g, y: (x) => -1.6 + x * 3.6 * g, turns: 1.5, ph: i * TAU / 4, flat: 0.32 }); b.band(P, { wide: (x) => (0.24 + 0.1 * (i % 2)) * Math.sin(Math.min(1, x * 1.06) * Math.PI) ** 0.5, mat: 1, k: f * seg(g, 0.08, 0.4), seed: i }); }
      b.bits({ n: 900, way: 'burst', age: s, life: 1.9, at: [0, -0.9, 0], dir: [0, 1, 0], cone: 0.62, v: [1.6, 6.6], drag: 0.9, grav: 4.6, size: [0.012, 0.05], long: 0.9, br: 1.9 }).bits({ n: 70, way: 'burst', age: s, life: 2, at: [0, -0.9, 0], dir: [0, 1, 0], cone: 0.6, v: [1.4, 5], drag: 0.8, grav: 4.2, spr: 'drop', size: [0.03, 0.09], br: 1.7, solid: true, fout: 0.5 });
      b.bits({ n: 50, way: 'burst', spr: 'bubble', age: s - 0.2, life: 2.2, v: [0.4, 2.2], grav: -0.6, turb: 0.4, size: [0.04, 0.17], br: 1.1 }).field('mist', { k: 0.55 * f, x: [1.3, 0.8, 0.3, 0], g: 0.8 });
      b.wave(seg(q, 0, 0.45), 3, { w: 0.4, push: 0.075 }).wave(seg(q, 0.1, 0.6), 3.2, { flat: 0.24, at: [0, -1.2], w: 0.25 }).wave(seg(q, 0.25, 0.8), 3.2, { flat: 0.24, at: [0, -1.2], w: 0.2, k: 0.7 });
      b.post.rays = 0.35 * f; b.post.heat = 0.6 * f;
    },
  },
  wind: {
    seal: 0,
    idle(b) {
      b.field('wind', { k: 0.85, g: 0.72 });
      b.bits({ n: 90, way: 'orbit', r: [0.3, 1.3], box: [0, 1, 0], w: 2, size: [0.006, 0.022], long: 2.4, br: 1.5, turb: 0.15 }).bits({ n: 16, way: 'orbit', r: [0.5, 1.4], box: [0, 0.8, 0], w: 1.2, spr: 'feather', solid: true, size: [0.05, 0.12], spin: 2, flip: 1.8, br: 1.1, c: [WHT, b.W, b.A], m: turn(0.25, 0, 0.15) });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.62, 1), g = out(seg(q, 0, 0.35));
      b.field('wind', { k: 1.25 * f, g: 0.5 + 1.15 * g, r: 1.25 }).field('slash', { x: [5, clamp(q / 0.72), 2.1, 0.4], y: [1.3, 0.14, 0], k: 0.95, over: true });
      b.bits({ n: 1700, way: 'orbit', r: [0.3, 3 * g], box: [0, 2.2, 0], w: 5.5, size: [0.006, 0.024], long: 2.6, br: 2 * f, turb: 0.25 }).bits({ n: 90, way: 'orbit', r: [0.6, 2.7 * g + 0.2], box: [0, 1.9, 0], w: 3.2, spr: 'feather', solid: true, size: [0.06, 0.18], spin: 5, flip: 3, br: 1.25 * f, c: [WHT, b.W, b.A], m: turn(0.25, 0, 0.1) }).bits({ n: 60, way: 'orbit', r: [0.8, 2.6 * g + 0.2], box: [0, 1.6, 0], w: 3.6, spr: 'leaf', solid: true, size: [0.05, 0.11], spin: 5, flip: 3, br: 1.1 * f });
      b.spray(s, { n: 900, v: 5.4, life: 1.2, grav: 0 }).wave(seg(q, 0, 0.35), 3.2, { w: 0.5, k: 0.8 }).wave(seg(q, 0.14, 0.52), 3.4, { w: 0.35, k: 0.6 }); b.post.heat = 1.1 * f; b.post.rays = 0.3 * f;
    },
  },
  earth: {
    seal: 0,
    idle(b) {
      b.field('quake', { k: 0.85, g: 0.62 + 0.12 * Math.sin(b.t * 1.7), x: [-0.25] });
      b.bits({ n: 30, way: 'orbit', r: [0.35, 1.25], box: [0, 0.55, 0], w: 0.4, spr: 'rock', solid: true, size: [0.05, 0.17], spin: 0.7, flip: 0.7, br: 1.15, at: [0, 0.15, 0], c: [[0.95, 0.82, 0.62], [0.72, 0.55, 0.38], [0.5, 0.4, 0.32]] }).bits({ n: 50, way: 'stream', box: [1.2, 0.3, 0.4], at: [0, -0.7, 0], v: [0.2, 0.8], w: 0.1, life: 2.2, size: [0.012, 0.04], br: 1.8, tw: 0.5, c: [b.W, b.B, b.A] });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 1), dirt: [V3, V3, V3] = [[1, 0.86, 0.64], [0.7, 0.52, 0.34], [0.36, 0.27, 0.2]];
      b.field('quake', { k: 1.2 * f, g: 0.3 + 0.95 * out(seg(q, 0, 0.45)), x: [-0.25] });
      b.bits({ n: 130, way: 'burst', age: s, life: 2.3, at: [0, -0.9, 0], box: [1.6, 0.05, 0.5], dir: [0, 1, 0], cone: 0.42, v: [1.4, 6.2], drag: 0.45, grav: 4.2, spr: 'rock', solid: true, size: [0.05, 0.3], spin: 6, flip: 3, br: 1.25, c: dirt, fout: 0.35 });
      b.field('mist', { k: 1 * hump(q, 0, 0.25, 1), x: [1.1, 1.3, 0.35, 0.55], at: [0, -0.8], g: 0.3, a: [0.5, 0.36, 0.22], b: [0.34, 0.26, 0.2] });
      b.spray(s, { n: 1300, v: 5, grav: 2.6, life: 1.7, at: [0, -0.9, 0], dir: [0, 1, 0], cone: 0.6, c: [b.W, b.B, b.A] });
      for (let i = 0; i < 3; i++) b.wave(seg(q, i * 0.11, 0.45 + i * 0.13), 3.6, { flat: 0.22, at: [0, -1], w: 0.3, k: 1 - i * 0.2, push: 0.06 });
      b.post.rays = 0.4 * f;
    },
  },
  ice: {
    seal: 6,
    idle(b) {
      b.field('ice', { k: 1, g: 0.86, x: [9, 0.2] });
      b.bits({ n: 60, way: 'fall', box: [b.full ? b.ex : 1.6, 1.4, 0.8], dir: [0.15, -1, 0], v: [0.15, 0.5], w: 0.12, size: [0.012, 0.045], br: 1.5, tw: 0.6 }).bits({ n: 12, way: 'fall', spr: 'snow', box: [b.full ? b.ex : 1.6, 1.4, 0.8], dir: [0.1, -1, 0], v: [0.1, 0.3], w: 0.12, size: [0.05, 0.12], spin: 0.8, br: 1.1, c: [WHT, b.W, b.A] });
      b.post.bloom = 0.8;
    },
    hit(b, q) {
      const s = b.s, grow = back(seg(q, 0, 0.16)), broke = seg(q, 0.42, 0.5), f = 1 - seg(q, 0.72, 1), s2 = (q - 0.42) * b.dur;
      if (broke < 1) b.field('ice', { k: 0.78 * (1 - broke), g: 0.4 + grow * 1.65, x: [13, 0.2] });
      b.field('flake', { k: 0.8 * f * seg(q, 0.02, 0.2), g: out(seg(q, 0.02, 0.4)), x: [2.5, b.t * 0.12] }).field('mist', { k: 0.75 * f, x: [1.2, 0.8, 0.26, 0.12], g: 0.6 });
      b.wave(seg(q, 0, 0.3), 3, { w: 0.2 }).wave(seg(q, 0.42, 0.75), 3.4, { w: 0.25, push: 0.08 });
      b.spray(s, { n: 800, v: 4.2, life: 1.2, grav: 0.4 });
      // 冻住，然后整个碎掉
      b.bits({ n: 190, way: 'burst', age: s2, life: 1.7, r: [0.5, 0], v: [1.4, 5.8], drag: 1.6, grav: 1.4, spr: 'shard', solid: true, size: [0.05, 0.24], spin: 6, flip: 5, br: 1.4, fout: 0.6, c: [WHT, b.W, b.A] }).spray(s2, { n: 1500, v: 5.6, grav: 0.8, life: 1.5, seed: 8 });
      b.bits({ n: 240, way: 'fall', box: [b.ex, b.up + 0.5, 1.5], dir: [0.25, -1, 0], v: [0.4, 1.4], w: 0.2, size: [0.01, 0.045], br: 1.5 * f, tw: 0.4 }).bits({ n: 26, way: 'fall', spr: 'snow', box: [b.ex, b.up + 0.5, 1.5], dir: [0.2, -1, 0], v: [0.3, 0.9], w: 0.2, size: [0.05, 0.16], spin: 1, br: 1.2 * f, c: [WHT, b.W, b.A] });
      b.post.rays = 0.4 * f; b.post.chroma += 0.004 * (1 - seg(q, 0.42, 0.7));
    },
  },
  blood: {
    idle(b) {
      b.field('moon', { k: 0.95, x: [0.72, 0, 0.05, -0.5] }).field('mist', { k: 0.5, x: [1.4, 1.2, 0.6, 0.2], at: [0, -0.7], g: 0.3 });
      b.bits({ n: 14, way: 'orbit', r: [0.6, 1.5], box: [0, 0.5, 0], w: 0.7, spr: 'bat', solid: true, size: [0.05, 0.12], flip: 5, br: 0.6, c: [mulC(b.A, 0.5), mulC(b.A, 0.3), b.A] }).bits({ n: 50, way: 'stream', box: [1.2, 1, 0.4], v: [0.05, 0.3], w: 0.1, life: 2.5, size: [0.012, 0.04], br: 1.7, tw: 0.7 });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.66, 1), g = out(seg(q, 0, 0.4));
      b.field('moon', { k: f, g: 1.1, x: [0.9 + 0.8 * g, 0, 0.25, -0.5 + q] }).field('mist', { k: 0.9 * f, x: [1.1, 1, 0.3, 0.3], at: [0, -0.9], g: 0.5 });
      for (let i = 0; i < 5; i++) b.band(coil(50, b.t * 2.4 + i * 1.3, { r: (x) => 0.4 + 1.5 * x * g, y: (x) => -1.5 + x * 2.9 * g, turns: 1.1, ph: i * TAU / 5, flat: 0.3 }), { wide: (x) => 0.13 * Math.sin(x * Math.PI) ** 0.6, mat: 1, k: f * seg(g, 0.08, 0.4), seed: i, a: b.A, b: mulC(b.A, 0.4) });
      b.bits({ n: 130, way: 'burst', age: s, life: 2.3, v: [1.4, 5], drag: 1.1, turb: 0.8, freq: 1.2, spr: 'bat', solid: true, size: [0.06, 0.24], flip: 9, br: 0.75, fout: 0.5, c: [b.A, mulC(b.A, 0.4), mulC(b.A, 0.2)] });
      b.spray(s, { n: 1300, v: 4.4, grav: 0.3, life: 1.8, turb: 0.3 }).wave(seg(q, 0, 0.42), 3.2, { w: 0.35 }).bits({ n: 60, way: 'burst', age: s, life: 2, v: [1, 4], grav: 1.6, spr: 'drop', size: [0.03, 0.09], solid: true, br: 1.2 });
      b.post.rays = 0.7 * f;
    },
  },
  sea: {
    idle(b) {
      b.field('sea', { k: 1, g: 0.85, x: [-0.25, 0.75], b: mulC(b.A, 0.7) }).field('beam', { k: 0.4, x: [2, 0.7, 0, 0.9] });
      b.bits({ n: 60, way: 'stream', box: [1.4, 0.4, 0.4], at: [0, -0.3, 0], v: [0.4, 1.2], grav: 1, w: 0.1, life: 1.5, size: [0.012, 0.045], br: 1.6, tw: 0.5 });
    },
    hit(b, q) {
      const s = b.s, f = 1 - seg(q, 0.7, 1), h = hump(q, 0, 0.4, 1.1);
      b.field('beam', { k: 0.7 * f, x: [b.up, 0.9, 0, 1.2], a: b.B }).field('sea', { k: f, g: 1, x: [-1.4 + 2.2 * io(h), 1.5], b: mulC(b.A, 0.7) }).field('sea', { k: 0.8 * f, g: 0.9, x: [-2 + 1.4 * io(h), 1.1], over: true, seed: 0.4, b: mulC(b.A, 0.7) });
      b.bits({ n: 1500, way: 'burst', age: s - 0.1, life: 2, at: [0, -0.6, 0], box: [b.ex * 0.9, 0.1, 0.5], dir: [0, 1, 0], cone: 0.4, v: [1.4, 6.4], drag: 0.8, grav: 4.2, size: [0.012, 0.055], long: 0.7, br: 1.9, c: [WHT, b.W, b.A] }).bits({ n: 60, way: 'burst', age: s, life: 2.2, at: [0, -0.8, 0], box: [1.6, 0, 0.4], dir: [0, 1, 0], cone: 0.5, v: [1.5, 5], drag: 0.8, grav: 3.6, spr: 'drop', solid: true, size: [0.03, 0.1], br: 1.7, fout: 0.5 });
      b.field('mist', { k: 0.7 * f, x: [1.3, 1.2, 0.35, 0], at: [0, 0.2], g: 0.7 }).wave(seg(q, 0, 0.5), 3.4, { w: 0.5, push: 0.08 }); b.post.heat = 0.9 * f; b.post.rays = 0.6 * f;
    },
  },
};
void hue; void mixC;
