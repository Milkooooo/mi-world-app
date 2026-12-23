// 水：整页沉到水底，三叉戟从头顶砸下来，水全立起来绕着它转，最后一股脑拍在屏幕玻璃上。
import { back, inn, io, out, TAU } from '../kit';
import { boxes, heft, lift } from './boxes';
import { aim, along, burst, clamp, flat, go, hero, jolt, lerp, recede, safe, shafts, span } from './stage';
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
    const hold = out(seg(p, slap - 0.012, slap + 0.012)), back_ = io(seg(p, slap + 0.055 + 0.05 * r(4), slap + 0.15 + 0.05 * r(4))), slide = Math.max(0, p - slap) * b.dur * 0.22 * (0.5 + r(5)), glass: V3 = [(r(6) - 0.5) * 1.25 * b.ex, (r(7) - 0.45) * 2.2 - slide, heavy ? 0.45 : 0.85];
    let at: V3 = [home[0] + bob[0] * soak, home[1] + bob[1] * soak, bob[2] * soak]; at = go(at, ring, up); at = go(at, glass, hold); at = go(at, [home[0], home[1], 0], back_); const e = Math.max(soak * (1 - up), up * (1 - back_)); if (e < 0.004 && back_ >= 1) return null;
    const spin = up * (1 - hold), z = (1 - back_) * hold;
    return { e: 1, up: 0, at: [at[0] - home[0], at[1] - home[1], at[2]], pit: 0.85 * clamp(e * 5), shade: 0.5, rx: (sw * soak * (1 - up)) + spin * (heavy ? 0.35 * Math.sin(t * 4 + i) : 0.5 * Math.sin(a * 2 + i)), ry: spin * (heavy ? 0.4 * Math.cos(t * 3.4 + i) : 1.05 * Math.cos(a)), rz: sw * 0.8 * soak * (1 - up) + spin * 0.5 * Math.sin(t * 2.6 + i * 2) + (r(8) - 0.5) * 1.1 * z, lit: (1.05 + 0.25 * up * (1 - back_)) / Math.max(0.5, b.amb), size: heavy ? 1 - 0.18 * up * (1 - back_) : 1 };
  }));
}

