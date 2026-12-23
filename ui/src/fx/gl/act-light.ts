// 光：天光。把整屏的光都收走，收进一根顶天立地的锏里；光翼在它背后展开；落下来的时候没有声音，也不晃，只有光，每个字都拖着长长的影子。
import { back, inn, io, out, TAU } from '../kit';
import { boxes, rims } from './boxes';
import { along, clamp, flat, hero, lerp, safe, shafts, span } from './stage';
import { hump, seg, turn, type Line, type Scene, type Solid, type V3 } from './scene';
import { edgeAt, mid, trail, type Play } from './sig-kit';

const COLD: V3 = [0.72, 0.85, 1], WHITE: V3 = [0.96, 0.985, 1], ICE: V3 = [0.5, 0.68, 1];
/** 一对羽翼：三层真羽毛，从收着到张满。open 张开几成，lift 往上扬几成 */
export function wings(b: Scene, o: { at: V3; size: number; open: number; lift?: number; k?: number; lit?: number; dis?: number; blur?: number; edge?: V3; key?: V3; out?: boolean }) {
  if (o.open <= 0.01 || (o.k ?? 1) <= 0.01) return; const { t } = b, L: Solid[][] = [[], [], []], z = o.size, lift = o.lift ?? 0, N = [13, 12, 10], len = [0.6, 0.36, 0.2], lit = o.lit ?? 1;
  for (const sg of [-1, 1]) for (let l = 0; l < 3; l++) for (let i = 0; i < N[l]; i++) {
    const u = i / (N[l] - 1), e = back(clamp(o.open * 1.5 - 0.5 * (1 - u) * 0.8 - l * 0.05)), q = clamp(e, 0, 1.1), a = u * (l === 2 ? 0.92 : 1), breath = 0.025 * Math.sin(t * 1.7 - u * 2.4);
    // 翅骨：肩 → 肘往上拱 → 腕 → 尖
    const X = lerp(0.10, 0.06 + 1.02 * a - 0.12 * a * a, q), Y = lerp(-0.1 - 0.35 * a, 0.02 + 1.35 * a * (1 - 0.52 * a) + lift * 0.55 * a, q), x = X * z, y = (Y + breath * a) * z, an = lerp(2.9, lerp(2.72, 0.52, u ** 0.82) - lift * 0.35 * (0.4 + u), q) + breath * 1.4, s = len[l] * z * (l === 0 ? 0.66 + 0.5 * Math.sin((0.16 + 0.72 * u) * Math.PI) : 0.85 + 0.3 * Math.sin(u * 3)) * (0.35 + 0.65 * clamp(q)), r = b.r(i + l * 20 + (sg > 0 ? 70 : 0), 220) - 0.5, g = (0.62 + 0.3 * u + 0.1 * r) * lit * [0.72, 0.92, 1.12][l];
    L[l].push({ id: 'feather', at: [o.at[0] + sg * (x + Math.sin(an) * s * 0.94), o.at[1] + y + Math.cos(an) * s * 0.94, o.at[2] - 0.12 + l * 0.05 + 0.18 * a * a], size: s, rot: [r * 0.25, sg * (0.32 + 0.25 * r) + 0.2 * (1 - q), -sg * an + r * 0.05], mat: 'feather', c: [0.84 * g, 0.92 * g, 1.04 * g], k: o.k, seed: i * 0.7 + l, dis: o.dis, blur: o.blur, flip: sg < 0 });
  }
  L.forEach((q, l) => b.solids(q.reverse(), { sun: [0, 1.6, 2.6], shadow: [0.0, -0.035, l ? 0.5 : 0.25], edge: o.edge || [0.75, 0.88, 1.1], key: o.key || [1.1, 1.16, 1.25] }));
}
/** 往下飘的羽毛 */
export function plumes(b: Scene, n: number, s: number, o: { from: V3; wide: number; size: [number, number]; v?: number; k?: number; shadow?: V3; seed?: number; tone?: number }) {
  if (s <= 0 || (o.k ?? 1) <= 0.01) return; const L: Solid[] = []; for (let i = 0; i < n; i++) { const r = (j: number) => b.r(i + (o.seed || 0) * 50, 221 + j), e = Math.max(0, s - r(0) * 0.7), v = (o.v ?? 0.8) * (0.6 + 0.7 * r(1)), ph = r(2) * TAU, w = 1.5 + r(3), y = o.from[1] + (r(4) - 0.5) * 1.4 - v * e; if (y < -b.down - 0.5) continue; const T = o.tone ?? 1, z = lerp(o.size[0], o.size[1], r(5)), d = o.from[2] + (r(8) - 0.5) * 1.2; L.push({ id: 'feather', at: [o.from[0] + (r(6) - 0.5) * 2 * o.wide + 0.32 * Math.sin(e * w + ph), y + 0.1 * Math.cos(e * w * 2 + ph * 2), d], size: z, rot: [0.75 * Math.sin(e * w * 0.9 + ph), 0.8 * Math.cos(e * w + ph), r(7) * TAU + 0.8 * Math.sin(e * w + ph)], mat: 'feather', c: [0.86 * T, 0.93 * T, 1.03 * T], k: (o.k ?? 1) * clamp(e * 5), blur: d > 0.9 ? (d - 0.9) * 3 : 0, seed: i }); }
  b.solids(L.sort((p, q) => p.at[2] - q.at[2]), { shadow: o.shadow, edge: [0.7, 0.85, 1.1] });
}

