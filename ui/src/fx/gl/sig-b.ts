// 专属大招（二）：锁相、连锁、组装。
import { back, inn, io, out, TAU } from '../kit';
import { clamp, hump, mulM, seg, turn, type Box, type Line, type Scene, type Slab, type V3 } from './scene';
import { edgeAt, frames, mid, stand, trail, type Play } from './sig-kit';
import { armName, type Arm } from './wield';

/* ================= 锁相：先钉住，再让全世界整整齐齐地停下 ================= */
const HEX = 46;
/** 三枚苦无钉在哪儿：都挑真的框边，三角形要拉得开 */
function pins(b: Scene): [number, number][] {
  const L = frames(b.plan, { min: 40 }), S = stand(b), w = b.w, h = b.h, want: [number, number][] = [S.hero ? [w * 0.8, S.hero[1] + S.hero[3] * 0.34] : [w * 0.8, h * 0.2], [w * 0.13, h * 0.5], [w * 0.7, h * 0.82]];
  return want.map(([x, y], i) => { if (!i && S.hero) return [x, y]; let o: [number, number] = [x, y], d = 1e9; for (const q of L) { const e = edgeAt(q, x, y), v = Math.hypot(e[0] - x, (e[1] - y) * 0.8); if (v < d && v < 130) { d = v; o = [clamp(e[0], 34, w - 34), clamp(e[1], 60, h - 70)]; } } return o; });
}
export const lattice: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), T = pins(b), arm = armName((x.arm || { kind: 'kunai' }) as Arm), hit = [0.062, 0.115, 0.168], pull = 0.625, far = Math.hypot(b.w, b.h), pix = b.combo >= 3, from: V3[] = [[1.9, 1.3, 1.6], [-2.2, 1.1, 1.8], [1.2, -3.4, 1.8]];
    const grow = io(seg(p, 0.3, 0.52)), gone = p < pull ? 0 : 20 + out(seg(p, pull, 0.82)) * (far + 200);
    // 三枚飞刀从画面外飞进来，钉住，尾环还在嗡嗡地颤
    T.forEach((q, i) => {
      const a = b.on(q[0], q[1], 0.06), e = seg(p, hit[i] - 0.04, hit[i]), s = (p - hit[i]) * D, F = from[i], d = [a[0] - F[0], a[1] - F[1]], an = Math.atan2(d[1], d[0]) - Math.PI / 2, out_ = i === 2 ? inn(seg(p, pull - 0.012, pull + 0.05)) : inn(seg(p, 0.84 + i * 0.02, 0.9 + i * 0.02)); if (e <= 0 || out_ >= 1) return;
      const buzz = s > 0 ? Math.sin(s * 95) * 0.16 * Math.exp(-s * 5.5) : 0, m = turn(-0.5 * (s > 0 ? 1 : 0) + buzz * 0.5, 0.25, an + buzz), z = 0.34, back_ = s > 0 ? 0.8 : 0.4, at: V3 = [F[0] + (a[0] - F[0]) * e + Math.sin(an) * z * back_, F[1] + (a[1] - F[1]) * e - Math.cos(an) * z * back_, F[2] + (0.1 - F[2]) * e + out_ * 1.6];
      const at2: V3 = [at[0] - (d[0] * out_) * 0.9, at[1] - d[1] * out_ * 0.9, at[2]];
      b.prop(arm, { size: z * (1 + 0.6 * out_), m, at: at2, k: 1 - seg(out_, 0.6, 1), halo: 0.22, rim: 0.45, em: 0.12, flash: s > 0 ? 0.8 * Math.exp(-s * 12) : 0, ghosts: e < 1 ? Array.from({ length: 6 }, (_, j) => { const f = Math.max(0, e - (j + 1) * 0.09); return { m, at: [F[0] + (a[0] - F[0]) * f, F[1] + (a[1] - F[1]) * f, F[2] + (0.1 - F[2]) * f] as V3, k: 0.3 * (1 - j / 6) }; }) : undefined });
      if (s > 0) { b.wave(seg(s, 0, 0.4), 0.9, { at: [a[0], a[1]], w: 0.05, push: 0.035 }).star(a[0], a[1], 0.2, 1.6 * Math.exp(-s * 9)); b.bits({ n: 90, age: s, life: 0.7, at: a, v: [0.3, 2.6], drag: 3.4, grav: 1.4, size: [0.006, 0.02], long: 1.2, br: 2, seed: i }).bits({ n: 9, age: s, life: 0.9, at: a, v: [0.3, 1.5], drag: 2, grav: 2.4, spr: 'shard', solid: true, size: [0.018, 0.05], spin: 5, flip: 4, seed: i + 7 }); }
    });
    // 冰从三个钉点沿着直线长向彼此
    const L: Line[] = []; if (p > 0.17 && p < pull + 0.04) for (let i = 0; i < 3; i++) { const a = b.on(...T[i]), c = b.on(...T[(i + 1) % 3]), g = out(seg(p, 0.18 + i * 0.012, 0.3 + i * 0.012)), k = (1 - 0.75 * grow) * (1 - seg(p, pull, pull + 0.04)); if (g <= 0) continue; const n = 26, m = Math.max(1, Math.round(n * g)), P: V3[] = [], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); for (let j = 0; j <= m; j++) P.push([a[0] + (dx * j) / n, a[1] + (dy * j) / n, 0]); L.push({ p: P, k: 0.95 * k, w: 0.04 }); const e = P[m]; if (g < 1) b.star(e[0], e[1], 0.13, 1.8);
      // 直线两边整整齐齐地岔出六十度的枝
      for (let j = 1; j < m; j += 2) { const r = 0.05 + 0.13 * b.r(i * 40 + j, 66), w = out(clamp((m - j) / 6)) * r; for (const s of [-1, 1]) { const an = Math.atan2(dy, dx) + s * 1.047; L.push({ p: [P[j], [P[j][0] + Math.cos(an) * w, P[j][1] + Math.sin(an) * w, 0]], k: 0.55 * k, w: 0.026 }); } } void l; }
    b.web(L, { over: true });
    const eye = back(seg(p, 0.5, 0.545)) * (1 - seg(p, 0.6, 0.63)), pin = T[2];
    b.sheet('ice', [grow > 0 ? grow * far * 0.62 : -99, gone, 0.1 + 0.25 * grow, 0], [T[0][0], T[0][1], Math.max(0, eye), pix ? seg(p, 0.5, 0.54) : 0], [T[1][0], T[1][1], 0, 0], [pin[0], pin[1], 0, 0]);
    b.amb = 1 - 0.3 * seg(p, 0.02, 0.2) * (1 - seg(p, 0.66, 0.9));
    // 冷气贴着往下沉
    if (grow > 0) b.field('mist', { k: 0.34 * grow * (1 - seg(p, 0.62, 0.8)), x: [1.1, 0.7, 0.05, 0.05], g: 0.3, at: [0, -1.2], r: 1.8 }).bits({ n: 150, way: 'fall', box: [b.ex, 1.6, 0.6], at: [0, -0.3, 0], dir: [0.06, -1, 0], v: [0.02, 0.10], spr: 'snow', size: [0.008, 0.03], br: 1.1 * grow * (1 - seg(p, 0.7, 0.9)), tw: 0.8, spin: 0.6 });
    // 拔掉一枚：整面冰沿着晶格裂成一块块六角冰，掉下去，页面一点没坏
    if (p > pull) {
      const s = (p - pull) * D, C: Slab[] = [], G = HEX, R3 = 1.7320508, reach = far + 200, dur = (0.82 - pull) * D; b.wave(seg(s, 0, 0.5), 3, { at: b.on(...pin).slice(0, 2) as [number, number], w: 0.06, push: 0.06 });
      for (let row = 0; row * G * R3 * 0.5 < b.h + G; row++) for (let c = -1; c * G < b.w + G; c++) {
        const odd = row & 1, ix = odd ? c + 1 : c + 0.5, iy = odd ? (row - 1) / 2 + 1 : row / 2 + 0.5, X = ix * G, Y = iy * R3 * G, r = (((ix * 0.754877 + iy * 0.56984) % 1) + 1) % 1, need = Math.hypot(X - pin[0], Y - pin[1]) + r * 130, u = clamp((need - 20) / reach), t0 = (1 - Math.cbrt(1 - u)) * dur, a = s - t0; if (a < 0 || a > 1.15) continue;
        const id = row * 31 + c, j = b.r(id, 67), j2 = b.r(id, 68), y = -(0.25 * a + 4.1 * a * a), z = 0.1 + a * (0.25 + 0.9 * j); if ((Y / b.R - y) * 1 > b.h / b.R + 0.4) continue;
        C.push({ box: [X - G / 2, Y - G * 0.57735, G, G * 1.1547, 0], at: [(j2 - 0.5) * 0.35 * a, y, z], m: turn((j - 0.5) * 6 * a, (j2 - 0.5) * 6 * a, (j - j2) * 2.4 * a), thick: 5, shape: 1, size: 0.97, k: 1 - seg(a, 0.85, 1.15), lit: 1.05, em: 0.12 * Math.exp(-a * 6) });
      }
      b.slabs(C); b.bits({ n: 500, age: s, life: 1.4, box: [1.2, 1.6, 0.1], at: [0, -0.3, 0.1], dir: [0, -1, 0.2], cone: 0.5, v: [0.3, 2.2], drag: 1.2, grav: 2.4, size: [0.005, 0.018], br: 1.6, tw: 0.8, seed: 5 });
    }
    void S; const k = T.reduce((v, _, i) => v + Math.exp(-Math.max(0, p - hit[i]) * 60) * +(p > hit[i]), 0) + 1.5 * Math.exp(-Math.max(0, p - pull) * 40) * +(p > pull); b.lens.x = 0.004 * Math.sin(p * 900) * k; b.lens.y = 0.005 * Math.cos(p * 800) * k; b.lens.zoom = 0.014 * k;
    trail(b, { spr: 'snow', k: 0.7 });
  },
  lite(b, p, x) {
    const arm = armName((x.arm || { kind: 'kunai' }) as Arm), f = 1 - seg(p, 0.72, 0.95), P: V3[] = [[0.95, 0.72, 0.2], [-0.95, 0.3, 0.2], [0.7, -0.72, 0.2]], L: Line[] = [];
    P.forEach((a, i) => { const e = out(seg(p, 0.02 + i * 0.09, 0.12 + i * 0.09)), s = (p - 0.12 - i * 0.09) * 1.9, an = Math.atan2(-a[1], -a[0]) - Math.PI / 2, bz = s > 0 ? Math.sin(s * 90) * 0.14 * Math.exp(-s * 5) : 0; if (e > 0) b.prop(arm, { size: 0.36, m: turn(-0.4, 0.2, an + bz), at: [a[0] * (3 - 2 * e), a[1] * (3 - 2 * e), 0.2 + 1.4 * (1 - e)], k: e * f, halo: 0.6, rim: 0.9, em: 0.4, flash: s > 0 ? 0.7 * Math.exp(-s * 10) : 0 }); if (s > 0) b.wave(seg(s, 0, 0.4), 0.8, { at: [a[0], a[1]], w: 0.05, push: 0.02 }); const c = P[(i + 1) % 3], g = out(seg(p, 0.32 + i * 0.03, 0.5 + i * 0.03)); if (g > 0) { const Q: V3[] = Array.from({ length: 12 }, (_, j) => [a[0] + ((c[0] - a[0]) * j * g) / 11, a[1] + ((c[1] - a[1]) * j * g) / 11, 0]); L.push({ p: Q, k: 1.2 * f, w: 0.05 }); } });
    b.web(L); const q = seg(p, 0.45, 0.7); if (q > 0) b.field('flake', { x: [1.5, 0.2], g: out(q) * 1.1, k: 0.8 * f }).bits({ n: 60, way: 'fall', spr: 'snow', box: [1.6, 1.2, 0.5], dir: [0.1, -1, 0], v: [0.1, 0.5], size: [0.012, 0.045], br: 1.2 * q * f, spin: 1, tw: 0.6 });
  },
};

