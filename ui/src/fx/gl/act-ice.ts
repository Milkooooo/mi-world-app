// 冰：霜锁。三枚大苦无从你背后飞进屏幕：先是一截柄和环擦着镜头过去，转着越飞越远，钉进页面里。钉哪儿冻哪儿：真的霜花顺着玻璃爬开，冰晶一簇簇顶出来。全停，静半拍，拔掉一枚，整面冰迎面碎开。
import { back, inn, io, out, TAU } from '../kit';
import { above, boxes, perch, rims } from './boxes';
import type { Slab } from './page';
import { camera, HOME, near, norm, point, pose, ring, run, rush, swish, upon, type Key, type Pose } from './move';
import { burst, clamp, hero, jolt, lerp, recede, safe, shafts, span } from './stage';
import { hump, seg, turn, type Line, type Scene, type Solid, type V3 } from './scene';
import { edgeAt, trail, type Play } from './sig-kit';

const PALE: V3 = [0.9, 0.97, 1], CY: V3 = [0.5, 0.82, 1], DEEP: V3 = [0.2, 0.48, 0.9], KEY: V3 = [1.0, 1.1, 1.22], EDGE: V3 = [0.42, 0.72, 1.15], IDS = ['ice0', 'ice1', 'ice2', 'ice3'] as const;
/** 一簇冰晶：从一个点往外顶出来 */
export function cluster(b: Scene, at: V3, g: number, o: { n: number; size: number; dir?: number; cone?: number; seed?: number; k?: number; blur?: number; toward?: number }): Solid[] {
  const L: Solid[] = []; if (g <= 0) return L; for (let i = 0; i < o.n; i++) { const r = (j: number) => b.r(i + (o.seed || 0) * 40, 240 + j), e = back(clamp(g * 1.7 - 0.7 * r(0))); if (e <= 0.02) continue; const u = (i + 0.5) / o.n, a = (o.dir ?? Math.PI / 2) + (u - 0.5) * (o.cone ?? TAU) + (r(1) - 0.5) * 0.35, mid = 1 - Math.abs(u - 0.5) * ((o.cone ?? TAU) < 5 ? 1.1 : 0), s = o.size * (0.45 + 0.7 * r(2)) * mid, z = (r(3) - 0.35) * (o.toward ?? 0.6); L.push({ id: IDS[(i * 3 + (o.seed || 0)) % 4], at: [at[0] + Math.cos(a) * s * 0.86 * e, at[1] + Math.sin(a) * s * 0.86 * e, at[2] + z * s * 0.6], size: s * e, rot: [-z * 0.7, (r(4) - 0.5) * 1.2, a - Math.PI / 2], mat: 'ice', c: [0.62, 0.86, 1], k: o.k, seed: r(5) * 9, flip: r(6) > 0.5, blur: o.blur }); }
  return L.sort((p, q) => p.size - q.size);
}
/** 贴着往下沉的冷气 */
export function chill(b: Scene, y: number, k: number, n = 5, z = 0.8, seed = 0) { if (k <= 0.01) return; b.puffs('boom', Array.from({ length: n }, (_, i) => { const u = (b.t * 0.09 + b.r(i + seed, 250)) % 1; return { at: [((i + 0.5) / n - 0.5) * 2.7 * b.ex + 0.2 * Math.sin(b.t * 0.4 + i), y + 0.28 * Math.sin(u * TAU) - 0.1, -0.1 + 0.5 * b.r(i + seed, 251)] as V3, size: z * (0.8 + 0.4 * b.r(i + seed, 252)), f: 15 + 7 * (0.5 + 0.5 * Math.sin(b.t * 0.5 + i * 2)), k: k * 0.42, heat: 0, smoke: 0.6, rot: i * 1.9 + b.t * 0.05, flip: i % 2 > 0 }; }), { ash: [0.62, 0.78, 0.95], sun: [0.95, 1.05, 1.2] }); }

