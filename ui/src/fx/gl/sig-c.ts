// 专属大招（三）：踩点、真空、疯长。
import { back, inn, io, out, TAU } from '../kit';
import { downy, plumage, wolf } from './fur';
import type { Tuft } from './page';
import { clamp, CORD, hump, RATIO, seg, turn, type Box, type Line, type Scene, type Slab, type V3 } from './scene';
import { edgeAt, frames, mid, stand, trail, type Play } from './sig-kit';
import { armName, type Arm } from './wield';

const lerp = (a: V3, c: V3, k: number): V3 => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
/** 一条顺着几个点走的弯路，均匀取样 */
function way(P: [number, number][], n: number): [number, number][] {
  const O: [number, number][] = [], m = P.length - 1, at = (i: number) => P[clamp(i, 0, m) | 0];
  for (let i = 0; i <= m * 24; i++) { const f = i / 24, j = Math.min(m - 1, Math.floor(f)), u = f - j, a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2), h = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); O.push([h(0), h(1)]); }
  const L = [0]; for (let i = 1; i < O.length; i++) L.push(L[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]));
  const R: [number, number][] = []; let j = 0; for (let i = 0; i <= n; i++) { const w = (L[L.length - 1] * i) / n; while (j < L.length - 2 && L[j + 1] < w) j++; const u = (w - L[j]) / Math.max(1e-3, L[j + 1] - L[j]); R.push([O[j][0] + (O[j + 1][0] - O[j][0]) * u, O[j][1] + (O[j + 1][1] - O[j][1]) * u]); }
  return R;
}

