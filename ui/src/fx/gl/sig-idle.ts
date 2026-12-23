// 专属大招那几位平时的样子：安安静静待在卡上，但一眼就知道是谁。
// 都很省：没有整屏的大画面，几条线、几撮毛、几颗点。
import { back, inn, io, mod, out, TAU } from '../kit';
import { cutOf } from '../cut';
import { sigOf, type Sig } from '../sig';
import { flash, tree } from './arcs';
import type { Cast } from './direct';
import { downy, foxTails } from './fur';
import { bloom, hum } from './sig-c';
import { clamp, hump, seg, turn, type Line, type Scene, type Tuft, type V3 } from './scene';
import { armName, rest, type Arm } from './wield';

type Idle = (b: Scene, x: Cast, o: { k: number; /** 长出来几成 */ g: number; /** 兵器露出来几成（正挥着的时候先收起来） */ arm: number }) => void;
/** 这一格的四条边在哪儿 */
const box = (b: Scene) => ({ l: -b.cx / b.R, r: (b.w - b.cx) / b.R, t: b.up, d: -b.down });
/** 每隔 every 秒来一次：第几次、过了几秒 */
const every = (b: Scene, s: number, off = 0): [number, number] => { const x = b.t / s + b.seed * 7 + off, n = Math.floor(x); return [n, (x - n) * s]; };
const hold = (b: Scene, x: Cast, k: number, at: V3 = [0, 0, 0.1], z = b.w > b.h * 1.8 ? 1.14 : 0.98) => { if (k > 0.01 && (x.arm?.id || x.arm?.kind)) rest(b, x.arm as Arm, k, at, z); };
const GOLD: V3 = [1, 0.62, 0.16], PALE: V3 = [1, 0.95, 0.78], METAL: V3 = [1, 1.04, 1.12], DARK: V3 = [0.05, 0.07, 0.12];

