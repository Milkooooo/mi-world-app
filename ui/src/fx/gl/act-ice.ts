// 冰：霜锁。三枚大苦无从你背后飞进屏幕，钉哪儿冻哪儿：真的霜花顺着玻璃爬开，冰晶一簇簇顶出来。全停，静半拍，拔掉一枚，整面冰迎面碎开。
import { back, inn, io, out, TAU } from '../kit';
import { along, burst, clamp, flat, hero, jolt, lerp, mulM, recede, safe, shafts, span } from './stage';
import { hump, seg, turn, type Scene, type Solid, type V3 } from './scene';
import { trail, type Play } from './sig-kit';

const PALE: V3 = [0.9, 0.97, 1], CY: V3 = [0.5, 0.82, 1], DEEP: V3 = [0.2, 0.48, 0.9], KEY: V3 = [1.0, 1.1, 1.22], EDGE: V3 = [0.42, 0.72, 1.15], IDS = ['ice0', 'ice1', 'ice2', 'ice3'] as const;
/** 一簇冰晶：从一个点往外顶出来 */
export function cluster(b: Scene, at: V3, g: number, o: { n: number; size: number; dir?: number; cone?: number; seed?: number; k?: number; blur?: number; toward?: number }): Solid[] {
  const L: Solid[] = []; if (g <= 0) return L; for (let i = 0; i < o.n; i++) { const r = (j: number) => b.r(i + (o.seed || 0) * 40, 240 + j), e = back(clamp(g * 1.7 - 0.7 * r(0))); if (e <= 0.02) continue; const u = (i + 0.5) / o.n, a = (o.dir ?? Math.PI / 2) + (u - 0.5) * (o.cone ?? TAU) + (r(1) - 0.5) * 0.35, mid = 1 - Math.abs(u - 0.5) * ((o.cone ?? TAU) < 5 ? 1.1 : 0), s = o.size * (0.45 + 0.7 * r(2)) * mid, z = (r(3) - 0.35) * (o.toward ?? 0.6); L.push({ id: IDS[(i * 3 + (o.seed || 0)) % 4], at: [at[0] + Math.cos(a) * s * 0.86 * e, at[1] + Math.sin(a) * s * 0.86 * e, at[2] + z * s * 0.6], size: s * e, rot: [-z * 0.7, (r(4) - 0.5) * 1.2, a - Math.PI / 2], mat: 'ice', c: [0.62, 0.86, 1], k: o.k, seed: r(5) * 9, flip: r(6) > 0.5, blur: o.blur }); }
  return L.sort((p, q) => p.size - q.size);
}
/** 贴着往下沉的冷气 */
export function chill(b: Scene, y: number, k: number, n = 5, z = 0.8, seed = 0) { if (k <= 0.01) return; b.puffs('boom', Array.from({ length: n }, (_, i) => { const u = (b.t * 0.09 + b.r(i + seed, 250)) % 1; return { at: [((i + 0.5) / n - 0.5) * 2.7 * b.ex + 0.2 * Math.sin(b.t * 0.4 + i), y + 0.28 * Math.sin(u * TAU) - 0.1, -0.1 + 0.5 * b.r(i + seed, 251)] as V3, size: z * (0.8 + 0.4 * b.r(i + seed, 252)), f: 15 + 7 * (0.5 + 0.5 * Math.sin(b.t * 0.5 + i * 2)), k: k * 0.42, heat: 0, smoke: 0.6, rot: i * 1.9 + b.t * 0.05, flip: i % 2 > 0 }; }), { ash: [0.62, 0.78, 0.95], sun: [0.95, 1.05, 1.2] }); }

