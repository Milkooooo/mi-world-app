// 羽毛和翅膀。两个人两身羽：一个飞羽只有根上一小节是白的，往外慢慢变成金，金的占大头，覆羽是白的；一个飞羽白、覆羽黑。
// 翅膀是真的有骨架的：肩、肘、腕、尖四个关节，羽毛一根根长在骨头上；能往上举、往前拢，拢过来的时候翅尖就到了镜头跟前。
import { back, TAU } from '../kit';
import { near, norm, point, quatOf } from './move';
import { clamp, type Scene, type Solid, type V3 } from './scene';

export type Dress = 'light' | 'wind';
/** 飞羽的根和尖、覆羽、边上那圈光、打在身上的光 */
export const DRESS: Record<Dress, { root: V3; tip?: V3; cover: V3; edge: V3; key: V3 }> = {
  light: { /* 根上白，身子是奶油香槟金，到尖上深一点 */ root: [0.96, 0.96, 0.98], tip: [1.06, 0.95, 0.67], cover: [0.90, 0.93, 1.0], edge: [0.75, 0.88, 1.1], key: [1.1, 1.14, 1.2] },
  wind: { root: [0.94, 1.0, 1.0], cover: [0.040, 0.050, 0.056], edge: [0.5, 0.95, 0.9], key: [1.04, 1.14, 1.12] },
};
const mul = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k], lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 单独一根飘着的：大的是飞羽，小的是覆羽。i 定它是哪一种 */
export const plume = (who: Dress, i: number, tone = 1): { mat: 'feather' | 'quill'; c: V3; tip?: V3; p?: number } => { const d = DRESS[who], cov = i % 3 === 2; if (who === 'light') tone *= 1.14; const mat = who === 'light' ? 'quill' as const : 'feather' as const; return cov ? { mat, c: mul(d.cover, tone) } : { mat, c: mul(d.root, 0.94 * tone), tip: d.tip && mul(d.tip, tone), p: 0.10 }; };

