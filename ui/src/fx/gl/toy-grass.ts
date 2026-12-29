// 草的余韵：藤蔓没退干净，顺着页面两边往上爬，搭到卡片上，绕着框角长。手指拨过去叶子会抖；点花苞，它就开；
// 划得够快就把藤割断，断下来的掉下去，过一会儿自己再长。按住一处不动，那儿会冒出一棵小苗来。每翻开一次档案，叶子多一片。
import { back, io, out, seg, TAU } from '../kit';
import { leaf } from './act-grass';
import { Grove, scatter } from './flora';
import { clamp, type Scene, type Solid, type V3 } from './scene';
import { cross, len, props, type Hot, type Toy, type World } from './stay';
import type { Box } from './page';

type Pt = [number, number];
type Leaf = { f: number; side: number; z: number; an: number; i: number; bend: number; bv: number };
type Bud = { id: number; f: number; side: number; z: number; /** 开了多久；0 还是花苞 */ open: number; hue: number };
type Vine = { P: Pt[]; w: number; /** 长到几成 */ g: number; born: number; dur: number; /** 被割断以后先歇一会儿再长 */ rest: number; L: Leaf[]; B: Bud[]; seed: number; long: number; young: number };
type Bit = { P: Pt[]; w: number; L: Leaf[]; n: number; f0: number; seed: number; young: number; t: number; vx: number; vr: number };

/** 绕着圆角框走的路：从顺时针第 s 像素起，走 l 像素（负数就是逆着走） */
export function border(q: Box, s: number, l: number, pad = 0, step = 11): Pt[] {
  const x = q[0] - pad, y = q[1] - pad, w = q[2] + pad * 2, h = q[3] + pad * 2, r = Math.max(2, Math.min(q[4] + pad, w / 2, h / 2)), a = (Math.PI / 2) * r, S = [w - 2 * r, a, h - 2 * r, a, w - 2 * r, a, h - 2 * r, a], all = S.reduce((m, v) => m + v, 0);
  const at = (d: number): Pt => { d = ((d % all) + all) % all; let i = 0; while (d > S[i] && i < 7) d -= S[i++]; const c = (cx: number, cy: number, t: number): Pt => { const e = t + d / r; return [cx + Math.cos(e) * r, cy + Math.sin(e) * r]; }; return i === 0 ? [x + r + d, y] : i === 1 ? c(x + w - r, y + r, -Math.PI / 2) : i === 2 ? [x + w, y + r + d] : i === 3 ? c(x + w - r, y + h - r, 0) : i === 4 ? [x + w - r - d, y + h] : i === 5 ? c(x + r, y + h - r, Math.PI / 2) : i === 6 ? [x, y + h - r - d] : c(x + r, y + r, Math.PI); };
  const n = Math.max(2, Math.ceil(Math.abs(l) / step)); return Array.from({ length: n + 1 }, (_, i) => at(s + (l * i) / n));
}
const long = (P: Pt[]) => P.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
/** 路上第 f 成的地方、朝哪边走 */
function on(P: Pt[], f: number): [number, number, number] { const m = clamp(f) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(m)), k = m - i, a = P[i], b = P[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(-(b[1] - a[1]), b[0] - a[0])]; }
/** 几个点之间顺滑地走 */
function smooth(Q: Pt[], step = 11): Pt[] { const O: Pt[] = []; for (let i = 0; i < Q.length - 1; i++) { const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step)); for (let j = 0; j < n; j++) { const t = j / n, c = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t); O.push([c(0), c(1)]); } } O.push(Q[Q.length - 1]); return O; }

