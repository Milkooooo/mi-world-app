// 风：你在很高很高的地方，脚底下是一整片云海，正中间一只风眼，你那张页面就在风眼底下。弓拉满——风停了，云也停了，一点声音都没有。一松手，镜头跟着箭头一路往下扎……噗，只有一个针眼。然后他把空气抽走：整张页面无声无息地往针眼里拧，拧到头，停住。空气自己砸回来。最后落十根羽毛，荡着飘下来，落哪儿算哪儿；第十根慢慢悠悠地来，轻轻搭在“十个名字一个不少”那行字旁边
import { bow as draw } from '../act-wind';
import type { Scene, V3 } from '../scene';
import type { Part } from '../lab';
import { plume } from '../plumage';
import { rush } from '../move'; import { CORD_X, NOCK_Y } from '../smith';
import { clouds } from './sky';
import { cl, sg, sm, mx, hash, vn, Skin, thru, unit, cross, glint, hit, type P2 } from './sheet';
import { stare, track, near } from './fly'; import './arrow';
export const DUR = 8.6;
const C: P2 = [0.30, 0.20], T: V3 = [C[0], C[1], 0], UP = 0.55, FULL = 1.34, LOOSE = 1.80, PIN = 2.42, SUCK = 2.80, BLAST = 3.86, FALL = 4.10;
/** 追箭这段放长：它在前头捅穿一层又一层的风，你跟在后头从圈里钻过去 */
const CH0 = LOOSE, CH1 = 3.12, LATER = CH1 - PIN, CAM = 3.2 / 1.5;
/** 站的地方：很高，斜着往下看那张纸。弓的大小、箭的一半长 */
const STAND: V3 = [C[0] + 0.45, C[1] - 2.7, 6.9], Z = 1.5, HL = 0.90 * Z, LEN = (p: number) => (0.36 + CORD_X + 0.42 * p) * Z;
const add = (a: V3, d: V3, k: number): V3 => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k], sub = (a: V3, c: V3): V3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], dot = (a: V3, c: V3) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], mix3 = (a: V3, c: V3, f: number): V3 => [mx(a[0], c[0], f), mx(a[1], c[1], f), mx(a[2], c[2], f)];
/** 一只眼睛、一把弓、一支箭，都在同一间屋子里。眼睛在原点往前看；箭尾贴着右边腮帮子，弓在左手伸直的地方，箭从腮边直直指着靶子 */
type Rig = { nock: V3; d: V3; grip: V3; face: Float32Array; at: V3 };
function rigAt(b: Scene, p: number, up: number, kick: number): Rig {
  const n0: V3 = [0.42, -0.50, b.cam - 0.46], tg = b.E(T) as V3, d0 = unit(sub(tg, n0)), low = (1 - up) ** 1.6, g0 = add(n0, d0, LEN(1)), grip: V3 = [g0[0] + 0.55 * low - 0.10 * kick, g0[1] - 2.3 * low - 0.10 * kick, g0[2] + 0.5 * low - 0.12 * kick], n1 = add(n0, d0, 0); n1[0] += 0.55 * low; n1[1] -= 2.3 * low; n1[2] += 0.5 * low;
  const d = unit(sub(grip, n1)), X: V3 = [-d[0], -d[1], -d[2]], u0 = unit(sub([0, 1, 0], add([0, 0, 0], d, d[1]))), s0 = cross(d, u0), ca = 0.42 + 0.6 * low + 0.10 * kick, Y: V3 = add(add([0, 0, 0], u0, Math.cos(ca)), s0, Math.sin(ca)), Q = cross(X, Y), face = new Float32Array([...X, ...Y, ...Q]);
  return { d, grip, nock: add(grip, X, LEN(p)), face, at: add(add(grip, X, 0.36 * Z), Q, SIDE) };
}
/** 弓身往外让半个握把：箭贴着靠眼睛这一侧过去 */
const SIDE = 0.058 * Z;
/** 弦：从两头的弓梢拉到箭尾。绷得直，离眼睛近的地方粗；松手以后来回荡 */
const cord = (b: Scene, r: Rig, k: number, wob = 0) => { const Y: V3 = [r.face[3], r.face[4], r.face[5]], X: V3 = [r.face[0], r.face[1], r.face[2]], Q: V3 = [r.face[6], r.face[7], r.face[8]]; for (const e of [1, -1]) { const E = add(add(r.at, Y, e * Z * NOCK_Y), X, Z * CORD_X); b.band(Array.from({ length: 15 }, (_, i) => { const f = i / 14; return add(mix3(E, r.nock, f), Q, wob * Math.sin(f * 4.7) * (1 - f * 0.4)); }), { wide: () => 0.0125, mat: 0, k: 1.5 * k, a: [0.45, 0.92, 0.84], w: [0.96, 1, 1] }); } };
/** 箭这个零件：箭尾在 n，朝着 d，自己转了 w */
const shaft = (n: V3, d: V3, w: number): Part => { const A = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), B = cross(d, A), c = Math.cos(w), s = Math.sin(w), X = add(add([0, 0, 0], A, c), B, s), Q = cross(X, d); return { id: 'arrow', at: add(n, d, HL), size: HL, m: new Float32Array([...X, ...d, ...Q]) }; };
/** 松手以前人站在哪儿 */
const hold = (b: Scene, q: number) => { const c = track(q, [[0.08, 0, 0, CAM, 0, 0, CAM, 0], [0.52, 0.45, -1.7, 5.2, 0.15, 0.05, CAM * 0.92, 9], [0.92, ...STAND, C[0], C[1] + 0.10, CAM * 1.02, 0], [FULL, STAND[0], STAND[1], STAND[2], C[0], C[1], CAM * 1.10, -1], [LOOSE, STAND[0], STAND[1], STAND[2] - 0.12, C[0], C[1], CAM * 1.20, -1.2]]), br = (1 - sm(q, FULL - 0.1, FULL + 0.05)) * sm(q, 0.7, 1); return stare(b, [c[0] + 0.03 * br * Math.sin(q * 2.6), c[1] + 0.03 * br * Math.cos(q * 2.1), c[2]], [c[3], c[4], 0], { cam: c[5], roll: c[6] }); };
/** 箭尖离靶子还有多远（0 是刚离弦，1 是扎上） */
const FLY = [[0, 0], [0.06, 0.17], [0.42, 0.46], [0.78, 0.74], [1, 1]];
export function bow(b: Scene, q_: number) {
  b.post.trail = q_ > LOOSE - 0.02 && q_ < LOOSE + 0.22 ? 0.45 : 0;
  const s = q_ < CH0 ? q_ : q_ < CH1 ? CH0 + 0.62 * sg(q_, CH0, CH1) ** 0.92 : q_ - LATER, a = s - BLAST, blow = a > 0 ? 1 : 0, u = cl((q_ - CH0) / (CH1 - CH0));
  b.ink(166, 176, 60); b.key = [1.0, 1.14, 1.10]; b.edge = [0.45, 0.95, 0.88];
  // 松手那一刻的弓和箭，钉死在这间屋子里：后头怎么飞都是从这儿出发
  hold(b, LOOSE); const R0 = rigAt(b, 1, 1, 0), nS = b.un(R0.nock) as V3, dS = unit(sub(T, nS)), x0 = Math.hypot(...sub(T, nS)), eyeS = b.un([0, 0, b.cam]) as V3, gS = b.un(R0.grip) as V3, col = (k: number) => sub(b.un([R0.face[k * 3], R0.face[k * 3 + 1], R0.face[k * 3 + 2]]) as V3, b.un([0, 0, 0]) as V3), fS = new Float32Array([...col(0), ...col(1), ...col(2)]), lean: P2 = [-dS[0] / -dS[2], -dS[1] / -dS[2]];
  const on = (x: number): V3 => add(T, dS, -x), tip = (u: number) => (x0 - 2 * HL) * (1 - track(u, FLY)[0]), xt = q_ < CH1 ? tip(u) : -15 * (q_ - CH1), flying = q_ > CH0 && q_ < CH1 + 0.16;
  if (q_ <= CH0) hold(b, q_); else if (q_ < CH1 + 0.42) { // 跟在箭屁股后头飞：先愣一下，再猛地追上去；快到了它自己先扎下去，你刹在正前方
    const off0 = sub(eyeS, add(nS, dS, dot(sub(eyeS, nS), dS))), up = unit(sub([0, 1, 0], add([0, 0, 0], dS, dS[1]))), sd = cross(dS, up), k1 = sm(u, 0.13, 0.36), wob = 0.02 * Math.sin(q_ * 21) * k1 * (1 - u), off: V3 = mix3(off0, add(add([0, 0, 0], up, 0.30), sd, -0.13 + wob), k1), xc = mx(x0 - dot(sub(eyeS, nS), dS), tip(u) + 2 * HL + mx(1.2, 0.62, sm(u, 0.25, 0.6)) + 0.5 * sm(u, 0.75, 1), sm(u, 0.0, 0.25)), P = add(on(xc), off, 1), e = sm(q_, CH0 + 0.74 * (CH1 - CH0), CH1 + 0.34), f = [0, 0, CAM] as V3;
    stare(b, mix3(P, f, e), mix3(T, [0, 0, 0], e), { cam: mx(mx(CAM * 1.20, CAM * 0.80, sm(u, 0.03, 0.3)), CAM, sm(u, 0.72, 1)), roll: -1.2 * (1 - k1) + 13 * Math.sin(Math.PI * sm(u, 0.15, 0.95)) }); } else stare(b, [0.02 * hit(s, BLAST, 5) * Math.sin(a * 83), 0.03 * hit(s, BLAST, 5) * Math.cos(a * 71), CAM], [0, 0, 0], { cam: CAM });
  const camS = b.un([0, 0, b.cam]) as V3, high = cl((camS[2] - CAM) / (STAND[2] - CAM)), dive = q_ > CH0 ? u : 0, pull = sm(s, UP + 0.15, FULL) ** 0.8 * (s < LOOSE ? 1 : 0), quiet = s > FULL && s < LOOSE ? 1 : 0;
  // 抽真空：越靠近针眼拧得越狠、陷得越深
  const suck = sg(s, SUCK, BLAST - 0.22) ** 1.7 * (s < BLAST ? 1 : Math.exp(-a * 16)), wind = s < FULL ? s : FULL + 0.02 * Math.min(s, LOOSE) - 0.02 * FULL + (s > LOOSE ? 1.6 * (s - LOOSE) : 0);
  const skin = new Skin(b), ex = b.ex * mx(1.35, 1.0, Math.min(1, high * 5)), up = b.up * mx(1.3, 1.0, Math.min(1, high * 5)), dn = -b.down * mx(1.3, 1.0, Math.min(1, high * 5));
  const r0 = (x: number, y: number) => Math.hypot(x - C[0], y - C[1]), twist = (x: number, y: number): P2 => { if (suck < 0.002) return [x, y]; const r = r0(x, y), an = -suck * 3.1 * Math.exp(-r / 0.62), k = 1 - suck * 0.52 * Math.exp(-r / 1.25), c = Math.cos(an), q = Math.sin(an), dx = (x - C[0]) * k, dy = (y - C[1]) * k; return [C[0] + dx * c - dy * q, C[1] + dx * q + dy * c]; };
  // 高处看：一张小纸在气流里轻轻飘。挨了那一下：以针眼为心，一整个鼓包荡出去
  const H = (x: number, y: number) => { let h = high * 0.16 * (vn(x * 0.9 + y * 0.5 + s * 1.1 * (1 - quiet), 1) - 0.5) * 2; if (a > 0) { const r = Math.hypot(x - C[0], y - C[1]), an = Math.atan2(y - C[1], x - C[0]), c = 3.0 * a, q = (r - c) / (0.40 + 0.5 * a); h += 0.85 * Math.exp(-q * q) * Math.exp(-a * 1.5) / (1 + 0.25 * r) - 0.34 * Math.exp(-((r / 0.95) ** 2)) * hit(s, BLAST, 3.2) + 0.13 * Math.exp(-a * 1.0) * Math.sin(r * 5.5 - a * 15 + an * 2) * sm(a, 0, 0.2) * Math.min(1, r); } h -= suck * (1.35 * Math.exp(-r0(x, y) / 0.30) + 0.62 * Math.exp(-r0(x, y) / 1.05)); return h; };
  skin.grid(high > 0.3 ? 30 : 84, high > 0.3 ? 66 : 168, (u, v) => { const x = mx(-ex, ex, u), y = mx(up, dn, v), r = Math.hypot(x - C[0], y - C[1]); const q = twist(x, y); return { x, y, p: [q[0], q[1], H(x, y)], off: s > PIN && r < mx(0.016, 0.075, suck) }; });
  const parts: Part[] = [];
  thru(b, { skin, parts, kind: 4, back: [mx(0.13, 0.34, high), mx(0.32, 0.60, high), mx(0.36, 0.66, high)], inner: 8, innerK: 0.35 * (1 - high), shade: 0.5 * (1 - high), light: [-0.65, 0.60, 0.85], amb: (1 + 0.18 * high) * (1 - 0.42 * suck), air: { ao: 0.85, aoR: 0.26, fog: 0.42 * high, fogAt: 7.5, fogC: [0.16, 0.36, 0.38], focus: 3.2, soft: 0 }, behind: high > 0.02 ? clouds(b, { z: [-3.4, -0.7], at: [C[0], C[1]], lean, wind: wind * 0.7 + 7, twist: 1.6, hole: 0.02, k: Math.min(1, high * 4), sun: [0.42, 0.62, 0.62], shade: [0.012, 0.075, 0.085] }) : undefined, opt: { spin: 0.7 } });
  // 箭捅穿的地方，水汽一圈圈炸开，跟云是同一种东西；镜头正好从中间穿过去
  const puffs: [V3, number, number, number][] = []; if (dive > 0 && q_ < CH1 + 0.3) for (let i = 0; i < 5; i++) { const z = 3.95 - 0.72 * i, x = z / -dS[2]; let lo = 0, hi = 1; for (let j = 0; j < 14; j++) { const m = (lo + hi) / 2; if (tip(m) > x) lo = m; else hi = m; } const a2 = (u - lo) * 1.35; if (a2 < 0 || a2 > 0.9) continue; puffs.push([on(x), 0.10 + 0.85 * (1 - Math.exp(-a2 * 3.6)), 0.075 + 0.16 * a2, 2.6 * Math.exp(-a2 * 2.4) * Math.min(1, a2 * 14)]); }
  // 云海：我们在它上头；箭一松，云被它捅开一条道
  if (high > 0.015) b.main.push(clouds(b, { z: [0.75, 4.3], at: [C[0], C[1]], lean, puffs, axis: dS, sun: [1.62, 1.70, 1.66], shade: [0.022, 0.125, 0.160], wind, twist: 2.2 + 0.5 * pull, hole: mx(1.90, 1.65, pull) + 0.45 * dive, k: Math.min(1, high * 5) }) as any);
  rush(b, 0.55 * sm(dive, 0.02, 0.2) * (1 - sm(dive, 0.93, 1)), { n: 36, r: [0.45, 2.4], v: 22, long: 2.2, c: [0.8, 1, 0.97], w: 0.006 });
  { const a2 = s - LOOSE; if (a2 > 0 && a2 < 0.30) b.wave(a2 / 0.30, 2.6, { k: 0.10, push: 0.08, at: [0, 0] as any }); }
  // 弓：伸直了的左手那头。松手以后它留在原地，是你冲过去了
  const upk = sm(s, UP - 0.16, UP + 0.34), since = q_ - CH0; if (upk > 0.01 && since < 0.62) { let r: Rig; if (since <= 0) r = rigAt(b, pull, upk, 0); else { const kk = 1 - Math.exp(-since * 16), g = b.E(gS) as V3, mm = b.M(fS) as Float32Array, X: V3 = [mm[0], mm[1], mm[2]], Y: V3 = [mm[3], mm[4], mm[5]], Q: V3 = [mm[6], mm[7], mm[8]], t0 = 0.10 * kk, X2 = unit(add(X, Y, t0)), Y2 = unit(add(Y, X, -t0)); r = { d: [-X2[0], -X2[1], -X2[2]], grip: g, nock: add(g, X2, LEN(0)), face: new Float32Array([...X2, ...Y2, ...Q]), at: add(add(g, X2, 0.36 * Z), Q, SIDE) }; }
    const eye = b.eye; (b as any).eye = null; draw(b, null as any, { at: r.at, size: Z, face: r.face, pull, k: 1, string: 0 }); cord(b, r, 1, since > 0 ? 0.10 * Math.sin(since * 95) * Math.exp(-since * 10) : 0); if (since <= 0) b.model([shaft(r.nock, r.d, 0.3)], { k: 1, key: [1.1, 1.24, 1.2], spin: 0.7 }); (b as any).eye = eye; }
  { const q = b.see(T); if (quiet) b.star(q[0], q[1], 0.12, 1.2 * sm(s, FULL, FULL + 0.12), [0.8, 1, 0.95]); }
  // 箭：还是刚才弦上那一支，沿着刚才瞄的那条线飞，一丝不差
  if (flying) { const n = on(xt + 2 * HL), w = 0.3 + 26 * (q_ - CH0); b.model([shaft(n, dS, w)], { k: 1, key: [1.1, 1.24, 1.2], spin: 0.7 + 0.4 * q_, floor: xt < 0.4 } as any);
    const A = unit(cross([0, 1, 0], dS)), B = cross(dS, A), ax = (x: number, r: number, an: number): V3 => add(add(on(x), A, r * Math.cos(an)), B, r * Math.sin(an)), kk = sm(u, 0.02, 0.10) * (1 - sm(u, 0.94, 1)), L: any[] = [];
    /* 箭尖顶着的那层气：一只薄薄的锥，边上拉出丝来 */for (let i = 0; i < 40; i++) { const h = (j: number) => hash(i, 700 + j), an = h(1) * 6.283 + q_ * 5, l = 0.5 + 1.5 * h(2), x1 = xt - 0.04 + 0.1 * h(3); if (x1 + l > x0 + 1) continue; const p = Array.from({ length: 12 }, (_, j) => { const f = j / 11; return ax(x1 + l * f, 0.012 + 0.15 * f ** 0.62 * (0.8 + 0.5 * h(4)), an - f * 1.6); }).filter((v) => v[2] > 0.01); if (p.length > 2) L.push({ p, w: 0.0035 + 0.005 * h(5), k: 0.42 * kk * (0.4 + h(6)), fade: (f: number) => Math.sin(Math.min(1, f * 1.4 + 0.02) * 3.1) ** 0.6 * (1 - 0.6 * f) }); }
    /* 尾巴后头甩开的两股旋风 */for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) L.push({ p: Array.from({ length: 46 }, (_, m) => { const f = m / 45; return ax(xt + 2 * HL - 0.15 + 2.4 * f, 0.045 + 0.16 * f ** 0.8 + 0.018 * j * f, -f * 11 + q_ * 30 + i * 3.14 + j * 0.10); }), w: 0.006, k: 0.34 * kk, fade: (f: number) => Math.sin(Math.min(1, f * 1.1 + 0.03) * 3.1) });
    const M = near(b, L as any).map((l: any) => ({ ...l, p: l.p.map((v: V3) => { const e = b.see(v); return [e[0], e[1], 0]; }), w: l.w * Math.min(3.5, b.see(l.p[Math.floor(l.p.length / 2)])[2]) })); if (M.length) b.glass(() => b.web(M, { a: [0.42, 0.86, 0.80], b: [0.62, 1, 0.94], w: [0.95, 1, 1], over: true })); }
  // 命中：什么动静都没有，就一个针眼
  if (s > PIN && s < BLAST) { const q = b.see([C[0], C[1], H(C[0] + 0.03, C[1])]); b.star(q[0], q[1], 0.05 + 0.10 * suck + 0.24 * hit(s, PIN, 14), 0.8 + 1.4 * hit(s, PIN, 10), [0.8, 1, 0.95]); }
  if (a > 0 && a < 0.85) b.main.push(clouds(b, { z: [0.02, 1.5], at: [C[0], C[1]], wind: 0, twist: 0, hole: 9, wisp: true, axis: [0, 0, 1], puffs: [[[C[0], C[1], 0.22 + 0.5 * a], 0.10 + 3.3 * (1 - Math.exp(-2.9 * a)), 0.30 + 0.95 * a, 0.30 * (1 - sm(a, 0.06, 0.62))], [[C[0], C[1], 0.55 + 0.9 * a], 0.05 + 1.9 * (1 - Math.exp(-3.4 * a)), 0.22 + 0.60 * a, 0.17 * (1 - sm(a, 0.04, 0.48))]], sun: [1.45, 1.60, 1.55], shade: [0.05, 0.19, 0.21], k: 1 }) as any);
  if (a > 0) { b.wave(a / 0.75, 3.6, { k: 0.08, push: 0.12, at: b.see([C[0], C[1], 0.1]).slice(0, 2) as any }); b.bits({ n: 170, age: a, life: 1.1, at: [C[0], C[1], 0.1], v: [1.5, 8], dir: [0, 0, 0.8], cone: 1, grav: 0.2, drag: 2, size: [0.003, 0.011], long: 3, br: 1.3, tw: 0.4, seed: 8, over: true, c: [[1, 1, 1], [0.6, 1, 0.9], [0.4, 0.9, 0.8]] } as any); }
  // 被抽走的空气：一丝丝贴着页面往针眼里旋
  if (suck > 0.02 && s < BLAST) { const L: any[] = []; for (let i = 0; i < 64; i++) { const h = (j: number) => hash(i, 400 + j), u = ((s - SUCK) * (0.9 + 0.7 * h(1)) + h(2)) % 1, R0 = 0.7 + 2.1 * h(3), A0 = h(4) * 6.283, pt = (f: number): V3 => { const g = cl(f), r = R0 * (1 - g) ** 1.25 + 0.02, an = A0 - 4.6 * g ** 1.6, x = C[0] + Math.cos(an) * r, y = C[1] + Math.sin(an) * r; return [x, y, H(x, y) + 0.05]; }; L.push({ p: Array.from({ length: 14 }, (_, j) => b.see(pt(u - 0.20 * (1 - j / 13)))).map((q) => [q[0], q[1], 0]), w: 0.006 + 0.006 * h(5), k: 0.5 * suck * Math.sin(u * 3.14), fade: (f: number) => f }); } b.web(L, { a: [0.30, 0.80, 0.72], b: [0.62, 1, 0.92], w: [0.95, 1, 1], over: true }); }
  // 十根羽毛：左一荡右一荡地飘下来，落哪儿算哪儿，横的竖的歪的都有；两根叠在一块儿，一根挂在框边上，一根搭在底栏上。最后那根自己慢悠悠地来
  if (s > FALL) { const L: any[] = [];
    /* 落在哪儿 x y、最后朝哪儿、多大、哪会儿到、翘起来多少 */
    const BED: [number, number, number, number, number, number, number][] = [[-0.92, 1.02, 1.95, 0.150, 5.55, 0.22, -0.30], [0.86, 0.34, -1.05, 0.172, 5.95, -0.40, 0.18], [-0.38, -0.42, 2.72, 0.128, 5.25, 0.15, 0.42], [0.42, -1.02, 0.62, 0.180, 5.75, 0.36, 0.12], [0.62, -1.17, -2.25, 0.140, 6.10, -0.16, -0.34], [-1.02, -1.42, -0.42, 0.165, 6.35, 0.30, 0.26], [-0.22, -1.86, 1.28, 0.156, 5.45, -0.24, 0.20], [1.05, -2.02, 2.35, 0.132, 6.55, 0.44, -0.14], [-0.72, -2.30, -1.62, 0.170, 6.20, 0.12, 0.38], [0.30, -0.14, 1.72, 0.176, 7.55, 0.26, -0.22]];
    BED.forEach(([x, y, th, z, t1, tx, ty], i) => { const r = (j: number) => hash(i, 50 + j), last = i === 9, t0 = last ? FALL + 1.05 : FALL + 0.30 * r(0), a = s - t0; if (a <= 0) return; const T = t1 - t0, u = Math.min(1, a / T), n = last ? 2.5 : 1.5 + Math.round(r(1) * 2) * 0.5, sd = r(2) < 0.5 ? -1 : 1, ph = u * n * 6.2832, amp = (last ? 0.52 : 0.26 + 0.30 * r(3)) * (1 - u) ** 0.55, sw = Math.sin(ph) * sd, y0 = 2.9 + 0.9 * r(4), x0 = x + (r(6) - 0.5) * 1.3;
      /* 荡到两头的时候停一停、微微抬起来，从中间滑过去的时候掉得快 */
      const fall = u - Math.sin(ph * 2) / (n * 4 * 3.1416) * 0.75 * (1 - u), land = sm(u, 0.80, 1), rest = s - t1, rock = rest > 0 ? Math.exp(-rest * 3.2) * Math.sin(rest * 9) : 0, sl = rest > 0 ? 0.045 * (1 - Math.exp(-rest * 4)) : 0, spin = (1 - land) * ((r(7) - 0.5) * 2.6 * (1 - u) + 0.55 * Math.cos(ph) * sd), bank = (1 - land) * 0.95 * Math.cos(ph) * sd;
      L.push({ id: 'feather', at: [mx(x0, x, sm(u, 0, 0.95)) + amp * sw + sl * Math.sin(-th) * sd, mx(y0, y, fall) + sl * Math.cos(th) * sd, mx((last ? 1.25 : 0.35 + 0.95 * r(5)), 0.040 + 0.012 * (i % 3), sm(u, 0.25, 1)) + 0.05 * (1 - land) * Math.abs(Math.cos(ph))], size: z * (last ? 1.05 : 1), rot: [tx * (0.55 + 0.45 * land) + 0.75 * (1 - land) * Math.sin(ph + 0.6) + 0.12 * rock, ty + bank + 0.10 * rock, th + spin + 0.05 * rock], ...plume('wind', i, 0.72), k: Math.min(1, a * 4), seed: i }); });
    /* 小绒毛：一直没落地，还在飘 */
    for (let i = 0; i < 13; i++) { const r = (j: number) => hash(i, 90 + j), a = s - FALL - 0.5 * r(0); if (a <= 0) continue; const y = 3.1 - a * (0.55 + 0.50 * r(1)) - 0.9 * r(2) * Math.min(1, a), t = a * (1.1 + 0.8 * r(3)) + r(4) * 6.28; if (y < -b.down - 0.2) continue; L.push({ id: 'feather', at: [mx(-1.25, 1.25, r(5)) + 0.26 * Math.sin(t), y + 0.05 * Math.cos(t * 2), 0.25 + 1.1 * r(6)], size: 0.036 + 0.030 * r(7), rot: [0.9 * Math.sin(t * 0.9), 0.9 * Math.cos(t), r(8) * 6.28 + 0.8 * Math.sin(t)], ...plume('wind', i * 3 + (i % 4 ? 0 : 2), 0.78), k: 0.95 * Math.min(1, a * 3), seed: 20 + i }); }
    b.solids(L.sort((p, q) => p.at[2] - q.at[2]), { sun: [-0.6, 1.4, 3], key: [1, 1.08, 1.06], shadow: [0.05, -0.05, 0.5] } as any); }
  b.post.bloom = 0.62; b.post.dim = 1; b.lens.blur = 0.030 * sm(dive, 0.1, 0.5) * (1 - sm(dive, 0.95, 1)) + 0.05 * hit(s, BLAST, 9); b.post.chroma = 0.006 * hit(s, BLAST, 5); void glint; void blow;
}