/* ================= 连锁：只点一粒火种，剩下的是连锁反应 ================= */
const HOT: V3 = [1, 0.86, 0.6], RED: V3 = [1, 0.22, 0.07], ORG: V3 = [1, 0.5, 0.14];
/** 小胶囊们飘在哪儿：框和框之间的缝里，绕开字、绕开头像；从下往上排成一条自己找路的线 */
function seeds(b: Scene): [number, number][] {
  const P = b.plan!, S = stand(b), bad = P.lines, O: [number, number][] = [], goal = b.px([S.x, S.y - 0.35, 0]), n = 24; let x = b.w * 0.5, y = b.h - 70, dir = 1;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), base = b.h - 70 + (goal[1] + 40 - (b.h - 70)) * f; let best: [number, number] = [b.w * 0.5, base], v = 1e9;
    for (let c = 0; c < 22; c++) { const X = 26 + b.r(i * 29 + c, 70) * (b.w - 52), Y = base + (b.r(i * 31 + c, 71) - 0.5) * 60; let w = Math.abs(Math.hypot(X - x, Y - y) - 74) * 0.8 + (Math.sign(X - x) === dir ? 0 : 16); for (const q of bad) if (X > q[0] - 9 && X < q[0] + q[2] + 9 && Y > q[1] - 8 && Y < q[1] + q[3] + 8) w += 160; if (w < v) { v = w; best = [X, Y]; } }
    if (best[0] > b.w - 90) dir = -1; else if (best[0] < 90) dir = 1;
    [x, y] = best; O.push(best);
  }
  return O;
}
/** 一颗胶囊：两头圆的小玻璃管，里头一点火种 */
function pill(b: Scene, at: V3, z: number, an: number, k: number, hot: number) {
  const dx = Math.cos(an) * z, dy = Math.sin(an) * z, A: V3 = [at[0] - dx, at[1] - dy, at[2]], B: V3 = [at[0] + dx, at[1] + dy, at[2]];
  b.band([A, [at[0] - dx * 0.4, at[1] - dy * 0.4, at[2]], at, [at[0] + dx * 0.4, at[1] + dy * 0.4, at[2]], B], { wide: (f) => z * 0.62 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, Math.abs(f - 0.5) * 2 - 0.42) ** 2 / 0.34)), mat: 1, k: 0.55 * k, len: 0.5, a: [0.5, 0.12, 0.05], b: [0.9, 0.35, 0.12], w: HOT }).glow(at[0], at[1], z * (0.9 + hot), k * (0.45 + 1.2 * hot), ORG).glow(at[0], at[1], z * 0.34, k * (1.1 + hot), HOT);
}
/** 背后一排刺猬尖刺一样的火 */
function spikes(b: Scene, x: number, y: number, r: number, g: number, k: number, over = false) {
  if (g <= 0.02 || k <= 0.02) return; const n = 15;
  for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const f = (i + (j ? 0.5 : 0)) / (n - 1), a = -0.42 + f * (Math.PI + 0.84) + (b.r(i + j * 40, 72) - 0.5) * 0.1, l = r * (1.0 + 0.55 * Math.sin(f * Math.PI) + 0.35 * b.r(i + j * 50, 73)) * g * (j ? 0.72 : 1) * (0.94 + 0.06 * Math.sin(b.t * 17 + i * 2.4)), P: V3[] = []; for (let h = 0; h <= 7; h++) { const u = h / 7, c = a + 0.08 * Math.sin(b.t * 9 + i + u * 4) * u; P.push([x + Math.cos(c) * (0.18 * r + l * u), y + Math.sin(c) * (0.18 * r + l * u) + 0.1 * u * u * l, -0.1]); } b.band(P, { wide: (u) => r * (j ? 0.12 : 0.155) * (1 - u) ** 0.85 * (0.62 + 0.38 * Math.min(1, u * 4)), mat: 12, k: k * (j ? 0.95 : 0.75), len: 1.2, a: RED, b: j ? ORG : [0.9, 0.32, 0.08], w: HOT, seed: i, over }); }
}
export const chainfire: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), Q = seeds(b), n = Q.length, arm = armName((x.arm || { kind: 'guns' }) as Arm), shot2 = 0.33, T0 = 0.342, T1 = 0.565, fist = 0.725, boom = 0.565, ride = b.combo >= 3, gun: V3 = [S.x, S.y - 0.05, 0.5], muz: V3 = [S.x, S.y + 0.4, 0.5];
    const dead = seg(p, fist, fist + 0.02), t = b.t; const ig = (i: number) => T0 + (T1 - T0) * (i / (n - 1)) ** 0.8;
    // 两支赤红的铳交叉一架
    const show = seg(p, 0.015, 0.06) * (1 - seg(p, 0.42, 0.5)), rec = Math.max(...Array.from({ length: 6 }, (_, i) => Math.exp(-Math.max(0, p - 0.07 - i * 0.03) * 90) * +(p > 0.07 + i * 0.03)), 1.6 * Math.exp(-Math.max(0, p - shot2) * 46) * +(p > shot2)), shy = hump(p, 0.27, 0.295, shot2 - 0.005);
    if (show > 0) b.prop(arm, { size: 0.62 * (1 - 0.14 * shy), m: turn(0.25 * rec, 0.14 * Math.sin(t * 1.3), 0), at: [gun[0], gun[1] - 0.12 * rec - 0.1 * shy, gun[2] - 0.25 * rec], dis: 1 - show, halo: 0.5, rim: 0.7, em: 0.3, sweep: -0.2 + 1.5 * seg(p, 0.03, 0.12), flash: 0.4 * rec });
    // 打出来的不是子弹，是一串慢悠悠飘着的小胶囊
    const L: Line[] = [], pos = (i: number): V3 => { const s0 = 0.07 + 0.17 * (i / n), e = out(seg(p, s0, s0 + 0.16)), a = b.on(...Q[i], 0.05), w = Math.sin(t * 1.7 + i * 2.1) * 0.02, sw = Math.sin(e * Math.PI) * 0.5 * (i % 2 ? 1 : -1); return [muz[0] + (a[0] - muz[0]) * e + sw * 0.5 + w, muz[1] + (a[1] - muz[1]) * e + Math.sin(e * Math.PI) * 0.35 + Math.cos(t * 1.3 + i) * 0.02, 0.5 * (1 - e) + 0.05]; };
    for (let i = 0; i < n; i++) {
      const s0 = 0.07 + 0.17 * (i / n), a = pos(i), ti = ig(i), s = (p - ti) * D; if (p < s0) continue;
      const touch = b.touch.length ? Math.max(...b.touch.map((q) => Math.exp(-Math.hypot(q.x - a[0], q.y - a[1]) * 5 - q.s * 3))) : 0;
      if (s < 0) { pill(b, a, 0.052, 0.6 + i + Math.sin(t + i) * 0.5, seg(p, s0, s0 + 0.02), 0.25 * Math.sin(t * 3 + i * 1.9) ** 2 + touch + seg(s, -0.05, 0) * 2); continue; }
      // 一颗引一颗，火线自己在页面上找路
      const f = (1 - dead); b.spray(s, { at: a, n: 90, v: 2.4, life: 0.75, grav: -0.5, drag: 3, size: 0.95, c: [HOT, ORG, RED], seed: i * 3, k: f }).star(a[0], a[1], 0.26, 2 * Math.exp(-s * 12), HOT).glow(a[0], a[1], 0.34, 1.1 * Math.exp(-s * 5) * f, ORG); b.bits({ n: 26, age: s, life: 0.8, at: a, spr: 'flame', v: [0.1, 0.8], dir: [0, 1, 0], cone: 0.5, drag: 1.6, grav: -1.4, size: [0.03, 0.1], br: 1.0 * f, c: [HOT, ORG, RED], seed: i });
      if (s < 0.36) b.wave(seg(s, 0, 0.36), 0.55, { at: [a[0], a[1]], w: 0.05, push: 0.02 });
      if (i < n - 1) { const c = pos(i + 1), g = seg(p, ti, ig(i + 1)), P: V3[] = []; for (let j = 0; j <= 10; j++) { const u = (j / 10) * g, w = Math.sin(u * Math.PI) * 0.07 * (i % 2 ? 1 : -1) + Math.sin(u * 14 + t * 12) * 0.012; P.push([a[0] + (c[0] - a[0]) * u - (c[1] - a[1]) * w * 2, a[1] + (c[1] - a[1]) * u + (c[0] - a[0]) * w * 2, 0]); } const burn = Math.exp(-Math.max(0, p - ig(i + 1)) * 5); if (dead < 1) b.band(P, { wide: () => 0.05, mat: 4, k: 0.95 * burn * f, len: 0.8, a: RED, b: ORG, w: HOT, seed: i }); L.push({ p: P, k: 1.3 * burn * f, w: 0.03 }); if (g < 1 && g > 0) { const e = P[10]; b.star(e[0], e[1], 0.14, 2, HOT).glow(e[0], e[1], 0.24, 0.9, ORG); } }
    }
    b.web(L, { a: ORG, b: ORG, w: HOT });
    // 烧到背后，炸成一排刺猬尖刺一样的火
    const sb = (p - boom) * D, g = back(seg(p, boom - 0.005, boom + 0.05)) * (1 - 0.9 * inn(seg(p, fist - 0.02, fist + 0.012)));
    if (sb > 0 && dead < 1) { spikes(b, S.x, S.y - 0.35, 0.86 * (0.7 + 0.3 * S.r), g, 1 - dead); b.spray(sb, { at: [S.x, S.y - 0.2, 0], n: 800, v: 4.2, grav: -0.6, life: 1.2, size: 1, c: [HOT, ORG, RED], k: 1 - dead, seed: 91 }).wave(seg(sb, 0, 0.5), 2.8, { at: [S.x, S.y - 0.2], w: 0.09, push: 0.06 }).glow(S.x, S.y - 0.1, 1.5, 0.5 * (1 - dead) * (0.8 + 0.2 * Math.sin(t * 23)), RED); b.post.heat = 0.8 * (1 - dead); }
    // 抬手一握：全场的火同时灭掉，只剩一缕烟，框边上还有一圈慢慢变暗的红
    const F = frames(b.plan, { max: 20 }), R: Line[] = []; F.forEach((q) => { let k = 0; for (let i = 0; i < n; i += 1) { const e = edgeAt(q, ...Q[i]), d = Math.hypot(e[0] - Q[i][0], e[1] - Q[i][1]); if (d < 70 && p > ig(i)) k = Math.max(k, (1 - d / 90) * seg(p, ig(i), ig(i) + 0.03)); } k *= 1 - 0.55 * dead; k *= 1 - io(seg(p, fist + 0.03, 0.95)); if (k > 0.02) for (const l of b.rim(q, null, 1)) R.push({ p: l, k: 0.62 * k, w: 0.045 }); });
    b.web(R, { a: RED, b: RED, w: [1, 0.42, 0.18] });
    if (dead > 0) { const s = (p - fist) * D; b.bits({ n: 26, way: 'line', age: undefined, spr: 'smoke', at: [S.x + 0.05, S.y - 0.35, 0.1], life: 1.8, box: [0.02, 0.02, 0], dir: [0.05, 1, 0], v: [0.35, 0.7], size: [0.05, 0.16], br: 0.32 * seg(s, 0, 0.3) * (1 - seg(p, 0.88, 0.97)), c: [[0.5, 0.46, 0.46], [0.4, 0.36, 0.36], [0.3, 0.27, 0.28]], turb: 0.12, drag: 0.6 }); b.bits({ n: 220, age: s, life: 1.2, at: [S.x, S.y - 0.2, 0], box: [1.0, 0.9, 0.2], v: [0.02, 0.3], grav: 0.5, spr: 'ember', size: [0.006, 0.018], br: 1.1, c: [ORG, RED, RED], seed: 17 }); }
    b.sheet('power', [0, 1, 0, 0]); b.sheet('plain'); b.amb = 1 - 0.55 * seg(p, 0.03, 0.18) * (1 - 0.9 * seg(p, 0.8, 0.95)) - 0.2 * hump(p, fist, fist + 0.02, fist + 0.12);
    // 连点：坐上过山车。慢慢爬坡，停半秒，俯冲
    if (ride) { const up = io(seg(p, 0.05, 0.26)), drop = seg(p, 0.33, 0.56), v = Math.sin(drop * Math.PI); b.lens.roll = -0.16 * up * (1 - drop) + 0.24 * Math.sin(drop * TAU) * (1 - drop); b.lens.zoom = 0.16 * up * (1 - drop) + 0.4 * v; b.lens.blur = 0.24 * v; b.lens.y = 0.05 * up * (1 - drop) - 0.1 * v; b.lit *= 1; }
    else { const k = Math.exp(-Math.max(0, p - shot2) * 40) * 0.8 * +(p > shot2) + Math.exp(-Math.max(0, p - boom) * 26) * 1.4 * +(p > boom); b.lens.x = 0.006 * Math.sin(p * 880) * k; b.lens.y = 0.008 * Math.cos(p * 790) * k; b.lens.zoom = 0.024 * k; }
    trail(b, { c: [HOT, ORG, RED], spr: 'ember' });
  },
  lite(b, p, x) {
    const g = back(seg(p, 0.42, 0.56)) * (1 - 0.9 * inn(seg(p, 0.8, 0.86))), s = (p - 0.42) * 1.9, dead = seg(p, 0.82, 0.86), show = seg(p, 0, 0.12) * (1 - seg(p, 0.5, 0.7));
    b.prop(armName((x.arm || { kind: 'guns' }) as Arm), { size: 0.7, at: [0.62, -0.32, 0.3], m: turn(0, 0.2 * Math.sin(b.t), 0.1), dis: 1 - show, halo: 0.6, rim: 0.8, em: 0.3, sweep: p * 2 });
    for (let i = 0; i < 9; i++) { const e = out(seg(p, 0.05 + i * 0.012, 0.3)), a = 2.9 - i * 0.33, at: V3 = [0.5 + (Math.cos(a) * 1.25 - 0.5) * e, -0.1 + (Math.sin(a) * 1.05 - 0.2) * e, 0.1], z = (p - 0.3 - i * 0.014) * 1.9; if (z < 0) pill(b, at, 0.07, i, e, 0.2); else b.spray(z, { at, n: 60, v: 2.2, life: 0.7, grav: -0.5, c: [HOT, ORG, RED], seed: i }).star(at[0], at[1], 0.3, 1.8 * Math.exp(-z * 11), HOT); }
    if (s > 0) { spikes(b, 0, -0.55, 1.0, g, 1 - dead); b.spray(s, { at: [0, -0.3, 0], n: 420, v: 3.8, grav: -0.4, life: 1, c: [HOT, ORG, RED], k: 1 - dead }); }
  },
};

