// 兵器怎么亮出来、怎么使：粒子先聚成它的样子，再烧出实物，最后各使各的。
import { clamp, hump, seg, turn, type Scene, type V3 } from './scene';
import { back, inn, io, out, TAU } from '../kit';
import { snaps } from './arcs';

export type Arm = { /** 参考图编号（抠出来的真图） */ id?: string; kind?: string };
export const armName = (a: Arm) => (a.id ? 'arm:' + a.id : 'arm/' + (a.kind || 'other'));
const LONG = /rifle|sniper|lmg/;
/** 没有参考图的兵器染上主人的颜色 */
const tone = (b: Scene, a: Arm): V3 => (a.id ? [1, 1, 1] : [0.62 + b.A[0] * 0.4, 0.62 + b.A[1] * 0.4, 0.62 + b.A[2] * 0.4]);
const up = (ang: number, r: number, z = 0): V3 => [-Math.sin(ang) * r, Math.cos(ang) * r, z];

/** 平时：缩小了飘在那儿，慢慢转，边上有一圈光 */
export function rest(b: Scene, a: Arm, k: number, at: V3 = [0, 0, 0], size = 0.92) {
  if (a.kind === 'whip' && !a.id) return whip(b, k, 0.35 + 0.65 * Math.min(1, k), at, size, false);
  const t = b.t, long = LONG.test(a.kind || ''), n = armName(a), m = turn(Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.55) * 0.5, (long ? 0.1 : -0.32) + Math.sin(t * 0.8) * 0.05), p: V3 = [at[0], at[1] + Math.sin(t * 1.3) * 0.04, at[2]], sw = (t * 0.32) % 2.2 - 0.4;
  b.prop(n, { size: long ? size * 0.62 : size, m, at: p, k, halo: b.full ? 1.1 : 0.42, rim: b.full ? 0.9 : 0.4, em: bright(a) * (b.full ? 1 : 0.8), sweep: sw, tone: tone(b, a) });
  b.bits({ n: 46, way: 'melt', thing: n, life: 1.5, v: [0.1, 0.45], drag: 1.2, grav: -0.25, size: [0.01, 0.035], m, at: p, fit: [size, size, 0, 0], br: 1.3 * k, tw: 0.5, seed: 77 });
}
/** 光做的兵器自己会发亮 */
const bright = (a: Arm) => (a.kind === 'mace' ? 0.3 : a.kind === 'kunai' || a.kind === 'trident' || a.kind === 'bow' ? 0.5 : 0.28);

export function whip(b: Scene, k: number, q: number, at: V3, size: number, hot: boolean) {
  const t = b.t, n = 54, P: [number, number, number][] = [], amp = hot ? 1 : 0.42;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), an = hot ? 2.5 - q * 5.2 + f * (2.6 - q * 1.2) + Math.sin(f * 9 - t * 16) * 0.16 * f : 2.2 - f * 5.4 + Math.sin(t * 1.4 + f * 5) * 0.22, r = size * (hot ? 0.16 + f * 2.1 * Math.sin(Math.min(1, q * 2.4 + 0.2) * 1.57) : 0.25 + 0.75 * Math.sin(f * 2.6)) ;
    P.push([at[0] + Math.cos(an) * r, at[1] + Math.sin(an) * r * (hot ? 0.72 : 0.9) - (hot ? 0.25 : 0), at[2] + Math.sin(an * 1.3 + f * 3) * 0.4 * amp]);
  }
  b.band(P, { wide: (f) => size * (0.034 - f * 0.026), mat: 3, k: k * 0.9, len: 5 });
  b.band(P, { wide: (f) => size * (0.12 - f * 0.07), mat: 0, k: k * (hot ? 0.8 : 0.3), len: 5, fade: (f) => (0.3 + f) * clamp(f * 6) });
  if (b.live) {
    // 导电的鞭子：电荷一颗颗顺着鞭身跑，时不时在两截之间跳一道弧
    const run = [0, 0.33, 0.66].map((o) => ((t * (hot ? 1.7 : 0.45) + o) % 1) * 1.2 - 0.1);
    b.web([{ p: P, k: hot ? 1 : 0.7, w: size * 0.04, fade: (f) => 0.16 + 1.5 * run.reduce((v, o) => v + Math.exp(-(((f - o) * 16) ** 2)), 0) }, ...snaps(b, hot ? 5 : 2, hot ? 0.26 : 0.7, (id) => { const i = 4 + Math.floor(b.r(id, 71) * (n - 18)); return [P[i], P[i + 7 + Math.floor(b.r(id, 72) * 7)]]; }, { fork: 2, amp: 0.3, w: size * 0.036, k: hot ? 0.8 : 0.5, seed: 9 })], { k });
  }
  const e = P.at(-1)!;
  b.glow(e[0], e[1], size * (hot ? 0.36 : 0.2), k * (hot ? 1.3 : 0.7)).star(e[0], e[1], size * (hot ? 0.17 : 0.1), k * 1.7);
}