/* ================= 踩点：地面跟着 TA 的拍子裂开 ================= */
const SOIL: V3 = [0.93, 0.66, 0.24];
const SAND: V3 = [1, 0.86, 0.52];
/** 应力线：像音浪，平时几乎是平的，一踩就从中间鼓起来 */
export const hum = (f: number, t: number, e: number) => Math.sin(f * Math.PI) * e * (0.055 * Math.sin(f * 44 - t * 21) + 0.05 * Math.sin(f * 71 + t * 15) * Math.sin(f * 9 + t * 3) + 0.03 * Math.sin(f * 127 - t * 33)) + 0.004 * Math.sin(f * 30 + t * 2);
/** 砖一块块落回去的拍子。平时六拍；你在屏幕上敲过节奏，就按你的来 */
export const falls = (beat?: number[]) => (beat && beat.length > 2 ? beat.slice(0, 8).map((v) => 0.635 + 0.205 * v) : [0.635, 0.676, 0.717, 0.758, 0.799, 0.84]);
export const stomp: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), arm = armName((x.arm || { kind: 'disc' }) as Arm), all = frames(b.plan, { max: 18 }).filter((q) => q[2] > 30 && q[3] > 16), n = all.length, t = b.t, F = falls(b.beat), kick = 0.9, T = [0.05, 0.13, 0.2, ...F, kick], pow = [1, 1.25, 0.7, ...F.map(() => 0.42), 0.3];
    const pulse = T.reduce((v, h, i) => v + (p > h ? Math.exp(-(p - h) * D * 7) * pow[i] : 0), 0), hand: V3 = [S.x + 0.5, S.y - 0.5, 0.5], floor = b.on(0, b.h - 4)[1], X0 = b.on(-30, 0)[0], X1 = b.on(b.w + 60, 0)[0];
    // 每踩一脚，一道波从页底推上去，每一行字跟着跳一下
    const live = T.map((h, i) => ({ a: (p - h) * D, k: pow[i] })).filter((w) => w.a > 0 && w.a < 0.6).slice(-2), wv = (w?: { a: number; k: number }) => (w ? [-50 + (b.h + 160) * out(w.a / 0.6), -17 * w.k * (1 - w.a / 0.6)] : [0, 0]);
    b.sheet('stomp', [...wv(live[1] || live[0]), ...(live[1] ? wv(live[0]) : [0, 0])]);
    b.amb = 1 - 0.34 * seg(p, 0.02, 0.2) * (1 - seg(p, 0.84, 0.95));
    // 底边一条应力线，像音浪一样一拍一拍地亮
    const E: V3[] = []; for (let i = 0; i <= 120; i++) { const f = i / 120; E.push([X0 + (X1 - X0) * f, floor + 0.09 + hum(f, t, pulse), 0]); }
    b.web([{ p: E, k: (0.3 + 0.9 * Math.min(1.2, pulse)) * seg(p, 0.02, 0.05) * (1 - seg(p, 0.94, 0.99)), w: 0.05 }], { a: SOIL, b: SOIL, w: SAND });
    T.forEach((h, i) => { const s = (p - h) * D; if (s < 0 || s > 1.3 || i === T.length - 1) return; b.bits({ n: Math.round(150 * pow[i]) + 40, age: s, life: 1.1, at: [0, floor + 0.02, 0.1], box: [b.ex, 0.02, 0.2], dir: [0, 1, 0.3], cone: 0.5, v: [0.3, 2.4 * pow[i] + 0.6], drag: 1.6, grav: 4.5, size: [0.006, 0.022], br: 1.1, c: [[1, 0.88, 0.6], SOIL, [0.5, 0.34, 0.14]], seed: i * 7 }); if (i < 3) b.bits({ n: 14, age: s, life: 1.2, at: [0, floor, 0.1], box: [b.ex * 0.9, 0.02, 0.2], dir: [0, 1, 0.4], cone: 0.4, v: [0.8, 2.6 * pow[i]], drag: 0.8, grav: 5, spr: 'rock', solid: true, size: [0.018, 0.05], spin: 6, flip: 5, br: 1, c: [[0.5, 0.44, 0.38], [0.36, 0.31, 0.27], [0.24, 0.2, 0.18]], seed: i * 9 }); });

    // 刀盘：抡圆了甩出去，沿着页底一路滚过去，最后一收链子弹回手里
    const pos = (q: number): V3 => { const spin = seg(q, 0.075, 0.17), a = spin * spin * 11 - 0.8; if (q < 0.17) return [hand[0] + Math.cos(a) * 0.62 * spin - 0.1, hand[1] + Math.sin(a) * 0.5 * spin, 0.5 + 0.2 * Math.sin(a)]; const c0: V3 = [hand[0] + Math.cos(10.2) * 0.62 - 0.1, hand[1] + Math.sin(10.2) * 0.5, 0.5], A: V3 = [X0 + 0.1, floor + 0.34, 0.35], B: V3 = [X1 + 0.35, floor + 0.34, 0.35]; if (q < 0.2) return lerp(c0, A, inn(seg(q, 0.17, 0.2))); if (q < 0.585) return lerp(A, B, seg(q, 0.2, 0.345)); const r = seg(q, 0.585, 0.622), o = lerp(B, hand, io(r)); o[1] += Math.sin(r * Math.PI) * 0.55; return o; };
    const show = seg(p, 0.06, 0.1), gone = seg(p, 0.68, 0.76), at = pos(p), z = 0.44, on = show > 0 && gone < 1, fast = (p > 0.1 && p < 0.35) || (p > 0.585 && p < 0.625), rot = (q: number) => turn(0.3, 0.12, -q * D * (fast ? 15 : 2.4));
    if (on) {
      b.prop(arm, { size: z, m: rot(p), at, k: 1, dis: Math.max(1 - show, gone), halo: 0.22, rim: 0.7, em: 0.12, sweep: -0.2 + 1.5 * seg(p, 0.07, 0.13), flash: 0.6 * hump(p, 0.62, 0.626, 0.66), ghosts: fast ? Array.from({ length: 6 }, (_, i) => ({ m: rot(p - (i + 1) * 0.004), at: pos(Math.max(0.08, p - (i + 1) * 0.004)), k: 0.26 * (1 - i / 6) })) : undefined });
      const d = Math.hypot(at[0] - hand[0], at[1] - hand[1]), sag = (p > 0.2 && p < 0.35 ? 0.02 : 0.12) * Math.min(1.2, d), C: V3[] = []; if (d > 0.12) { for (let i = 0; i <= 22; i++) { const f = i / 22, w = Math.sin(f * Math.PI); C.push([hand[0] + (at[0] - hand[0]) * f, hand[1] + (at[1] - hand[1]) * f - w * sag + w * 0.02 * Math.sin(t * 40 + f * 20) * +fast, hand[2] + (at[2] - hand[2]) * f]); } b.band(C, { wide: () => 0.03, mat: 7, k: show * (1 - gone), len: d * 5 }); }
      if (p > 0.2 && p < 0.35) { b.bits({ n: 90, at: [at[0], floor + 0.02, 0.3], life: 0.5, dir: [-1, 0.9, 0.2], cone: 0.4, v: [1, 5], drag: 2, grav: 4, size: [0.005, 0.018], long: 1.8, br: 2.2, c: [[1, 0.95, 0.8], [1, 0.74, 0.3], [0.9, 0.45, 0.12]], seed: 3 }).glow(at[0], floor + 0.05, 0.4, 0.9, SOIL).star(at[0], floor + 0.02, 0.2, 1.4, [1, 0.94, 0.8]); }
    }

    // 框像地砖一样一块块翘起来；砖底下是黑的
    const M: Slab[] = [], pits: Slab[] = [], big = all.reduce((m, q, i) => (q[2] * q[3] > (all[m]?.[2] ?? 0) * (all[m]?.[3] ?? 0) ? i : m), 0), lastI = big;
    const R: Line[] = [];
    all.forEach((q, i) => {
      const c = mid(q), t0 = 0.205 + 0.115 * clamp(c[0] / b.w) + 0.05 * clamp(1 - c[1] / b.h), g = Math.min(F.length - 2, Math.floor((i / Math.max(1, n)) * (F.length - 1))), dn = i === lastI ? F[F.length - 1] : F[g], e0 = back(seg(p, t0, t0 + 0.05)), e1 = 1 - inn(seg(p, dn - 0.04, dn)), e = e0 * e1 + 0.05 * hump(p, dn, dn + 0.007, dn + 0.018), r = (j: number) => b.r(i, 91 + j) - 0.5; if (p < t0) return;
      const crook = i === lastI ? seg(p, dn - 0.02, dn) * (1 - back(seg(p, kick, kick + 0.012))) : 0; if (e < 0.004 && crook < 0.004) return;
      const wide = clamp((q[2] * q[3]) / (b.w * b.h * 0.16), 0.25, 1), rx = (0.52 - 0.14 * wide) * (r(0) > -0.2 ? 1 : -0.7), ry = r(1) * (0.7 - 0.2 * wide), bob = 0.035 * pulse * (0.4 + b.r(i, 95)) + 0.012 * Math.sin(t * 2 + i), side = Math.abs(b.on(...c)[0]) / b.ex, up = (0.12 + (0.05 + 0.2 * wide) * b.r(i, 96)) * (1 - 0.45 * side * side) * e;
      pits.push({ box: q, shape: 2, k: Math.min(1, e * 9 + crook * 9), em: 0.32 * pulse + 0.18 * hump(p, t0, t0 + 0.02, t0 + 0.12) }, { box: q, shape: 3, at: [0.03 * e, -0.05 * e, 0], k: 0.9 * Math.min(1, e * 4) });
      M.push({ box: q, at: [r(2) * 0.10 * e + 0.05 * crook, (0.06 + bob) * e - 0.02 * crook, up + 0.03 * crook], m: turn(rx * e, ry * e, r(3) * 0.22 * e - 0.10 * crook), thick: 4 + 8 * wide, lit: 1.35, em: 0.12 * pulse * e, size: 1 });
      if (p > t0 && p < t0 + 0.2) { const s = (p - t0) * D, o = b.on(c[0], q[1] + q[3]); b.bits({ n: 34, age: s, life: 0.9, at: o, box: [(q[2] / b.R) * 0.45, 0.02, 0], dir: [0, 0.7, 0.6], cone: 0.6, v: [0.2, 1.7], drag: 1.4, grav: 3.6, size: [0.006, 0.02], br: 1, c: [[1, 0.86, 0.56], SOIL, [0.45, 0.3, 0.13]], seed: i + 40 }); }
      if (p > dn && p < dn + 0.14) { const s = (p - dn) * D; b.bits({ n: 60, age: s, life: 0.7, at: b.on(...c), box: [(q[2] / b.R) * 0.5, (q[3] / b.R) * 0.5, 0], v: [0.2, 1.1], drag: 3, grav: 1.2, spr: 'smoke', size: [0.03, 0.09], br: 0.22, c: [[0.62, 0.52, 0.4], [0.45, 0.37, 0.28], [0.3, 0.25, 0.2]], seed: i + 80 }); for (const l of b.rim(q, null, 1)) R.push({ p: l, k: 0.55 * Math.exp(-s * 8), w: 0.03 }); }
    });
    M.sort((u, v) => u.at![2] - v.at![2]); b.slabs([...pits, ...M]); b.web(R, { a: SOIL, b: SOIL, w: SAND });

    // 裂缝里扑出一头黑狼，带着土黄的纹
    const w = seg(p, 0.375, 0.5); if (w > 0 && w < 1 && n) {
      const o = b.on(...mid(all[big]), -0.2), to: V3 = [S.x, S.y - 0.32, 0.85], e = out(Math.min(1, w * 1.5)) * 0.94 + 0.06 * w, A = lerp(o, to, e), last = inn(seg(w, 0.8, 1)), a = w * 0.125 * D; A[1] += Math.sin(e * Math.PI) * 0.22; A[2] += 0.5 * last;
      wolf(b, { at: A, size: (0.26 + 0.56 * e) * (1 + 0.5 * last), k: seg(w, 0, 0.06) * (1 - last), open: 0.12 + 0.88 * back(seg(w, 0.26, 0.5)), lean: 0.34 * (1 - e) * (o[0] > S.x ? 1 : -1) + 0.03 * Math.sin(t * 17), mark: SOIL, over: true }); b.post.front = seg(e, 0.45, 0.8) * (1 - last);
      b.bits({ n: 700, age: a, life: 1.1, at: o, box: [0.3, 0.2, 0.1], dir: [0, 1, 0.8], cone: 0.7, v: [0.4, 4.2], drag: 1.8, grav: 3.2, size: [0.006, 0.026], long: 1, br: 1.7, c: [[1, 0.9, 0.62], SOIL, [0.5, 0.32, 0.12]], seed: 61 }).bits({ n: 46, age: a, life: 1.2, at: o, box: [0.3, 0.2, 0.1], dir: [0, 1, 1], cone: 0.7, v: [0.8, 3.6], drag: 0.9, grav: 4.4, spr: 'rock', solid: true, size: [0.022, 0.08], spin: 6, flip: 6, c: [[0.5, 0.44, 0.38], [0.36, 0.31, 0.27], [0.24, 0.2, 0.18]], seed: 62 }).wave(seg(w, 0, 0.6), 2.4, { at: [o[0], o[1]], w: 0.07, push: 0.06 });
      const howl = (w - 0.4) * 0.125 * D; if (howl > 0) b.wave(seg(howl, 0, 0.4), 3, { at: [A[0], A[1] - 0.3], w: 0.05, push: 0.07 }).bits({ n: 260, age: howl, life: 0.9, at: [A[0], A[1] - 0.35, 0.8], dir: [0, -0.1, 1], cone: 1, v: [0.8, 4], drag: 2.2, size: [0.005, 0.02], long: 1.6, br: 1.5, c: [[1, 0.9, 0.62], SOIL, [0.5, 0.32, 0.12]], seed: 64 });
      if (last > 0) b.bits({ n: 500, age: (w - 0.8) * 0.125 * D, life: 0.8, at: A, box: [0.6, 0.6, 0.1], v: [0.4, 3], dir: [0, 0, 1], drag: 1.6, size: [0.007, 0.026], br: 1.5, c: [[1, 0.88, 0.6], SOIL, [0.3, 0.22, 0.14]], seed: 63 });
    }
    // 最后一块歪了半格，踹一脚才归位
    if (n && p > kick - 0.012) { const q = all[lastI], s = (p - kick) * D, c = b.on(q[0] + q[2] + 6, q[1] + q[3] * 0.5, 0.2); if (s > 0) b.star(c[0], c[1], 0.24, 1.8 * Math.exp(-s * 9), [1, 0.92, 0.7]).wave(seg(s, 0, 0.35), 0.7, { at: [c[0], c[1]], w: 0.05, push: 0.03 }).bits({ n: 80, age: s, life: 0.6, at: c, dir: [-1, 0.2, 0.3], cone: 0.6, v: [0.4, 2.8], drag: 2.4, grav: 2.4, size: [0.006, 0.02], long: 1.2, br: 1.7, c: [[1, 0.92, 0.7], SOIL, [0.6, 0.38, 0.14]], seed: 77 }); }
    b.lens.y = -0.022 * pulse; b.lens.zoom = 0.012 * pulse + 0.05 * hump(p, 0.38, 0.47, 0.6); b.lens.x = 0.004 * Math.sin(p * 820) * pulse; trail(b, { c: [[1, 0.9, 0.62], SOIL, [0.5, 0.32, 0.12]] });
  },
  lite(b, p, x) {
    const arm = armName((x.arm || { kind: 'disc' }) as Arm), f = 1 - seg(p, 0.78, 0.96), hit = [0.08, 0.2, 0.62], pu = hit.reduce((v, h) => v + (p > h ? Math.exp(-(p - h) * 14) : 0), 0), e = io(seg(p, 0.24, 0.58)), a = 0.5 - e * TAU * 1.1, at: V3 = [Math.cos(a) * 1.0, Math.sin(a) * 0.95 - 0.1, 0.3 * Math.sin(a)], show = seg(p, 0.02, 0.14);
    const E: V3[] = Array.from({ length: 81 }, (_, i) => [((i / 80) * 2 - 1) * 1.7, -1.02 + hum(i / 80, b.t, pu), 0]);
    b.web([{ p: E, k: (0.3 + 0.9 * Math.min(1, pu)) * f, w: 0.05 }], { a: SOIL, b: SOIL, w: SAND }); const C: V3[] = Array.from({ length: 17 }, (_, i) => { const u = i / 16; return [0.55 + (at[0] - 0.55) * u, -0.35 + (at[1] + 0.35) * u - Math.sin(u * Math.PI) * 0.1, 0.2]; });
    b.band(C, { wide: () => 0.036, mat: 7, k: show * f, len: 5 }).prop(arm, { size: 0.55, at, m: turn(0.3, 0.12, -p * 26), dis: Math.max(1 - show, 1 - f), halo: 0.3, rim: 0.8, em: 0.15, ghosts: e > 0 && e < 1 ? [1, 2, 3, 4].map((i) => { const g = a + i * 0.12; return { m: turn(0.3, 0.12, -p * 26 + i * 0.3), at: [Math.cos(g), Math.sin(g) * 0.95 - 0.1, 0.3 * Math.sin(g)] as V3, k: 0.24 * (1 - i / 5) }; }) : undefined });
    hit.forEach((h, i) => { const s = (p - h) * 1.9; if (s > 0) { b.bits({ n: 90, age: s, life: 0.9, at: [0, -1.05, 0.1], box: [1.5, 0.02, 0.2], dir: [0, 1, 0.3], cone: 0.5, v: [0.3, 2.6], drag: 1.5, grav: 4, size: [0.007, 0.024], br: 1.2, c: [[1, 0.88, 0.6], SOIL, [0.5, 0.34, 0.14]], seed: i }).bits({ n: 16, age: s, life: 1, at: [0, -1.05, 0.1], box: [1.3, 0.02, 0.2], dir: [0, 1, 0.3], cone: 0.4, v: [0.8, 2.8], grav: 4.5, spr: 'rock', solid: true, size: [0.02, 0.055], spin: 6, flip: 5, c: [[0.5, 0.44, 0.38], [0.36, 0.31, 0.27], [0.24, 0.2, 0.18]], seed: i + 5 }); } }); b.lens.y = -0.012 * pu;
  },
};