type WingOpt = { at: V3; size: number; /** 张开几成 */ open: number; /** 往上举几成（负的是往下扇） */ lift?: number; /** 往前拢几成：翅尖朝镜头弯过来；负的是往后收 */ curl?: number; k?: number; lit?: number; dis?: number; blur?: number; who?: Dress; /** 只画一边 */ side?: 1 | -1; layer?: 'main' | 'over'; shadow?: V3 };
const SHUT: V3[] = [[0.06, -0.02, -0.06], [0.17, 0.20, -0.20], [0.21, 0.52, -0.12], [0.26, -0.30, -0.16]], WIDE: V3[] = [[0.06, -0.02, -0.06], [0.33, 0.33, -0.16], [0.70, 0.56, -0.02], [1.24, 0.50, 0.10]];
/** 过四个关节的弯骨头 */
const bone = (J: V3[], u: number): V3 => { const x = clamp(u) * 3, i = Math.min(2, Math.floor(x)), f = x - i, P = (n: number) => J[clamp(n, 0, 3) | 0], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)) as V3; };
export function wings(b: Scene, o: WingOpt) {
  if (o.open <= 0.01 || (o.k ?? 1) <= 0.01) return; const { t } = b, z = o.size, lift = o.lift ?? 0, curl = o.curl ?? 0.35, lit = o.lit ?? 1, W = DRESS[o.who || 'light'], L: Solid[] = [], wide = (o.who || 'light') === 'light', /* 一身羽是宽的、圆头的，根数少；另一身窄而尖，根数多 */ N = wide ? [12, 14, 16, 17] : [16, 19, 22, 22], long = wide ? [0.72, 0.24, 0.165, 0.115] : [0.66, 0.40, 0.27, 0.18];
  for (const sg of o.side ? [o.side] : [-1, 1]) {
    // 骨头：先从收着到张开，再整个绕着肩膀往上举、往前拢；越往外拢得越多，像真的翅膀一样是弯过来的
    const J = WIDE.map((w, i): V3 => { const e = back(clamp(o.open * 1.35 - 0.12 * i)), v = SHUT[i].map((s, k) => lerp(s, w[k], e)) as V3, a = lift * (0.42 + 0.10 * i) + 0.03 * Math.sin(t * 1.7 - i * 0.8), c = Math.cos(a), s = Math.sin(a), x = v[0] * c - v[1] * s * 0.35, y = v[1] * c + v[0] * s, r = curl * (0.12 + 0.44 * i) * clamp(o.open * 1.2), cr = Math.cos(r), sr = Math.sin(r); return [x * cr - v[2] * sr * 0.3, y, v[2] + x * sr]; });
    for (let l = 0; l < 4; l++) for (let i = 0; i < N[l]; i++) {
      const u = (i / (N[l] - 1)) ** (l ? 0.80 : 1) /* 翅尖那截骨头长，覆羽往那头多排几根，别露缝 */, q = clamp(o.open * 1.5 - 0.35 * (1 - u) - l * 0.04, 0, 1), P = bone(J, 0.06 + 0.94 * u), Q = bone(J, Math.min(1, 0.06 + 0.94 * u + 0.05)), r = b.r(i + l * 20 + (sg > 0 ? 70 : 0), 220) - 0.5, breath = 0.03 * Math.sin(t * 1.7 - u * 2.6);
      // 每根朝哪儿：贴着身子的朝下，越往外越往旁边、往上扇开；拢的时候跟着往前
      const an = lerp(2.95, lerp(2.86, 0.86, u ** 1.15) - lift * (0.30 + 0.45 * u), q) + breath * 1.6 + r * 0.05, fwd = curl * (0.10 + 0.95 * u) * q + 0.10 * (1 - q), d = norm([sg * Math.sin(an), Math.cos(an), fwd]), s = z * long[l] * (l === 0 ? 0.52 + 0.60 * Math.sin((0.10 + 0.74 * u) * Math.PI) : 0.80 + 0.34 * Math.sin(u * 3)) * (0.40 + 0.60 * q) * 0.62, up = 0.035 * l + 0.012;
      const at: V3 = [o.at[0] + sg * P[0] * z + d[0] * s * 0.90, o.at[1] + (P[1] + up * 0.5) * z + d[1] * s * 0.90, o.at[2] + (P[2] + 0.022 * l + 0.10 * (Q[2] - P[2])) * z + d[2] * s * 0.90], g = (0.70 + 0.24 * u + 0.12 * r) * lit;
      const far = near(b, at[2] + d[2] * s * 0.5, 0.60); L.push({ id: 'feather', blade: l === 0 ? (wide ? 'broad' : 'quill') : l === 1 ? 'broad' : 'covert', trim: l > 1 ? 0.07 : 0.10, bend: (l ? 0.42 : 0.30) + 0.16 * r + 0.10 * curl, fold: -0.16 + 0.10 * r, at, size: s, q: quatOf(point(d, sg * ((wide ? 0.26 : 0.42) + 0.3 * r) * (1 - 0.4 * q) + r * 0.12)), mat: wide ? 'quill' : 'feather', c: mul(l ? W.cover : W.root, l ? 0.94 * lit + 0.10 * l : g), tip: l ? undefined : W.tip && mul(W.tip, g), /* 根上被覆羽盖住了，从盖不住的地方算起 */ p: (wide ? 0.14 : 0.26) + 0.05 * r, k: o.k, seed: i * 0.7 + l, dis: o.dis, blur: Math.min(7, (o.blur || 0) + 0.45 * far), flip: sg < 0 });
    }
  }
  // 一身羽毛一起画：长的在底下，短的一层层压上来，谁的影子落在谁身上都是真的
  b.solids(L, { sun: [-0.7, 1.7, 2.3], shadow: o.shadow, edge: W.edge, key: W.key, layer: o.layer });
}
/** 往下飘的羽毛。深浅真的拉得开：近处的大、虚，远处的小 */
export function plumes(b: Scene, n: number, s: number, o: { from: V3; wide: number; size: [number, number]; v?: number; k?: number; shadow?: V3; seed?: number; tone?: number; who?: Dress; /** 前后拉多开 */ deep?: number }) {
  if (s <= 0 || (o.k ?? 1) <= 0.01) return; const L: Solid[] = [], who = o.who || 'light'; for (let i = 0; i < n; i++) { const r = (j: number) => b.r(i + (o.seed || 0) * 50, 221 + j), e = Math.max(0, s - r(0) * 0.7), v = (o.v ?? 0.8) * (0.6 + 0.7 * r(1)), ph = r(2) * TAU, w = 1.5 + r(3), y = o.from[1] + (r(4) - 0.5) * 1.4 - v * e; if (y < -b.down - 0.5) continue; const small = i % 3 === 2, z = lerp(o.size[0], o.size[1], r(5)) * (small ? 0.62 : 1), d = o.from[2] + (r(8) - 0.5) * (o.deep ?? 1.2), roll = Math.sin(e * w + ph); L.push({ id: 'feather', at: [o.from[0] + (r(6) - 0.5) * 2 * o.wide + 0.32 * roll, y + 0.1 * Math.cos(e * w * 2 + ph * 2), d], size: z, rot: [0.95 * Math.sin(e * w * 0.9 + ph), 0.95 * Math.cos(e * w + ph), r(7) * TAU + 0.8 * roll], ...plume(who, i, o.tone), k: (o.k ?? 1) * clamp(e * 5), blur: Math.min(5, near(b, d, 0.5) * 0.4), seed: i }); }
  b.solids(L.sort((p, q) => p.at[2] - q.at[2]), { sun: [0, 1.4, 3], shadow: o.shadow, edge: DRESS[who].edge, key: DRESS[who].key.map((v) => v * 0.96) as V3 });
}