export const lattice: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, hit = [0.075, 0.135, 0.195], pull = 0.625, s = (p - pull) * D, pix = b.combo >= 3, far = Math.hypot(b.w, b.h); b.A = CY; b.B = DEEP; b.W = PALE; b.key = KEY; b.edge = EDGE;
    // 三个钉点（台上）和从哪儿飞来；ang 是刀尖朝哪边
    const PIN: [V3, V3, number, number][] = [[[-0.36, 0.72, 0.1], [2.4, 3.2, 2.6], 2.55, 0.98], [[0.52, -0.42, 0.15], [-2.8, 1.6, 2.6], -2.15, 1.05], [[-0.42, -1.72, 0.2], [1.6, 1.4, 2.7], 2.7, 1.12]];
    const px = PIN.map((q) => b.px(q[0])), grow = io(seg(p, 0.08, 0.5)), dark = 0.55 * span(p, 0.0, 0.12, 0.8, 0.95), hold = seg(p, 0.5, 0.52) * (1 - seg(p, pull - 0.01, pull));
    const reach = [0, 1, 2].reduce((v, i) => v + 0.33 * out(seg(p, hit[i], hit[i] + 0.3)), 0) * far * 0.62; b.amb = 1 - dark * lerp(1, 0.28, grow * (1 - seg(s, 0, 0.3))); b.post.front = clamp(dark * 3); if (p > hit[0] && p < 0.93) b.sheet('frost', [reach, 0.98, p < pull ? -99 : 20 + out(seg(p, pull, 0.9)) * (far + 260), pix ? seg(p, 0.5, 0.54) : 0], [px[0][0], px[0][1], 0.4, 0], [px[1][0], px[1][1], 1.5, 0], [px[2][0], px[2][1], 2.7, 0]); else recede(b, 0, 0.0, 0.3 * dark, 0.5 * dark);
    b.post.tint = [0.002 * dark, 0.014 * dark, 0.034 * dark]; shafts(b, 0.4 * dark * (1 - 0.4 * hold), { n: 5, lean: 0.24, wide: 0.4, c: [0.6, 0.84, 1], seed: 11 }); chill(b, -b.down + 0.35, grow * (1 - seg(p, 0.72, 0.92)), 6, 1.0);
    // 雪：冻住的那半拍，连雪也停在半空
    b.bits({ n: 130, way: 'fall', box: [b.ex, 2.8, 1.2], dir: [0.08, -1, 0], v: hold > 0.5 ? [0, 0.001] : [0.04, 0.2], spr: 'snow', size: [0.01, 0.036], br: 1.1 * dark * (0.3 + 0.7 * grow), tw: 0.5, spin: 0.4, seed: 4 });

    // 四边顶进来的大冰晶：把画面框住
    const gone = seg(s, 0, 0.12), rim = seg(p, 0.27, 0.5); if (rim > 0 && gone < 1) { const L: Solid[] = []; for (let i = 0; i < 4; i++) { const bot = i < 2, sg = i % 2 ? 1 : -1; L.push(...cluster(b, [sg * b.ex * 0.98, bot ? -b.down * 0.82 : b.up * 0.9, 0.35], seg(rim, 0.1 * i, 0.55 + 0.12 * i), { n: 6, size: bot ? 0.98 : 0.7, dir: (bot ? 1 : -1) * (Math.PI / 2 + sg * 0.62), cone: 2.0, seed: 10 + i, k: 1 - gone, toward: 0.9 })); } b.solids(L, { spin: 0.4 + p * 2.6, key: KEY, edge: EDGE }); }
    PIN.forEach(([a, F, ang, z], i) => {
      const h = hit[i], e = inn(seg(p, h - 0.045, h)), q = (p - h) * D; if (e <= 0) return; const last = i === 1, off = last ? inn(seg(p, pull - 0.02, pull + 0.045)) : inn(seg(p, 0.78 + i * 0.02, 0.86 + i * 0.02)); if (off >= 1) return;
      const buzz = q > 0 ? Math.sin(q * 88) * 0.09 * Math.exp(-q * 5) : 0, tug = last ? hump(p, 0.565, 0.6, pull) : 0, m = mulM(turn(lerp(-1.1, -0.62, e) - 0.25 * tug + buzz * 0.4, 0.34 * (ang > 0 ? 1 : -1) + 0.06 * Math.sin(t * 0.9 + i), 0), turn(0, 0, ang + buzz + (1 - e) * 1.6 + 0.02 * tug * Math.sin(t * 60))), hub: V3 = along(m, a, -z * 0.8), at: V3 = [lerp(F[0], hub[0], e), lerp(F[1], hub[1], e), lerp(F[2], hub[2], e) + off * 2.2];
      const k = 1 - seg(off, 0.75, 1), T0 = seg(p, h, h + 0.13);
      // 刀尖底下那簇冰，先画后头的
      const C = cluster(b, [a[0], a[1], 0.02], T0 * (1 - gone), { n: 11, size: 0.4 * (1 + 0.12 * i), seed: i, dir: ang + Math.PI / 2, cone: 3.7, k: 1 - gone, toward: 0.9 }); b.solids(C.filter((_, j) => j % 2 === 0), { spin: 0.3 + p * 3, shadow: [0.04, -0.07, 0.35] });
      if (e < 1) for (let j = 1; j < 6; j++) { const f = Math.max(0, e - j * 0.1); b.band([at, [lerp(F[0], hub[0], f), lerp(F[1], hub[1], f), lerp(F[2], hub[2], f)]].map((v) => v as V3), { wide: () => 0.05, mat: 0, k: 0.35, a: CY, w: PALE }); }
      hero(b, x, 'kunai', { size: z, m, at, k, sweep: 1.3 - 1.7 * seg(p, h + 0.01, h + 0.12), flash: q > 0 ? 0.55 * Math.exp(-q * 9) : 0, em: 0.08, rim: 0.28, met: 0.8, shadow: q > 0 && !off ? [0.12, -0.16, 0.7] : undefined, key: KEY, blur: e < 1 ? 1.4 : 0 });
      b.solids(C.filter((_, j) => j % 2 === 1).map((v) => ({ ...v, size: v.size * 0.62, at: [lerp(a[0], v.at[0], 0.62), lerp(a[1], v.at[1], 0.62), v.at[2] + 0.12] as V3 })), { spin: 0.9 + p * 3 });
      if (q > 0) { const c = flat(a); jolt(b, q, 0.85 + 0.2 * i, 17); b.star(c[0], c[1], 0.55, 2.2 * Math.exp(-q * 13), PALE).glow(c[0], c[1], 0.9, 0.8 * Math.exp(-q * 6), CY).wave(seg(q, 0, 0.4), 1.5, { at: [c[0], c[1]], w: 0.05, push: 0.045, k: 0.12 }).bits({ n: 230, age: q, life: 0.9, at: a, v: [0.4, 4.4], dir: [0, 0.2, 0.4], drag: 2.8, grav: 2.4, size: [0.004, 0.017], long: 1.5, br: 2.3, c: [PALE, CY, DEEP], seed: i }); burst(b, [...IDS], q, { n: 11, at: a, v: [0.8, 3.2], size: [0.03, 0.1], mat: 'ice', c: () => [0.62, 0.86, 1], grav: 4.2, life: 0.95, seed: i + 3, toward: 1.5 }); }
    });
    // 冻住：玻璃上一道光慢慢扫过去
    if (hold > 0) { const u = seg(p, 0.5, pull); b.band([[-1.9 + 3.6 * u, b.up + 0.2, 0.2], [-2.4 + 3.6 * u, 0, 0.2], [-3 + 3.6 * u, -b.down - 0.2, 0.2]].map((v) => v as V3), { wide: () => 0.24, mat: 17, k: 0.9 * Math.sin(u * Math.PI), a: PALE, w: PALE, over: true }); }
    // 拔刀：冰从那一点整面炸开，迎着镜头飞
    if (s > 0) { const a = PIN[1][0], c = flat(a); jolt(b, s, 1.9, 12); b.post.flash = Math.max(b.post.flash, 0.2 * Math.exp(-s * 15)); b.star(c[0], c[1], 1.1, 2.6 * Math.exp(-s * 12), PALE).wave(seg(s, 0, 0.55), 3.6, { at: [c[0], c[1]], w: 0.05, push: 0.07, k: 0.12 });
      burst(b, [...IDS], s, { n: 44, at: [0, -0.4, 0.3], box: [1.1, 2.0, 0.2], v: [1, 4.2], dir: [0, 0.25, 0.9], size: [0.07, 0.34], mat: 'ice', c: (i) => (i % 4 ? [0.6, 0.86, 1] : [0.85, 0.95, 1]), grav: 4.4, drag: 1.0, life: 1.35, toward: 1.6, seed: 20, spin: 3.2 }); burst(b, [...IDS], s, { n: 26, at: [a[0], a[1], 0.4], v: [2, 6], size: [0.03, 0.12], mat: 'ice', c: () => [0.75, 0.92, 1], grav: 3.6, life: 1.2, toward: 2, seed: 33 });
      b.bits({ n: 1100, age: s, life: 1.5, box: [1.1, 2.0, 0.2], at: [0, -0.4, 0.2], dir: [0, 0.1, 0.5], v: [0.4, 4], drag: 1.5, grav: 2.2, size: [0.004, 0.018], br: 2, tw: 0.8, c: [PALE, CY, DEEP], seed: 5 }); }
    b.lens.zoom += 0.09 * io(seg(p, 0.18, 0.6)) * (1 - seg(p, pull, pull + 0.05)); b.lens.roll += 0.02 * Math.sin(p * 7) * dark; b.post.bloom = 0.9; safe(b); trail(b, { spr: 'snow', k: 0.7 });
  },
  lite(b, p, x) {
    const D = 1.9, f = 1 - seg(p, 0.86, 0.98), crack = 0.72, s = (p - crack) * D, gone = seg(s, 0, 0.1), P: [V3, number][] = [[[-0.5, 0.42, 0.1], 2.5], [[0.56, -0.02, 0.12], -2.2], [[-0.34, -0.72, 0.15], 2.75]]; b.A = CY; b.W = PALE; b.key = KEY; b.edge = EDGE;
    P.forEach(([a, ang], i) => { const h = 0.12 + i * 0.09, e = inn(seg(p, h - 0.09, h)), q = (p - h) * D; if (e <= 0) return; const bz = q > 0 ? Math.sin(q * 88) * 0.1 * Math.exp(-q * 5) : 0, z = 0.52, m = mulM(turn(-0.55 + bz * 0.4, ang > 0 ? 0.3 : -0.3, 0), turn(0, 0, ang + bz)), H = along(m, a, -z * 0.8), u = (1 - e) * 2, C = cluster(b, a, seg(p, h, h + 0.22) * (1 - gone), { n: 8, size: 0.32, seed: i, dir: ang + Math.PI / 2, cone: 3.7 }); b.solids(C, { shadow: [0.03, -0.05, 0.3] }); hero(b, x, 'kunai', { size: z, m, at: [H[0] * (1 + u), H[1] * (1 + u) + u * 0.4, H[2] + u], k: f * (1 - gone), sweep: 1.3 - 1.7 * seg(p, h, h + 0.2), flash: q > 0 ? 0.5 * Math.exp(-q * 9) : 0, shadow: q > 0 ? [0.06, -0.09, 0.5] : undefined, rim: 0.28, met: 0.8, em: 0.08 });
      if (q > 0) { const c = flat(a); b.star(c[0], c[1], 0.36, 1.8 * Math.exp(-q * 12), PALE).bits({ n: 120, age: q, life: 0.7, at: a, v: [0.3, 3], drag: 3, grav: 2, size: [0.004, 0.015], long: 1.5, br: 2, c: [PALE, CY, DEEP], seed: i }); } });
    if (s > 0) burst(b, [...IDS], s, { n: 24, at: [0, 0, 0.2], box: [0.7, 0.7, 0.1], v: [0.8, 3.4], size: [0.04, 0.17], mat: 'ice', c: () => [0.65, 0.88, 1], grav: 3.6, life: 0.55, toward: 1.4, seed: 9 });
    b.bits({ n: 60, way: 'fall', spr: 'snow', box: [1.5, 1.2, 0.5], dir: [0.1, -1, 0], v: [0.1, 0.4], size: [0.012, 0.04], br: 1.1 * seg(p, 0.1, 0.4) * f, spin: 0.8, tw: 0.6 });
  },
};
