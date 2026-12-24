// 光：天光。把整屏的光都收走，收进一根顶天立地的锏里：人站在锏底下往上看，柄尾杵在眼前，尖扎进天里。
// 翅膀在它背后张开，翅尖一直弯到镜头跟前。锏往后一抡，尖从头顶上过来，再劈下去，扎进页面里：没有声音，只有光，每个字都拖着长长的影子。
import { inn, io, out } from '../kit';
import { boxes, rims } from './boxes';
import { camera, HOME, linger, pose, ring, run, rush, sail, swish, upon, type Key } from './move';
import { DRESS, plume, plumes, wings } from './plumage';
import { hump, seg, type Line, type Scene, type Solid, type V3 } from './scene';
import { edgeAt, mid, trail, type Play } from './sig-kit';
import { clamp, hero, lerp, safe, shafts, span } from './stage';

const COLD: V3 = [0.72, 0.85, 1], WHITE: V3 = [0.96, 0.985, 1], ICE: V3 = [0.5, 0.68, 1];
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
  for (let i = 0; i < n; i++) { const q = L[Math.floor(((i + 0.5) / n) * L.length)], r = (j: number) => b.r(i, 260 + j), z = 0.17 + 0.08 * r(0), to = b.on(q[0] + q[2] * (0.2 + 0.6 * r(1)), q[1], 0.12), f = seg(s, 0.1 + 0.25 * r(2), 1.35 + 0.35 * r(3)), sw = Math.sin(f * 10 + i) * (1 - f), off = inn(seg(p, 0.93, 0.995)), lie = (r(4) > 0.5 ? 1 : -1) * (Math.PI / 2 - 0.12); if (f <= 0) continue; F.push({ id: 'feather', at: [to[0] + 0.45 * sw + 0.5 * off, lerp(b.up + 0.5, to[1] + z * 0.16, out(f)) - 0.5 * off, 0.12 + 0.35 * (1 - f)], size: z, rot: [0.6 * sw, 0.7 * sw, lie + 1.1 * sw + off], ...plume('light', i), k: clamp(f * 6) * (1 - off), seed: i + 3 }); }
  b.solids(F, { shadow: [0.05, -0.05, 0.45], edge: DRESS.light.edge });
}

/** 锏的姿势：[锏身下半截那一点 x y z，尖朝哪儿 x y z，绕自己转，多大] */
const GRIP: Key[] = [[0.08, [0, 0.10, 0.12, 0, 0.82, -0.57, 0.9, 1.12]], [0.285, [0, 0.08, 0.10, 0, 0.84, -0.54, -0.2, 1.12]], [0.40, [0.02, 0.10, 0.06, 0.02, 0.86, -0.50, -0.55, 1.12]],
  [0.458, [0.30, -0.50, 0.06, 0.02, 0.74, 0.66, -0.95, 1.12]], [0.476, [0.33, -0.55, 0.02, 0.04, 0.70, 0.70, -1.0, 1.12]], [0.505, [0.16, -0.16, 0.34, -0.20, -0.90, -0.385, 0.35, 0.92], 'whip'], [0.60, [0.16, -0.16, 0.34, -0.20, -0.90, -0.385, 0.4, 0.92]], [1, [0.16, -0.16, 0.34, -0.20, -0.90, -0.385, 0.7, 0.92]]];
const SHOT: Key[] = [[0, HOME], [0.13, [0.10, -0.30, 0.02, 0, 0, 0, 1.6], 'out'], [0.285, [-0.12, -0.36, -0.02, 0, -0.05, 0.05, 1.7]], [0.40, [0.16, -0.22, 0.02, 0, 0, -0.35, 1.7]], [0.47, [0.24, -0.05, 0.07, 0, 0, -0.30, 1.85]], [0.507, [-0.10, 0.34, -0.04, 0, 0.10, -0.05, 1.75], 'whip'], [0.62, [0.12, 0.24, 0, 0, 0.05, -0.05, 1.55]], [0.76, [0.20, 0.14, 0, 0, 0, 0, 1.35]], [0.885, HOME], [1, HOME]];

