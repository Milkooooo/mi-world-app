// 放招的时候手指点到哪儿，哪儿就有反应：谁的招，就炸开谁的东西。
import { back, inn, out, TAU } from '../kit';
import { dirt } from './act-earth';
import { cluster } from './act-ice';
import { DRESS, plumes } from './plumage';
import { flash, tree } from './arcs';
import { clamp, seg, type Line, type Scene, type Solid, type V3 } from './scene';
import { burst, cloud } from './stage';
import type { MoveId } from '../catalog';

/** 点了一下：在哪儿（以半径为 1）、过了几秒、第几下 */
export type Knock = { x: number; y: number; s: number; i: number };
export const KNOCK_S = 1.35;
type Hit = (b: Scene, at: V3, s: number, i: number) => void;

const ring = (b: Scene, at: V3, s: number, r: number, k = 0.06) => { if (s < 0.5) b.wave(s / 0.5, r, { at: [at[0], at[1]], k, w: 0.05, push: 0.03 }); };
const spray = (b: Scene, at: V3, s: number, i: number, c: [V3, V3, V3], o: { n?: number; v?: number; grav?: number; spr?: 'spark' | 'snow' | 'leaf' | 'ember'; size?: number; long?: number } = {}) => b.bits({ n: Math.round((o.n ?? 120) * Math.min(1.1, 0.4 + 0.6 * b.dense)), fixed: true, age: s, life: 1.1, at, v: [0.2, o.v ?? 2.6], drag: 3, grav: o.grav ?? 1.2, size: [0.006, o.size ?? 0.022], br: 2.2, long: o.long ?? 1.4, spr: o.spr, c, seed: i * 3.7 + 1, over: true });

