// 带电的长鞭：黑柄、柄尾一颗紫晶；鞭身没有皮，是一紫一金两股电拧成的，隔一截爆一个星点、岔出几根碎枝。
// 抽出去照着真鞭子的道理走：先往后甩直，再往前带，鞭身上那个弯一路往梢上跑，越跑越小越快，到头“啪”地炸开。
import { back, inn, io, out, TAU } from '../kit';
import { flash, tree } from './arcs';
import { clamp, hump, seg, turn, type Line, type Scene, type V3 } from './scene';

const GOLD: V3 = [1, 0.62, 0.16], PALE: V3 = [1, 0.95, 0.78], N = 84;
export type Rope = (f: number) => V3;
/** 台上的一点，在画面上落在哪儿（光斑是平贴的，得自己算远近） */
const spot = (p: V3): [number, number, number] => { const s = 3.2 / Math.max(0.2, 3.2 - p[2]); return [p[0] * s, p[1] * s, s]; };
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const blend = (a: Rope, b: Rope, k: number): Rope => (k <= 0 ? a : k >= 1 ? b : (f) => mix3(a(f), b(f), k));

/** 绕着人一圈圈盘下来，越往下圈越大，最后贴着地。wind：又多绕上去几弧度（别拿一直在走的钟乘进来，会越绕越密） */
export const coil = (t: number, h: V3, wide: number, tall: number, turns: number, wind: number): Rope => (f) => {
  const an = 2.5 - f * turns * TAU - wind * f, r = wide * (0.55 + 0.5 * f), x = Math.cos(an) * r, y = h[1] - f * tall + Math.sin(an) * r * 0.2, k = clamp(f * 7);
  return mix3(h, [x, y + Math.sin(t * 1.7 + f * 9) * 0.025, Math.sin(an) * 0.62], io(k));
};
/** 鞭身上那个弯跑到几成（0…1）：弯的前头已经绷直，后头还往回拖着 */
export const loop = (h: V3, to: V3, e: number, side: number, r0 = 0.62): Rope => {
  const dx = to[0] - h[0], dy = to[1] - h[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], n = [-u[1] * side, u[0] * side], d = L * e, r = r0 * (1 - e) ** 0.7 * 0.9 + 0.012, TH = 1.95, arc = TH * r, ex = Math.cos(TH), ox = Math.sin(TH);
  return (f) => {
    const s = f * L * 1.04; let a = s, o = 0;
    if (s > d) { const th = (s - d) / r; if (s < d + arc) { a = d + Math.sin(th) * r; o = r - Math.cos(th) * r; } else { const v = s - d - arc; a = d + ox * r + ex * v * (1 + v * 0.35); o = r * (1 - ex) + ox * v * (1 - v * 0.16); } }
    const g = clamp(a / L), sag = Math.sin(g * Math.PI) * 0.1 * (1 - e);
    return [h[0] + u[0] * a + n[0] * o * 0.7, h[1] + u[1] * a + n[1] * o * 0.7 - sag, h[2] + (to[2] - h[2]) * g ** 1.5 - o * 0.95]; // 拖在后头的那截甩到人身后去
  };
};
/** 抽直以后来回弹的那几下 */
export const taut = (h: V3, to: V3, s: number, amp = 0.34): Rope => { const dx = to[0] - h[0], dy = to[1] - h[1], L = Math.hypot(dx, dy) || 1; return (f) => { const w = Math.sin(f * 11 - s * 34) * amp * f * (1 - 0.4 * f) * Math.exp(-s * 5) * clamp(s * 9) + Math.sin(f * Math.PI) * 0.16 * clamp(s * 1.6); return [h[0] + dx * f - (dy / L) * w, h[1] + dy * f + (dx / L) * w - 0.5 * f * f * clamp(s - 0.12) * 1.1, h[2] + (to[2] - h[2]) * f ** 1.5 * Math.exp(-s * 1.3)]; }; };
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 真的往远处（或者冲着镜头）抽过去：弯在 up 那一侧翻过来，一路跑到梢上。e 走到几成 */
export const hurl = (h: V3, to: V3, e: number, up: V3, r0 = 0.7): Rope => {
  const d: V3 = [to[0] - h[0], to[1] - h[1], to[2] - h[2]], L = Math.hypot(...d) || 1, u = unit(d), s_ = unit(cross(u, up)), n = cross(s_, u), D = L * e, r = r0 * (1 - e) ** 0.8 + 0.01, TH = 2.35, arc = TH * r, ex = Math.cos(TH), ox = Math.sin(TH);
  return (f) => { const s = f * L * 1.05; let a = s, o = 0; if (s > D) { const th = (s - D) / r; if (s < D + arc) { a = D + Math.sin(th) * r; o = r - Math.cos(th) * r; } else { const v = s - D - arc; a = D + ox * r + ex * v; o = r * (1 - ex) + ox * v; } } const w = 0.10 * Math.sin(s * 5 - e * 9) * (1 - e) * clamp(s * 2); return [h[0] + u[0] * a + n[0] * o + s_[0] * w, h[1] + u[1] * a + n[1] * o + s_[1] * w, h[2] + u[2] * a + n[2] * o + s_[2] * w]; };
};
/** 抽直以后弹着抖：一道波从柄上往梢上跑，越来越小 */
export const twang = (h: V3, to: V3, s: number, up: V3, amp = 0.3): Rope => { const d: V3 = [to[0] - h[0], to[1] - h[1], to[2] - h[2]], u = unit(d), x = unit(cross(u, up)), n = cross(x, u); return (f) => { const e = Math.exp(-s * 4.2), w = Math.sin(f * 13 - s * 38) * amp * Math.sin(f * 2.6) * e * clamp(s * 14), v = Math.cos(f * 9 - s * 30) * amp * 0.7 * f * e * clamp(s * 14), g = 0.9 * f * f * clamp(s - 0.10) ** 1.4; return [h[0] + d[0] * f + n[0] * w + x[0] * v, h[1] + d[1] * f + n[1] * w + x[1] * v - g, h[2] + d[2] * f + n[2] * w + x[2] * v]; }; };
/** 圈成一个环，把里头的东西锁住 */
const ring = (t: number, r: number, tilt = 0.9): Rope => (f) => { const an = 2.3 - f * TAU * 1.12 - t * 1.6; return [Math.cos(an) * r * (1 - f * 0.05), Math.sin(an) * r * Math.cos(tilt) + Math.cos(an) * 0.14 * r - 0.06, Math.sin(an) * r * Math.sin(tilt) * 0.8]; };

