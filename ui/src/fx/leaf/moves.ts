// 松手以后每一种纸怎么走：什么时候结霜、什么时候碎、火线烧到哪儿、那一刀切在哪儿。只算数，不碰显卡。
// 起点永远是手指松开的那个弯度和那个快慢，从那儿接着走。
import type { Mat } from './paper';

export type V2 = [number, number];
export type V4 = [number, number, number, number];
/** 松手那一刻：朝哪边卷、卷到哪儿、多粗、多快；手指在页面上的位置 */
export type Pose = { n: V2; F: number; r: number; /** 像素每秒，往回卷是负的 */ v: number; at: V2 };
export type Run = { mat: Mat; shut: boolean; w: number; h: number; from: Pose; seed: number };
export type Now = {
  F: number; r: number; u: number; k: number; al: number; path: V4; fr: V4; cut: V4;
  /** 碎成一块块了没有：0 还是一整张纸，1 每块都硬了 */ bits: number; /** 纸上还画不画 */ sheet: number;
  /** 影子多重 */ sha: number;
};
export type Dust = [kind: number, count: number];
export type Move = { /** 一共多少秒 */ T: number; dust: Dust[]; at(t: number): Now };

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** 和着色器里的 path 一模一样 */
export const herm = (u: number, p: V4) => { u = clamp(u); const a = u * u, b = a * u; return (2 * b - 3 * a + 1) * p[0] + (b - 2 * a + u) * p[2] + (-2 * b + 3 * a) * p[1] + (b - a) * p[3]; };
const front = (u: number, f: V4) => mix(f[1], f[2], clamp(u) ** f[3]);
/** 页面在 n 方向上有多长（一半） */
export const span = (n: V2, w: number, h: number) => (Math.abs(n[0]) * w + Math.abs(n[1]) * h) / 2;

const SEC: Record<Mat, [turn: number, shut: number]> = { paper: [0.56, 0.5], bolt: [0.58, 0.36], light: [0.64, 0.6], water: [0.78, 0.8], ice: [0.94, 0.9], fire: [0.8, 0.78], metal: [0.86, 0.84], earth: [0.96, 0.9], wind: [0.74, 0.7], grass: [0.78, 0.74], void: [0.8, 0.78] };
const DUST: Record<Mat, [turn: Dust[], shut: Dust[]]> = {
  paper: [[], []], bolt: [[], []], light: [[[3, 1000]], [[3, 1000]]], water: [[[4, 260]], [[4, 240]]], ice: [[[5, 260]], [[5, 260]]],
  fire: [[[2, 80], [1, 200], [0, 420]], [[2, 80], [1, 200], [0, 420]]], metal: [[[11, 90]], [[9, 220]]], earth: [[[6, 46]], [[6, 46]]], wind: [[[7, 30]], [[7, 30]]], grass: [[[8, 74]], [[8, 74]]], void: [[[10, 150]], [[10, 170]]],
};
/** 关页的时候从哪边动起 */
export const shutPose = (mat: Mat, w: number, h: number): Pose => { const n: V2 = mat === 'grass' || mat === 'fire' ? [0, 1] : mat === 'paper' ? [0.8, 0.6] : [1, 0], E = span(n, w, h); return { n, F: E + 2, r: 60, v: 0, at: mat === 'ice' || mat === 'earth' ? [w * 0.08, -h * 0.1] : [0, 0] }; };

