// 水：整页沉到水底，抬头看水面。三叉戟从远处冲着眼睛扎过来，三个尖快顶到镜头了，一收，直直砸到底；
// 水全立起来绕着它转，镜头跟着绕；最后往后一带、朝镜头一抡，整团水拍在玻璃上。
import { inn, io, out, TAU } from '../kit';
import { boxes, heft, lift } from './boxes';
import { camera, HOME, linger, pose, ring, run, rush, swish, upon, type Key } from './move';
import { aim, burst, clamp, go, hero, jolt, lerp, recede, safe, shafts, span } from './stage';
import { hump, seg, type Puff, type Scene, type V3 } from './scene';
import { stand, trail, type Play } from './sig-kit';

/** 三股水绕着戟杆盘上去。g 长到几成，r 盘多宽 */
function coils(b: Scene, at: V3, top: number, low: number, r: number, g: number, k: number, wide: number) {
  if (g <= 0.02 || k <= 0.02) return; const t = b.t;
  for (let j = 0; j < 3; j++) {
    const N = 46, P: V3[] = []; for (let i = 0; i <= N; i++) { const f = (i / N) * g, a = (j / 3) * TAU + f * 7.4 - t * 2.6, w = r * (1.15 - 0.55 * f) * (1 + 0.1 * Math.sin(t * 2 + f * 9 + j)); P.push([at[0] + Math.cos(a) * w, at[1] + lerp(low, top, f), at[2] + Math.sin(a) * w * 0.95]); }
    // 绕到背后的那半圈画在戟后面看不出来，就让它细一点
    b.stream(P, { wide: (f) => wide * (0.5 + 0.7 * Math.sin(Math.min(1, f * 1.2) * 2.6)) * (0.72 + 0.4 * clamp(P[Math.round(f * N)][2] / r + 0.5)), k, fade: (f) => clamp(f * 9) * clamp((1 - f) * 9), seed: j, len: 5 });
  }
}
/** 甩出来的水珠：真的一颗颗圆的，飞得快就拉长 */
function beads(b: Scene, s: number, at: V3, n: number, v: number, k: number, seed: number, dir: V3 = [0, 0.7, 0.3], grav = 3.2) {
  if (s <= 0 || s > 1.4) return; const L = []; for (let i = 0; i < n; i++) { const r = (j: number) => b.r(i + seed * 60, 160 + j), a = r(1) * TAU, z = r(2) * 2 - 1, q = Math.sqrt(1 - z * z), V = v * (0.35 + r(3)), e = (1 - Math.exp(-1.5 * s)) / 1.5, vx = (Math.cos(a) * q + dir[0]) * V, vy = (Math.sin(a) * q + dir[1]) * V, y = at[1] + vy * e - 0.5 * grav * s * s, sy = vy * Math.exp(-1.5 * s) - grav * s, sx = vx * Math.exp(-1.5 * s), sp = Math.hypot(sx, sy); L.push({ at: [at[0] + vx * e, y, Math.min(2, at[2] + (z * 0.5 + dir[2]) * V * e)] as V3, size: 0.01 + 0.032 * r(5) ** 3, k: k * (1 - seg(s, 0.9, 1.4)) * 1.3, long: 1 + Math.min(1.2, sp * 0.22), rot: Math.atan2(sy, sx) - Math.PI / 2 }); } b.drops(L);
}

