// 主角：星座、星兽、翅膀、龙。
import { BEAST } from '../figures';
import { out, TAU } from '../kit';
import { skyOf } from '../stars';
import { bush, plume } from './arcs';
import { foxTails } from './fur';
import { clamp, mixC, seg, turn, type Line, type Scene, type V3 } from './scene';

/* ---------- 星座：一颗颗亮起来，光顺着连线跑 ---------- */
export function sky(b: Scene, id: string, r: number, q: number, k: number, at: V3 = [0, 0, 0]) {
  const s = skyOf(id);
  if (!s || q <= 0 || k <= 0) return;
  const P = s.stars.map((p) => [at[0] + p.x * r, at[1] - p.y * r, at[2]] as V3);
  s.lines.forEach((l, j) => {
    const v = out(seg(q, (j / s.lines.length) * 0.4, 0.55 + (j / s.lines.length) * 0.45)) * (l.length - 1);
    for (let i = 1; i < l.length && v > i - 1; i++) { const f = clamp(v - i + 1), a = P[l[i - 1]], c = P[l[i]]; b.band([a, [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2]]], { wide: () => 0.05 * r, mat: 5, k: 0.75 * k, len: 0.5 }); }
  });
  P.forEach(([x, y], i) => { const m = s.stars[i].m, on = out(seg(q, 0.1 + (i / P.length) * 0.6, 0.3 + (i / P.length) * 0.7)), tw = 0.75 + 0.25 * Math.sin(b.t * (1.4 + b.r(i, 51) * 2) + i * 3), z = (0.05 + m * 0.014) * r; if (on <= 0) return; b.glow(x, y, z * 2.4 * on, k * tw * 0.9).star(x, y, z * 1.9 * on, k * tw * (1 + m * 0.12)); });
}
/* ---------- 星兽：半透明的灵体，身上有光在流 ---------- */
export function beast(b: Scene, kind: string, size: number, q: number, k: number, at: V3 = [0, 0, 0]) {
  if (q <= 0 || k <= 0) return;
  const t = b.t, id = kind === 'ninetail' ? 'fox' : kind;
  // 九尾：不画狐狸的轮廓，只在主人身后展开九条毛茸茸的真尾巴
  if (kind === 'ninetail') { foxTails(b, { at: [at[0], at[1] - size * 0.62, at[2] - 0.12], size: size * 1.62, q, k: Math.min(1, k), lit: 1.06, rim: 0.24 + b.core * 0.2, fine: b.full ? 0.9 : b.R < 60 ? 0.3 : 0.55 }); return; }
  if (kind === 'skunk') tails(b, 3, size, q, k, [at[0] + size * 0.46, at[1] - size * 0.24, at[2] - 0.12], [1.2, 1.52]);
  if (kind === 'griffin' || kind === 'wing') wings(b, size * 1.15, out(q), k, [at[0], at[1] + size * 0.08, at[2] - 0.15]);
  if (kind === 'snake' || kind === 'dragon') { serpent(b, size, q, k, kind === 'dragon', at); return; }
  if (!BEAST[id]) return;
  const m = turn(0, Math.sin(t * 0.6) * 0.3, 0), z = size * 0.98;
  b.bits({ n: 900, way: 'melt', thing: 'beast/' + id, life: 1.6, v: [0.05, 0.5], drag: 1.2, grav: -0.5, turb: 0.2, size: [0.006, 0.026], long: 0.5, m, at, fit: [z, z, 0, 0], br: 1.4 * k * q, tw: 0.4, seed: 15 });
  b.prop('beast/' + id, { size: z, m, at, k, spirit: true, dis: 1 - q, halo: 0.75 * q, em: 0.4 + b.core * 0.8 });
}
/** 一把尾巴：每条都是一缕缕光丝拢起来的，里面透着一点雾 */
export function tails(b: Scene, n: number, size: number, q: number, k: number, at: V3, fan: [number, number], o: { hair?: number; len?: number; curl?: number } = {}) {
  const L: Line[] = [], hair = o.hair ?? (b.R < 60 ? 4 : b.full ? 9 : 7), len = size * (o.len ?? (n > 5 ? 2 : 1.2));
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5, g = out(seg(q, f * 0.25, 0.7 + f * 0.25)); if (g <= 0.02) continue;
    const { spine, hairs } = plume(b, at, fan[0] + (fan[1] - fan[0]) * f, len * (0.84 + 0.12 * Math.sin(f * Math.PI) + (i % 2 ? 0.09 : 0)), i, { q: g, hair, curl: o.curl });
    b.band(spine, { wide: (u) => len * 0.115 * bush(u), mat: 11, k: 0.8 * k, len: 1.4, seed: i });
    L.push(...hairs);
  }
  b.web(L, { k });
}
/** 一对翅膀：一根根会翻光的羽毛 */
export function wings(b: Scene, r: number, open: number, k: number, at: V3 = [0, 0, 0], kind: 'light' | 'fire' | 'dark' = 'light') {
  const fire = kind === 'fire', dark = kind === 'dark';
  const flap = Math.sin(b.t * 2.4) * 0.1;
  for (const side of [-1, 1]) for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const f = i / 8, ang = (1.32 - f * 1.75 * open + flap * (1 - f)) , len = r * (1 - f * 0.5) * (0.35 + 0.65 * open) * (row ? 0.62 : 1), x0 = at[0] + side * r * (0.08 + f * 0.05), P: V3[] = [];
    for (let j = 0; j <= 8; j++) { const g = j / 8, a = ang + (1 - g) * 0.42 - 0.2; P.push([x0 + side * Math.cos(a) * len * g, at[1] + Math.sin(a) * len * g, at[2] + (row ? 0.05 : 0) - g * 0.2 * Math.abs(flap) * 4]); }
    b.band(P, { wide: (g) => r * 0.085 * Math.sin(Math.min(1, g * 0.94 + 0.06) ** 0.7 * Math.PI) ** 0.7, mat: fire ? 4 : dark ? 3 : 1, k: k * (0.95 - f * 0.25) * (row ? 0.8 : 1), a: fire ? mixC(b.A, b.B, f) : dark ? b.A : mixC(b.W, b.A, 0.3 + f * 0.5), b: fire ? b.B : b.W, len: 1.2, seed: i + row * 9 });
    if (!row) { const e = P[8]; b.glow(e[0], e[1], r * 0.16, k * (dark ? 0.3 : 0.55)); }
  }
}
/** 盘着往上游的龙 / 蛇 */
export function serpent(b: Scene, r: number, q: number, k: number, dragon: boolean, at: V3 = [0, 0, 0], turns = 1.9) {
  const n = 80, m = Math.max(4, Math.round(n * clamp(q))), t = b.t, P: V3[] = [];
  for (let i = 0; i < m; i++) { const f = i / n, a = f * TAU * turns - 0.6 + t * 0.55, rr = r * (0.88 - f * 0.3) * (1 + 0.07 * Math.sin(t * 1.8 + f * 12)); P.push([at[0] + Math.cos(a) * rr, at[1] - r * (1.02 - f * 2) + Math.sin(a) * rr * 0.3, at[2] + Math.sin(a) * rr * 0.75]); }
  const wd = (f: number) => r * (dragon ? 0.15 : 0.1) * Math.sin(Math.min(1, f * 0.86 + 0.1) ** 0.6 * 2.7) ** 0.8;
  // 转到后面去的暗一些，转到前面来的亮
  const back_ = P.map((p) => 0.4 + 0.6 * clamp(((p[2] - at[2]) / (r * 0.6)) * 0.5 + 0.5)), at_ = (f: number) => back_[Math.min(m - 1, Math.round(f * (m - 1)))];
  const segs: [number, number][] = []; let from = 0; for (let i = 1; i < m; i++) if ((P[i][2] > at[2]) !== (P[i - 1][2] > at[2]) || i === m - 1) { segs.push([from, i]); from = Math.max(0, i - 1); }
  segs.sort((x, y) => P[(x[0] + x[1]) >> 1][2] - P[(y[0] + y[1]) >> 1][2]);
  for (const [i0, i1] of segs) { const part = P.slice(i0, i1 + 1); if (part.length < 2) continue; const F = (g: number) => (i0 + g * (i1 - i0)) / (m - 1); b.band(part, { wide: (g) => wd(F(g)) * 2.4, mat: 0, k: 0.32 * k, fade: (g) => at_(F(g)) }); b.band(part, { wide: (g) => wd(F(g)), mat: 2, k: 1, fade: (g) => at_(F(g)) * k, len: ((i1 - i0) / n) * turns * 5.6 * 1.3 }); }
  const e = P[m - 1], d = P[Math.max(0, m - 4)], an = Math.atan2(e[1] - d[1], e[0] - d[0]), h = r * (dragon ? 0.3 : 0.2);
  b.prop('head/' + (dragon ? 'dragon' : 'snake'), { size: h, m: turn(0, 0, an), at: e, k, spirit: true, halo: 0.9 });
  b.bits({ n: 120, way: 'burst', at: e, life: 0.9, v: [0.2, 1.2], turb: 0.2, size: [0.01, 0.035], br: 1.6 * k, seed: 31 });
  if (dragon) for (const s of [-1, 1]) { const W: V3[] = Array.from({ length: 9 }, (_, i) => { const g = i / 8, a = an + s * (0.3 + g * 1.2) + Math.sin(t * 2.4 + g * 3) * 0.2 * g; return [e[0] + Math.cos(an) * h * 0.8 + Math.cos(a) * h * 1.7 * g, e[1] + Math.sin(an) * h * 0.8 + Math.sin(a) * h * 1.7 * g, e[2]]; }); b.band(W, { wide: (g) => h * 0.07 * (1 - g * 0.8), mat: 0, k: k * 0.9 }); }
}
