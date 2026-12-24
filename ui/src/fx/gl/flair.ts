// 同一个人，摆在不同的卡面上有不同的小把戏：横卡、小卡牌上只在一角动一动；大卡面拿在手里，歪一歪、晃一晃都有反应。
import { back, hump, io, mod, out, seg, TAU } from '../kit';
import { leaf, vine } from './act-grass';
import { cluster, rime } from './act-ice';
import { plume, plumes } from './plumage';
import { flash, tree } from './arcs';
import type { Part } from './lab';
import { bead } from './water';
import { clamp, turn, type Line, type Puff, type Scene, type Solid, type V3 } from './scene';
import type { Idle, View } from './sig-idle';
import { burst, lerp } from './stage';
import type { Sig } from '../sig';

type Box4 = View['f'];
const every = (b: Scene, s: number, off = 0): [number, number] => { const x = b.t / s + b.seed * 7 + off, n = Math.floor(x); return [n, (x - n) * s]; };
/** 顺着圆角框走一圈：从左上角起，顺时针，走了 s 这么远在哪儿 */
function ring(f: Box4, m: number, r: number) {
  const l = f.l + m, R = f.r - m, t = f.t - m, d = f.d + m, w = R - l, h = t - d, q = Math.min(r, w / 2, h / 2), c = (q * TAU) / 4, S = [w - 2 * q, c, h - 2 * q, c, w - 2 * q, c, h - 2 * q, c], L = S.reduce((a, v) => a + v, 0);
  const arc = (x: number, y: number, a: number): V3 => [x + Math.cos(a) * q, y + Math.sin(a) * q, 0];
  return { L, at: (s0: number): V3 => {
    let s = mod(s0, L), i = 0; while (i < 7 && s > S[i]) s -= S[i++]; const u = (s / (S[i] || 1)) * (TAU / 4);
    return i === 0 ? [l + q + s, t, 0] : i === 1 ? arc(R - q, t - q, TAU / 4 - u) : i === 2 ? [R, t - q - s, 0] : i === 3 ? arc(R - q, d + q, -u) : i === 4 ? [R - q - s, d, 0] : i === 5 ? arc(l + q, d + q, -TAU / 4 - u) : i === 6 ? [l, d + q + s, 0] : arc(l + q, t - q, TAU / 2 - u);
  } };
}
const big = (V: View) => V.as === 'card', mid = (f: Box4): [number, number, number, number] => [(f.l + f.r) / 2, (f.t + f.d) / 2, (f.r - f.l) / 2, (f.t - f.d) / 2];
/** 手里这张卡歪过去多少，东西就往那头溜多少（-1～1） */
const slide = (a: number, g = 2.6) => Math.tanh(a * g);

