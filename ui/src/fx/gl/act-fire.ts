// 火：两支赤红的枪交叉一架，轮流开火；打出去的是火种，悬着不炸。补一枪，一颗引一颗，整屏连环爆。最后一握拳，全灭。
import { back, inn, io, out, TAU } from '../kit';
import { boxes, heft, lift, rims } from './boxes';
import { aim, burst, clamp, flat, go, gun, jolt, lerp, recede, safe, span } from './stage';
import { hump, seg, type Line, type Puff, type Scene, type V3 } from './scene';
import { edgeAt, trail, type Play } from './sig-kit';

const RED: V3 = [1, 0.22, 0.045], ORG: V3 = [1, 0.48, 0.065], HOT: V3 = [1, 0.8, 0.42];
/** 火种最后悬在哪儿：从下往上、一左一右错开，越高越远 */
const NEST: V3[] = [[-0.55, -2.15, 0.7], [0.62, -1.65, 0.35], [-0.72, -1.05, 0.55], [0.35, -0.55, 0.1], [-0.35, 0.15, 0.4], [0.75, 0.55, 0.2], [-0.72, 1.0, 0.25], [0.12, 1.45, 0.5], [0.8, 1.85, 0]];
/** 一颗火种：小小一团烧着的光，外头一圈热气 */
function ember(b: Scene, at: V3, z: number, k: number, hot: number, i: number) {
  if (k <= 0.02) return; const [x, y, s] = flat(at), q = 1 + 0.25 * Math.sin(b.t * 9 + i * 2.3); b.puffs('fire', [{ at: [at[0], at[1] + z * 0.55, at[2]], size: z * 1.7, f: b.t * 24 + i * 11, k: k * (0.55 + hot), seed: i, heat: 0.8 + hot }], { a: RED, b: ORG, w: HOT });
  b.glow(x, y, z * s * 2.4 * q, k * (0.35 + 0.9 * hot), RED).glow(x, y, z * s * 0.62, k * (1.1 + 1.4 * hot), HOT);
}
/** 底边一排烧着的火墙 */
export function wall(b: Scene, y: number, z: number, k: number, n = 6, spread = 1, back_ = -0.2) {
  if (k <= 0.02) return; const L: Puff[] = []; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const f = (i + (j ? 0.5 : 0) + 0.25) / n - 0.5, h = z * (0.75 + 0.5 * b.r(i + j * 20, 140)) * (1 - 0.35 * Math.abs(f)); L.push({ at: [f * 2.3 * b.ex * spread, y + h * 0.8, back_ + j * 0.35 + 0.1 * b.r(i, 141)], size: h, wide: 1.35, f: b.t * 26 + b.r(i + j * 9, 142) * 40, flip: b.r(i + j * 7, 143) > 0.5, k: j ? 1 : 0.7, seed: i + j * 3, heat: 0.62 }); }
  b.puffs('fire', L, { k, a: RED, b: ORG, w: HOT });
}