export const tide: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, hit = 0.375, spinUp = 0.44, slap = 0.7, s1 = (p - hit) * D, s2 = (p - slap) * D, H = b.h, S = stand(b), egg = b.combo >= 3; b.edge = [0.35, 0.85, 1]; b.key = [0.9, 1, 1.08];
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
    // 三叉戟：头朝下，从水面外头扎进来，越来越近
    const fallK = seg(p, 0.13, hit), e = 0.42 * io(seg(fallK, 0, 0.72)) + 0.58 * inn(seg(fallK, 0.66, 1));
    if (p < hit + 0.012 && fallK > 0) {
      const at = go([0.42, b.up + 1.9, -0.9], [0, -b.down + 1.35, 0.55], e), m = aim(-0.32 + 0.3 * e, 0.55 * Math.sin(p * 21) * (1 - e) + 0.2, Math.PI - 0.24 * (1 - e)), tip = along(m, at, 1.75);
      hero(b, x, 'trident', { size: 1.75, m, at, layer: 'dry', sweep: -0.3 + 2.4 * seg(p, 0.2, 0.34), halo: 0.12, ghosts: e > 0.5 ? [1, 2, 3, 4].map((i) => ({ m, at: [at[0], at[1] + i * 0.28 * seg(e, 0.5, 1), at[2] - i * 0.1] as V3, k: 0.2 * (1 - i / 5) })) : undefined });
      // 戟尖带下来的一串气泡
      b.bits({ n: 420, way: 'burst', spr: ['bubble', 'glow'], life: 0.8, at: tip, dir: [0, 1.6, 0], cone: 0.45, v: [0.4, 2.2], drag: 1.6, grav: -1.2, turb: 0.4, size: [0.008, 0.045], br: 1.3 * seg(fallK, 0.05, 0.3) });
      const f = flat(tip); b.glow(f[0], f[1], 0.8, 0.5 * e);
    }
    // 砸到底：水全炸起来
    if (s1 > 0) {
      const y = -b.down + 0.75, F = s1 * 24; jolt(b, s1, 1.5);
      const L: Puff[] = [{ at: [0, y + 0.8, 0.7], size: 1.35, wide: 1.25, f: F * 0.8, k: 1 }, { at: [-0.75, y + 0.35, 0.2], size: 0.95, wide: 1.2, f: F * 0.75 - 1, k: 0.9, flip: true }, { at: [0.8, y + 0.4, 0.3], size: 1.0, wide: 1.2, f: F * 0.7 - 1.6, k: 0.9 }]; b.puffs('crown', L.filter((q) => q.f > 0), { wet: 1.15 });
      beads(b, s1, [0, y, 0.4], 90, 5.4, 1, 1, [0, 1.1, 0.35], 6.5); b.wave(seg(s1, 0, 0.6), 3.4, { at: [0, y], w: 0.09, push: 0.075, flat: 0.5, k: 0.5 });
      b.bits({ n: 900, age: s1, life: 1.1, at: [0, y, 0.2], dir: [0, 1.3, 0.2], cone: 0.7, v: [0.6, 5.6], drag: 1.7, grav: 5, size: [0.005, 0.016], long: 1.2, br: 1.2, c: [[1, 1, 1], [0.8, 0.95, 1], b.A] }); b.post.flash = Math.max(b.post.flash, 0.22 * Math.exp(-s1 * 14));
    }
    // 水立起来：戟竖在当中，三股水绕着它越转越快
    const up = seg(p, hit + 0.02, spinUp + 0.03), pull = io(seg(p, 0.6, slap - 0.012)), show = up * (1 - seg(p, slap - 0.02, slap + 0.01));
    if (show > 0) {
      const at = go([0, -b.down + 0.4, 0.3], [0, S.y - 0.62, 0.25], back(up)), sw = seg(p, 0.605, 0.655), Z = -1.25 * io(sw) + 2.6 * inn(seg(p, 0.655, slap)), m = aim(0.12, 0.42 * Math.sin(t * 1.9), Z * 0.62 + 0.03 * Math.sin(t * 7)), z = 1.7, g = out(seg(p, spinUp - 0.03, 0.56));
      coils(b, at, 1.5, -1.55, 0.92 - 0.34 * pull, g, show * (1 - pull * 0.25), 0.115);
      hero(b, x, 'trident', { size: z, m, at, k: show, halo: 0.1 + 0.4 * pull, sweep: -0.3 + 2 * seg(p, 0.47, 0.6), flash: 0.12 * pull });
      // 三股在戟尖上拧成一股：越攒越大的一团水
      const tip = along(m, at, z * 0.98), ball = io(seg(p, 0.55, 0.655)); if (ball > 0) { b.puffs('slam', Array.from({ length: 6 }, (_, i) => ({ at: [tip[0] + Math.cos(t * 5 + i * 1.05) * 0.16 * ball, tip[1] + Math.sin(t * 6 + i * 1.9) * 0.14 * ball, tip[2] + 0.1] as V3, size: 0.24 * ball * (0.8 + 0.4 * b.r(i, 4)), f: -1, k: 0.5 })), { wet: 1 }); b.glow(...(flat(tip).slice(0, 2) as [number, number]), 0.9, 0.7 * ball); }
      b.bits({ n: 260, way: 'orbit', r: [0.7, 1.5], box: [0, 1.6, 0], at, w: 6.2, size: [0.005, 0.016], long: 1.4, tw: 0.6, br: 1.3 * show * g, m: aim(1.25, 0, 0.1), c: [[1, 1, 1], b.W, b.A] }); shafts(b, 0.2 * show, { n: 4, wide: 0.3, c: [0.5, 0.85, 1], seed: 3 });
    }
    // 横着抡过来，一股脑拍在玻璃上
    if (p > 0.655 && p < slap + 0.02) { const e2 = seg(p, 0.655, slap), P: V3[] = Array.from({ length: 40 }, (_, i) => { const f = (i / 39) * e2, a = 2.5 - f * 3.3; return [Math.cos(a) * (1.7 - 0.9 * f), 1.0 + Math.sin(a) * 1.0 - f * 1.1, 0.1 + 1.35 * f ** 1.4]; }); b.stream(P, { wide: (f) => 0.05 + 0.34 * f ** 1.3, k: 1.1, fade: (f) => clamp(f * 5) * clamp((1 - f) * 10), len: 4, seed: 7 }); }
    if (s2 > 0) {
      const F = s2 * 21; jolt(b, s2, 1.9, 11); b.puffs('slam', [{ at: [0.05, 0.15, 1.1], size: 1.75, f: F + 1.5, k: 1.2, rot: 0.4 }, { at: [-0.35, -0.75, 0.9], size: 1.15, f: F * 0.9 + 0.5, k: 1, rot: 2.1, flip: true }], { wet: 1.2, k: 1 - seg(s2, 0.3, 0.6) });
      beads(b, s2, [0, 0.1, 1.0], 60, 4.2, 1, 5, [0, 0.1, 0.5], 4); b.post.flash = Math.max(b.post.flash, 0.4 * Math.exp(-s2 * 13)); b.wave(seg(s2, 0, 0.5), 3.2, { at: [0, 0.1], w: 0.07, push: 0.09, k: 0.4 });
    }
    // 彩蛋：笑没了。水面一下子平得像镜子，一条极细的高压水线直直切过去
    if (egg) { const f = span(p, 0.76, 0.79, 0.9, 0.93), cut = seg(p, 0.82, 0.835), sc = (p - 0.835) * D; if (f > 0) { b.sea = [H * 0.5 * io(f), 0, 0.4, 0.6]; b.amb *= 1 - 0.35 * f; } if (cut > 0 && f > 0) { const a: V3 = [-b.ex - 0.2, 0.9, 0.3], c: V3 = [b.ex + 0.2, -0.3, 0.3], q = go(a, c, cut); b.stream([a, go(a, q, 0.33), go(a, q, 0.66), q], { wide: () => 0.022, k: 2.4 * (1 - seg(p, 0.86, 0.9)), len: 1 }).wire([a, q], 0.03, 2.4 * Math.exp(-Math.max(0, sc) * 6)); if (sc > 0) { b.sheet('grow', [0, 9 * Math.exp(-sc * 3), 0.42, 0.26]); burst(b, ['ice0'], 0, { n: 0, at: [0, 0, 0], v: [0, 0], size: [0, 0], mat: 'ice' }); beads(b, sc, [0, 0.3, 0.3], 40, 3, 1, 9); } } }
    b.post.chroma = 0.0022 * under; b.post.bloom = 1.05; b.lens.zoom += 0.05 * io(seg(p, 0.1, hit)) * (1 - drain) + 0.05 * hump(p, 0.5, slap, slap + 0.05); b.lens.roll += -0.05 * io(seg(p, 0.6, 0.655)) * (1 - seg(p, slap, slap + 0.06)); safe(b);
    trail(b, { k: 0.5 });
  },
  lite(b, p, x) {
    // 开场：戟从下面顶出来，带起一圈水，水珠落完就收
    const D = 1.9, e = back(seg(p, 0.02, 0.2)), f = 1 - io(seg(p, 0.74, 0.95)), s = (p - 0.14) * D, t = b.t, at: V3 = [0, -1.7 + 1.65 * e, 0.1], m = aim(0.1, 0.5 * Math.cos(p * 5), 0.1); b.edge = [0.35, 0.85, 1];
    coils(b, [0, -0.1, 0.1], 1.1, -1.1, 0.95, out(seg(p, 0.16, 0.5)), f, 0.1); hero(b, x, 'trident', { size: 1.15, m, at, k: f, halo: 0.4, sweep: -0.3 + 2.2 * seg(p, 0.15, 0.6) });
    if (s > 0) { b.puffs('crown', [{ at: [0, -0.55, 0.3], size: 0.85, wide: 1.4, f: s * 21, k: 1 }], { wet: 1.1, k: f }); beads(b, s, [0, -0.7, 0.2], 40, 3.4, f, 3, [0, 1.1, 0.2], 5); }
    b.bits({ n: 120, way: 'orbit', r: [0.8, 1.3], box: [0, 0.8, 0], w: 3, size: [0.005, 0.014], long: 1.2, tw: 0.6, br: 1.2 * f, m: aim(1.2, 0, 0.1) }); void t;
  },
};
