// 金荆棘：一根发亮的电芯，外头三股带棱带刺的金条缠着它走。每一折都是硬的，折角上鼓一个节、长一两根刺。
import type { Grove } from './flora';
import type { Rope } from './lash';
import type { V3 } from './scene';

const VIO: V3 = [0.60, 0.34, 1], GOLD: V3[] = [[1, 0.90, 0.60], [1, 0.85, 0.50], [0.94, 0.74, 0.40]];
const rnd = (i: number, j: number) => { const x = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return x - Math.floor(x); };
const add = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** 往 G 里添一条荆棘鞭。links：从头到尾折多少下。返回每个节在哪儿（电从这些地方跳） */
export function briar(G: Grove, rope: Rope, o: { len: number; thick: number; links: number; lit: number; seed?: number }): V3[] {
  const { len, thick: z, links: M, lit } = o, S0 = o.seed ?? 0, n = Math.max(8, Math.round(120 * len)), P: V3[] = Array.from({ length: n }, (_, i) => rope((i / (n - 1)) * len)), taper = (f: number) => (1 - 0.52 * f) * Math.min(1, (len - f) * 22 + 0.04), hubs: V3[] = [];
  G.stem(P, (f) => 0.0165 * z * taper(f * len), { c: VIO, lit, sides: 7, seed: S0 });
  // 一路跟着鞭身的一副架子：T 往前，U、W 横着
  const at = (f: number) => { const a = rope(Math.max(0, f - 0.004)), b = rope(Math.min(1, f + 0.004)), p = rope(f), T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), U = unit(cross(T, Math.abs(T[2]) < 0.92 ? [0, 0, 1] : [0, 1, 0])); return { p, T, U, W: cross(T, U) }; };
  for (let s = 0; s < 3; s++) {
    const K: { p: V3; out: V3; T: V3; f: number }[] = [], step = [1, 1.32, 1.74][s]; let ph = s * 2.1 + S0;
    for (let i = 0; ; i++) { const f = ((i + 0.5 * rnd(i, s + 3) + 0.1 * s) * step) / M; if (f > len) break; ph += 0.75 + 0.85 * rnd(i, s + 7); const { p, T, U, W } = at(f), c = Math.cos(ph), v = Math.sin(ph), d: V3 = [U[0] * c + W[0] * v, U[1] * c + W[1] * v, U[2] * c + W[2] * v], r = z * taper(f) * (0.017 + [0.040, 0.050, 0.072][s] * rnd(i, s + 11) ** 1.3); K.push({ p: add(p, d, r), out: d, T, f }); }
    if (K.length < 2) continue;
    // 折角是硬的：角两边各留一点点，中间那点鼓起来
    const L: V3[] = [K[0].p], w: number[] = [1]; for (let i = 1; i < K.length - 1; i++) { L.push(mix(K[i].p, K[i - 1].p, 0.10), K[i].p, mix(K[i].p, K[i + 1].p, 0.10)); w.push(0.92, 1.55, 0.92); } L.push(K[K.length - 1].p); w.push(0.3);
    const base = z * [0.0098, 0.0082, 0.0066][s]; G.stem(L, (f) => { const x = f * (L.length - 1), j = Math.round(x); return base * w[j] * (0.35 + 0.65 * taper(f * len)); }, { c: GOLD[s], metal: true, sides: 6, seed: S0 + s * 1.7 });
    K.forEach((k, i) => {
      if (s < 2) hubs.push(k.p); const m = rnd(i, s + 17); if (m < 0.22) return;
      // 刺：根粗尖细，往外、往前勾着长；有的中间再折一下
      const l = z * taper(k.f) * (0.030 + 0.085 * rnd(i, s + 19) ** 2), g = (rnd(i, s + 23) - 0.35) * 1.5, d = unit(add(k.out, k.T, g)), a = k.p, q = add(a, d, l * 0.55), e = add(q, unit(add(k.out, k.T, g + (m > 0.6 ? 1.5 : 0.5))), l * 0.6); G.stem([a, q, e], (f) => base * (f < 0.3 ? 1.15 : f < 0.8 ? 0.72 : 0.06), { c: GOLD[s], metal: true, sides: 5, seed: i });
    });
  }
  return hubs.length > 2 ? hubs : P;
}
