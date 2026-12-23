// 专属大招（一）：合闸、睁眼、水位。
import { back, inn, io, out, TAU } from '../kit';
import { flash, path, tree } from './arcs';
import { downy, foxTails } from './fur';
import { cord, grip, loop, taut, type Rope } from './lash';
import { clamp, hump, mixC, seg, turn, type Box, type Line, type Scene, type Slab, type V3 } from './scene';
import { edgeAt, flick, frames, mid, stand, trail, under, type Play } from './sig-kit';
import { armName, type Arm } from './wield';

const GOLD: V3 = [1, 0.62, 0.16], PALE: V3 = [1, 0.95, 0.78];

/* ================= 合闸：整个页面都是 TA 的导体 ================= */
/** 一小团静电：几根碎丝，一下一下地跳 */
function fuzz(b: Scene, at: V3, r: number, k: number, id: number, n = 5, every = 0.16): Line[] {
  const L: Line[] = [];
  for (let i = 0; i < n; i++) { const x = b.t / every + i * 0.37, c = Math.floor(x), s = (x - c) * every, j = (c * 13 + i * 41 + id) % 4096, v = s < 0.02 ? 0.6 : flash(s - 0.02, j); if (v < 0.04) continue; const a = b.r(j, 61) * TAU, l = r * (0.4 + 0.8 * b.r(j, 62)); L.push(...tree(b, at, [at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l, at[2]], j, { g: s / 0.02, k: v * k, fork: 3, w: 0.026, amp: 0.3 })); }
  return L;
}
export const circuit: Play = {
  cast(b, p) {
    const S = stand(b), P = b.plan!, D = b.dur, over = b.combo >= 3, L = frames(P, { max: 22 }), n = L.length, dark = over ? 0.5 : 0.6, T0 = 0.31, T1 = 0.525, close = T1, off = dark, on0 = over ? 0.8 : 0.665, on1 = over ? 0.92 : 0.89;
    const hand: V3 = [S.x + (S.hero ? 0.86 : 0.95), S.y - 0.42, 0.45], pin: V3 = [S.x + 0.2, S.y + 0.3, 0.1], low = L[0] || ([20, b.h - 60, b.w - 40, 40, 12] as Box), hitPx: [number, number] = [low[0] + low[2] * 0.42, low[1]], hit = b.on(...hitPx, 0);
    const lines: Line[] = [], gold: Line[] = [], rims: { q: Box; g: number; k: number; from: [number, number] }[] = [];
    // 起手：发卡和指尖先跳几下，离 TA 最近的框“嗒”地亮一下
    const pre = hump(p, 0.03, 0.06, 0.2); if (pre > 0) { gold.push(...fuzz(b, pin, 0.34, pre * 1.3, 3)); lines.push(...fuzz(b, [hand[0], hand[1], 0.1], 0.26, pre, 9)); }
    const near = L.slice().sort((u, v) => { const m = (q: Box) => { const e = edgeAt(q, ...b.px(S.at)); const a = b.px([hand[0], hand[1], 0]); return Math.hypot(e[0] - a[0], e[1] - a[1]); }; return m(u) - m(v); })[0];
    if (near) for (const t0 of [0.06, 0.1]) { const e = p - t0; if (e > 0 && e < 0.09) { const a = b.px([hand[0], hand[1], 0]), at = edgeAt(near, ...a); rims.push({ q: near, g: 1, k: Math.exp(-e * 50) * 1.5, from: at }); if (e < 0.02) gold.push(...tree(b, [hand[0], hand[1], 0], b.on(...at), Math.round(t0 * 1000), { k: 1.4, fork: 3, w: 0.035, amp: 0.24 })); } }
    // 长鞭：盘起来 → 往后甩 → 抽在最底下那个框上
    if (p < 0.5) {
      const show = seg(p, 0.1, 0.17), pull = io(seg(p, 0.17, 0.245)), go = seg(p, 0.25, T0), s = Math.max(0, (p - T0) * D), t = b.t, gone = seg(p, 0.44, 0.5), H: V3 = [hand[0] + 0.1 * pull * (1 - go), hand[1] + 0.25 * pull - 0.35 * inn(go), 0.45];
      const hang: Rope = (f) => [H[0] - 0.55 * Math.sin(f * 4.4) * f - 0.5 * f, H[1] - 1.5 * f + 0.2 * Math.sin(f * 6 + t * 2), 0.4 + 0.3 * Math.sin(f * 7)], behind: Rope = (f) => [H[0] - 0.2 * Math.sin(f * 3) + f * f * 0.5 - 1.5 * f * f * (1 - f), H[1] + 1.9 * Math.sin(f * 1.75) * (0.6 + 0.4 * f), 0.45 - f * 1.3];
      const mix = (u: Rope, v: Rope, k: number): Rope => (f) => { const x = u(f), y = v(f); return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]; };
      const R = p < T0 ? (go > 0 ? mix(behind, loop(H, hit, inn(go), -1, 0.7), io(clamp(go * 1.6))) : mix(hang, behind, pull)) : taut(H, hit, s, 0.22);
      cord(b, R, { k: show * (1 - gone), hot: p < T0 ? 0.12 + 0.3 * go : 0.12 + 0.4 * Math.exp(-s * 5), size: 0.92, len: out(seg(p, 0.1, 0.19)), over: true });
      grip(b, H, 0.7 - 1.2 * pull + 1.6 * go, 1.15, show * (1 - gone), 0.4);
      if (p >= T0) { const e = s; for (let i = 0; i < 8 && e < 0.5; i++) { const an = Math.PI * (0.06 + 0.88 * (i / 7)), l = 0.35 + 0.5 * b.r(i, 63); gold.push(...tree(b, hit, [hit[0] + Math.cos(an) * l, hit[1] + Math.sin(an) * l * 0.8, 0], 300 + i, { g: e / 0.03, k: flash(e, i) * 1.3, fork: 4, w: 0.045 })); } b.star(hit[0], hit[1], 0.42, 2.2 * Math.exp(-e * 12), PALE).glow(hit[0], hit[1], 0.8, 0.9 * Math.exp(-e * 7), GOLD).spray(e, { at: hit, n: 420, v: 4.6, dir: [0, 1, 0.3], cone: 0.8, grav: 3, life: 0.8, size: 0.8, c: [PALE, GOLD, b.A], seed: 8 }); b.wave(seg(e, 0, 0.4), 1.7, { at: [hit[0], hit[1]], w: 0.06, push: 0.05 }); }
    }
    // 电沿着一个个框的边往上爬，框和框之间自己跳过去
    const live = (i: number) => T0 + (T1 - T0 - 0.05) * (i / Math.max(1, n - 1)) ** 0.85, trip = over ? 0.02 : 0.012;
    let from = hitPx;
    L.forEach((q, i) => {
      const s0 = live(i), at = edgeAt(q, ...from), g = seg(p, s0, s0 + 0.05); if (i) { const v = Math.exp(-Math.max(0, p - s0) * 34); if (p > s0 - 0.008 && v > 0.04 && p < off) gold.push(...tree(b, b.on(...from), b.on(...at), 400 + i * 7 + (Math.floor(b.t * 18) % 5), { g: (p - s0 + 0.008) / 0.008, k: v * 1.3, fork: 2, w: 0.036, amp: 0.26 })); }
      const m = mid(q); from = [at[0] + (m[0] - at[0]) * 1.6, at[1] + (m[1] - at[1]) * 1.9]; from = edgeAt(q, clamp(from[0], q[0], q[0] + q[2]), clamp(from[1], q[1], q[1] + q[3]));
      if (g > 0 && p < off + trip) rims.push({ q, g, from: at, k: (0.42 + 1.5 * Math.exp(-Math.max(0, p - s0 - 0.05) * 26) + 0.12 * Math.sin(b.t * 31 + i * 2) + 1.2 * hump(p, close - 0.012, close, close + 0.05)) * (over ? 1.4 : 1) });
    });
    // 最后一跳：回到 TA 手里，回路闭合
    { const e = p - (T1 - 0.03); if (e > 0 && p < off) { const a = b.on(...from), h: V3 = [S.x + 0.1, S.y - 0.1, 0]; gold.push(...tree(b, a, h, 700 + (Math.floor(b.t * 16) % 4), { g: e / 0.02, k: 1.4 * Math.exp(-Math.max(0, e - 0.03) * 20), fork: 5, w: 0.05, amp: 0.22 })); } }
    // 手指划到哪个框，哪个框就跟着亮
    for (const q of b.touch) { const h = b.px([q.x, q.y, 0]), f = under(L, ...h); if (f && !rims.some((r) => r.q === f && r.k > 1.2)) rims.push({ q: f, g: 1, from: edgeAt(f, ...h), k: Math.exp(-q.s * 4) }); if (q.s < 0.12) gold.push(...fuzz(b, [q.x, q.y, 0], 0.3, 1, Math.round(q.x * 90), 3, 0.1)); }
    for (const r of rims) for (const l of b.rim(r.q[4] < 1 ? [r.q[0], r.q[1], r.q[2], r.q[3], 5] : r.q, r.from, r.g, r.q[4] < 1 ? 5 : 0)) { const lead = r.g < 1; lines.push({ p: l, k: 0.62 * r.k, w: 0.042, fade: lead ? (f) => 0.35 + 1.4 * f ** 6 : undefined }); gold.push({ p: l.map((v, i): V3 => { const j = (b.r(i * 5 + Math.floor(b.t * 24) * 11, 64) - 0.5) * 0.022; return [v[0] + j, v[1] - j, 0]; }), k: 0.5 * r.k, w: 0.026, fade: lead ? (f) => 0.2 + 2 * f ** 8 : undefined }); if (lead) { const e = l[l.length - 1]; b.star(e[0], e[1], 0.09, 1.7, PALE); } }
    // 九条尾巴：狐狸的，蓬的，真的。合上闸的一瞬间一起炸开
    const q = seg(p, close - 0.004, close + 0.075), tk = 1 - io(seg(p, 0.9, 0.955)), lit = p < off ? 0.95 + 0.7 * Math.exp(-Math.max(0, p - close) * 40) : Math.max(0.05, seg(p, on1 - 0.05, on1) * 0.95);
    if (q > 0) foxTails(b, { at: [S.x, S.y - 0.42 * S.r, -0.15], size: 1.42 * (0.75 + 0.25 * S.r), q: q * (1 - 0.6 * inn(seg(p, 0.89, 0.96))), k: tk, lit, rim: p < off ? 0.5 + 0.8 * Math.exp(-Math.max(0, p - close) * 26) : 0.55 * (0.5 + 0.5 * Math.sin(b.t * 9) ** 8) * (1 - seg(p, off, on1)) + 0.18, whip: 0.25 * Math.exp(-Math.max(0, p - close) * 18) });
    if (q > 0 && p < off) { const s = (p - close) * D; b.spray(s, { n: 700, at: [S.x, S.y - 0.2, 0], v: 4.4, life: 0.9, size: 0.8, c: [PALE, GOLD, b.A], seed: 12 }).wave(seg(s, 0, 0.5), 2.8, { at: [S.x, S.y - 0.1], w: 0.07, push: 0.05 }); for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.36, r0 = 0.9 + 0.3 * b.r(i, 65), a0: V3 = [S.x + Math.cos(a) * r0, S.y - 0.3 + Math.sin(a) * r0, 0]; gold.push(...fuzz(b, a0, 0.3, 1.1, 50 + i * 17, 2, 0.14)); } }
    // 跳闸以后，黑里还有一两点残余的静电
    if (p > off && p < on0 + 0.05) gold.push(...fuzz(b, [S.x + 0.25, S.y + 0.2, 0], 0.24, 0.7, 77, 2, 0.34));
    b.web(lines, { over: true, w: mixC(b.W, b.A, 0.28) }).web(gold, { over: true, a: GOLD, b: GOLD, w: PALE });
    trail(b, { c: [PALE, GOLD, b.A] });
    // 页面：闭合的一瞬反白半拍，然后“啪”，全黑，再一格一格亮回来
    const inv = p >= close && p < close + 0.03 ? 1 : p >= close + 0.03 && p < close + 0.042 ? 0.35 : 0, down = p > off + trip ? 0 : p > off ? 0.5 : 1, all = seg(p, on1, on1 + 0.03);
    b.sheet('power', [inv, Math.max(down, all), 0, 0]); b.amb = 1 - 0.42 * seg(p, 0.02, 0.16) * (1 - seg(p, on1, on1 + 0.04)) * (p < off ? 1 : 0) * (inv ? 0 : 1);
    if (p > off + trip && all < 1) {
      const M: Slab[] = [], one = (q0: Box, s: number, i: number) => { const e = flick(seg(p, s, s + 0.045), i); if (e > 0) M.push({ box: q0[4] < 1 ? [q0[0] - 6, q0[1] - 5, q0[2] + 12, q0[3] + 10, 6] : q0, thick: 0, k: 1, lit: e * (1 + 0.35 * Math.exp(-Math.max(0, p - s) * 40)) * (all ? 1 : 0.96) }); };
      L.forEach((q0, i) => one(q0, on0 + (on1 - on0 - 0.075) * (i / Math.max(1, n)), i)); if (P.hero) one(P.hero, on1 - 0.055, 5);
      b.slabs(M);
    }
    b.post.chroma = 0.004 * hump(p, close - 0.01, close, close + 0.05); b.post.light = p > off ? 0.9 : 1; const k = Math.exp(-Math.max(0, p - T0) * 34) * +(p > T0) + Math.exp(-Math.max(0, p - close) * 34) * +(p > close); b.lens.x = 0.008 * Math.sin(p * 900) * k; b.lens.y = 0.008 * Math.cos(p * 760) * k; b.lens.zoom = 0.03 * k;
  },
  lite(b, p) {
    const q = back(seg(p, 0.2, 0.52)), s = (p - 0.2) * 1.9, G: Line[] = []; if (p < 0.34) G.push(...fuzz(b, [0.18, 0.42, 0.1], 0.4, 1.3 * seg(p, 0, 0.06), 3, 6, 0.13));
    foxTails(b, { at: [0, -0.62, -0.15], size: 1.72, q: clamp(q), lit: 0.9 + 0.7 * Math.exp(-Math.max(0, s) * 5), rim: 0.3 + 0.9 * Math.exp(-Math.max(0, s) * 4), whip: 0.2 * Math.exp(-Math.max(0, s) * 5) });
    if (s > 0) { b.spray(s, { n: 420, at: [0, -0.3, 0], v: 3.6, life: 0.9, size: 0.8, c: [PALE, GOLD, b.A] }).wave(seg(s, 0, 0.5), 2.2, { at: [0, -0.2], w: 0.06, push: 0.03 }); for (let i = 0; i < 6; i++) { const a = 0.4 + i * 0.46; G.push(...fuzz(b, [Math.cos(a) * 1.25, -0.4 + Math.sin(a) * 1.25, 0], 0.32, 1.2 * (1 - seg(p, 0.6, 0.9)), i * 19, 2, 0.2)); } }
    b.web(G, { a: GOLD, b: GOLD, w: PALE, over: true });
  },
};