/** 放招：c 蓄力 0→1，q 放出来以后 0→1（还没放是 -1） */
export function wield(b: Scene, a: Arm, c: number, q: number) {
  const n = armName(a), K = a.kind || 'other', T = tone(b, a), em = bright(a), t = b.t, S = LONG.test(K) ? 0.78 : K === 'guns' || K === 'disc' || K === 'claw' ? 1.02 : 1.34;
  if (K === 'whip' && !a.id) { if (q < 0) whip(b, seg(c, 0.12, 0.6), c, [0, 0, 0], 1.1, false); else if (q < 0.62) whip(b, 1 - seg(q, 0.42, 0.62), clamp(q * 2.1), [0, 0, 0], 1.35, true); return; }
  if (q < 0) {
    // 粒子从四面八方聚成它的轮廓，中间烧出实物，最后一道光从头扫到尾，举起来
    const show = seg(c, 0.34, 0.66), aim = io(seg(c, 0.78, 1)), spin = (1 - out(seg(c, 0.1, 0.85))) * 2.6, tilt = K === 'mace' || K === 'sword' || K === 'foil' ? aim * 0.62 : K === 'scythe' ? aim * 0.8 : K === 'claw' ? aim * 0.3 : 0;
    const m = turn(0, spin + Math.sin(t) * 0.12, tilt), at: V3 = [0, aim * 0.08, -aim * 0.25];
    b.bits({ n: 2600, way: 'form', thing: n, age: c * 1.5 - 0.05, life: 1.35, r: [1.6, 3], w: 2.6, drag: 3.2, turb: 0.5, size: [0.007, 0.02], long: 1.2, m, at, fit: [S, S, 0, 0], br: 1.5 * (1 - seg(c, 0.62, 0.86)), fin: 0.1, warm: 0.55, fixed: false, seed: 5 });
    if (show > 0) b.prop(n, { size: S, m, at, k: 1, dis: 1 - show, halo: show * (0.7 + aim * 1.5), rim: 0.7 + aim, em: em + aim * 0.5, sweep: -0.3 + seg(c, 0.6, 0.95) * 1.9, tone: T, flash: hump(c, 0.5, 0.62, 0.8) * 0.25 });
    if (K === 'bow') { const d = seg(c, 0.7, 1); if (d > 0) arrow(b, [-0.05 + 0.18 * d, 0.02, 0.1], Math.PI, 1.25, d); }
    return;
  }
  const gone = seg(q, 0.3, 0.52), s = b.s;
  if (gone >= 1 && s > 2.6) return;
  const melt = (m: Float32Array, at: V3, dir: V3 = [0, 0.4, 0.3], size = S) => { if (gone > 0) b.bits({ n: 2000, way: 'melt', thing: n, age: (q - 0.3) * b.dur, life: 1.25, spread: 0.3, v: [0.2, 2], drag: 1.6, grav: -0.35, turb: 0.35, dir, size: [0.007, 0.024], long: 1, m, at, fit: [size, size, 0, 0], br: 1.7, warm: 0.4, seed: 6 }); };
  const show = (m: Float32Array, at: V3, o: object = {}, size = S) => { if (gone < 1) b.prop(n, { size, m, at, k: 1, dis: gone, halo: 1.4 * (1 - gone), rim: 1.4, em: em + 0.5 * (1 - gone), sweep: 0.5 + Math.sin(s * 9) * 0.7, tone: T, flash: Math.exp(-s * 16) * 0.8, ...o }); melt(m, at, undefined, size); };
  if (/mace|sword|foil|scythe|other/.test(K)) {
    // 一挥到底：手柄附近当轴，后面拖着一串残影
    const big = K === 'scythe', from = big ? 0.8 : 0.62, turnBy = big ? 4.6 : 3.0, at_ = (e: number) => { const an = from - turnBy * e; return { m: turn(0.18, 0.25 * Math.sin(e * 3), an), at: [up(an, S * 0.5)[0], up(an, S * 0.5)[1] - S * 0.42 * Math.min(1, e * 2), 0.35 * Math.sin(e * 3.1)] as V3 }; };
    const e = out(clamp(q / 0.17)), now = at_(e), g = [];
    if (q < 0.24) for (let i = 1; i < 9; i++) { const b_ = at_(Math.max(0, e - i * 0.05 * (1 - e * 0.7))); g.push({ m: b_.m, at: b_.at, k: 0.34 * (1 - i / 9) * (1 - seg(q, 0.12, 0.24)) }); }
    show(now.m, now.at, { ghosts: g });
    b.field('slash', { x: [big ? 3 : 2, clamp(q / 0.5), big ? 1.9 : 1.65, big ? 0.35 : 0.25], y: [big ? 2.1 : 2.5, 0.2, 0], k: 1.25, over: true });
  } else if (K === 'trident') {
    const e = out(clamp(q / 0.12)), m = turn(-0.25 * (1 - gone), s * 1.4, 0), at: V3 = [0, 0.42 * e, 0.3 * e];
    show(m, at, { ghosts: [1, 2, 3, 4].map((i) => ({ m, at: [0, at[1] - i * 0.12 * (1 - seg(q, 0.05, 0.2)), 0] as V3, k: 0.22 * (1 - i / 5) * (1 - seg(q, 0.08, 0.22)) })) });
  } else if (K === 'bow') {
    const kick = Math.exp(-s * 7) * Math.sin(s * 40), m = turn(0, 0.15 * kick, 0.06 * kick), at: V3 = [-0.12 * Math.exp(-s * 5), 0, 0];
    show(m, at);
    for (let i = 0; i < 5; i++) { const e = clamp(q * 5 - i * 0.12), an = Math.PI + (i - 2) * 0.16 * Math.min(1, i); if (e > 0 && e < 1) arrow(b, [Math.cos(an) * e * 5.4, Math.sin(an) * e * 5.4, e * 0.8], an, 1.6, (1 - e) * 1.2); }
  } else if (K === 'guns' || LONG.test(K)) {
    const lmg = K === 'lmg', shots = K === 'sniper' ? 1 : lmg ? 11 : K === 'rifle' ? 7 : 8, gap = 0.42 / shots;
    let kick = 0;
    for (let i = 0; i < shots; i++) { const d = q - i * gap; if (d >= 0) kick += Math.exp(-d * (K === 'sniper' ? 9 : 60)); }
    const tw = K === 'guns' ? 0.05 : 0.03, m = turn(0, 0.22, (LONG.test(K) ? 0.08 : 0) + kick * tw * (LONG.test(K) ? 2.4 : 1)), at: V3 = [LONG.test(K) ? -0.12 * kick : 0, 0, 0];
    show(m, at);
    for (let i = 0; i < shots; i++) {
      const d = (q - i * gap) * b.dur; if (d < 0 || d > 0.5) continue;
      const side = K === 'guns' && i % 2 ? -1 : 1, mz: V3 = K === 'guns' ? [side * (0.34 + b.r(i, 2) * 0.1), side > 0 ? 0.98 : -0.98, 0.2] : [S * 1.32, S * 0.16, 0.1], dir: V3 = K === 'guns' ? [side * 0.12, side, 0.35] : [1, 0.03 + (b.r(i, 4) - 0.5) * 0.12, 0.2];
      b.glow(mz[0], mz[1], 0.95, Math.exp(-d * 26) * 2.4, b.B).star(mz[0], mz[1], 0.85, Math.exp(-d * 30) * 3);
      b.spray(d, { at: mz, dir, cone: 0.32, n: 150, v: 6.5, life: 0.45, grav: 0.4, seed: 20 + i });
      const L = clamp(d * 9) * 6; b.band([[mz[0] + dir[0] * L * 0.5, mz[1] + dir[1] * L * 0.5], [mz[0] + dir[0] * L, mz[1] + dir[1] * L]], { wide: () => 0.05, mat: 0, k: Math.exp(-d * 10) * 1.6 });
      if (K !== 'guns') b.bits({ n: 3, fixed: true, age: d, life: 1, way: 'burst', at: [S * 0.1, S * 0.2, 0.2], dir: [-0.3, 1, 0.4], cone: 0.25, v: [1.6, 2.6], grav: 5, drag: 0.6, size: [0.05, 0.07], spr: 'shell', spin: 14, solid: true, br: 1.1, c: [[1, 0.86, 0.5], [1, 0.74, 0.36], [0.7, 0.46, 0.2]], seed: 50 + i });
    }
  } else if (K === 'disc') {
    const pos = (e: number): V3 => { const an = -e * TAU * 1.15 - 1.2; return [Math.cos(an) * 1.25 * Math.sin(Math.min(1, e * 3) * 1.57), Math.sin(an) * 1.5 * Math.sin(Math.min(1, e * 3) * 1.57), Math.sin(an * 1.0) * 0.8]; }, e = q / 0.5, at = pos(e), m = turn(0.5, 0.2, -s * 24), z = S * 0.72;
    show(m, at, { ghosts: [1, 2, 3, 4, 5, 6].map((i) => ({ m: turn(0.5, 0.2, -s * 24 + i * 0.5), at: pos(Math.max(0, e - i * 0.022)), k: 0.3 * (1 - i / 7) * (1 - gone) })) }, z);
    const P: V3[] = []; for (let i = 0; i <= 26; i++) P.push(pos(Math.max(0, e - i * 0.013)));
    if (gone < 1) { b.band(P.reverse(), { wide: (f) => 0.34 * f * f, mat: 4, k: 1.1 * (1 - gone) }); b.spray((s * 3) % 0.5, { at, n: 160, v: 2.6, life: 0.5, grav: 2, seed: Math.floor(s * 6) }); }
  } else if (K === 'kunai') {
    // 一把变九把，扇形甩出去，直冲镜头
    const e = out(clamp(q / 0.36));
    for (let i = 0; i < 9; i++) { const f = i - 4, an = -f * 0.3 * out(clamp(q * 7)), r = 0.2 + e * (2.1 + b.r(i, 3)), z = -0.6 + e * (1.7 + b.r(i, 4) * 0.8); const m = turn(-0.9 * e, 0, an), at: V3 = [up(an, r)[0], up(an, r)[1] - 0.5, z]; if (gone < 1 && z < 2.7) b.prop(n, { size: S * 0.52, m, at, k: 1 - gone, dis: gone, halo: 0.8, rim: 1.2, em: em + 0.4, tone: T, flash: Math.exp(-s * 14) * 0.6, ghosts: [1, 2, 3].map((j) => ({ m, at: [at[0] * (1 - j * 0.09), at[1] - j * 0.12, z - j * 0.22] as V3, k: 0.22 * (1 - j / 4) * (1 - gone) })) }); }
    melt(turn(0, 0, 0), [0, 0, 0.4]);
  } else if (K === 'claw') {
    const e = back(clamp(q / 0.16)), m = turn(-0.35 * e, 0.3 * Math.sin(s * 3), -0.7 * e * (1 - gone)), at: V3 = [0.2 * e, -0.1 * e, 0.75 * e];
    show(m, at);
    for (let i = 0; i < 2; i++) { const d = clamp(q / 0.5 - i * 0.3); if (d > 0) b.field('slash', { x: [4, d, 1.7, 0.5 + i * 1.7], y: [0, 0.05, 1], k: 1.3, over: true, seed: i }); }
  } else {
    const m = turn(0, Math.sin(s * 2) * 0.3, 0);
    show(m, [0, 0, 0.1]);
  }
}
/** 一支光箭 */
function arrow(b: Scene, at: V3, an: number, len: number, k: number) {
  const dx = Math.cos(an), dy = Math.sin(an), P: V3[] = []; for (let i = 0; i <= 8; i++) { const f = i / 8 - 1; P.push([at[0] + dx * len * (0.5 + f), at[1] + dy * len * (0.5 + f), at[2]]); }
  b.band(P, { wide: (f) => 0.05 * (0.4 + f), mat: 0, k: k * 1.8, fade: (f) => inn(f) + 0.12, over: true });
  const hx = at[0] + dx * len * 0.5, hy = at[1] + dy * len * 0.5; b.glow(hx, hy, 0.4, k * 1.6).star(hx, hy, 0.34, k * 2.4);
}