/** 光是从页面上抽走的：一个框一个框，边先亮一下，光沿着边流到一头，拉成一条线钻进锏里，那块就暗了。最后颜色一圈圈还回来，圈子扫到哪个框，哪个框的边再亮一下 */
function drawn(b: Scene, p: number, to: V3, o: { from: [number, number]; ret: number; reach: number }) {
  const L = boxes(b, 16, 26, 12), n = L.length, T = b.px(to), W: Line[] = [], R: Parameters<typeof rims>[1] = [];
  if (p < 0.3) L.forEach((q, i) => { const j = (i * 7) % n, s0 = 0.015 + 0.15 * (j / Math.max(1, n - 1)), e = p - s0; if (e < 0 || e > 0.14) return; const a = edgeAt(q, ...T), c = b.on(...a), far: [number, number] = [q[0] + q[2] - (a[0] - q[0]), q[1] + q[3] - (a[1] - q[1])], g = out(seg(e, 0, 0.045)), off = seg(e, 0.045, 0.085); if (off < 1) R.push({ q, k: 1.1 * (1 - off), g, from: far, w: 0.02 });
    const h = inn(seg(e, 0.03, 0.1)), tl = inn(seg(e, 0.055, 0.135)), side = i % 2 ? 1 : -1, P: V3[] = []; if (h > 0 && tl < 1) { const dx = to[0] - c[0], dy = to[1] - c[1]; for (let k = 0; k <= 16; k++) { const f = lerp(tl, h, k / 16), w = 0.22 * Math.sin(f * Math.PI) * side; P.push([c[0] + dx * f - dy * w, c[1] + dy * f + dx * w, 0.05]); } W.push({ p: P, k: 1.5, w: 0.026, fade: (f) => f ** 1.4 }); const z = P[16]; b.star(z[0], z[1], 0.14, 1.6, WHITE); } });
  if (o.ret > 0 && o.ret < 1) for (const q of L) { const m = mid(q), d = Math.hypot(m[0] - o.from[0], m[1] - o.from[1]) - o.reach, k = Math.exp(-((d / 46) ** 2)); if (k > 0.03) R.push({ q, k: 1.1 * k, w: 0.022 }); }
  rims(b, R, { a: COLD, b: COLD, w: WHITE }); b.web(W, { a: COLD, b: ICE, w: WHITE });
}
/** 有几根羽毛不往地上落，正好歇在框的上沿 */
function rest(b: Scene, p: number, s: number) {
  if (s <= 0) return; const L = boxes(b, 12, 60, 20).filter((q) => q[1] > b.h * 0.16), F: Solid[] = [], n = Math.min(4, L.length);
  for (let i = 0; i < n; i++) { const q = L[Math.floor(((i + 0.5) / n) * L.length)], r = (j: number) => b.r(i, 260 + j), z = 0.17 + 0.08 * r(0), to = b.on(q[0] + q[2] * (0.2 + 0.6 * r(1)), q[1], 0.12), f = seg(s, 0.1 + 0.25 * r(2), 1.35 + 0.35 * r(3)), sw = Math.sin(f * 10 + i) * (1 - f), off = inn(seg(p, 0.93, 0.995)), lie = (r(4) > 0.5 ? 1 : -1) * (Math.PI / 2 - 0.12); if (f <= 0) continue; F.push({ id: 'feather', at: [to[0] + 0.45 * sw + 0.5 * off, lerp(b.up + 0.5, to[1] + z * 0.16, out(f)) - 0.5 * off, 0.12 + 0.35 * (1 - f)], size: z, rot: [0.6 * sw, 0.7 * sw, lie + 1.1 * sw + off], mat: 'feather', c: [0.9, 0.96, 1.05], k: clamp(f * 6) * (1 - off), seed: i + 3 }); }
  b.solids(F, { shadow: [0.05, -0.05, 0.45], edge: [0.7, 0.85, 1.1] });
}