/** 火种落在页面的空当里：躲开字，一颗挨着一颗往上走 */
function seeds(b: Scene, n: number): [number, number][] {
  const bad = b.plan?.lines || [], O: [number, number][] = [], y0 = b.h - 56, y1 = b.h * 0.12; let x = b.w * 0.4, y = y0, dir = 1;
  for (let i = 0; i < n; i++) {
    const base = y0 + ((y1 - y0) * i) / (n - 1); let best: [number, number] = [b.w * 0.5, base], v = 1e9;
    for (let c = 0; c < 20; c++) { const X = 24 + b.r(i * 29 + c, 70) * (b.w - 48), Y = base + (b.r(i * 31 + c, 71) - 0.5) * 60; let w = Math.abs(Math.hypot(X - x, Y - y) - 96) * 0.8 + (Math.sign(X - x) === dir ? 0 : 18); for (const q of bad) if (X > q[0] - 9 && X < q[0] + q[2] + 9 && Y > q[1] - 8 && Y < q[1] + q[3] + 8) w += 160; if (w < v) { v = w; best = [X, Y]; } }
    if (best[0] > b.w - 90) dir = -1; else if (best[0] < 90) dir = 1; [x, y] = best; O.push(best);
  }
  return O;
}
/** 页面上的连锁：火种飘进字和字的空当里悬着；点着以后火线自己找路，绕开字往上窜；烧到哪个框，哪个框被气浪掀一下，边上焦红，火灭了还要红好一阵 */
function fuse(b: Scene, p: number, o: { t0: number; t1: number; fist: number; out: number; mz: V3 }) {
  const n = 18, Q = seeds(b, n), D = b.dur, t = b.t, ig = (i: number) => o.t0 + (o.t1 - o.t0) * (i / (n - 1)) ** 0.85, L: Line[] = [], fire: Puff[] = [], live = 1 - o.out, all = boxes(b, 16, 30, 14);
  const pos = (i: number): V3 => { const s0 = 0.175 + 0.15 * (i / n), e = out(seg(p, s0, s0 + 0.16)), a = b.on(...Q[i], 0.04), sw = Math.sin(e * Math.PI) * (i % 2 ? 0.28 : -0.28), w = p < ig(i) ? 1 : 0; return [lerp(o.mz[0] * (i % 2 ? -1 : 1), a[0], e) + sw + w * 0.02 * Math.sin(t * 1.7 + i * 2.1), lerp(o.mz[1], a[1], e) + 0.3 * Math.sin(e * Math.PI) + w * 0.02 * Math.cos(t * 1.3 + i), lerp(0.6, 0.04, e)]; };
  for (let i = 0; i < n; i++) {
    const s0 = 0.175 + 0.15 * (i / n); if (p < s0) continue; const a = pos(i), s = (p - ig(i)) * D, warm = b.touch.length ? Math.max(...b.touch.map((q) => Math.exp(-Math.hypot(q.x - a[0], q.y - a[1]) * 5 - q.s * 3))) : 0;
    if (s < 0) { ember(b, a, 0.034, 0.55 + 0.35 * Math.sin(t * 5 + i * 1.7) + warm, warm + 2 * seg(s, -0.08, 0), i); continue; }
    b.star(a[0], a[1], 0.3, 2 * Math.exp(-s * 12), HOT).glow(a[0], a[1], 0.4, (1.1 * Math.exp(-s * 5) + 0.12) * live, ORG); if (s < 0.8) b.bits({ n: 60, age: s, life: 0.75, at: a, v: [0.3, 2.6], drag: 3, grav: -0.5, size: [0.004, 0.015], long: 1.4, br: 2.1 * live, c: [HOT, ORG, RED], seed: i * 3 });
    if (live > 0.02) fire.push({ at: [a[0], a[1] + 0.10, a[2]], size: 0.15 * clamp(s * 8) * (0.75 + 0.5 * b.r(i, 147)), f: t * 26 + i * 11, k: live * (0.4 + 0.6 * Math.exp(-s * 0.9)), seed: i, heat: 0.75, flip: i % 2 > 0 });
    if (i < n - 1) { const c = pos(i + 1), g = seg(p, ig(i), ig(i + 1)), P: V3[] = []; for (let j = 0; j <= 10; j++) { const u = (j / 10) * g, w = Math.sin(u * Math.PI) * 0.14 * (i % 2 ? 1 : -1) + 0.012 * Math.sin(u * 14 + t * 12); P.push([lerp(a[0], c[0], u) - (c[1] - a[1]) * w, lerp(a[1], c[1], u) + (c[0] - a[0]) * w, 0]); } const cool = Math.max(0, p - ig(i + 1)) * D; L.push({ p: P, k: (1.4 * Math.exp(-cool * 3) + 0.4) * (0.25 + 0.75 * live) * (1 - seg(p, 0.86, 0.95)), w: 0.024 }); if (g > 0 && g < 1) { const e = P[10]; b.star(e[0], e[1], 0.2, 2.2, HOT).glow(e[0], e[1], 0.3, 0.9, ORG); } }
  }
  b.web(L, { a: RED, b: ORG, w: HOT }); if (fire.length) b.puffs('fire', fire, { a: RED, b: ORG, w: HOT });
  // 最近的那颗什么时候着，这个框就什么时候被烧到
  const T = all.map((q) => { let k = 9, d0 = 90; Q.forEach((c, i) => { const e = edgeAt(q, ...c), d = Math.hypot(e[0] - c[0], e[1] - c[1]); if (d < d0) { d0 = d; k = ig(i); } }); return k; });
  rims(b, all.map((q, i) => { const s = (p - T[i]) * D, dead = Math.max(0, p - o.fist) * D; return { q, k: s <= 0 ? 0 : (0.55 + 0.7 * Math.exp(-s * 4) + 0.1 * Math.sin(t * 7 + i * 2)) * (1 - 0.35 * o.out) * Math.exp(-dead * 0.55) * (1 - seg(p, 0.92, 0.99)), g: clamp(s * 5), from: [q[0] + q[2] * b.r(i, 149), q[1] + q[3]], w: 0.03 }; }), { a: RED, b: RED, w: [1, 0.45, 0.16] });
  b.slabs(lift(b, all, (q, i) => { const s = (p - T[i]) * D; if (s <= 0 || s > 1.4) return null; const e = Math.sin(Math.min(1, s / 0.62) * Math.PI) + (s > 0.62 ? 0.14 * Math.exp(-(s - 0.62) * 7) * Math.sin((s - 0.62) * 22) : 0), r = (j: number) => b.r(i, 150 + j) - 0.5, w = heft(b, q); return { e, rx: (0.5 - 0.25 * w) * (r(0) > 0 ? 1 : -1), ry: r(1) * (0.9 - 0.5 * w), rz: r(2) * 0.24, at: [r(3) * 0.1 * e, 0.07 * e, 0], up: 0.2 + 0.1 * r(4), hot: 0.8 * Math.exp(-s * 2), em: 0.25 * Math.exp(-s * 4), lit: 1.2 + 0.5 * Math.exp(-s * 3) }; }));
}