export function grassToy(): Toy {
  let V: Vine[] = [], F: Bit[] = [], id = 1, puff: { x: number; y: number; t: number }[] = [], ring = 0, stir = 0, seedling = 0, pour = -1, shy = 0, cuts: number[] = [], rage = 0;
  function add(w: World, P: Pt[], wide: number, born: number, o: { leaves?: number; buds?: number; young?: number } = {}) {
    const l = long(P), n = Math.min(26, Math.round((l / 25) * (o.leaves ?? 1))), v: Vine = { P, w: wide, g: 0, born, dur: 0.7 + l / 330, rest: 0, L: [], B: [], seed: w.rnd(90), long: l, young: o.young ?? w.rnd(0.2, 0.6) };
    for (let i = 0; i < n; i++) v.L.push({ f: clamp((i + 0.7 + w.rnd(-0.3, 0.3)) / n, 0.03, 1), side: i % 2 ? 1 : -1, z: w.rnd(8.5, 15) * (0.72 + 0.09 * wide), an: w.rnd(0.65, 1.2), i: id++, bend: 0, bv: 0 });
    for (let i = 0; i < (o.buds ?? 1); i++) v.B.push({ id: id++, f: clamp(0.34 + (0.58 * (i + w.rnd())) / Math.max(1, o.buds ?? 1)), side: w.rnd() < 0.5 ? 1 : -1, z: w.rnd(11, 16), open: 0, hue: w.rnd() });
    V.push(v); return v;
  }
  /** 从页面边上搭到框角，再顺着框边爬 */
  function climb(w: World, q: Box, right: boolean, up: boolean, born: number, wide: number) {
    const top = q[2] + q[3], per = 2 * top, cx = right ? w.w + 6 : -6, y0 = q[1] + q[3] * (up ? 0.72 : 0.3), run = Math.min(q[2] * w.rnd(0.5, 0.82), 260), side = Math.min(q[3] * 0.4, 70), E = right ? border(q, q[2] - q[4] * 2 + side + q[4] * 1.57, -(side + run), 1) : border(q, per - side - q[4] * 5.4, side + run, 1);
    const e0 = E[0], N = smooth([[cx, y0 + w.rnd(20, 50)], [cx + (right ? -1 : 1) * 9, y0 + w.rnd(4, 14)], e0]); return add(w, [...N, ...E.slice(1)].map((p, i): Pt => [p[0] + 1.7 * Math.sin(i * 1.1 + born * 9), p[1] + 1.7 * Math.cos(i * 0.9 + born * 5)]), wide, born, { buds: 2 });
  }
  return {
    fresh(w) {
      V = []; F = []; puff = []; ring = 0; seedling = 0; pour = -1; shy = 0; cuts = []; rage = 0; const more = 1 + Math.min(0.5, w.opened * 0.02), H = w.h, W = w.w, wave = (x0: number, amp: number, y0: number, y1: number, n: number): Pt[] => smooth(Array.from({ length: n }, (_, i): Pt => { const f = i / (n - 1); return [x0 + amp * Math.sin(f * 7 + x0) * (0.4 + 0.6 * f), y0 + (y1 - y0) * f]; }));
      // 两边：左边从底下往上爬，右边从顶上垂下来；放完整套大招的，四边都围起来
      add(w, wave(9, 9, H + 14, H * (w.strong ? 0.12 : 0.36), 9), 5.6, 0, { leaves: more, buds: 3 }); add(w, wave(W - 9, 9, -14, H * (w.strong ? 0.74 : 0.5), 9), 5, 0.1, { leaves: more, buds: 2 }); add(w, wave(3, 6, H + 14, H * 0.62, 6), 3.6, 0.35, { leaves: more * 1.2, buds: 1, young: 0.8 });
      if (w.strong) { add(w, smooth([[-10, H - 6], [W * 0.25, H - 13], [W * 0.5, H - 4], [W * 0.75, H - 14], [W + 8, H - 5]]), 5, 0.2, { leaves: 1.5, buds: 2 }); add(w, wave(W - 4, 7, H + 14, H * 0.6, 6), 4.4, 0.25, { leaves: more, buds: 1 }); }
      props(w, 90, 38, w.strong ? 7 : 4).sort((a, b) => a.q[1] - b.q[1]).forEach(({ q }, i) => climb(w, q, q[0] + q[2] / 2 > W * 0.62 ? true : q[0] + q[2] / 2 < W * 0.38 ? false : i % 2 > 0, i % 3 !== 1, 0.35 + i * 0.16, 3.6 + w.rnd(1.2)));
    },
    step(w) {
      const { dt } = w, fast = Math.hypot(w.hand.vx, w.hand.vy), wind = clamp(w.gust / 1500, -1.4, 1.4); let shook = 0; stir = 0; ring += dt; shy = Math.max(0, shy - dt); rage = Math.max(0, rage - dt);
      // 手机往一边歪，或者按着小苗不放：给它浇一瓶水，喝饱了，花全开
      if (pour < 0 && !shy && w.age > 1.6 && (Math.abs(w.tilt[0]) > 0.72 || (seedling && w.hand.held > 2.3 && w.hand.far < 20))) { pour = 0; shy = 14; w.egg('one'); } if (pour >= 0) { const o = pour; pour += dt; for (const v of V) for (const [i, u] of v.B.entries()) { const at = 0.9 + 0.09 * ((v.seed * 7 + i * 3) % 11); if (o < at && pour >= at && u.f <= v.g) { if (!u.open) u.open = 0.001; const [x, y] = head(v, u); puff.push({ x, y, t: 0 }); w.buzz('tick'); } } if (o < 1 && pour >= 1) { rage = 1.6; for (const v of V.slice(0, 5)) for (let i = 0; i < 2; i++) v.B.push({ id: id++, f: w.rnd(0.2, 0.9), side: w.rnd() < 0.5 ? 1 : -1, z: w.rnd(12, 18), open: 0.001, hue: w.rnd() }); w.all(({ q }) => ({ how: 'sway', v: 0.5, wait: q[1] / 2400 })); } for (const v of V) for (const l of v.L) if (w.rnd() < dt * 3) l.bv += w.rnd(-2.4, 2.4); if (pour > 3.4) pour = -1; }
      for (const v of [...V]) {
        if (w.age < v.born) continue; if (v.rest > 0) v.rest -= rage ? dt * 9 : dt; else v.g = Math.min(1, v.g + (dt / v.dur) * (1.7 - 1.3 * v.g) * (rage ? 2.6 : 1));
        // 叶子：手指经过就被带歪，松开自己弹回来
        for (const l of v.L) { if (l.f > v.g) { l.bend = l.bv = 0; continue; } const [x, y] = on(v.P, l.f), k = w.segs.length || w.hand.on ? w.near(x, y, 34) : 0; if (k > 0 && w.segs.length) { l.bv += clamp(w.hand.vx * 0.012 - w.hand.vy * 0.004, -9, 9) * k; shook += k; } l.bv += wind * 26 * dt * (0.6 + 0.8 * ((l.i * 0.37) % 1)); l.bv += (-l.bend * 70 - l.bv * 5) * dt; l.bend = clamp(l.bend + l.bv * dt, -1.3, 1.3); stir = Math.max(stir, Math.abs(l.bv) * 0.3 + Math.abs(l.bend)); }
        for (const u of v.B) if (u.open) u.open += dt;
        // 快刀：从这儿断开
        if (fast > 1050 && v.g > 0.12) for (const s of w.segs) { const n = v.P.length, most = Math.floor(v.g * (n - 1)); let at = -1; for (let i = 2; i < most; i++) if (cross(v.P[i], v.P[i + 1], s)) { at = i; break; } if (at < 0) continue; const f = at / (n - 1); F.push({ P: v.P.slice(at, most + 1), w: v.w, L: v.L.filter((l) => l.f > f && l.f <= v.g), n: n - 1, f0: at, seed: v.seed, young: v.young, t: 0, vx: clamp(w.hand.vx * 0.12, -160, 160), vr: w.rnd(-1.6, 1.6) }); const [x, y] = v.P[at]; puff.push({ x, y, t: 0 }); v.g = f; v.rest = 2.4; for (const u of v.B) if (u.f > f) u.open = 0; w.buzz('tap'); cuts = [...cuts.filter((t) => w.t - t < 3), w.t]; break; }
      }
      // 连着割断三根：它反倒来劲了，断口上猛蹿，还多长出几根
      if (cuts.length >= 3 && !rage && shy <= 0) { cuts = []; rage = 3.4; shy = 10; w.egg('two'); const W = w.w, Y = w.h; if (V.length < 16) for (let i = 0; i < 4; i++) { const r = i % 2 > 0, x = r ? W + 6 : -6, y = Y * (0.2 + 0.2 * i), s = r ? -1 : 1; add(w, smooth([[x, y + 60], [x + s * 26, y + 24], [x + s * W * 0.16, y + 10], [x + s * W * 0.27, y - 34], [x + s * W * 0.40, y - 22]]), 4.4, w.age + 0.12 * i, { leaves: 1.35, buds: 3, young: 0.8 }); } for (const v of V) v.B.forEach((u) => (u.open = 0.001)); }
      if (shook > 1.2 && ring > 0.09) { ring = 0; w.buzz('tick'); }
      for (const [x, y] of w.taps) { let best: Bud | null = null, d = 30, at: [number, number] = [x, y]; for (const v of V) for (const u of v.B) if (u.f <= v.g) { const [a, c] = head(v, u), e = Math.hypot(a - x, c - y); if (e < d) { d = e; best = u; at = [a, c]; } } if (best) { best.open = best.open ? 0 : 0.001; puff.push({ x: at[0], y: at[1], t: 0 }); w.buzz(best.open ? 'tap' : 'tick'); } }
      // 按住不动：那儿冒一棵小苗
      if (w.hand.on && w.grab < 0 && w.hand.far < 12 && w.hand.held > 0.62 && !seedling && V.length < 18) { seedling = 1; const { x, y } = w.hand, s = w.rnd() < 0.5 ? 1 : -1, v = add(w, smooth([[x, y + 34], [x + 5 * s, y + 12], [x - 7 * s, y - 14], [x + 3 * s, y - 44], [x + 12 * s, y - 66]], 8), 3.4, w.age, { leaves: 1.5, buds: 0, young: 0.85 }); v.B.push({ id: id++, f: 1, side: s, z: 17, open: 0.001, hue: w.rnd() }); v.dur = 1.1; puff.push({ x, y: y + 34, t: 0 }); w.buzz('thud'); }
      if (!w.hand.on) seedling = 0;
      for (const f of F) f.t += dt; F = F.filter((f) => f.t < 1.5); for (const q of puff) q.t += dt; puff = puff.filter((q) => q.t < 1);
    },
    draw(b, w) {
      b.key = [1.15, 1.12, 0.9]; b.edge = [0.5, 1, 0.36]; b.sun = [-0.5, 0.95, 0.55]; b.A = [0.42, 1, 0.3]; const G = new Grove(), S: Solid[] = [], sway = (l: Leaf) => l.bend + 0.05 * Math.sin(b.t * 1.4 + l.i);
      const one = (l: Leaf, x: number, y: number, an: number, e: number, ro = 0, big = 1) => { const s = leaf(b, l.i, b.on(x, y, 0.05), an + l.side * l.an + sway(l) + ro, len(b, l.z) * big, e); s.bend = (s.bend ?? 0.5) + l.bend * 0.5; s.rot![0] += l.bend * 0.4; S.push(s); };
      for (const v of V) {
        if (w.age < v.born || v.g < 0.01) continue; const m = v.g * (v.P.length - 1), n = Math.floor(m), Q = v.P.slice(0, n + 1), [ex, ey] = on(v.P, v.g); if (m - n > 0.05) Q.push([ex, ey]); if (Q.length < 2) continue;
        const wide = len(b, v.w) * (0.62 + 0.38 * io(seg(v.g, 0.3, 1))); G.vine(Q.map((p, i) => b.on(p[0], p[1], 0.035 + 0.018 * Math.sin(i * 0.55 + v.seed))), (f) => wide * 0.78 * (1 - 0.72 * f * v.g) * Math.min(1, (1 - f) * 9 + 0.18), { seed: v.seed, young: [v.young * 0.5, 0.35 + 0.6 * v.g], sides: 7 });
        for (const l of v.L) { const e = back(seg(v.g * v.long, l.f * v.long, l.f * v.long + 34)); if (e > 0.02 && v.g >= l.f) { const [x, y, an] = on(v.P, l.f); one(l, x, y, an, Math.min(1.15, e), 0, 1.5 - 0.8 * l.f); } }
        for (const u of v.B) if (u.f <= v.g) { const [x, y] = head(v, u), e = out(seg(v.g * v.long, u.f * v.long, u.f * v.long + 40)) || +(v.g >= 1), o = back(seg(u.open, 0, 0.55)), z = len(b, u.z) * e * (0.66 + 0.48 * o), warm: V3 = u.hue > 0.5 ? [0.96, 0.90, 0.78] : [0.95, 0.62, 0.70]; G.flower(b.on(x, y, 0.08), [0.25 * Math.sin(b.t + u.id), 0.75 - 0.5 * o, 0.45 + 0.5 * o], z * 1.15, clamp(o) * 0.94, warm, u.id + 0.1 * Math.sin(b.t * 0.7), u.id); if (!u.open) S.push(leaf(b, u.id, b.on(x, y + 3, 0.09), Math.PI / 2 + 0.35, len(b, 7), e), leaf(b, u.id + 1, b.on(x, y + 3, 0.09), Math.PI / 2 - 0.4, len(b, 7), e)); }
      }
      for (const f of F) { const m = f.P[f.P.length >> 1], c = Math.cos(f.vr * f.t), s = Math.sin(f.vr * f.t), dy = 60 * f.t + 760 * f.t * f.t, mv = (p: Pt): Pt => [m[0] + (p[0] - m[0]) * c - (p[1] - m[1]) * s + f.vx * f.t, m[1] + (p[0] - m[0]) * s + (p[1] - m[1]) * c + dy], Q = f.P.map(mv); G.vine(Q.map((p) => b.on(p[0], p[1], 0.12)), () => len(b, f.w) * 0.46 * (1 - seg(f.t, 1.1, 1.5)), { seed: f.seed, young: [f.young, 0.9], sides: 6 }); for (const l of f.L) { const g = (l.f * f.n - f.f0) / Math.max(1, f.P.length - 1); if (g < 0 || g > 1) continue; const [x, y, an] = on(Q, g); one(l, x, y, an, 1, Math.sin(f.t * 9 + l.i) * 0.5); } }
      b.grove(scatter(G, S), { wall: 0, dark: 0.55 });
      if (pour >= 0) { const k = seg(pour, 0, 0.25) * (1 - seg(pour, 1.5, 2.3)), side = Math.sign(w.tilt[0]) || 1, X0 = b.w * (0.5 - side * 0.34), L: { at: V3; size: number; k?: number; long?: number; rot?: number }[] = []; for (let i = 0; i < 84; i++) { const f = (pour * (1.15 + 0.3 * b.r(i, 3)) + b.r(i, 4)) % 1, sp = b.r(i, 5) - 0.5, y = -30 + (b.h + 60) * f * f, x = X0 + side * 190 * f + sp * (40 + 330 * f); L.push({ at: b.on(x, y, 0.2), size: len(b, 1.8 + 4.4 * b.r(i, 6) ** 2) * 1.5, k: k * (1 - 0.4 * f), long: 1.4 + 2.4 * f, rot: -side * 0.18 }); } b.puffs('slam', L.map((p) => ({ at: p.at, size: p.size * (p.long || 1), wide: 1 / (p.long || 1), rot: p.rot, f: -1, k: p.k })), { wet: 1, a: [0.30, 0.72, 1], b: [0.05, 0.20, 0.45], w: [0.9, 0.98, 1] }); b.bits({ n: 90, way: 'fall', at: [0, 0, 0], box: [b.ex, b.up, 0.3], dir: [side * 0.2, -1, 0], v: [1.4, 3.2], size: [0.003, 0.009], long: 2.6, br: 1.1 * k, c: [[0.9, 0.98, 1], [0.55, 0.82, 1], [0.4, 0.7, 1]] }); }
      for (const q of puff) b.bits({ n: 34, fixed: true, age: q.t, life: 1, at: b.on(q.x, q.y, 0.15), dir: [0, 1, 0.2], cone: 1.2, v: [0.2, 1.3], drag: 2.6, grav: 0.9, size: [0.006, 0.018], br: 1.7, c: [[0.95, 1, 0.75], [0.6, 1, 0.3], [1, 0.8, 0.6]], seed: q.x }); void TAU;
    },
    wet: () => V.flatMap((v) => v.P.filter((_, i) => i % 9 === 4 && i < v.g * v.P.length).map((q): [number, number, number] => [q[0], q[1], 26])),
    hot: (w): Hot[] => V.flatMap((v) => v.B.filter((u) => u.f <= v.g).map((u): Hot => { const [x, y] = head(v, u); return [u.id, x, y, 17]; })).filter((q) => q[2] > 10 && q[2] < w.h - 10 && w.clear(q[1], q[2], 6)).slice(0, 14),
    pace: (w) => (F.length || puff.length || pour >= 0 || rage > 0 || stir > 0.14 || V.some((v) => v.g < 1 && w.age >= v.born) ? 2 : w.quiet < 16 ? 1 : 0),
  };
  /** 花开在枝子旁边一点点 */
  function head(v: Vine, u: Bud): Pt { const [x, y, an] = on(v.P, u.f); return u.f >= 1 ? [x, y - 5] : [x + Math.cos(an + (u.side * Math.PI) / 2) * 9, y - Math.sin(an + (u.side * Math.PI) / 2) * 9]; }
}
export type { Scene };