export function moveOf({ mat, shut, w, h, from, seed }: Run): Move {
  const T = SEC[mat][shut ? 1 : 0], E = span(from.n, w, h), D = Math.hypot(w, h), F0 = from.F, r0 = from.r, still: V4 = [F0, F0, 0, 0];
  /** 卷边一路扫到头：r1 是扫过去的时候卷多粗 */
  const sweep = (r1: number, over = 1.15): V4 => { const to = -(E + r1 * over), d = to - F0; return [F0, to, clamp(from.v * T, 2.7 * d, 0.55 * d), 0.7 * d]; };
  const base = (t: number): Now => { const u = clamp(t / T); return { F: F0, r: r0, u, k: 0, al: 1 - ease((u - 0.9) / 0.1), path: still, fr: [0, 0, 0, 1], cut: [0, 0, 0, 0], bits: 0, sheet: 1, sha: 1 }; };
  const roll = (t: number, p: V4, r1: number) => { const u = clamp(t / T); return { F: herm(u, p), r: mix(r0, r1, ease(u * 2.4)), path: p }; };
  const far = Math.max(...([[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]] as V2[]).map(([x, y]) => Math.hypot(x - from.at[0], y - from.at[1])));
  let at: (t: number) => Now;
  switch (mat) {
    case 'bolt': at = shut ? (t) => ({ ...base(t), F: E + 9, k: clamp(t / 0.04), cut: [0, -h * 0.06, 0, 0], sha: 0, al: 1 }) : ((p) => (t: number) => ({ ...base(t), ...roll(t, p, 74), k: clamp(t / 0.07), sha: 0.6 }))(sweep(74)); break;
    case 'light': if (shut) { const f: V4 = [0, D * 0.62, -30, 1.25]; at = (t) => ({ ...base(t), F: E + 9, k: clamp(t / 0.1), fr: [front(t / T / 0.86, f), f[1], f[2], f[3]], cut: [0, -h * 0.14, 0, 0], sha: 0 }); } else { const p = sweep(72); at = (t) => ({ ...base(t), ...roll(t, p, 72), k: ease(t / 0.14) }); } break;
    case 'water': if (shut) at = (t) => ({ ...base(t), F: E + 9, k: ease(t / 0.16), sha: 0 }); else { const p = sweep(110); at = (t) => ({ ...base(t), ...roll(t, p, 110), k: ease(t / 0.2) }); } break;
    case 'ice': case 'earth': {
      const crackAt = mat === 'ice' ? 0.17 : 0.15, f: V4 = [0, -40, far * 1.12, 0.8], p: V4 = shut ? still : [F0, F0 - 26, clamp(from.v * crackAt, -90, -10), 0];
      at = (t) => { const u = clamp(t / crackAt), b = t >= crackAt ? 1 : 0; return { ...base(t), F: herm(u, p), r: r0, path: p, k: 1, fr: [front(u, f), f[1], f[2], f[3]], bits: b ? clamp(0.35 + (t - crackAt) / 0.07) : 0, sheet: b ? 0 : 1, sha: 1 - ease((t - crackAt) / 0.2), al: 1 - ease((t / T - 0.88) / 0.12) }; };
      break;
    }
    case 'fire': { const f: V4 = [0, (shut ? E : Math.min(E, F0 + r0 * 1.9)) + 26, -E - 74, 1.12]; at = (t) => { const x = front(t / T, f), k = ease(t / 0.09); return { ...base(t), F: Math.min(F0, x - 46), r: mix(r0, 96, ease(t / 0.3)), k, fr: [x, f[1], f[2], f[3]], sha: 0.8 }; }; break; }
    case 'metal':
      if (shut) at = (t) => ({ ...base(t), F: E + 9, k: 1, fr: [mix(-h / 2 - 20, h / 2 + 260, clamp(t / 0.22) ** 1.3), 0, 0, 1], cut: [w * 0.13, 0, 0, 0], sha: 0, al: 1 - ease((t / T - 0.86) / 0.14) });
      else { const f: V4 = [0, E - 30, -E - 560, 1]; at = (t) => ({ ...base(t), r: mix(r0, 170, ease(t / 0.5)), k: clamp(t / 0.05), fr: [front(t / T, f), f[1], f[2], f[3]], sha: 1 - ease(t / 0.3) }); }
      break;
    case 'wind': at = (t) => ({ ...base(t), F: shut ? E + 9 : F0, r: mix(r0, 330, ease(t / 0.3)), k: ease(t / 0.18), sha: 1 - ease(t / 0.34) }); break;
    case 'grass': { const p = shut ? ([E + 2, -(E + 60), -1.1 * E, -1.6 * E] as V4) : sweep(44, 1.5); at = (t) => ({ ...base(t), ...roll(t, p, 44), k: ease(t / 0.2) }); break; }
    case 'void': { const a = 1.12 + 0.12 * Math.sin(seed * 9), c: V4 = [w * 0.02, -h * 0.03, a, 24]; at = (t) => ({ ...base(t), F: shut ? E + 9 : F0, r: mix(r0, 420, ease(t / 0.2)), k: 1, cut: c, sha: 1 - ease(t / 0.2) }); break; }
    default: { const p = sweep(94); at = (t) => ({ ...base(t), ...roll(t, p, 94) }); }
  }
  return { T, dust: DUST[mat][shut ? 1 : 0], at };
}