/* ================= 真空：所有人里最安静的一招 ================= */
const AIR: V3 = [0.62, 0.93, 0.86], cropOf = (u: number) => (!u ? undefined : u < 0.5 ? -(u + 0.02) : u - 0.02);
export const vacuum: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), arm = armName((x.arm || { kind: 'bow' }) as Arm), t = b.t, w = b.w, h = b.h, c0 = b.px([S.x, S.y, 0]), T0 = 0.32, T1 = 0.545, boom = 0.612;
    const show = seg(p, 0.07, 0.14), gone = seg(p, 0.4, 0.5), pull = io(seg(p, 0.13, 0.29)) * +(p < T0), s = (p - T0) * D, shake = s > 0 ? Math.exp(-s * 6) * Math.sin(s * 62) : 0, hush = seg(p, 0.01, 0.1) * (1 - seg(p, boom, boom + 0.05));
    b.amb = 1 - 0.42 * hush - 0.2 * hump(p, 0.55, 0.59, boom);
    // 飘着的东西越来越慢，停住
    const stop = p < 0.09 ? p * D : 0.09 * D * (1 - 0) + 0.02 * Math.min(1, p); b.bits({ n: 90, fixed: true, age: 1 + stop * 0.8, life: 4, box: [b.ex, b.up, 0.5], at: [0, 0, 0.2], v: [0.05, 0.22], size: [0.005, 0.014], br: 1.0 * seg(p, 0, 0.03) * (1 - seg(p, boom - 0.02, boom)), c: [[1, 1, 1], AIR, AIR], seed: 11 });
    // 弓慢慢拉开。整个画面只剩那根弦
    const B: V3 = [S.x - 0.05, S.y - 0.12, 0.45], cu = CORD.get(arm) || 0, side = cu && cu < 0.5 ? -1 : 1, sx = B[0] + 0.86 * (RATIO.get(arm) ?? 0.5) * (cu ? cu * 2 - 1 : 0.9);
    if (show > 0 && gone < 1) {
      b.prop(arm, { size: 0.86, m: turn(0, 0.12 * Math.sin(t * 0.7) * (1 - pull) + 0.1 * shake, 0.03 * shake), at: [B[0], B[1], B[2]], crop: cropOf(cu), dis: Math.max(1 - show, gone), halo: 0.18 + 0.2 * pull, rim: 0.55 + 0.4 * pull, em: 0.16 + 0.2 * pull, sweep: -0.2 + 1.5 * seg(p, 0.1, 0.24), flash: 0.4 * hump(p, T0, T0 + 0.004, T0 + 0.04) });
      const N: V3 = [sx + side * (0.46 * pull + 0.05 * shake), B[1], B[2]], str = (k: number): V3[] => Array.from({ length: 8 }, (_, i) => { const f = i / 7; return [sx + (N[0] - sx) * f, B[1] + k * 0.80 * (1 - f), B[2]]; }); b.web([{ p: str(1), k: 1.0 * show * (1 - seg(p, 0.37, 0.43)), w: 0.022 }, { p: str(-1), k: 1.0 * show * (1 - seg(p, 0.37, 0.43)), w: 0.022 }], { over: true, a: AIR, b: AIR });
      if (pull > 0) { const L: Line[] = []; for (let i = 0; i < 16; i++) { const f = ((t * 0.9 + b.r(i, 97)) % 1), y = (b.r(i, 98) - 0.5) * 1.5, g = 1 - f, X = (q: number): V3 => [N[0] + side * (1.9 * q - 0.05), N[1] + y * q ** 1.4, B[2]]; L.push({ p: [X(g + 0.22), X(g + 0.11), X(g)], k: 0.5 * pull * Math.sin(f * Math.PI), w: 0.014 }); } b.web(L, { a: AIR, b: AIR }); }
    }
    // 看不见的箭：只看得见一道拐弯的路，它经过的字被一个个掀起来又放下，像风吹过麦田
    const path_ = way([[c0[0], c0[1]], [w * 0.2, c0[1] + 10], [w * 0.02, h * 0.31], [w * 0.3, h * 0.37], [w * 0.8, h * 0.4], [w * 0.98, h * 0.5], [w * 0.66, h * 0.565], [w * 0.2, h * 0.6], [w * 0.05, h * 0.76], [w * 0.3, h * 0.885], [w * 0.7, h * 0.86], [w * 0.95, h * 0.68], [w * 0.7, h * 0.45], [c0[0], c0[1]]], 110), N = path_.length - 1, go = seg(p, T0, T1), hd = go * N, I = Math.min(N, Math.floor(hd)), A = path_[I];
    if (go > 0) {
      const C: Slab[] = [], U: Slab[] = [], flight = (T1 - T0) * D; let cnt = 0;
      for (const q of b.plan!.lines) { const m = Math.max(1, Math.round(q[2] / Math.max(9, q[3] * 0.98))), cw = q[2] / m; for (let i = 0; i < m && cnt < 150; i++) { const X = q[0] + (i + 0.5) * cw, Y = q[1] + q[3] / 2; let best = 62, bi = -1; for (let j = 0; j <= I; j += 1) { const d = Math.hypot(path_[j][0] - X, path_[j][1] - Y); if (d < best) { best = d; bi = j; } else if (bi >= 0 && j > bi + 14) break; } if (bi < 0) continue; const a = p * D - (T0 * D + (bi / N) * flight) - 0.05 * b.r(cnt, 99), u = a / 0.85; if (u <= 0 || u >= 1) continue; const pr = path_[Math.max(0, bi - 2)], nx = path_[Math.min(N, bi + 2)], l = Math.hypot(nx[0] - pr[0], nx[1] - pr[1]) || 1, dx = (nx[0] - pr[0]) / l, dy = (nx[1] - pr[1]) / l, e = Math.sin(Math.min(1, u * 1.25) ** 0.6 * Math.PI) * (1 - best / 110); if (e <= 0.01) continue; cnt++; const box: Box = [q[0] + i * cw, q[1] - 1, cw, q[3] + 2, 2]; U.push({ box, shape: 4, k: Math.min(1, e * 9) }, { box, shape: 3, at: [0.02 * e, -0.05 * e, 0], k: 0.3 * Math.min(1, e * 3) }); C.push({ box, at: [dx * 0.16 * e, -dy * 0.16 * e + 0.06 * e, 0.42 * e], m: turn(dy * 0.8 * e, dx * 0.8 * e, (b.r(cnt, 100) - 0.5) * 0.9 * e), lit: 1.7, em: 0.06 * e, size: 1 + 0.18 * e }); } }
      b.slabs([...U, ...C]);
      if (go < 1) { const L: Line[] = [], Q: V3[] = []; for (let j = Math.max(0, I - 16); j <= I; j++) Q.push(b.on(path_[j][0], path_[j][1], 0.1)); if (Q.length > 2) { for (const o of [-1, 0, 1]) L.push({ p: Q.map((v, j) => { const f = j / (Q.length - 1); return [v[0], v[1] + o * 0.05 * (1 - f) + 0.012 * Math.sin(f * 9 + o * 2 + t * 9) * (1 - f), v[2]] as V3; }), k: (o ? 0.28 : 0.5), w: 0.018 }); } b.web(L, { a: AIR, b: AIR }); const a = b.on(A[0], A[1], 0.1); b.bits({ n: 60, at: a, life: 0.7, v: [0.05, 0.5], drag: 2, size: [0.004, 0.012], br: 1.2, c: [[1, 1, 1], AIR, AIR], turb: 0.3, seed: 21 }); }
    }
    // 半拍彻底的静；然后空气猛地砸回来，整页往里一缩，再弹开
    const suck = inn(seg(p, 0.565, boom)), q = (p - boom) * D, ring = q > 0 ? -Math.exp(-q * 3.4) * Math.cos(q * 15) : 0, wide = Math.hypot(w, h) * 0.5;
    if (p < T1 + 0.01) b.sheet('vacuum', [A[0], A[1], go > 0 ? -0.42 : 0, 58], [0.45 * hush, 0]); else b.sheet('vacuum', [c0[0], c0[1], q <= 0 ? 0.9 * suck : 0.9 * -ring, wide * 0.62], [0.45 * hush, 0]);
    b.lens.zoom = q <= 0 ? -0.05 * suck : 0.09 * -ring; b.lens.blur = q > 0 ? 0.2 * Math.exp(-q * 7) : 0.1 * suck;
    if (suck > 0 && q <= 0) b.gather(0.3 + suck * 0.7, { n: 500, r: 2.4, cs: [[1, 1, 1], AIR, AIR] });
    if (q > 0) {
      b.wave(seg(q, 0, 0.7), 4, { at: [S.x, S.y], w: 0.09, push: 0.1 }).wave(seg(q, 0.06, 0.9), 3, { at: [S.x, S.y], w: 0.05, push: 0.03 }).glow(S.x, S.y, 1.2, 1.1 * Math.exp(-q * 8), b.W).star(S.x, S.y, 0.5, 1.4 * Math.exp(-q * 10));
      b.bits({ n: 700, age: q, life: 1.5, at: [S.x, S.y, 0], v: [0.8, 6], drag: 2.8, size: [0.004, 0.016], long: 1.6, br: 1.4, c: [[1, 1, 1], AIR, AIR], turb: 0.3, seed: 31 });
      const open = (0.34 + 0.66 * back(seg(p, boom + 0.005, boom + 0.08))) * (1 - 0.5 * io(seg(p, 0.76, 0.84))), k = seg(p, boom, boom + 0.02) * (1 - seg(p, 0.77, 0.84)); plumage(b, { at: [S.x, S.y - 0.28, -0.25], size: 1.5 * (0.8 + 0.2 * S.r), open, k, rim: 0.4, lit: 1.12, flap: 1 }); downy(b, 9, q * 1.1, { from: [S.x, S.y + 0.8, 0.2], wide: 1.2, size: 0.26, fall: 0.6, k: 1 - seg(p, 0.74, 0.8), seed: 3 });
    }
    // 最后一根羽毛晃晃悠悠落下来，停在名字上，又被吹走
    const f = seg(p, 0.76, 0.93); if (f > 0) { const nm = b.plan!.lines.reduce((m, l) => (l[3] > m[3] && l[2] > 34 && l[1] < h * 0.6 ? l : m), [w * 0.4, h * 0.4, 60, 4, 0] as Box), to = b.on(nm[0] + Math.min(nm[2], 60) * 0.7, nm[1] + 2, 0.3), go_ = inn(seg(p, 0.95, 0.99)), sw = Math.sin(f * 11) * (1 - f), y0 = S.y + 0.95; const T: Tuft[] = [{ at: [to[0] + 0.42 * sw + 0.9 * go_, y0 + (to[1] - y0) * out(f) ** 1.2 + 0.4 * go_, 0.3], ang: 0.35 + 0.8 * sw + 1.2 * go_, long: 0.36, wide: 0.085, lit: 1.05, c: [0.97, 0.98, 1], tip: 1, rim: 0.3, bend: 0.4, seed: 5, k: seg(f, 0, 0.1) }]; b.tufts(T, { kind: 1, over: true }); }
    trail(b, { k: 0.5 });
  },
  lite(b, p, x) {
    const arm = armName((x.arm || { kind: 'bow' }) as Arm), show = seg(p, 0.02, 0.16), gone = seg(p, 0.52, 0.7), pull = io(seg(p, 0.12, 0.36)) * +(p < 0.38), s = (p - 0.38) * 1.9, sh = s > 0 ? Math.exp(-s * 6) * Math.sin(s * 60) : 0, f = 1 - seg(p, 0.8, 0.97);
    if (s > 0) { plumage(b, { at: [0, -0.35, -0.25], size: 1.35, open: back(seg(p, 0.4, 0.6)), k: seg(p, 0.4, 0.46) * f, rim: 0.5 }); b.wave(seg(s, 0, 0.6), 2.6, { w: 0.07, push: 0.05 }); downy(b, 6, s * 1.3, { from: [0, 0.9, 0.2], size: 0.28, fall: 0.7, k: f }); }
    const cu = CORD.get(arm) || 0, side = cu && cu < 0.5 ? -1 : 1, sx = -0.08 + 0.9 * (RATIO.get(arm) ?? 0.5) * (cu ? cu * 2 - 1 : 0.9); b.prop(arm, { size: 0.9, at: [-0.08, -0.05, 0.3], crop: cropOf(cu), m: turn(0, 0.1 * sh, 0.03 * sh), dis: Math.max(1 - show, gone), halo: 0.25, rim: 0.7, em: 0.2 + 0.2 * pull, sweep: p * 3 });
    const N: V3 = [sx + side * (0.42 * pull + 0.05 * sh), -0.05, 0.3]; b.web([1, -1].map((k) => ({ p: Array.from({ length: 6 }, (_, i) => [sx + ((N[0] - sx) * i) / 5, -0.05 + k * 0.83 * (1 - i / 5), 0.3] as V3), k: show * (1 - seg(p, 0.46, 0.56)), w: 0.024 })), { over: true, a: AIR, b: AIR });
  },
};