/** 鞭身：two 股拧在一起的电。hot 0…1 多猛 */
export function cord(b: Scene, R: Rope, o: { k: number; hot: number; size: number; len?: number; seed?: number; over?: boolean }) {
  const { t } = b, len = clamp(o.len ?? 1), P: V3[] = []; if (len < 0.03) return P;
  for (let i = 0; i < N; i++) P.push(R((i / (N - 1)) * len));
  const tick = Math.floor(t * (o.hot > 0.5 ? 26 : 13)), z = o.size, A: V3[] = [], B: V3[] = [], C: V3[] = [];
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), a = P[Math.max(0, i - 1)], c = P[Math.min(N - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, tw = f * 46 - t * 7, w = z * (0.032 - 0.014 * f) * (1 + o.hot * 0.5), j = (n: number, g: number) => (b.r(i * 7 + tick * 13 + n, 91) - 0.5) * z * g * (0.5 + o.hot) * Math.min(1, f * 9);
    const p = P[i], put = (d: number, dz: number): V3 => [p[0] + nx * d, p[1] + ny * d, p[2] + dz];
    A.push(put(Math.sin(tw) * w + j(1, 0.022), Math.cos(tw) * w)); B.push(put(-Math.sin(tw) * w + j(2, 0.03), -Math.cos(tw) * w)); C.push(put(Math.sin(tw * 0.43 + 1) * w * 2.3 + j(3, 0.05), 0));
  }
  // 后半圈绕到人背后去：暗一截
  const run = [0, 0.27, 0.55, 0.8].map((v) => ((t * (b.full ? 1.5 : 0.6) + v) % 1) * 1.2 - 0.1), beads = (f: number) => run.reduce((v, x) => v + Math.exp(-(((f - x) * 15) ** 2)), 0), deep = (f: number) => clamp(0.72 + P[Math.round(f * (N - 1))][2] * 0.75, 0.24, 1.35), tail = (f: number) => clamp((1 - f) * 14 + 0.35);
  b.band(P, { wide: (f) => z * (0.13 - f * 0.05) * (1 + o.hot * 0.4), mat: 0, k: o.k * (0.16 + 0.3 * o.hot), len: 5, fade: (f) => deep(f) * clamp(f * 8) * tail(f), over: o.over });
  b.web([{ p: A, k: 1.05 + o.hot * 0.5, w: z * 0.036, fade: (f) => deep(f) * (0.55 + beads(f)) * tail(f) }], { k: o.k, len: 1.5, over: o.over });
  b.web([{ p: B, k: 1.05 + o.hot * 0.5, w: z * 0.036, fade: (f) => deep(f) * (0.7 + 0.8 * beads(f)) * tail(f) }, { p: C, k: 0.42 + o.hot * 0.4, w: z * 0.024, fade: (f) => deep(f) * (0.3 + 0.7 * Math.sin(f * 31 + t * 5) ** 2) * tail(f) }], { k: o.k, a: GOLD, b: GOLD, w: PALE, len: 1.2, over: o.over });
  // 一截一截的节点：小星点，时不时岔出几根碎电
  const L: Line[] = [], every = o.hot > 0.5 ? 0.2 : 0.75, m = b.R < 60 ? 5 : 9;
  for (let i = 0; i < m; i++) {
    const f = (i + 0.6 + 0.3 * Math.sin(t * 0.6 + i * 2)) / m, p = P[Math.min(N - 1, Math.round(f * (N - 1)))], x = t / every + b.r(i, 92), c = Math.floor(x), s = (x - c) * every, id = (c * 11 + i * 37 + (o.seed || 0)) % 4096, v = s < 0.04 ? 0.5 : flash(s - 0.04, id), dp = deep(f);
    const e = spot(p); b.star(e[0], e[1], z * (0.055 + 0.07 * v) * dp, o.k * (0.6 + v * 1.4) * dp, PALE);
    if (v > 0.03) { const an = b.r(id, 93) * TAU, l = z * (0.16 + 0.3 * b.r(id, 94)) * (1 + o.hot * 0.9); L.push(...tree(b, p, [p[0] + Math.cos(an) * l, p[1] + Math.sin(an) * l, p[2]], id, { g: s / 0.04, k: v * dp, fork: 3, w: z * 0.03, amp: 0.3 })); }
  }
  b.web(L, { k: o.k, a: GOLD, b: GOLD, w: PALE, over: o.over });
  return P;
}
/** 柄：尾巴上的紫晶亮着 */
export function grip(b: Scene, h: V3, ang: number, z: number, k: number, hot = 0) {
  const s = z * 0.2, m = turn(0, Math.sin(b.t * 0.7) * 0.25, ang), c: V3 = [h[0] + Math.sin(ang) * s, h[1] - Math.cos(ang) * s, h[2]], g: V3 = [h[0] + Math.sin(ang) * s * 1.8, h[1] - Math.cos(ang) * s * 1.8, h[2]];
  b.prop('arm/grip', { size: s, m, at: c, k, halo: 0.5 + hot, rim: 0.8, em: 0.35 });
  const G = spot(g), H = spot(h); b.glow(G[0], G[1], z * 0.13, k * (0.7 + hot)).glow(H[0], H[1], z * 0.14, k * (0.4 + hot), GOLD);
}
/** 地上那一圈圈金色的电环 */
function floor(b: Scene, y: number, r: number, k: number, seed = 0) {
  if (k <= 0.02) return;
  const t = b.t, el = (R: number): V3[] => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.cos(a) * R, y + Math.sin(a) * R * 0.2, -Math.sin(a) * 0.12]; }), puls = (t * 0.5) % 1;
  b.web([{ p: el(r), k: 0.62, w: 0.026 }, { p: el(r * 0.72), k: 0.36, w: 0.02 }, { p: el(r * (0.72 + 0.6 * puls)), k: 0.6 * (1 - puls), w: 0.022 }], { k, a: GOLD, b: GOLD, w: PALE, len: 0.8 });
  const L: Line[] = []; for (let i = 0; i < 3; i++) { const T = 0.7, x = t / T + i * 0.37, c = Math.floor(x), s = (x - c) * T, id = (c * 5 + i * 41 + seed) % 4096, v = s < 0.05 ? 0.5 : flash(s - 0.05, id); if (v < 0.03) continue; const a = b.r(id, 95) * TAU, a2 = a + 0.6 + b.r(id, 96), at = (w: number): V3 => [Math.cos(w) * r, y + Math.sin(w) * r * 0.2, Math.sin(w) * -0.12]; L.push(...tree(b, at(a), at(a2), id, { g: s / 0.05, k: v * 0.8, fork: 2, w: 0.03, amp: 0.2 })); }
  b.web(L, { k, a: GOLD, b: GOLD, w: PALE });
}