export const chainfire: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, meet = 0.105, shots = [0.17, 0.2, 0.23, 0.26, 0.29, 0.32], last = 0.445, fist = 0.765, sf = (p - fist) * D, egg = b.combo >= 3; b.A = RED; b.B = ORG; b.W = HOT; b.key = [1, 0.9, 0.82]; b.edge = [1, 0.26, 0.1];
    const boomAt = (i: number) => last + 0.03 + 0.17 * (i / (NEST.length - 1)) ** 0.85, lit = Math.max(...NEST.map((_, i) => { const s = (p - boomAt(i)) * D; return s > 0 ? Math.exp(-s * 2.6) : 0; })), burn = io(seg(p, last + 0.05, 0.68)) * (1 - io(seg(p, fist + 0.02, 0.92))), out_ = seg(p, fist, fist + 0.025);
    // 布景：先暗下来，烧起来的时候被火照亮，烧完页边是焦的
    const dark = 0.62 * span(p, 0.0, 0.09, 0.79, 0.93), blur = 0.4 * span(p, 0.03, 0.12, 0.8, 0.95); if (burn > 0.005) { b.amb = 1 - dark + 0.1 * lit; b.post.front = 1; b.sheet('burn', [burn * 0.5, (1 - 0.75 * out_) * clamp(burn * 6), clamp(burn * 5), blur * 0.7]); } else recede(b, dark, blur, 0.2 * dark, 0.8 * dark);
    b.lit = 1 + 0.5 * lit; b.post.tint = [0.05 * dark, 0.012 * dark, 0.004 * dark]; b.post.heat = 0.45 * clamp(lit * 1.6 + burn) * (1 - out_);
    // 飘着的火星
    b.bits({ n: 150, way: 'fall', box: [b.ex, 2.8, 1.5], dir: [0.12, 1, 0], v: [0.12, 0.6], w: 0.12, size: [0.005, 0.02], br: 2 * dark * (1 - out_ * 0.7) * (0.4 + clamp(lit * 2 + burn)), tw: 0.7, c: [HOT, ORG, RED] });
    // 炸开的时候枪在后头，火在前头：先画烟火再画枪？不，枪一直是主角，先垫一层远处的火
    const s2 = (p - last) * D, kick = [0, 1].map((side) => shots.reduce((v, a, i) => (i % 2 === side && p > a ? v + Math.exp(-(p - a) * D * 11) : v), 0) + (p > last ? 1.7 * Math.exp(-s2 * 8) : 0)), low = io(seg(p, 0.345, 0.4)) * (1 - io(seg(p, last - 0.028, last - 0.008))), leave = inn(seg(p, 0.66, 0.76));
    const slam = back(seg(p, 0.02, meet)), pose = (side: 0 | 1) => { const d = side ? 1 : -1, k = kick[side], in_ = 1 - slam; return { at: [d * (0.30 + 1.9 * in_) - d * 0.05 * k, -0.92 - 0.12 * k - 0.34 * low - 2.8 * leave + 0.02 * Math.sin(t * 1.7 + side), 0.75 + (side ? 0.16 : 0) - 0.22 * k] as V3, ang: d * (0.46 + 0.7 * in_ + 0.1 * low) + d * 0.13 * k, rx: 0.16 * k - 0.1, ry: -d * 0.35 - d * 0.18 * Math.sin(t * 0.9) }; };
    if (p > 0.015 && p < 0.765) for (const side of [0, 1] as const) {
      const o = pose(side), glow_ = clamp(kick[side]); const mz = gun(b, x, side, { ...o, size: 1.28, sweep: -0.35 + 2.2 * seg(p, 0.07 + side * 0.03, 0.17 + side * 0.03), key: [1 + 1.2 * glow_ + lit, 0.92 + 0.3 * glow_ + 0.2 * lit, 0.84], shadow: [0.1, -0.14, 0.7], em: 1 + 1.4 * glow_ }), f = flat(mz), a0 = -o.ang;
      const A = shots.filter((_, i) => i % 2 === side).concat(last);
      for (const a of A) { const s = (p - a) * D, big = a === last ? 1.35 : 1; if (s < 0 || s > 0.7) continue; const dir: V3 = [Math.sin(a0), Math.cos(a0), 0.3];
        // 枪口焰：真的往前喷，再卷成一小团烟
        b.puffs('muzzle', [{ at: [mz[0] + dir[0] * 0.5 * big, mz[1] + dir[1] * 0.5 * big, mz[2]], size: 0.34 * big, rot: Math.PI / 2 - a0, f: s * 38, k: 1.2, heat: 1.6, flip: false }], { a: RED, b: ORG, w: HOT }).star(f[0], f[1], 0.75 * big, 2.6 * Math.exp(-s * 26), HOT).glow(f[0], f[1], 1.7 * big, 1.5 * Math.exp(-s * 16), ORG);
        b.bits({ n: 240 * big, age: s, life: 0.55, at: mz, dir, cone: 0.36, v: [1.2, 7.5], drag: 2.6, grav: 1.2, size: [0.005, 0.017], long: 1.8, br: 2.4, c: [HOT, ORG, RED], seed: a * 90 }).bits({ n: 2, fixed: true, age: s, life: 0.9, way: 'burst', at: [o.at[0], o.at[1] - 0.1, o.at[2] + 0.2], dir: [side ? 1.3 : -1.3, 1.2, 0.6], cone: 0.2, v: [1.8, 2.8], grav: 6, drag: 0.5, size: [0.055, 0.075], spr: 'shell', spin: 15, solid: true, br: 1.3, c: [[1, 0.84, 0.5], [1, 0.7, 0.34], [0.7, 0.42, 0.18]], seed: a * 70 });
        if (a === last) { b.post.flash = Math.max(b.post.flash, 0.24 * Math.exp(-s * 18)); b.wave(seg(s, 0, 0.4), 1.6, { at: [f[0], f[1]], w: 0.06, push: 0.05, k: 0.1 }); } }
    }
    { const s = (p - meet) * D; if (s > 0 && s < 0.6) { const c = flat([0, -0.95, 0.9]); b.star(c[0], c[1], 0.7, 2.4 * Math.exp(-s * 15), HOT).bits({ n: 220, age: s, life: 0.6, at: [0, -0.95, 0.95], v: [0.5, 4.2], drag: 3, grav: 3, size: [0.005, 0.016], long: 1.6, br: 2.4, c: [HOT, HOT, ORG], seed: 3 }); jolt(b, s, 0.8, 16); } }
    shots.forEach((a) => jolt(b, (p - a) * D, 0.42, 17)); jolt(b, s2, 1.2, 14);
    // 火种：打出去，慢下来，悬在半空一明一暗
    NEST.forEach((n, i) => { const a = shots[i % 6] + 0.004 * (i > 5 ? 2 : 0), s = (p - a) * D, tb = boomAt(i); if (s < 0 || p > tb) return; const side = (i % 2) as 0 | 1, m0: V3 = [side ? -0.35 : 0.35, 0.3, 0.8], e = out(seg(p, a, a + 0.13)), at = go(m0, n, e), hush = seg(p, 0.35, 0.4), near = seg(p, tb - 0.02, tb); ember(b, [at[0] + Math.sin(t * 1.4 + i) * 0.03, at[1] + Math.cos(t * 1.1 + i * 2) * 0.04, at[2]], 0.085, 0.75 + 0.25 * Math.sin(t * 5 + i * 1.7) + near * 1.5 - 0.25 * hush, 0.2 + near * 2 + 0.35 * hush * Math.sin(t * 6 + i) ** 2, i); });
    fuse(b, p, { t0: last, t1: 0.66, fist, out: out_, mz: [0.35, 0.3, 0.8] });
    // 引线：最后一枪沿着一颗颗火种跑上去
    const run = seg(p, last, boomAt(NEST.length - 1)) * (NEST.length - 1); if (p > last && run < NEST.length - 1) { const i = Math.floor(run), f = run - i, a = NEST[i], c = NEST[i + 1]; b.wire([a, [lerp(a[0], c[0], f * 0.5) + 0.08, lerp(a[1], c[1], f * 0.5), a[2]], go(a, c, f)], 0.07, 2.2, { c: ORG }); }
    // 连环爆：每颗都是一团真的火球，先白热，再翻滚成烟
    const L: Puff[] = []; NEST.forEach((n, i) => { const s = (p - boomAt(i)) * D; if (s < 0) return; const z = (0.5 + 0.3 * b.r(i, 145)) * (i === 7 ? 1.5 : 1) * (0.72 + 0.28 * out(clamp(s * 5))), slow = s < 0.12 ? s : 0.12 + (s - 0.12) * 0.86, f = 0.4 + slow * 23; L.push({ at: [n[0], n[1] + 0.16 * s, n[2] - 0.1], size: z, rot: b.r(i, 146) * TAU, f, k: (1 - out_ * 0.45) * (1 - 0.8 * seg(s, 0.4, 0.95)), heat: (0.62 + 0.75 * Math.exp(-s * 7)) * (1 - out_), smoke: 1.1, flip: i % 2 > 0, seed: i }); const [X, Y, S] = flat(n); b.glow(X, Y, z * S * 1.3, 0.8 * Math.exp(-s * 7) * (1 - out_), ORG); b.wave(seg(s, 0, 0.42), 1.25, { at: [X, Y], w: 0.05, push: 0.03, k: 0.06 }); jolt(b, s, i === 7 ? 1.4 : 0.55, 12);
      b.bits({ n: 170, age: s, life: 0.95, at: n, v: [0.6, 5], drag: 2, grav: 2.4, size: [0.005, 0.02], long: 1.7, br: 2.4 * (1 - out_), c: [HOT, ORG, RED], seed: i * 3 }); });
    b.puffs('boom', L.sort((q, r) => q.at[2] - r.at[2]), { a: RED, b: ORG, w: HOT, ash: [0.17, 0.135, 0.125], sun: [1.1 + 0.5 * lit, 0.72, 0.55] }); b.post.flash = Math.max(b.post.flash, 0.3 * Math.exp(-Math.max(0, p - boomAt(7)) * D * 9) * +(p > boomAt(7)));
    // 炸出来的焦块往镜头飞
    burst(b, ['rock0', 'rock1', 'rock2', 'rock3'], (p - boomAt(5)) * D, { n: 20, at: [0, 0.5, 0.2], v: [1.4, 4.6], size: [0.025, 0.14], mat: 'rock', c: () => [0.16, 0.12, 0.11], grav: 3.4, life: 1.5, toward: 2, seed: 4, edge: [1, 0.3, 0.08] });
    // 底边整片烧起来
    wall(b, -b.down - 0.12, 1.15, io(seg(p, 0.5, 0.6)) * (1 - out_), 6); b.glow(0, -b.down, 2.2, 0.32 * seg(p, 0.5, 0.6) * (1 - out_), RED);
    // 一握拳：全场的火往当中一收，灭了，只剩烟和一圈红边
    if (sf > -0.12) { const c = seg(p, fist - 0.025, fist); if (c < 1) b.gather(c, { n: 1500, r: 3.2, k: 1.4, cs: [HOT, ORG, RED] }); const s = Math.max(0, sf); if (sf > 0) { b.wave(seg(s, 0, 0.55), 3.4, { w: 0.05, push: -0.05, k: 0.03 }); b.puffs('boom', [0, 1, 2, 3].map((i) => ({ at: [(i - 1.5) * 0.62, -1.7 + 0.75 * s + 0.35 * b.r(i, 148), 0.1 * i] as V3, size: 0.75, f: 17 + s * 9, k: 0.5 * (1 - seg(s, 0.5, 1.05)), heat: 0, smoke: 0.7, rot: i * 1.7, flip: i > 1 })), { ash: [0.26, 0.24, 0.25], sun: [0.8, 0.76, 0.8] }); } }
    // 彩蛋：过山车。整页慢慢爬坡，停半秒，俯冲
    if (egg) { const up = io(seg(p, 0.5, 0.6)), dive = inn(seg(p, 0.63, 0.7)), k = up * (1 - seg(p, 0.7, 0.8)); b.lens.roll += 0.16 * up * (1 - dive) - 0.2 * hump(p, 0.63, 0.69, 0.8); b.lens.zoom += 0.3 * k; b.lens.y += 0.07 * up * (1 - dive) - 0.09 * hump(p, 0.62, 0.7, 0.8); b.lens.blur += 0.34 * hump(p, 0.62, 0.69, 0.78); }
    b.lens.zoom += 0.10 * io(seg(p, 0, 0.32)) * (1 - seg(p, last, last + 0.03)) + 0.03 * lit; b.lens.roll += 0.03 * Math.sin(p * 9) * dark; b.post.bloom = 1.1; safe(b); void aim;
    trail(b, { c: [HOT, ORG, RED], spr: 'ember' });
  },
  lite(b, p, x) {
    const D = 1.9, f = 1 - io(seg(p, 0.76, 0.95)), sl = back(seg(p, 0.02, 0.17)), A = [0.24, 0.36, 0.5]; b.A = RED; b.B = ORG; b.W = HOT; b.edge = [1, 0.26, 0.1]; b.key = [1, 0.9, 0.82];
    for (const side of [0, 1] as const) { const d = side ? 1 : -1, k = A.reduce((v, a, i) => ((i === 2 || i % 2 === side) && p > a ? v + Math.exp(-(p - a) * D * 10) : v), 0), ang = d * (0.5 + 0.6 * (1 - sl)) + d * 0.12 * k, at: V3 = [d * (0.26 + 1.6 * (1 - sl)), -0.42 - 0.1 * k, 0.3 + side * 0.12], mz = gun(b, x, side, { at, ang, ry: -d * 0.3, size: 0.86, k: f, sweep: -0.3 + 2 * seg(p, 0.1, 0.4), em: 1 + 1.4 * clamp(k) }), q = flat(mz);
      A.forEach((a, i) => { if (i < 2 && i % 2 !== side) return; const s = (p - a) * D, a0 = -ang; if (s < 0 || s > 0.6) return; b.puffs('muzzle', [{ at: [mz[0] + Math.sin(a0) * 0.34, mz[1] + Math.cos(a0) * 0.34, mz[2]], size: 0.23, rot: Math.PI / 2 - a0, f: s * 38, k: 1.2 * f, heat: 1.6 }]).star(q[0], q[1], 0.5, 2.2 * Math.exp(-s * 24), HOT).glow(q[0], q[1], 1.1, 1.2 * Math.exp(-s * 14), ORG).bits({ n: 150, age: s, life: 0.5, at: mz, dir: [Math.sin(a0), Math.cos(a0), 0.2], cone: 0.36, v: [0.8, 5], drag: 2.6, size: [0.005, 0.016], long: 1.7, br: 2.2, c: [HOT, ORG, RED], seed: i }); }); }
    const s = (p - 0.53) * D; if (s > 0) b.puffs('boom', [{ at: [-0.55, 0.62, -0.1], size: 0.55, f: s * 26, k: f, heat: 1.5 }, { at: [0.6, 0.75, -0.2], size: 0.62, f: Math.max(0, s - 0.06) * 26, k: f, heat: 1.5, flip: true }], { ash: [0.2, 0.17, 0.165] });
    wall(b, -1.05, 0.5, seg(p, 0.45, 0.6) * f, 4, 0.8);
  },
};