/** 页面上的框也泡在水里：水漫过来就松开、慢慢漂；戟一砸全被水掀起来，绕着戟打转；最后跟着那一巴掌糊在玻璃上，贴一会儿，再自己滑回原来的地方 */
function adrift(b: Scene, p: number, o: { lv: number; hit: number; slap: number }) {
  const { hit, slap } = o, t = b.t, all = boxes(b, 16, 26, 14), n = all.length; if (p > 0.93) return;
  b.slabs(lift(b, all, (q, i, c) => {
    const w = heft(b, q), r = (j: number) => b.r(i, 170 + j), home = b.on(...c), soak = p < hit ? io(clamp((o.lv - (b.h - c[1])) / 150)) : 1, up = out(seg(p, hit, hit + 0.05 + 0.03 * r(0))), all_ = io(seg(p, 0.6, slap - 0.01)), heavy = w > 0.6;
    // 漂着
    const bob: V3 = [0.05 * Math.sin(t * 1.1 + i * 1.7), 0.05 + 0.05 * Math.sin(t * 1.5 + i * 2.3), 0.1 + 0.04 * Math.sin(t * 1.3 + i)], sw = 0.16 * Math.sin(t * 1.2 + i * 2.1);
    // 绕着戟转
    const a0 = Math.atan2(home[1], home[0]) + r(1), a = a0 - 1.2 * up - (p - hit) * b.dur * (3.2 + r(2)) - 2.4 * all_, R = lerp(1.0 + 0.3 * r(3), 0.62, all_), ring: V3 = heavy ? [home[0] * 0.92 + 0.1 * Math.sin(t * 5 + i), home[1] * 0.9 + 0.3 * up + 0.08 * Math.cos(t * 4 + i), 0.16] : [Math.cos(a) * R * b.ex * 0.86, lerp(-1.25, 1.35, (i + 0.5) / n) + 0.12 * Math.sin(t * 3 + i), Math.sin(a) * R * 0.75 + 0.1];
    // 糊在玻璃上 → 滑回去
    const hold = out(seg(p, slap - 0.012, slap + 0.012)), back_ = io(seg(p, slap + 0.055 + 0.05 * r(4), slap + 0.15 + 0.05 * r(4))), slide = Math.max(0, p - slap) * b.dur * 0.22 * (0.5 + r(5)), glass: V3 = [(r(6) - 0.5) * 1.25 * b.ex, (r(7) - 0.45) * 2.2 - slide, heavy ? 0.32 : 0.6];
    let at: V3 = [home[0] + bob[0] * soak, home[1] + bob[1] * soak, bob[2] * soak]; at = go(at, ring, up); at = go(at, glass, hold); at = go(at, [home[0], home[1], 0], back_); const e = Math.max(soak * (1 - up), up * (1 - back_)); if (e < 0.004 && back_ >= 1) return null;
    const spin = up * (1 - hold), z = (1 - back_) * hold;
    return { e: 1, up: 0, at: [at[0] - home[0], at[1] - home[1], at[2]], pit: 0.85 * clamp(e * 5), shade: 0.5, rx: (sw * soak * (1 - up)) + spin * (heavy ? 0.35 * Math.sin(t * 4 + i) : 0.5 * Math.sin(a * 2 + i)), ry: spin * (heavy ? 0.4 * Math.cos(t * 3.4 + i) : 1.05 * Math.cos(a)), rz: sw * 0.8 * soak * (1 - up) + spin * 0.5 * Math.sin(t * 2.6 + i * 2) + (r(8) - 0.5) * 1.1 * z, lit: (1.05 + 0.25 * up * (1 - back_)) / Math.max(0.5, b.amb), size: heavy ? 1 - 0.18 * up * (1 - back_) : 1 };
  }));
}

/** 戟的姿势：[杆子中间那一点 x y z，尖朝哪儿 x y z，绕自己转，多大]。dn：屏幕底在哪儿 */
const grip = (dn: number): Key[] => [[0.10, [4.2, 5.0, -4.0, -0.50, -0.66, 0.56, -2.6, 2.6]], [0.24, [1.05, 1.30, -0.62, -0.50, -0.66, 0.56, -0.5, 2.6], 'out'], [0.315, [0.95, 1.10, -0.10, -0.50, -0.65, 0.57, -0.2, 2.6]], [0.346, [0.92, 1.75, -0.55, -0.42, -0.74, 0.52, -0.1, 2.5]], [0.375, [0.0, -dn + 1.72, 0.42, 0.02, -0.97, -0.25, 0.6, 1.6], 'in'], [0.405, [0.0, -dn + 1.72, 0.42, 0.02, -0.97, -0.25, 0.7, 1.6]],
  [0.452, [0.10, -0.42, 0.10, 0.80, -0.10, 0.60, 3.8, 1.55], 'in'], [0.51, [0, -0.20, 0.10, 0.05, 0.97, -0.24, 4.6, 1.5], 'over'], [0.60, [0, -0.14, 0.12, -0.05, 0.97, -0.25, 6.4, 1.5]], [0.655, [0.50, -0.30, -0.10, 0.30, 0.52, -0.80, 6.6, 1.5]], [0.668, [0.53, -0.32, -0.14, 0.32, 0.50, -0.81, 6.6, 1.5]], [0.70, [0.72, -1.34, -0.50, -0.40, 0.62, 0.68, 6.5, 2.2], 'whip'], [0.725, [0.72, -1.38, -0.62, -0.40, 0.62, 0.68, 6.5, 2.2]], [0.775, [0.40, -1.6, -2.6, 0.1, 0.45, 0.88, 6.8, 1.5], 'in']];