export const gaze: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, nova = b.combo >= 3, T = b.touch.length ? b.touch[b.touch.length - 1] : null, fall = 0.505; b.A = COLD; b.B = ICE; b.W = WHITE; b.key = [1.1, 1.15, 1.25]; b.edge = [0.62, 0.8, 1.15];
    const drain = io(seg(p, 0.0, 0.2)), wh = seg(p, fall, fall + 0.035), ret = seg(p, 0.7, 0.93), Z = 1.78, up = io(seg(p, 0.4, 0.465)), drop = inn(seg(p, 0.472, fall)), gone = seg(p, 0.76, 0.9);
    // 光从锏身上来：举着的时候影子慢慢扫；手指按住就跟着手指走
    const base: V3 = [0, -0.36 + 0.5 * up - 0.62 * drop, 0.15], f = T ? Math.exp(-T.s * 2) : 0, lx = 0.28 * Math.sin((p - fall) * 7), ly = 0.75, ax = lx + ((T?.x || 0) - lx) * f, ay = ly + ((T?.y || 0) - ly) * f, [px, py] = b.px([ax, ay, 0]);
    b.sheet('gaze', [px, py, drain, wh], [ret > 0 ? 20 + ret ** 1.35 * Math.hypot(b.w, b.h) * 1.15 : 0, 40 + 330 * io(seg(p, fall, 0.68)), 0, 0]); b.amb = 1 - 0.9 * io(seg(p, 0.03, 0.24)) * (1 - wh); b.post.front = clamp(drain * 3) * (1 - seg(p, 0.86, 0.95));
    b.post.tint = [0.008 * drain * (1 - wh), 0.014 * drain * (1 - wh), 0.03 * drain * (1 - wh)];
    drawn(b, p, [0, base[1] + 0.5, 0.1], { from: [px, py], ret, reach: 20 + ret ** 1.35 * Math.hypot(b.w, b.h) * 1.15 });
    // 光从四面八方往中间流
    const take = hump(p, 0.01, 0.15, 0.3); if (take > 0.01) b.bits({ n: 2200, way: 'gather', at: [0, 0.35, 0], life: 1.6, r: [1.4, 4.4], w: 0.08, drag: 2, size: [0.004, 0.015], long: 2.8, br: 2 * take, fin: 0.35, fout: 0.12, seed: 3, c: [WHITE, COLD, ICE] });
    { const l = hump(p, 0.02, 0.12, 0.3); if (l > 0.01) b.band([[0, 2.4, 0], [0, 0.8, 0], [0, -0.8, 0], [0, -3.2, 0]], { wide: () => 0.05 + 0.03 * l, mat: 0, k: 1.8 * l, fade: (u) => Math.sin(u * Math.PI) ** 0.5, a: COLD, w: WHITE }); }
    shafts(b, 0.55 * span(p, 0.18, 0.36, 0.49, 0.5), { n: 7, lean: 0.12, wide: 0.42, c: [0.7, 0.84, 1], seed: 5 }); b.dust(1.2 * drain * (1 - wh), 110);

    // 翼在锏后头张开
    const open = seg(p, 0.27, 0.41), w0 = (1 - seg(p, fall - 0.006, fall + 0.03)); if (open > 0 && w0 > 0) { b.glow(0, 0.45 + 0.3 * up, 2.2, 0.32 * open * w0, ICE); wings(b, { at: [0, base[1] + 0.42, -0.15], size: 1.22, open: out(open), lift: up - 1.5 * drop, k: 1, dis: 1 - w0, lit: 1.15 + 0.4 * up }); }
    // 光锏：一节一节从柄往上亮，每亮一节荡开一圈
    const grow = seg(p, 0.1, 0.285), show = grow > 0 ? 0.36 + 0.66 * io(grow) : 0, m = turn(0.03, 0.42 * Math.sin(t * 0.8) * (1 - wh * 0.6), 0.0), em = lerp(0.55, 1.15, seg(p, 0.28, 0.45)) * (1 - 0.92 * wh);
    if (show > 0 && gone < 1) { hero(b, x, 'mace', { size: Z, m, at: base, dis: Math.max(1 - clamp(grow * 1.35), gone), em: 1 + 3 * em, halo: 0.42 * (1 - wh) * clamp(grow * 2), sweep: 1.25 - 1.6 * seg(p, 0.14, 0.33), shadow: wh > 0 ? [0.16, -0.24, 0.55 * wh] : undefined, key: [1.1, 1.15, 1.25] });
      for (let i = 0; i < 8; i++) { const a = 0.135 + i * 0.0185, e = (p - a) * D; if (e < 0 || e > 0.9) continue; const c = flat(along(m, base, Z * (-0.03 + i * 0.128))); b.glow(c[0], c[1], 0.42, 1.1 * Math.exp(-e * 6), WHITE).hoop(0.1 + 0.75 * out(clamp(e * 1.4)), turn(1.32, 0, 0), [c[0], c[1], 0.1], 0.02, 0.9 * Math.exp(-e * 4.5), { c: COLD, n: 56 }); }
      // 锏身自己就是光
      if (!wh) { const a = flat(along(m, base, Z * 0.0)), c = flat(along(m, base, Z * 0.92)), k = seg(grow, 0.3, 1); b.band([[a[0], a[1], 0], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 0], [c[0], c[1], 0]], { wide: () => 0.3 + 0.12 * up, mat: 0, k: (0.35 + 0.5 * up) * k, fade: (u) => Math.sin((0.08 + 0.84 * u) * Math.PI) ** 0.6, a: ICE, w: COLD }); b.star(c[0], c[1], 0.5 + 0.12 * up, (0.8 + 1.5 * up) * k * (0.8 + 0.2 * Math.sin(t * 5)), WHITE); } }
    // 落下：没有震动，只有光
    if (wh > 0 && ret < 1) { const e = (p - fall) * D, q = b.on(px, py); b.post.flash = 0.8 * Math.exp(-e * 5) * clamp(e * 30); b.star(q[0], q[1], 0.75, 1.4 * Math.exp(-e * 1.5), WHITE); b.band([[-1.6, base[1] - 1.72, 0.1], [-0.5, base[1] - 1.72, 0.1], [0.5, base[1] - 1.72, 0.1], [1.6, base[1] - 1.72, 0.1]], { wide: () => 0.04 + 0.4 * Math.exp(-e * 9), mat: 0, k: 1.6 * Math.exp(-e * 3), fade: (u) => Math.sin(u * Math.PI), a: COLD, w: WHITE, over: true }); }
    // 翼散成羽毛，一根根落地；在白纸上拖着淡影子
    plumes(b, 26, (p - fall + 0.006) * D, { from: [0, 0.95, 0.35], wide: 1.25, size: [0.13, 0.32], v: 0.95, k: 1 - seg(p, 0.92, 0.985), shadow: [0.09, -0.15, 0.4], tone: 0.98 });
    rest(b, p, (p - fall - 0.02) * D);
    if (gone > 0) b.bits({ n: 700, age: (p - 0.76) * D, life: 1.1, at: base, box: [0.08, 1.6, 0.05], dir: [0, 0.6, 0.2], v: [0.1, 0.9], drag: 1.5, grav: -0.3, size: [0.004, 0.016], br: 2 * (1 - gone), c: [WHITE, COLD, ICE], seed: 31 });
    // 彩蛋：锏尖上那颗人造恒星走完一生。平稳、变大、转蓝白、塌下去、超新星
    if (nova && p < 0.56) { const a = seg(p, 0.12, 0.42), c = flat(along(m, base, Z * 1.02)), r = 0.05 + 0.5 * io(seg(a, 0.3, 0.9)) * (1 - 0.93 * inn(seg(p, 0.45, 0.5))), k = seg(p, 0.1, 0.16) * (1 - seg(p, 0.53, 0.56)); b.field('orb', { at: [c[0], c[1]], x: [3, r, 0.7], k: 0.85 * k, g: 0.9 + a, over: true }).glow(c[0], c[1], r * 4.5, 0.4 * k).glow(c[0], c[1], r * 2, 0.6 * k, WHITE); const s = (p - fall) * D; if (s > 0) b.spray(s, { at: [c[0], c[1], 0], n: 1600, v: 6.5, life: 1.6, size: 0.8, c: [WHITE, COLD, ICE] }).wave(seg(s, 0, 0.9), 4, { at: [c[0], c[1]], w: 0.05, push: 0.05 }); }
    b.lens.zoom += 0.1 * io(seg(p, 0.0, 0.3)) * (1 - 0.8 * io(seg(p, 0.3, 0.46))) * (1 - wh); b.lens.y += -0.02 * up * (1 - drop); b.post.bloom = 1.1; safe(b); void out;
    trail(b, { c: [WHITE, COLD, ICE] });
  },
  lite(b, p, x) {
    const D = 1.9, f = 1 - seg(p, 0.8, 0.97), g = seg(p, 0.05, 0.36), open = seg(p, 0.24, 0.52), up = io(seg(p, 0.5, 0.62)), Z = 0.98, m = turn(0, 0.35 * Math.sin(b.t), 0), at: V3 = [0, -0.12 + 0.12 * up, 0.15]; b.A = COLD; b.B = ICE; b.W = WHITE; b.edge = [0.62, 0.8, 1.15];
    b.bits({ n: 900, way: 'gather', life: 0.8, r: [1, 3], w: 0.25, drag: 2, size: [0.005, 0.016], long: 2.6, br: 2 * hump(p, 0.02, 0.2, 0.4), fin: 0.3, fout: 0.15, c: [WHITE, COLD, ICE] }).glow(0, 0.2, 1.5, 0.25 * open * f, ICE);
    wings(b, { at: [0, at[1] + 0.2, -0.1], size: 0.74, open: out(open), lift: up * 0.8, k: f, dis: 1 - f }); hero(b, x, 'mace', { size: Z, m, at, dis: Math.max(1 - clamp(g * 1.35), 1 - f), em: 1.6 + 1.6 * up, halo: 0.4 * g * f, sweep: 1.25 - 1.6 * seg(p, 0.1, 0.4) });
    const c = flat(along(m, at, Z * 0.95)), s = (p - 0.62) * D; b.star(c[0], c[1], 0.4 + 0.5 * up, (0.5 + 1.5 * up) * g * f, WHITE); if (s > 0) { b.glow(c[0], c[1], 2, 1.1 * Math.exp(-s * 4), WHITE); plumes(b, 12, s, { from: [0, 0.8, 0.3], wide: 1, size: [0.1, 0.2], v: 0.9, k: f }); }
  },
};
