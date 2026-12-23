// 金：爪子和臂刃不是手套，是长在骨头上的。透过皮肉看见金属骨架，拳头一攥，三条爪刃从指节里弹出来，臂刃从手肘的轴上甩开，然后撕开屏幕。
import { back, inn, io, out, TAU } from '../kit';
import { clamp, flat, go, jolt, lerp, recede, safe, shafts, span } from './stage';
import { hump, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { trail, type Play } from './sig-kit';

/** 雕的时候大家用同一套坐标：每一件的中心、半高。手肘那根轴在 HINGE */
const PART = { flesh: [-0.02, -0.62, 1.382], bones: [-0.02, -0.62, 1.382], claws: [-0.02, 1.0, 1.021], scyth: [0.16, -0.2, 1.65] } as const, HINGE: [number, number] = [0.09, -1.68], SLIT = 0.41;
export type ArmPose = { at: V3; size: number; rx?: number; ry?: number; rz?: number; /** 爪子弹出来几成 */ claw?: number; /** 臂刃甩开几成 */ blade?: number; /** 透视从手肘照到哪儿 */ scan?: number; /** 骨架多亮 */ bone?: number; k?: number; skin?: V3; lit?: number; spin?: number; key?: V3; edge?: V3; blur?: number; hot?: number; /** 皮肉收起来，只剩骨头 */ bare?: boolean };
/** 台上的位置：把雕刻坐标里的一点变到台上 */
export const onArm = (o: ArmPose, x: number, y: number, z = 0): V3 => { const m = turn(o.rx || 0, o.ry || 0, o.rz || 0), s = o.size; return [o.at[0] + (m[0] * x + m[3] * y + m[6] * z) * s, o.at[1] + (m[1] * x + m[4] * y + m[7] * z) * s, o.at[2] + (m[2] * x + m[5] * y + m[8] * z) * s]; };
export function limb(b: Scene, o: ArmPose) {
  const L: Solid[] = [], rot: V3 = [o.rx || 0, o.ry || 0, o.rz || 0], k = o.k ?? 1, put = (id: keyof typeof PART, mat: Solid['mat'], x: Partial<Solid> = {}, dy = 0) => { const P = PART[id]; L.push({ id, mat, at: onArm(o, P[0], P[1] + dy), size: P[2] * o.size, rot, k, blur: o.blur, seed: 0.3, ...x }); };
  const e = o.claw ?? 0, d = (1 - e) * 1.62, B = o.blade ?? 0;
  if (e > 0.01) put('claws', 'steel', { p: 0.55, hot: o.hot, out: e > 0.995 ? 2 : -Math.max(0.001, (2.02 - d - SLIT) / 2.04), c: [0.95, 0.97, 1] }, -d);
  if (!o.bare) put('flesh', 'skin', { c: o.skin || [0.5, 0.37, 0.33], p: o.lit ?? 0.5 });
  if ((o.scan ?? 0) > 0) put('bones', 'xray', { out: o.scan, k: k * (o.bone ?? 0.8), c: [1, 1, 1] });
  // 臂刃绕着手肘的轴转：收着的时候折在大臂后头，看不见
  if (B > 0.01) { const a = (1 - B) * -2.7, c = Math.cos(a), s = Math.sin(a), P = PART.scyth, x = P[0] - HINGE[0], y = P[1] - HINGE[1]; L.push({ id: 'scyth', mat: 'steel', at: onArm(o, HINGE[0] + x * c - y * s, HINGE[1] + x * s + y * c, 0.06), size: P[2] * o.size, rot: [rot[0], rot[1], rot[2] + a], k: k * clamp(B * 3), blur: o.blur, seed: 1.1, p: 0.6, hot: o.hot, c: [0.95, 0.97, 1] }); }
  b.solids(L, { spin: o.spin, key: o.key, edge: o.edge });
}
const COLD: V3 = [0.92, 0.97, 1.08], RIM: V3 = [0.42, 0.6, 1], MOLT: V3 = [1, 0.4, 0.1], PALE: V3 = [1, 0.86, 0.6];
/** 刃口带出来的几道弧光 */
function arcs(b: Scene, P: (f: number, i: number) => V3, n: number, head: number, k: number, w: number) { for (let i = 0; i < n; i++) b.band(Array.from({ length: 22 }, (_, j) => P(Math.max(0, head - 0.55) + ((head - Math.max(0, head - 0.55)) * j) / 21, i)), { wide: (f) => w * f * (0.4 + 0.6 * f), mat: 0, k, fade: (f) => f * f, a: RIM, w: [1, 1, 1], over: true }); }

export const forge: Play = {
  cast(b, p) {
    const D = b.dur, t = b.t, snikt = 0.295, swing = 0.372, c1 = 0.565, c2 = 0.665, egg = b.combo >= 3; b.key = COLD; b.edge = RIM; b.sun = [-0.55, 0.8, 0.7];
    const dark = 0.74 * span(p, 0, 0.09, 0.86, 0.97), blur = 0.45 * span(p, 0.03, 0.12, 0.52, 0.58) + 0.0, s1 = (p - snikt) * D, s2 = (p - swing) * D, r1 = (p - c1) * D, r2 = (p - c2) * D, claw = p < 0.8 ? back(seg(p, snikt - 0.004, snikt + 0.016)) : 1 - io(seg(p, 0.862, 0.885)), blade = p < 0.8 ? back(seg(p, swing - 0.02, swing + 0.014)) : 1 - io(seg(p, 0.835, 0.862));
    // 撕开的口子
    if (p > c1 - 0.03) { const w = b.w, h = b.h, open = clamp(out(seg(r1, 0, 0.16))) * (1 + 0.1 * Math.sin(p * 60) * Math.exp(-Math.max(0, r1) * 5)), heat = 0.32 + 1.1 * Math.exp(-Math.max(0, Math.min(r1, r2 > 0 ? r2 : 9)) * 1.9); b.amb = 1 - dark * 0.8; b.post.front = clamp(dark * 3); b.sheet('rend', [seg(p, c1 - 0.022, c1 + 0.008), 26 * open, heat * (1 - seg(p, 0.95, 0.985)), seg(p, 0.83, 0.94)], [w * 0.5, h * 0.42, 1.02, w * 0.17], [h * 0.5, 3, blur, 0.7], [w * 0.52, h * 0.5, -0.5, seg(p, c2 - 0.022, c2 + 0.008)]); }
    else recede(b, dark, blur, 0.35 * dark, 0.8 * dark);
    // 一束顶光 + 空气里的浮尘
    shafts(b, 0.45 * dark, { n: 3, lean: 0.28, wide: 0.5, c: [0.55, 0.72, 1], seed: 8 }); b.dust(0.8 * dark, 70);
    // 手臂的走位：升起来 → 摆个姿势 → 抡起来一爪 → 回手一刀 → 垂下去收刃
    const up = out(seg(p, 0.0, 0.1)), hero_ = io(seg(p, 0.39, 0.5)), w1 = io(seg(p, 0.495, c1 - 0.026)), h1 = inn(seg(p, c1 - 0.026, c1 + 0.012)), w2 = io(seg(p, c1 + 0.03, c2 - 0.026)), h2 = inn(seg(p, c2 - 0.026, c2 + 0.014)), rest = io(seg(p, c2 + 0.045, 0.79)), bye = inn(seg(p, 0.89, 0.965));
    type K = [V3, number, number, number, number]; const mixK = (a: K, c: K, k: number): K => [go(a[0], c[0], k), lerp(a[1], c[1], k), lerp(a[2], c[2], k), lerp(a[3], c[3], k), lerp(a[4], c[4], k)];
    let P: K = mixK([[0.1, -4.6, 0], 1.18, 0.15, 0.7, -0.12], [[0.05, -0.92, 0.05], 1.34, 0.0, 0.32, -0.06], up); P = mixK(P, [[-0.05, -1.2, 0.45], 1.34, -0.12, -0.42, 0.04], hero_); P = mixK(P, [[1.5, -1.5, 0.2], 1.36, -0.4, -0.3, -0.7], w1); P = mixK(P, [[-1.5, -2.7, 0.9], 1.5, 0.35, 0.3, 0.9], h1); P = mixK(P, [[-1.3, -1.5, 0.3], 1.36, -0.2, 0.6, -0.3], w2); P = mixK(P, [[1.9, -2.2, 0.9], 1.55, 0.2, -0.4, -1.0], h2); P = mixK(P, [[0.3, -1.95, 0.25], 1.3, 0.05, 0.36, -0.14], rest); P = mixK(P, [[0.4, -5.2, 0], 1.2, 0.1, 0.5, -0.1], bye);
    const tense = hump(p, 0.255, snikt - 0.006, snikt), pose: ArmPose = { at: [P[0][0] + 0.02 * Math.sin(t * 1.3) + 0.012 * tense * Math.sin(t * 90), P[0][1] + 0.02 * Math.sin(t * 1.7), P[0][2]], size: P[1], rx: P[2], ry: P[3], rz: P[4], claw, blade, scan: seg(p, 0.095, 0.235) * 1.02, bone: p < 0.26 ? 0.92 : lerp(0.92, 0.2, seg(p, 0.42, 0.52)) + 0.35 * Math.exp(-Math.max(0, s1) * 5) * +(s1 > 0), lit: 0.42, spin: -0.8 + p * 3.4 + 0.9 * out(clamp(s1 * 2.4)) * +(s1 > 0), key: [COLD[0] * (1 + 0.5 * Math.exp(-Math.max(0, s1) * 5) * +(s1 > 0)), COLD[1], COLD[2]] };
    const fast = Math.max(hump(p, c1 - 0.02, c1 - 0.004, c1 + 0.014), hump(p, c2 - 0.02, c2 - 0.004, c2 + 0.016));
    if (p < 0.968) { if (fast > 0.05) for (let i = 3; i > 0; i--) limb(b, { ...pose, at: [pose.at[0] + (p < c2 - 0.03 ? 0.42 : -0.42) * i * fast, pose.at[1] + 0.26 * i * fast, pose.at[2]], rz: (pose.rz || 0) + (p < c2 - 0.03 ? -0.17 : 0.17) * i * fast, k: 0.16, scan: 0, blur: 1.6 }); limb(b, pose); }
    // 透视的那条光：从手肘往上扫，扫到哪儿骨头亮到哪儿
    const sc = seg(p, 0.095, 0.235); if (sc > 0 && sc < 1) { const a = onArm(pose, -0.02, -2.0 + 2.764 * sc), f = flat(a), k = Math.sin(sc * Math.PI) ** 0.4; b.band([[f[0] - 0.62, f[1], 0], [f[0] - 0.2, f[1], 0], [f[0] + 0.2, f[1], 0], [f[0] + 0.62, f[1], 0]], { wide: () => 0.055, mat: 0, k: 1.7 * k, fade: (q) => Math.sin(q * Math.PI), a: RIM, w: [1, 1, 1] }).glow(f[0], f[1], 0.75, 0.42 * k, RIM).bits({ n: 90, way: 'burst', life: 0.6, at: a, dir: [0, 0.6, 0.3], v: [0.1, 1], drag: 2, size: [0.004, 0.012], br: 1.6 * k, c: [[1, 1, 1], RIM, RIM] }); }
    // 锵：三条爪刃
    if (s1 > 0) { jolt(b, s1, 1.05, 18); for (let i = 0; i < 3; i++) { const a = onArm(pose, -0.25 + i * 0.22, 0.46), f = flat(a), g = onArm(pose, -0.36 + i * 0.42, 1.78 + 0.22 * (i === 1 ? 1 : 0)), q = flat(g), e = Math.max(0, s1 - 0.04 - i * 0.03); if (s1 < 0.9) b.bits({ n: 120, age: s1, life: 0.6, at: a, dir: [(i - 1) * 0.4, 1, 0.4], cone: 0.5, v: [0.8, 5], drag: 3, grav: 3.6, size: [0.004, 0.014], long: 1.8, br: 2.6, c: [PALE, MOLT, MOLT], seed: i }).star(f[0], f[1], 0.3, 1.7 * Math.exp(-s1 * 16), PALE); if (p < 0.5) b.star(q[0], q[1], 0.34, 2.4 * Math.exp(-e * 8) * clamp(e * 30), [1, 1, 1]); } const c = flat(onArm(pose, 0, 0.5)); b.wave(seg(s1, 0, 0.35), 1.7, { at: [c[0], c[1]], w: 0.05, push: 0.04, k: 0.1 }); b.post.flash = Math.max(b.post.flash, 0.12 * Math.exp(-s1 * 20)); }
    // 铛：臂刃甩到位
    if (s2 > -0.02) { const s = Math.max(0, s2); jolt(b, s, 1.3, 15); const a = onArm(pose, HINGE[0], HINGE[1], 0.1), f = flat(a), g = flat(onArm(pose, -0.18, 1.42)); if (s < 0.9) b.bits({ n: 260, age: s, life: 0.7, at: a, dir: [0.7, 0.8, 0.4], cone: 0.6, v: [0.8, 5.6], drag: 2.6, grav: 4, size: [0.004, 0.016], long: 1.8, br: 2.6, c: [PALE, MOLT, MOLT], seed: 11 }).star(f[0], f[1], 0.5, 2 * Math.exp(-s * 13), PALE); if (p < 0.5) { const e = seg(s, 0.05, 0.4), m = flat(onArm(pose, lerp(0.5, -0.18, e * e), lerp(-0.9, 1.42, e))); b.star(m[0], m[1], 0.3, 2 * Math.sin(e * Math.PI), [1, 1, 1]); } void g; }
    // 两下：三道爪痕，一道弯刀
    const H1 = seg(p, c1 - 0.022, c1 + 0.01), H2 = seg(p, c2 - 0.022, c2 + 0.01), f1 = Math.exp(-Math.max(0, r1) * 9), f2 = Math.exp(-Math.max(0, r2) * 8);
    if (H1 > 0 && f1 > 0.02) arcs(b, (f, i) => { const u = f * 2.4 - 1.2; return [1.35 - 2.5 * f + (i - 1) * 0.36 + 0.2 * (1 - u * u), 2.0 - 3.9 * f - (i - 1) * 0.2, 0.3]; }, 3, H1, 2.3 * f1, 0.15);
    if (H2 > 0 && f2 > 0.02) arcs(b, (f) => { const u = f * 2 - 1; return [-1.7 + 3.4 * f, 0.2 - 1.6 * f + 1.1 * (1 - u * u), 0.4]; }, 1, H2, 2.6 * f2, 0.3);
    for (const [s, sd] of [[r1, 1], [r2, 2]] as const) if (s > 0) { jolt(b, s, 1.5, 12); b.post.flash = Math.max(b.post.flash, 0.26 * Math.exp(-s * 16)); b.post.chroma += 0.006 * Math.exp(-s * 8);
      // 铁水沿着口子往下滴，火星乱溅
      for (let i = 0; i < 7; i++) { const f = (i + b.r(i, 150 + sd)) / 7, a: V3 = sd === 1 ? [1.15 - 2.2 * f + (b.r(i, 151) - 0.5) * 0.7, 1.7 - 3.4 * f, 0.15] : [-1.3 + 2.6 * f, 0.6 - 1.3 * f, 0.2]; b.bits({ n: 90, age: s, life: 1.25, at: a, dir: sd === 1 ? [-0.7, -0.5, 0.7] : [0.8, -0.2, 0.7], cone: 0.8, v: [0.6, 6], drag: 2, grav: 4.6, size: [0.004, 0.018], long: 1.9, br: 2.7, c: [PALE, MOLT, [1, 0.2, 0.04]], seed: i + sd * 9 }); } }
    // 收刃：咔、咔两声
    { const s = (p - 0.885) * D; if (s > 0) { jolt(b, s, 0.4, 20); if (s < 0.5) { const c = flat(onArm(pose, 0, 0.5)); b.star(c[0], c[1], 0.3, 1.3 * Math.exp(-s * 15), [1, 1, 1]); } } }
    // 彩蛋：两只手一起来，交叉再撕一次
    if (egg && p > 0.7 && p < 0.86) { const e = seg(p, 0.715, 0.75), f = Math.exp(-Math.max(0, p - 0.745) * D * 5); arcs(b, (f_, i) => [-1.4 + 2.6 * f_ + (i - 1) * 0.34, 2.1 - 4 * f_ + (i - 1) * 0.18, 0.4], 3, e, 2.4 * f, 0.17); arcs(b, (f_, i) => [1.4 - 2.6 * f_ + (i - 1) * 0.34, 2.1 - 4 * f_ - (i - 1) * 0.18, 0.4], 3, seg(p, 0.735, 0.77), 2.4 * f, 0.17); const s = (p - 0.75) * D; jolt(b, s, 1.8, 13); b.spray(s, { n: 700, v: 6, grav: 3, c: [PALE, MOLT, MOLT] }); b.post.flash = Math.max(b.post.flash, s > 0 ? 0.4 * Math.exp(-s * 12) : 0); }
    b.lens.zoom += 0.05 * io(seg(p, 0.08, 0.28)) * (1 - seg(p, 0.5, 0.56)) + 0.05 * hero_ * (1 - w1); b.lens.roll += -0.03 * hero_ * (1 - w1); b.post.bloom = 0.95; safe(b); void TAU;
    trail(b, { c: [PALE, MOLT, MOLT] });
  },
  lite(b, p) {
    const D = 1.9, up = out(seg(p, 0, 0.18)), f = 1 - inn(seg(p, 0.8, 0.98)), s1 = (p - 0.27) * D, s2 = (p - 0.42) * D; b.key = COLD; b.edge = RIM;
    const pose: ArmPose = { at: [0.05, -3.2 + 2.35 * up - 2.6 * (1 - f), 0.1], size: 0.74, rx: 0, ry: 0.5 - 0.8 * io(seg(p, 0.2, 0.75)), rz: -0.05, claw: back(seg(p, 0.262, 0.295)) * (1 - io(seg(p, 0.78, 0.84))), blade: back(seg(p, 0.375, 0.42)) * (1 - io(seg(p, 0.74, 0.8))), scan: seg(p, 0.06, 0.24) * 1.02, bone: 0.85 - 0.55 * seg(p, 0.45, 0.6), spin: -0.6 + p * 3, k: 1, lit: 0.45 }; limb(b, pose);
    if (s1 > 0) { const c = flat(onArm(pose, 0, 0.5)), g = flat(onArm(pose, 0.06, 2.0)); b.bits({ n: 200, age: s1, life: 0.6, at: onArm(pose, 0, 0.46), dir: [0, 1, 0.3], cone: 0.7, v: [0.6, 3.6], drag: 3, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4, c: [PALE, MOLT, MOLT] }).star(c[0], c[1], 0.3, 1.6 * Math.exp(-s1 * 14), PALE).star(g[0], g[1], 0.3, 2 * Math.exp(-Math.max(0, s1 - 0.08) * 7) * clamp((s1 - 0.05) * 20), [1, 1, 1]); }
    if (s2 > 0) { const a = onArm(pose, HINGE[0], HINGE[1], 0.1), c = flat(a); b.bits({ n: 160, age: s2, life: 0.6, at: a, dir: [0.7, 0.8, 0.3], cone: 0.6, v: [0.6, 4], drag: 2.8, grav: 3, size: [0.004, 0.014], long: 1.8, br: 2.4, c: [PALE, MOLT, MOLT], seed: 3 }).star(c[0], c[1], 0.32, 1.7 * Math.exp(-s2 * 12), PALE); }
  },
};