const HITS: Partial<Record<MoveId, Hit>> = {
  /** 雷：从指尖往四面爬开几道细电弧，闪两下 */
  bolt(b, at, s, i) {
    const L: Line[] = [], v = flash(s, i), GOLD: V3 = [1, 0.7, 0.26], VIO: V3 = [0.62, 0.36, 1], PALE: V3 = [1, 0.96, 0.86];
    if (v > 0.03) for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + b.r(i * 7 + j, 401) * 0.8, l = 0.55 + 0.55 * b.r(i * 7 + j, 402); L.push(...tree(b, at, [at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, at[2]], (i * 41 + j * 7) % 4096, { g: s / 0.06, k: 1.3 * v, fork: 4, w: 0.035, amp: 0.2 })); }
    b.web(L, { a: GOLD, b: VIO, w: PALE, over: true }).star(at[0], at[1], 0.4, 2.2 * Math.exp(-s * 9), PALE).glow(at[0], at[1], 0.9, 1.1 * Math.exp(-s * 6), VIO); spray(b, at, s, i, [PALE, GOLD, VIO], { n: 90, v: 3.2, long: 2 });
  },
  /** 光：一圈冷白的晕，落下几根羽毛 */
  light(b, at, s, i) {
    const C: V3 = [0.72, 0.86, 1], W: V3 = [0.95, 0.98, 1], e = out(clamp(s / 0.7)); b.glow(at[0], at[1], 0.4 + 0.9 * e, 1.3 * Math.exp(-s * 4), C).star(at[0], at[1], 0.55 * (1 - 0.4 * e), 2.4 * Math.exp(-s * 4.5), W); if (e < 1) b.hoop(0.15 + 0.75 * e, undefined, at, 0.02 * (1 - e), 1.4 * (1 - e), { c: C });
    plumes(b, 5, s * 1.2 + 0.35, { from: [at[0], at[1] + 0.25, 0.6], wide: 0.4, size: [0.09, 0.18], v: 0.7, k: clamp(s * 10) * (1 - seg(s, 0.85, 1.3)), seed: i + 11 });
  },
  /** 水：一圈波纹推开，溅起一小冠水珠 */
  water(b, at, s, i) {
    ring(b, at, s, 1.1, 0.09); ring(b, at, s - 0.14, 0.8, 0.05);
    b.drops(Array.from({ length: 22 }, (_, j) => { const r = (q: number) => b.r(j + i * 30, 411 + q), a = (j / 22) * TAU + r(0) * 0.4, v = 0.7 + 1.5 * r(1), e = (1 - Math.exp(-2 * s)) / 2; return { at: [at[0] + Math.cos(a) * v * e * 1.3, at[1] + Math.sin(a) * v * e + 1.1 * r(2) * e * 2 - 1.7 * s * s, 0.5 + 0.8 * r(3) * e] as V3, size: 0.014 + 0.04 * r(4) ** 2, k: clamp(s * 20) * (1 - seg(s, 0.7, 1.15)), long: 1.25 }; }));
    b.glow(at[0], at[1], 0.5, 0.7 * Math.exp(-s * 7), [0.5, 0.85, 1]);
  },
  /** 冰：点到哪儿哪儿长出一簇冰晶，站一会儿就碎 */
  ice(b, at, s, i) {
    const up = s < 0.75, C: V3 = [0.65, 0.88, 1]; if (up) b.solids(cluster(b, [at[0], at[1], 0.35], clamp(s / 0.22), { n: 9, size: 0.34, seed: i + 21, toward: 1 }), { spin: 0.6 * s, edge: [0.42, 0.72, 1.15] }); else burst(b, ['ice0', 'ice1', 'ice2', 'ice3'], s - 0.75, { n: 18, at: [at[0], at[1], 0.35], box: [0.12, 0.12, 0.05], v: [0.5, 2.4], size: [0.03, 0.13], mat: 'ice', c: () => C, grav: 3.4, life: 0.6, toward: 1.3, seed: i + 5 });
    b.star(at[0], at[1], 0.4, 1.8 * Math.exp(-Math.abs(s - 0.1) * 9), [0.95, 0.99, 1]); spray(b, at, s, i, [[1, 1, 1], C, C], { n: 60, v: 1.6, spr: 'snow', size: 0.05, grav: 0.5 });
  },
  /** 火：轰地炸开一小团，火星四溅 */
  fire(b, at, s, i) {
    const HOT: V3 = [1, 0.88, 0.62], ORG: V3 = [1, 0.5, 0.14], RED: V3 = [1, 0.22, 0.07]; if (s < 1.05) b.puffs('boom', [{ at: [at[0], at[1] + 0.25 * s, 0.4], size: 0.62, f: 1 + s * 27, k: 1 - seg(s, 0.6, 1.05), heat: 1.1 * Math.exp(-s * 2.2), smoke: 0.9, rot: i * 1.7, flip: i % 2 > 0 }], { a: RED, b: ORG, w: HOT, ash: [0.17, 0.135, 0.125], sun: [1.1, 0.72, 0.55] });
    b.star(at[0], at[1], 0.5, 2 * Math.exp(-s * 16), HOT).glow(at[0], at[1], 1.1, 1.1 * Math.exp(-s * 6), ORG); spray(b, at, s, i, [HOT, ORG, RED], { v: 3.4, spr: 'ember', grav: 1.6 });
  },
  /** 金：三道爪痕，烧得发亮，再慢慢凉下去 */
  metal(b, at, s, i) {
    const PALE: V3 = [1, 0.95, 0.82], MOLT: V3 = [1, 0.5, 0.12], an = -0.95 + 0.5 * (b.r(i, 421) - 0.5) + (i % 2 ? Math.PI * 0.6 : 0), c = Math.cos(an), d = Math.sin(an), hot = Math.exp(-Math.max(0, s - 0.1) * 2.4) * (1 - seg(s, 0.95, 1.3));
    for (let j = -1; j <= 1; j++) { const g = clamp((s - 0.03 * (j + 1)) / 0.09), n = 15, l = 0.62 - 0.1 * Math.abs(j); if (g <= 0) continue; const P: V3[] = Array.from({ length: n }, (_, q) => { const f = (q / (n - 1)) * g, u = (f - 0.5) * 2 * l, w = j * 0.17 + 0.09 * (f - 0.5) ** 2 * 4 * (j || 0.4); return [at[0] + c * u - d * w, at[1] + d * u + c * w, at[2]]; }); b.band(P, { wide: (f) => 0.05 * Math.sin(Math.min(1, f * g + 0.02) * Math.PI) ** 0.7, mat: 13, k: clamp(hot * 3), a: [0.02, 0.012, 0.01], b: [0.01, 0.006, 0.004], w: [0.2, 0.1, 0.05], len: 0, over: true }).band(P, { wide: (f) => 0.03 * Math.sin(Math.min(1, f * g + 0.02) * Math.PI) ** 0.7, mat: 0, k: 2.4 * hot, a: MOLT, w: PALE, over: true }); const q = P[n - 1]; b.star(q[0], q[1], 0.22, 2 * Math.exp(-s * 10), PALE); }
    b.bits({ n: 90, fixed: true, age: s, life: 0.8, at, dir: [c, d, 0.4], cone: 0.7, v: [0.6, 4], drag: 2.6, grav: 3.4, size: [0.004, 0.016], long: 2, br: 2.4, c: [PALE, MOLT, MOLT], seed: i * 5.1, over: true });
  },
  /** 土：崩出一把碎石，扬一小片灰 */
  earth(b, at, s, i) {
    dirt(b, s, { at: [at[0], at[1], 0.3], n: 6, v: 0.55, size: 0.36, life: 1.1, ring: true, k: 0.8, seed: i + 3 }); burst(b, ['rock0', 'rock1', 'rock2', 'rock3'], s, { n: 16, at: [at[0], at[1], 0.4], box: [0.1, 0.1, 0.05], v: [0.8, 3], size: [0.03, 0.14], mat: 'rock', c: (j) => ([[0.62, 0.52, 0.42], [0.48, 0.4, 0.33], [0.7, 0.57, 0.42]] as V3[])[j % 3], grav: 4.2, life: 1.2, toward: 1.4, seed: i + 7 });
    ring(b, at, s, 1.0, 0.05); spray(b, at, s, i, [[1, 0.88, 0.6], [0.93, 0.66, 0.24], [0.5, 0.33, 0.14]], { n: 70, grav: 2.6 }); const e = Math.exp(-s * 9) * 0.008; b.lens.x += Math.sin(s * 80) * e; b.lens.y += Math.cos(s * 67) * e;
  },
  /** 风：空气往一点里一抽，再推开，带出两三根羽毛 */
  wind(b, at, s, i) {
    const AIR: V3 = [0.6, 1, 0.9]; for (let j = 0; j < 5; j++) { const e = clamp((s - j * 0.04) / 0.75); if (e <= 0 || e >= 1) continue; const a0 = (j / 5) * TAU + i, n = 18; b.band(Array.from({ length: n }, (_, q) => { const f = q / (n - 1), a = a0 + f * 2.2 + e * 4.4, r = 0.1 + 0.85 * out(e) * (0.7 + 0.3 * f); return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r * 0.86, at[2]] as V3; }), { wide: (f) => 0.03 * f * (1 - e), mat: 0, k: 1.5 * (1 - e), fade: (f) => f * f, a: AIR, over: true }); }
    ring(b, at, s, 1.3, 0.05); cloud(b, s, { at: [at[0], at[1], 0.2], n: 4, v: 0.5, size: 0.3, life: 0.8, ring: true, k: 0.35, seed: i }); burst(b, ['feather'], s, { n: 5, at: [at[0], at[1], 0.4], v: [0.5, 1.6], size: [0.08, 0.17], mat: 'feather', c: (j) => (j % 3 === 2 ? DRESS.wind.cover : DRESS.wind.root), grav: 0.5, drag: 2.4, life: KNOCK_S, spin: 3, seed: i + 2 });
  },
  /** 草：点一下开一朵花，叶子往外散 */
  grass(b, at, s, i) {
    const e = Math.max(0, back(clamp(s / 0.28))), f = 1 - seg(s, 1.0, 1.32), L: Solid[] = Array.from({ length: 5 }, (_, j) => { const a = (j / 5) * TAU + i, g = back(clamp((s - 0.05) / 0.3)); return { id: (['leaf0', 'leaf1', 'leaf2'] as const)[j % 3], at: [at[0] + Math.cos(a) * 0.25 * g, at[1] + Math.sin(a) * 0.25 * g, 0.3] as V3, size: 0.2 * Math.max(0, g), rot: [0.3, 0.2 * Math.sin(s * 5 + j), a - Math.PI / 2] as V3, mat: 'leaf' as const, c: [0.28, 0.66, 0.1] as V3, k: f, dis: 1 - f }; });
    L.push({ id: 'flower', at: [at[0], at[1], 0.45], size: 0.3 * e, rot: [0.12 * Math.sin(s * 5), 0.12, i * 1.3 + s * 0.4], mat: 'petal', c: i % 2 ? [1.15, 0.84, 0.95] : [1.18, 1.12, 0.98], p: 1.1, k: f, dis: 1 - f, seed: i }); b.solids(L, { shadow: [0.03, -0.05, 0.4], edge: [0.5, 1, 0.36], key: [1.25, 1.22, 1.05] });
    burst(b, ['leaf0', 'leaf1', 'leaf2'], s, { n: 9, at: [at[0], at[1], 0.4], v: [0.5, 2], size: [0.04, 0.1], mat: 'leaf', c: (j) => (j % 2 ? [0.3, 0.66, 0.1] : [0.42, 0.8, 0.14]), grav: 1.1, drag: 2, life: KNOCK_S, spin: 3, seed: i + 4 }); b.glow(at[0], at[1], 0.6, 0.7 * Math.exp(-s * 5), [0.7, 1, 0.4]);
  },
  /** 暗：指尖划开一道小口，光被吸进去，又合上 */
  void(b, at, s, i) {
    const e = Math.max(0, back(seg(s, 0, 0.16))) * (1 - inn(seg(s, 0.75, 1.0))), an = 1.05 + (i % 2 ? -2.0 : 0) + 0.3 * (b.r(i, 431) - 0.5), c = Math.cos(an), d = Math.sin(an), l = 0.62; if (e < 0.02) return;
    const P = (sg: number): V3[] => Array.from({ length: 15 }, (_, j) => { const f = j / 14, u = (f - 0.5) * 2 * l * Math.min(1, e + 0.25), w = sg * Math.sin(f * Math.PI) ** 0.8 * 0.1 * e; return [at[0] + c * u - d * w, at[1] + d * u + c * w, at[2]]; });
    b.band(P(0), { wide: (f) => Math.sin(f * Math.PI) ** 0.8 * 0.115 * e, mat: 13, k: 1, a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0, over: true }); for (const sg of [-1, 1]) b.band(P(sg), { wide: () => 0.018, mat: 0, k: 1.6 + 2 * Math.exp(-s * 8), a: [0.72, 0.42, 1], w: [0.96, 0.9, 1], over: true });
    b.bits({ n: 80, way: 'gather', at, life: 0.7, r: [0.3, 1.1], w: 2, drag: 2, size: [0.006, 0.018], long: 1.8, br: 1.8 * e, fin: 0.3, fout: 0.1, over: true });
  },
};
/** 别的招：一把跟着招式颜色走的火星，一圈光 */
const plain: Hit = (b, at, s, i) => { const e = out(clamp(s / 0.55)); b.star(at[0], at[1], 0.42, 2 * Math.exp(-s * 8), b.W).glow(at[0], at[1], 0.8, 1.1 * Math.exp(-s * 6), b.A); if (e < 1) b.hoop(0.12 + 0.7 * e, undefined, at, 0.022 * (1 - e), 1.6 * (1 - e)); spray(b, at, s, i, [b.W, b.A, b.B], { n: 130 }); };

export function knocks(b: Scene, main: MoveId, L: Knock[], k1: number) {
  if (!L.length || k1 <= 0.01) return; const k = b.k, hit = HITS[main] || plain; b.k = k1;
  b.glass(() => { for (const p of L) if (p.s >= 0 && p.s < KNOCK_S) hit(b, [p.x, p.y, 0.3], p.s, p.i); });
  b.k = k;
}