/* ================= 组装：把页面拆成零件，拼成自己的手 ================= */
export const forge: Play = {
  cast(b, p, x) {
    const D = b.dur, S = stand(b), P = b.plan!, arm = armName((x.arm || { kind: 'claw' }) as Arm), L = frames(P, { max: 16 }).filter((q) => q[2] > 30), n = L.length, t = b.t, busy = b.combo >= 3;
    const code = seg(p, 0.02, 0.05) * (1 - io(seg(p, 0.82, 0.92))), sweep = seg(p, 0.03, 0.2) * (b.h + 60), claw: V3 = [S.x + 0.05, S.y - 0.32, 0.55];
    // 挥出去的四道口子：从左上到右下
    const go = seg(p, 0.385, 0.45), cx = b.w * 0.5, cy = b.h * 0.52, an = 1.02, gap = out(seg(p, 0.4, 0.47)) * (1 - io(seg(p, 0.68, 0.86))) * Math.min(30, b.w * 0.07), weld = seg(p, 0.67, 0.86);
    b.sheet('forge', [code, sweep, go, gap], [cx, cy, an, weld], [b.w * 0.145, b.h * 0.40, 0, 0]);
    b.amb = 1 - 0.4 * seg(p, 0.03, 0.2) * (1 - seg(p, 0.86, 0.96));
    // 框一个个脱下来，变成银色的金属件，在半空弯折、咬合、上锁
    const M: Slab[] = [], R: Line[] = [];
    L.forEach((q, i) => {
      const s0 = 0.17 + 0.09 * (1 - i / n) + 0.02 * b.r(i, 74), a = seg(p, s0, s0 + 0.12), r0 = 0.71 + 0.15 * (i / n), z = seg(p, r0, r0 + 0.1), o = b.on(...mid(q)), e = a < 1 ? io(a) : 1 - io(z); const metal = seg(p, 0.05 + 0.1 * (1 - i / n), 0.1 + 0.1 * (1 - i / n)) * (1 - seg(z, 0.9, 1));
      if (metal > 0) for (const l of b.rim(q, null, 1)) R.push({ p: l, k: 0.5 * metal * (e > 0.02 ? 0.25 : 1), w: 0.03 });
      if (e <= 0.001 || e >= 0.999) return;
      const spin = (b.r(i, 75) - 0.5) * 7, k = 1 - e * 0.86, w = Math.sin(e * Math.PI), to: V3 = [claw[0] + (b.r(i, 76) - 0.5) * 0.4, claw[1] + (b.r(i, 77) - 0.5) * 0.7, 0.4];
      // 飞在半空的时候拆成几根横竖的钢条
      const bars: Box[] = [[q[0], q[1], q[2], 9, 4], [q[0], q[1] + q[3] - 9, q[2], 9, 4], [q[0], q[1], 9, q[3], 4], [q[0] + q[2] - 9, q[1], 9, q[3], 4]];
      bars.forEach((v, j) => { const c = b.on(...mid(v)), f = clamp(e * 1.15 - j * 0.04), h: V3 = [(to[0] - c[0]) * f + Math.sin(f * 3 + j + i) * 0.35 * w, (to[1] - c[1]) * f + 0.35 * w, (0.9 * w + 0.4 * f)]; M.push({ box: v, at: h, m: turn(spin * 0.4 * w + j * 0.5 * w, spin * w * 0.7, (j * 0.8 + spin * 0.6) * f * w * 1.6), size: Math.max(0.16, 1 - 0.75 * f), thick: 6, mat: 1, k: Math.min(1, w * 9), lit: 1.25, em: 0.25 * w }); }); void o; void k;
    });
    b.slabs(M); b.web(R, { a: [0.6, 0.72, 0.8], b: [0.6, 0.72, 0.8], w: [0.92, 0.97, 1] });
    // 合金爪：零件咬合一次，亮一下
    const made = seg(p, 0.24, 0.36), wind = io(seg(p, 0.345, 0.38)), sw = seg(p, 0.385, 0.45), gone = seg(p, 0.7, 0.8), e = out(sw), a0 = b.on(cx - Math.cos(an) * b.h * 0.42, cy - Math.sin(an) * b.h * 0.42), a1 = b.on(cx + Math.cos(an) * b.h * 0.42, cy + Math.sin(an) * b.h * 0.42), mixd = (u: V3, v: V3, k: number): V3 => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, u[2] + (v[2] - u[2]) * k];
    const A: V3 = sw > 0 ? mixd([a0[0], a0[1], 0.9], [a1[0], a1[1], 0.8], e) : mixd(claw, [a0[0], a0[1], 0.9], wind), rest_ = io(seg(p, 0.5, 0.6)), at = mixd(A, [S.x + 0.55, S.y - 0.75, 0.5], rest_), rz = (sw > 0 ? -2.2 + 0.5 * e : -2.2 * wind) * (1 - rest_);
    if (made > 0 && gone < 1) { const m = (r: number) => mulM(turn(0.15, 0.3 * Math.sin(t * 0.8) * (1 - wind), 0), turn(0, 0, r)); b.prop(arm, { size: 0.72 * (1 + 0.25 * wind * (1 - rest_)), m: m(rz), at, dis: Math.max(1 - made, gone), halo: 0.1, rim: 0.35, em: 0.04, tone: [0.82, 0.9, 1], sweep: -0.2 + 1.6 * seg(p, 0.27, 0.37), flash: 0.3 * [0.27, 0.31, 0.35].reduce((v, h) => v + Math.exp(-Math.max(0, p - h) * 80) * +(p > h), 0), ghosts: sw > 0 && sw < 1 ? Array.from({ length: 6 }, (_, i) => ({ m: m(rz), at: mixd([a0[0], a0[1], 0.9], [a1[0], a1[1], 0.8], Math.max(0, e - 0.07 * (i + 1))), k: 0.16 * (1 - i / 6) })) : undefined }); }
    for (const h of [0.27, 0.31, 0.35]) { const s = (p - h) * D; if (s > 0) b.spray(s, { at: claw, n: 90, v: 3, life: 0.5, grav: 3, size: 0.7, c: [[1, 0.95, 0.85], [1, 0.75, 0.4], [0.7, 0.85, 1]], seed: h * 90 }); }
    // 金属片刮过去的火星
    if (go > 0 && go < 1.01) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * b.w * 0.145, f = Math.min(1, go) * 2 - 1, c = b.on(cx + Math.cos(an) * f * b.h * 0.4 - Math.sin(an) * o, cy + Math.sin(an) * f * b.h * 0.4 + Math.cos(an) * o, 0.1); b.star(c[0], c[1], 0.16, 1.8 * (1 - seg(go, 0.9, 1)), [1, 0.96, 0.88]); }
    const s = (p - 0.4) * D; if (s > 0 && s < 1) for (let i = 0; i < 12; i++) { const f = (i % 3) - 1, o = (Math.floor(i / 3) - 1.5) * b.w * 0.145, c = b.on(cx + Math.cos(an) * f * b.h * 0.26 - Math.sin(an) * o, cy + Math.sin(an) * f * b.h * 0.26 + Math.cos(an) * o, 0.1); b.bits({ n: 46, age: s - (f + 1) * 0.05, life: 0.7, at: c, dir: [Math.cos(an), -Math.sin(an), 0.3], cone: 0.5, v: [0.5, 4.5], drag: 3, grav: 3.4, size: [0.005, 0.018], long: 1.9, br: 2.2, c: [[1, 0.95, 0.85], [1, 0.72, 0.36], [0.75, 0.88, 1]], seed: i }); }
    // 焊枪沿着口子走，焊点溅着火花
    if (weld > 0 && weld < 1) for (let i = 0; i < 4; i++) { const f = weld * 2.4 - 1.2 - (i) * 0.06, o = (i - 1.5) * b.w * 0.145; if (Math.abs(f) > 1) continue; const c = b.on(cx + Math.cos(an) * f * b.h * 0.4 - Math.sin(an) * o, cy + Math.sin(an) * f * b.h * 0.4 + Math.cos(an) * o, 0.1); b.star(c[0], c[1], 0.12 + 0.06 * Math.sin(t * 70 + i), 2, [0.9, 0.96, 1]).glow(c[0], c[1], 0.22, 1, [1, 0.7, 0.4]).bits({ n: 40, at: c, life: 0.45, v: [0.5, 2.4], drag: 2, grav: 4, size: [0.004, 0.013], long: 1.6, br: 2, c: [[1, 0.95, 0.85], [1, 0.72, 0.36], [1, 0.5, 0.2]], seed: i }); }
    // 最后一颗螺丝，“咔”地拧紧
    const sc = seg(p, 0.86, 0.915); if (sc > 0 && L.length) { const q = L[L.length - 1], c = b.on(q[0] + q[2] - 9, q[1] + 9, 0.2), f = 1 - seg(p, 0.935, 0.97); b.prop('icon/gear', { size: 0.085, at: [c[0], c[1] + 0.3 * (1 - out(sc)), 0.2 + 0.5 * (1 - out(sc))], m: turn(0, 0, -9 * out(sc)), k: f * Math.min(1, sc * 6), tone: [0.8, 0.88, 1], rim: 0.6, flash: 0.9 * hump(p, 0.905, 0.915, 0.94) }); const e2 = (p - 0.912) * D; if (e2 > 0) b.star(c[0], c[1], 0.2, 1.6 * Math.exp(-e2 * 10)); }
    // 连点：卡在 99% 的进度条
    if (busy) { const w = 0.95, y = S.y - 1.05, v = 0.99 * out(seg(p, 0.05, 0.3)), f = seg(p, 0.03, 0.07) * (1 - seg(p, 0.8, 0.86)), bar = (a: number, z: number): V3[] => [[-w / 2, y, 0.3], [-w / 2 + w * a * 0.5, y, 0.3], [-w / 2 + w * a, y, z]]; b.web([{ p: bar(1, 0.3), k: 0.3 * f, w: 0.05 }, { p: bar(Math.max(0.02, v), 0.3), k: 1.5 * f, w: 0.06 }], { over: true, len: 5 }); b.star(-w / 2 + w * v, y, 0.1, f * (0.7 + 0.6 * Math.sin(t * 12) ** 2)); }
    const k = Math.exp(-Math.max(0, p - 0.4) * 26) * +(p > 0.4) + 0.4 * [0.27, 0.31, 0.35].reduce((v, h) => v + Math.exp(-Math.max(0, p - h) * 70) * +(p > h), 0); b.lens.x = 0.008 * Math.sin(p * 860) * k; b.lens.y = 0.007 * Math.cos(p * 770) * k; b.lens.zoom = 0.024 * k; trail(b, { k: 0.8 });
  },
  lite(b, p, x) {
    const made = seg(p, 0.1, 0.42), f = 1 - seg(p, 0.75, 0.95), arm = armName((x.arm || { kind: 'claw' }) as Arm), cut = seg(p, 0.46, 0.62), at: V3 = [0.7 - 1.3 * out(cut), 0.1 - 0.35 * out(cut), 0.3], m = turn(0.1, 0.3 * (1 - cut), -0.5 * out(cut));
    b.bits({ n: 1500, way: 'form', thing: arm, age: p * 1.9 * 1.3, life: 0.95, r: [1.2, 2.6], w: 2.4, drag: 3, spr: 'square', size: [0.008, 0.026], at, m, fit: [0.95, 0.95, 0, 0], br: 1.4 * (1 - seg(p, 0.3, 0.45)), seed: 5 }).prop(arm, { size: 0.95, at, m, dis: 1 - made * f, halo: 0.3, rim: 0.8, em: 0.12, sweep: -0.2 + 1.6 * seg(p, 0.2, 0.5), flash: 0.5 * hump(p, 0.36, 0.42, 0.5) }); if (cut > 0) b.field('slash', { x: [4, clamp(cut * 0.6 + 0.4 * seg(p, 0.6, 0.9)), 1.5, 0.3], y: [0, 0.05, 1], k: 1.1 * f });
    for (const h of [0.24, 0.33, 0.42]) { const s = (p - h) * 1.9; if (s > 0) b.spray(s, { at, n: 70, v: 2.8, life: 0.5, grav: 3, size: 0.8, c: [[1, 0.95, 0.85], [1, 0.75, 0.4], [0.7, 0.85, 1]], seed: h * 90 }); }
  },
};
