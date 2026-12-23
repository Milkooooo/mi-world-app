// 起手。每一招怎么蓄力、镜头怎么跟，都在这儿：弓要拉满，马要刨地，傀儡线要一根根吊下来。
// c 从 0 走到 1，走完那一刻放招。写法和招式一样，只看时间，不记状态。
import { back, inn, io, out, TAU } from '../kit';
import { creep, crackle, path, tree } from './arcs';
import { serpent, wings } from './figure';
import { between, POSES, tipOf } from './hand';
import { clamp, hue, hump, mixC, mulC, seg, turn, type BitOpt, type Line, type Scene, type V3 } from './scene';
import { coil, grown, vine } from './play1';
import { petals3, wisp } from './play2';
import { bfly } from './play3';
import { ecg, HEART, POLY, staff } from './play4';

/** 镜头怎么走：推近、抬头、往下砸、甩左、甩右、转、后退、震、一下一下、飘、不动、猛冲 */
export type Cam = 'push' | 'rise' | 'drop' | 'left' | 'right' | 'spin' | 'pull' | 'quake' | 'pulse' | 'float' | 'still' | 'dolly';
export type Wind = [Cam, (b: Scene, c: number) => void];

const WHT: V3 = [1, 1, 1], GOLD: [V3, V3, V3] = [[1, 0.98, 0.86], [1, 0.8, 0.36], [1, 0.52, 0.12]], SPARK: [V3, V3, V3] = [[1, 0.98, 0.85], [1, 0.72, 0.26], [0.95, 0.3, 0.06]], ROCK: [V3, V3, V3] = [[0.95, 0.84, 0.66], [0.66, 0.52, 0.38], [0.34, 0.27, 0.21]], STEEL: [V3, V3, V3] = [WHT, [0.76, 0.8, 0.9], [0.4, 0.43, 0.52]], PAPER: [V3, V3, V3] = [WHT, [1, 0.97, 0.9], [0.9, 0.9, 0.98]];
const FLOOR = -1.15, LAY = turn(1.22, 0, 0);
/** 在 a 这一刻弹出来 */ const pop = (c: number, a: number, d = 0.13) => (c <= a ? 0 : back(seg(c, a, a + d)));
/** 在 a 这一刻震一下，很快散掉 */ const tick = (c: number, a: number, f = 13) => (c < a ? 0 : Math.exp(-(c - a) * f));
/** a 这一刻到现在过了几秒 */ const ago = (c: number, a: number) => (c - a) * 0.86;
const to = (a: V3, z: V3, f: number): V3 => [a[0] + (z[0] - a[0]) * f, a[1] + (z[1] - a[1]) * f, a[2] + (z[2] - a[2]) * f];
const trail = (n: number, f: (u: number) => V3, head: number, len: number): V3[] => Array.from({ length: n }, (_, i) => f(clamp(head - (1 - i / (n - 1)) * len)));
/** 笔直地往里收，不打转 */
const suck = (b: Scene, k: number, o: Partial<BitOpt> = {}) => b.bits({ n: 420, way: 'gather', life: 0.7, r: [1, 2.8], w: 0, drag: 2.4, size: [0.007, 0.022], long: 2.2, fin: 0.2, fout: 0.15, ...o, br: (o.br ?? 2) * k });
/** 整片朝一个方向飞的细线 */
const gale = (b: Scene, k: number, dir: V3, v: number, o: Partial<BitOpt> = {}) => b.bits({ n: 200, way: 'fall', box: [b.ex + 0.4, Math.max(b.up, b.down) + 0.3, 1.4], dir, v: [v * 0.55, v * 1.4], size: [0.006, 0.02], long: 2.6, ...o, br: (o.br ?? 1.6) * k });
/** 从地上升起来的 */
const lift = (b: Scene, k: number, o: Partial<BitOpt> = {}) => b.bits({ n: 60, way: 'stream', at: [0, FLOOR + 0.2, 0], box: [b.ex * 0.8, 0.12, 0.6], v: [0.5, 1.8], w: 0.06, life: 1.3, size: [0.01, 0.036], long: 0.8, ...o, br: (o.br ?? 1.8) * k });
/** 踩一脚：地上一圈光，石子蹦起来 */
const stomp = (b: Scene, c: number, a: number, x = 0, k = 1, col = ROCK) => { const s = ago(c, a); if (s < 0 || s > 0.8) return; b.hoop(0.15 + 1.9 * out(clamp(s / 0.45)), LAY, [x, FLOOR, 0], 0.045, 1.3 * k * (1 - clamp(s / 0.45))).bits({ n: 26, fixed: true, age: s, life: 0.75, at: [x, FLOOR, 0], box: [0.7, 0, 0.3], dir: [0, 1, 0], cone: 0.3, v: [1, 3.2 * k], drag: 0.4, grav: 7, spr: 'rock', solid: true, size: [0.02, 0.085], spin: 8, flip: 4, br: 1.1, c: col, seed: a * 90 }).bits({ n: 90, age: s, life: 0.6, at: [x, FLOOR, 0], box: [0.4, 0, 0.3], dir: [0, 0.6, 0.2], cone: 0.7, v: [0.6, 3.4 * k], drag: 2.4, size: [0.006, 0.02], long: 1.2, br: 1.8, seed: a * 70 }); };
/** 越收越紧的一个圈 */
const ring = (b: Scene, r: number, m: Float32Array, k: number, at: V3 = [0, 0, 0], w = 0.03) => b.hoop(r, m, at, w, k);