const SHOT: Key[] = [[0, HOME], [0.14, [-0.12, -0.26, 0.04, 0, 0, 0, 1.6], 'out'], [0.30, [0.14, -0.32, -0.03, 0, 0, 0, 1.75]], [0.346, [0.16, -0.34, -0.04, 0, 0, -0.05, 1.8]], [0.378, [-0.08, 0.32, 0.05, 0, 0.08, -0.05, 1.75], 'whip'], [0.45, [-0.44, 0.12, 0.02, 0, 0, -0.05, 1.65]], [0.60, [0.44, -0.04, -0.02, 0, 0, 0, 1.65]], [0.662, [0.34, -0.10, 0.10, 0, 0, -0.35, 1.85]], [0.702, [-0.08, 0.05, -0.05, 0, 0, 0, 1.9], 'whip'], [0.79, [0.10, 0.06, 0, 0, 0, 0, 1.35]], [0.885, HOME], [1, HOME]];

const SMALL: Key[] = [[0, [-0.7, -3.0, 0.2, 0.3, 0.9, 0.2, -4.5, 0.80]], [0.20, [0, -0.32, -0.10, 0.05, 0.97, 0.24, 0, 0.82], 'over'], [0.40, [0, -0.28, -0.10, -0.03, 0.97, 0.24, 0.3, 0.82]], [0.53, [0.44, -0.30, -0.22, 0.36, 0.90, -0.10, 0.4, 0.88]], [0.60, [0.30, -0.46, 0.10, -0.42, 0.58, 0.70, 0.05, 0.94], 'in'], [0.64, [0.32, -0.50, 0.06, -0.42, 0.55, 0.72, 0, 0.94], 'out'], [1, [0.34, -0.54, 0.02, -0.38, 0.62, 0.68, 0, 0.94]]];
export const tide: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, hit = 0.375, spinUp = 0.44, slap = 0.7, s1 = (p - hit) * D, s2 = (p - slap) * D, H = b.h, S = stand(b), egg = b.combo >= 3; b.edge = [0.35, 0.85, 1]; b.key = [0.9, 1, 1.08];
    const G = grip(b.down), F_ = (q: number) => pose(q, G), W = F_(p), tip = upon(W, W.size * 0.98); void S;
    { const q = run(p, SHOT); q[1] += 0.10 * ring(s1, 3, 4) + 0.06 * ring(s2, 3.4, 4); q[2] += 0.03 * ring(s1, 3.8, 4); camera(b, 0, [[0, q]], { piv: [0, -0.2, 0], hand: 1 }); }
    // 水位：先从底下漫上来，没过头顶；戟砸下来那一下，全被抽上去
    const rise = io(seg(p, 0.0, 0.17)), drain = out(seg(p, hit - 0.01, hit + 0.075)), lv = (H + 90) * rise * (1 - drain), under = clamp((lv - H * 0.35) / (H * 0.6));
    if (lv > 1) b.sea = [lv, 26 * Math.sin(t * 1.7) * (1 - rise * 0.5), 9 + 16 * (1 - rise) + 30 * drain, 0.62 + 0.78 * drain];
    const dark = 0.42 * span(p, 0.02, 0.16, 0.74, 0.95) + 0.18 * span(p, hit, hit + 0.05, 0.62, 0.8); b.sun = [-0.4, 0.9, 0.7];
    const glass = s2 > 0 ? (1 - seg(p, 0.74, 0.86)) * clamp(s2 * 16) : 0, drops = s2 > 0 ? (1 - io(seg(p, 0.88, 0.97))) * clamp(s2 * 5) : 0;
    if (s2 > 0) { b.sheet('tide', [0, 0, 0, 0], [0, 0, 0, 1], [glass, drops, 0, 0.7], [0, 0, 0, 0]); b.amb = 1 - dark; b.post.front = clamp(dark * 3); } else recede(b, dark, 0.32 * span(p, hit - 0.06, hit, 0.6, 0.69), 0, 0.5 * span(p, 0.1, 0.2, 0.6, 0.7));
    adrift(b, p, { lv, hit, slap });
    // 水底：头顶斜着打下来的光、一串串往上冒的气泡、浮着的细沙
    if (under > 0.01 && p < hit + 0.05) {
      const k = under * (1 - drain); shafts(b, 0.95 * k, { n: 7, lean: 0.3, wide: 0.24, c: [0.55, 0.9, 1] });
      b.bits({ n: 70, way: 'fall', spr: 'bubble', box: [b.ex, 2.6, 1.4], at: [0, -0.6, 0], dir: [0.05, 1, 0], v: [0.35, 1.1], w: 0.10, size: [0.012, 0.06], br: 0.9 * k, tw: 0.2 }).bits({ n: 220, way: 'fall', box: [b.ex, 2.8, 1.2], dir: [0.2, 0.25, 0], v: [0.02, 0.1], size: [0.004, 0.012], br: 0.8 * k, tw: 0.8 });
    }
    const up = seg(p, hit + 0.03, spinUp + 0.05), pull = io(seg(p, 0.6, slap - 0.012));
    // 三叉戟从头到尾只有一把：冲着眼睛来、砸到底、翻个身竖起来、往后一带、朝镜头抡
    const come = seg(p, 0.10, 0.16), show = up * (1 - seg(p, 0.745, 0.775)); rush(b, 0.5 * hump(p, 0.14, 0.28, 0.33) + 0.8 * hump(p, 0.67, slap - 0.004, slap + 0.04), { v: 11, c: [0.6, 0.92, 1], r: [0.8, 2.6] });
    if (come > 0 && p < 0.775) hero(b, x, 'trident', { size: W.size, m: W.m, at: W.at, k: clamp(come * 2) * (1 - seg(p, 0.745, 0.775)), layer: p < hit || p > 0.664 ? 'dry' : 'main', halo: 0.10 + 0.4 * pull, sweep: p < hit ? -0.3 + 2.4 * seg(p, 0.16, 0.32) : -0.3 + 2 * seg(p, 0.47, 0.6), flash: 0.12 * pull, ...swish(b, F_, p, 0.0055, 1) });
    if (p < hit && come > 0) { const e = seg(p, 0.14, 0.3), f = b.see(tip); b.bits({ n: 420, way: 'burst', spr: ['bubble', 'glow'], life: 0.8, at: tip, dir: [0, 1.2, -0.8], cone: 0.45, v: [0.4, 2.2], drag: 1.6, grav: -1.2, turb: 0.4, size: [0.008, 0.045], br: 1.3 * e }); b.glow(f[0], f[1], 0.5 * Math.min(2, f[2]), 0.45 * e); }
    // 砸到底：水全炸起来
    if (s1 > 0) {
      const y = -b.down + 0.75, F = s1 * 24; jolt(b, s1, 1.5);
      const L: Puff[] = [{ at: [0, y + 0.8, 0.7], size: 1.35, wide: 1.25, f: F * 0.8, k: 1 }, { at: [-0.75, y + 0.35, 0.2], size: 0.95, wide: 1.2, f: F * 0.75 - 1, k: 0.9, flip: true }, { at: [0.8, y + 0.4, 0.3], size: 1.0, wide: 1.2, f: F * 0.7 - 1.6, k: 0.9 }]; b.puffs('crown', L.filter((q) => q.f > 0), { wet: 1.15 });
      beads(b, s1, [0, y, 0.4], 90, 5.4, 1, 1, [0, 1.1, 0.35], 6.5); b.wave(seg(s1, 0, 0.6), 3.4, { at: [0, y], w: 0.09, push: 0.075, flat: 0.5, k: 0.5 });
      b.bits({ n: 900, age: s1, life: 1.1, at: [0, y, 0.2], dir: [0, 1.3, 0.2], cone: 0.7, v: [0.6, 5.6], drag: 1.7, grav: 5, size: [0.005, 0.016], long: 1.2, br: 1.2, c: [[1, 1, 1], [0.8, 0.95, 1], b.A] }); b.post.flash = Math.max(b.post.flash, 0.22 * Math.exp(-s1 * 14));
    }
    // 水立起来：戟竖在当中，三股水绕着它越转越快
    if (show > 0) {
      const at: V3 = [0, -0.16, 0.05], g = out(seg(p, spinUp - 0.03, 0.56)), k = show * (1 - seg(p, slap - 0.02, slap + 0.01));
      coils(b, at, 1.55, -1.6, 1.10 - 0.45 * pull, g, k * (1 - pull * 0.4), 0.11);
      // 三股在戟尖上拧成一股：越攒越大的一团水，跟着尖一起抡过来
      const ball = io(seg(p, 0.56, 0.66)) * (1 - seg(p, slap - 0.002, slap + 0.02)); if (ball > 0) { const z1 = Math.min(1.25, 1.5 / b.see(tip)[2] ** 0.8); b.puffs('slam', Array.from({ length: 11 }, (_, i) => ({ at: [tip[0] + Math.cos(t * 5 + i * 1.05) * 0.2 * ball * z1, tip[1] + Math.sin(t * 6 + i * 1.9) * 0.18 * ball * z1, tip[2] - 0.12 + 0.1 * Math.sin(i * 2.2)] as V3, size: 0.115 * ball * z1 * (0.8 + 0.4 * b.r(i, 4)), f: -1, k: 0.5 })), { wet: 1 }); const c = b.see(tip); b.glow(c[0], c[1], 0.9, 0.7 * ball); }
      b.bits({ n: 260, way: 'orbit', r: [0.7, 1.7], box: [0, 1.6, 0], at, w: 6.2, size: [0.005, 0.016], long: 1.4, tw: 0.6, br: 1.3 * k * g, m: aim(1.25, 0, 0.1), c: [[1, 1, 1], b.W, b.A] }); shafts(b, 0.2 * k, { n: 4, wide: 0.3, c: [0.5, 0.85, 1], seed: 3 });
    }
    // 尖抡过来的那一路，水跟在后头，越近越粗
    if (p > 0.67 && p < slap + 0.02) { const P: V3[] = Array.from({ length: 40 }, (_, i) => { const o = F_(lerp(0.664, Math.min(p, slap), i / 39)); return upon(o, o.size * (0.98 + 0.05 * Math.sin(i * 0.7))); }); b.stream(P, { wide: (f) => 0.03 + 0.08 * f ** 1.3, k: 0.9, fade: (f) => clamp(f * 5) * clamp((1 - f) * 10), len: 4, seed: 7 }); }
    if (s2 > 0) {
      const F = s2 * 21; jolt(b, s2, 1.9, 11); b.puffs('slam', [{ at: [0.05, 0.12, 0.6], size: 1.65, f: F + 1.5, k: 1.2, rot: 0.4 }, { at: [-0.35, -0.70, 0.45], size: 1.1, f: F * 0.9 + 0.5, k: 1, rot: 2.1, flip: true }], { wet: 1.2, k: 1 - seg(s2, 0.3, 0.6) });
      beads(b, s2, [0, 0.1, 0.6], 60, 4.2, 1, 5, [0, 0.1, 0.5], 4); b.post.flash = Math.max(b.post.flash, 0.4 * Math.exp(-s2 * 13)); b.wave(seg(s2, 0, 0.5), 3.2, { at: [0, 0.1], w: 0.07, push: 0.09, k: 0.4 });
    }
    // 彩蛋：笑没了。水面一下子平得像镜子，一条极细的高压水线直直切过去
    if (egg) { const f = span(p, 0.76, 0.79, 0.9, 0.93), cut = seg(p, 0.82, 0.835), sc = (p - 0.835) * D; if (f > 0) { b.sea = [H * 0.5 * io(f), 0, 0.4, 0.6]; b.amb *= 1 - 0.35 * f; } if (cut > 0 && f > 0) { const a: V3 = [-b.ex - 0.2, 0.9, 0.3], c: V3 = [b.ex + 0.2, -0.3, 0.3], q = go(a, c, cut); b.stream([a, go(a, q, 0.33), go(a, q, 0.66), q], { wide: () => 0.022, k: 2.4 * (1 - seg(p, 0.86, 0.9)), len: 1 }).wire([a, q], 0.03, 2.4 * Math.exp(-Math.max(0, sc) * 6)); if (sc > 0) { b.sheet('grow', [0, 9 * Math.exp(-sc * 3), 0.42, 0.26]); burst(b, ['ice0'], 0, { n: 0, at: [0, 0, 0], v: [0, 0], size: [0, 0], mat: 'ice' }); beads(b, sc, [0, 0.3, 0.3], 40, 3, 1, 9); } } }
    b.post.chroma = 0.0022 * under; b.post.bloom = 1.05; safe(b);
    trail(b, { k: 0.5 });
  },
  lite(b, p, x) {
    // 短的一版：戟打着旋从水里升起来，三股水绕着它盘；往后一引，三个尖冲着镜头扎过来，水花糊你一脸
    const D = 1.9, hit = 0.60, f = 1 - io(seg(p, 0.80, 0.96)), s0 = (p - 0.10) * D, s = (p - hit) * D, F = (q: number) => pose(linger(q, 0.59, 0.03), SMALL), n = F(p); b.edge = [0.35, 0.85, 1]; b.look({ wide: 1.75, yaw: -0.22 + 0.40 * io(seg(p, 0.05, 0.6)), pitch: -0.10 });
    coils(b, [0, -0.1, -0.05], 1.1, -1.1, 0.80, out(seg(p, 0.12, 0.40)) * (1 - inn(seg(p, 0.48, 0.58))), f, 0.09); hero(b, x, 'trident', { size: n.size, m: n.m, at: n.at, ...swish(b, F, p, 0.012, 1), k: f, halo: 0.25, sweep: -0.3 + 2.2 * seg(p, 0.15, 0.6) });
    if (s0 > 0 && s0 < 0.9) { b.puffs('crown', [{ at: [0, -0.62, 0.2], size: 0.85, wide: 1.4, f: s0 * 21, k: 1 }], { wet: 1.1, k: f }); beads(b, s0, [0, -0.7, 0.2], 40, 3.4, f, 3, [0, 1.1, 0.2], 5); }
    rush(b, 0.7 * hump(p, 0.54, hit, hit + 0.12), { v: 12, c: [0.8, 0.96, 1], r: [0.4, 2.2] }); if (s > 0) { const q = upon(n, n.size), c = b.see(q); b.puffs('crown', [{ at: [q[0], q[1] - 0.05, q[2] - 0.25], size: 0.42, wide: 1.5, f: s * 24, k: 1 }], { wet: 1.2, k: f }).star(c[0], c[1], 0.6, 1.5 * Math.exp(-s * 11), [0.9, 1, 1]).wave(seg(s, 0, 0.5), 2.6, { at: [c[0], c[1]], w: 0.07, push: 0.07, k: 0.12 }); beads(b, s, [q[0], q[1], q[2] - 0.2], 60, 2.4, f, 8, [0, 0.4, 1.0], 3); }
    b.bits({ n: 120, way: 'orbit', r: [0.8, 1.3], box: [0, 0.8, 0], w: 3, size: [0.005, 0.014], long: 1.2, tw: 0.6, br: 1.2 * f, m: aim(1.2, 0, 0.1) });
  },
};