/* ================= 睁眼：把全屏的光收走，再还给你 ================= */
const AU: V3 = [1, 0.78, 0.3], AU2: V3 = [1, 0.88, 0.46];
/** 一双眼睛：左右不完全一样，眨的时候一起眨 */
function eyes(b: Scene, x: number, y: number, r: number, open: number, k: number) {
  if (open <= 0.01 || k <= 0) return;
  for (const s of [-1, 1]) b.field('eye', { at: [x + s * r * 1.28, y + 0.01 * s], x: [open * 0.86, -s * 0.10, -0.06, r], y: [1], a: AU, b: AU2, w: [1, 0.985, 0.94], g: 0.7, k, over: true, seed: s });
}
/** 恒星：米粒大也好、占满屏也好，都是冷白的 */
function sun(b: Scene, x: number, y: number, r: number, k: number, hot = 1) { b.field('orb', { at: [x, y], x: [3, r, 0.5 * hot], k: 0.8 * k, g: 0.8 * hot, over: true }).glow(x, y, r * 5, 0.32 * k * hot).glow(x, y, r * 2.2, 0.55 * k * hot, b.W); }
export const gaze: Play = {
  cast(b, p, x) {
    const S = stand(b), D = b.dur, Q = b.R, arm = armName((x.arm || { kind: 'mace' }) as Arm), nova = b.combo >= 3, T = b.touch.length ? b.touch[b.touch.length - 1] : null;
    const drain = io(seg(p, 0.02, 0.27)), blk = seg(p, 0.27, 0.3) * (1 - seg(p, 0.355, 0.375)), wh = seg(p, 0.36, 0.41), ret = seg(p, 0.6, 0.9);
    // 光源：锏举在哪儿，光就从哪儿来；举着的时候慢慢往下落，影子跟着扫。手指按住就跟着手指走
    const lx = S.x, ly = S.y - 0.1 + 0.3 * io(seg(p, 0.02, 0.2)) - 0.75 * io(seg(p, 0.38, 0.6)), f = T ? Math.exp(-T.s * 2) : 0, ax = lx + ((T?.x || 0) - lx) * f, ay = ly + ((T?.y || 0) - ly) * f, [px, py] = b.px([ax, ay, 0]);
    b.sheet('gaze', [px, py, drain, wh * (1 - 0)], [ret > 0 ? 20 + ret ** 1.35 * Math.hypot(b.w, b.h) * 1.15 : 0, 70 + 250 * io(seg(p, 0.37, 0.58)), 0, 0]);
    b.amb = (1 - 0.72 * drain * (1 - wh)) * (1 - 0.93 * blk);
    // 起手：光从四面八方往中间流，流进一根细细的四棱锏里
    const c = seg(p, 0.03, 0.29), take = hump(p, 0.04, 0.2, 0.3), m = turn(0, 0.35 * Math.sin(b.t * 0.5), 0.02), size = 0.8;
    if (take > 0) b.bits({ n: 1500, way: 'gather', at: [lx, ly, 0], life: 1.7, r: [1.6, 4.6], w: 0.35, drag: 2, size: [0.006, 0.02], long: 2.6, br: 1.9 * take, fin: 0.35, fout: 0.15, seed: 3 }).bits({ n: 60, way: 'gather', at: [lx, ly, 0], life: 2.2, r: [1.4, 3.6], w: 0.2, drag: 2, spr: 'disc', size: [0.03, 0.09], br: 0.3 * take, fin: 0.4, fout: 0.2, seed: 9 });
    const show = seg(p, 0.05, 0.15) * (1 - seg(p, 0.72, 0.84)); if (show > 0) b.prop(arm, { size, m, at: [lx, ly, 0.1], k: 1, dis: 1 - show, halo: wh ? 0.2 : 0.3 + 0.9 * c, rim: 0.5 + 0.8 * c, em: 0.12 + 0.5 * inn(c) * (1 - blk), sweep: -0.2 + 1.5 * seg(p, 0.12, 0.28), light: [0, 1.4, 1.6] });
    b.glow(lx, ly, 0.5 + 0.5 * c, 0.34 * c * (1 - blk) * (1 - wh)).glow(lx, ly, 0.16, 0.8 * c * (1 - blk) * (1 - wh), b.W);
    // 全黑里，一双很亮的金色眼睛睁开
    eyes(b, S.x, S.y + 0.02, 0.4, back(seg(p, 0.295, 0.33)) * (1 - 0.0), blk * (1 + 0.5 * seg(p, 0.34, 0.36)));
    // 过曝：没有震动，不晃，只有光。冷白
    if (wh > 0 && ret < 1) { const g = wh * (1 - seg(p, 0.6, 0.74)); b.star(ax, ay, 0.62, 1.2 * g).glow(ax, ay, 0.8, 0.4 * g, b.W); b.post.flash = 0.75 * hump(p, 0.36, 0.385, 0.5); b.post.bloom = 1.1; }
    // 连点四下：那颗恒星走完一生
    if (nova) { const a = seg(p, 0.02, 0.3), r = 0.05 + 0.42 * io(seg(a, 0.35, 0.85)); if (p < 0.36) sun(b, lx, ly + 0.02, r * (1 - 0.6 * seg(p, 0.32, 0.355)), seg(p, 0.02, 0.06), 0.7 + 0.9 * a); }
    // 收尾：颜色一圈圈还回来，几根绒羽慢慢落地
    const s = (p - 0.5) * D; if (s > 0) { downy(b, 8, s, { from: [S.x, S.y + 1.0, 0.1], wide: 1.0, size: 0.42, fall: 1.05, k: seg(p, 0.5, 0.6) * (1 - seg(p, 0.92, 0.97)), rim: 0.1, c: [0.93, 0.955, 1] }); b.bits({ n: 90, way: 'fall', box: [1.2, 1.6, 0.6], at: [S.x, S.y - 0.6, 0], dir: [0.1, -1, 0], v: [0.05, 0.22], size: [0.008, 0.026], spr: 'spark', br: 1.2 * hump(p, 0.62, 0.74, 0.94), tw: 0.9 }); }
    void Q;
  },
  lite(b, p, x) {
    const c = seg(p, 0, 0.4), o = seg(p, 0.4, 0.5), f = 1 - seg(p, 0.62, 0.95), m = turn(0, 0.3 * Math.sin(b.t), 0.05);
    b.post.dim = 0.62 * hump(p, 0, 0.36, 0.52) + 0.1 * b.k;
    b.bits({ n: 800, way: 'gather', life: 0.8, r: [1.2, 3.4], w: 0.3, drag: 2, size: [0.007, 0.022], long: 2.4, br: 2 * hump(p, 0.02, 0.3, 0.42), fin: 0.3, fout: 0.15 });
    b.prop(armName((x.arm || { kind: 'mace' }) as Arm), { size: 1.02, m, at: [0.78, 0.05, 0.2], dis: 1 - seg(p, 0.05, 0.3) * f, halo: 0.4 + c, rim: 0.6 + c, em: 0.2 + 0.5 * c, sweep: -0.2 + 1.5 * seg(p, 0.1, 0.4) });
    if (o > 0) { b.star(0.78, 0.45, 1.3, 1.7 * o * f).glow(0, 0.1, 2.4, 0.5 * o * f, b.W).field('beam', { k: 0.5 * o * f, x: [2.4, 0.8, 0, 0.9] }); downy(b, 9, (p - 0.4) * 1.9, { from: [0, 1.2, 0.1], size: 0.34, fall: 1.1, wide: 1.4, c: [0.93, 0.955, 1] }); }
  },
};

