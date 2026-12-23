// 扑克牌戏法：两只手拉牌、单手开扇、整副甩向镜头、牌阵绕身，最后两指夹着一张怼到眼前翻开。
import { back, inn, io, out, TAU } from '../kit';
import { ACE, BACK, type Leaf } from './deck';
import { between, joints, POSES, tipOf, type HandOpt } from './hand';
import { clamp, hump, mulM, seg, turn, type Scene, type V3 } from './scene';

const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** 手拿着东西：先画手掌和四指，再画牌，最后大拇指压在上面 */
function grip(b: Scene, h: HandOpt, leaves: Leaf[], lit: V3) { b.hand({ ...h, part: 'rest', lit }); b.deck(leaves, { lit }); b.hand({ ...h, part: 'thumb', lit }); }
/** 一把扇子：open 开到几成；pivot 牌脚在哪儿 */
function fanOf(b: Scene, n: number, pivot: V3, size: number, open: number, lean: number, tilt: Float32Array, k = 1): Leaf[] {
  return Array.from({ length: n }, (_, i) => {
    const f = n > 1 ? i / (n - 1) - 0.5 : 0, a = lean - f * 2.5 * open, pass = ((b.t * 0.55) % 1.6) - 0.3 - i / n, wave = Math.exp(-pass * pass * 60), m = mulM(tilt, turn(0, 0.05, a)), r = size * (0.72 + wave * 0.1);
    return { at: [pivot[0] + m[3] * r, pivot[1] + m[4] * r, pivot[2] + m[5] * r + i * 0.006], m, size, bend: 0.16, face: (i * 5) % 11, em: wave * 0.7, k };
  });
}
/** 平时：一只手懒懒地捻着一把扇子，牌一张张亮过去；一张牌在指间转 */
export function trickIdle(b: Scene) {
  const t = b.t, o = 0.86 + 0.14 * Math.sin(t * 0.9), m = turn(-0.12 + Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.5) * 0.16, 0.1 + Math.sin(t * 0.6) * 0.05), h: HandOpt = { pose: between(POSES.fan, POSES.hold, 0.5 - 0.5 * Math.sin(t * 0.9)), at: [0.12, -0.62, 0], m, size: 0.62 }, d = joints(h), p = mix3(tipOf(d, 0), tipOf(d, 1), 0.5);
  b.glow(0, 0.1, 1.5, 0.35);
  grip(b, h, fanOf(b, 9, [p[0], p[1] - 0.12, p[2]], 0.44, o, 0.06, m), [Math.sin(t * 0.9), 0.9, 1.5]);
  b.bits({ n: 46, way: 'orbit', r: [0.4, 1.25], box: [0, 0.8, 0], w: 0.5, size: [0.008, 0.028], tw: 1, br: 1.7 });
}
/** 起手：右手把一整副牌拉成一道弧，一张追一张飞进左手，合拢，停住 */
export function trickWind(b: Scene, c: number) {
  const rise = out(seg(c, 0, 0.3)), shut = io(seg(c, 0.82, 0.94)), hold = seg(c, 0.94, 1), y = -2.6 + rise * 1.5, w = (1.12 - shut * 0.6) * (0.7 + 0.3 * rise), sway = Math.sin(c * 9) * 0.05, lit: V3 = [0, 0.9, 1.3];
  const R: HandOpt = { pose: between(POSES.open, POSES.hold, 0.35 + 0.6 * shut), at: [w, y + 0.4 * io(seg(c, 0.12, 0.42)) * (1 - shut), 0.1], m: mulM(turn(0, -1.0, 0), turn(-0.15, 0, 0.42 + sway)), size: 0.78, left: true }, L: HandOpt = { pose: between(POSES.open, POSES.hold, 0.5 + 0.45 * shut), at: [-w, y - 0.12, 0.1], m: mulM(turn(0, 1.0, 0), turn(-0.15, 0, -0.42 - sway)), size: 0.78 };
  const r = joints(R), l = joints(L), from = mix3(tipOf(r, 0), tipOf(r, 2), 0.5), to = mix3(tipOf(l, 0), tipOf(l, 2), 0.4), n = 34, all: Leaf[] = [];
  for (let i = 0; i < n; i++) {
    const e = seg(c, 0.16 + (i / n) * 0.34, 0.46 + (i / n) * 0.34), f = e, h = Math.sin(f * Math.PI), p = mix3(from, to, f), a = 1.25 - f * 2.5;
    if (rise < 0.6) continue;
    all.push({ at: [p[0], p[1] + h * 1.5 + (e >= 1 ? i * 0.004 : 0), p[2] + h * 0.35 + i * 0.003], m: turn(-0.5 * h, 0.35 * a * h, a * 0.95 * (1 - shut)), size: 0.3, bend: 0.5 * h + 0.1, face: i % 11, em: h * 0.08, blur: h * 0.12 });
  }
  b.hand({ ...R, part: 'rest', lit }); b.hand({ ...L, part: 'rest', lit });
  b.deck(all, { lit }); b.hand({ ...R, part: 'thumb', lit }); b.hand({ ...L, part: 'thumb', lit });
  b.glow(0, y + 0.9, 1.4 * rise, 0.5 + hold * 1.2).bits({ n: 300, way: 'orbit', r: [0.3, 1.5], box: [0, 0.5, 0], w: 1.4, size: [0.006, 0.02], long: 1.2, br: 1.5 * rise });
}
/** 出手 */
export function trickHit(b: Scene, q: number) {
  const s = b.s, T = (a: number) => (q - a) * b.dur, f = 1 - seg(q, 0.95, 1), P = b.post;
  b.field('stage', { k: 0.5 * f * (1 - seg(q, 0.6, 0.7) * 0.6) });
  // 一、单手开扇：手从下面翻上来，牌唰地铺满半个屏
  if (q < 0.27) {
    const up = back(seg(q, 0, 0.1)), op = back(seg(q, 0.05, 0.15)), cl = inn(seg(q, 0.21, 0.26)), dip = seg(q, 0.17, 0.23), m = turn(-0.15 - dip * 0.55, 0.3 - up * 0.3, 0.55 - up * 0.45), h: HandOpt = { pose: between(POSES.hold, POSES.fan, op), at: [0.1, -2.7 + up * 1.35, 0.1 - dip * 0.7], m, size: 0.92 }, d = joints(h), p = mix3(tipOf(d, 0), tipOf(d, 1), 0.5);
    grip(b, h, fanOf(b, 19, [p[0] - 0.06, p[1] - 0.2, p[2]], 0.62, op * (1 - cl), 0.06, m), [-1.6 + q * 14, 1.2, 1.7]);
    b.spray(T(0.055), { n: 500, v: 4, at: [0, 0.2, 0], dir: [0, 1, 0.2], cone: 0.8, life: 0.9, grav: 0.4, seed: 3 });
    P.chroma += 0.004 * hump(q, 0.05, 0.09, 0.16);
  }
  // 二、甩：整副牌迎着镜头飞过来，近的糊成影子从脸边擦过去
  const thr = T(0.25);
  if (thr > 0 && thr < 1.05) {
    const all: Leaf[] = [];
    for (let i = 0; i < 34; i++) { const g = thr - b.r(i, 1) * 0.36; if (g < 0) continue; const z = -0.3 + g * (5.2 + b.r(i, 2) * 3), a = b.r(i, 3) * TAU, r = (0.12 + b.r(i, 4) * 0.75) * (0.3 + g * 1.5); if (z > 2.95) continue; all.push({ at: [Math.cos(a) * r, -0.25 + Math.sin(a) * r * 1.35 + g * 0.3, z], m: turn(g * (5 + b.r(i, 5) * 9), g * (4 + b.r(i, 6) * 8), a), size: 0.34, bend: 0.35, face: i % 11, blur: clamp((z - 0.9) * 0.45), k: 1 - seg(z, 2.5, 2.95), em: 0.12 }); }
    b.deck(all, { over: true, lit: [0, 0, 2.2] });
    b.field('warp', { k: 0.75 * hump(thr, 0, 0.12, 1), x: [30, 2.6, 0.5], g: 1 }).wave(seg(thr, 0, 0.5), 3.2, { push: 0.08 }); P.chroma += 0.008 * Math.exp(-thr * 4); P.rays = 0.5 * Math.exp(-thr * 3);
  }
  // 三、牌阵：一层层绕着转，中间那只手张开五指往下一压，全停住，再被它一把吸回去
  if (q > 0.36 && q < 0.68) {
    const g = out(seg(q, 0.36, 0.47)), grab = inn(seg(q, 0.575, 0.655)), stop = seg(q, 0.525, 0.555), spin = (Math.min(q, 0.54) - 0.36) * b.dur * 4.6, all: Leaf[] = [], hy = -2.3 + 1.45 * back(seg(q, 0.38, 0.47)), press = hump(q, 0.5, 0.545, 0.6);
    for (let i = 0; i < 48; i++) {
      const ring = i % 3, a = (i / 48) * TAU * 3 + spin * (ring === 1 ? -0.8 : 1) * (1 + ring * 0.16), r = (1.15 + ring * 0.42) * g * (1 - grab), y = (ring - 1) * 0.95 * g + Math.sin(a * 2 + ring) * 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.95;
      all.push({ at: [x, (y + 0.15) * (1 - grab) + (hy + 0.75) * grab, z], m: turn(0.12, -a + 1.57 + (1 - stop) * 0.2, 0.25 * (ring - 1)), size: 0.3 * (1 - grab * 0.35), bend: 0.3, face: i % 11, blur: (1 - stop) * 0.16 * g + grab * 0.4, k: g * (z > 1.7 ? 0.5 : 1), em: stop * 0.25 * (1 - grab) });
    }
    const near = all.filter((l) => l.at[2] > 0.25), lit: V3 = [0, hy + 1.1, 1.1];
    b.glow(0, hy + 0.8, 1.3, 0.4 * g + grab * 1.6).deck(all.filter((l) => l.at[2] <= 0.25), { lit });
    b.hand({ pose: between(between(POSES.open, POSES.claw, stop), POSES.fist, seg(q, 0.61, 0.65)), at: [0, hy - press * 0.16, 0.1], m: turn(-0.2 - press * 0.35, Math.PI + 0.25 * Math.sin(q * 20) * (1 - stop), 0), size: 1.1, lit, tip: 0.5 + stop * 0.9 });
    b.deck(near, { lit });
    b.bits({ n: 900, way: 'orbit', r: [0.8, 2.2], box: [0, 1.3, 0], w: 2.6 * (1 - stop) + 0.2, size: [0.006, 0.022], long: 1.6 * (1 - stop), br: 1.6 * g * (1 - grab), tw: 0.5 });
    P.light *= 1 - 0.35 * stop * (1 - grab);
  }
  // 四、最后一张：两指夹着，从黑里直直递到眼前，翻面
  if (q > 0.655) {
    const z = back(seg(q, 0.66, 0.735)), flip = io(seg(q, 0.76, 0.82)), jab = Math.exp(-Math.max(0, T(0.735)) * 9) * Math.sin(Math.max(0, T(0.735)) * 34) * 0.04, d0 = 0.55 + z * 0.75, h: HandOpt = { pose: POSES.pinch, at: [0.42, -2.35 + z * 1.15 + jab, d0 - 0.65], m: turn(-0.42, 0.35, 0.3 - z * 0.08), size: 1.05, left: true }, d = joints(h), tp = mix3(tipOf(d, 1), tipOf(d, 2), 0.5), lit: V3 = [-1.1 + flip * 1.6, 1.3, 2.4];
    const size = 0.84, m = turn(-0.1 + jab, Math.PI * (1 - flip) - 0.12 + Math.sin(b.t * 1.4) * 0.05, 0.1), at: V3 = [tp[0] - 0.32, tp[1] + size * 0.62, tp[2] + 0.06];
    b.field('sigil', { x: [4, 0.72, 0.9, 2.1], g: out(seg(q, 0.72, 0.85)) * 1.7, k: 0.65 * f, at: [at[0], at[1]] }).glow(at[0], at[1], 2.1, (0.3 + 0.5 * Math.exp(-Math.max(0, T(0.8)) * 3)) * f);
    b.hand({ ...h, lit, k: f }); b.deck([{ at, m, size, bend: 0.1 * (1 - z), face: ACE, em: 0.1 + Math.exp(-Math.max(0, T(0.8)) * 4) * 0.7 * (flip > 0.5 ? 1 : 0), k: f }], { lit });
    if (T(0.735) > 0) b.wave(seg(T(0.735), 0, 0.45), 3, { at: [at[0], at[1]], push: 0.03 });
    if (T(0.79) > 0) { b.spray(T(0.79), { n: 1300, v: 5, life: 1.3, at: [at[0], at[1], -0.4], r: 0.7, turb: 0.3, seed: 9 }).wave(seg(T(0.79), 0, 0.5), 3.4, { at: [at[0], at[1]], push: 0.02 }).star(at[0] + size * 0.6, at[1] + size * 0.86, 0.5 * Math.exp(-T(0.81) * 3) * seg(T(0.79), 0, 0.1), 2.4); P.rays = Math.max(P.rays, 0.9 * Math.exp(-T(0.79) * 2.4) * f); P.chroma += 0.006 * Math.exp(-T(0.735) * 6); }
  }
  void s; void BACK;
}