const SMALL: Key[] = [[0, [0.5, 2.6, 0.9, 0.1, 0.8, 0.5, 1.6, 0.86]], [0.17, [0, -0.22, -0.05, 0.05, 0.96, 0.26, 0, 0.86], 'over'], [0.42, [0, -0.20, -0.05, 0, 0.97, 0.22, -0.1, 0.86]], [0.53, [0.26, -0.22, -0.30, 0.42, 0.86, -0.30, -0.3, 0.90]], [0.60, [0.34, -0.66, -0.10, -0.46, 0.60, 0.66, 0.1, 0.96], 'in'], [0.64, [0.34, -0.70, -0.12, -0.50, 0.52, 0.70, 0.1, 0.96], 'out'], [1, [0.34, -0.68, -0.12, -0.44, 0.62, 0.64, 0, 0.96]]];
export const gaze: Play = {
  cast(b, p, x) {
    const D = b.dur, t = b.t, nova = b.combo >= 3, T = b.touch.length ? b.touch[b.touch.length - 1] : null, fall = 0.505; b.A = COLD; b.B = ICE; b.W = WHITE; b.key = [1.1, 1.15, 1.25]; b.edge = [0.62, 0.8, 1.15];
    { const q = run(p, SHOT); q[1] += 0.05 * ring((p - fall) * D, 1.5, 2.6); camera(b, 0, [[0, q]], { piv: [0, -0.2, 0], hand: 0.8 }); }
    const drain = io(seg(p, 0.0, 0.2)), wh = seg(p, fall, fall + 0.035), ret = seg(p, 0.7, 0.93), up = io(seg(p, 0.4, 0.465)), gone = seg(p, 0.76, 0.88), F = (q: number) => pose(q, GRIP), M = F(p), tip = upon(M, M.size * 0.98), pin = upon(F(fall), 0.92 * 0.98);
    // 光从锏扎进去的那一点来；手指按住就跟着手指走
    const f = T ? Math.exp(-T.s * 2) : 0, ax = pin[0] + ((T?.x || 0) - pin[0]) * f, ay = pin[1] + ((T?.y || 0) - pin[1]) * f, [px, py] = b.px([ax, ay, 0]);
    b.sheet('gaze', [px, py, drain, wh], [ret > 0 ? 20 + ret ** 1.35 * Math.hypot(b.w, b.h) * 1.15 : 0, 40 + 330 * io(seg(p, fall, 0.68)), 0, 0]); b.amb = 1 - 0.9 * io(seg(p, 0.03, 0.24)) * (1 - wh); b.post.front = clamp(drain * 3) * (1 - seg(p, 0.86, 0.95));
    b.post.tint = [0.008 * drain * (1 - wh), 0.014 * drain * (1 - wh), 0.03 * drain * (1 - wh)];
    drawn(b, p, upon(M, 0.4), { from: [px, py], ret, reach: 20 + ret ** 1.35 * Math.hypot(b.w, b.h) * 1.15 });
    // 光从四面八方往锏身上流
    const take = hump(p, 0.01, 0.15, 0.3); if (take > 0.01) b.bits({ n: 2200, way: 'gather', at: upon(M, 0.2), life: 1.6, r: [1.4, 4.4], w: 0.08, drag: 2, size: [0.004, 0.015], long: 2.8, br: 2 * take, fin: 0.35, fout: 0.12, seed: 3, c: [WHITE, COLD, ICE] });
    { const l = hump(p, 0.02, 0.12, 0.3); if (l > 0.01) b.band([-2.2, -1, 0.4, 2, 4].map((u) => upon(M, u)), { wide: () => 0.05 + 0.03 * l, mat: 0, k: 1.8 * l, fade: (u) => Math.sin(u * Math.PI) ** 0.5, a: COLD, w: WHITE }); }
    shafts(b, 0.55 * span(p, 0.18, 0.36, 0.49, 0.5), { n: 7, lean: 0.12, wide: 0.42, c: [0.7, 0.84, 1], seed: 5 }); b.dust(1.2 * drain * (1 - wh), 110);

    // 翼：先贴着，一抖张开，翅尖弯到镜头跟前；抡锏的时候往后收，劈下去那一下往前猛扇，散成羽毛
    const open = seg(p, 0.27, 0.40), w0 = 1 - seg(p, fall - 0.004, fall + 0.045), beat = seg(p, 0.476, fall), W: V3 = [0, -0.02 + 0.10 * up, -0.55]; if (open > 0 && w0 > 0) { b.glow(0, 0.35, 2.2, 0.30 * open * w0, ICE); wings(b, { at: W, size: 1.42, open: out(open), lift: -0.35 + 0.65 * out(open) + 0.55 * up - 1.9 * beat ** 1.6, curl: 0.10 + 0.78 * io(open) - 0.70 * up + 0.72 * beat, k: 1, dis: 1 - w0, lit: 1.12 + 0.35 * up }); }
    // 光锏：一节一节从柄往上亮，每亮一节荡开一圈
    const grow = seg(p, 0.1, 0.285), em = lerp(0.55, 0.85, seg(p, 0.28, 0.45)) * (1 - 0.70 * wh);
    if (grow > 0 && gone < 1) { hero(b, x, 'mace', { size: M.size, m: M.m, at: M.at, dis: Math.max(1 - clamp(grow * 1.35), gone), em: 1 + 3 * em, halo: 0.42 * (1 - wh) * clamp(grow * 2), sweep: 1.25 - 1.6 * seg(p, 0.14, 0.33), shadow: wh > 0 ? [0.16, -0.24, 0.55 * wh] : undefined, key: wh > 0 ? [1.5, 1.5, 1.5] : [1.1, 1.15, 1.25], ...(p < fall + 0.02 && p > 0.4 ? swish(b, F, Math.min(p, fall), 0.0055, 1) : {}) });
      for (let i = 0; i < 8; i++) { const a = 0.135 + i * 0.0185, e = (p - a) * D; if (e < 0 || e > 0.9) continue; const at = upon(M, M.size * (-0.7 + i * 0.24)), c = b.see(at); b.glow(c[0], c[1], 0.36 * c[2], 1.1 * Math.exp(-e * 6), WHITE).hoop(0.1 + 0.75 * out(clamp(e * 1.4)), new Float32Array([M.m[0], M.m[1], M.m[2], M.m[6], M.m[7], M.m[8], M.m[3], M.m[4], M.m[5]]), at, 0.022, 0.9 * Math.exp(-e * 4.5), { c: COLD, n: 56 }); }
      // 锏身自己就是光
      if (!wh) { const c = b.see(tip), k = seg(grow, 0.3, 1); b.band([-0.75, -0.3, 0.3, 0.95].map((u) => upon(M, u * M.size)), { wide: () => 0.22 + 0.10 * up, mat: 0, k: 0.30 * (1 - 0.6 * up) * k, fade: (u) => Math.sin((0.08 + 0.84 * u) * Math.PI) ** 0.6, a: ICE, w: COLD }); b.star(c[0], c[1], (0.5 + 0.12 * up) * Math.min(2, c[2]), (0.8 + 0.9 * up) * k * (0.8 + 0.2 * Math.sin(t * 5)), WHITE); } }
    // 抡过头顶那一道：近处宽、远处窄的一整片光
    { const h = Math.min(p, fall), k = clamp((p - 0.48) / 0.008) * (1 - seg(p, fall, fall + 0.05)); if (k > 0) sail(b, (u) => { const o = F(lerp(Math.max(0.47, h - 0.026), h, u)); return [upon(o, 0.15 * o.size), upon(o, 0.99 * o.size)]; }, { k: 0.8 * k, n: 48, a: ICE, w: WHITE, seed: 2 }); rush(b, 0.6 * hump(p, 0.47, 0.497, fall + 0.03), { at: [pin[0], pin[1], 0], v: -10, r: [0.6, 2.6], c: COLD }); }
    // 落下：没有声音，只有光。一圈圈贴着页面推出去
    if (wh > 0 && ret < 1) { const e = (p - fall) * D, q = b.see([ax, ay, 0]); b.post.flash = 0.8 * Math.exp(-e * 5) * clamp(e * 30); b.star(q[0], q[1], 0.75, 1.4 * Math.exp(-e * 1.5), WHITE); for (let i = 0; i < 4; i++) { const u = seg(e, 0.10 * i, 0.9 + 0.22 * i); if (u > 0 && u < 1) b.hoop(0.1 + (2.4 + 0.3 * i) * out(u), undefined, [ax, ay, 0.02], 0.035 * (1 - 0.6 * u), 1.1 * (1 - u) ** 1.4, { mat: 0, c: i % 2 ? COLD : [1, 0.86, 0.55], n: 64 }); } }
    // 翼散成羽毛，近处的大而虚、远处的小，一根根落地；在白纸上拖着淡影子
    plumes(b, 34, (p - fall + 0.006) * D, { from: [0, 0.95, 0.45], wide: 1.25, size: [0.13, 0.30], v: 0.95, k: 1 - seg(p, 0.92, 0.985), shadow: [0.09, -0.15, 0.4], deep: 1.7 });
    rest(b, p, (p - fall - 0.02) * D);
    if (gone > 0) b.bits({ n: 700, age: (p - 0.76) * D, life: 1.1, at: M.at, box: [0.2, 0.9, 0.6], dir: [0, 0.6, 0.2], v: [0.1, 0.9], drag: 1.5, grav: -0.3, size: [0.004, 0.016], br: 2 * (1 - gone), c: [WHITE, COLD, ICE], seed: 31 });
    // 彩蛋：锏尖上那颗人造恒星走完一生。平稳、变大、转蓝白、塌下去、超新星
    if (nova && p < 0.56) { const a = seg(p, 0.12, 0.42), c = b.see(upon(M, M.size * 1.02)), z = Math.min(1.8, c[2]), r = (0.05 + 0.5 * io(seg(a, 0.3, 0.9)) * (1 - 0.93 * inn(seg(p, 0.45, 0.5)))) * z, k = seg(p, 0.1, 0.16) * (1 - seg(p, 0.53, 0.56)); b.field('orb', { at: [c[0], c[1]], x: [3, r, 0.7], k: 0.85 * k, g: 0.9 + a, over: true }).glow(c[0], c[1], r * 4.5, 0.4 * k).glow(c[0], c[1], r * 2, 0.6 * k, WHITE); const s = (p - fall) * D; if (s > 0) b.spray(s, { at: pin, n: 1600, v: 6.5, life: 1.6, size: 0.8, c: [WHITE, COLD, ICE] }).wave(seg(s, 0, 0.9), 4, { at: [c[0], c[1]], w: 0.05, push: 0.05 }); }
    b.lens.zoom += 0.05 * io(seg(p, 0.0, 0.3)) * (1 - 0.8 * io(seg(p, 0.3, 0.46))) * (1 - wh); b.post.bloom = 0.6; safe(b);
    trail(b, { c: [WHITE, COLD, ICE] });
  },
  lite(b, p, x) {
    // 短的一版：从镜头边上落下来立住，翅膀在背后张开，往后一仰，锏尖冲着你压下来
    const D = 1.9, hit = 0.60, f = 1 - seg(p, 0.82, 0.97), s = (p - hit) * D, open = seg(p, 0.14, 0.40), up = io(seg(p, 0.42, 0.53)), beat = seg(p, 0.545, hit), F = (q: number) => pose(linger(q, 0.59, 0.03), SMALL), n = F(p); b.look({ wide: 1.75, yaw: 0.10 * Math.sin(p * 5), pitch: -0.16 + 0.22 * io(seg(p, 0.5, 0.64)) }); b.A = COLD; b.B = ICE; b.W = WHITE; b.edge = [0.62, 0.8, 1.15];
    b.glow(0, 0.2, 1.5, 0.22 * open * f, ICE); wings(b, { at: [0, 0.02, -0.55], size: 0.98, open: out(open), lift: -0.25 + 0.5 * out(open) + 0.55 * up - 1.6 * beat ** 1.6, curl: 0.10 + 0.65 * io(open) - 0.5 * up + 0.75 * beat, k: 1, dis: 1 - f, lit: 1.12 });
    hero(b, x, 'mace', { size: n.size, m: n.m, at: n.at, ...swish(b, F, p, 0.012, 1), k: 1, dis: 1 - f, em: 1.6 + 1.2 * up, halo: 0.3, key: [1.25, 1.28, 1.36], sweep: 1.25 - 2.2 * seg(p, 0.12, 0.45) });
    if (p > 0.545) { const h = Math.min(p, hit), k = 1 - seg(p, hit, hit + 0.1); if (k > 0) sail(b, (u) => { const o = F(lerp(Math.max(0.53, h - 0.05), h, u)); return [upon(o, 0.2 * o.size), upon(o, 0.99 * o.size)]; }, { k: 0.7 * k, n: 48, a: ICE, w: WHITE, seed: 2 }); }
    rush(b, 0.7 * hump(p, 0.55, hit, hit + 0.12), { v: 11, c: WHITE, r: [0.4, 2.2] }); if (s > 0) { const c = b.see(upon(n, n.size)); b.star(c[0], c[1], 0.6, 1.9 * Math.exp(-s * 8), WHITE).glow(c[0], c[1], 1.8, 0.9 * Math.exp(-s * 5), WHITE).wave(seg(s, 0, 0.45), 2.2, { at: [c[0], c[1]], w: 0.06, push: 0.05, k: 0.12 }); plumes(b, 16, s, { from: [0, 0.8, 0.35], wide: 1.1, size: [0.10, 0.22], v: 0.9, k: f, deep: 1.7 }); }
  },
};