/* ================= 水位：水漫进手机里 ================= */
/** 一股水：沿着路走的一条水带，里头带着泡 */
function stream(b: Scene, P: V3[], w: number, k: number, seed: number, over = true) { b.band(P, { wide: (f) => w * (0.35 + 0.65 * Math.sin(clamp(f * 1.15 + 0.05) * 3)) * (0.9 + 0.1 * Math.sin(f * 9 + b.t * 7)), mat: 1, k, len: 3, seed, over, fade: (f) => clamp(f * 9) * clamp((1 - f) * 7 + 0.1) }); }
/** 一对小鹿角 */
function antlers(b: Scene, x: number, y: number, r: number, g: number, k: number) {
  const L: Line[] = []; for (const s of [-1, 1]) { const at = (u: number, v: number): V3 => [x + s * r * u, y + r * v, 0.1], add = (P: V3[], a: number, z: number) => { const e = out(seg(g, a, a + 0.5)); if (e > 0.02) L.push({ p: P.slice(0, Math.max(2, Math.round(P.length * e))), k: z, w: 0.05 }); }, cv = (...q: [number, number][]) => { const O: V3[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, m = 1 - t; O.push(at(m * m * m * q[0][0] + 3 * m * m * t * q[1][0] + 3 * m * t * t * q[2][0] + t * t * t * q[3][0], m * m * m * q[0][1] + 3 * m * m * t * q[1][1] + 3 * m * t * t * q[2][1] + t * t * t * q[3][1])); } return O; };
    add(cv([0.28, 0], [0.45, 0.35], [0.95, 0.4], [0.86, 1.05]), 0, 1.2); add(cv([0.45, 0.27], [0.4, 0.5], [0.34, 0.6], [0.4, 0.78]), 0.25, 0.9); add(cv([0.74, 0.5], [1.0, 0.6], [1.1, 0.72], [1.16, 0.95]), 0.35, 0.9); }
  b.web(L, { k, over: true });
}
export const tide: Play = {
  cast(b, p, x) {
    const S = stand(b), D = b.dur, sharp = b.combo >= 3, H = b.h, arm = armName((x.arm || { kind: 'trident' }) as Arm), low = -b.down;
    const rise = io(seg(p, 0.03, 0.25)), up = io(seg(p, 0.3, 0.42)), slap = 0.565, s = (p - slap) * D, st = (p - 0.29) * D, level = H * (0.52 * rise * (1 - 0.72 * up) * (1 - io(seg(p, 0.5, 0.6)))), calm = sharp ? 1 - seg(p, 0.22, 0.29) : 1;
    const vort = sharp ? 0 : hump(p, 0.31, 0.44, 0.55) * 0.95;
    b.sheet('tide', [level, Math.sin(b.t * 0.9) * 16 * rise * calm + 40 * hump(p, 0.44, 0.52, 0.6), (3 + 7 * rise) * calm + 26 * up * (1 - seg(p, 0.54, 0.6)), 0.25 * calm + 0.75 * up], [...b.px([S.x, S.y - 0.15, 0]), vort, b.w * 0.75], [Math.exp(-Math.max(0, s) * 2.6) * +(s > 0) * (1 - seg(p, 0.7, 0.8)), seg(p, slap, slap + 0.05) * (1 - io(seg(p, 0.82, 0.93))), 0, 1], [b.w / 2, st > 0 && !sharp ? st : 0, 46, 0]);
    b.amb = 1 - 0.16 * seg(p, 0.03, 0.2) * (1 - seg(p, 0.84, 0.94)); b.lit = 0.8 * b.k;
    // 水里往上冒的泡、水面上溅的水花
    const y0 = low + level / b.R; if (rise > 0.05) b.bits({ n: 90 * rise * (1 - up), way: 'fall', at: [0, (low + y0) / 2, 0], box: [b.ex, Math.max(0.1, (y0 - low) / 2), 0.4], dir: [0.04, 1, 0], v: [0.12, 0.5], spr: 'bubble', size: [0.012, 0.05], br: 0.9, w: 0.1, freq: 2 });
    if (sharp) {
      // 真生气了：不笑，水面平得像镜子，然后一条极细的高压水线直直切过去
      const e = seg(p, 0.36, 0.42), y = S.y - 0.55, f = Math.exp(-Math.max(0, p - 0.42) * 22); if (e > 0) { const P: V3[] = [[-b.ex - 0.1, y - 0.12, 0.2], [-b.ex + (2 * b.ex + 0.2) * out(e), y + 0.12 * (2 * out(e) - 1), 0.2]]; b.web([{ p: P, k: 2.6 * f, w: 0.05 }], { over: true, len: 1.6 }); if (f > 0.02) for (let i = 0; i < 10; i++) b.bits({ n: 60, age: (p - 0.36 - 0.006 * i) * D, life: 0.7, at: [-b.ex + (i / 9) * 2 * b.ex, y - 0.12 + 0.024 * i, 0.2], v: [0.3, 3], drag: 3, grav: 4, size: [0.005, 0.018], long: 1.6, br: 1.8, seed: i }); }
    } else {
      // 三叉戟：举起来，往下一顿，水全都立起来绕着 TA 转
      const show = seg(p, 0.13, 0.21), hit = inn(seg(p, 0.245, 0.29)), gone = seg(p, 0.4, 0.46), at: V3 = [S.x + 0.02, S.y + 0.55 * io(seg(p, 0.18, 0.245)) - 0.95 * hit + 0.05 * Math.exp(-Math.max(0, st) * 9) * Math.sin(st * 60), 0.3];
      if (show > 0 && gone < 1) b.prop(arm, { size: 1.06, m: turn(0.12, 0.5 * Math.sin(b.t * 0.8) * (1 - hit), 0), at, dis: 1 - show * (1 - gone), halo: 0.35 + hit * 0.3, rim: 0.5 + 0.3 * hit, em: 0.2, sweep: -0.2 + 1.5 * seg(p, 0.16, 0.26), flash: 0.25 * Math.exp(-Math.max(0, st) * 12) * +(st > 0) });
      if (st > 0) b.spray(st, { at: [S.x, S.y - 1.2, 0.1], n: 800, v: 4.4, dir: [0, 1, 0.2], cone: 0.6, grav: 4.2, life: 1.1, size: 1, seed: 4 }).wave(seg(st, 0, 0.55), 2.6, { at: [S.x, S.y - 1.15], flat: 0.3, w: 0.09, push: 0.05 });
      const spin = seg(p, 0.3, 0.5), one = io(seg(p, 0.46, 0.53));
      if (spin > 0 && p < slap + 0.02) for (let i = 0; i < 3; i++) {
        // 三股水从三个方向绕着转上来 → 合成一道 → 像回旋踢一样横扫过去
        const a0 = (i / 3) * TAU + b.t * 5.2, g = out(seg(p, 0.3 + i * 0.012, 0.42)), P: V3[] = [], swing = io(seg(p, 0.49, slap));
        for (let j = 0; j <= 34; j++) { const f = j / 34, a = a0 - f * 3.4, r = (0.86 + 0.22 * Math.sin(f * 5 + i)) * (0.55 + 0.45 * g), h = -1.15 + (0.5 + f * 1.5) * g, A: V3 = [S.x + Math.cos(a) * r, S.y + h - 0.2 + Math.sin(a) * r * 0.26, Math.sin(a) * 0.55]; const w = 3.5 - 4.9 * swing + f * 1.9, R = 1.25 + 0.05 * i, B: V3 = [S.x + Math.cos(w) * R * 1.05 + (i - 1) * 0.02, S.y - 0.35 + Math.sin(w) * R * 0.5 + (i - 1) * 0.07, 0.5 + 0.9 * Math.max(0, Math.sin(w * 0.5 + 0.4)) * swing]; P.push([A[0] + (B[0] - A[0]) * one, A[1] + (B[1] - A[1]) * one, A[2] + (B[2] - A[2]) * one]); }
        stream(b, P, 0.11 + 0.1 * one, 0.95 * g, i, true); const e = P[0]; b.bits({ n: 90, age: (b.t * 0.9 + i * 0.3) % 0.6, life: 0.6, at: e, v: [0.2, 1.8], drag: 3, grav: 2, size: [0.006, 0.02], long: 1, br: 1.6 * g, seed: i });
      }
      antlers(b, S.x, S.y + 0.34, 0.42, seg(p, 0.31, 0.42), 1.1 * seg(p, 0.31, 0.36) * (1 - seg(p, 0.5, 0.57)));
      // 啪！拍在玻璃上
      if (s > 0) { b.bits({ n: 900, age: s, life: 0.7, at: [0, -0.3, 0.5], dir: [0, 0, 1], cone: 1, v: [1, 7], drag: 3.4, grav: 2.4, size: [0.007, 0.03], long: 1.5, br: 1.6, seed: 21 }); b.post.waves.push([0.5, 0.55, 0.1 + 1.2 * out(seg(s, 0, 0.5)), 0.05 * (1 - seg(s, 0, 0.5))]); }
    }
    const k = Math.exp(-Math.max(0, s) * 7) * +(s > 0) + 0.5 * Math.exp(-Math.max(0, st) * 8) * +(st > 0 && !sharp); b.lens.y = 0.009 * Math.sin(p * 700) * k; b.lens.zoom = 0.02 * k;
  },
  lite(b, p, x) {
    const g = out(seg(p, 0.05, 0.5)), f = 1 - seg(p, 0.7, 0.95), show = seg(p, 0.02, 0.2) * (1 - seg(p, 0.6, 0.85)), st = (p - 0.3) * 1.9;
    for (let i = 0; i < 3; i++) { const P: V3[] = []; for (let j = 0; j <= 30; j++) { const u = j / 30, a = (i / 3) * TAU + b.t * 4.4 - u * 3.2; P.push([Math.cos(a) * (1.1 + 0.1 * i), -1.1 + (0.4 + u * 1.7) * g + Math.sin(a) * 0.28, Math.sin(a) * 0.5]); } stream(b, P, 0.12, 0.9 * g * f, i, Math.sin((i / 3) * TAU + b.t * 4.4) > 0); }
    b.prop(armName((x.arm || { kind: 'trident' }) as Arm), { size: 1.1, m: turn(0.1, 0.5 * Math.sin(b.t), 0.1), at: [0.8, 0.12 - 0.3 * inn(seg(p, 0.2, 0.3)), 0.2], dis: 1 - show, halo: 0.7, rim: 0.9, em: 0.3, sweep: seg(p, 0, 0.5) * 1.5 });
    antlers(b, 0, 0.5, 0.5, seg(p, 0.25, 0.6), 1.1 * f); if (st > 0) b.spray(st, { at: [0, -1, 0.1], n: 500, v: 4, dir: [0, 1, 0.2], cone: 0.7, grav: 4, life: 1 }).wave(seg(st, 0, 0.6), 2.4, { at: [0, -0.9], flat: 0.35, w: 0.08, push: 0.03 });
  },
};
void path;