/** 钉子之间的冰路：直的，枝都是六十度 */
function lanes(b: Scene, p: number, T: [number, number][], pull: number, grow: number) {
  const L: Line[] = []; for (let i = 0; i < 3; i++) {
    const a = b.on(...T[i]), c = b.on(...T[(i + 1) % 3]), g = out(seg(p, 0.205 + i * 0.014, 0.33 + i * 0.014)), k = (1 - 0.8 * grow) * (1 - seg(p, pull, pull + 0.04)); if (g <= 0 || k <= 0.02) continue; const n = 28, m = Math.max(1, Math.round(n * g)), P: V3[] = [], dx = c[0] - a[0], dy = c[1] - a[1], an0 = Math.atan2(dy, dx);
    for (let j = 0; j <= m; j++) P.push([a[0] + (dx * j) / n, a[1] + (dy * j) / n, 0]); L.push({ p: P, k: 0.9 * k, w: 0.03 }); const e = P[m]; if (g < 1) b.star(e[0], e[1], 0.16, 1.8, PALE);
    for (let j = 1; j < m; j += 2) { const w = out(clamp((m - j) / 6)) * (0.05 + 0.13 * b.r(i * 40 + j, 66)); for (const s of [-1, 1]) L.push({ p: [P[j], [P[j][0] + Math.cos(an0 + s * 1.047) * w, P[j][1] + Math.sin(an0 + s * 1.047) * w, 0]], k: 0.55 * k, w: 0.02 }); }
  }
  b.web(L, { over: true, a: CY, b: CY, w: PALE });
}
/** 冰裂开：沿着晶格碎成一块块六角的，每块还印着自己那一小片页面，从拔刀的地方往外一圈圈掉下去；底下真的页面一点没坏 */
function shatter(b: Scene, s: number, pin: [number, number], dur: number, reach: number) {
  const C: Slab[] = [], G = Math.max(46, b.w / 7), R3 = 1.7320508;
  for (let row = 0; row * G * R3 * 0.5 < b.h + G; row++) for (let c = -1; c * G < b.w + G; c++) {
    const odd = row & 1, X = (odd ? c + 1 : c + 0.5) * G, Y = (odd ? (row - 1) / 2 + 1 : row / 2 + 0.5) * R3 * G, id = row * 31 + c, j = b.r(id, 67), j2 = b.r(id, 68), need = Math.hypot(X - pin[0], Y - pin[1]) + b.r(id, 69) * 60, t0 = (1 - Math.cbrt(1 - clamp((need - 20) / reach))) * dur, a = s - t0; if (a < 0 || a > 1.15) continue;
    const y = -(0.2 * a + 3.8 * a * a), z = Math.min(b.cam + 0.3, 0.08 + a * (0.35 + 3.4 * j ** 3)); if (Y / b.R - y > b.h / b.R + 0.4) continue;
    C.push({ box: [X - G / 2, Y - G * 0.57735, G, G * 1.1547, 0], at: [(j2 - 0.5) * 0.5 * a, y, z], m: turn((j - 0.5) * 6 * a, (j2 - 0.5) * 6 * a, (j - j2) * 2.4 * a), thick: 7, shape: 1, size: 0.97, k: 1 - seg(a, 0.85, 1.15), lit: 0.9 / Math.max(0.5, b.amb), em: 0.35 * Math.exp(-a * 5) });
  }
  b.slabs(C);
}