/** 合闸：狐狸尾巴在身后慢慢晃；静电隔一会儿在卡的两个角之间跳一下 */
const circuit: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), L: Line[] = [], small = b.R < 60, wide = b.w > b.h * 1.8;
  if (x.beast === 'ninetail') foxTails(b, { at: [0, wide ? -0.5 : -0.58, -0.15], size: wide ? 1.35 : 1.6, q: g, k: k * (0.45 + 0.55 * arm), lit: 1.06, rim: 0.24, fine: small ? 0.3 : 0.55, n: 9 });
  else hold(b, x, arm * k);
  // 角到角：贴着边走，一下就没了
  const m = 0.1, C: V3[] = [[q.l + m, q.t - m, 0], [q.r - m, q.t - m, 0], [q.r - m, q.d + m, 0], [q.l + m, q.d + m, 0]];
  for (let j = 0; j < 2; j++) { const [n, s] = every(b, 2.7, j * 0.43), i = Math.floor(b.r(n % 997, 31 + j) * 4), a = C[i], c = C[(i + 1) % 4], far = Math.hypot(a[0] - c[0], a[1] - c[1]), e: V3 = far > 2.6 ? [a[0] + ((c[0] - a[0]) * 2.6) / far, a[1] + ((c[1] - a[1]) * 2.6) / far, 0] : c, v = flash(s, n % 5); if (v > 0.04) L.push(...tree(b, a, e, (n * 7 + j * 90) % 4096, { g: s / 0.05, k: v, fork: 3, w: 0.028, amp: 0.1 })); }
  // 发卡那儿也噼啪一下
  { const [n, s] = every(b, 1.9, 0.2), v = flash(s, n % 5); if (v > 0.05) for (let i = 0; i < 3; i++) { const a = b.r((n * 3 + i) % 997, 33) * TAU; L.push(...tree(b, [0.24, 0.42, 0.1], [0.24 + Math.cos(a) * 0.24, 0.42 + Math.sin(a) * 0.24, 0.1], (n * 11 + i) % 4096, { g: s / 0.03, k: v * 0.8, fork: 2, w: 0.022 })); } }
  b.web(L, { k, a: GOLD, b: GOLD, w: PALE, over: true });
};
/** 睁眼：一颗米粒大的恒星，冷白的，亮一会儿暗一会儿；锏静静立着，偶尔落一根绒羽 */
const gaze: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), w = 0.5 + 0.5 * Math.sin(b.t * 0.55), hot = 0.25 + 0.75 * w * w, sx = clamp(0.52, q.l + 0.2, q.r - 0.2), sy = clamp(0.62, q.d + 0.2, q.t - 0.2), z = Math.max(0.028, 2.2 / b.R);
  hold(b, x, arm * k * g);
  b.glow(sx, sy, z * 16, 0.10 * hot * k).glow(sx, sy, z * 5, 0.5 * hot * k).star(sx, sy, z * 7, 1.1 * hot * k, [0.95, 0.975, 1]).glow(sx, sy, z * 1.9, 1.6 * (0.45 + 0.55 * hot) * k, [1, 1, 1]);
  const [n, s] = every(b, 7.5); if (s < 4.6) downy(b, 1, s, { from: [(b.r(n % 997, 34) - 0.5) * 1.4, Math.min(1.1, q.t + 0.1), 0.2], wide: 0.1, size: 0.3, fall: 0.5, k: k * hump(s, 0, 0.6, 4.6), c: [0.93, 0.955, 1], rim: 0.1, seed: n % 97 });
};
/** 水位：卡底有一汪水，水面自己慢慢晃，底下冒几个泡 */
const tide: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), t = b.t, H = q.t - q.d, y0 = q.d + H * (b.w > b.h * 1.8 ? 0.26 : b.w > b.h ? 0.47 : 0.2) * out(g), N = 26, tilt = 0.035 * H * Math.sin(t * 0.5);
  hold(b, x, arm * k * g, [0, 0.08, 0]);
  const at = (f: number, dy: number, i: number): V3 => { const u = f * 2 - 1, X = q.l - 0.2 + (q.r - q.l + 0.4) * f; return [X, y0 + dy + u * tilt + 0.028 * Math.sin(X * 3.4 + t * 1.3 + i * 1.7) + 0.016 * Math.sin(X * 7 - t * 1.9 + i), 0.02 * i]; }, row = (dy: number, i: number) => Array.from({ length: N }, (_, j) => at(j / (N - 1), dy, i));
  const d = Math.max(0.12, y0 - q.d), deep = row(-d * 0.52, 0); // 水：越深越暗，里面有几道晃动的光
  b.band(deep, { wide: () => d * 0.62, mat: 13, k: 0.62 * k, a: [0.10, 0.40, 0.66], b: [0.02, 0.10, 0.24], w: [0.5, 0.85, 1], len: 0.15, seed: 4 });
  const L: Line[] = [{ p: row(0, 0), k: 1.25, w: 0.042 }]; for (let i = 1; i < 5; i++) { const u = 0.1 + 0.8 * mod(b.r(i, 41) + t * 0.018 * (i % 2 ? 1 : -1)), wd = 0.16 + 0.1 * b.r(i, 42), y = -d * (0.12 + 0.17 * i); L.push({ p: Array.from({ length: 12 }, (_, j) => at(u + wd * (j / 11 - 0.5), y + 0.03 * Math.sin(j * 0.9 + t * 1.4 + i), i)), k: 0.24 - 0.03 * i, w: 0.024, fade: (f) => Math.sin(f * Math.PI) }); }
  b.web(L, { k, len: 2 });
  b.bits({ n: 26, way: 'fall', at: [(q.l + q.r) / 2, (q.d + y0) / 2, 0], box: [(q.r - q.l) / 2, d / 2, 0.2], dir: [0.05, 1, 0], v: [0.05, 0.22], spr: 'bubble', size: [0.014, 0.05], br: 0.9 * k, w: 0.1, freq: 2 });
};
/** 一角窗花：主枝往里长，两边分小枝，小枝上再分一层 */
function frost(b: Scene, at: V3, a0: number, z: number, g: number, id: number, thaw: (x: number, y: number) => number): Line[] {
  const L: Line[] = [], arm_ = (p: V3, a: number, l: number, k: number, lv: number, id2: number) => {
    if (l < 0.035) return; const n = 9, P: V3[] = []; for (let i = 0; i <= n; i++) { const f = i / n; P.push([p[0] + Math.cos(a) * l * f, p[1] + Math.sin(a) * l * f, 0]); }
    const m = P[n >> 1], v = k * thaw(m[0], m[1]); if (v > 0.03) L.push({ p: P, k: v, w: lv ? 0.02 : 0.028, fade: (f) => 1 - 0.65 * f });
    if (lv < 2) for (let i = 1; i < (lv ? 4 : 7); i++) { const f = i / (lv ? 4.4 : 7.4), c = P[Math.min(n, Math.round(f * n))]; for (const s of [-1, 1]) arm_(c, a + s * 1.047, l * (lv ? 0.3 : 0.42) * (1 - f * 0.75) * (0.7 + 0.5 * b.r(id2 * 9 + i * 2 + s, 35)), k * 0.72, lv + 1, id2 * 3 + i); }
  };
  for (let i = -1; i <= 1; i++) arm_(at, a0 + i * 0.56, z * (i ? 0.72 : 1) * g * (0.85 + 0.3 * b.r(id + i + 1, 36)), i ? 0.75 : 1, 0, id * 5 + i + 2); return L;
}
/** 锁相：角上结着窗花，会呼吸；手指按过的地方化开，过一会儿又长回来 */
const lattice: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), z = Math.min(1.25, Math.min(q.r - q.l, q.t - q.d) * 0.62), br = 0.86 + 0.14 * Math.sin(b.t * 0.35), thaw = (X: number, Y: number) => { let v = 1; for (const p of b.touch) v = Math.min(v, 1 - (1 - io(clamp((p.s - 0.25) / 0.85))) * clamp(1.5 - Math.hypot(X - p.x, Y - p.y) / 0.42)); return v; };
  hold(b, x, arm * k * g);
  const L = [...frost(b, [q.l - 0.02, q.t + 0.02, 0], -0.79, z, out(g) * br, 3, thaw), ...frost(b, [q.r + 0.02, q.d - 0.02, 0], 2.36, z * 0.92, out(clamp(g * 1.2 - 0.2)) * (1.86 - br), 11, thaw)];
  b.web(L, { k: 0.8 * k, len: 1.6 });
  b.bits({ n: 34, way: 'fall', at: [(q.l + q.r) / 2, (q.t + q.d) / 2, 0], box: [(q.r - q.l) / 2, (q.t - q.d) / 2, 0.4], dir: [0.15, -1, 0], v: [0.05, 0.16], spr: 'snow', size: [0.02, 0.055], br: 0.9 * k, tw: 0.7 });
};
/** 连锁：几粒火种像萤火虫一样飘着，各亮各的；离得近了会互相点着 */
const chainfire: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), n = 7, W = q.r - q.l, H = q.t - q.d, P: { p: V3; v: number }[] = [];
  hold(b, x, arm * k * g);
  const [turn_, s] = every(b, 5.2); // 每五秒从第一粒开始，一粒点一粒
  for (let i = 0; i < n; i++) { const j = b.r(i, 37), a = b.t * (0.16 + 0.1 * j) + j * 40, p: V3 = [q.l + W * (0.12 + 0.76 * (0.5 + 0.5 * Math.sin(a * 1.1 + i * 2.1))), q.d + H * (0.14 + 0.72 * (0.5 + 0.5 * Math.sin(a * 0.83 + i * 1.3))), 0.2]; P.push({ p, v: 0.35 + 0.35 * Math.sin(b.t * (1 + j) + i * 2) ** 2 + 1.3 * Math.exp(-Math.abs(s - 0.5 - i * 0.22) * (s < 0.5 + i * 0.22 ? 30 : 5)) }); }
  for (const { p, v } of P) b.glow(p[0], p[1], 0.17, 0.5 * v * k * g, [1, 0.42, 0.12]).glow(p[0], p[1], 0.05, 1.5 * v * k * g, [1, 0.86, 0.6]);
  const L: Line[] = []; for (let i = 1; i < n; i++) { const e = s - 0.28 - i * 0.22; if (e > 0 && e < 0.3) L.push({ p: [P[i - 1].p, P[i].p], k: 1.1 * Math.exp(-e * 12), w: 0.03, fade: (f) => (f < e / 0.12 ? 0.3 + f : 0) }); } void turn_;
  b.web(L, { k: k * g, a: [1, 0.42, 0.12], b: [1, 0.3, 0.08], w: [1, 0.86, 0.6], over: true });
  b.bits({ n: 40, life: 2.4, box: [W / 2, H / 2, 0.3], at: [(q.l + q.r) / 2, (q.t + q.d) / 2, 0], v: [0.04, 0.24], grav: -0.25, turb: 0.3, size: [0.005, 0.016], br: 1.2 * k * g, tw: 0.8, spr: 'ember', c: [[1, 0.86, 0.6], [1, 0.42, 0.12], [1, 0.2, 0.05]] });
};
/** 半径怎么随角度变：钥匙、齿轮、棒棒糖，外加一颗圆珠子 */
const FORMS: ((a: number) => [number, number])[] = [
  (a) => [Math.cos(a) * 0.5, Math.sin(a) * 0.5],
  (a) => { const c = Math.sin(a), s = Math.cos(a), sh = Math.max(0, -c), n = s * s < 0.075 && c < 0; return n ? [s * 0.36, -1 + 0.08 * Math.abs(s)] : c < 0 && s * s < 0.24 ? [Math.sign(s) * (0.1 + (sh > 0.93 && s > 0 ? 0.24 : 0)), 0.1 - 1.05 * clamp((sh - 0.86) / 0.105)] : [s * 0.42, 0.52 + c * 0.42]; },
  (a) => { const r = 0.62 + 0.16 * clamp(Math.sin(a * 8) * 4 + 0.5, 0, 1); return [Math.cos(a) * r, Math.sin(a) * r]; },
  (a) => { const c = Math.sin(a), s = Math.cos(a); return c < 0 && s * s < 0.03 ? [Math.sign(s) * 0.055, -0.1 - 0.9 * clamp((-c - 0.985) / 0.013)] : [s * 0.5, 0.4 + c * 0.5]; },
];
/** 组装：一小块液态金属，闲着没事变来变去 */
const forge: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), wide = b.w > b.h * 1.8, z = wide ? 0.36 : 0.36, cx = wide ? q.l + 1.2 : clamp(-0.72, q.l + 0.42, 0), cy = clamp(0.72, q.d + 0.5, q.t - 0.46), [n, s] = every(b, 4.2), A = FORMS[n % 4], B = FORMS[(n + 1) % 4], e = io(seg(s, 2.7, 3.9)), wob = Math.sin(e * Math.PI), P: V3[] = [], N = 96, m = turn(0, 0.55 * Math.sin(b.t * 0.7), 0.16 * Math.sin(b.t * 0.5));
  hold(b, x, arm * k * g, [0.06, -0.06, 0]);
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (i / N) * TAU, u = A(a), v = B(a), r = 1 + wob * 0.14 * Math.sin(a * 3 + b.t * 7), X = (u[0] + (v[0] - u[0]) * e) * r * z, Y = (u[1] + (v[1] - u[1]) * e) * r * z; P.push([cx + m[0] * X + m[3] * Y, cy + m[1] * X + m[4] * Y + 0.03 * Math.sin(b.t * 1.2), 0.2]); }
  b.band(P, { wide: () => z * (0.14 + 0.05 * wob), mat: 13, k: k * g, a: METAL, b: DARK, w: [1, 1, 1], len: 1.6, over: true });
  b.web([{ p: P.map((p): V3 => [p[0] - z * 0.035, p[1] + z * 0.045, 0.22]), k: 0.9, w: 0.022, fade: (f) => 0.35 + 0.65 * Math.sin(f * TAU * 2 + b.t * 1.3) ** 4 }], { k: k * g, a: METAL, b: METAL, w: [1, 1, 1], over: true });
  const i = Math.floor(mod(b.t * 0.33 + b.seed) * N), h = P[i]; b.star(h[0], h[1], 0.09, 1.2 * k * g, [1, 1, 1]);
  // 掉下来又被吸回去的两滴
  for (let j = 0; j < 2; j++) { const a = b.t * (0.9 + j * 0.3) + j * 3, r = z * (1.25 + 0.15 * Math.sin(b.t + j)); b.glow(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5, 0.035, 0.9 * k * g, METAL); }
};
/** 踩点：卡底一条应力线，一拍一拍地亮 */
const stomp: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), BEAT = 0.92, [n, s] = every(b, BEAT), hard = n % 4 === 0 ? 1 : 0.55, e = hard * Math.exp(-s * 4.6), y = q.d + (q.t - q.d) * (b.w > b.h && b.w < b.h * 1.8 ? 0.46 : 0.13), W = q.r - q.l, at = (f: number): V3 => [q.l + W * f, y + hum(f, b.t, 0.5 + 2 * e) * 0.9, 0.1], jump = 0.05 * hard * Math.max(0, Math.sin(clamp(s / 0.26) * Math.PI));
  hold(b, x, arm * k * g, [0, 0.06 + jump, 0]);
  const L: Line[] = [{ p: Array.from({ length: 60 }, (_, i) => at(i / 59)), k: 0.35 + 1.3 * e, w: 0.045, fade: (f) => Math.sin(clamp(f) * Math.PI) ** 0.4 * (0.5 + 1.6 * Math.exp(-(((f - 0.5) * 2 - 0) ** 2) * 40 * (1 - clamp(s * 2)) - Math.abs(Math.abs(f - 0.5) * 2 - s * 1.5) * 8) * hard) }];
  b.web(L, { k: k * g, a: [1, 0.72, 0.26], b: [0.9, 0.5, 0.14], w: [1, 0.9, 0.66], over: true });
  b.bits({ n: 60, age: s, life: 0.8, at: [(q.l + q.r) / 2, y, 0.1], box: [W * 0.42, 0.01, 0.1], dir: [0, 1, 0.1], cone: 0.4, v: [0.3, 1.5 * hard], drag: 1.6, grav: 2.4, solid: true, spr: 'shard', size: [0.01, 0.034], br: 0.9 * k * g, seed: n % 31 });
};
/** 真空：平时几乎没有风。隔一会儿来一阵，带着一两根白羽毛横着过去，又停了 */
const vacuum: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), [n, s] = every(b, 5.6), W = q.r - q.l, H = q.t - q.d, L: Line[] = [];
  hold(b, x, arm * k * g, [0, 0, 0.1]);
  for (let i = 0; i < 7; i++) { const e = (s - 0.25 - i * 0.09) / 1.3; if (e <= 0 || e >= 1) continue; const y = q.t - H * (0.12 + 0.78 * b.r((n * 7 + i) % 997, 38)), bow = 0.16 * (b.r(i + n, 39) - 0.5) * H, u1 = e * 1.5, u0 = u1 - 0.42, P: V3[] = []; for (let j = 0; j <= 16; j++) { const f = u0 + (u1 - u0) * (j / 16); P.push([q.l + W * f, y + bow * Math.sin(clamp(f) * Math.PI) + 0.03 * Math.sin(f * 9 + i), 0.1]); } L.push({ p: P, k: 0.8 * Math.sin(e * Math.PI), w: 0.024, fade: (f) => f * (2 - f) * clamp((1 - f) * 8 + 0.2) }); }
  b.web(L, { k: k * g, w: [0.92, 1, 0.97], len: 1.5 });
  const T: Tuft[] = []; for (let i = 0; i < 2; i++) { const e = (s - 0.35 - i * 0.24) / 2.1; if (e <= 0 || e >= 1) continue; const f = out(e) * 1.15, r = b.r((n * 5 + i) % 997, 40), tw = s * 3.4 + i * 2; T.push({ at: [q.l + W * f, q.t - H * (0.25 + 0.4 * r) - 0.16 * H * e + 0.07 * Math.sin(tw), 0.3], ang: 0.3 + 0.6 * Math.sin(tw), long: 0.36, wide: 0.075, tip: 1, lit: 1.02, c: [0.965, 0.975, 0.985], k: k * g * clamp((1 - e) * 4), rim: 0.12, bend: 0.5, seed: i * 2.3 + (n % 41) }); }
  b.tufts(T, { kind: 1, over: true });
};
/** 疯长：卡边上攀着一根藤，每翻开 TA 一次就多一片叶子，叶子满了开花 */
const overgrow: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), t = b.t, m = 0.09, W = q.r - q.l - 2 * m, H = q.t - q.d - 2 * m, far = Math.min(H + W * 0.92, 5.4), many = 4 + (x.leaf || 0), MAX = Math.floor(far / 0.17), leaves = Math.min(many, MAX), len = Math.min(far, (leaves + 1.5) * 0.17) * out(g), on = (s: number): V3 => { const w = 0.032 * Math.sin(s * 8.5) + 0.012 * Math.sin(t * 0.9 + s * 2), R = 0.14; if (s < H - R) return [q.l + m + w, q.d + m + s, 0]; const u = s - (H - R); if (u < R * 1.57) { const a = u / R; return [q.l + m + R - Math.cos(a) * R + w * 0.6, q.t - m - R + Math.sin(a) * R, 0]; } return [q.l + m + R + (u - R * 1.57), q.t - m + w, 0]; };
  hold(b, x, arm * k * g);
  if (len < 0.1) return; const N = Math.max(8, Math.round(len * 12)), GREEN: V3 = [0.26, 0.72, 0.26], LIME: V3 = [0.56, 0.9, 0.32], T: Tuft[] = [];
  b.band(Array.from({ length: N + 1 }, (_, i) => on((i / N) * len)), { wide: (f) => 0.034 * (1 - 0.6 * f), mat: 6, k, a: GREEN, b: LIME, w: [0.9, 1, 0.7], seed: 5, over: true });
  for (let i = 0; i < leaves; i++) { const s = 0.12 + i * 0.17; if (s > len) break; const a = on(s), c = on(s + 0.05), dir = Math.atan2(c[1] - a[1], c[0] - a[0]), sd = i % 2 ? 1 : -1, e = back(clamp((len - s) * 5)), z = (0.17 + 0.07 * b.r(i, 107)) * (1 - 0.3 * (i / MAX)) * e, r = b.r(i, 108); T.push({ at: a, ang: dir + sd * (0.95 + 0.16 * Math.sin(t * 1.3 + i)), long: z, wide: z * 0.46, lit: 0.9 + 0.3 * b.r(i, 109), c: [0.26 + 0.3 * r, 0.72 + 0.18 * r, 0.26 + 0.06 * r], rim: 0.12, bend: 0.4 * sd, seed: i * 0.7, k }); }
  b.tufts(T, { kind: 2, over: true });
  // 叶子长满了：多出来的换成花
  for (let i = 0; i < Math.min(5, Math.floor((many - MAX) / 2)); i++) { const p = on(far * (0.2 + 0.17 * i)); bloom(b, [p[0], p[1], 0.05], 0.13, out(g), k, { seed: i, c: i % 2 ? [1, 0.74, 0.84] : [1, 0.95, 0.82], over: true }); }
};
/** 黑剑：卡角偶尔被划开一道小口，剑尖从里面探出来看一眼，又收回去，口子合上 */
const rift: Idle = (b, x, { k, g, arm }) => {
  const q = box(b), [n, s] = every(b, 6.4), side = n % 2 ? 1 : -1, X = side > 0 ? q.r - 0.42 : q.l + 0.42, Y = (n % 3 ? q.t - 0.5 : q.d + 0.6), an = side > 0 ? 2.25 : 0.9, o = Math.max(0, back(seg(s, 0.5, 0.72))) * (1 - inn(seg(s, 2.7, 2.95))), L = 0.46, poke = io(seg(s, 0.95, 1.3)) * (1 - io(seg(s, 2.05, 2.5)));
  hold(b, x, arm * k * g * (1 - io(seg(s, 0.15, 0.45)) * (1 - io(seg(s, 2.75, 3.3))))); // 剑只有一把：钻进洞里的时候，原来的地方就空着
  if (o < 0.02 || k < 0.02) { if (s > 2.9 && s < 3.4) b.star(X, Y, 0.2, 1.4 * k * Math.exp(-(s - 2.9) * 9)); return; }
  const c = Math.cos(an), d = Math.sin(an), rim = (sg: number): V3[] => Array.from({ length: 13 }, (_, i) => { const f = i / 12, w = Math.sin(f * Math.PI) ** 0.8 * 0.085 * o * sg, l = (f - 0.5) * 2 * L * Math.min(1, o + 0.2); return [X + c * l - d * w, Y + d * l + c * w, 0.12]; });
  // 缝里是黑的：一条黑带子垫底，两边一线冷光
  b.band(Array.from({ length: 13 }, (_, i) => { const l = (i / 12 - 0.5) * 2 * L * Math.min(1, o + 0.2); return [X + c * l, Y + d * l, 0.1] as V3; }), { wide: (f) => Math.sin(f * Math.PI) ** 0.8 * 0.115 * o, mat: 13, k: 1, a: [0.012, 0.008, 0.03], b: [0.004, 0.002, 0.012], w: [0.1, 0.06, 0.2], len: 0, over: true });
  // 剑从缝里朝卡中间钻出来，只露出半截
  if (poke > 0.02) { const z = 0.5, e = 0.74 * poke, dx = -d * side, dy = c * side; b.prop(armName(x.arm!), { size: z, m: turn(0, 0.25 * Math.sin(s * 3), side > 0 ? an : an + Math.PI), at: [X + dx * z * (2 * e - 1), Y + dy * z * (2 * e - 1), 0.16], k, halo: 0.35, rim: 0.95, out: Math.min(0.999, e) }).bits({ n: 30, age: s - 0.95, life: 0.8, at: [X, Y, 0.2], v: [0.2, 1.6], drag: 3, size: [0.006, 0.018], long: 1.5, br: 1.6 * k, over: true }); }
  b.web([-1, 1].map((sg) => ({ p: rim(sg), k: (0.8 + 1.8 * Math.exp(-(s - 0.5) * 6)) * clamp(o), w: 0.03 })), { k, over: true });
  b.bits({ n: 60, way: 'gather', at: [X, Y, 0.1], life: 0.9, r: [0.3, 0.8], w: 1.6, drag: 2, size: [0.006, 0.018], long: 1.6, br: 1.3 * o * k, fin: 0.3, fout: 0.1 });
};

const LOOK: Record<Sig, Idle> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow };
/** 这张卡有没有自己的平时样子 */
export const idleOf = (x: Cast): Idle | null => { const s = sigOf(x); return s ? LOOK[s] : x.arm?.id && cutOf(x, x.main)?.gap === 0.1 && x.main === 'void' ? rift : null; };