/** 平时：柄浮在左上，鞭子绕着人慢慢盘下来 */
export function lashRest(b: Scene, k: number, at: V3, size: number) {
  const t = b.t, h: V3 = [at[0] - 0.6 * size, at[1] + (0.74 + Math.sin(t * 1.1) * 0.02) * size, at[2] + 0.15];
  cord(b, coil(t, h, 0.86 * size, 1.5 * size, 1.7, 1.5 * Math.sin(t * 0.42)), { k: k * 0.95, hot: 0.08, size, len: out(clamp(k)) });
  grip(b, h, 0.75 + Math.sin(t * 0.9) * 0.06, size, k);
  if (b.R > 44) floor(b, at[1] - 0.92 * size, 0.62 * size, k * 0.8);
}

/** 放招。c 蓄力 0→1（1 就是抽实的那一下），q 抽中以后 0→1 */
export function lash(b: Scene, c: number, q: number) {
  const t = b.t, low = -Math.min(1.25, b.down * 0.8), wide = Math.min(b.ex * 0.8, 1.5), home: V3 = [wide * 0.62, low, 0.5], hit: V3 = [-0.12, 0.16, 1.15];
  if (q < 0) {
    // 现形 → 绕场盘一大圈 → 往后一带，全场静一拍 → 往前一抽，弯一路跑到梢上
    const show = seg(c, 0.06, 0.2), big = io(seg(c, 0.2, 0.5)), pull = io(seg(c, 0.7, 0.86)), go = seg(c, 0.885, 1), h0: V3 = [-0.7 * wide, 0.95, 0.2], H = mix3(h0, [home[0] + 0.12 * (1 - go), home[1] - 0.06 * (1 - go), home[2]], pull);
    // 往后带：鞭子从柄上扬起来，越过头顶甩到左后方去
    const spun = coil(t, h0, 0.95 + 0.42 * big, 1.7 + 0.75 * big, 1.7 + big * 0.7, 0.8 * c + 1.8 * big), behind: Rope = (f) => [H[0] + 0.3 * Math.sin(f * 3) - f * f * wide * 1.5, H[1] + (b.up * 0.72 - low) * Math.sin(f * 1.95) + Math.sin(f * 14 - t * 9) * 0.05 * f, H[2] - f * 1.1];
    const R = go > 0 ? blend(behind, loop(H, hit, inn(go), -1), io(clamp(go * 1.5))) : blend(spun, behind, pull);
    cord(b, R, { k: show, hot: 0.1 + 0.18 * big + 0.6 * go, size: 1.1 + 0.25 * pull, len: out(seg(c, 0.1, 0.42)), over: go > 0 });
    grip(b, H, 0.75 - 0.95 * pull + 0.5 * go, 1.35, show, big * 0.6);
    floor(b, low + 0.04, 0.7 + 0.6 * big, show * (1 - go) * (1 - 0.6 * pull));
    b.bits({ n: 260, way: 'orbit', r: [0.7, 1.7], box: [0, 1, 0], w: 4.5, size: [0.006, 0.02], long: 1.6, tw: 0.7, br: 1.6 * show * (1 - pull), c: [GOLD, PALE, b.A], m: turn(1.2, 0, 0.2) });
    // 静的那一拍：周围的光往鞭梢上收
    if (pull > 0) { const p = R(1), e = spot(p); b.bits({ n: 420, way: 'gather', at: p, life: 0.5, r: [0.6, 1.8], w: 2, drag: 2, size: [0.006, 0.02], long: 2, br: 2 * pull, c: [PALE, GOLD, b.A] }).star(e[0], e[1], 0.12 + 0.2 * go, 1.6 * pull, PALE); }
    b.post.light *= 1 - 0.4 * hump(c, 0.76, 0.88, 0.99);
    return;
  }
  const s = b.s, gone = seg(q, 0.56, 0.72); if (gone >= 1) return;
  const D = b.dur, a = 0.2, crack2 = 0.34, close = 0.5, s2 = (q - crack2) * D, hit2: V3 = [-wide * 0.55, 0.75, 0.9], H2: V3 = [wide * 0.75, 0.1, 0.4];
  let R: Rope, H = home, hot = 0.5;
  if (q < a) { R = taut(home, hit, s); hot = 0.35 + 0.65 * Math.exp(-s * 5); H = home; }
  else if (q < crack2) { const e = seg(q, a, crack2); H = mix3(home, H2, io(clamp(e * 2.2))); R = blend(taut(home, hit, s), loop(H, hit2, inn(seg(e, 0.28, 1)), 1, 0.7), io(clamp(e * 3))); hot = 0.4 + 0.6 * e; }
  else { const e = io(seg(q, crack2 + 0.035, close)); H = mix3(H2, [wide * 0.9, -0.15, 0.4], e); R = blend(taut(H2, hit2, Math.max(0, s2), 0.26), ring(t, 1.18 - 0.2 * back(seg(q, close - 0.05, close + 0.03))), e); hot = 0.4 + 0.6 * Math.max(Math.exp(-Math.max(0, s2) * 6), seg(q, close - 0.06, close)) ; }
  cord(b, R, { k: 1 - gone, hot, size: 1.35, over: true, seed: 5 });
  grip(b, H, 0.35, 1.35, (1 - gone) * (1 - seg(q, crack2 + 0.03, close)), hot * 0.6);
  pop(b, hit, s, 1, 700); if (s2 > 0) pop(b, hit2, s2, 0.8, 760);
  // 环一合上，回路通了：整圈一起炸
  const s3 = (q - close) * D; if (s3 > 0) { b.wave(seg(s3, 0, 0.5), 3.4, { w: 0.08, push: 0.05, k: clamp(s3 * 9) }).spray(s3, { n: 700, v: 5.2, grav: 1, life: 1, size: 0.8, c: [PALE, GOLD, b.A], seed: 31 }); b.post.flash = Math.max(b.post.flash, 0.5 * Math.exp(-s3 * 18)); }
  floor(b, low + 0.04, 0.7 + 1.1 * out(seg(q, 0, 0.3)), (1 - gone) * 0.9, 7);
}
/** 鞭梢炸响：一圈气浪、一团碎电 */
function pop(b: Scene, p: V3, s: number, k: number, id: number) {
  if (s > 0.9) return;
  const L: Line[] = [], v = s < 0.035 ? 0.7 : flash(s - 0.035, id);
  for (let i = 0; i < 9 && v > 0.02; i++) { const an = (i / 9) * TAU + b.r(id + i, 97) * 0.6, l = (0.5 + 0.9 * b.r(id + i, 98)) * (0.6 + 0.4 * k); L.push(...tree(b, p, [p[0] + Math.cos(an) * l, p[1] + Math.sin(an) * l, p[2] * 0.6], id + i, { g: s / 0.035, k: v, fork: 4, w: 0.05, amp: 0.2 })); }
  b.web(L.filter((_, i) => i % 2), { k, over: true }).web(L.filter((_, i) => !(i % 2)), { k, a: GOLD, b: GOLD, w: PALE, over: true });
  const [x, y] = spot(p), at: [number, number] = [x, y], r = seg(s, 0, 0.34);
  b.wave(0.12 + 0.88 * r, 2.4 * k, { at, w: 0.05, k: 1.1 * k * clamp(s * 14), push: 0.045 * k }).star(x, y, 0.5 * k, 2.2 * Math.exp(-s * 13), PALE).glow(x, y, 0.9 * k, 0.6 * Math.exp(-s * 9), GOLD);
  b.spray(s, { at: p, n: 620, v: 5.6, grav: 1.6, life: 0.8, size: 0.8, c: [PALE, GOLD, b.A], seed: id });
}
