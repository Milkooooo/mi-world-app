// 冰：笃、笃、笃——三枚从你背后飞进去，把页面钉死；霜花一枝一枝从钉子上长出来，页面冻进一层厚冰里。安静。第四枚打在正中，冰整个崩开——大块小块带着各自那一片页面停在半空，她让时间停了，你从冰块中间慢慢走过去。然后倒带：碎冰一块块往回飞，咔咔咔拼上，只差一块；最后那块转正了，像插卡带一样推进去。冰口子自己长好，呼一口气，霜全吹跑
import type { Scene, V3 } from '../scene';
import type { Part } from '../lab';
import { cloud } from '../stage';
import { refit } from './brew';
import { cluster, type Ice } from './ice'; import { berg, slab, rod, chip, shatter, type Berg, type Shard, type Hull } from './berg';
import { stare, fly, gaze, track } from './fly'; import { flake } from './flake'; import { flare } from './flare'; import { rings } from './rings';
import { under, sg, sm, mx, hash, Skin, thru, unit, held, glint, hit, spinM, type P2 } from './sheet';
export const DUR = 8.8;
const NAIL: [P2, number][] = [[[-0.42, -1.18], 0.52], [[0.70, 0.30], 0.80], [[-0.34, 1.98], 1.02]], C: P2 = [0.10, -0.06], HIT = 1.72, GO = 3.12, END = 4.18, L2 = 5.02, PULL = 5.44, TH = 0.17;
let bits: Shard[] | null = null; const CH: Hull[] = []; refit(() => { bits = null; CH.length = 0; });
/* ---- 头一枚：从你耳朵边飞过去，时间忽然停了。雪全悬在半空，它慢慢地、慢慢地往前，把挡在路上的一整片雪花从正中间劈开；然后时间续上，笃 ---- */
const LATER = 2.10, FREEZE = 0.60, SNAP = 2.42, SA: V3 = [0.34, -2.80, 1.30], SN: V3 = [-0.42, -1.18, 0], SD: V3 = [SN[0] - SA[0], SN[1] - SA[1], SN[2] - SA[2]], onPath = (u: number): V3 => [SA[0] + SD[0] * u, SA[1] + SD[1] * u, SA[2] + SD[2] * u], FU = 0.50;
const go = (q: number) => (q < FREEZE ? mx(-1.2, 0.20, 1 - (1 - sg(q, 0.40, FREEZE)) ** 2) : q < SNAP ? 0.20 + 0.40 * sg(q, FREEZE, SNAP) ** 1.15 : mx(0.60, 1, sg(q, SNAP, SNAP + 0.18) ** 1.6));
/** 人在哪儿、看着哪儿 */
const WALK = [[0.10, 0, 0, 2.25, 0, 0.001, 0, 0], [0.62, 1.02, -3.05, 1.25, 0.10, -2.10, 0.82, 7], [1.30, 1.02, -2.62, 1.02, 0.06, -2.10, 0.76, 3], [1.95, 0.80, -2.36, 0.80, 0.02, -2.02, 0.68, -3], [2.40, 0.62, -2.44, 0.66, -0.06, -1.90, 0.56, -6], [2.62, 0.16, -2.10, 0.42, -0.34, -1.10, 0.10, -4], [2.90, 0.06, -1.15, 0.30, 0.10, 0.60, 0.12, 2], [3.18, 0.04, -0.15, 0.40, 0.00, 1.50, 0.12, 0], [3.44, 0.02, -0.30, 1.35, 0.00, 0.40, 0.0, 0], [3.74, 0, 0, 2.25, 0, 0.001, 0, 0]];
const FLAKES = Array.from({ length: 22 }, (_, i) => { const r = (j: number) => hash(i, 900 + j); return { p: [mx(-1.5, 1.6, r(1)), mx(-2.6, 1.2, r(2) ** 0.8), mx(0.25, 1.5, r(3))] as V3, n: unit([r(4) - 0.5, r(5) - 0.5, 0.3 + r(6)]), r: 0.05 + 0.09 * r(7), a: r(8) * 6, i }; });
/** 碎开以后人往哪儿走：从正面走进冰块中间，再退出来 */
const STROLL = [[HIT, 0, 0, 2.25, 0, 0.001, 0, 0], [HIT + 0.30, 0.10, -0.10, 2.05, 0, 0.02, 0, 2], [HIT + 0.85, 0.50, -0.42, 1.52, -0.10, 0.16, 0.05, 6], [GO + 0.05, 0.66, -0.36, 1.40, -0.12, 0.20, 0.05, 6], [END - 0.10, 0.12, -0.05, 2.12, 0, 0.02, 0, 1], [END + 0.22, 0, 0, 2.25, 0, 0.001, 0, 0]];
export function kunai(b: Scene, q: number) {
  { const u = q - LATER; b.post.trail = q > 0.38 && q < 0.62 ? 0.55 : NAIL.some(([, t]) => u > t - 0.14 && u < t + 0.03) || (u > HIT - 0.01 && u < HIT + 0.16) ? 0.45 : 0; }
  const s = q - LATER, intro = q < 3.74, cam0 = q < 3.74 ? track(q, WALK) : s > HIT && s < END + 0.22 ? track(s, STROLL) : null, shot = hit(q, SNAP + 0.19, 10);
  b.ink(196, 208, 60); b.key = [1.0, 1.06, 1.12]; b.edge = [0.42, 0.72, 1.15];
  const ex = b.ex * 1.32, up = b.up * 1.22, dn = -b.down * 1.22, sx = b.ex * 1.06, su = b.up * 1.03, sd = -b.down * 1.04;
  bits ||= shatter(C, sx, su, sd, TH, 3).sort((a, c) => a.r - c.r); const LAST = bits.reduce((m, q, i) => { const f = (q: Shard) => (q.area > 0.07 && q.area < 0.30 && q.r < 0.95 && q.r > 0.15 ? q.fat : 0); return f(q) > f(bits![m]) ? i : m; }, 0), big = bits[LAST];
  const taps = NAIL.reduce((a, [, t]) => a + hit(s, t, 15), 0), x = s - HIT, tau = x < 0 ? 0 : (1 - Math.exp(-x * 9)) + 0.05 * x, broke = s >= HIT && s < L2 + 0.55;
  /** 第几块什么时候归位：远的先回，挨着中间的最后 */
  const home = (i: number) => mx(END, GO + 0.42, Math.min(1, bits![i].r / 2.4)) - 0.10 * hash(i, 21), back = (i: number) => { const t = home(i), u = sg(s, t - 0.52 - 0.16 * hash(i, 22), t); return u * u * u * (u * (u * 6 - 15) + 10); };
  const click = broke ? bits.reduce((a, q, i) => a + q.area * hit(s, home(i), 26), 0) : 0, clunk = hit(s, L2, 10);
  if (cam0) { const f = 0.010 * shot, g = 0.05 * hit(s, HIT, 8) * (s > HIT ? 1 : 0); const at: V3 = [cam0[0] + f * Math.sin(q * 150) + g * Math.sin(q * 131), cam0[1] + g * Math.cos(q * 117), cam0[2] + f * Math.cos(q * 170) + 0.05 * click], to: V3 = [cam0[3], cam0[4], cam0[5]]; if (q < 3.74) fly(b, gaze(at, to, { roll: cam0[6], cam: 2.25 })); else stare(b, at, to, { roll: cam0[6], cam: 2.25 }); } else b.look({ wide: 1.42, pitch: 0.024 * taps, z: 0.03 * taps + 0.05 * clunk, y: -0.03 * clunk });
  const skin = new Skin(b), whole = s < HIT || s >= L2 + 0.42; if (whole) under(skin, ex, up, dn, -0.012);
  /** 某一块现在在哪儿、转成什么样 */
  const pose = (i: number): { at: V3; m: Float32Array } => { const q = bits![i], h = (n: number) => hash(i, 30 + n) - 0.5, dx = q.c[0] - C[0], dy = q.c[1] - C[1], r = q.r || 0.01, nr = Math.exp(-((r / 0.95) ** 2)), T = tau * (1 - back(i)), small = 1 / (1 + q.area * 9), v = (0.10 + 0.62 * nr) * (0.6 + 0.8 * small);
    if (i === LAST && s > GO) { const u = sm(s, GO + 0.1, END + 0.1), e = sg(s, L2 - 0.30, L2) ** 3, p0 = [q.c[0] + dx / r * v + 0.3 * h(2), q.c[1] + dy / r * v + 0.4 * h(3)], sp = mx(1, 0, sm(s, END - 0.2, L2 - 0.34)); return { at: [mx(p0[0], q.c[0], u), mx(p0[1], q.c[1], u) + 0.02 * Math.sin(s * 3) * (1 - e), mx(mx(0.9, 0.62, u), 0, e)], m: spinM([0.5, 0.8, 0.25], 2.6 * sp) }; }
    const at: V3 = [q.c[0] + (dx / r * v + h(2) * 0.42) * T, q.c[1] + (dy / r * v + h(3) * 0.42) * T, (0.42 * nr + 1.25 * h(4) * (0.4 + small) - 0.12) * T]; return { at, m: spinM([-dy / r + h(6) * 1.4, dx / r + h(7) * 1.4, h(8) * 1.6], -(0.12 + 1.5 * nr * small + 1.1 * Math.abs(h(5)) * (0.3 + small)) * T * (1 + 0.10 * x)) }; };
  const parts: Part[] = []; for (const [i, [p, t]] of NAIL.entries()) { const q0_ = s + LATER, f = sg(s, t - 0.13, t), g = sm(s, PULL + i * 0.06, PULL + 0.16 + i * 0.06); if (s < t - 0.13 || g >= 1 || (i === 0 && q0_ < SNAP + 0.18)) continue; const d = unit([p[0] * 0.42 - 0.04, 0.40 + 0.10 * p[1], -0.88]), L = mx(-5.6, 0.16, f) - 4.6 * g * g, tw = 0.05 * Math.sin((s - t) * 80) * hit(s, t, 9); let P: V3 = [p[0] + d[0] * L + tw, p[1] + d[1] * L, d[2] * L], D: V3 = d, U: V3 = [Math.cos(0.7 + i), Math.sin(0.7 + i), 0];
    if (broke) { let j = 0, bd = 9; bits.forEach((c, k) => { const e = Math.hypot(c.c[0] - p[0], c.c[1] - p[1]); if (e < bd) { bd = e; j = k; } }); const { at, m } = pose(j), o = [P[0] - bits[j].c[0], P[1] - bits[j].c[1], P[2]], R = (v: number[]): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]], w = R(o); P = [at[0] + w[0], at[1] + w[1], at[2] + w[2]]; D = R(d); U = R(U); }
    parts.push(held('kunai', P, D, U, 0.66)); }
  if (q > 0.40 && q < SNAP + 0.18) { const a = 0.7 + 1.1 * sg(q, FREEZE, SNAP) + (q > SNAP ? (q - SNAP) * 14 : 0); parts.push(held('kunai', onPath(go(q)), unit(SD), [Math.cos(a), Math.sin(a), 0.2], 0.46)); }
  { const f = sg(s, HIT - 0.12, HIT + 0.10); if (f > 0 && f < 1) { const d = unit([0, 0.12, -0.99]); parts.push(held('kunai', [C[0], C[1] + mx(5.6, -4, f) * 0.12, mx(5.6, -4, f)], d, [1, 0.3, 0], 0.9)); } }
  thru(b, { skin, parts, kind: 3, back: [0.42, 0.66, 0.84], inner: 2, innerK: 1.0, frost: 0, hot: [0.45, 0.80, 1], heat: 0.5, gloss: 1, shade: 0.6, light: [-0.45, 0.6, 1.1], opt: { spin: 0.7 + s * 0.2, key: [1.1, 1.16, 1.25], light: [-0.9, 2.4, 2.8] }, air: { ao: 0.85, aoR: 0.2, fog: 0.05, fogAt: 2.2, fogC: [0.10, 0.17, 0.22], focus: intro ? mx(1.05, 1.5, sm(q, SNAP, 2.8)) : 2.1, soft: q > 0.4 && q < 3.3 ? 1.8 : 0, softMax: 9, near: 0.7 } });
  // 冻上：冰从三枚钉子往外漫，霜花跟着一枝枝长
  const thaw = sm(s, PULL + 0.10, DUR - LATER - 0.45), grown = 0.06 + 0.46 * sm(s, 0.60, HIT) , melt = 1 - thaw;
  if (whole && s > 0.52 && melt > 0.002) slab(b, { gate: s < HIT ? NAIL.map(([p, t]) => [p[0], p[1], s > t ? 2.9 * (1 - Math.exp(-(s - t) * 1.35)) : 0] as [number, number, number]) : [[big.c[0], big.c[1], 6 ]], frost: s < HIT ? grown : 0.52 * melt + 0.0 - 0.1 * thaw, th: TH, k: s < HIT ? 1 : melt, ex: sx, up: su, dn: sd });
  // 碎冰：每一块都是真的一块冰，里头封着它那一片页面
  if (broke) { const L: Berg[] = bits.map((q, i) => ({ h: q.h, ...pose(i), seed: q.i + 1, page: q.c, milk: 0.30, root: -TH * 0.80, frost: 1 }));
    for (let i = 0; i < 120; i++) { const r = (j: number) => hash(i, 640 + j); CH[i % 30] ||= chip(i % 30 + 1, 0.35 + 0.4 * hash(i, 5)); const a = r(1) * 6.2832, v = 0.3 + 1.9 * r(2), u = 1 - sm(s, GO + 0.7 * r(5), GO + 0.6 + 0.6 * r(5)), T = tau * u; if (u <= 0) continue; const z = (1.5 * r(3) - 0.35) * T; L.push({ h: CH[i % 30], at: [C[0] + Math.cos(a) * v * T, C[1] + Math.sin(a) * v * T * 1.5, z], m: spinM(unit([r(6) - 0.5, r(7) - 0.5, r(8) - 0.5]), 9 * r(9) + 2.5 * T), s: (0.012 + 0.050 * r(4) ** 2.2) * Math.min(1, u * 3), seed: i + 60, milk: 0.25, root: 0 }); }
    berg(b, L.filter((q) => b.cam - (b.E(q.at) as V3)[2] > 0.30), { layers: 4, frost: grown }); }
  if (s > L2 && s < L2 + 0.42) slab(b, { gate: [[big.c[0], big.c[1], 4.6 * sg(s, L2 + 0.02, L2 + 0.42)]], frost: 0.52, th: TH, k: 1, ex: sx, up: su, dn: sd });
  if (q < 3.7) { const L: Ice[] = [], slow = q < FREEZE ? q : FREEZE + 0.05 * (q - FREEZE), u = go(q), past = Math.max(0, u - FU), blow = sg(q, SNAP, SNAP + 0.5), show = sm(q, 0.05, 0.4) * (1 - sm(q, 3.1, 3.5));
    // 半空里停着的雪；时间续上以后被带起来的风卷走
    for (const f of FLAKES) L.push(...flake([f.p[0] + 0.5 * blow * (f.p[0] > 0 ? 1 : -1), f.p[1] + 0.8 * blow, f.p[2] + 0.5 - 0.9 * slow - 0.25 * blow], f.n, f.r * show, f.a + slow * 2 + blow * 5, 40 + f.i, { fine: 2, thick: 1.25 }));
    // 挡在路上的那一片
    const c = onPath(FU), sz = 0.36 * sm(q, 0.45, 0.62) * (1 - sm(q, SNAP + 0.1, SNAP + 0.35)); if (sz > 0.01) L.push(...flake(c, SD, sz, 0.10, 7, { fine: 6, cut: past > 0 ? 0.020 + 0.55 * past + 1.6 * blow : 0, tw: 1.6 * past + 3 * blow }));
    // 笃完以后，冰贴着地往前窜，两边一根根立起来：高高低低、有粗有细，根上发白、尖上透亮
    const Z: Berg[] = []; for (let i = 0; i < 90; i++) { const r = (j: number) => hash(i, 940 + j), y = mx(-1.05, 1.95, i / 89), sd = i % 2 ? 1 : -1, x = 0.03 + sd * (0.20 + 0.62 * r(1) ** 1.3), a = q - (SNAP + 0.18 + (y + 1.05) * 0.12 + 0.05 * r(2)); if (a <= 0) continue; const g = (1 - Math.exp(-a * 13)) * (1 + 0.12 * Math.exp(-a * 9) * Math.sin(a * 45)) * (1 - sm(q, 3.30, 3.62)); Z.push(rod({ p: [x, y, -0.02], d: [sd * (0.12 + 0.55 * r(3)), 0.45 * (r(4) - 0.35), 1], l: (0.10 + 0.52 * r(5) ** 2.2) * g, r: (0.020 + 0.070 * r(6) ** 1.8) * Math.min(1, a * 9) * Math.min(1, g * 2), seed: i + 1200 }, 0.75, 0.35)); }
    berg(b, [...L.map((q) => rod(q, 0, 0.12)), ...Z], { layers: 3 });
    // 冻在半空的雪粉，一粒粒不动
    const gust = 4 * blow * (1 - blow), Lw: any[] = []; for (let i = 0; i < 300; i++) { const r = (j: number) => hash(i, 970 + j), p: V3 = [mx(-1.8, 1.8, r(1)), mx(-2.9, 2.2, r(2)) + 0.6 * blow, 0.05 + 1.5 * r(3) - 0.3 * slow], e = b.E(p); if (b.cam - e[2] < 0.12) continue; const v = b.see(p), l = 0.0042 * Math.min(4, v[2]); Lw.push({ p: [[v[0] - l, v[1], 0], [v[0] + 0.05 * gust * v[2], v[1] + 0.035 * gust * v[2], 0], [v[0] + l + 0.10 * gust * v[2], v[1] + 0.07 * gust * v[2], 0]], w: 0.0055 * Math.min(4, v[2]), k: show * (0.9 + 1.2 * r(4)) * (1 - 0.6 * gust), fade: (f: number) => Math.sin(f * 3.14) }); } if (Lw.length) b.glass(() => { b.web(Lw, { a: [0.55, 0.80, 1], b: [0.75, 0.92, 1], w: [1, 1, 1], over: true }); });
    // 时间停住的那一下：一圈冷气从刃尖荡开
    const e = q - FREEZE; if (e > 0 && e < 0.9) { const k = (1 - e / 0.9) ** 2; rings(b, [{ at: onPath(0.20), n: SD, r: 0.1 + 2.2 * (1 - Math.exp(-e * 3)), w: 0.014, c: [0.35 * k, 0.62 * k, 0.9 * k] }]); }
    const tp = b.see(onPath(u)), near = Math.exp(-(((u - FU) / 0.018) ** 2)); if (q > 0.45 && q < SNAP + 0.18) flare(b, tp, 0.18 + 0.25 * near, 0.30 + 0.9 * near, { c: [0.55, 0.85, 1.1], rot: 1.32, len: 0.9, bar: 0.9 * near }); }
  // 钉子根上那一簇冰
  if (s < HIT || s > L2 + 0.42) { const L: Berg[] = [], gone = (i: number) => 1 - sm(s, PULL + 0.05 * (i % 5), PULL + 0.42 + 0.05 * (i % 5)); NAIL.forEach(([p, t], n) => { if (s < t) return; L.push(...cluster([p[0], p[1], 0], 26, 0.50, (i) => { const a = s - t - 0.02 - 0.030 * i; return a < 0 ? 0 : (1 - Math.exp(-a * 11)) * (1 + 0.10 * Math.exp(-a * 9) * Math.sin(a * 40)) * gone(i); }, n + 1).map((q) => rod(q, 0.8, 0.35))); }); berg(b, L, { layers: 2 }); }
  NAIL.forEach(([p, t], i) => { glint(b, [p[0], p[1], 0.3], s, t + 0.02, 0.55, 0.035, [0.88, 0.96, 1]); if (s > t && s < t + 0.7) b.bits({ n: 50, age: s - t, life: 0.65, at: [p[0], p[1], 0.05], v: [0.4, 2.4], dir: [0, 0.4, 0.8], cone: 0.8, grav: 3, drag: 1.4, size: [0.004, 0.014], long: 0.8, br: 1.5, seed: i, over: true, c: [[1, 1, 1], [0.7, 0.9, 1], [0.45, 0.75, 1]], fixed: true } as any); });
  glint(b, [C[0], C[1], 0.05], s, HIT - 0.16, 0.5, 0.05, [0.9, 0.97, 1]); glint(b, [big.c[0], big.c[1], 0.1], s, L2 + 0.02, 0.8, 0.06, [0.92, 0.98, 1]);
  if (s > HIT && s < END) b.bits({ n: 260, age: 0.02 + 0.30 * tau * (1 - sm(s, GO, END)), life: 1.5, at: [C[0], C[1], 0.1], v: [0.6, 5.5], dir: [0, 0, 1.0], cone: 0.9, grav: 0, drag: 1.5, size: [0.003, 0.010], long: 0.3, br: 1.2, tw: 0.6, seed: 9, over: true, c: [[1, 1, 1], [0.7, 0.9, 1], [0.45, 0.75, 1]] } as any);
  // 呼的一口气：把霜粉吹走
  const w = s - PULL - 0.06; if (w > 0) { cloud(b, w, { at: [-0.5, -0.2, 0.4], n: 6, wide: 0.5, v: 0.9, size: 0.55, life: 0.9, k: 0.30, seed: 4, ash: [0.75, 0.88, 1.0], sun: [1, 1.05, 1.1] }); b.bits({ n: 220, age: w, life: 1.0, at: [-0.9, -0.2, 0.15], v: [1.5, 5], dir: [1.6, 0.25, 0.4], cone: 0.5, grav: 0.4, drag: 1.4, size: [0.003, 0.012], long: 1.4, br: 1.3, tw: 0.4, seed: 14, over: true, c: [[1, 1, 1], [0.8, 0.94, 1], [0.6, 0.85, 1]] } as any); }
  b.post.flash = Math.max(b.post.flash, 0.30 * hit(s, HIT, 24)); b.post.bloom = 0.5; b.post.dim = 1; b.post.chroma = 0.006 * hit(s, HIT, 8);
}