export const WINDS: Record<string, Wind> = {
  /* ---------- 元素 ---------- */
  // 两道火从屏幕下角窜上来，绕着往里卷，卷成一颗烧白的炭
  fire: ['drop', (b, c) => {
    const e = seg(c, 0, 0.8), sh = seg(c, 0.8, 1);
    for (let i = 0; i < 4; i++) { const g = i % 2 ? 1 : -1, d = i * 0.07; b.band(trail(26, (u) => { const a = (g > 0 ? -0.75 : Math.PI + 0.75) + g * u * 4.6, r = (1 - u) ** 0.8 * (2.5 - i * 0.2); return [Math.cos(a) * r, Math.sin(a) * r * 0.95 - 0.1, Math.sin(a) * 0.4]; }, io(clamp(e - d)) * 1.25, 0.42), { wide: (f) => 0.2 * Math.sin(f * 2.9 + 0.1) * (1 - sh), mat: 4, k: 1.5, seed: i }); }
    b.field('fire', { x: [1, 1.5], g: 0.25 + 0.55 * c, k: 0.9 * (1 - sh) }).field('orb', { x: [3, 0.1 + 0.2 * io(e) - 0.12 * sh, 0.4 * c], at: [0, -0.1], a: b.A, b: b.B, k: seg(c, 0.2, 0.4), g: 0.7 + c });
    lift(b, 1, { n: 130, v: [1, 3.4], w: 0.2, freq: 4, c: [b.W, b.B, b.A] }); suck(b, sh, { n: 500, box: [1, 0.7, 1], c: [b.W, b.B, b.A] }); b.post.heat = 0.5 + c;
  }],
  // 天上的先导一截一截往下探，地上的往上迎，快碰上了
  bolt: ['still', (b, c) => {
    const g = Math.floor(c * 9 + 0.2) / 9, L: Line[] = [], fl = 0.35 + 0.65 * tick((c * 9 + 0.2) % 1, 0, 3);
    for (let i = 0; i < 3; i++) L.push(...tree(b, [(i - 1) * 0.7 + (b.r(i, 11) - 0.5) * 0.4, b.up + 0.1, 0], [(i - 1) * 0.35, -0.1 + 0.3 * i, 0], 400 + i, { g: g * (1 - i * 0.08), k: fl * (i ? 0.45 : 0.9), fork: 6, w: 0.05, amp: 0.2 }));
    if (c > 0.5) for (let i = 0; i < 5; i++) L.push(...tree(b, [(i - 2) * 0.55, FLOOR, 0.1], [(i - 2) * 0.3, FLOOR + 0.25 + 0.5 * b.r(i, 12), 0.1], 430 + i, { g: seg(c, 0.5 + i * 0.06, 0.75 + i * 0.05), k: 0.5, fork: 2, w: 0.035, amp: 0.24 }));
    b.web(L).web(creep(b, [[[-b.ex, FLOOR, 0], [0, FLOOR, 0.2]], [[b.ex, FLOOR - 0.1, 0], [0, FLOOR, 0.2]], [[-0.8, FLOOR - 0.4, 0.4], [0.9, FLOOR - 0.35, 0.4]]], { k: 0.8 * c, speed: 1.6 }));
    b.bits({ n: 120, way: 'stream', box: [b.ex, 1.2, 0.8], v: [0.1, 0.9], w: 0.04, life: 0.8, size: [0.004, 0.015], long: 1, tw: 1, br: 1.8 * c });
  }],
  // 天上开了一道缝，光落下来；三重光环一个接一个往下套
  light: ['rise', (b, c) => {
    b.field('beam', { x: [b.up + 0.3, 0.1 + 0.75 * io(c), 0.03 + 0.1 * c, 0.9], k: 0.9 * out(c), g: 1 });
    for (let i = 0; i < 3; i++) { const e = io(seg(c, 0.08 + i * 0.2, 0.45 + i * 0.2)); if (e > 0) ring(b, 1.05 - i * 0.26, turn(1.2, 0, b.t), 1.2 * e, [0, b.up + 0.4 + (-0.75 + i * 0.72 - b.up - 0.4) * e, 0], 0.03 + 0.05 * tick(c, 0.45 + i * 0.2, 9)); }
    b.bits({ n: 26, way: 'stream', at: [0, -0.6, 0], box: [1.3, 0.7, 0.6], v: [0.3, 1.1], w: 0.2, freq: 1.5, life: 2, spr: 'feather', solid: 0.7, size: [0.05, 0.13], spin: 1.6, flip: 1.8, br: 1.3 * c, c: [WHT, WHT, b.W] }).bits({ n: 240, way: 'fall', box: [0.5, b.up, 0.4], dir: [0, -1, 0], v: [1.2, 3], size: [0.006, 0.02], long: 1.8, br: 1.9 * c });
  }],
  void: ['pull', (b, c) => {
    const z = 0.1 + 0.5 * io(c) - 0.22 * inn(seg(c, 0.8, 1));
    b.field('hole', { x: [z, -0.3 + c * 0.2, 0.27], k: seg(c, 0, 0.15), g: 0.8 + c * 0.5, over: true }).field('mist', { k: 0.8 * c, x: [1.1, 0.8, 0.35, 0.35], g: 0.6 });
    b.bits({ n: 1100, way: 'gather', life: 0.95, r: [1.6, 3.8], w: 3, drag: 2, size: [0.006, 0.024], long: 2.2, br: 2.1 * c, fin: 0.2, fout: 0.1, box: [1, 0.5, 1] }).bits({ n: 22, way: 'gather', life: 1.2, r: [1.6, 3], w: 2.4, drag: 2, spr: 'rock', solid: true, size: [0.03, 0.09], spin: 5, flip: 4, br: 0.9 * c, c: [b.A, mulC(b.A, 0.5), mulC(b.B, 0.3)] });
    b.post.waves.push([b.cx / b.w, 1 - b.cy / b.h, z * 0.9 * b.R / b.h, -0.05 * c]);
  }],
  // 打铁：三锤，一锤比一锤重，火星子满屏
  metal: ['quake', (b, c) => {
    const H = [0.2, 0.46, 0.74], n = H.filter((h) => c >= h).length, last = n ? H[n - 1] : 0, hit = n ? tick(c, last, 9) : 0;
    b.field('chrome', { k: seg(c, 0, 0.12), g: 0.62 + 0.1 * n + hit * 0.25, x: [0.5], w: mixC(WHT, SPARK[1], hit * 0.8) });
    H.forEach((h, i) => { const s = ago(c, h), x = [-0.5, 0.45, 0][i], d = i === 1 ? -1 : 1; b.spray(s, { n: 420 + i * 260, v: 5 + i * 1.6, at: [x, 0.15, 0.3], dir: [d * (i === 2 ? 0 : 0.8), 0.8, 0.2], cone: 0.5, grav: 5.5, life: 0.8, drag: 1.2, c: SPARK, seed: 5 + i }).star(x, 0.15, 0.6 + i * 0.25, 2.6 * tick(c, h, 16), SPARK[0]); ring(b, 0.2 + 1.5 * out(clamp(s * 3)), turn(1.1, 0, 0), s > 0 ? 1.1 * (1 - clamp(s * 3)) : 0, [0, -0.1, 0]); });
    b.bits({ n: 40, way: 'gather', life: 0.8, r: [1.4, 2.8], w: 0.6, drag: 2.4, spr: 'shard', solid: true, size: [0.04, 0.13], spin: 6, flip: 5, br: 1.2 * c, c: STEEL });
  }],
  // 一粒种子掉进土里：根往两边扎，芽顶上来，鼓成一个苞
  grass: ['rise', (b, c) => {
    const d = inn(seg(c, 0, 0.22)), r = out(seg(c, 0.22, 0.6)), g = io(seg(c, 0.36, 0.92));
    if (d < 1) b.glow(0, b.up * (1 - d) + FLOOR * d, 0.3, 1.8, b.W).band([[0, b.up * (1 - d) + FLOOR * d + 0.8], [0, b.up * (1 - d) + FLOOR * d]], { wide: (f) => 0.05 * f, mat: 0, k: 1.2, fade: (f) => f * f });
    stomp(b, c, 0.22, 0, 0.7, [[0.6, 0.85, 0.4], [0.4, 0.5, 0.24], [0.24, 0.2, 0.14]]);
    if (r > 0) for (let i = 0; i < 8; i++) { const m = i % 2 ? 1 : -1; b.band(grown(vine(b, m > 0 ? -0.05 - i * 0.07 : Math.PI + 0.05 + i * 0.07, 1.8 - i * 0.08, i, 0.6, 0, FLOOR).map(([X, Y, Z]): V3 => [X, FLOOR + (Y - FLOOR) * 0.5, Z]), r), { wide: (f) => 0.055 * (1 - f * 0.85), mat: 6, k: 0.95, seed: i }); }
    if (g > 0) { const P = Array.from({ length: 24 }, (_, i): V3 => { const f = (i / 23) * g; return [Math.sin(f * 5 + 0.4) * 0.13 * (1 - f), FLOOR + f * 1.2, 0.1]; }), e = P[23]; b.band(P, { wide: (f) => 0.07 * (1 - f * 0.55), mat: 6, k: 1 }); for (let i = 1; i < 6; i++) { const f = i / 6, o = pop(g, f + 0.04, 0.2), p = P[Math.min(23, Math.round((f / Math.max(g, 0.01)) * 23))]; if (o > 0 && f < g) b.bits({ n: 1, fixed: true, way: 'orbit', at: [p[0] + (i % 2 ? 0.13 : -0.13) * o, p[1] + 0.05, 0.15], r: [0, 0], spr: 'leaf', solid: true, size: [0.16 * o, 0.16 * o], br: 1.2, seed: i }); } b.glow(e[0], e[1], 0.25 + 0.7 * seg(c, 0.7, 1), 0.8 + seg(c, 0.8, 1), b.W); }
    lift(b, c, { n: 70, w: 0.12 }); b.field('aura', { k: 0.5 * seg(c, 0.6, 1), x: [0.5 + 0.4 * c, 0.6] });
  }],
  // 一滴水砸下去，水面整个往下沉，然后两股水柱拧着往上顶
  water: ['rise', (b, c) => {
    const d = inn(seg(c, 0, 0.2)), y = b.up * (1 - d) + FLOOR * d, g = io(seg(c, 0.3, 0.98)), s = ago(c, 0.2);
    b.field('sea', { k: 0.85, g: 0.8, x: [-b.down + 0.55 - 0.5 * hump(c, 0.2, 0.42, 0.9) + 0.35 * seg(c, 0.7, 1), 0.3 + 0.3 * c] });
    if (d < 1) b.bits({ n: 1, fixed: true, way: 'orbit', at: [0, y, 0], r: [0, 0], spr: 'drop', size: [0.16, 0.16], br: 2, solid: true }).glow(0, y, 0.4, 1);
    if (s > 0) { for (let i = 0; i < 3; i++) { const e = clamp(s * 2.4 - i * 0.22); ring(b, 0.1 + 1.7 * out(e), LAY, e > 0 ? 1.2 * (1 - e) : 0, [0, FLOOR, 0], 0.05); } b.bits({ n: 130, age: s, life: 0.8, at: [0, FLOOR, 0], dir: [0, 1, 0], cone: 0.3, v: [1, 3.4], drag: 0.5, grav: 7, size: [0.012, 0.05], long: 0.8, br: 1.8 }); }
    if (g > 0) for (let i = 0; i < 2; i++) b.band(coil(48, c * c * 9 + b.t, { r: (f) => (0.75 - 0.6 * f) * (1.1 - 0.4 * c), y: (f) => FLOOR + f * (1.5 * g), turns: 1.4, ph: i * Math.PI, flat: 0.3 }), { wide: (f) => 0.17 * g * Math.sin(Math.min(1, f + 0.08) * Math.PI) ** 0.7, mat: 1, k: 1, seed: i });
    b.bits({ n: 40, way: 'stream', spr: 'bubble', at: [0, -0.8, 0], box: [0.8, 0.3, 0.3], v: [0.6, 1.6], w: 0.1, life: 1.2, size: [0.02, 0.08], br: 1.2 * g });
  }],
  // 风先往回抽：整片往右边倒灌，卷成一个紧紧的眼，再甩出去
  wind: ['left', (b, c) => {
    gale(b, c, [1, 0.12, 0], 4.2, { n: 340 }); const x0 = 0.45 * io(c);
    for (let i = 0; i < 9; i++) { const m = i % 2 ? 1 : -1, y0 = m * (0.35 + (i / 9) * 1.5), g = clamp(c * 1.45 - i * 0.045); b.band(trail(90, (u) => { const w = io(seg(u, 0.22, 1)), a = m * (Math.PI / 2 - 6.6 * w), r = Math.abs(y0) * (1 - 0.88 * w), x = -b.ex - 0.4 + (x0 + b.ex + 0.4) * out(seg(u, 0, 0.42)); return [x + Math.cos(a) * r, Math.sin(a) * r, 0.35 * Math.sin(a) * w]; }, g, 0.5), { wide: (f) => 0.07 * Math.sin(f * 3), mat: i % 3 ? 0 : 1, k: 1.1 * c, fade: (f) => f }); }
    b.bits({ n: 44, way: 'gather', at: [x0, 0, 0], life: 1, r: [1.2, 3], w: 4, drag: 1.8, spr: ['leaf', 'feather'], solid: true, size: [0.04, 0.12], spin: 6, flip: 4, br: 1.2 * c }); b.glow(x0, 0, 0.5 + 0.5 * c, c); b.post.heat = 0.8 * c;
  }],
  // 连踩三脚，石头一脚比一脚浮得高
  earth: ['quake', (b, c) => {
    [0.12, 0.4, 0.68].forEach((a, i) => stomp(b, c, a, [-0.4, 0.4, 0][i], 0.8 + i * 0.35));
    const n = 0.25 + 0.2 * out(seg(c, 0.12, 0.24)) + 0.22 * out(seg(c, 0.4, 0.52)) + 0.3 * out(seg(c, 0.68, 0.8)); b.field('quake', { k: 0.9 * out(c), g: n, x: [-0.35] });
    for (let i = 0; i < 11; i++) { const h = b.r(i, 21), a = i * 2.4, y = FLOOR + (1.3 + h * 1.2) * out(seg(c, 0.12 + h * 0.2, 0.95)) * (i % 3 ? 1 : 0.7); b.bits({ n: 1, fixed: true, way: 'orbit', at: [Math.cos(a) * (0.5 + h * 0.9), y + Math.sin(b.t * 30 + i) * 0.012 * seg(c, 0.7, 1), Math.sin(a) * 0.6], r: [0, 0], spr: 'rock', solid: true, size: [0.12 + h * 0.14, 0.12 + h * 0.14], spin: 0.6, flip: 0.4, br: 1.2, c: ROCK, seed: i }); }
    lift(b, c, { n: 80, c: [b.W, b.B, b.A] });
  }],
  // 霜从屏幕四边往里爬，冰锥一根根戳进来，所有雪都停在半空
  ice: ['push', (b, c) => {
    const W = b.ex + 0.1, U = b.up + 0.1, D = b.down + 0.1;
    for (let i = 0; i < 18; i++) { const s = i % 4, h = b.r(i, 23), v = b.r(i, 24) * 2 - 1, E: V3 = s === 0 ? [W, v * U, 0.2] : s === 1 ? [-W, v * U, 0.2] : s === 2 ? [v * W, U, 0.2] : [v * W, -D, 0.2], g = pop(c, 0.05 + h * 0.55, 0.16) * (0.35 + 0.3 * b.r(i, 25)), T: V3 = [E[0] * (1 - g), E[1] * (1 - g), 0.3]; if (g > 0) b.band([E, to(E, T, 0.5), T], { wide: (f) => (0.1 + 0.05 * h) * (1 - f) + 0.004, mat: 1, k: 1, seed: i }).star(T[0], T[1], 0.16, 1.6 * tick(c, 0.15 + h * 0.55, 8)); }
    b.field('flake', { x: [0.2 + 0.9 * io(c), c * 1.1], g: out(c), k: 0.9 }).field('glass', { k: 0.3 * c, x: [3.6, 0, 0.6, 0.2], g: 1 }).bits({ n: 150, way: 'orbit', r: [0.2, 2.2], box: [0, 2, 0], w: 0, spr: ['ember', 'snow'], size: [0.01, 0.06], tw: 0.6, br: 1.4 * c, c: [WHT, b.W, b.A] }); b.post.bloom = 0.85;
  }],
  // 血月从底下升上来，血珠子倒着往天上落
  blood: ['rise', (b, c) => {
    b.field('moon', { at: [0, -2.4 + 2.45 * out(c)], x: [0.62 + 0.15 * c, 0, 0, -1.4 + 0.9 * c], k: 1, g: 0.7 + 0.5 * c }).field('mist', { k: 0.8 * c, x: [1.2, 1.2, 0.35, 0.25], at: [0, -1], g: 0.4 });
    b.bits({ n: 70, way: 'stream', at: [0, FLOOR, 0], box: [b.ex, 0.3, 0.8], v: [0.8, 3], w: 0.02, life: 1.4, spr: 'drop', solid: true, size: [0.02, 0.07], br: 1.3 * c, c: [b.W, b.A, mulC(b.A, 0.5)] }).bits({ n: 40, way: 'gather', life: 1.1, r: [1.4, 3], w: 3, drag: 1.4, spr: 'bat', solid: true, size: [0.05, 0.16], flip: 9, br: 0.7 * c, c: [b.A, mulC(b.A, 0.4), mulC(b.A, 0.2)] });
  }],
  // 退潮：海水全退下去露出黑底，远处那堵浪墙慢慢立起来
  sea: ['drop', (b, c) => {
    const e = io(seg(c, 0, 0.55)), w = io(seg(c, 0.4, 1)); b.field('beam', { k: 0.6 * c, x: [b.up, 0.6, 0, 1], a: b.B });
    b.field('sea', { k: 0.6 * w, g: 0.6, x: [-1.4 + 1.5 * w, 0.4 + 0.5 * w], b: mulC(b.A, 0.4), r: 0.8, seed: 0.7 }).field('sea', { k: 1, g: 0.9, x: [-0.35 - 1.1 * e, 0.35], b: mulC(b.A, 0.7), over: true });
    gale(b, e * (1 - seg(c, 0.85, 1)), [0.1, -1, 0.3], 2.4, { n: 140, box: [b.ex, 0.7, 1], at: [0, -0.9, 0], c: [WHT, b.W, b.A] }); lift(b, w, { n: 160, v: [0.8, 2.6], at: [0, -0.9, 0] }); b.post.heat = 0.6 * w;
  }],

  /* ---------- 星辰与神话 ---------- */
  // 气从脚底下烧起来，三圈光一圈一圈收紧，石子全浮着抖
  cosmo: ['pulse', (b, c) => {
    b.field('aura', { k: 1.2 * out(c), x: [0.35 + 0.75 * c + 0.08 * Math.sin(c * 40) * c, 1.8], g: 1.1 }).field('spiral', { k: 0.7 * c, x: [2.1 - 1.1 * c, 0.35, 0.42], y: [0.9], g: 0.9 });
    for (let i = 0; i < 3; i++) { const e = clamp(c * 1.5 - i * 0.25); if (e > 0 && e < 1) ring(b, 2.3 * (1 - e) + 0.15, turn(1.2, 0, 0), 1.2 * hump(e, 0, 0.6, 1), [0, FLOOR + 0.9 * e, 0], 0.05); }
    lift(b, c, { n: 200, v: [1.4, 4.4], long: 1.8 }); lift(b, c, { n: 26, spr: 'rock', solid: true, size: [0.03, 0.1], flip: 2, spin: 2, br: 1.1, c: ROCK });
  }],
  // 毒针一根一根亮出来，齐齐往后一收，全对着一个点
  needle: ['dolly', (b, c) => {
    const p = inn(seg(c, 0.78, 1));
    for (let i = 0; i < 7; i++) { const a = 0.35 + (i / 6) * (Math.PI - 0.7), t0 = 0.08 + i * 0.09, o = pop(c, t0, 0.1), r = 1.05 + 0.55 * p; if (o <= 0) continue; const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8 - 0.1; b.prop('icon/needle', { size: 0.42 * o, at: [x, y, 0.2 - p * 0.6], m: turn(0, 0, a + Math.PI / 2), halo: 1.2, rim: 1.3, em: 0.9, flash: tick(c, t0, 10) }).star(x * 0.72, y * 0.72, 0.3, 2.2 * tick(c, t0 + 0.02, 12)); if (p > 0) b.wire([[x, y], [0, -0.05]], 0.018, 0.9 * p, { mat: 5 }); }
    b.star(0, -0.05, 0.12 + 0.5 * p, 1.2 * c + p, b.A); ring(b, 0.6 - 0.45 * p, turn(), 0.9 * c, [0, -0.05, 0], 0.014); suck(b, p, { n: 300, at: [0, -0.05, 0] });
  }],
  // 一大盘星星越转越快、越收越紧，几颗星球排着队被卷进去
  galaxy: ['spin', (b, c) => {
    b.field('spiral', { k: 1.1 * out(c), x: [2.3 - 1.75 * io(c), 0.3 + c * c * 3.4, 0.5], y: [0.8], g: 0.8 + 0.6 * c });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + c * c * 9, r = (1.7 - i * 0.12) * (1 - 0.75 * io(c)); b.field('orb', { x: [3, 0.16 - 0.06 * c - i * 0.012], at: [Math.cos(a) * r, Math.sin(a) * r * 0.45], k: seg(c, i * 0.08, i * 0.08 + 0.15), a: [b.A, b.B, hue(30), hue(190)][i], over: Math.sin(a) < 0, seed: i * 0.2 }).band(Array.from({ length: 14 }, (_, j): V3 => { const h = j / 13, A = a - (1 - h) * 0.9; return [Math.cos(A) * r, Math.sin(A) * r * 0.45, 0]; }), { wide: (f) => 0.05 * f, mat: 0, k: 0.9 * c, fade: (f) => f * f }); }
    b.bits({ n: 900, way: 'gather', life: 1, r: [1.4, 3], w: 5, drag: 1.7, size: [0.005, 0.02], long: 2, br: 2 * c, box: [1, 0.45, 1], m: turn(0, 0, 0.35) });
  }],
  // 空间先是一根头发丝，从上往下撕开，边上的东西都被扯弯
  rift: ['pull', (b, c) => {
    const g = seg(c, 0.06, 0.5), h = 1.5, j = (y: number) => (b.r(Math.floor((y + 3) * 7), 31) - 0.5) * 0.12, w = 0.02 + 0.09 * tick(c, 0.55, 5) + 0.05 * Math.sin(c * 60) * seg(c, 0.7, 1);
    if (g < 1) b.wire(Array.from({ length: 22 }, (_, i): V3 => { const y = h - (i / 21) * 2 * h * g; return [j(y), y, 0.1]; }), 0.05, 1.8).star(j(h - 2 * h * g), h - 2 * h * g, 0.4, 2.4); else b.field('rift', { k: 1, g: 1, x: [Math.max(0.01, w) + 0.02, h] });
    b.web(Array.from({ length: 6 }, (_, i) => { const m = i % 2 ? 1 : -1, y = (i / 5 - 0.5) * 2.2, on = seg(c, 0.5 + i * 0.05, 0.75 + i * 0.05); return { p: path(b, [0, y, 0], [m * (0.6 + 0.7 * b.r(i, 33)) * Math.max(0.05, on), y + (b.r(i, 34) - 0.5) * 0.7, 0], 520 + i, 0.2), k: on * 0.8, w: 0.035 }; }));
    b.bits({ n: 700, way: 'gather', life: 0.8, r: [0.8, 2.6], w: 0, drag: 2.6, box: [1, 0.1, 0.5], size: [0.005, 0.02], long: 2.8, br: 2 * seg(c, 0.3, 0.9), at: [0, 0.5, 0] }).bits({ n: 700, way: 'gather', life: 0.8, r: [0.8, 2.6], w: 0, drag: 2.6, box: [1, 0.1, 0.5], size: [0.005, 0.02], long: 2.8, br: 2 * seg(c, 0.3, 0.9), at: [0, -0.6, 0], seed: 5 });
    b.post.chroma += 0.004 * c; b.post.waves.push([b.cx / b.w, 1 - b.cy / b.h, 0.8 * b.R / b.h, -0.035 * seg(c, 0.4, 1)]);
  }],
  // 一只、两只、三只眼睛睁开，全都在看你
  illusion: ['spin', (b, c) => {
    b.field('ink', { k: 0.7 * out(c), x: [2.4 - 1.2 * c, 0.4], g: 0.9 }).field('veil', { k: 0.6 * c, x: [-0.8], g: 1 });
    ([[-0.75, 0.75, 0.4], [0.8, 0.35, 0.34], [-0.55, -0.65, 0.3], [0.6, -0.8, 0.36], [0, 0.02, 0.62]] as const).forEach(([x, y, z], i) => { const o = out(seg(c, i * 0.14, i * 0.14 + 0.2)); if (o > 0) b.field('eye', { at: [x, y], x: [o * (i === 4 ? 1 : 0.85), -x * 0.8 + Math.sin(c * 30 + i) * 0.05, -y * 0.8, z], g: 0.7 + 0.5 * c, k: o, over: i === 4, a: i % 2 ? b.B : b.A }); });
    b.bits({ n: 200, way: 'gather', life: 1.1, r: [1, 2.6], w: -4, drag: 1.6, size: [0.008, 0.028], long: 1.4, br: 1.8 * c });
  }],
  // 双手举过头顶那样：冷气一层层往上抽，在头顶上攒成一颗钻
  diamond: ['rise', (b, c) => {
    const y = 0.95; b.field('veil', { k: 0.9 * c, x: [-0.9 + 0.5 * c], g: 0.9, b: hue(158) });
    for (let i = 0; i < 4; i++) { const e = (c * 1.7 - i * 0.24); if (e > 0 && e < 1) ring(b, 1.7 * (1 - e) ** 0.8 + 0.1, LAY, 1.3 * hump(e, 0, 0.35, 1), [0, FLOOR + (y - FLOOR) * io(e), 0], 0.04); }
    b.field('ice', { x: [7, c * 0.8], at: [0, y], r: 0.75, g: 0.15 + 0.75 * io(c), k: seg(c, 0.2, 0.5) }).star(0, y, 0.35 + 0.5 * c, 2 * c * c);
    b.bits({ n: 420, way: 'gather', at: [0, y, 0], life: 0.9, r: [1.2, 2.8], w: 1, drag: 2, box: [0.8, 1, 0.8], dir: [0, -1, 0], size: [0.006, 0.024], long: 1.6, br: 2 * c, c: [WHT, b.W, b.A] }).bits({ n: 60, way: 'stream', at: [0, FLOOR, 0], box: [b.ex, 0.2, 0.6], v: [0.8, 2.6], w: 0.03, life: 1.2, spr: 'spark', size: [0.02, 0.09], tw: 1, br: 1.6 * c });
  }],
  // 一圈圈莲瓣从大开合成一个苞，三层经轮上下叠着转
  lotus: ['still', (b, c) => {
    [-1.1, 0, 1.1].forEach((y, i) => b.field('sigil', { x: [8, 0.76, i % 2 ? -1.2 : 1.2, 1.35 - Math.abs(y) * 0.3], at: [0, y], g: out(seg(c, 0.1 + i * 0.18, 0.5 + i * 0.18)) * 1.15, k: 0.75, seed: i * 0.3 }));
    const o = 1.35 * (1 - io(seg(c, 0.12, 0.92))), z = out(seg(c, 0, 0.3)); petals3(b, 'lotus', 10, 0.62 * z, o, 0, c * c * 4, 0.52 * z, -0.45, 0.95); petals3(b, 'lotus', 6, 0.28 * z, o * 0.7, 0, -c * c * 5, 0.44 * z, -0.4, 0.95);
    b.glow(0, 0, 0.5 + 0.8 * c, 0.4 + 1.2 * c * c, b.W); suck(b, c, { n: 260, w: 1.2, box: [1, 1, 0.5], c: GOLD });
  }],
  // 一块块晶板从四面飞来，咔咔咔拼成一堵墙
  crystal: ['push', (b, c) => {
    b.field('veil', { k: 0.4 * c, x: [-0.6], g: 0.8 });
    for (let i = 0; i < 15; i++) { const x = (i % 3 - 1) * 0.62, y = (Math.floor(i / 3) - 2) * 0.62, t0 = 0.05 + b.r(i, 35) * 0.55, e = out(seg(c, t0, t0 + 0.24)), h = b.r(i, 36) * TAU, P = to([Math.cos(h) * 3.4, Math.sin(h) * 3.2, 1], [x, y, 0], e); if (e > 0) b.prop('icon/tile', { size: 0.29, at: P, m: turn((1 - e) * 3, (1 - e) * 4 + 0.12 * Math.sin(b.t + i), (1 - e) * 2), k: 0.75, tone: i % 2 ? mixC(WHT, b.A, 0.45) : mixC(WHT, b.B, 0.4), rim: 1.2, em: 0.15, halo: 0.25, flash: 0.8 * tick(c, t0 + 0.2, 12), sweep: c * 2.4 - 0.4 }).star(x, y, 0.3, 1.6 * tick(c, t0 + 0.22, 14)); }
    b.field('glass', { k: 0.8 * seg(c, 0.6, 1), x: [2.4, 0, 1, 0.3], g: seg(c, 0.55, 1) });
  }],
  // 龙从底下盘着往上游，越盘越快
  dragon: ['rise', (b, c) => {
    b.field('mist', { k: 0.9 * c, x: [1.2, 1.3, 0.4, 0.3], at: [0, -1.1], g: 0.6 }).field('wind', { k: 0.45 * c, g: 0.7 }); serpent(b, 1.25, io(seg(c, 0.02, 0.95)), Math.min(1, c * 5), true, [0, 0.05 - 0.4 * (1 - c), 0], 2.1);
    b.bits({ n: 240, way: 'helix', r: [1.1, 0.3], box: [0, 1.6, 0], w: 2, arms: 3, cone: 1, life: 0.9, size: [0.008, 0.03], long: 1.4, br: 2 * c }); lift(b, c, { n: 60, v: [1.4, 4], long: 1.6 });
  }],
  // 拉弓：弓在右上，弦一寸寸往回拉，箭尖上的光越攒越尖
  arrow: ['left', (b, c) => {
    const an = 0.72, d: [number, number] = [Math.sin(an), Math.cos(an)], n: [number, number] = [-d[1], d[0]], pull = io(seg(c, 0.12, 0.85)), sh = Math.sin(c * 130) * 0.008 * seg(c, 0.75, 1), B = 0.5, bend = 0.28 + pull * 0.22, at = (l: number, s: number): V3 => [d[0] * l + n[0] * s + sh, d[1] * l + n[1] * s + sh, 0.1], z = out(seg(c, 0, 0.14));
    wings(b, 1.5, 0.2 + 0.7 * pull, 0.5 * z, [0, 0.1, -0.5]);
    b.band(Array.from({ length: 30 }, (_, i) => { const s = (i / 29 - 0.5) * 2; return at(B - bend * s * s * 1.7 + 0.12 * Math.abs(s) ** 6, s * 1.25 * z); }), { wide: (f) => 0.055 * Math.sin(f * Math.PI) ** 0.5 + 0.012, mat: 6, k: 1.1, a: GOLD[2], b: GOLD[1], w: WHT });
    const nk = B - bend * 1.7 + 0.12 - 1.0 * pull, T = (s: number) => at(B - bend * 1.7 + 0.12, s * 1.25 * z); b.wire([T(-1), at(nk, 0), T(1)], 0.02, 1.4, { mat: 5 });
    b.prop('icon/arrow', { size: 0.95 * z, at: at(nk + 0.9, 0), m: turn(0, 0, -an), halo: 1.2 + pull, rim: 1.3, em: 0.6 + pull * 0.5, sweep: c * 2 - 0.3 }); const tip = at(nk + 1.8, 0); b.star(tip[0], tip[1], 0.18 + 0.4 * pull * pull, 1 + 0.9 * pull); suck(b, pull, { at: tip, n: 420, w: 0.6, r: [0.8, 2], c: GOLD });
  }],
  // 光速拳：先把每一拳的线路画满屏
  plasma: ['push', (b, c) => {
    for (let i = 0; i < 26; i++) { const t0 = i * 0.032, a = b.r(i, 37) * TAU, x = (b.r(i, 38) - 0.5) * 1.6, y = (b.r(i, 39) - 0.5) * 2.2, g = out(seg(c, t0, t0 + 0.1)), P: V3 = [x - Math.cos(a) * 2.6, y - Math.sin(a) * 2.6, 0], Q: V3 = [x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 0]; if (g > 0) b.wire([P, to(P, Q, g)], 0.022, 0.28 + 1.7 * tick(c, t0, 13)); }
    b.field('orb', { x: [0, 0.5 - 0.28 * io(c)], k: out(c), g: 0.8 + c }); crackle(b, { n: 5, r: 0.7 + 0.6 * c, k: c });
  }],
  // 鬼火一团团从地里冒出来，排着队往天上那个洞里爬
  soul: ['rise', (b, c) => {
    const y = b.up * 0.7; b.field('spiral', { k: 0.9 * c, x: [0.55 + 0.4 * c, 0.2, 0.32], y: [1.4], at: [0, y], g: 1 }).field('mist', { k: 0.6 * c, x: [1.4, 0.9, 0.4, 0.3], at: [0, -0.9], g: 0.4 });
    for (let i = 0; i < 12; i++) { const e = clamp(c * 1.45 - i * 0.05), a = i * 2.1 + e * 5, r = 1.2 * (1 - e) ** 0.7 + 0.04; if (e > 0 && e < 1) wisp(b, Math.cos(a) * r, FLOOR + (y - FLOOR) * e, 0.36 * (1 - e * 0.5), 1, i, Math.sin(a) * r * 0.5); }
    b.prop('icon/skull', { size: 0.5 + 0.35 * c, at: [0, 0.1, -0.2], spirit: true, k: 0.9 * seg(c, 0.35, 0.8), halo: 1.2, m: turn(0.25 * (1 - c), 0, 0) });
  }],
  // 先蹲下去、翅膀收紧，再一扇
  phoenix: ['drop', (b, c) => {
    const cr = hump(c, 0, 0.45, 0.95), o = 0.12 + 0.95 * back(seg(c, 0.5, 0.92)), y = -0.55 * io(cr); wings(b, 1.35, o, Math.min(1, c * 4), [0, y, 0], 'fire');
    b.field('fire', { k: 0.9 * c, g: 0.4 + 0.5 * c, x: [0, 1.4], at: [0, y - 0.1] }).field('fire', { x: [1, 1.4], g: 0.6 * c, k: 0.8, seed: 0.3 }); lift(b, c, { n: 170, v: [1.2, 4], w: 0.18, freq: 4, c: [b.W, b.B, b.A] });
    b.bits({ n: 30, way: 'gather', life: 0.9, r: [1.2, 2.6], w: 2, drag: 1.8, spr: 'feather', solid: 0.5, size: [0.05, 0.14], spin: 4, flip: 3, br: 1.8 * c, c: [b.W, b.B, b.A] }); b.post.heat = 0.6 + c;
  }],
  // 带刺的藤从四个角爬进来，围着一朵慢慢开的玫瑰
  rose: ['push', (b, c) => {
    for (let i = 0; i < 6; i++) { const X = (i % 2 ? 1 : -1) * (b.ex + 0.1), Y = [b.up, b.up * 0.9, -b.down, -b.down * 0.9, 0.3, -0.4][i], a = Math.atan2(-Y, -X), P = grown(vine(b, a, Math.hypot(X, Y) * 0.92, i, 1.7, X, Y), io(seg(c, i * 0.05, 0.85))), e = P[P.length - 1]; b.band(P, { wide: (f) => 0.06 * (1 - f * 0.7), mat: 6, a: hue(130, 60, 34), b: hue(110, 50, 40), k: 0.95, seed: i }); for (let j = 3; j < P.length - 1; j += 4) { const p = P[j], n = P[j + 1], x = n[0] - p[0], y = n[1] - p[1], l = Math.hypot(x, y) || 1, s = j % 8 < 4 ? 1 : -1; b.wire([p, [p[0] - (y / l) * 0.11 * s + x * 0.6, p[1] + (x / l) * 0.11 * s + y * 0.6, p[2]]], 0.024, 0.9, { c: hue(120, 40, 50) }); } b.glow(e[0], e[1], 0.16, 0.8, b.A); }
    const z = 0.12 + 0.68 * out(seg(c, 0.1, 0.9)); b.glow(0, 0, 1.1 * c, 0.5).prop('icon/rose', { size: z, at: [0, 0, 0.15], m: turn(-0.6 + 0.5 * c, 0.2, c * 2.6), halo: 0.5 + c * 0.5, rim: 0.35, em: 0.12 + 0.3 * c * c });
    b.bits({ n: 90, way: 'gather', life: 1.1, r: [1, 2.6], w: 3, drag: 1.6, spr: 'petal', solid: true, size: [0.04, 0.12], spin: 3, flip: 3, br: 1.2 * c, box: [1, 0.6, 1] });
  }],
  // 牛要冲：低头，蹄子刨两下地，角从远处直直顶过来
  horn: ['dolly', (b, c) => {
    [0.16, 0.38, 0.6].forEach((a, i) => stomp(b, c, a, i % 2 ? 0.45 : -0.45, 0.9)); const go = inn(seg(c, 0.62, 1)), z = -2.6 + 1.3 * out(seg(c, 0, 0.5)) + 1.9 * go, y = -0.15 - 0.22 * hump(c, 0.3, 0.6, 1) + Math.sin(c * 90) * 0.015;
    b.field('mist', { k: 0.8 * c, x: [1.1, 1.3, 0.35, 0.4], at: [0, -1], g: 0.3, a: [0.6, 0.42, 0.22], b: [0.34, 0.24, 0.14] }).field('warp', { k: 1.1 * go, x: [26, 2.6, 0.3], g: 1.1 });
    for (const m of [-1, 1]) b.prop('icon/horn', { size: 0.95, at: [m * 0.66, y, z], m: turn(0.35 * hump(c, 0.2, 0.6, 1), m < 0 ? 0 : Math.PI, 0), k: Math.min(1, c * 5), halo: 1, rim: 1, em: 0.3 + 0.4 * go }).star(m * 0.12, y - 0.12, 0.2, 1.6 * c, [1, 0.35, 0.12]);
    b.field('aura', { k: 0.7 * go, x: [0.9, 1.6] });
  }],
  // 剑从地里拔出来
  sword: ['rise', (b, c) => {
    const y = -1.7 + 1.75 * io(seg(c, 0.05, 0.75)); stomp(b, c, 0.02, 0, 0.8); b.field('beam', { k: 0.8 * c, x: [2, 0.3, 0.05 + 0.08 * c, 0.8] }).field('quake', { k: 0.6 * (1 - c * 0.6), g: 0.4, x: [-0.7] });
    b.prop('arm/sword', { size: 1.15, at: [0, y, 0.1], m: turn(0, 2.4 * (1 - io(c)), 0), halo: 1.2, rim: 1.2, em: 0.4 + 0.6 * c, sweep: seg(c, 0.5, 1) * 2.4 - 0.4 }).star(0, y + 1.1, 0.7, 2.6 * tick(c, 0.76, 7)); b.bits({ n: 500, way: 'gather', life: 0.6, r: [0.8, 2.6], w: 0, drag: 2.4, box: [1, 1.6, 0.6], size: [0.006, 0.02], long: 2.4, br: 2 * seg(c, 0.5, 1) }); lift(b, c, { n: 90, box: [0.4, 0.1, 0.3], v: [1, 3] });
  }],
  // 星星一颗颗亮起来连成线，握成拳
  meteor: ['push', (b, c) => {
    const P: V3[] = ([[-0.95, 0.75], [-0.42, 0.98], [0.12, 0.62], [0.72, 0.9], [0.98, 0.25], [0.5, -0.12], [0.62, -0.78], [-0.1, -0.3], [-0.62, -0.85], [-0.75, -0.05]] as const).map(([x, y]) => [x * 1.15, y, 0]), g = inn(seg(c, 0.76, 1)), Q = P.map((p) => to(p, [0, 0, 0.2], g)); b.field('spiral', { k: 0.5 * c, x: [1.6, 0.4, 0.5], y: [0.7], g: 0.8 });
    Q.forEach((p, i) => { const t0 = 0.05 + i * 0.06, n = Q[(i + 1) % Q.length], l = seg(c, t0 + 0.03, t0 + 0.12); if (l > 0) b.wire([p, to(p, n, l)], 0.03, 1 - g * 0.5, { mat: 5 }); if (c > t0) b.star(p[0], p[1], 0.13 + 0.3 * tick(c, t0, 9), 1.8 + tick(c, t0, 9)); });
    b.hand({ pose: between(POSES.open, POSES.fist, io(seg(c, 0.45, 0.8))), at: [0.05, -1.9 + 1.55 * out(seg(c, 0.3, 0.7)), 0.3], m: turn(-0.2, 0.25, 0.08), size: 0.85, k: seg(c, 0.3, 0.45), tip: 0.4 * g, lit: [0, 0.8, 1.2] }); suck(b, g, { n: 700, w: 0.8 });
  }],
  // 锁链从两边窜出来，绕着圈一扣一扣勒紧
  chain: ['spin', (b, c) => {
    const e = io(seg(c, 0, 0.9)), sh = Math.sin(c * 110) * 0.012 * seg(c, 0.75, 1);
    for (let i = 0; i < 4; i++) b.band(grown(coil(70, i % 2 ? -c * c * 6 : c * c * 6, { r: (f) => (2.4 - 1.7 * e) * (1 + 0.35 * (1 - f)) + sh, y: (f) => (i - 1.5) * 0.52 * (1.25 - 0.45 * e) + (f - 0.5) * 0.3, turns: 1.05, ph: i * 1.6, flat: 0.32 }), clamp(c * 2.6 - i * 0.16)), { wide: () => 0.12, mat: 7, k: 1, seed: i });
    b.field('aura', { k: 0.8 * c, x: [0.8 - 0.25 * e, 1] }).spray(ago(c, 0.8), { n: 420, v: 3.6, life: 0.5, r: 0.7, c: SPARK, grav: 2, seed: 3 }); suck(b, c, { n: 260, w: 2 });
  }],
  // 光环从天上降下来，翅膀在身后张开，盾在最后一刻合上
  goddess: ['rise', (b, c) => {
    b.field('beam', { k: 0.9 * out(c), x: [b.up + 0.2, 0.65, 0.04 + 0.05 * c, 1] }); wings(b, 1.6, 0.15 + 0.85 * io(seg(c, 0.15, 0.95)), 0.85 * c, [0, 0, -0.3]);
    const y = b.up + 0.3 + (0.86 - b.up - 0.3) * io(seg(c, 0.05, 0.6)); ring(b, 0.62, turn(1.2, 0, 0.1), 1.6, [0, y, 0], 0.05); ring(b, 0.5, turn(1.2, 0, 0.1), 0.9, [0, y, 0], 0.02);
    const s = seg(c, 0.55, 0.95); if (s > 0) for (const m of [-1, 1]) b.prop('icon/shield', { size: 0.72, at: [m * 0.9 * (1 - io(s)), 0, 0.2], m: turn(0, m * 1.5 * (1 - io(s)), 0), k: s * 0.8, tone: [1.15, 1, 0.75], halo: 1, rim: 1.1, em: 0.35 + s * 0.4 }); lift(b, c, { n: 140, w: 0.08, c: GOLD });
  }],
  // 神剑从极光里直直坠下来，插进地里
  odin: ['drop', (b, c) => {
    const d = inn(seg(c, 0.3, 0.62)), y = b.up + 1.4 + (-0.05 - b.up - 1.4) * d; b.field('veil', { k: 1.2 * out(c), x: [-0.7], g: 1.1 }); gale(b, c, [0.35, -1, 0], 1.5, { n: 170, c: [WHT, b.W, b.A] });
    b.prop('arm/sword', { size: 1.1, at: [0, y, 0.1], m: turn(0, 0.2, Math.PI), tone: [0.72, 1, 1.1], halo: 1.2, rim: 1.2, em: 0.5 + 0.4 * c, flash: tick(c, 0.62, 9) }); if (d < 1 && d > 0) b.band([[0, y + 3], [0, y + 0.8]], { wide: (f) => 0.16 * f, mat: 0, k: 1.4, fade: (f) => f * f });
    stomp(b, c, 0.62, 0, 1.4, [WHT, b.W, b.A]); if (c > 0.62) b.field('sigil', { x: [9, 0.72, 0.9, 1.9], at: [0, FLOOR], g: 1.2 * out(seg(c, 0.62, 0.9)), k: 1 }).field('quake', { k: 0.8, g: 0.6 * out(seg(c, 0.62, 0.8)), x: [-0.7] });
  }],
  // 日食：天光一点点被遮掉，黑翅膀从两边合拢
  hades: ['push', (b, c) => {
    b.field('mist', { k: 0.9 * c, x: [1.2, 0.8, 0.3, 0.6], g: 0.4 }); const y = 0.45, X = 1.5 * (1 - io(seg(c, 0, 0.72))); b.field('orb', { x: [3, 0.5, 0.2], at: [0, y], k: 1 - 0.4 * c, a: mixC(b.A, WHT, 0.4), b: WHT, g: 1 }).field('hole', { x: [0.98, 0.2, 0.05], at: [X, y], k: 1, g: 0.25, over: true }).star(-0.42, y + 0.24, 0.5, 2.6 * tick(c, 0.72, 6));
    wings(b, 2.1, 1.05 - 0.75 * io(seg(c, 0.3, 1)), c, [0, -0.3, 0.3], 'dark'); b.bits({ n: 60, way: 'orbit', r: [0.4, 1.8], box: [0, 1.5, 0], w: 0.15, spr: 'feather', solid: true, size: [0.05, 0.15], flip: 1, spin: 0.6, br: 0.45 * c, c: [mulC(b.A, 0.9), mulC(b.A, 0.4), [0.05, 0.04, 0.08]] }); suck(b, seg(c, 0.6, 1), { n: 400, at: [0, y, 0], w: 1 });
  }],
  // 九团狐火扇形排开，一团一团点着，再转成一个圈
  foxfire: ['spin', (b, c) => {
    const g = io(seg(c, 0.55, 1)); for (let i = 0; i < 9; i++) { const o = pop(c, i * 0.055, 0.12), a = 0.15 + (i / 8) * (Math.PI - 0.3), A = a + g * 5 + (g * i * TAU) / 9 * 0.6, r = 1.35 * (1 - 0.72 * g); if (o > 0) wisp(b, Math.cos(A) * r, Math.sin(A) * r * (1 - 0.3 * g) - 0.35 * (1 - g), 0.4 * o * (1 - 0.3 * g), 1 + tick(c, i * 0.055, 9), i, Math.sin(A) * 0.4 * g); }
    b.field('mist', { k: 0.6 * c, x: [1.3, 0.9, 0.4, 0.2], g: 0.5 }).field('aura', { k: 0.8 * g, x: [0.7, 1.2] }); suck(b, g, { n: 420, w: 4, drag: 1.7 });
  }],
  // 几颗行星各走各的，最后一刻连成一线
  orbit: ['dolly', (b, c) => {
    const m = turn(1.15, 0.2, 0.25), C = [b.A, b.B, mixC(b.A, WHT, 0.4), hue(28), hue(190)]; b.field('orb', { x: [3, 0.2 + 0.08 * c, 0.3 * c], a: b.B, b: mixC(b.B, WHT, 0.4), g: 0.8 + c });
    for (let i = 0; i < 5; i++) { const r = 0.5 + i * 0.32, a = 0.9 + (1 - io(c)) * (4.6 - i * 0.55) * (i % 2 ? 1 : -1), pt = (A: number): V3 => { const x = Math.cos(A) * r, y = Math.sin(A) * r; return [m[0] * x + m[3] * y, m[1] * x + m[4] * y, m[2] * x + m[5] * y]; }, p = pt(a); b.hoop(r, m, [0, 0, 0], 0.012, 0.6 * out(seg(c, i * 0.06, 0.4))).field('orb', { x: [3, 0.08 + (i % 3) * 0.03], at: [p[0], p[1]], a: C[i], b: mixC(C[i], WHT, 0.4), k: seg(c, i * 0.05, 0.2 + i * 0.05), over: p[2] > 0, seed: i * 0.17 }).band(Array.from({ length: 14 }, (_, j) => pt(a + (1 - j / 13) * 1.1 * (1 - c) * (i % 2 ? 1 : -1))), { wide: (f) => 0.045 * f, mat: 0, k: 1, fade: (f) => f * f }); }
    const l = seg(c, 0.88, 1); if (l > 0) { const P = m, x = Math.cos(0.9) * 2.6, y = Math.sin(0.9) * 2.6; b.wire([[-(P[0] * x + P[3] * y), -(P[1] * x + P[4] * y)], [P[0] * x + P[3] * y, P[1] * x + P[4] * y]], 0.07, 2 * l); }
  }],
  // 一条星河从左下角淌进来，绕半圈淌进手心
  starry: ['right', (b, c) => {
    const R = (u: number): V3 => { const a = 3.7 + u * 4.2, r = 2.3 * (1 - u) ** 0.8; return [Math.cos(a) * r, Math.sin(a) * r * 0.9 + 0.05, Math.sin(a * 1.3) * 0.4]; };
    b.band(trail(48, R, io(c) * 1.05, 0.75), { wide: (f) => 0.3 * Math.sin(f * 2.9 + 0.1), mat: 11, k: 1.1, fade: (f) => f }); for (let i = 0; i < 46; i++) { const u = io(c) * 1.05 - b.r(i, 41) * 0.75, p = R(clamp(u)), o = 0.16 * (1 - clamp(u)) + 0.02; if (u > 0) b.star(p[0] + (b.r(i, 42) - 0.5) * o * 2, p[1] + (b.r(i, 43) - 0.5) * o * 2, 0.05 + 0.09 * b.r(i, 44), 1.2 + Math.sin(b.t * 9 + i), i % 3 ? b.W : b.B); }
    b.bits({ n: 90, way: 'orbit', r: [0.3, 2], box: [0, 1.7, 0], w: 0.25, spr: 'spark', size: [0.02, 0.09], tw: 1, br: 1.5 * c });
  }],

  /* ---------- 异能与格斗 ---------- */
  // 一片片鳞从左往右翻过去，翻到哪儿颜色就换到哪儿
  camo: ['still', (b, c) => {
    const h = b.t * 60, X = b.ex, Y = 1.55; for (let i = 0; i < 40; i++) { const x = ((i % 5) - 2) * (X / 2.4), y = (Math.floor(i / 5) / 7 - 0.5) * 2 * Y, d = seg(c * 1.5, (x / X + 1) * 0.25 + (y / Y + 1) * 0.1, (x / X + 1) * 0.25 + (y / Y + 1) * 0.1 + 0.4); if (d <= 0) continue; const f = d < 1 ? 1 : 0.45 + 0.2 * Math.sin(b.t * 7 + i); b.prop('icon/tile', { size: 0.23, at: [x, y, 0.15 * Math.sin(d * Math.PI)], m: turn(0, d * Math.PI * 2, 0.78), k: f * 0.8, tone: hue(h + x * 60 + y * 40 + d * 150, 85, 62), rim: 1.1, em: 0.3, halo: 0.2, flash: hump(d, 0, 0.5, 1) * 0.5 }); }
    b.field('glass', { k: 0.6 * seg(c, 0.4, 1), x: [5.2, 0, 0.9, 0.2], a: hue(h), b: hue(h + 120), g: c }); suck(b, seg(c, 0.7, 1), { n: 420, w: 2, c: [hue(h), hue(h + 120), hue(h + 240)], mix: 0.4 });
  }],
  // 闭着的眼慢慢睁开，声波全倒着往瞳孔里收
  mindread: ['push', (b, c) => {
    const o = Math.max(0.02, io(seg(c, 0.12, 0.85)) - 0.5 * tick(c, 0.42, 16)); for (let i = 0; i < 5; i++) { const e = (c * 2 + i / 5) % 1; ring(b, 2.4 * (1 - e) + 0.2, turn(), 0.9 * hump(e, 0, 0.6, 1) * c, [0, 0, -0.1], 0.03); }
    b.field('eye', { x: [o, Math.sin(c * 14) * 0.35 * (1 - c), 0, 0.7 + 0.35 * c], g: 0.6 + 0.6 * c, k: seg(c, 0, 0.15), over: true }).field('net', { k: 0.6 * c, x: [2.4], g: 0.7 + c }); if (o < 0.05) b.wire([[-0.7, 0], [0, -0.06], [0.7, 0]], 0.03, 1.2); suck(b, c, { n: 500, w: 0.3, r: [1.2, 3] });
  }],
  // 从脚底一寸寸变成石头：灰色往上爬，爬到哪儿哪儿就不动了
  stone: ['quake', (b, c) => {
    b.field('quake', { k: 0.8 * c, g: 0.2 + 0.6 * c, x: [-0.6] }); const top = FLOOR - 0.2 + 2.4 * io(c);
    for (let i = 0; i < 46; i++) { const h = b.r(i, 45), y = FLOOR - 0.15 + h * 2.4, x = (b.r(i, 46) - 0.5) * (1.5 - h * 0.7), o = pop(top - y, 0, 0.22); if (o > 0) b.bits({ n: 1, fixed: true, way: 'orbit', at: [x, y, (b.r(i, 47) - 0.5) * 0.6], r: [0, 0], spr: 'rock', solid: true, size: [(0.15 + 0.12 * b.r(i, 48)) * o, (0.15 + 0.12 * b.r(i, 48)) * o], br: 1 + tick(top - y, 0, 9), c: [[0.92, 0.94, 0.86], [0.62, 0.64, 0.58], b.A], seed: i }); }
    b.bits({ n: 160, way: 'stream', at: [0, top, 0], box: [0.7, 0.05, 0.4], v: [0.1, 0.8], w: 0.05, life: 0.7, size: [0.008, 0.026], br: 2.2 * c }).bits({ n: 120, way: 'orbit', r: [0.3, 1.8], box: [0, 1.6, 0], w: 0, size: [0.008, 0.024], br: 1.2 * c }); b.field('mist', { k: 0.5 * c, x: [1.4, 1.3, 0.4, 0.4], at: [0, -1], g: 0.3 });
  }],
  // 四面八方的乌鸦往一个黑团里扎
  crow: ['spin', (b, c) => {
    b.field('moon', { x: [0.95 * out(c), 0, 0, -0.7 + 0.3 * c], at: [0, 0.1], k: 0.9 * out(c), a: mixC(b.A, WHT, 0.5), g: 0.9 }).field('mist', { k: 0.7 * c, x: [1.3, 0.9, 0.5, 0.7], g: 0.3 });
    b.bits({ n: 90, way: 'gather', life: 1.1, r: [1.6, 3.6], w: 3.4, drag: 1.4, spr: 'bird', solid: true, size: [0.09, 0.28], flip: 9, br: 0.25, k: c, fout: 0.2, c: [[0.16, 0.14, 0.24], [0.07, 0.06, 0.12], b.A], mix: 0.1 }).bits({ n: 26 * c, way: 'orbit', r: [0.1, 0.55], box: [0, 0.35, 0], w: 4, spr: 'bird', solid: true, size: [0.1, 0.24], flip: 10, br: 0.2, c: [[0.14, 0.12, 0.2], [0.05, 0.05, 0.09], b.A], mix: 0.1 }).bits({ n: 26, way: 'fall', box: [b.ex, b.up, 0.8], dir: [0.2, -1, 0], v: [0.4, 1], w: 0.2, spr: 'feather', solid: true, size: [0.05, 0.13], spin: 2, flip: 2, br: 0.35 * c, c: [[0.24, 0.2, 0.36], [0.1, 0.09, 0.16], b.A] });
  }],
  // 四周的气被压过来，一层层六角格子拼成罩子
  barrier: ['pull', (b, c) => {
    const e = io(c); b.field('orb', { x: [1, 2.3 - 1.35 * e], k: 0.95 * out(c), g: 0.7 + 0.4 * c, q: c }).field('orb', { x: [1, 1.5 - 0.85 * io(seg(c, 0.3, 1))], k: 0.6 * seg(c, 0.3, 0.5), g: 0.8, q: 1 - c, seed: 0.4 });
    for (let i = 0; i < 4; i++) b.band(coil(44, c * 7 + i * 1.5, { r: () => 1.7 - 0.75 * e, y: (f) => (i - 1.5) * 0.5 + (f - 0.5) * 0.35, turns: 0.6, flat: 0.28 }), { wide: (f) => 0.06 * Math.sin(f * Math.PI), mat: 0, k: 1.1 * c, fade: (f) => f }); suck(b, c, { n: 500, r: [1.2, 3], w: 1.6 });
  }],
  // 一只手从上面伸下来，五根线一根根垂下去，把底下的面具一顿一顿提起来
  puppet: ['still', (b, c) => {
    const st = Math.min(4, Math.floor(c * 5.2)), fr = c * 5.2 - st, jerk = (st + back(clamp(fr * 2.6))) / 5, y = -1.9 + 1.75 * clamp(jerk, 0, 1.02), d = b.hand({ pose: between(POSES.open, POSES.claw, 0.55 + 0.35 * Math.sin(jerk * 12)), at: [0.05, b.up + 0.75 - 0.95 * out(seg(c, 0, 0.3)), 0.1], m: turn(0.15, 0.1, Math.PI + 0.08 * Math.sin(jerk * 9)), size: 0.72, k: seg(c, 0, 0.1), tip: 0.5, lit: [0, -0.8, 1.2] });
    for (let i = 0; i < 5; i++) { const g = out(seg(c, 0.06 + i * 0.05, 0.22 + i * 0.05)), T = tipOf(d, i), E: V3 = [(i - 2) * 0.17, y + 0.42 - Math.abs(i - 2) * 0.12, 0.1], Q = to(T, E, g), n = 8, sl = 0.08 * (1 - clamp(fr * 2.6)); if (g > 0) b.wire(Array.from({ length: n }, (_, j) => { const f = j / (n - 1), p = to(T, Q, f); return [p[0] + Math.sin(f * Math.PI) * sl * (i - 2), p[1], p[2]]; }), 0.018, 1.1, { mat: 5 }).glow(T[0], T[1], 0.1, 1); }
    b.prop('icon/mask', { size: 0.52, at: [0, y, 0.12], m: turn(0.25 * (1 - jerk), 0.3 * Math.sin(jerk * 8), 0.28 * Math.sin(jerk * 11)), halo: 0.8, rim: 0.8, em: 0.15 + 0.3 * c }); b.field('stage', { k: 0.55 * c });
  }],
  // 握拳。每收紧一分，地就裂一道
  force: ['quake', (b, c) => {
    const g = io(seg(c, 0.2, 0.72)), n = [0.3, 0.52, 0.72].reduce((a, t) => a + out(seg(c, t, t + 0.08)) * 0.3, 0); [0.3, 0.52, 0.72].forEach((a, i) => stomp(b, c, a, 0, 0.8 + i * 0.35)); b.field('quake', { k: c, g: 0.12 + n, x: [-0.55] }).field('aura', { k: 0.8 * c, x: [0.6 + 0.5 * n, 1.7], g: 1.1 });
    b.hand({ pose: between(POSES.open, POSES.fist, g), at: [Math.sin(c * 120) * 0.012 * g, -2 + 1.95 * out(seg(c, 0, 0.35)), 0.3], m: turn(-0.15, 0.5 - 0.5 * g, 0.05), size: 1.0, k: seg(c, 0, 0.1), lit: [0.6, 0.4, 1.2] }); b.star(0, 0.35, 0.8, 2 * tick(c, 0.72, 8)); lift(b, c, { n: 30, spr: 'rock', solid: true, size: [0.03, 0.13], spin: 1, flip: 1, br: 1.1, c: ROCK }); suck(b, g, { n: 360, w: 0.4, at: [0, 0.2, 0] });
  }],
  // 掌心朝上往上一托，满地的东西全没了重量
  psy: ['float', (b, c) => {
    const y = -2.1 + 1.15 * out(seg(c, 0, 0.4)); b.hand({ pose: between(POSES.open, POSES.claw, 0.25 + 0.5 * seg(c, 0.5, 1)), at: [0, y, 0.4], m: turn(-0.75, 0.15, 0), size: 0.95, k: seg(c, 0, 0.12), tip: c, lit: [0, 0.9, 1] });
    for (let i = 0; i < 9; i++) { const h = b.r(i, 51), t0 = 0.12 + h * 0.3, e = out(seg(c, t0, t0 + 0.5)), a = i * 0.7 + c * (1.4 + h), r = 0.35 + 0.85 * h, m = turn(e * 3 + i, e * 2.4 + h * 5, 0); if (e > 0) b.cube([Math.cos(a) * r, -1.6 + e * (1.5 + h * 1.1) + Math.sin(b.t * 50 + i) * 0.008 * seg(c, 0.8, 1), Math.sin(a) * r * 0.7], 0.06 + 0.07 * b.r(i, 52), m, { rim: 1, em: 0.25, halo: 0.4 }); }
    for (let i = 0; i < 3; i++) ring(b, 0.55 + i * 0.28, turn(0.9 + i * 0.5, c * 3 * (i % 2 ? -1 : 1), i), 0.9 * seg(c, 0.3 + i * 0.12, 0.5 + i * 0.12), [0, 0.1, 0], 0.025); b.bits({ n: 160, way: 'orbit', r: [0.3, 1.5], box: [0, 1.2, 0], w: 0.4, size: [0.007, 0.026], tw: 0.8, br: 1.6 * c });
  }],
  // 心跳：咚——咚咚。每一下脑袋里就裂开一层
  mindbreak: ['pulse', (b, c) => {
    const H = [0.2, 0.5, 0.8], bt = H.reduce((a, t) => a + tick(c, t, 11), 0), n = H.filter((t) => c >= t).length; b.field('glass', { k: 0.75 * clamp(n / 2 + bt * 0.3), x: [1.7 + n * 0.9, 0.02 * n, 0.9, 0.7], g: 0.3 + 0.3 * n });
    b.prop('icon/skull', { size: 0.62 * (1 + 0.16 * bt), spirit: true, k: 0.25 + 0.75 * clamp(bt + c * 0.4), m: turn(0, 0.12 * Math.sin(c * 50) * bt, 0), halo: 1 + bt }); H.forEach((t) => { const e = clamp(ago(c, t) * 3); if (e > 0) ring(b, 0.4 + 2 * out(e), turn(), 1.4 * (1 - e), [0, 0, 0], 0.05); }); crackle(b, { n: 3 + n * 2, r0: 0.35, r: 0.8 + 0.3 * n, k: clamp(bt) + 0.25 * n, every: 0.3 }); b.post.chroma += 0.005 * bt;
  }],
  // 虚晃两步：左低扫、右中段，第三下才是真的，收在腰上
  kick: ['right', (b, c) => {
    const W = (t0: number, x: number, y: number, ro: number, R: number, dir: number) => { const e = seg(c, t0, t0 + 0.2), f = 1 - seg(c, t0 + 0.14, t0 + 0.36); if (e > 0 && f > 0) b.band(Array.from({ length: 26 }, (_, i): V3 => { const u = i / 25, a = ro + dir * (out(e) * 3 - (1 - u) * 1.9); return [x + Math.cos(a) * R, y + Math.sin(a) * R * 0.5, 0.3 * Math.sin(a)]; }), { wide: (u) => 0.16 * Math.sin(Math.min(1, u + 0.05) * 3) * f, mat: 0, k: 1.3 * f, fade: (u) => u * u, over: true }); };
    W(0.08, -0.3, -0.8, -0.4, 1.15, -1); W(0.34, 0.35, 0.05, 3.4, 1.2, 1); stomp(b, c, 0.1, -0.5, 0.6); stomp(b, c, 0.36, 0.5, 0.7); stomp(b, c, 0.62, -0.1, 1);
    const g = seg(c, 0.6, 1); b.hand({ pose: POSES.fist, at: [-0.45 - 0.35 * io(g), -1.3 + 0.75 * out(g), 0.5 - 0.7 * g], m: turn(-0.3, -0.5, 0.3), size: 0.8, k: seg(g, 0, 0.3), lit: [1, 0.5, 1] }); b.field('aura', { k: 0.7 * g, x: [0.7, 1.6] }); suck(b, g, { n: 480, w: 1.2, at: [-0.5, -0.3, 0] }); gale(b, 0.5 * c, [-1, 0.05, 0], 3, { n: 120 });
  }],
  // 一重重符阵从远处推过来，一重套一重
  rune: ['dolly', (b, c) => {
    for (let i = 0; i < 6; i++) { const t0 = i * 0.12, g = seg(c, t0, t0 + 0.24); if (g > 0) b.field('sigil', { x: [[7, 3, 5, 9, 6, 4][i], 0.06, i % 2 ? -1.1 : 0.9, (1.75 - i * 0.26) * (0.55 + 0.45 * out(g)) * (1 + 0.12 * c)], g: 1.15 * out(g), k: 0.95 - i * 0.06, seed: i * 0.21, a: i % 2 ? b.B : b.A }).star(0, 0, 0.3, 1.4 * tick(c, t0 + 0.16, 10)); }
    b.bits({ n: 40, way: 'gather', life: 0.9, r: [1.2, 2.6], w: 1.4, drag: 2, spr: ['tri', 'ring', 'plus', 'square'], size: [0.03, 0.09], spin: 3, br: 1.8 * c }); suck(b, seg(c, 0.6, 1), { n: 420 });
  }],
  // 八块方块从八个角飞来，咔地拼上，再咔咔拧两下
  cube: ['quake', (b, c) => {
    const e = back(seg(c, 0.05, 0.4)), t1 = back(seg(c, 0.48, 0.62)) * Math.PI / 2, t2 = back(seg(c, 0.7, 0.84)) * Math.PI / 2, M = turn(0.55, 0.65 + c * 0.5, 0), z = 0.225;
    for (let i = 0; i < 27; i++) { const X = (i % 3) - 1, Y = (Math.floor(i / 3) % 3) - 1, Z = Math.floor(i / 9) - 1, sp = 1 + (1 - e) * (4 + b.r(i, 53) * 4); if (!X && !Y && !Z) continue; let p: V3 = [X * z * 2 * sp, Y * z * 2 * sp, Z * z * 2 * sp], m = turn((1 - e) * 4, (1 - e) * 5, 0); if (Y === 1) { const a = t1, q = turn(0, a, 0); p = [q[0] * p[0] + q[6] * p[2], p[1], q[2] * p[0] + q[8] * p[2]]; m = q; } else if (X === 1) { const q = turn(t2, 0, 0); p = [p[0], q[4] * p[1] + q[7] * p[2], q[5] * p[1] + q[8] * p[2]]; m = q; }
      const R = (v: V3): V3 => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]], mm = new Float32Array(9); for (let k = 0; k < 3; k++) mm.set(R([m[k * 3], m[k * 3 + 1], m[k * 3 + 2]]), k * 3); b.cube(R(p), z * 0.94, mm, { rim: 1, em: 0.14 + 0.3 * (tick(c, 0.6, 9) + tick(c, 0.82, 9)), halo: 0.12, tone: [mixC(WHT, b.A, 0.5), mixC(WHT, b.B, 0.5), WHT][(i * 7) % 3] }); }
    for (const a of [0.38, 0.61, 0.83]) { b.star(0, 0, 1.1, 1.6 * tick(c, a, 12)).spray(ago(c, a), { n: 260, v: 3, life: 0.5, r: 0.6, grav: 1, seed: a * 40 }); } b.field('holo', { x: [4], k: 0.35 * c });
  }],
  // 扫描线上下过两遍，框框一个个锁住目标
  scan: ['still', (b, c) => {
    const y = 1.5 * Math.cos(c * 9.4), X = b.ex; b.field('holo', { x: [4], k: 0.45 * c }).wire([[-X, y], [X, y]], 0.09, 2 * out(c)); b.band([[-X, y + 0.32 * Math.sign(Math.sin(c * 9.4))], [X, y + 0.32 * Math.sign(Math.sin(c * 9.4))]], { wide: () => 0.3, mat: 11, k: 0.6 });
    ([[0, 0.1, 0.62], [-0.75, 0.85, 0.2], [0.8, 0.5, 0.24], [-0.7, -0.75, 0.24], [0.65, -0.95, 0.18]] as const).forEach(([x, Y, z], i) => { const t0 = 0.12 + i * 0.15, o = seg(c, t0, t0 + 0.12); if (o <= 0) return; const s = z * (2.6 - 1.6 * back(o)), l = s * 0.4, bl = Math.sin(b.t * 40) > 0 || o >= 1 ? 1 : 0.4; for (const u of [-1, 1]) for (const v of [-1, 1]) b.wire([[x + u * s, Y + v * (s - l)], [x + u * s, Y + v * s], [x + u * (s - l), Y + v * s]], 0.035, 1.4 * bl, { c: i ? b.B : b.W }); b.glow(x, Y, z * 1.4, 0.6 * tick(c, t0 + 0.12, 9)); });
    b.field('holo', { x: [2, 1.7 - 0.75 * io(c)], k: 0.7 * seg(c, 0.45, 0.8) });
  }],
  // 两极越靠越近，铁屑全竖起来绷成弧
  magnet: ['pull', (b, c) => {
    const d = 1.5 - 0.85 * io(c), sh = Math.sin(c * 130) * 0.014 * c; for (let i = 0; i < 10; i++) { const h = (i - 4.5) * 0.24 * (1 + 0.4 * c); b.band(Array.from({ length: 26 }, (_, j): V3 => { const f = j / 25; return [-d + 2 * d * f, Math.sin(f * Math.PI) * h * 1.9 + sh * (i % 2 ? 1 : -1), 0.2 * Math.sin(f * Math.PI)]; }), { wide: () => 0.026, mat: 5, k: 1.1 * c, a: i % 2 ? b.A : b.B }); }
    b.field('orb', { x: [0, 0.26 + 0.08 * c], at: [-d, 0], a: b.B, b: mixC(b.B, WHT, 0.4), g: 0.8 + 0.5 * c, over: true }).field('orb', { x: [0, 0.26 + 0.08 * c], at: [d, 0], a: b.A, b: mixC(b.A, WHT, 0.4), g: 0.8 + 0.5 * c, over: true, seed: 0.4 });
    for (const m of [-1, 1]) b.bits({ n: 46, way: 'gather', at: [m * d, 0, 0], life: 0.8, r: [0.4, 1.9], w: m * 1.5, drag: 1.8, spr: 'shard', solid: true, size: [0.02, 0.08], spin: 3, br: 1.2 * c, c: STEEL, seed: m + 2 }); if (c > 0.6) crackle(b, { n: 5, r0: d * 0.5, r: d, k: seg(c, 0.6, 1) });
  }],
  // 叮的一声荡出去，撞了墙，一圈圈又全收回来
  echo: ['pulse', (b, c) => {
    b.star(0, 0, 0.5, 2.6 * tick(c, 0.04, 10)); for (let i = 0; i < 5; i++) { const u = c * 1.5 - i * 0.07, r = u < 0.5 ? out(clamp(u * 2)) : 1 - io(clamp((u - 0.5) * 2)); if (u > 0 && r > 0.02) ring(b, 2.1 * r + 0.05, turn(0.35, 0.2, 0), (0.6 + 0.8 * +(u > 0.5)) * (1 - i * 0.12), [0, 0, 0], 0.05); }
    b.field('sound', { k: 0.9 * seg(c, 0.55, 1), x: [0, 0.35 * c, 0.02], g: 0.7 }).bits({ n: 14, way: 'gather', life: 0.9, r: [1.2, 2.4], w: 1.6, drag: 1.6, spr: 'note', size: [0.07, 0.15], br: 1.5 * seg(c, 0.45, 0.8) }); suck(b, seg(c, 0.55, 1), { n: 380, w: 1 });
  }],
  // 拉链头从最上面一路往下，拉到底
  zip: ['drop', (b, c) => {
    const y = b.up - (b.up + b.down * 0.85) * io(seg(c, 0.12, 0.95)) + Math.sin(c * 100) * 0.006, x = 0;
    for (let i = 0; i < 34; i++) { const Y = b.up - i * 0.105, o = clamp((Y - y) * 2.4) * 0.07; if (Y < -b.down) break; for (const m of [-1, 1]) b.wire([[x + m * (0.015 + o), Y + (m > 0 ? 0.026 : -0.026)], [x + m * (0.12 + o), Y + (m > 0 ? 0.026 : -0.026)]], 0.034, 1.1, { c: GOLD[1] }); }
    b.wire([[x, b.up], [x, y]], 0.05, 1.8).prop('icon/coin', { size: 0.15, at: [x, y, 0.2], halo: 1.4, rim: 1, em: 0.6 }).wire([[x, y - 0.12], [x, y - 0.45]], 0.07, 1.4, { c: GOLD[1] }).star(x, y, 0.55, 1.8).bits({ n: 160, way: 'stream', at: [x, y, 0.1], box: [0.05, 0.05, 0.05], dir: [0, 1, 0.3], v: [0.6, 3], w: 0.35, life: 0.5, size: [0.006, 0.02], long: 1.2, br: 2.2, c: GOLD });
  }],
  // 彩墨丝绕成一个茧，茧在抖，里面透出颜色
  butterfly: ['float', (b, c) => {
    const h = b.t * 30; for (let i = 0; i < 5; i++) b.band(grown(coil(60, c * 6 + i, { r: (f) => 0.52 * Math.sin(f * Math.PI) ** 0.7 + 0.03, y: (f) => (f - 0.5) * 2, turns: 3, ph: i * 1.3, flat: 0.3 }), clamp(c * 2 - i * 0.12)), { wide: () => 0.03 + 0.012 * i, mat: i % 2 ? 0 : 11, k: 0.9, a: hue(h + i * 50), b: hue(h + i * 50 + 60) });
    b.field('ink', { k: 0.5 * c, x: [0.5 + 1.1 * c, 0.9], a: hue(h + 40), b: hue(h + 190), g: 0.8 }).glow(0, 0, 0.7, 1.6 * c * c * (0.7 + 0.3 * Math.sin(c * 50)), b.W); const e = seg(c, 0.45, 1); if (e > 0) for (let i = 0; i < 3; i++) { const a = i * 2.1 + e * 3, r = 0.5 + 0.6 * e; bfly(b, Math.cos(a) * r, -0.2 + Math.sin(a) * r * 0.8, 0.4, 0.2 + 0.1 * e, e, i, mixC(WHT, hue(h + i * 90), 0.5)); }
    b.bits({ n: 70, way: 'gather', life: 1, r: [0.8, 2], w: 2.4, drag: 1.6, size: [0.01, 0.034], br: 2 * c, c: [WHT, hue(h), hue(h + 120)], mix: 0.45 });
  }],
  // 笔尖落纸，一笔花体从左写到右，写完最后一挑
  quill: ['right', (b, c) => {
    const F = (u: number): V3 => [-1.1 + u * 1.9 + Math.sin(u * 19) * 0.2, 0.05 + Math.cos(u * 19) * 0.36 * (1 - u * 0.3) + (u > 0.88 ? (u - 0.88) * 5 : 0), 0.1], g = io(seg(c, 0.08, 0.95)), P = Array.from({ length: 90 }, (_, i) => F((i / 89) * g)), e = P[89];
    b.band(P, { wide: (f) => 0.022 + 0.03 * Math.abs(Math.sin(f * g * 19)), mat: 0, k: 1.5 }); b.prop('icon/quill', { size: 0.62, at: [e[0] + 0.34, e[1] + 0.58, 0.35], m: turn(0, 0.2, -0.1 + 0.22 * Math.sin(g * 19)), halo: 0.8, rim: 0.8, em: 0.25 }).star(e[0], e[1], 0.3, 2).bits({ n: 90, way: 'stream', at: [e[0], e[1], 0.1], box: [0.03, 0.03, 0.03], dir: [-0.6, -0.4, 0.2], v: [0.2, 1.4], w: 0.1, life: 0.6, size: [0.007, 0.024], br: 2 });
    b.bits({ n: 14, way: 'orbit', r: [0.8, 1.7], box: [0, 1.1, 0], w: 0.3, spr: 'paper', solid: true, size: [0.08, 0.2], flip: 1, spin: 0.4, br: 0.9 * c, c: PAPER });
  }],

  /* ---------- 战场 ---------- */
  // 行礼：剑竖在脸前，寒光从护手滑到剑尖，再压下来指着你
  fence: ['pull', (b, c) => {
    const up = out(seg(c, 0, 0.3)), dn = io(seg(c, 0.6, 0.95)); b.prop('arm/foil', { size: 1.15, at: [0.05 + 0.45 * dn, -1.7 + 1.75 * up - 0.35 * dn, 0.2 + 0.3 * dn], m: turn(-0.5 * dn, 0.4 * (1 - up), 0.85 * dn), tone: [0.95, 1, 1.15], halo: 0.8, rim: 1.1, em: 0.25 + 0.4 * dn, sweep: seg(c, 0.28, 0.62) * 2.2 - 0.3 }); b.star(0.05, 1.1 * seg(c, 0.3, 0.6) + 0.05, 0.6, 1.8 * hump(c, 0.3, 0.58, 0.72)); b.field('beam', { k: 0.5 * c, x: [2, 0.4, 0, 0.8] }); gale(b, dn, [-0.8, -0.8, 0], 3, { n: 200 });
  }],
  // 镜圈从屏幕外收进来，晃，屏住气，不晃了
  scope: ['dolly', (b, c) => {
    const z = 2.8 - 1.85 * io(seg(c, 0, 0.55)), k = 1 - seg(c, 0.55, 0.85), j: [number, number] = [Math.sin(c * 9) * 0.16 * k, Math.cos(c * 7) * 0.12 * k]; b.field('holo', { x: [2, z, 0.9], k: 1.1, over: true, at: j }).star(j[0], j[1], 0.14 + 0.25 * seg(c, 0.85, 1), 1.4 + 1.4 * seg(c, 0.85, 1), [1, 0.3, 0.2]);
    const L = 1 - seg(c, 0.55, 0.88); if (c > 0.5) for (const u of [-1, 1]) for (const v of [-1, 1]) { const s = 0.2 + 0.7 * L, l = 0.12; b.wire([[j[0] + u * s, j[1] + v * (s - l)], [j[0] + u * s, j[1] + v * s], [j[0] + u * (s - l), j[1] + v * s]], 0.03, 1.4, { c: [1, 0.35, 0.25] }); } b.bits({ n: 60, way: 'fall', box: [b.ex, 1.4, 0.8], dir: [1, 0.1, 0], v: [0.1, 0.5], size: [0.006, 0.02], br: 1.2 * c });
  }],
  // 枪横着滑进来，上膛，激光瞄线唰地点上
  rifle: ['left', (b, c) => {
    const e = back(seg(c, 0, 0.3)), pull = hump(c, 0.4, 0.5, 0.58), z = 0.6, x = -3 + 2.9 * e - 0.14 * pull, m = turn(0.05, 0.12, 0.2 + 0.05 * pull); b.prop('arm/rifle', { size: z, at: [x, -0.15, 0.2], m, halo: 0.8, rim: 1.1, em: 0.2 + 0.2 * c, sweep: seg(c, 0.55, 0.9) * 2.4 - 0.4 }); b.spray(ago(c, 0.5), { n: 160, v: 2.6, at: [x, 0.02, 0.3], dir: [-0.3, 1, 0.3], cone: 0.4, life: 0.5, grav: 5, c: SPARK }).bits({ n: 1, fixed: true, age: ago(c, 0.5), life: 0.8, at: [x, 0.05, 0.3], dir: [-0.4, 1, 0.3], cone: 0.05, v: [2.2, 2.4], grav: 6, drag: 0.3, spr: 'shell', solid: true, size: [0.08, 0.08], spin: 16, br: 1.3, c: [[1, 0.88, 0.55], [1, 0.76, 0.4], [0.7, 0.46, 0.2]] });
    const l = seg(c, 0.68, 0.76); if (l > 0) b.wire([[x + 0.95, 0.1], [x + 0.95 + 4 * l, 0.1 + 0.82 * l]], 0.03, 1.8 * (0.75 + 0.25 * Math.sin(b.t * 70)), { c: [1, 0.16, 0.1] }).star(x + 0.95, 0.1, 0.24, 2, [1, 0.3, 0.2]); b.field('mist', { k: 0.6 * c, x: [1.5, 1, 0.5, 0.35], g: 0.4 });
  }],
  // 拔环，一颗榴弹弹两下滚到脚边，红灯越闪越急
  grenade: ['quake', (b, c) => {
    const t = c * 2.6, bx = -1.5 + 1.5 * out(clamp(c * 1.25)), by = t < 1 ? 1.4 * (1 - t * t) : t < 1.7 ? 1.1 * 4 * ((t - 1) / 0.7) * (1 - (t - 1) / 0.7) * 0.5 : t < 2.1 ? 0.3 * 4 * ((t - 1.7) / 0.4) * (1 - (t - 1.7) / 0.4) * 0.5 : 0, y = FLOOR + 0.24 + by; stomp(b, c, 1 / 2.6, bx - 0.1, 0.7); stomp(b, c, 1.7 / 2.6, bx, 0.45);
    const bl = Math.sin(c * c * 95) > 0 ? 1 : 0.15; b.field('orb', { x: [3, 0.2, -0.3], at: [bx, y], k: 1, a: [0.3, 0.34, 0.24], b: [0.42, 0.46, 0.3], g: 0.6 }).star(bx, y + 0.1, 0.18 + 0.7 * c * c * bl, 2.6 * bl, [1, 0.25, 0.12]).glow(bx, y, 1.6, 0.9 * bl * c, [1, 0.25, 0.1]); b.band(trail(18, (u) => [bx - (1 - u) * 0.9, y + (1 - u) * 0.5 * (t < 1 ? 1 : 0.2), 0], 1, 1), { wide: (f) => 0.07 * f, mat: 11, k: 0.6 * (1 - seg(c, 0.6, 0.8)), a: [0.6, 0.55, 0.5] });
    const p = ago(c, 0.02); ring(b, 0.1, turn(p * 14, p * 9, 0), p > 0 && p < 0.5 ? 1.4 : 0, [-1.2 + p * 1.2, 0.9 + p * 2 - p * p * 6, 0.4], 0.03); b.field('fire', { x: [1, 1.2], g: 0.35 * c, k: 0.5 * c }); suck(b, seg(c, 0.8, 1), { n: 420, at: [bx, y, 0], c: SPARK });
  }],
  // 调频：指针来回找台，杂音乱跳，忽然对上了
  radio: ['still', (b, c) => {
    const l = io(seg(c, 0.62, 0.8)), n = 1 - l, a = Math.PI / 2 + (Math.sin(c * 13) * 1.05 * n + (1 - l) * 0.1), t = b.t; b.wire(Array.from({ length: 80 }, (_, i) => { const f = i / 79, x = (f - 0.5) * 2.5, j = Math.floor(t * 30); return [x, (n * (b.r(i, j) - 0.5) * 1.1 + l * Math.sin(f * 26 - t * 16) * 0.42) * Math.sin(f * Math.PI), 0]; }), 0.045, 1.4);
    for (let i = 0; i <= 24; i++) { const A = 0.3 + (i / 24) * (Math.PI - 0.6), R = i % 6 ? 1.2 : 1.1; b.wire([[Math.cos(A) * R, Math.sin(A) * R - 0.1], [Math.cos(A) * 1.3, Math.sin(A) * 1.3 - 0.1]], 0.022, 0.8 * out(seg(c, i * 0.008, 0.2 + i * 0.008))); } b.wire([[Math.cos(a) * 0.5, Math.sin(a) * 0.5 - 0.1], [Math.cos(a) * 1.28, Math.sin(a) * 1.28 - 0.1]], 0.05, 1.7, { c: [1, 0.42, 0.24] });
    b.field('sound', { k: l, x: [4, 0.3 * l, 0.03], g: 1 }).star(0, 1.15, 0.6, 2.4 * tick(c, 0.76, 7)); b.bits({ n: 220, way: 'orbit', r: [0, 2.2], box: [0, 1.9, 0], w: 0, size: [0.006, 0.02], tw: 1, br: 1.5 * n * c });
  }],
  // 雷达扫两圈，红点一个个跳出来，被锁住
  radar: ['rise', (b, c) => {
    const o = back(seg(c, 0, 0.2)), a = Math.PI / 2 - c * 12.6; b.field('holo', { x: [1], k: 0.7 * o, r: 1.1 * o }); b.band(Array.from({ length: 22 }, (_, i): V3 => { const A = a + (1 - i / 21) * 0.9; return [Math.cos(A) * 0.62, Math.sin(A) * 0.62, 0]; }), { wide: () => 0.44, mat: 11, k: 0.8 * o, fade: (f) => f * f }).wire([[0, 0], [Math.cos(a) * 1.08, Math.sin(a) * 1.08]], 0.045, 1.8 * o);
    for (let i = 0; i < 6; i++) { const A = i * 2.2 + 0.5, r = 0.35 + 0.6 * b.r(i, 55), x = Math.cos(A) * r, y = Math.sin(A) * r, t0 = 0.12 + i * 0.12, z = 0.34 - 0.22 * back(seg(c, t0, t0 + 0.14)); if (c < t0) continue; b.star(x, y, 0.13, 1.8, [1, 0.36, 0.2]).wire([[x - z, y], [x, y + z], [x + z, y], [x, y - z]], 0.03, 1.3, { close: true, c: [1, 0.5, 0.26] }); }
  }],
  // 三面盾从左、右、上砸进来，锁死
  guard: ['quake', (b, c) => {
    ([[-0.62, -0.15, 0.1, -3, 0], [0.62, -0.15, 0.36, 3, 0], [0, 0.1, 0.64, 0, 3]] as const).forEach(([x, y, t0, dx, dy], i) => { const e = inn(seg(c, t0 - 0.02, t0 + 0.14)); if (c < t0 - 0.02) return; b.prop('icon/shield', { size: i === 2 ? 0.8 : 0.6, at: [x + dx * (1 - e), y + dy * (1 - e), i * 0.12], m: turn(0, (i === 0 ? 0.45 : i === 1 ? -0.45 : 0) * (0.3 + e * 0.7), 0), halo: 0.7, rim: 0.9, em: 0.18, flash: tick(c, t0 + 0.14, 8) * 0.7 }).spray(ago(c, t0 + 0.14), { n: 260, v: 3.4, at: [x, y, 0.3], life: 0.5, grav: 3, r: 0.4, c: SPARK, seed: i }); stomp(b, c, t0 + 0.14, x, 0.7 + i * 0.3, STEEL); });
    b.field('orb', { x: [1, 1.15], k: 0.7 * seg(c, 0.78, 1), g: 0.8, q: c }).field('quake', { k: 0.7 * c, g: 0.3 + 0.3 * c, x: [-0.7] });
  }],

  /* ---------- 行当 ---------- */
  // 命令一行行敲出来，光标越闪越急，回车
  code: ['push', (b, c) => {
    b.field('holo', { x: [0, 1.3 - 0.4 * c], k: 0.3 + 0.7 * c * c, g: 0.6 + 0.6 * c }); const bl = Math.sin(c * (40 + 90 * c)) > 0;
    for (let i = 0; i < 7; i++) { const y = 0.82 - i * 0.25, t0 = i * 0.11, L = 0.5 + 1.1 * b.r(i, 57), e = seg(c, t0, t0 + 0.13), x0 = -0.95 + 0.12 * (i % 3); if (e <= 0) continue; b.wire([[x0 - 0.14, y + 0.06], [x0 - 0.06, y], [x0 - 0.14, y - 0.06]], 0.03, 1.2); let x = x0; for (let j = 0; j < 7 && x < x0 + L * e; j++) { const w = 0.08 + 0.2 * b.r(i * 9 + j, 58), z = Math.min(x + w, x0 + L * e); if (z > x + 0.02) b.wire([[x + 0.02, y], [z, y]], 0.06, 1.1, { c: j % 3 === 1 ? b.B : b.A }); x += w + 0.05; } if (e < 1 || i === 6) if (bl) b.wire([[x0 + L * e + 0.05, y - 0.06], [x0 + L * e + 0.05, y + 0.07]], 0.07, 1.8, { c: b.W }); }
    if (c > 0.86) b.wave(seg(c, 0.86, 1), 1.4, { k: 0.8, push: 0.02 }); if (c > 0.6) for (let i = 0; i < 4; i++) { const j = Math.floor(b.t * 22), y = (b.r(i, j) - 0.5) * 3; b.wire([[-b.ex, y], [b.ex, y]], 0.03 + 0.1 * b.r(i, j + 1), 0.5 * seg(c, 0.6, 1)); } b.post.chroma += 0.005 * seg(c, 0.6, 1);
  }],
  // 齿轮一个个落进来咬上，越转越快
  gear: ['drop', (b, c) => {
    const w = c * c * 7; ([[0, 0, 0.62, 1, 0, 0.02], [0.82, 0.52, 0.4, -1.55, 0.2, 0.2], [-0.8, -0.5, 0.42, -1.48, 0.1, 0.36], [0.62, -0.78, 0.34, -1.82, 0.15, 0.5], [-0.55, 0.84, 0.36, -1.72, 0.05, 0.62]] as const).forEach(([x, y, z, v, o, t0], i) => { const e = back(seg(c, t0, t0 + 0.16)); if (e <= 0) return; const d = (1 - e) * 2.4; b.prop('icon/gear', { size: z * (1 + (1 - Math.min(1, e)) * 0.5), at: [x * (1 + d), y * (1 + d), i * 0.03 + (1 - e) * 0.9], m: turn(0.06, 0.1, w * v + o), tone: i % 2 ? [1.25, 0.86, 0.5] : [1.1, 0.96, 0.78], halo: 0.3, rim: 0.8, em: 0.1 + 0.15 * c }).spray(ago(c, t0 + 0.13), { n: 170, v: 3, at: [x * 0.6, y * 0.6, 0.3], life: 0.45, grav: 3, c: SPARK, seed: i }); });
    if (c > 0.7) b.bits({ n: 200, way: 'burst', at: [0.45, 0.3, 0.3], life: 0.4, dir: [0.7, 0.7, 0.2], cone: 0.4, v: [1, 4.4], grav: 3, size: [0.006, 0.02], long: 1.6, br: 2.4 * seg(c, 0.7, 1), c: SPARK });
  }],
  // 老电影倒数：3、2、1，场记板“啪”
  film: ['still', (b, c) => {
    const n = Math.min(2, Math.floor(c * 3 / 0.78)), f = clamp(c * 3 / 0.78 - n), D = [[[-0.22, 0.42], [0.12, 0.45], [0.24, 0.24], [-0.02, 0.04], [0.26, -0.16], [0.14, -0.4], [-0.24, -0.38]], [[-0.24, 0.26], [0, 0.46], [0.24, 0.28], [0.16, 0.02], [-0.26, -0.4], [0.28, -0.4]], [[-0.14, 0.26], [0.04, 0.44], [0.04, -0.42]]] as [number, number][][], go = seg(c, 0.78, 1), k = 1 - seg(go, 0, 0.3);
    if (k > 0) { b.wire(D[n], 0.08, 1.8 * k); ring(b, 0.8, turn(), 1.2 * k, [0, 0, 0], 0.05); ring(b, 0.92, turn(), 0.8 * k, [0, 0, 0], 0.03); const a = Math.PI / 2 - f * TAU; b.wire([[0, 0], [Math.cos(a) * 1.5, Math.sin(a) * 1.5]], 0.05, 1.4 * k); b.band(Array.from({ length: 30 }, (_, i): V3 => { const A = Math.PI / 2 - (i / 29) * f * TAU; return [Math.cos(A) * 0.4, Math.sin(A) * 0.4, -0.1]; }), { wide: () => 0.4, mat: 11, k: 0.45 * k }); b.wire([[-b.ex, 0], [b.ex, 0]], 0.025, 0.6 * k).wire([[0, b.up], [0, -b.down]], 0.025, 0.6 * k); }
    if (go > 0) b.prop('icon/clapper', { size: 0.95 * back(seg(go, 0, 0.5)), at: [0, 0.05, 0.3], m: turn(0.05, 0.1, -0.22 * (1 - inn(seg(go, 0.5, 0.95)))), halo: 0.6, rim: 0.9, em: 0.15 }); const j = Math.floor(b.t * 18); b.wire([[(b.r(3, j) - 0.5) * 2 * b.ex, b.up], [(b.r(3, j) - 0.5) * 2 * b.ex + 0.03, -b.down]], 0.014, 0.7 * +(b.r(4, j) > 0.4)); b.bits({ n: 40, way: 'orbit', r: [0, 2], box: [0, 1.8, 0], w: 0, size: [0.008, 0.024], tw: 1, br: 1.2 * c }); b.post.light *= 0.94 + 0.1 * b.r(5, j);
  }],
  // 追光“咔、咔、咔”一盏盏打开，全场屏息，最后一盏打在正中
  stage: ['rise', (b, c) => {
    ([[-0.95, 0.34, 0.05], [0.95, -0.34, 0.24], [-0.4, 0.14, 0.42], [0.4, -0.14, 0.56], [0, 0, 0.76]] as const).forEach(([x, a, t0], i) => { if (c < t0) return; const o = Math.min(1, (c - t0) * 14) * (1 + 1.2 * tick(c, t0, 12)), w = a + Math.sin(b.t * 0.8 + i) * 0.04, X = x * b.ex * 0.8, L = b.up + 1.25; b.band(Array.from({ length: 12 }, (_, j): V3 => { const f = j / 11; return [X + Math.tan(w) * f * L, b.up + 0.1 - f * L, -0.2]; }), { wide: (f) => 0.03 + 0.34 * f, mat: 11, k: 0.75 * o, fade: (f) => 1 - f * 0.55, a: i % 2 ? b.B : b.A, w: WHT }); ring(b, 0.36, LAY, o, [X + Math.tan(w) * L, FLOOR, 0], 0.06); b.star(X, b.up - 0.05, 0.5, 2 * o * (0.4 + tick(c, t0, 9))); });
    b.bits({ n: 40, way: 'fall', box: [b.ex, b.up, 0.7], dir: [0, -1, 0], v: [0.1, 0.4], w: 0.1, size: [0.008, 0.03], tw: 1, br: 1.5 * c }).field('sound', { k: 0.4 * c, x: [0, 0.2 + 0.2 * Math.abs(Math.sin(c * 18)), 0.02], at: [0, -1.1], g: 0.8 });
  }],
  // 指挥抬手：五线谱从左边流过来，音符一个个跳上去
  music: ['right', (b, c) => {
    const y = (h: number) => Math.sin(h * 4 + 0.6) * 0.45 * (0.4 + 0.6 * c), g = out(seg(c, 0, 0.6)); staff(b, (h, i) => [-1.7 + h * 3.4 * g, y(h * g) + i * 0.13 * (1 + 0.25 * Math.sin(h * 6 + c * 6)), Math.cos(h * 5) * 0.3], 1.1 * Math.min(1, c * 5), 0.03);
    for (let i = 0; i < 9; i++) { const t0 = 0.18 + i * 0.08, o = pop(c, t0, 0.14), h = 0.06 + i * 0.105, Y = y(h) + ((i * 3) % 5 - 2) * 0.13 + 0.1 + (1 - Math.min(1, o)) * 1.2; if (o > 0) b.bits({ n: 1, fixed: true, way: 'orbit', r: [0, 0], at: [-1.7 + h * 3.4, Y, 0.2], spr: 'note', size: [0.26 * o, 0.26 * o], br: 1.6 + 2 * tick(c, t0 + 0.1, 9) }).glow(-1.7 + h * 3.4, Y, 0.3, 1.4 * tick(c, t0 + 0.1, 8)); }
    const a = c * 8, T: V3 = [0.6 + Math.sin(a) * 0.5, -0.75 + Math.abs(Math.cos(a)) * 0.55, 0.4]; b.band(trail(20, (u) => { const A = a - (1 - u) * 1.8; return [0.6 + Math.sin(A) * 0.5, -0.75 + Math.abs(Math.cos(A)) * 0.55, 0.4]; }, 1, 1), { wide: (f) => 0.05 * f, mat: 0, k: 1.4, fade: (f) => f * f }).wire([[T[0] + 0.45, T[1] - 0.6, 0.5], T], 0.025, 1.5, { c: WHT }).star(T[0], T[1], 0.25, 1.8);
  }],
  // 拨弦：一根一根拨过去，每拨一根荡开一圈
  lyre: ['float', (b, c) => {
    b.prop('arm/lyre', { size: 1.1 * out(seg(c, 0, 0.2)), at: [0, 0, 0], m: turn(0, 0.35 * Math.sin(c * 4), 0), halo: 1, rim: 0.9, em: 0.24 + 0.3 * c, tone: [1.2, 1.02, 0.66], sweep: c * 2.6 - 0.4 }); for (let i = 0; i < 6; i++) { const x = -0.3 + i * 0.12, t0 = 0.14 + i * 0.12, v = tick(c, t0, 5) * Math.sin((c - t0) * 190) * 0.07; b.wire(Array.from({ length: 14 }, (_, j): V3 => { const f = j / 13; return [x + Math.sin(f * Math.PI) * v, 0.62 - f * 1.1, 0.12]; }), 0.022, 0.8 + 1.6 * tick(c, t0, 6), { c: GOLD[0] }); const e = clamp(ago(c, t0) * 2.4); if (e > 0) ring(b, 0.2 + 1.5 * out(e), turn(1.1 - i * 0.1, 0.2 * (i - 2.5), 0), 1.1 * (1 - e), [x, 0, 0], 0.035); if (c > t0) b.star(x, 0.05, 0.3, 2 * tick(c, t0, 9)); }
    b.bits({ n: 26, way: 'stream', box: [1.1, 0.9, 0.4], v: [0.3, 0.9], w: 0.2, life: 1.4, spr: 'note', size: [0.05, 0.13], br: 1.4 * c });
  }],
  // 冰刀从左边滑进来画一道大弧，越绕越小、越转越快
  skate: ['spin', (b, c) => {
    const F = (u: number): V3 => { const r = 1.7 * (1 - u) ** 0.75 + 0.05, a = Math.PI + u * u * 15 + u * 2; return [Math.cos(a) * r, FLOOR + 0.15 + Math.sin(a) * r * 0.3, Math.sin(a) * r * 0.7]; }, u = io(seg(c, 0, 0.98)), e = F(u); b.band(trail(90, F, u, 0.8), { wide: (f) => 0.035 + 0.02 * f, mat: 0, k: 1.3, fade: (f) => 0.2 + 0.8 * f }).bits({ n: 160, way: 'stream', at: [e[0], e[1], e[2]], box: [0.05, 0.02, 0.05], v: [0.5, 2.2], w: 0.4, life: 0.5, spr: ['ember', 'snow'], size: [0.008, 0.045], br: 1.8, c: [WHT, b.W, b.A] });
    b.prop('icon/skate', { size: 0.5, at: [e[0], e[1] + 0.42, e[2]], m: turn(0, u * u * 15, -0.16 * (1 - u)), halo: 0.8, rim: 1.1, em: 0.25 }); const s = seg(c, 0.6, 1); if (s > 0) for (let i = 0; i < 3; i++) b.band(coil(40, c * 30 + i * 2, { r: (f) => 0.12 + 0.3 * f, y: (f) => FLOOR + 0.2 + f * 2 * s, turns: 1.4, flat: 0.3 }), { wide: (f) => 0.05 * Math.sin(f * Math.PI), mat: 0, k: s }); b.field('quake', { k: 0.4 * c, x: [-0.9], g: 0.35, a: [0.25, 0.6, 1], b: [0.5, 0.85, 1] });
  }],
  // 文件一张张飞来码齐，大印举得老高，红光越聚越浓
  stamp: ['pull', (b, c) => {
    for (let i = 0; i < 16; i++) { const t0 = i * 0.035, e = out(seg(c, t0, t0 + 0.26)), a = b.r(i, 59) * TAU, P = to([Math.cos(a) * 3, Math.sin(a) * 2.4, 0.8], [(b.r(i, 60) - 0.5) * 0.1, -0.85 + i * 0.028, i * 0.02], e); if (e > 0) b.prop('icon/pageL', { size: 0.42, at: P, m: turn(-1.0 * e, (1 - e) * 5, (1 - e) * 4 + (b.r(i, 60) - 0.5) * 0.24), tone: [1.05, 1, 0.94], rim: 0.35, em: 0.1 }); }
    const h = io(seg(c, 0.3, 0.85)); b.prop('icon/stamp', { size: 0.6 + 0.35 * h, at: [0, -0.2 + 0.95 * h, 0.2 + 0.7 * h], m: turn(-0.25 * h, 0.2, 0.1 * h + Math.sin(c * 90) * 0.01 * seg(c, 0.8, 1)), k: seg(c, 0.2, 0.35), halo: 0.7 + h, rim: 0.9, em: 0.2 + 0.4 * h }); suck(b, h, { n: 420, at: [0, 0.4, 0.6], w: 1, r: [0.6, 2.2] }); b.field('sigil', { x: [5, 0.7, 0.8, 1.1], at: [0, -0.95], g: h * 1.15, k: 0.8 * h });
  }],
  // 两边各倒进来一股药水，在瓶里撞上，咕嘟咕嘟往上顶
  lab: ['push', (b, c) => {
    b.prop('icon/flask', { size: 0.95 * out(seg(c, 0, 0.2)), at: [Math.sin(c * 100) * 0.014 * seg(c, 0.6, 1), -0.25, 0.05], m: turn(0, 0.15, 0.03 * Math.sin(c * 60) * seg(c, 0.6, 1)), halo: 0.8 + c, rim: 1, em: 0.25 + 0.6 * c }); for (const m of [-1, 1]) { const g = seg(c, 0.1, 0.4), f = seg(c, 0.55, 0.75); b.band(trail(30, (u) => [m * 1.7 * (1 - u) ** 1.4 * (1 - u * 0.1), 1.1 + 0.35 * Math.sin(u * 2.6) - 1.15 * u * u, 0.15], g, g * (1 - f) + 0.001), { wide: (h) => 0.075 + 0.02 * Math.sin(h * 12 + b.t * 14), mat: 1, k: 1.2 * (1 - f), a: m > 0 ? b.B : b.A, b: m > 0 ? b.B : b.A }); }
    b.bits({ n: 90, way: 'stream', at: [0, -0.7, 0.1], box: [0.42, 0.1, 0.2], v: [0.4, 1.7], w: 0.07, life: 1.1, spr: 'bubble', size: [0.03, 0.12], br: 1.8 * c }).field('mist', { k: 0.9 * seg(c, 0.35, 1), x: [1.6, 0.8, 0.7, 0.1], at: [0, 0.75], g: 0.9 }).glow(0, -0.4, 0.8, 1.4 * c * c, mixC(b.A, b.B, 0.5)); crackle(b, { n: 4, r0: 0.3, r: 1, k: seg(c, 0.65, 1), at: [0, -0.3, 0.1] });
  }],
  // 粉笔在黑板上唰唰画：坐标轴、曲线、圆、切线，最后画个等号
  chalk: ['right', (b, c) => {
    const ch: V3 = [0.92, 0.96, 0.9], tip = { p: [0, 0] as [number, number], on: false }, dr = (P: [number, number][], t0: number, t1: number, col = ch) => { const u = seg(c, t0, t1); if (u <= 0) return; const n = Math.max(2, Math.ceil(P.length * u)), Q = P.slice(0, n); b.wire(Q, 0.042, 1.3, { c: col }); if (u < 1) { tip.p = Q[Q.length - 1]; tip.on = true; } }, L = (a: [number, number], z: [number, number], n = 16): [number, number][] => Array.from({ length: n }, (_, i) => [a[0] + (z[0] - a[0]) * i / (n - 1), a[1] + (z[1] - a[1]) * i / (n - 1) + Math.sin(i * 2.7) * 0.004]);
    dr(L([-1.1, -0.55], [1.1, -0.55]), 0.02, 0.13); dr(L([-0.85, -0.95], [-0.85, 0.95]), 0.14, 0.25); dr(Array.from({ length: 50 }, (_, i) => { const x = -0.95 + (i / 49) * 1.9; return [x, -0.5 + 1.15 * Math.exp(-(((x - 0.05) / 0.38) ** 2))]; }), 0.27, 0.5, mixC(ch, b.B, 0.4)); dr(Array.from({ length: 40 }, (_, i) => { const a = Math.PI / 2 + (i / 39) * TAU * 1.03; return [0.72 + Math.cos(a) * 0.26, 0.78 + Math.sin(a) * 0.26]; }), 0.52, 0.66); dr(L([-0.6, 0.62], [0.72, 0.68]), 0.68, 0.76); dr(L([0.55, -0.82], [0.95, -0.82], 8), 0.78, 0.84); dr(L([0.55, -0.92], [0.95, -0.92], 8), 0.86, 0.94);
    if (tip.on) b.bits({ n: 120, way: 'stream', at: [tip.p[0], tip.p[1], 0.1], box: [0.03, 0.03, 0.03], dir: [0.1, -1, 0.2], v: [0.1, 0.9], w: 0.1, life: 0.6, size: [0.006, 0.02], br: 1.7, c: [WHT, ch, b.A] }).star(tip.p[0], tip.p[1], 0.22, 1.8, WHT); suck(b, seg(c, 0.85, 1), { n: 300 });
  }],
  // 对焦：虚、实、又虚，光圈叶片一收，定住
  lens: ['still', (b, c) => {
    const f = c < 0.72 ? Math.abs(Math.cos(c * 11)) * (1 - c * 0.7) : 0.35 * (1 - seg(c, 0.72, 0.86)), z = 1 + f * 0.35, op = 0.62 - 0.44 * io(seg(c, 0.6, 0.95)); b.prop('icon/lens', { size: 1.05 * z, at: [0, 0, 0], m: turn(0, 0.12 * f, c * 1.6), halo: 0.7, rim: 1, em: 0.22, sweep: c * 2.6 - 0.4 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + c * 2; b.wire([[Math.cos(a) * op, Math.sin(a) * op, 0.1], [Math.cos(a + 1.3) * 0.78, Math.sin(a + 1.3) * 0.78, 0.1]], 0.024, 1.1); }
    b.bits({ n: 14, way: 'orbit', r: [0.3, 1.7], box: [0, 1.5, 0], w: 0.1, spr: 'disc', size: [0.05 + 0.3 * f, 0.14 + 0.4 * f], br: 0.5 * c }); const s = 0.5 + 0.35 * f, l = 0.15, ok = c > 0.86; for (const u of [-1, 1]) for (const v of [-1, 1]) b.wire([[u * s, v * (s - l)], [u * s, v * s], [u * (s - l), v * s]], 0.035, ok ? 2 : 1, { c: ok ? [0.4, 1, 0.5] : WHT }); b.field('flare', { k: 0.5 * c, g: 0.8, at: [0.35 * f, 0.2 * f] }); b.lens.blur += 0.1 * f;
  }],
  // 各就各位：红、红、黄……身子往后一坐，蹬
  run: ['pull', (b, c) => {
    [0.1, 0.34, 0.58].forEach((t0, i) => { const x = (i - 1) * 0.5, on = c > t0, col: V3 = i < 2 ? [1, 0.2, 0.12] : [1, 0.75, 0.2]; ring(b, 0.17, turn(), 0.7, [x, 1, 0], 0.03); if (on) b.glow(x, 1, 0.4, 1.2 + 1.6 * tick(c, t0, 9), col).star(x, 1, 0.3, 1 + 2 * tick(c, t0, 9), col); });
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.5; b.wire([[x * 3.2, -b.down, 0.5], [x * 0.25, -0.15, -1]], 0.03, 0.9 * out(c)); } const g = seg(c, 0.62, 1); b.field('warp', { k: 1.2 * g, x: [24, 2, 0.4], g: 0.8 + g }).field('aura', { k: 0.6 * g, x: [0.6, 1.6], at: [0, -0.3] }); stomp(b, c, 0.62, -0.2, 0.9); suck(b, g, { n: 420, at: [0, -0.4, 0], box: [1, 0.4, 1] }); gale(b, g, [-1, 0, 0], 4, { n: 200, box: [b.ex + 0.4, 0.8, 1], at: [0, -0.4, 0] });
  }],
  // 一条平线……跳了一下，又一下，心回来了
  medic: ['pulse', (b, c) => {
    const X = b.ex + 0.1, H = [0.3, 0.58, 0.84]; b.wire(Array.from({ length: 120 }, (_, i) => { const x = -X + 2 * X * (i / 119); let y = 0; for (const t of H) if (c > t) { const p = X * 1.6 * (t - 0.55) - (c - t) * 0.8; y += ecg(clamp((x - p) / 0.8 + 0.35)) * 0.75 * (t === 0.84 ? 1.3 : 1); } return [x, y - 0.1]; }), 0.055, 1.6 * Math.min(1, c * 6)); const bt = H.reduce((a, t) => a + tick(c, t, 9), 0);
    b.prop('icon/cross', { size: 0.42 * (1 + 0.25 * bt), at: [0, 0.15, 0.2], k: seg(c, 0.25, 0.5), halo: 0.7 + 1.4 * bt, rim: 0.8, em: 0.25 + 0.6 * bt }); H.forEach((t) => { const e = clamp(ago(c, t) * 2.6); if (e > 0) ring(b, 0.4 + 1.5 * out(e), turn(), 1.1 * (1 - e), [0, 0.1, 0], 0.045); }); b.field('aura', { k: 0.6 * clamp(bt + c * 0.4), x: [0.7 + 0.2 * bt, 0.6] }); lift(b, c, { n: 50, spr: ['plus', 'heart'], size: [0.02, 0.07], br: 1.6 });
  }],
  // 划一根火柴，护着火苗点灯，屋子一点点亮起来
  hearth: ['push', (b, c) => {
    const mv = io(seg(c, 0.24, 0.6)), P = to([1.0, -0.95, 0.4], [0.1, 0, 0.3], mv), lit = seg(c, 0.58, 0.95); b.spray(ago(c, 0.1), { n: 340, v: 2.8, at: [1, -0.95, 0.3], dir: [0.6, 0.7, 0.2], cone: 0.5, life: 0.5, grav: 3, c: SPARK }); if (c > 0.1 && c < 0.72) { wisp(b, P[0], P[1], 0.42 * (1 - seg(c, 0.62, 0.72)), 1.4, 0, 0.3); b.wire([[P[0] + 0.05, P[1] - 0.04, 0.3], [P[0] + 0.3, P[1] - 0.4, 0.3]], 0.03, 0.9, { c: [0.8, 0.56, 0.34] }).glow(P[0], P[1], 0.9, 0.7); }
    b.prop('icon/lamp', { size: 0.78, at: [0, 0, 0.05], m: turn(0, 0.2, 0.03 * Math.sin(c * 8)), k: seg(c, 0.1, 0.4), halo: 0.3 + 1.2 * lit, rim: 0.5 + 0.4 * lit, em: 0.05 + 0.6 * lit, tone: mixC([0.6, 0.55, 0.55], [1.3, 1, 0.66], lit) }).field('fire', { k: 0.9 * lit, g: 0.5 * lit, x: [0, 0.8], at: [0, 0.2], r: 0.6, a: [1, 0.42, 0.1], b: [1, 0.76, 0.3] }).glow(0, 0, 0.8 + 1.7 * lit, 1.1 * lit); b.bits({ n: 60, way: 'gather', life: 1.6, r: [0.9, 2.4], w: 1.2, drag: 1.4, size: [0.01, 0.036], tw: 0.8, br: 2 * lit, c: SPARK });
  }],
  // 大拇指一弹，硬币翻着跟头飞到最高点，慢下来，停住
  coin: ['rise', (b, c) => {
    const f = seg(c, 0.2, 0.92), y = -0.85 + 1.35 * out(f), sp = out(f) * 26; b.hand({ pose: between(POSES.hold, POSES.fist, 0.55 - 0.5 * back(seg(c, 0.12, 0.22))), at: [0.1, -1.6 + 0.25 * out(seg(c, 0, 0.12)) - 0.9 * io(seg(c, 0.35, 0.7)), 0.1], m: turn(-0.15, -0.4, 0.25), size: 0.72, k: seg(c, 0, 0.08) * (1 - seg(c, 0.5, 0.75)), lit: [0.4, 0.8, 1] });
    b.prop('icon/coin', { size: 0.24 + 0.24 * out(f), at: [0, c < 0.2 ? -0.95 + 0.25 * out(seg(c, 0, 0.12)) : y, 0.3 + 0.5 * f], m: turn(sp, 0.15, 0.1), halo: 0.9 + f, rim: 1, em: 0.22 + 0.2 * f, tone: [1.2, 1.05, 0.8], flash: 0.5 * Math.abs(Math.sin(sp)) ** 12 }).band([[0, -0.9, 0.2], [0, y - 0.1, 0.2]], { wide: (u) => 0.07 * u, mat: 0, k: 1.1 * (1 - f * 0.8) * seg(c, 0.2, 0.25), fade: (u) => u * u, a: GOLD[1] }).star(0, y, 0.7, 2.6 * tick(c, 0.9, 9)).spray(ago(c, 0.2), { n: 200, v: 2.6, at: [0, -0.85, 0.2], dir: [0, 1, 0.2], cone: 0.5, life: 0.5, c: GOLD });
    lift(b, c, { n: 30, spr: 'coin', solid: true, size: [0.03, 0.09], flip: 6, v: [0.8, 2.6], c: GOLD, br: 1.2 });
  }],
  // 红线从一颗图钉拉到下一颗，照片一张张钉上去，全指向中间
  web: ['push', (b, c) => {
    const N = 9, P: V3[] = Array.from({ length: N }, (_, i) => { const a = i * 2.4 + 0.3, r = 0.55 + 0.75 * ((i * 5) % N) / N; return [Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.15, 0.05]; }), R: V3 = [1, 0.2, 0.22]; b.field('net', { k: 0.5 * c, x: [2.4], g: 0.5 + 1.2 * c });
    P.forEach((p, i) => { const t0 = i * 0.075, o = back(seg(c, t0, t0 + 0.1)); if (o <= 0) return; b.prop('icon/photo', { size: 0.2, at: [p[0], p[1], 0.9 * (1 - o)], m: turn(0.05, 0.2 * Math.sin(i), (b.r(i, 61) - 0.5) * 0.5), rim: 0.6, em: 0.16, halo: 0.3, flash: 0.6 * tick(c, t0 + 0.08, 9) }).star(p[0], p[1] + 0.17, 0.12, 1.8 + 2 * tick(c, t0 + 0.08, 9), [1, 0.35, 0.3]); if (i < N - 1) { const g = out(seg(c, t0 + 0.06, t0 + 0.14)), n = P[i + 1]; if (g > 0) b.wire([[p[0], p[1] + 0.17, 0.1], to([p[0], p[1] + 0.17, 0.1], [n[0], n[1] + 0.17, 0.1], g)], 0.03, 1.1, { c: R }); } const h = io(seg(c, 0.76, 0.96)); if (h > 0) b.wire([[p[0], p[1] + 0.17, 0.1], to([p[0], p[1] + 0.17, 0.1], [0, 0, 0.2], h)], 0.035, 1.5, { c: R }); });
    b.star(0, 0, 0.3 + 0.6 * seg(c, 0.9, 1), 3 * seg(c, 0.85, 1), [1, 0.4, 0.35]);
  }],

  /* ---------- 世界 ---------- */
  // 眼皮打架：泡泡一个个浮上来，月亮在晃，越晃越近
  dream: ['float', (b, c) => {
    const a = Math.sin(c * 6) * 0.35; b.field('mist', { k: 1 * out(c), x: [1.1, 0.8, 0.35, 0.1], g: 0.7 }).field('moon', { x: [0.38 + 0.3 * io(c), 0, 0, -0.8 + 0.3 * c], at: [Math.sin(a) * 0.9, 0.55 - 0.3 * Math.cos(a) + 0.2, ], k: out(c), a: mixC(b.A, WHT, 0.35), g: 1 }); for (let i = 0; i < 9; i++) { const h = b.r(i, 63), e = clamp(c * 1.5 - i * 0.07), z = (0.1 + 0.22 * h) * back(clamp(e * 2.4)); if (e > 0) b.field('orb', { x: [2, z], at: [(b.r(i, 64) - 0.5) * 2.2 + Math.sin(e * 5 + i) * 0.12, -1.4 + e * (1.2 + h * 1.4)], k: 0.9, a: i % 2 ? b.B : b.A, over: h > 0.5, seed: h }); }
    b.bits({ n: 60, way: 'orbit', r: [0.3, 1.9], box: [0, 1.6, 0], w: 0.2, spr: 'spark', size: [0.02, 0.11], tw: 1, br: 1.8 * c });
  }],
  // 暴雪横着刮，刮着刮着忽然停了，雪花一片片悬住
  winter: ['left', (b, c) => {
    const st = 1 - seg(c, 0.55, 0.75); gale(b, st * Math.min(1, c * 4), [-1, -0.25, 0], 5, { n: 420, c: [WHT, b.W, b.A], size: [0.008, 0.03] }).bits({ n: 60, way: 'fall', box: [b.ex + 0.3, b.up + 0.3, 1.4], dir: [-1, -0.3, 0], v: [1.6, 4], spr: 'snow', size: [0.04, 0.13], spin: 5, br: 1.3 * st * Math.min(1, c * 4), c: [WHT, b.W, b.A] }).bits({ n: 90, way: 'orbit', r: [0.2, 2], box: [0, 1.9, 0], w: 0.05, spr: 'snow', size: [0.03, 0.13], spin: 0.3, br: 1.4 * (1 - st), c: [WHT, b.W, b.A] });
    b.field('mist', { k: 0.8 * st, x: [0.8, 1.4, 0.15, 0.2], g: 0.3 }).field('veil', { k: 0.8 * (1 - st), x: [-0.4], g: 0.9, a: mixC(b.A, [0.3, 1, 0.8], 0.4) }).field('flake', { x: [0.3 + 0.75 * io(seg(c, 0.55, 1)), c], g: seg(c, 0.55, 1), k: 1 - st }).glow(0, -0.2, 0.5, 0.9 * hump(c, 0.1, 0.5, 0.9), [1, 0.7, 0.36]);
  }],
  // 大钟荡起来：小半下，大半下，最后荡到最高
  bell: ['left', (b, c) => {
    const a = -Math.sin(c * 9.4) * (0.15 + 0.75 * c), U = 1.35, at: V3 = [Math.sin(a) * U, U - 0.15 - Math.cos(a) * U + 0.05, 0.1]; b.field('mist', { k: 1 * c, x: [1.1, 0.9, 0.3, 0.4], g: 0.35 }); b.wire([[0, b.up + 0.1], [0, U], [at[0] * 0.45, U - (U - at[1]) * 0.45]], 0.035, 0.8); b.prop('icon/bell', { size: 0.8, at, m: turn(0, 0.15, a), halo: 0.7, rim: 1, em: 0.14 + 0.2 * c, tone: [1.15, 1, 0.76], ghosts: [1, 2, 3].map((i) => { const A = -Math.sin((c - i * 0.022) * 9.4) * (0.15 + 0.75 * c); return { m: turn(0, 0.15, A), at: [Math.sin(A) * U, U - 0.15 - Math.cos(A) * U + 0.05, 0.05] as V3, k: 0.3 / i }; }) });
    [0.17, 0.5, 0.83].forEach((t, i) => { const e = clamp(ago(c, t) * 1.8); if (e > 0 && e < 1) ring(b, 0.3 + 1.9 * out(e), LAY, (0.6 + 0.4 * i) * (1 - e), [0, -0.7, 0], 0.05); }); gale(b, 0.7 * c, [0.6, 0.1, 0], 1.4, { n: 60, size: [0.01, 0.04] });
  }],
  // 灯管一根根跳亮：嗡……啪
  neon: ['still', (b, c) => {
    const on = (t0: number, i: number) => { const e = c - t0; return e < 0 ? 0 : e < 0.12 ? +(Math.sin(e * 260 + i) > 0.1) * 0.8 : 1 + 0.8 * Math.exp(-(e - 0.12) * 16); }; ([[POLY(6, 0, 0, 1.25, 0.26), b.A, 0.04], [HEART(-0.42, 0.4, 0.44), [1, 0.22, 0.55], 0.18], [POLY(5, 0.5, 0.45, 0.36, 0.1, 0, 0.45), [0.2, 0.85, 1], 0.32], [[[0.12, -0.12], [0.34, -0.55], [0.14, -0.55], [0.3, -1.05], [-0.16, -0.45], [0.05, -0.45], [-0.06, -0.12]], [1, 0.86, 0.25], 0.46], [POLY(3, -0.6, -0.55, 0.32, 0.2), [0.5, 1, 0.5], 0.58], [POLY(4, 0.72, -0.45, 0.24, 0.78), [1, 0.5, 0.9], 0.68]] as [[number, number, number?][], V3, number][]).forEach(([P, col, t0], i) => { const k = on(t0, i); if (k > 0) b.wire(P, 0.055, 1.6 * k, { close: true, c: col }).wire(P, 0.2, 0.34 * k, { close: true, c: col }); });
    b.field('stage', { k: 0.5 * seg(c, 0.6, 1) }).bits({ n: 60, way: 'orbit', r: [0.3, 1.8], box: [0, 1.5, 0], w: 0.4, size: [0.01, 0.036], tw: 1, br: 1.7 * c }); b.post.chroma += 0.002 * c;
  }],
  // 一格一格落下来拼成十字
  crossword: ['drop', (b, c) => {
    const T: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, 1], [0, -1], [-2, 0], [2, 0], [0, 2], [0, -2], [-1, 2], [1, -2], [-2, 1], [2, -1], [0, 3], [0, -3]]; T.forEach(([x, y], i) => { const t0 = i * 0.052, e = seg(c, t0, t0 + 0.13), d = 1 - inn(e); if (e <= 0) return; const f = tick(c, t0 + 0.13, 9); b.cube([x * 0.36, y * 0.36 + d * 3, 0.1 + d * 0.8], 0.16, turn(0.22 + d * 2, -0.34 + 0.2 * c + d * 3, 0), { rim: 0.8, em: 0.12 + 0.6 * f, halo: 0.2 + f, tone: (i * 5) % 3 ? [1, 1.04, 1.16] : [1.25, 1.05, 0.7] }); }); b.field('holo', { x: [4], k: 0.5 * c }).bits({ n: 40, way: 'gather', life: 0.9, r: [1, 2.4], w: 1, drag: 2, spr: ['square', 'plus'], size: [0.02, 0.06], br: 1.6 * c });
  }],
  // 大幕合拢，灯全灭，一束光打在幕缝上
  theatre: ['still', (b, c) => {
    const e = io(seg(c, 0, 0.55)), X = b.ex + 0.2, W = X * 0.52; for (const m of [-1, 1]) b.band(Array.from({ length: 16 }, (_, i): V3 => { const h = i / 15; return [m * (X + W - (W + X * 0.52) * e + 0.05 * Math.sin(h * 4 + c * 9) * (1 - e) + 0.02 * Math.sin(h * 6 + b.t * 2)), b.up + 0.15 - h * (b.up + b.down + 0.3), -0.2]; }), { wide: () => W, mat: 9, k: 0.55 + 0.35 * (1 - e), a: b.A, b: mulC(b.A, 0.4) });
    const s = seg(c, 0.58, 0.64) * (1 + tick(c, 0.6, 8)); if (s > 0) { b.band([[0.9, b.up + 0.2, 0.1], [0, -0.1, 0.1]], { wide: (f) => 0.05 + 0.62 * f, mat: 11, k: 0.6 * s, fade: (f) => 1 - f * 0.4, a: [1, 0.9, 0.66] }).glow(0, -0.05, 1, 0.8 * s, [1, 0.88, 0.62]); ring(b, 0.72, turn(0.2, 0, 0), 0.8 * s, [0, -0.05, 0.1], 0.03); b.prop('icon/mask', { size: 0.5 * back(seg(c, 0.7, 0.9)), at: [0, -0.05, 0.3], m: turn(0, 2.6 * (1 - out(seg(c, 0.7, 0.95))), 0), halo: 0.6, rim: 0.8, em: 0.2 }); } b.bits({ n: 60, way: 'fall', box: [0.9, 1.3, 0.4], dir: [0.2, -1, 0], v: [0.05, 0.3], size: [0.006, 0.022], br: 1.8 * s });
  }],
  // 镜子里外两个影子，越走越近，指尖快碰上了
  mirror: ['pull', (b, c) => {
    const x = 1.15 - 0.9 * io(c); b.wire([[0, b.up], [0, -b.down]], 0.05 + 0.04 * c, 0.8 + 1.2 * c); b.field('glass', { k: 0.7 * out(c), x: [1.5, 0, 1.2, 0.2], g: 0.3 + 0.7 * c }); for (const m of [-1, 1]) { b.hand({ pose: between(POSES.open, POSES.hold, 0.15), at: [m * (x + 0.55), -0.35, 0.1], m: turn(0, m * 0.9, m * 1.15), size: 0.8, left: m < 0, k: seg(c, 0, 0.2) * (m < 0 ? 0.55 : 0.9), tip: c, lit: [-m, 0.3, 0.8] }); b.bits({ n: 160, way: 'gather', at: [m * x * 0.6, 0, 0], life: 0.9, r: [0.5, 1.7], w: m * 2, drag: 1.8, size: [0.007, 0.026], long: 1.2, br: 2 * c, c: [WHT, m > 0 ? b.B : b.A, b.W], seed: m + 2 }); }
    const s = seg(c, 0.8, 1); b.star(0, 0.1, 0.3 + 0.7 * s, 2.6 * s); for (let i = 0; i < 3; i++) { const e = (c * 2.4 + i / 3) % 1; ring(b, 0.1 + 0.9 * e, turn(0, 1.35, 0), 0.9 * (1 - e) * c, [0, 0.1, 0], 0.03); }
  }],
  // 天最黑的时候，海平线亮了一条缝
  dawn: ['rise', (b, c) => {
    const l = out(seg(c, 0.1, 0.55)); b.bits({ n: 120, way: 'orbit', r: [0.2, 2.2], box: [0, 1.2, 0], at: [0, 0.9, -0.4], w: 0, size: [0.008, 0.026], tw: 0.8, br: 1.8 * (1 - c) * Math.min(1, c * 8) }); b.field('sea', { x: [-0.35, 0.12], k: 0.9 * out(c), g: 0.3 + 0.6 * c, a: mixC(b.B, b.A, 0.4 * c), b: b.B }).band([[-b.ex * l, -0.3], [b.ex * l, -0.3]], { wide: (f) => 0.03 + (0.05 + 0.1 * c) * Math.sin(f * Math.PI), mat: 0, k: 2 * l, a: [1, 0.55, 0.24], w: [1, 0.92, 0.76] }).glow(0, -0.3, 0.6 + 1.5 * c, 1.1 * c, [1, 0.45, 0.2]).field('beam', { x: [-0.35, 1.6, 0, 0.9], k: 0.8 * c * c, a: [1, 0.6, 0.3], ro: Math.PI });
    b.bits({ n: 8, way: 'orbit', r: [0.5, 1.3], box: [0, 0.15, 0], at: [0, 0.3, 0], w: 0.8, spr: 'bird', solid: true, size: [0.05, 0.1], flip: 9, br: 0.2, k: seg(c, 0.4, 0.7), c: [[0.3, 0.18, 0.24], [0.2, 0.12, 0.2], b.A] });
  }],
  // 枝子从左边伸进来，花苞顺着枝一朵朵“噗”地开
  blossom: ['right', (b, c) => {
    const g = out(seg(c, 0, 0.6)), B = (u: number, k = 0): V3 => [-b.ex - 0.1 + u * (b.ex * 2), 0.55 - 0.5 * Math.sin(u * 2.6 + 0.4) + k * 0.5 * u + 0.06 * Math.sin(u * 21), 0.05]; for (let k = -1; k < 2; k++) { b.band(Array.from({ length: 30 }, (_, i) => B((i / 29) * g * (k ? 0.75 : 1), k * 1.1)), { wide: (f) => (k ? 0.04 : 0.07) * (1 - f * 0.75), mat: 6, k: 1, a: [0.42, 0.26, 0.2], b: [0.26, 0.15, 0.14], seed: k + 2 }); for (let i = 0; i < 6; i++) { const u = (i + 0.7) / 6 * (k ? 0.75 : 1), t0 = 0.12 + u * 0.6 + (k + 1) * 0.04, o = pop(c, t0, 0.16), p = B(u, k * 1.1), s = i % 2 ? 0.1 : -0.1; if (o > 0) b.prop('icon/sakura', { size: (0.17 + 0.09 * b.r(i * 3 + k, 66)) * o, at: [p[0], p[1] + s, 0.2], m: turn(0.3, 0.3 * Math.sin(i), i + o), halo: 0.4 + tick(c, t0 + 0.1, 8), rim: 0.4, em: 0.4 }); } }
    b.bits({ n: 70, way: 'fall', box: [b.ex + 0.2, b.up, 0.9], dir: [0.8, -0.7, 0], v: [0.5, 1.6], w: 0.14, spr: 'petal', solid: true, size: [0.03, 0.1], flip: 3, spin: 3, br: 1.3 * seg(c, 0.3, 0.9), c: [[1, 0.93, 0.96], [1, 0.72, 0.84], [1, 0.52, 0.7]] });
  }],
  // 书自己翻：一页、一页、哗啦啦，翻到那一页
  book: ['push', (b, c) => {
    const y = -0.55; for (const m of [-1, 1]) for (let i = 0; i < 3; i++) b.prop('icon/pageL', { size: 0.62, at: [m * 0.58, y - i * 0.025, 0.1 - i * 0.03], m: turn(-0.7, m > 0 ? Math.PI : 0, 0), k: seg(c, 0, 0.12), rim: 0.3, em: 0.12 + 0.2 * c, tone: [1.1, 1, 0.84], halo: i ? 0 : 0.3 + 0.6 * c }); for (let i = 0; i < 14; i++) { const t0 = 0.06 + 0.82 * out(i / 14), f = io(seg(c, t0, t0 + 0.2 - i * 0.007)); if (f > 0 && f < 1) b.prop('icon/pageL', { size: 0.62, at: [Math.cos(f * Math.PI) * 0.58, y + Math.sin(f * Math.PI) * 0.42, 0.14 + Math.sin(f * Math.PI) * 0.35], m: turn(-0.7, Math.PI * (1 - f), 0), rim: 0.5, em: 0.2, tone: [1.15, 1.04, 0.88] }); }
    b.field('beam', { x: [y - 0.3, 0.8, 0.03 * c, 1], k: 1.1 * c * c, ro: Math.PI }).bits({ n: 60, way: 'stream', at: [0, y, 0.1], box: [0.8, 0.05, 0.3], v: [0.5, 2.6], w: 0.12, life: 1.1, spr: ['tri', 'square', 'plus', 'ring', 'zero'], size: [0.025, 0.08], spin: 2, br: 1.9 * c }); lift(b, c, { n: 140, at: [0, y, 0.1], box: [0.7, 0.05, 0.3], v: [0.6, 2.8] });
  }],
  // 一冷一热两颗星互相绕，越绕越近，越近越快
  fusion: ['spin', (b, c) => {
    const r = 1.5 * (1 - io(c)) + 0.16; for (const m of [0, 1]) { const col = m ? b.B : b.A, F = (u: number): V3 => { const C = c - (1 - u) * 0.34, R = 1.5 * (1 - io(clamp(C))) + 0.16, a = 1 / (1.12 - Math.max(-0.4, C)) * 2.4 + m * Math.PI; return [Math.cos(a) * R, Math.sin(a) * R * 0.8, Math.sin(a) * R * 0.4]; }, p = F(1); b.band(Array.from({ length: 46 }, (_, i) => F(i / 45)), { wide: (f) => 0.15 * f, mat: 0, k: 1.5, fade: (f) => f * f, a: col }).field('orb', { x: [0, 0.2 + 0.05 * c], at: [p[0], p[1]], a: col, b: mixC(col, WHT, 0.4), g: 1 + c, over: true, seed: m * 0.5 }); }
    b.field('mist', { k: 0.6 * c, x: [1.2, 0.8, 0.4, 0.1], g: 0.6 }); suck(b, c, { n: 520, w: 4, drag: 1.7, r: [1, 2.8], c: [WHT, b.A, b.B], mix: 0.5 }); ring(b, r, turn(0.6, 0, 0), 0.5 * c, [0, 0, 0], 0.02);
  }],
};