const SHOT: Key[] = [[0, HOME], [0.062, [-0.14, -0.10, -0.05, 0, 0, 0, 1.55], 'out'], [0.112, [-0.26, -0.16, 0.04, 0, 0, 0.05, 1.65]], [0.172, [0.24, 0.02, -0.05, 0, 0, 0.05, 1.65]], [0.23, [-0.10, 0.24, 0.03, 0, 0, 0, 1.65]], [0.42, [-0.34, 0.12, 0.02, 0, 0, 0.05, 1.6]], [0.56, [0.30, -0.06, -0.03, 0, 0, 0, 1.6]], [0.622, [0.36, -0.12, -0.07, 0, 0, 0.12, 1.75]], [0.652, [-0.06, 0.12, 0.05, 0, 0, -0.30, 1.85], 'whip'], [0.76, [0.10, 0.05, 0, 0, 0, 0, 1.4]], [0.885, HOME], [1, HOME]];
export const lattice: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, hit = [0.075, 0.135, 0.195], pull = 0.625, s = (p - pull) * D, pix = b.combo >= 3, far = Math.hypot(b.w, b.h); b.A = CY; b.B = DEEP; b.W = PALE; b.key = KEY; b.edge = EDGE;
    { const q = run(p, SHOT); hit.forEach((h, i) => { const r = ring((p - h) * D, 4.6, 7); q[1] += 0.045 * r; q[0] += (i % 2 ? -0.03 : 0.03) * r; }); q[1] += 0.09 * ring(s, 3.2, 4); camera(b, 0, [[0, q]], { piv: [0, -0.1, 0], hand: 1 }); }
    // 三个钉点都落在真的框边上；从哪儿飞来；ang 是刀尖朝哪边
    const L0 = boxes(b, 18, 40, 16), T = [perch(b, L0, b.w * 0.33, b.h * 0.29), perch(b, L0, b.w * 0.72, b.h * 0.52), perch(b, L0, b.w * 0.32, b.h * 0.79)], PIN: [V3, V3, number, number][] = [[above(b, ...T[0], 0.1), [2.4, 3.2, 2.6], 2.55, 0.98], [above(b, ...T[1], 0.15), [-2.8, 1.6, 2.6], -2.15, 1.05], [above(b, ...T[2], 0.2), [1.6, 1.4, 2.7], 2.7, 1.12]];
    const px = PIN.map((q) => b.px(q[0])), grow = io(seg(p, 0.08, 0.5)), dark = 0.55 * span(p, 0.0, 0.12, 0.8, 0.95), hold = seg(p, 0.5, 0.52) * (1 - seg(p, pull - 0.01, pull));
    const reach = [0, 1, 2].reduce((v, i) => v + 0.33 * out(seg(p, hit[i], hit[i] + 0.3)), 0) * far * 0.62; b.amb = 1 - dark * lerp(1, 0.28, grow * (1 - seg(s, 0, 0.3))); b.post.front = clamp(dark * 3); if (p > hit[0] && p < 0.93) b.sheet('frost', [reach, 0.98, p < pull ? -99 : 20 + out(seg(p, pull, 0.9)) * (far + 260), pix ? seg(p, 0.5, 0.54) : 0], [px[0][0], px[0][1], 0.4, 0], [px[1][0], px[1][1], 1.5, 0], [px[2][0], px[2][1], 2.7, 0]); else recede(b, 0, 0.0, 0.3 * dark, 0.5 * dark);
    b.post.tint = [0.002 * dark, 0.014 * dark, 0.034 * dark]; shafts(b, 0.4 * dark * (1 - 0.4 * hold), { n: 5, lean: 0.24, wide: 0.4, c: [0.6, 0.84, 1], seed: 11 }); chill(b, -b.down + 0.35, grow * (1 - seg(p, 0.72, 0.92)), 6, 1.0);
    // 冰走到哪个框，哪个框的边先结一圈亮的；三枚之间，冰沿着直线长向彼此，两边整整齐齐岔出六十度的枝
    if (p > hit[0] && p < pull + 0.04) { rims(b, L0.map((q) => { const near = Math.min(...T.map((c, i) => { const e = edgeAt(q, ...c), d = Math.hypot(e[0] - c[0], e[1] - c[1]); return p > hit[i] ? d : 9e3; })), a = clamp((reach * 0.9 - near) / 60), z = clamp((reach * 0.9 - near - 60) / 260); return { q, g: a, k: (0.95 - 0.6 * z) * a * (1 - seg(p, pull, pull + 0.03)), w: 0.022 }; }), { a: CY, b: CY, w: PALE }); lanes(b, p, T, pull, grow); }
    // 雪：冻住的那半拍，连雪也停在半空
    b.bits({ n: 130, way: 'fall', box: [b.ex, 2.8, 1.2], dir: [0.08, -1, 0], v: hold > 0.5 ? [0, 0.001] : [0.04, 0.2], spr: 'snow', size: [0.01, 0.036], br: 1.1 * dark * (0.3 + 0.7 * grow), tw: 0.5, spin: 0.4, seed: 4 });

    // 四边顶进来的大冰晶：把画面框住
    const gone = seg(s, 0, 0.12), rim = seg(p, 0.27, 0.5); if (rim > 0 && gone < 1) { const L: Solid[] = []; for (let i = 0; i < 4; i++) { const bot = i < 2, sg = i % 2 ? 1 : -1; L.push(...cluster(b, [sg * b.ex * 0.98, bot ? -b.down * 0.82 : b.up * 0.9, 0.35], seg(rim, 0.1 * i, 0.55 + 0.12 * i), { n: 6, size: bot ? 0.98 : 0.7, dir: (bot ? 1 : -1) * (Math.PI / 2 + sg * 0.62), cone: 2.0, seed: 10 + i, k: 1 - gone, toward: 0.9 })); } b.solids(L, { spin: 0.4 + p * 2.6, key: KEY, edge: EDGE }); }
    PIN.forEach(([a, , ang, z0], i) => {
      const z = z0 * 0.88;
      const h = hit[i], e = seg(p, h - 0.062, h), q = (p - h) * D; if (e <= 0) return; const last = i === 1, off = last ? inn(seg(p, pull - 0.012, pull + 0.03)) : inn(seg(p, 0.78 + i * 0.02, 0.86 + i * 0.02)); if (off >= 1) return; const sg = ang > 0 ? 1 : -1;
      // 刀尖朝里、柄朝着人斜斜地翘出来；从镜头旁边擦进来，一路转着飞，越飞越小。拔的时候柄冲着镜头出来
      const d: V3 = [-Math.sin(ang) * 0.70, Math.cos(ang) * 0.70, -0.70], hub: V3 = [a[0] - d[0] * z * 0.8, a[1] - d[1] * z * 0.8, a[2] - d[2] * z * 0.8], from: V3 = [sg * 0.62, 0.50 - 0.35 * i, b.cam + 0.55], out_: V3 = [hub[0] * 0.45 + 0.1, hub[1] * 0.3 + 0.5, b.cam + 0.7];
      const K: Key[] = [[h - 0.062, [...from, d[0] * 0.25, d[1] * 0.25 + 0.05, -1, 9.4 * sg, z]], [h, [...hub, ...d, 0, z], 'lin'], [h + 0.5, [...hub, ...d, 0, z]]], buzz = q > 0 ? Math.sin(q * 88) * 0.09 * Math.exp(-q * 5) : 0, tug = last ? hump(p, 0.565, 0.6, pull) : 0, G = (g: number) => pose(g, K), M0 = G(p);
      const wob: V3 = [M0.d[0] + buzz * 0.8 + 0.05 * tug * Math.sin(t * 60), M0.d[1] + buzz * 0.5 + 0.10 * tug, M0.d[2]], o = pose(0, [[0, [lerp(M0.at[0], out_[0], off), lerp(M0.at[1], out_[1], off), lerp(M0.at[2], out_[2], off) + 0.05 * tug, ...wob, M0.roll + 7 * off * sg, z]], [1, [0, 0, 0, 0, 1, 0, 0, 1]]]), at = o.at, m = o.m;
      const k = 1 - seg(off, 0.75, 1), T0 = seg(p, h, h + 0.13);
      // 刀尖底下那簇冰，先画后头的
      const C = cluster(b, [a[0], a[1], 0.02], T0 * (1 - gone), { n: 11, size: 0.4 * (1 + 0.12 * i), seed: i, dir: ang + Math.PI / 2, cone: 3.7, k: 1 - gone, toward: 0.9 }); b.solids(C.filter((_, j) => j % 2 === 0), { spin: 0.3 + p * 3, shadow: [0.04, -0.07, 0.35] });
      if (e < 1) for (let c = -1; c < 2; c++) b.band(Array.from({ length: 12 }, (_, j): V3 => { const w = G(p - 0.03 * (1 - j / 11)); return upon(w, -0.2 * z, c * 0.12 * z); }), { wide: () => (c ? 0.018 : 0.05), mat: 0, k: c ? 0.8 : 0.45, fade: (u) => u * u, a: CY, w: PALE });
      hero(b, x, 'kunai', { size: z, m, at, k, sweep: 1.3 - 1.7 * seg(p, h + 0.01, h + 0.12), flash: q > 0 ? 0.55 * Math.exp(-q * 9) : 0, shadow: q > 0 && !off ? [0.12, -0.16, 0.7] : undefined, key: KEY, ...(e < 1 || off > 0 ? swish(b, off ? (g) => ({ ...o, at: [o.at[0], o.at[1], o.at[2] - (g < p ? 0.35 : 0)] }) : G, p, 0.004, 1) : {}) });
      b.solids(C.filter((_, j) => j % 2 === 1).map((v) => ({ ...v, size: v.size * 0.62, at: [lerp(a[0], v.at[0], 0.62), lerp(a[1], v.at[1], 0.62), v.at[2] + 0.12] as V3 })), { spin: 0.9 + p * 3 });
      if (q > 0) { const c = b.see(a); jolt(b, q, 0.85 + 0.2 * i, 17); b.star(c[0], c[1], 0.55, 2.2 * Math.exp(-q * 13), PALE).glow(c[0], c[1], 0.9, 0.8 * Math.exp(-q * 6), CY).wave(seg(q, 0, 0.4), 1.5, { at: [c[0], c[1]], w: 0.05, push: 0.045, k: 0.12 }).bits({ n: 230, age: q, life: 0.9, at: a, v: [0.4, 4.4], dir: [0, 0.2, 0.4], drag: 2.8, grav: 2.4, size: [0.004, 0.017], long: 1.5, br: 2.3, c: [PALE, CY, DEEP], seed: i }); burst(b, [...IDS], q, { n: 11, at: a, v: [0.8, 3.2], size: [0.03, 0.1], mat: 'ice', c: () => [0.62, 0.86, 1], grav: 4.2, life: 0.95, seed: i + 3, toward: 1.5 }); }
    });
    rush(b, 0.55 * hit.reduce((v, h) => Math.max(v, hump(p, h - 0.05, h - 0.012, h + 0.012)), 0), { v: -13, c: CY, r: [0.7, 2.6] }); rush(b, 0.75 * hump(p, pull, pull + 0.02, pull + 0.1), { v: 12, c: PALE, r: [0.6, 2.6], seed: 2 });
    // 冻住：玻璃上一道光慢慢扫过去
    if (hold > 0) { const u = seg(p, 0.5, pull); b.band([[-1.9 + 3.6 * u, b.up + 0.2, 0.2], [-2.4 + 3.6 * u, 0, 0.2], [-3 + 3.6 * u, -b.down - 0.2, 0.2]].map((v) => v as V3), { wide: () => 0.24, mat: 17, k: 0.9 * Math.sin(u * Math.PI), a: PALE, w: PALE, over: true }); }
    // 拔刀：冰从那一点整面炸开，迎着镜头飞
    if (s > 0) { const a = PIN[1][0], c = b.see(a); shatter(b, s, T[1], (0.9 - pull) * D, far + 260); jolt(b, s, 1.9, 12); b.post.flash = Math.max(b.post.flash, 0.2 * Math.exp(-s * 15)); b.star(c[0], c[1], 1.1, 2.6 * Math.exp(-s * 12), PALE).wave(seg(s, 0, 0.55), 3.6, { at: [c[0], c[1]], w: 0.05, push: 0.07, k: 0.12 });
      burst(b, [...IDS], s, { n: 30, at: [0, -0.4, 0.3], box: [1.1, 2.0, 0.2], v: [1, 4.2], dir: [0, 0.25, 0.9], size: [0.07, 0.34], mat: 'ice', c: (i) => (i % 4 ? [0.6, 0.86, 1] : [0.85, 0.95, 1]), grav: 4.4, drag: 1.0, life: 1.35, toward: 1.6, seed: 20, spin: 3.2 }); burst(b, [...IDS], s, { n: 26, at: [a[0], a[1], 0.4], v: [2, 6], size: [0.03, 0.12], mat: 'ice', c: () => [0.75, 0.92, 1], grav: 3.6, life: 1.2, toward: 2, seed: 33 });
      b.bits({ n: 1100, age: s, life: 1.5, box: [1.1, 2.0, 0.2], at: [0, -0.4, 0.2], dir: [0, 0.1, 0.5], v: [0.4, 4], drag: 1.5, grav: 2.2, size: [0.004, 0.018], br: 2, tw: 0.8, c: [PALE, CY, DEEP], seed: 5 }); }
    b.post.bloom = 0.9; safe(b); trail(b, { spr: 'snow', k: 0.7 });
  },
  lite(b, p, x) {
    // 短的一版：三把苦无从你耳边飞进去，钉住，冰簇炸开；最后全碎了朝你扑过来
    const D = 1.9, f = 1 - seg(p, 0.88, 0.98), crack = 0.70, s = (p - crack) * D, gone = seg(s, 0, 0.06), P: [V3, V3][] = [[[-0.46, 0.28, 0.05], [-0.42, -0.10, -0.86]], [[0.50, -0.02, 0.05], [0.46, 0.10, -0.84]], [[-0.10, -0.62, 0.05], [-0.16, -0.46, -0.84]]]; b.A = CY; b.W = PALE; b.key = KEY; b.edge = EDGE; b.look({ wide: 1.75, yaw: -0.20 + 0.40 * io(seg(p, 0.1, 0.66)), pitch: -0.08 });
    P.forEach(([a, d0], i) => {
      const h = 0.13 + i * 0.09, q = (p - h) * D, d = norm(d0), z = 0.50, F = (g: number): Pose => { const e = seg(g, h - 0.075, h), l = (1 - e) * 2.7, w = g > h ? Math.sin((g - h) * D * 88) * 0.10 * Math.exp(-(g - h) * D * 5) : 0, dd = norm([d[0] + w, d[1] + w * 0.6, d[2]]), r = (1 - e) * 9 + 0.4 * i; return { at: [a[0] - dd[0] * (l + z * 0.78), a[1] - dd[1] * (l + z * 0.78), a[2] - dd[2] * (l + z * 0.78)], d: dd, roll: r, size: z, m: point(dd, r) }; }; if (p < h - 0.075) return; const n = F(p);
      b.solids(cluster(b, a, seg(p, h, h + 0.22) * (1 - gone), { n: 8, size: 0.32, seed: i, dir: Math.PI / 2, cone: 6 }), { shadow: [0.03, -0.05, 0.3] }); if (gone < 1) hero(b, x, 'kunai', { size: z, m: n.m, at: n.at, ...swish(b, F, p, 0.010, 1), k: f * (1 - gone), sweep: 1.3 - 1.7 * seg(p, h, h + 0.2), flash: q > 0 ? 0.5 * Math.exp(-q * 9) : 0, shadow: q > 0 ? [0.06, -0.09, 0.5] : undefined });
      if (q > 0) { const c = b.see(a); b.star(c[0], c[1], 0.36, 1.8 * Math.exp(-q * 12), PALE).bits({ n: 120, age: q, life: 0.7, at: a, dir: [0, 0.3, 0.8], v: [0.3, 3], drag: 3, grav: 2, size: [0.004, 0.015], long: 1.5, br: 2, c: [PALE, CY, DEEP], seed: i }); } });
    if (s > 0) { b.solids(Array.from({ length: 34 }, (_, i): Solid => { const r = (j: number) => b.r(i, 520 + j), e = 1 - Math.exp(-s * (2.6 + 2 * r(0))), a = r(1) * TAU, l = 0.25 + 0.9 * r(2); return { id: IDS[i % 4], at: [Math.cos(a) * l * (0.5 + 1.3 * e), Math.sin(a) * l * (0.5 + 1.1 * e) - 0.05 - 1.1 * s * s, Math.min(b.cam - 0.3, 0.1 + e * (0.3 + 2.2 * r(3) ** 2))], size: 0.05 + 0.11 * r(4), rot: [s * 6 * (r(5) - 0.5) + r(6) * 3, s * 6 * (r(7) - 0.5), r(8) * 6], mat: 'ice', c: [0.65, 0.88, 1], k: f * (1 - seg(s, 0.35, 0.55)), blur: near(b, e * 2.2 * r(3) ** 2, 0.6) * 0.4, seed: i }; }).sort((q, r) => q.at[2] - r.at[2])); b.star(0, -0.05, 0.7, 1.6 * Math.exp(-s * 12), PALE).wave(seg(s, 0, 0.4), 2.4, { at: [0, -0.05], w: 0.06, push: 0.06, k: 0.12 }); rush(b, 0.7 * hump(s, -0.02, 0.05, 0.22), { v: 11, c: PALE, r: [0.3, 2.2] }); }
    b.bits({ n: 60, way: 'fall', spr: 'snow', box: [1.5, 1.2, 0.8], dir: [0.1, -1, 0], v: [0.1, 0.4], size: [0.012, 0.04], br: 1.1 * seg(p, 0.1, 0.4) * f, spin: 0.8, tw: 0.6 });
  },
};
/** 一枝霜花：从 at 往 a0 那头长，枝上再分枝。thaw：这一处化了几成 */
export function rime(b: Scene, at: V3, a0: number, z: number, g: number, id: number, thaw: (x: number, y: number) => number): Line[] {
  const L: Line[] = [], arm_ = (p: V3, a: number, l: number, k: number, lv: number, id2: number) => {
    if (l < 0.035) return; const n = 9, P: V3[] = []; for (let i = 0; i <= n; i++) { const f = i / n; P.push([p[0] + Math.cos(a) * l * f, p[1] + Math.sin(a) * l * f, 0]); }
    const m = P[n >> 1], v = k * thaw(m[0], m[1]); if (v > 0.03) L.push({ p: P, k: v, w: lv ? 0.018 : 0.026, fade: (f) => 1 - 0.65 * f });
    if (lv < 2) for (let i = 1; i < (lv ? 4 : 7); i++) { const f = i / (lv ? 4.4 : 7.4), c = P[Math.min(n, Math.round(f * n))]; for (const s of [-1, 1]) arm_(c, a + s * 1.047, l * (lv ? 0.3 : 0.42) * (1 - f * 0.75) * (0.7 + 0.5 * b.r(id2 * 9 + i * 2 + s, 35)), k * 0.72, lv + 1, id2 * 3 + i); }
  };
  for (let i = -1; i <= 1; i++) arm_(at, a0 + i * 0.56, z * (i ? 0.72 : 1) * g * (0.85 + 0.3 * b.r(id + i + 1, 36)), i ? 0.75 : 1, 0, id * 5 + i + 2); return L;
}