/** 雷：两股电绕着卡边对着跑，碰上就啪地一下。大卡面：手指点哪儿，最近的卡边就打过去一道 */
const circuit: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, u = big(V) ? V.u : 1, P = ring(f, big(V) && !V.face ? -0.05 * u : 0.05, big(V) ? 0.16 * u : 0.16), v = P.L / (V.as === 'wide' ? 6.4 : 4.6), GOLD: V3 = [1, 0.66, 0.2], PALE: V3 = [1, 0.95, 0.8], L: Line[] = [], run = v * t;
  L.push({ p: Array.from({ length: 141 }, (_, i) => P.at((i / 140) * P.L)), k: 0.10 * g, w: 0.014 * u });
  for (const d of [1, -1]) { const h = d * run, z = P.L * 0.13; L.push({ p: Array.from({ length: 18 }, (_, i) => P.at(h - d * z * (1 - i / 17))), k: 1.25 * g, w: 0.026 * u, fade: (y) => y * y }); const c = P.at(h); b.glow(c[0], c[1], 0.11 * u, 0.9 * k * g, GOLD).glow(c[0], c[1], 0.035 * u, 1.6 * k * g, PALE); }
  // 两股电走的路加起来是一圈的整数倍：碰上了
  const m = mod((2 * run) / P.L), s = (m * P.L) / (2 * v), n = Math.floor((2 * run) / P.L), c = P.at((n * P.L) / 2); if (s < 0.6) { b.star(c[0], c[1], 0.22 * u, 1.7 * k * g * Math.exp(-s * 11), PALE).bits({ n: 18, age: s, life: 0.6, at: c, dir: [0, 0, 1], cone: 3.14, v: [0.3, 1.4], drag: 3, size: [0.005, 0.014], long: 1.8, br: 2 * k * g, c: [PALE, GOLD, [0.7, 0.42, 1]], seed: n % 61 }); }
  if (V.face) for (const p of b.touch) if (p.s < 0.4) { const [X, Y, w, h] = mid(f), e: V3 = Math.abs(p.x - X) / w > Math.abs(p.y - Y) / h ? [p.x > X ? f.r : f.l, p.y + 0.1, 0] : [p.x + 0.1, p.y > Y ? f.t : f.d, 0]; L.push(...tree(b, e, [p.x, p.y, 0], Math.round((p.x + 9) * 91 + p.y * 37) % 4096, { g: p.s / 0.04, k: flash(p.s, 1) * 1.2, fork: 3, w: 0.024 * u, amp: 0.12 })); }
  b.web(L, { k, a: GOLD, b: [0.7, 0.42, 1], w: PALE, over: true });
};
/** 光：米粒大的一颗冷白星星。小卡上停在角里慢慢地亮；大卡面上绕着卡飞，绕到背后去，又从前头出来 */
const gaze: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, C: V3 = [0.95, 0.98, 1], A: V3 = [0.6, 0.77, 1];
  if (!big(V)) { const p = 0.62 + 0.38 * Math.sin(t * 0.9), x = V.as === 'wide' ? f.r - 0.42 - 1.0 * (0.5 + 0.5 * Math.sin(t * 0.26)) : f.r - 0.26, y = V.as === 'poster' ? f.t - 0.5 : f.t - 0.24, z = V.as === 'tile' ? 0.9 : 1; b.glow(x, y, 0.62 * z, 0.3 * p * k * g, A).glow(x, y, 0.07 * z, 1.9 * p * k * g, C).star(x, y, 0.24 * z, 1.5 * p * k * g, C); return; }
  const [X, Y, w] = mid(f), u = V.u, at = (a: number): V3 => [X + Math.cos(a) * (w + 0.2 * u), Y + 0.30 * u + Math.sin(a) * -0.34 * u + slide(o.lean) * 0.4 * u * Math.cos(a), Math.sin(a) * 0.5], a = t * 0.62, front = Math.sin(a) > -0.05;
  const T = Array.from({ length: 30 }, (_, i) => at(a - 1.25 * (1 - i / 29))), S = V.face ? T.filter((p) => p[2] > -0.02) : T; if (S.length > 2) b.web([{ p: S.map((p): V3 => [p[0], p[1], 0.1]), k: 0.9, w: 0.024 * u, fade: (y) => y ** 2.2 }], { k: k * g, a: A, b: A, w: C, over: V.face });
  if (!V.face || front) { const c = at(a), p = 0.8 + 0.2 * Math.sin(t * 2.1), n = V.face ? seg(Math.sin(a), -0.05, 0.2) : 1; b.glow(c[0], c[1], 0.75 * u, 0.34 * k * g * n, A).glow(c[0], c[1], 0.06 * u, 2.1 * p * k * g * n, C).star(c[0], c[1], 0.27 * u, 1.7 * p * k * g * n, C); }
  if (o.fall >= 0) plumes(b, 9, o.fall * 1.5 + 0.3, { deep: 1.6, from: [X, f.t, 0.4], wide: w, size: [0.1 * u, 0.18 * u], v: 0.8, k: k * (1 - seg(o.fall, 1.1, 1.7)), seed: 8 });
};
/** 水：卡面上挂着水珠，攒够了就自己淌下来，留一道水痕。大卡面拎起来，卡底往下滴；一晃，水珠全甩出去 */
const tide: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, [X, , w, h] = mid(f), u = big(V) ? V.u : 1, D: { at: V3; size: number; k?: number; long?: number }[] = [];
  if (!big(V) || V.face) for (let i = 0, n = V.as === 'tile' ? 4 : V.as === 'poster' ? 5 : 6; i < n; i++) {
    const r = (j: number) => b.r(i + 60, 341 + j), T = 6.5 + 4 * r(0), z = mod(t / T + r(1)), m = Math.floor(t / T + r(1)), q = b.r((m * 7 + i) % 997, 349), x = (V.as === 'wide' ? f.r - 0.2 - 2.6 * mod(q + i * 0.31) : X + w * (1.7 * mod(q + i * 0.41) - 0.85)) , y0 = f.t - h * (0.12 + 0.5 * r(2)), S = (0.035 + 0.03 * r(3)) * (V.as === 'tile' ? 2 : V.as === 'wide' ? 1.5 : 1.1) * u, grow = out(seg(z, 0, 0.45)), go = seg(z, 0.55, 0.96), y = lerp(y0, f.d - 0.1, go ** 1.7 + 0.018 * Math.sin(go * 26) * (1 - go)), v = k * g * (1 - seg(z, 0.94, 1));
    D.push({ at: [x + 0.012 * Math.sin(y * 9 + i), y, 0.2], size: S * (0.35 + 0.65 * grow), k: v, long: 1 + 0.35 * hump(go, 0, 0.3, 1) });
    if (go > 0) for (let j = 1; j < 6; j++) { const e = j / 6, yy = lerp(y0, f.d, e * 0.92); if (yy > y + S * 1.6) D.push({ at: [x + 0.012 * Math.sin(yy * 9 + i), yy, 0.18], size: S * (0.34 - 0.03 * j) * (1 - seg(go, 0.75, 1) * 0.7), k: v }); }
  }
  if (big(V) && !V.face && o.up > 0.03) for (let i = 0; i < 6; i++) { const T = 0.85 + 0.5 * b.r(i, 71), z = mod(t / T + b.r(i, 72)), s = Math.max(0, z - 0.45) * T, x = X + w * (0.86 * (i / 2.5 - 1)) + 0.05 * b.r(i, 73); D.push({ at: [x, f.d - 0.03 * u - 4.6 * s * s, 0.2], size: 0.045 * u * (z < 0.45 ? 0.3 + 0.7 * out(z / 0.45) : 1), k: k * g * clamp(o.up * 14), long: z < 0.45 ? 1 + 0.5 * z : 1.35 }); }
  if (o.fall >= 0 && o.fall < 1.3) for (let i = 0; i < 26; i++) { const r = (j: number) => b.r(i, 361 + j), a = r(0) * TAU, s = o.fall, e = 1 - Math.exp(-s * 2.6), v = (0.5 + 1.1 * r(1)) * u; D.push({ at: [X + Math.cos(a) * (w + v * e), mid(f)[1] + Math.sin(a) * (h + v * e) - 1.7 * s * s, 0.3], size: (0.02 + 0.04 * r(2)) * u, k: k * (1 - seg(s, 0.8, 1.3)), long: 1.25 }); }
  // 挂在卡面上的：压扁的一颗颗真水珠，看得见后面的图被它掰弯了
  if (D.length) b.liquid((B) => { for (const d of D) if ((d.k ?? 1) > 0.02) bead(B, b.E(d.at), d.size * 0.62 * Math.sqrt(Math.min(1, d.k ?? 1)), d.long ?? 1); }, { whole: true, layer: 'dry' });
};
/** 冰：小卡牌、横卡顶上挂一排小冰柱；大卡面底下挂长的，卡面四角结窗花，手指一按就化 */
const lattice: Idle = (b, _x, o, V) => {
  const { k, g } = o, f = V.f, [X, Y, w] = mid(f), C: Solid[] = [], ice = (x: number, y: number, z: number, i: number) => C.push(...cluster(b, [x, y, -0.02], clamp(g * 1.5 - 0.05 * i), { n: 3, size: z, dir: -Math.PI / 2, cone: 0.7, seed: i + 30, toward: 0.1 }));
  if (V.as === 'wide') for (let i = 0; i < 7; i++) ice(f.r - 0.55 - i * 0.3, f.t + 0.05, 0.20 + 0.20 * b.r(i, 81), i);
  else if (V.as === 'tile') for (let i = 0; i < 4; i++) ice(X + w * (0.5 * i - 0.75), f.t + 0.04, 0.13 + 0.13 * b.r(i, 82), i);
  else if (big(V) && !V.face) { const u = V.u; for (let i = 0; i < 9; i++) ice(X + w * (0.22 * i - 0.88), f.d + 0.05 * u, (0.20 + 0.30 * b.r(i, 83)) * u, i); const [n, s] = every(b, 2.7), j = Math.floor(b.r(n % 997, 84) * 9), c = hump(s, 0.2, 0.34, 0.8); if (c > 0.02) b.star(X + w * (0.22 * j - 0.88), f.d - (0.10 + 0.2 * b.r(j, 83)) * u, 0.13 * u, 1.3 * c * k * g, b.W); }
  if (V.face) { const u = V.u, thaw = (x: number, y: number) => { let v = 1; for (const p of b.touch) v = Math.min(v, 1 - (1 - io(clamp((p.s - 0.25) / 0.85))) * clamp(1.6 - Math.hypot(x - p.x, y - p.y) / (0.36 * u))); return v; }, L: Line[] = []; for (const [sx, sy, id] of [[1, 1, 3], [-1, -1, 7], [1, -1, 11]]) L.push(...rime(b, [X + sx * w, Y + sy * (f.t - Y), 0], Math.atan2(-sy, -sx), (id === 11 ? 0.5 : 0.78) * u, out(clamp(g * 1.2)) * (0.92 + 0.08 * Math.sin(b.t * 0.35 + id)), id, thaw)); b.web(L, { k: 0.62 * k, len: 1.6 }); }
  if (C.length) b.solids(C, { k, spin: 0.5 * Math.sin(b.t * 0.4), shadow: [0.03, -0.05, 0.3] });
  if (o.fall >= 0) burst(b, ['ice0', 'ice1', 'ice2', 'ice3'], o.fall, { n: 18, at: [X, f.d, 0.2], box: [w, 0.05, 0.1], v: [0.2, 1.4], size: [0.03, 0.10], mat: 'ice', c: () => [0.65, 0.88, 1], grav: 4, life: 1.2, toward: 0.6, seed: 17 });
};
/** 火：几点萤火似的火星飘着，手指一碰就炸 */
const chainfire: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, [X, Y, w, h] = mid(f), u = big(V) ? V.u : 1, HOT: V3 = [1, 0.86, 0.6], RED: V3 = [1, 0.22, 0.07], ORG: V3 = [1, 0.5, 0.14], n = V.as === 'tile' ? 4 : V.as === 'wide' ? 5 : V.face ? 8 : 9, far = big(V) && !V.face ? 1.24 : 0.88, P: Puff[] = [];
  const at = (i: number, s: number): [number, number] => { const r = (j: number) => b.r(i + 20, 91 + j); return [V.as === 'wide' ? f.r - 0.3 - 2.2 * (0.5 + 0.5 * Math.sin(s * (0.10 + 0.08 * r(0)) + r(1) * TAU)) : X + w * far * Math.sin(s * (0.14 + 0.10 * r(0)) + r(1) * TAU), Y + h * (big(V) && !V.face ? 1.12 : 0.8) * Math.sin(s * (0.11 + 0.09 * r(2)) + r(3) * TAU) + 0.03 * Math.sin(s * 1.7 + i)]; };
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i, t), hit = o.fall >= 0 && o.fall < 1.8 ? { x, y, s: o.fall - 0.05 * i } : b.touch.find((p) => { const q = at(i, t - p.s); return p.s < 1.6 && Math.hypot(q[0] - p.x, q[1] - p.y) < 0.34 * u; }), tw = 0.6 + 0.4 * Math.sin(t * 2.4 + i * 2.1), e = hit && hit.s > 0 ? seg(hit.s, 1.0, 1.5) : 1;
    if (e > 0) b.glow(x, y, 0.11 * u, 0.7 * tw * k * g * e, ORG).glow(x, y, 0.032 * u, 2 * tw * k * g * e, HOT);
    if (hit && hit.s > 0 && hit.s < 0.8) { const [cx, cy] = hit.x === x ? [x, y] : at(i, t - hit.s); P.push({ at: [cx, cy, 0.2], size: 0.24 * u * (0.5 + 0.6 * out(hit.s * 2)), f: 4 + hit.s * 62, k: 1 - seg(hit.s, 0.45, 0.75), seed: i, heat: 1.35, smoke: 0.3, rot: i }); b.star(cx, cy, 0.3 * u, 1.6 * k * Math.exp(-hit.s * 16), HOT).bits({ n: 22, fixed: true, age: hit.s, life: 0.8, at: [cx, cy, 0.2], dir: [0, 1, 0.2], cone: 3.14, v: [0.3, 1.8], drag: 2.4, grav: 1.1, size: [0.005, 0.014], long: 1.7, br: 2 * k, spr: 'ember', c: [HOT, ORG, RED], seed: i }); }
  }
  if (P.length) b.puffs('boom', P, { k, a: RED, b: ORG, w: HOT, ash: [0.2, 0.17, 0.16], sun: [1.2, 0.8, 0.6] });
};
/** 金：一滴水银，一会儿变齿轮，一会儿变钥匙、棒棒糖。横卡上它在卡底来回滚；大卡面拿在手里，歪哪头它往哪头滚 */
const FORM = ['hg-gear', 'hg-key', 'hg-lolly'] as const;
function blob(M: Part[], at: V3, R: number, t: number, off: number, roll?: number) {
  const T = 3.6, x = t / T + off, n = Math.floor(x), s = x - n, m = io(seg(s, 0.28, 0.40)) * (1 - io(seg(s, 0.88, 0.98))), id = roll === undefined ? FORM[mod(n, 3)] : FORM[0], w = 0.05 * Math.sin(t * 5.2 + off * 9) * (1 + 3 * hump(s, 0.96, 1, 1.01) + 3 * hump(s, 0, 0.02, 0.2)), sway = 0.45 * Math.sin(t * 1.1 + off);
  if (m < 0.99) { const d = turn(0, 0, 0); d[0] = 1 + w; d[4] = 1 - w; M.push({ id: 'hg-drop', at, size: R * 0.94 * (1 - 0.8 * m), m: d }); }
  if (m > 0.02) M.push({ id, at, size: R * (id === 'hg-gear' ? 1.2 : 1.75) * back(m), m: id === 'hg-gear' ? turn(-0.35, 0.3 + 0.2 * sway, roll ?? t * 0.8) : id === 'hg-key' ? turn(0.1, 0.35 + sway, -0.62) : turn(-0.1, 0.3 + sway, 0.36) });
}
const forge: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, e = back(clamp(g * 1.4)), M: Part[] = [], [X, , w] = mid(f); if (e < 0.05) return;
  if (V.as === 'wide') { const R = 0.13, a = t * 0.34, x = f.r - 0.4 - 2.0 * (0.5 - 0.5 * Math.cos(a)); blob(M, [x, f.d + R * 1.25, 0.12], R * e, t, 0, -x / (R * 1.2)); }
  else if (V.as === 'tile') blob(M, [f.r - 0.27, f.t - 0.29, 0.12], 0.145 * e, t, b.seed * 5);
  else if (V.as === 'poster') blob(M, [f.l + 0.55, f.t - 0.62, 0.12], 0.15 * e, t, 0.4);
  else if (V.face) { const R = 0.075 * V.u, x = X + (w - R * 1.6) * slide(o.lean + 0.10 * Math.sin(t * 0.7), 3.2); blob(M, [x, f.d + R * 1.25, 0.12], R * e, t, 0, -x / (R * 1.2)); }
  else { const u = V.u, z = o.fall >= 0 ? hump(o.fall, 0, 0.25, 1.1) : 0; blob(M, [f.l - 0.13 * u - 0.12 * z, f.t - 0.34 * u + 0.03 * Math.sin(t * 1.1) + 0.2 * z, 0.1], 0.105 * u * e, t, 0); blob(M, [f.r + 0.12 * u + 0.12 * z, f.d + 0.42 * u + 0.03 * Math.sin(t * 1.3 + 2) + 0.2 * z, 0.1], 0.085 * u * e, t, 1.45); }
  if (M.length) b.model(M, { k, shadow: [0.03, -0.05, 0.5], spin: t * 0.12, halo: 0.12 });
};
/** 土：卡底压着一条应力线，一拍一拍地跳，像声波。大卡面顶上还垒着三块小石头，歪一歪会溜，使劲晃就塌，过一会儿自己又垒回去 */
const stomp: Idle = (b, _x, o, V) => {
  const { k, g, hit } = o, t = b.t, f = V.f, [n, s] = every(b, 0.92), [X, , w] = mid(f), u = big(V) ? V.u : 1, hard = n % 4 === 0 ? 1 : 0.5, amp = (0.018 + 0.13 * hard * Math.exp(-s * 5) + (hit >= 0 ? 0.24 * Math.exp(-hit * 4) : 0) + (o.fall >= 0 ? 0.24 * Math.exp(-o.fall * 3) : 0)) * u, l = V.as === 'wide' ? f.r - 3.6 : f.l;
  if (!big(V) || V.face) { const y = f.d + (V.as === 'poster' ? 0.3 : 0.10 * u), H = Math.min(amp, 0.16 * u), pts = (a: number): V3[] => Array.from({ length: 76 }, (_, i) => { const q = i / 75, e = Math.sin(q * Math.PI) ** 0.7; return [lerp(l, f.r, q), y + a * H * e * (0.6 * Math.sin(q * 46 - t * 9) + 0.4 * Math.sin(q * 83 + t * 13 + n)), 0.05]; }); b.web([{ p: pts(1), k: 1, w: 0.024 * u }, { p: pts(-0.6), k: 0.45, w: 0.016 * u }], { k: k * g * (0.55 + 0.6 * hard * Math.exp(-s * 5)), a: [0.93, 0.6, 0.2], b: [0.7, 0.4, 0.14], w: [1, 0.9, 0.66], over: true }); }
  if (!big(V) || V.face) return;
  const S: Solid[] = [], a = o.lean, F = o.fall; let y = f.t; for (let i = 0; i < 3; i++) { const z = [0.15, 0.11, 0.075][i] * u, q = F >= 0 ? F - 0.05 * (2 - i) : -1, x = X - w * 0.74 + (0.05 * i + 0.02 * i * Math.sin(t * 1.4)) * u + slide(a) * 0.16 * u * (1 + i * 0.5), y1 = y + z * 0.62; y += z * 1.12; let p: V3 = [x, y1 + 0.02 * u * Math.max(0, Math.sin(clamp(s / 0.3) * Math.PI)) * hard * (i + 1) * 0.5, 0.05], e = back(clamp(g * 2 - 0.4 * i)); if (q >= 0 && q < 0.9) { p = [p[0] - (0.7 - 0.5 * i) * u * q * 1.6, p[1] + (1.1 * q - 3.4 * q * q) * u, 0.2]; } else if (q >= 0.9) { const c = seg(q, 0.95 + 0.12 * i, 1.35 + 0.12 * i); p = [p[0], p[1] + 0.7 * u * (1 - back(c)) * 0.6, 0.05]; e = clamp(c * 4); }
    S.push({ id: (['rock0', 'rock2', 'rock1'] as const)[i], at: p, size: z * e, rot: [0.3, 0.4 * i + (q > 0 && q < 0.9 ? 0.5 * Math.sin(q * 9) : 0), i * 1.9 + a * 0.6 + (q > 0 && q < 0.9 ? q * 9 : 0)], mat: 'rock', c: ([[0.62, 0.52, 0.42], [0.70, 0.57, 0.42], [0.52, 0.44, 0.36]] as V3[])[i], k, seed: i * 3 }); }
  b.solids(S, { shadow: [0.04, -0.05, 0.4] });
};
/** 风：一根羽毛挂在卡角上，风一来就扑棱。大卡面：一条风带绕着卡盘上去，从背后过去又从前头出来 */
const vacuum: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f, [X, , w] = mid(f), AIR: V3 = [0.5, 0.95, 0.84];
  if (!big(V)) { if (V.as === 'poster') return; const [, s] = every(b, 5.6), z = V.as === 'tile' ? 0.17 : 0.24, gust = hump(s, 0.3, 0.8, 2.2) + (o.hit >= 0 ? hump(o.hit, 0.3, 0.5, 1.3) : 0), a = 0.9 + 0.12 * Math.sin(t * 1.3) + gust * (0.5 + 0.24 * Math.sin(t * 21)); b.solids([{ id: 'feather', at: [f.r - 0.06 - Math.cos(a - 1.2) * z * 0.72, f.t - 0.05 - Math.sin(1.9 - a * 0.5) * z * 0.72, 0.3], size: z * back(clamp(g * 1.4)), rot: [0.25 * Math.sin(t * 1.7) + 0.3 * gust * Math.sin(t * 19), 0.3 * Math.cos(t * 1.2), a - 0.35], ...plume('wind', V.as === 'tile' ? 2 : 0), k, seed: 4 }], { shadow: [0.05, -0.07, 0.35] }); return; }
  const u = V.u, H = f.t - f.d + 0.3 * u, q = slide(o.lean) * 0.35 * u, at = (v: number): V3 => { const a = v * TAU * 1.75 + 0.6; return [X + Math.cos(a) * (w + 0.17 * u) + q * Math.sin(a), f.d - 0.15 * u + H * v + 0.05 * u * Math.sin(a * 2 + t), Math.sin(a)]; };
  for (let j = 0; j < 2; j++) { const h = mod(t * 0.17 + j * 0.5) * 1.5 - 0.1, L = Array.from({ length: 46 }, (_, i) => at(clamp(h - 0.42 * (1 - i / 45), 0, 1))); let run: V3[] = []; const flush = () => { if (run.length > 3) b.band(run.map((p): V3 => [p[0], p[1], V.face ? 0.2 : -0.1]), { wide: (y) => (j ? 0.022 : 0.034) * (0.5 + 0.5 * Math.sin(y * Math.PI)) * u, mat: 0, k: (j ? 0.55 : 0.8) * k * g * Math.sin(clamp(h / 1.4) * Math.PI), fade: (y) => clamp(y * 5) * clamp((1 - y) * 5), a: AIR, b: [0.1, 0.5, 0.48], over: V.face }); run = []; }; for (const p of L) { if (!V.face || p[2] > 0) run.push(p); else flush(); } flush(); }
  if (o.fall >= 0) plumes(b, 12, o.fall * 1.5 + 0.3, { who: 'wind', deep: 1.6, from: [X, f.t, 0.4], wide: w, size: [0.09 * u, 0.17 * u], v: 0.7, k: k * (1 - seg(o.fall, 1.1, 1.7)), seed: 6 });
};
/** 草：大卡面底下垂着几根嫩须，跟着手晃；卡面左下角斜斜地爬过来一根。一晃就掉叶子 */
const overgrow: Idle = (b, x, o, V) => {
  if (!big(V)) return; const { k, g } = o, t = b.t, f = V.f, [X, , w] = mid(f), u = V.u, S: Solid[] = [];
  const grow = (P: V3[], th: number, id: number, every_: number) => { vine(b, P, (e) => th * (1 - 0.75 * e), { k, seed: id, young: 0.5, lit: 1.05 }); for (let i = every_; i < P.length; i += every_) { const a = P[i - 1], c = P[i], d = Math.atan2(c[1] - a[1], c[0] - a[0]); S.push(leaf(b, id * 20 + i, c, d + (((i / every_) & 1) ? 0.95 : -0.95) + 0.12 * Math.sin(t * 1.3 + i), u * 0.13 * (1 - 0.4 * (i / P.length)), back(clamp(g * 1.8 - i / P.length)), { k })); } };
  if (V.face) { const G = out(clamp(g * 1.2)), P = Array.from({ length: 21 }, (_, i): V3 => { const e = (i / 20) * G; return [f.l - 0.03 * u + 0.62 * u * e + 0.03 * Math.sin(e * 9), f.d + 0.62 * u * (1 - e) ** 1.6 - 0.03 * u + 0.03 * Math.sin(e * 7 + 1), 0.06]; }); grow(P, 0.03 * u, 8, 4); if (g > 0.6) S.push({ id: 'flower', at: [P[13][0], P[13][1] + 0.02, 0.14], size: 0.115 * u * back(clamp(g * 2.4 - 1.4)), rot: [0.25 * Math.sin(t * 0.9), 0.25 * Math.cos(t * 0.8), 1.2], mat: 'petal', c: [1, 0.96, 0.86], k, seed: 3 }); b.solids(S, { shadow: [0.03, -0.05, 0.4] }); return; }
  const n = 4 + Math.min(3, Math.floor((x.leaf || 0) / 4)); for (let j = 0; j < n; j++) { const r = (i: number) => b.r(j, 121 + i), l = (0.30 + 0.34 * r(0)) * u * out(g), x0 = X + w * (n > 1 ? (1.7 * j) / (n - 1) - 0.85 : 0), P = Array.from({ length: 15 }, (_, i): V3 => { const e = i / 14; return [x0 + e * e * (0.07 * Math.sin(t * 0.9 + j * 1.7) - o.lean * 0.7 - (o.fall >= 0 ? 0.3 * Math.sin(o.fall * 15) * Math.exp(-o.fall * 2.6) : 0)) * u + 0.02 * Math.sin(e * 8 + j), f.d + 0.05 * u - l * e, 0.05]; }); grow(P, 0.026 * u, j + 1, 3); }
  b.solids(S, { shadow: [0.03, -0.05, 0.4] }); if (o.fall >= 0) burst(b, ['leaf0', 'leaf1', 'leaf2'], o.fall, { n: 20, at: [X, f.d + 0.4 * u, 0.3], box: [w * 1.05, 0.8 * u, 0.1], v: [0.2, 1.2], size: [0.06, 0.13], mat: 'leaf', c: (i) => (i % 2 ? [0.3, 0.66, 0.1] : [0.42, 0.8, 0.14]), grav: 1.1, drag: 2, life: 1.6, seed: 19, spin: 3 });
};
/** 黑剑：小卡牌的边上缺了一小块，那一块飘在旁边，过一会儿自己扣回去。大卡面：一左一右两个小虫洞，这边吸进去，那边吐出来 */
const rift: Idle = (b, _x, o, V) => {
  const { k, g } = o, t = b.t, f = V.f;
  if (!big(V)) { if (V.as !== 'tile') return; const [n, s] = every(b, 6.2), e = out(seg(s, 0.3, 0.8)) * (1 - io(seg(s, 4.6, 5.0))) * g; if (e < 0.02) return; const y = lerp(f.d + 0.5, f.t - 0.5, b.r(n % 997, 95)), W = 0.15, H = 0.15, q = (dx: number, dy: number, a: number, z: number): V3[] => [[-W, -H * 0.8], [W * 0.1, -H], [W, -H * 0.9], [W, H], [-W * 0.2, H * 0.75], [-W, H], [-W, -H * 0.8]].map(([x, v]): V3 => { const c = Math.cos(a), d = Math.sin(a); return [f.r - W + 0.02 + dx + (x * c - v * d) * z, y + dy + (x * d + v * c) * z, 0.1]; });
    b.band([[f.r - W + 0.02, y - H, 0.05], [f.r - W + 0.02, y, 0.05], [f.r - W + 0.02, y + H, 0.05]], { wide: () => W * 0.98, mat: 13, k: k * clamp(e * 3), a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0 });
    const dx = -0.24 * e, dy = 0.13 * e + 0.02 * Math.sin(t * 1.4), a = 0.35 * e; b.band([q(dx, dy, a, 1)[0], q(dx, dy, a, 1)[3]].map((_, i): V3 => [f.r - W + 0.02 + dx, y + dy + (i ? H : -H) * 0.95, 0.08]), { wide: () => W * 0.95, mat: 13, k: 0.7 * k * clamp(e * 3), a: [0.10, 0.07, 0.2], b: [0.05, 0.03, 0.1], w: [0.3, 0.2, 0.5], len: 0 });
    b.web([{ p: q(0, 0, 0, 1), k: 0.7 * clamp(e * 3), w: 0.016 }, { p: q(dx, dy, a, 1), k: 1, w: 0.018 }], { k, a: b.A, b: b.A, w: b.W, over: true }); const c = Math.exp(-Math.max(0, s - 4.98) * 9) * +(s > 4.98) + Math.exp(-Math.max(0, s - 0.3) * 8) * +(s > 0.3); if (c > 0.02) b.star(f.r - W, y, 0.26, 1.3 * c * k, b.W); return; }
  if (V.face) { for (const p of b.touch) if (p.s < 0.75) { const e = back(clamp(p.s * 9)) * (1 - io(seg(p.s, 0.42, 0.75))), an = 1.1 + 2.2 * mod(p.x * 3.7 + p.y * 2.3), c = Math.cos(an), d = Math.sin(an), L = 0.30 * V.u, W = (u: number) => Math.sin(u * Math.PI) ** 0.8 * 0.05 * V.u * e, P = (sg: number) => Array.from({ length: 13 }, (_, i): V3 => { const u = i / 12, v = (u - 0.5) * 2 * L * Math.min(1, e + 0.2); return [p.x + c * v - d * sg * W(u), p.y + d * v + c * sg * W(u), 0.08]; }); b.band(P(0), { wide: (u) => W(u) * 1.1, mat: 13, k, a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0 }); b.web([{ p: P(1), k: 1.3, w: 0.02 }, { p: P(-1), k: 1.3, w: 0.02 }], { k: k * clamp(e), a: b.A, b: b.A, w: b.W, over: true }); } return; }
  const u = V.u, z = back(clamp(g * 1.3)), y = [f.t - 0.55 * u, f.d + 0.45 * u], x = [f.l - 0.13 * u, f.r + 0.13 * u]; for (let i = 0; i < 2; i++) { const c: [number, number] = [x[i] + 0.02 * Math.sin(t * 0.9 + i), y[i] + 0.03 * Math.sin(t * 0.7 + i * 2)], hit = o.fall >= 0 ? hump(o.fall, 0, 0.2, 0.9) : 0; b.field('hole', { k: 1, x: [0.135 * u * z * (1 + 0.4 * hit), i * 1.2 - 0.8, 0.27], at: c, g: 1.15 + hit, over: true, seed: i + 1 }); b.bits(i ? { n: 40, at: [c[0], c[1], 0.1], life: 1.1, dir: [0.5, 0.2, 0.2], cone: 1.2, v: [0.2, 0.9], drag: 1.8, size: [0.004, 0.013], long: 1.6, br: 1.4 * k * z } : { n: 60, way: 'gather', at: [c[0], c[1], 0.1], life: 1.1, r: [0.14 * u, 0.5 * u], w: 2.2, drag: 2, size: [0.004, 0.013], long: 1.7, br: 1.3 * k * z, fin: 0.25, fout: 0.1, seed: 5 }); }
};
export const FLAIR: Record<Sig | 'rift', Idle> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow, rift };