/* ================= 疯长：先种，再割 ================= */
const GREEN: V3 = [0.26, 0.72, 0.26], LIME: V3 = [0.56, 0.90, 0.32], PINK: V3 = [1, 0.74, 0.84];
type Vine = { P: V3[]; t0: number; t1: number; id: number };
/** 藤往哪儿爬：从种子出发，先爬最近的框，再从那个框探到下一个 */
function vines(b: Scene, seed: [number, number]): Vine[] {
  const L = frames(b.plan, { min: 56 }).map((q, i) => ({ q, i })).sort((x, y) => y.q[2] * y.q[3] - x.q[2] * x.q[3]).slice(0, 11).sort((x, y) => x.i - y.i).map((v) => v.q), V: Vine[] = [], n = L.length; let from = seed;
  L.forEach((q, i) => {
    const t0 = 0.16 + 0.24 * (i / Math.max(1, n)), a = edgeAt(q, ...from), d = Math.hypot(a[0] - from[0], a[1] - from[1]);
    if (d > 8) { const N = 8, s = b.r(i, 101) > 0.5 ? 1 : -1; V.push({ P: Array.from({ length: N + 1 }, (_, j) => { const f = j / N, w = Math.sin(f * Math.PI) * d * 0.2 * s; return b.on(from[0] + (a[0] - from[0]) * f - ((a[1] - from[1]) / d) * w, from[1] + (a[1] - from[1]) * f + ((a[0] - from[0]) / d) * w); }), t0: t0 - 0.03, t1: t0 + 0.01, id: i * 3 }); }
    b.rim(q, a, 0.999, 1).forEach((P, j) => V.push({ P, t0, t1: t0 + 0.13, id: i * 3 + 1 + j })); from = [q[0] + q[2] * (0.3 + 0.4 * b.r(i, 102)), q[1]];
  });
  return V;
}
/** 沿着折线取到 f 成，藤会微微扭 */
function part(P: V3[], g: number): V3[] { const m = (P.length - 1) * clamp(g), k = Math.floor(m), O = P.slice(0, k + 1); if (m - k > 0.01 && k < P.length - 1) O.push(lerp(P[k], P[k + 1], m - k)); return O; }
/** 一朵小花：六片花瓣，中间一点黄 */
export function bloom(b: Scene, at: V3, z: number, g: number, k: number, o: { c?: V3; seed?: number; over?: boolean; spin?: number } = {}) {
  if (g <= 0.02 || k <= 0.02) return; const n = 6, T: Tuft[] = []; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) T.push({ at: [at[0], at[1], at[2] + r * 0.01], ang: (o.spin || 0) + ((i + r * 0.5) / n) * TAU + (o.seed || 0), long: z * (r ? 0.68 : 1) * (0.3 + 0.7 * g), wide: z * 0.36 * g, lit: r ? 1.08 : 0.94, c: o.c || PINK, rim: 0.12, seed: i + r * 9, k }); b.tufts(T, { kind: 3, over: o.over }).glow(at[0], at[1], z * 0.34, 0.9 * k * g, [1, 0.84, 0.36]);
}
export const overgrow: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), arm = armName((x.arm || { kind: 'scythe' }) as Arm), t = b.t, w = b.w, h = b.h, seed: [number, number] = [w * 0.38, h - 16], sd = b.on(...seed, 0.1), cut = 0.588, s = (p - cut) * D, V = vines(b, seed), floor = b.on(0, h - 6)[1];
    // 一粒种子掉在页面底边，根顺着缝往下扎
    const fall = inn(seg(p, 0.0, 0.045)), y = sd[1] + (b.up * 0.4 - sd[1]) * (1 - fall) + 0.10 * Math.sin(seg(p, 0.045, 0.075) * Math.PI); if (p < 0.3) b.glow(sd[0], y, 0.16, 1.1 * (1 - seg(p, 0.22, 0.3)), LIME).star(sd[0], y, 0.09 + 0.12 * hump(p, 0.044, 0.05, 0.1), 1.5 * (1 - seg(p, 0.2, 0.3)), [0.9, 1, 0.75]);
    if (p > 0.045) b.spray((p - 0.045) * D, { at: sd, n: 90, v: 1.6, life: 0.7, dir: [0, 1, 0.2], grav: 3, size: 0.7, c: [[0.95, 1, 0.8], LIME, GREEN], seed: 2 });
    const gap = s > 0 ? 15 * Math.exp(-s * 1.7) * (1 - seg(p, 0.8, 0.86)) : 0, an = -0.16;
    b.sheet('grow', [0.34 * seg(p, 0.1, 0.4) * (1 - io(seg(p, 0.66, 0.9))), gap > 0.25 ? gap : 0, 0.5, an], [seed[0], seed[1], out(seg(p, 0.045, 0.24)) * 300, 1.2 * (1 - seg(p, 0.4, 0.56))]);
    b.amb = 1 - 0.36 * seg(p, 0.02, 0.2) * (1 - seg(p, 0.78, 0.94));

    // 藤蔓沿着真实的框边疯长；叶子跟着一片片展开，开花
    const T: Tuft[] = [], lay: Tuft[] = [], drop = (i: number, a: V3, c: number): V3 => { const side = a[1] > S.y - 0.6 ? 1 : -1, vx = (0.9 + 1.7 * b.r(i, 103)) * side, vy = 0.3 + 1.2 * b.r(i, 104), g = 4.6; return [a[0] + (vx * (1 - Math.exp(-c * 1.8))) / 1.8 + 0.1 * Math.sin(c * 4 + i), a[1] + vy * c - (g * c * c) / 2 / (1 + c * 0.5), a[2] + 0.5 * b.r(i, 105) * Math.min(1, c)]; };
    let id = 0; const tail = 1 - seg(p, 0.9, 0.96);
    for (const v of V) {
      const g = io(seg(p, v.t0, v.t1)); if (g <= 0) continue; const r = b.r(v.id, 106), P = part(v.P, g);
      if (s <= 0) b.band(P.map((q, i) => [q[0] + 0.012 * Math.sin(i * 1.9 + v.id), q[1] + 0.012 * Math.cos(i * 2.3 + v.id), q[2]] as V3), { wide: (f) => 0.027 * (1 - 0.55 * f) * Math.min(1, g * 2), mat: 6, k: 1, a: GREEN, b: LIME, w: [0.9, 1, 0.7], seed: v.id });
      else if (s < 0.9) { const dy = -(0.3 * s + 2.2 * s * s) * (0.7 + 0.6 * r), ro = (r - 0.5) * 1.3 * s, m = v.P[v.P.length >> 1]; b.band(P.map((q) => { const X = q[0] - m[0], Y = q[1] - m[1]; return [m[0] + X * Math.cos(ro) - Y * Math.sin(ro) + (r - 0.5) * 0.5 * s, m[1] + X * Math.sin(ro) + Y * Math.cos(ro) + dy, q[2] + 0.2 * s] as V3; }), { wide: () => 0.022, mat: 6, k: 1 - seg(s, 0.45, 0.9), a: GREEN, b: LIME, w: [0.9, 1, 0.7], seed: v.id }); }
      let run = 0; for (let i = 1; i < v.P.length && id < 330; i++) { const a = v.P[i - 1], c = v.P[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]); run += l; if (run < 0.085) continue; run = 0; id++; const f = i / (v.P.length - 1), born = v.t0 + (v.t1 - v.t0) * f, e = back(seg(p, born, born + 0.05)); if (e <= 0.02) continue; const dir = Math.atan2(c[1] - a[1], c[0] - a[0]), sd_ = id % 2 ? 1 : -1, z = 0.085 + 0.075 * b.r(id, 107), col: V3 = lerp(GREEN, LIME, b.r(id, 108)); let at: V3 = c, ang = dir + sd_ * (0.9 + 0.35 * Math.sin(t * 1.6 + id)), wd = 0.42, lit = 0.85 + 0.35 * b.r(id, 109);
        if (s > 0) { const de = 0.12 * b.r(id, 110), q = Math.max(0, s - de); at = drop(id, c, q); const pile = floor + 0.03 + 0.10 * b.r(id, 111) ** 2; if (at[1] < pile) { at[1] = pile; ang = b.r(id, 112) * 6; wd = 0.36; at[0] = clamp(at[0], -b.ex * 1.0, b.ex * 1.0); } else { ang += q * (b.r(id, 113) - 0.5) * 9; wd = 0.42 * Math.abs(Math.cos(q * 5 + id)) + 0.08; } }
        (s > 0 && at[1] <= floor + 0.14 ? lay : T).push({ at, ang, long: z * e, wide: z * wd * e, lit, c: col, rim: 0.1, bend: 0.4 * sd_, seed: id * 0.7, k: s > 0 ? tail : 1 }); }
    }
    b.tufts(T, { kind: 2 }); b.tufts(lay, { kind: 2 });
    const spots = V.filter((v) => v.P.length > 6); for (let i = 0; i < Math.min(9, spots.length); i++) { const v = spots[(i * 5) % spots.length], c = v.P[Math.floor(v.P.length * (0.3 + 0.5 * b.r(i, 114)))], g = back(seg(p, v.t1 - 0.02, v.t1 + 0.05)), at = s > 0 ? drop(i + 500, c, s) : c; bloom(b, [at[0], at[1], 0.05], 0.12 + 0.05 * b.r(i, 115), g, s > 0 ? 1 - seg(s, 0.9, 1.3) : 1, { seed: i, spin: s > 0 ? s * 3 : 0, c: i % 3 ? PINK : [1, 0.95, 0.82] }); }
    if (p > 0.12 && p < 0.62) b.bits({ n: 80, life: 2.2, box: [b.ex, b.up, 0.3], v: [0.03, 0.2], grav: -0.1, size: [0.006, 0.018], br: 1.1 * seg(p, 0.12, 0.25) * (1 - seg(p, 0.55, 0.62)), c: [[0.95, 1, 0.8], LIME, GREEN], tw: 0.8, seed: 51 });

    // 猎豹一样的三步起跑，人影一闪
    [0.455, 0.49, 0.525].forEach((h0, i) => { const a = (p - h0) * D; if (a < 0 || a > 0.42) return; const X = -1.25 + i * 1.15, Y = S.y - 1.15 + i * 0.42, at: V3 = [X + 0.5 * out(clamp(a * 5)), Y, 0.3 + 0.2 * i], k = Math.exp(-a * 7); b.prop('beast/cheetah', { size: 0.62 + 0.1 * i, at, m: turn(0, 0.15, 0.12 - 0.1 * i), k, spirit: true, halo: 0.4, em: 1.0, ghosts: [1, 2, 3, 4].map((j) => ({ m: turn(0, 0.15, 0.12 - 0.1 * i), at: [at[0] - j * 0.13, at[1] - j * 0.03, at[2]] as V3, k: 0.3 * (1 - j / 5) })) }); b.bits({ n: 110, age: a, life: 0.7, at: [X, Y - 0.45, 0.2], dir: [-1, 0.7, 0], cone: 0.5, v: [0.6, 4], drag: 2.6, grav: 2.4, size: [0.006, 0.02], long: 1.6, br: 1.8, c: [[0.95, 1, 0.8], LIME, GREEN], seed: i + 70 }).bits({ n: 14, age: a, life: 0.8, at: [X, Y - 0.45, 0.2], dir: [-1, 0.9, 0.2], cone: 0.5, v: [0.6, 2.6], drag: 1.8, grav: 2, spr: 'leaf', solid: true, size: [0.03, 0.07], spin: 6, flip: 6, c: [LIME, GREEN, GREEN], seed: i + 75 }); });
    // 比人还高的镰刀，横扫一圈
    const sh = seg(p, 0.515, 0.56), sw = seg(p, 0.565, 0.625), gone = seg(p, 0.665, 0.74), z = 1.45, pose = (e: number) => { const a = 1.15 - 5.0 * e; return { m: turn(0.15, 0.2 * Math.sin(e * 3), a), at: [S.x - Math.sin(a) * z * 0.42, S.y - 0.75 + Math.cos(a) * z * 0.42, 0.45 + 0.35 * Math.sin(e * 3.1)] as V3 }; };
    if (sh > 0 && gone < 1) { const e = out(sw), n = pose(e); b.prop(arm, { size: z, ...n, dis: Math.max(1 - sh, gone), halo: 0.1, rim: 0.4, em: 0.06, sweep: -0.2 + 1.5 * seg(p, 0.525, 0.6), flash: 0.15 * hump(p, 0.565, 0.58, 0.63), ghosts: sw > 0 && sw < 1 ? Array.from({ length: 8 }, (_, i) => ({ ...pose(Math.max(0, e - (i + 1) * 0.045)), k: 0.3 * (1 - i / 8) })) : undefined }); }
    const ql = seg(p, 0.565, 0.72); if (ql > 0 && ql < 1) b.field('slash', { x: [2, ql, 2.3, 0.2], y: [2.2, 0.16, 0], at: [S.x, S.y - 0.6], k: 1.15, over: true });
    if (s > 0) b.spray(s, { at: [S.x, S.y - 0.6, 0.2], n: 420, v: 5.5, life: 0.9, grav: 1.2, c: [[0.95, 1, 0.85], LIME, GREEN], seed: 80 }).wave(seg(s, 0, 0.5), 3.2, { at: [S.x, S.y - 0.6], w: 0.06, push: 0.05 });

    // 剩一截插在页面上，开出一朵小花
    const g = io(seg(p, 0.76, 0.87)), bl = back(seg(p, 0.86, 0.925)); if (g > 0) { const q = b.plan!.hero && S.hero ? [w * 0.5, S.hero[1] + S.hero[3] - 4] : [w * 0.5, h * 0.42], o = b.on(q[0], q[1], 0.1), P: V3[] = []; for (let i = 0; i <= 12; i++) { const f = i / 12; P.push([o[0] + 0.09 * Math.sin(f * 2.4) + 0.012 * Math.sin(t * 1.4) * f, o[1] + 0.34 * f, 0.1]); } const Q = part(P, g), e = Q[Q.length - 1]; b.band(Q, { wide: (f) => 0.017 * (1 - 0.3 * f), mat: 6, k: 1, a: GREEN, b: LIME, w: [0.9, 1, 0.7], over: true }); b.tufts([0.35, 0.6].filter((f) => g > f).map((f, i) => { const c = P[Math.round(f * 12)]; return { at: c, ang: i ? 2.5 : 0.6, long: 0.13 * out(seg(g, f, f + 0.3)), wide: 0.05, lit: 1, c: LIME, bend: i ? -0.4 : 0.4, seed: i }; }), { kind: 2, over: true }); bloom(b, e, 0.115, bl, 1, { over: true, seed: 0.2, spin: 0.05 * Math.sin(t) }); if (bl > 0) b.bits({ n: 40, age: (p - 0.865) * D, life: 1, at: e, v: [0.1, 0.7], drag: 2, size: [0.006, 0.016], br: 1.5, c: [[1, 1, 0.9], PINK, [1, 0.85, 0.5]], seed: 88, over: true }); }
    const k = s > 0 ? Math.exp(-s * 8) : 0; b.lens.x = 0.014 * k * Math.sin(p * 700); b.lens.zoom = 0.03 * k; b.lens.roll = -0.03 * Math.exp(-Math.abs(s) * 9); trail(b, { spr: 'leaf', c: [LIME, GREEN, GREEN] });
  },
  lite(b, p, x) {
    const arm = armName((x.arm || { kind: 'scythe' }) as Arm), cut = 0.6, s = (p - cut) * 1.9, f = 1 - seg(p, 0.86, 0.98), T: Tuft[] = [], r = 1.1;
    for (const side of [-1, 1]) { const P: V3[] = Array.from({ length: 22 }, (_, i) => { const a = -1.57 + side * (i / 21) * 2.9; return [Math.cos(a) * r * (1 + 0.05 * Math.sin(i)), Math.sin(a) * r * 0.98 - 0.02, 0]; }), g = io(seg(p, 0.04, 0.5)); if (s < 0) b.band(part(P, g), { wide: (u) => 0.036 * (1 - 0.5 * u), mat: 6, k: 1, a: GREEN, b: LIME, w: [0.9, 1, 0.7], seed: side }); P.forEach((c, i) => { for (const j of [0, 1]) { const id = i * 2 + j + (side > 0 ? 60 : 0), e = back(seg(g, i / 22, i / 22 + 0.14)); if (e <= 0.02) continue; const an = Math.atan2(c[1], c[0]), z = 0.13 + 0.09 * b.r(id, 107), q = Math.max(0, s), a = q > 0 ? an + 1.57 : 0; T.push({ at: q > 0 ? [c[0] - (Math.cos(a) * q * (0.8 + b.r(id, 103))), c[1] + (0.6 + b.r(id, 104)) * q - 1.9 * q * q, 0.1] : c, ang: an + (j ? 0.8 : -0.8) + 0.1 * Math.sin(b.t * 2 + id) + q * (b.r(id, 113) - 0.5) * 9, long: z * e, wide: z * 0.42 * e * (q > 0 ? 0.3 + 0.7 * Math.abs(Math.cos(q * 5 + id)) : 1), lit: 0.85 + 0.35 * b.r(id, 109), c: lerp(GREEN, LIME, b.r(id, 108)), rim: 0.1, bend: j ? 0.4 : -0.4, seed: id, k: f * (1 - seg(q, 0.45, 0.75)) }); } }); }
    b.tufts(T, { kind: 2 }); const sw = seg(p, 0.56, 0.7), sh = seg(p, 0.4, 0.55), a = 1.15 - 4.6 * out(sw), z = 0.95; if (sh > 0) b.prop(arm, { size: z, m: turn(0.15, 0.1, a), at: [-Math.sin(a) * z * 0.4, -0.35 + Math.cos(a) * z * 0.4, 0.4], dis: Math.max(1 - sh, seg(p, 0.76, 0.92)), halo: 0.25, rim: 0.8, em: 0.15, sweep: p * 2 }); if (sw > 0) b.field('slash', { x: [1, seg(p, 0.56, 0.84), 1.5, 0.2], y: [0, 0, 0], k: 1.1 * f, over: true });
  },
};
