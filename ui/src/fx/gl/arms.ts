import { ENV } from './real';
// 兵器和星兽的“实物”：有参考图的，把白底抠掉直接用图；没有图的用这里画的。
// 抠好以后再算出每一点朝哪边鼓（法线），光打上去就有高光和暗面，不再是一张平平的贴图。

export type Thing = {
  w: number; h: number;
  /** 颜色（带透明度，没有预乘） */
  rgba: Uint8ClampedArray<ArrayBuffer>;
  /** 朝向 xy、鼓起来多高、离边多远 */
  nrm: Uint8Array<ArrayBuffer>;
  /** 从身上取的一把点：粒子就往这些地方聚 */
  pts: Float32Array<ArrayBuffer>; cols: Uint8Array<ArrayBuffer>; n: number;
  /** 画在兵器上的星芒：不是器身，是光。中心和每一道的尖（-1…1，y 朝上） */ glint?: Glint;
  /** 有多黑：黑色的兵器不能打得发紫发白，要靠边上一线光显出来 */ ink?: number;
};
export type Glint = { x: number; y: number; tips: [number, number][] };
export const PTS_W = 64, PTS_H = 40;
const max3 = (a: number, b: number, c: number) => (a > b ? (a > c ? a : c) : b > c ? b : c);

/** 弓弦是哪一竖：从头到尾几乎不断的一条细线 */
export function cordOf(t: { w: number; h: number; rgba: Uint8Array | Uint8ClampedArray }): number {
  const { w, h, rgba } = t, r = Math.max(1, Math.round(w * 0.012)), y0 = Math.round(h * 0.1), y1 = Math.round(h * 0.9), hit = (x: number) => { let n = 0, all = 0; for (let y = y0; y < y1; y += 2) { all++; for (let i = -r; i <= r; i++) if (rgba[(y * w + x + i) * 4 + 3] > 70) { n++; break; } } return n / Math.max(1, all); };
  let best = 0, at = 0; for (let x = r; x < w - r; x++) { const f = x / w; if (f > 0.42 && f < 0.58) continue; const v = hit(x) + 0.05 * Math.abs(f - 0.5); if (v > best) { best = v; at = f; } }
  return best > 0.84 ? at : 0;
}
/** 去掉纯色的底。底色不纯（是一张场景图）就返回 null */
/** 一张图里画着一对（双枪）：从哪条斜缝分开，每一把的中心、有多长、转多少才枪口朝上。坐标 -1…1，y 朝上，横的按高来算 */
export type Pair = { x0: number; x1: number; two: { x: number; y: number; ang: number; len: number }[] };
export function pairOf(t: { w: number; h: number; rgba: Uint8Array | Uint8ClampedArray }): Pair | null {
  const { w, h, rgba } = t, A = (x: number, y: number) => rgba[(y * w + x) * 4 + 3], N = 48; let best = 1e9, x0 = 0.5, x1 = 0.5;
  // 图是上下颠倒着存的还是正着存的都一样：两头各试一遍，挑穿过东西最少的那条缝
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) { const a = 0.3 + i * 0.02, c = 0.3 + j * 0.02; let v = Math.abs(a - 0.5) * 60 + Math.abs(c - 0.5) * 60; for (let n = 0; n < N; n++) { const f = (n + 0.5) / N, x = Math.round((a + (c - a) * f) * (w - 1)); v += A(x, Math.round((1 - f) * (h - 1))); } if (v < best) { best = v; x0 = a; x1 = c; } }
  if (best > N * 60) return null;
  const ar = w / h, two = [0, 1].map((side) => {
    let m = 0, sx = 0, sy = 0; const P: [number, number][] = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const f = 1 - y / (h - 1); if (A(x, y) < 128 || +(x / (w - 1) > x0 + (x1 - x0) * f) !== side) continue; const X = (x / (w - 1)) * 2 * ar - ar, Y = f * 2 - 1; P.push([X, Y]); sx += X; sy += Y; m++; }
    if (m < 40) return null; const cx = sx / m, cy = sy / m; let a = 0, b = 0, c = 0; for (const [X, Y] of P) { a += (X - cx) ** 2; b += (X - cx) * (Y - cy); c += (Y - cy) ** 2; }
    let th = 0.5 * Math.atan2(2 * b, a - c), u = [Math.cos(th), Math.sin(th)], lo = 1e9, hi = -1e9; for (const [X, Y] of P) { const v = (X - cx) * u[0] + (Y - cy) * u[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    // 枪口那头窄、枪托那头宽
    const L = hi - lo, wide = [0, 0].map((_, e) => { let p = 0, q = 0; for (const [X, Y] of P) { const v = (X - cx) * u[0] + (Y - cy) * u[1], s = (X - cx) * -u[1] + (Y - cy) * u[0]; if (e ? v > hi - L * 0.16 : v < lo + L * 0.16) { p = Math.min(p, s); q = Math.max(q, s); } } return q - p; });
    if (wide[0] < wide[1]) { th += Math.PI; u = [-u[0], -u[1]]; [lo, hi] = [-hi, -lo]; } const mid = (lo + hi) / 2;
    return { x: cx + u[0] * mid, y: cy + u[1] * mid, ang: Math.PI / 2 - th, len: L / 2 };
  });
  return two[0] && two[1] ? { x0, x1, two: two as Pair['two'] } : null;
}
export function cutOut(im: ImageData): ImageData | null {
  const { width: w, height: h, data: s } = im, n = w * h, d = new Uint8ClampedArray(s), edge: number[] = [];
  for (let x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
  if (edge.filter((i) => s[i * 4 + 3] < 20).length > edge.length * 0.8) return im; // 本来就是透明底
  const mid = (k: number) => edge.map((i) => s[i * 4 + k]).sort((a, b) => a - b)[edge.length >> 1], bg = [mid(0), mid(1), mid(2)];
  const far = new Uint8Array(n), sat = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) { far[i] = max3(Math.abs(s[j] - bg[0]), Math.abs(s[j + 1] - bg[1]), Math.abs(s[j + 2] - bg[2])); sat[i] = max3(s[j], s[j + 1], s[j + 2]) + max3(-s[j], -s[j + 1], -s[j + 2]); }
  if (edge.filter((i) => far[i] < 26).length < edge.length * 0.86) return null;
  const gone = new Uint8Array(n), q = new Int32Array(n);
  let a = 0, b = 0;
  const near = [1, -1, w, -w];
  const spread = (ok: (j: number, i: number) => boolean, mark: number) => { while (a < b) { const i = q[a++], x = i % w; for (let k = 0; k < 4; k++) { if ((k === 0 && x === w - 1) || (k === 1 && x === 0)) continue; const j = i + near[k]; if (j < 0 || j >= n || gone[j] || !ok(j, i)) continue; gone[j] = mark; q[b++] = j; } } };
  // 1. 从四边往里漫：和底色一样的、以及画出来的灰影子
  for (const i of edge) if (!gone[i] && far[i] < 26) { gone[i] = 1; q[b++] = i; }
  spread((j) => far[j] < 26 || (sat[j] < 13 && far[j] < 74), 1);
  // 2. 被线条围在里头的空洞：大块的（弓弦里面）、描边很重的（扳机圈）也去掉；描边很淡的是器身本来就白，留着
  for (let i = 0; i < n; i++) {
    if (gone[i] || far[i] >= 14) continue;
    const from = b; let sum = 0, m = 0;
    a = b; gone[i] = 3; q[b++] = i;
    spread((j) => far[j] < 14, 3);
    for (let k = from; k < b; k += 3) for (const o of near) { const j = q[k] + o; if (j >= 0 && j < n && gone[j] !== 3) { let v = 0; for (let t = 1; t < 5; t++) { const z = q[k] + o * t; if (z >= 0 && z < n) v = Math.max(v, far[z]); } sum += v; m++; } }
    const area = (b - from) / n, hole = area > 0.012 || (area > 0.0007 && m && sum / m > 125);
    for (let k = from; k < b; k++) gone[q[k]] = hole ? 1 : 4;
  }
  // 3. 往外晕开的光（剑身的紫光）：顺着渐变走，越淡越透明
  a = 0; b = 0;
  for (let i = 0; i < n; i++) if (gone[i] === 1) q[b++] = i;
  spread((j, i) => far[j] < 150 && far[j] >= far[i] - 3 && far[j] - far[i] < 9, 2);
  let left = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    let al = 1;
    if (gone[i] === 1) al = 0;
    else if (gone[i] === 2) al = Math.min(1, far[i] / 170);
    else { const x = i % w; let by = false; for (let k = 0; k < 4 && !by; k++) { const z = i + near[k]; by = z >= 0 && z < n && !(k === 0 && x === w - 1) && !(k === 1 && x === 0) && gone[z] === 1; } if (by) al = Math.min(1, Math.max(0.12, far[i] / 130)); }
    if (al > 0 && al < 1) for (let k = 0; k < 3; k++) d[j + k] = (s[j + k] - bg[k] * (1 - al)) / al;
    d[j + 3] = al * 255; if (al > 0.5) left++;
  }
  return left < n * 0.012 || left > n * 0.8 ? null : new ImageData(d, w, h);
}

/** 护手上画的那种交叉星芒：器身处处有黑描边，光没有，又细又斜，从中间射向四角。认出来就从身上摘掉，换成真的光 */
function takeGlint(d: Uint8ClampedArray, A: Float32Array, w: number, h: number): Glint | undefined {
  const n = w * h, lum = (i: number) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.6 + d[i * 4 + 2] * 0.1, soft = (i: number) => A[i] > 0.3 && lum(i) > 34 && lum(i) < 225;
  // 刃有多宽：看最常见的那个宽度
  let mid = 0, m = 0; const wide: number[] = [];
  for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (A[y * w + x] > 0.5) { if (l < 0) l = x; r = x; } if (l >= 0) { wide.push(r - l); mid += (l + r) / 2; m++; } }
  if (m < 40) return;
  mid /= m; const half = [...wide].sort((a, b) => a - b)[m >> 1] / 2, seen = new Uint8Array(n), q = new Int32Array(n), arms: { px: number[]; tip: number; foot: number }[] = [];
  for (let s = 0; s < n; s++) {
    if (seen[s] || !soft(s) || Math.abs((s % w) - mid) < half * 1.25) continue;
    let a = 0, b = 0, tip = s, foot = s; q[b++] = s; seen[s] = 1;
    while (a < b) {
      const i = q[a++], x = i % w, y = (i / w) | 0;
      if (Math.abs(x - mid) > Math.abs((tip % w) - mid)) tip = i; if (Math.abs(x - mid) < Math.abs((foot % w) - mid)) foot = i;
      for (let oy = -1; oy < 2; oy++) for (let ox = -1; ox < 2; ox++) { const X = x + ox, Y = y + oy, j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || seen[j]) continue; if (Math.abs(X - mid) < half * 1.25 || !soft(j)) continue; seen[j] = 1; q[b++] = j; }
    }
    const L = Math.hypot((tip % w) - (foot % w), ((tip / w) | 0) - ((foot / w) | 0)), slope = Math.abs(((tip / w) | 0) - ((foot / w) | 0)) / Math.max(1, Math.abs((tip % w) - (foot % w)));
    // 伸到外头的那半截有没有黑描边：器身有，光没有
    const far = (Math.abs((tip % w) - mid) + Math.abs((foot % w) - mid)) / 2; let out = 0, ink = 0;
    for (let k = 0; k < b; k++) { const i = q[k]; if (Math.abs((i % w) - mid) < far) continue; out++; for (const o of [1, -1, w, -w]) if (A[i + o] > 0.6 && lum(i + o) < 22) { ink++; break; } }
    if (L > half * 1.1 && b / L < L * 0.3 && slope > 0.25 && slope < 3 && ink < out * 0.25) arms.push({ px: Array.from(q.subarray(0, b)), tip, foot });
  }
  // 起码左右都有、上下都有，而且都指向同一个中心
  const at = (i: number): [number, number] => [i % w, (i / w) | 0];
  if (arms.length < 3) return;
  let cx = 0, cy = 0, c = 0;
  for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) { const [ax, ay] = at(arms[i].tip), [bx, by] = at(arms[i].foot), [ex, ey] = at(arms[j].tip), [fx, fy] = at(arms[j].foot), ux = bx - ax, uy = by - ay, vx = fx - ex, vy = fy - ey, k = ux * vy - uy * vx; if (Math.abs(k) < Math.hypot(ux, uy) * Math.hypot(vx, vy) * 0.35) continue; const t = ((ex - ax) * vy - (ey - ay) * vx) / k; cx += ax + ux * t; cy += ay + uy * t; c++; }
  if (!c) return;
  cx /= c; cy /= c;
  const good = arms.filter(({ tip, foot }) => { const [ax, ay] = at(tip), [bx, by] = at(foot), l = Math.hypot(bx - ax, by - ay); return Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / l < half * 0.9; }), quad = new Set(good.map(({ tip }) => (at(tip)[0] > cx ? 1 : 0) + (at(tip)[1] > cy ? 2 : 0)));
  if (quad.size < 3 || Math.abs(cx - mid) > half) return;
  // 沿着每一道摘：底下压着护手的地方补回黑的，悬在外头的地方变透明
  const dark = (i: number) => A[i] > 0.6 && lum(i) < 22, hit: number[] = [], arm = new Uint8Array(n);
  for (const { tip } of good) {
    const [tx, ty] = at(tip), L = Math.hypot(tx - cx, ty - cy), ux = (tx - cx) / L, uy = (ty - cy) / L;
    for (let y = Math.max(0, Math.floor(Math.min(cy, ty)) - 8); y < Math.min(h, Math.max(cy, ty) + 9); y++) for (let x = Math.max(0, Math.floor(Math.min(cx, tx)) - 8); x < Math.min(w, Math.max(cx, tx) + 9); x++) { const i = y * w + x, l = (x - cx) * ux + (y - cy) * uy, o = Math.abs((x - cx) * uy - (y - cy) * ux); if (l < 0 || l > L + 7 || o > half * 0.42 * (1 - (l / L) * 0.55) + 3.5 || A[i] <= 0.02 || dark(i)) continue; if (Math.abs(x - mid) > half * 1.1) { hit.push(i); arm[i] = 1; } else { const j = i * 4, m = max3(d[j], d[j + 1], d[j + 2]), v = m + max3(-d[j], -d[j + 1], -d[j + 2]); if (m > 70 && v < m * 0.4) { d[j] = 27; d[j + 1] = 24; d[j + 2] = 34; } } }
  }
  const under = hit.filter((i) => { const see = (o: number) => { for (let k = 1; k < half * 1.3; k++) { const j = i + o * k; if (j < 0 || j >= n) return false; if (!arm[j]) return A[j] > 0.6; } return false; }; const u = see(-w), v = see(w); return (u && v) || ((u || v) && see(-1) && see(1)); }), keep = new Set(under);
  for (const i of hit) { const j = i * 4; if (keep.has(i)) { d[j] = 27; d[j + 1] = 24; d[j + 2] = 34; d[j + 3] = 255; A[i] = 1; } else { d[j + 3] = 0; A[i] = 0; } }
  return { x: (cx / w) * 2 - 1, y: 1 - (cy / h) * 2, tips: good.map(({ tip }) => [((tip % w) / w) * 2 - 1, 1 - (((tip / w) | 0) / h) * 2]) };
}

/** 裁到正好、转正（刃朝上）、算朝向、取点 */
export function forge(im: ImageData, kind: string, solid = true): Thing | null {
  const { width: W, height: H, data: s } = im;
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 8 || y1 - y0 < 8) return null;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.05) + 3;
  x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, n = w * h;
  // 剑、锏、苦无：最宽的地方是护手，离它远的那头是刃尖；尖朝下的转过来
  let flip = false;
  if (/sword|mace|kunai|foil/.test(kind)) { let best = 0, at = 0; for (let y = y0; y <= y1; y++) { if (y < 0 || y >= H) continue; let c = 0; for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) if (s[(y * W + x) * 4 + 3] > 120) c++; if (c > best) { best = c; at = y; } } flip = at - y0 < y1 - at; }
  const rgba = new Uint8ClampedArray(n * 4), A = new Float32Array(n), D = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = flip ? x1 - x : x0 + x, sy = flip ? y1 - y : y0 + y, i = y * w + x; if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue; const j = (sy * W + sx) * 4; for (let k = 0; k < 4; k++) rgba[i * 4 + k] = s[j + k]; A[i] = s[j + 3] / 255; }
  const glint = /sword|foil/.test(kind) ? takeGlint(rgba, A, w, h) : undefined;
  // 剑脊旁边那道白边和纸一样白，抠图时常被当成底漏掉一截：同一行两条边中间补回亮边
  if (/sword|foil/.test(kind)) { const wide: number[] = [], ends: [number, number][] = []; for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (A[y * w + x] > 0.6) { if (l < 0) l = x; r = x; } ends.push([l, r]); if (l >= 0) wide.push(r - l); } const usual = wide.sort((a, b) => a - b)[wide.length >> 1] || 0; ends.forEach(([l, r], y) => { if (l >= 0 && r - l < usual * 1.35) for (let x = l; x <= r; x++) { const i = y * w + x, a = A[i]; if (a < 0.9) { for (let k = 0; k < 3; k++) rgba[i * 4 + k] = rgba[i * 4 + k] * a + [236, 231, 246][k] * (1 - a); rgba[i * 4 + 3] = 255; A[i] = 1; } } }); }
  // 锏身是一节节空心线条画的：描边细，抠图容易从缝里漏进去。同一行两条边之间补成实心
  if (kind === 'mace' && h > w * 2.5) {
    const row: [number, number][] = []; for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (A[y * w + x] > 0.12) { if (l < 0) l = x; r = x; } row.push([l, r]); }
    // 描边有一侧是浅灰的，会被当成影子整段擦掉。锏是对称的：先找出中轴，缺的那边照着另一边补回来
    const wide = row.filter(([l]) => l >= 0).map(([l, r]) => r - l).sort((m, n) => m - n), usual = wide[wide.length >> 1] || 0; let c = 0, sy = 0, sm = 0, yy = 0, ym = 0;
    row.forEach(([l, r], y) => { if (l < 0 || r - l < usual * 0.85 || r - l > usual * 1.3) return; const m = (l + r) / 2; c++; sy += y; sm += m; yy += y * y; ym += y * m; });
    const k = c * yy - sy * sy, tilt = c > 8 && k ? (c * ym - sy * sm) / k : 0, base = c ? (sm - tilt * sy) / c : 0;
    row.forEach(([l, r], y) => {
      if (l < 0) return;
      if (c > 8 && r - l <= usual * 1.35) {
        const ax = base + tilt * y, e = Math.min(Math.max(ax - l, r - ax), usual * 0.75), put = (x: number) => { const z = Math.round(2 * ax - x); if (x < 0 || z < 0 || x >= w || z >= w) return; const i = y * w + x, j = y * w + z; for (let q = 0; q < 4; q++) rgba[i * 4 + q] = rgba[j * 4 + q]; A[i] = A[j]; };
        if (r - ax < e - 1.5) { for (let x = r + 1; x <= ax + e; x++) put(x); r = Math.min(w - 1, Math.round(ax + e)); } else if (ax - l < e - 1.5) { for (let x = l - 1; x >= ax - e; x--) put(x); l = Math.max(0, Math.round(ax - e)); }
      }
      for (let x = l; x <= r; x++) { const i = y * w + x; if (A[i] < 0.9) { const a = A[i]; for (let q = 0; q < 3; q++) rgba[i * 4 + q] = rgba[i * 4 + q] * a + [255, 251, 240][q] * (1 - a); rgba[i * 4 + 3] = 255; A[i] = 1; } }
    });
  }
  // 棱线画得很淡，自己一发光就看不见了：压深一点，一节一节才分得清
  if (kind === 'mace') for (let i = 0; i < n; i++) { const j = i * 4, l = (rgba[j] * 0.3 + rgba[j + 1] * 0.6 + rgba[j + 2] * 0.1) / 255, k = 1 - 0.78 * Math.max(0, Math.min(1, (0.965 - l) / 0.2)); if (A[i] > 0.1 && l > 0.45) { rgba[j] *= k; rgba[j + 1] *= k * 0.94; rgba[j + 2] *= k * 0.8; } }
  // 透明的地方借旁边的颜色，放大缩小时边上才不会泛白
  for (let t = 0; t < 3; t++) for (let i = w; i < n - w; i++) if (A[i] <= 0.02 && !rgba[i * 4] && !rgba[i * 4 + 1] && !rgba[i * 4 + 2]) for (const o of [1, -1, w, -w]) { const j = (i + o) * 4; if (rgba[j + 3] > 30 || rgba[j]) { rgba[i * 4] = rgba[j]; rgba[i * 4 + 1] = rgba[j + 1]; rgba[i * 4 + 2] = rgba[j + 2]; break; } }
  const R = Math.max(5, Math.min(w, h) * 0.07);
  for (let i = 0; i < n; i++) D[i] = A[i] > 0.4 ? 999 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; if (x) v = Math.min(v, D[i - 1] + 1); if (y) v = Math.min(v, D[i - w] + 1); if (x && y) v = Math.min(v, D[i - w - 1] + 1.4); if (y && x < w - 1) v = Math.min(v, D[i - w + 1] + 1.4); D[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) v = Math.min(v, D[i + w] + 1); if (x < w - 1 && y < h - 1) v = Math.min(v, D[i + w + 1] + 1.4); if (x && y < h - 1) v = Math.min(v, D[i + w - 1] + 1.4); D[i] = v; }
  const hi = new Float32Array(n), lum = (i: number) => (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.6 + rgba[i * 4 + 2] * 0.1) / 255;
  for (let i = 0; i < n; i++) { const k = 1 - Math.min(1, D[i] / R); hi[i] = Math.sqrt(1 - k * k) * R * 0.62 + (solid ? lum(i) * A[i] * R * 0.2 : 0); }
  const nrm = new Uint8Array(n * 4), b255 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)));
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = hi[i - 1] - hi[i + 1], gy = hi[i + w] - hi[i - w], l = Math.hypot(gx, gy, 2); nrm.set([b255(gx / l), b255(gy / l), Math.min(255, (hi[i] / R) * 255), Math.min(255, (D[i] / R) * 255)], i * 4); }
  // 取点：轮廓上多取一些，形状才认得出
  const pts = new Float32Array(PTS_W * PTS_H * 4), cols = new Uint8Array(PTS_W * PTS_H * 4);
  let r = 987654321, got = 0;
  const rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 4294967296; };
  for (let t = 0; t < 260000 && got < PTS_W * PTS_H; t++) { const i = Math.floor(rnd() * n), e = D[i]; if (A[i] < 0.5 || (e > 3.5 && rnd() > 0.34)) continue; pts.set([(((i % w) + rnd()) / w) * 2 - 1, 1 - ((((i / w) | 0) + rnd()) / h) * 2, e / R, rnd()], got * 4); cols.set([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], 255], got * 4); got++; }
  if (got < 60) return null;
  let sum = 0, all = 0; for (let i = 0; i < n; i += 3) if (A[i] > 0.7) { all++; if (lum(i) < 0.24) sum++; }
  return { w, h, rgba, nrm, pts, cols, n: got, glint, ink: solid ? Math.max(0, Math.min(1, (sum / Math.max(1, all) - 0.3) / 0.25)) : 0 };
}

/* ---------- 没有参考图时用的兵器 ---------- */
type G = OffscreenCanvasRenderingContext2D;
const P = (d: string) => new Path2D(d);
/** 每件：一块块带明暗的面。坐标 -1…1，刃朝上 */
const FACES: Record<string, [string, string | [string, string]][]> = {
  sword: [['M0 -1L.085 -.86L.085 .42L0 .42Z', ['#fff', '#8b93a8']], ['M0 -1L-.085 -.86L-.085 .42L0 .42Z', ['#c9d0e2', '#5b6279']], ['M-.022 -.8L.022 -.8L.022 .4L-.022 .4Z', '#edf1ff'], ['M-.36 .38C-.2 .46 -.12 .42 0 .4C.12 .42 .2 .46 .36 .38L.4 .47C.2 .56 .1 .52 0 .54C-.1 .52 -.2 .56 -.4 .47Z', ['#ffe9a8', '#8a5c1c']], ['M-.045 .53L.045 .53L.04 .86L-.04 .86Z', ['#6d4a2a', '#2c1a10']], ['M0 .84L.075 .92L0 1L-.075 .92Z', ['#fff0b8', '#9a6a20']]],
  // 锏：一节一节的四棱锏身，没有刃；棱在正中间，两面一明一暗
  mace: [['M0 -1L.052 -.9L.056 -.86L0 -.84Z', ['#fff', '#d9d2c2']], ['M0 -1L-.052 -.9L-.056 -.86L0 -.84Z', ['#e9e2d2', '#a69a84']], ...Array.from({ length: 9 }, (_, i): [string, string | [string, string]][] => { const y = -0.845 + i * 0.128, b = y + 0.118; return [[`M0 ${y}L.05 ${y + 0.014}L.056 ${b}L0 ${b}Z`, ['#fffdf4', '#ddd4c0']], [`M0 ${y}L-.05 ${y + 0.014}L-.056 ${b}L0 ${b}Z`, ['#e4dcca', '#a3977f']]]; }).flat(), ['M-.085 .3L.085 .3L.07 .36L.075 .46L-.075 .46L-.07 .36Z', ['#fbeec9', '#a68a56']], ['M-.15 .45L.15 .45L.11 .52L-.11 .52Z', ['#fff3cf', '#8f7040']], ['M-.05 .52L.05 .52L.05 .84L-.05 .84Z', ['#efe0bd', '#8d7349']], ['M-.066 .58L.066 .58L.066 .605L-.066 .605ZM-.066 .67L.066 .67L.066 .695L-.066 .695ZM-.066 .76L.066 .76L.066 .785L-.066 .785Z', '#fff2cc'], ['M-.08 .84L.08 .84L.05 .9L0 1L-.05 .9Z', ['#fff0c8', '#98784a']]],
  // 长鞭的柄：黑的，几道金箍，尾巴上嵌一颗紫晶（鞭身是另外画的）
  grip: [['M-.15 -.72L.15 -.72L.19 .5L-.19 .5Z', ['#34303f', '#0b0911']], ['M-.13 -.5L.17 -.38L.175 -.28L-.135 -.4ZM-.15 -.18L.18 -.06L.182 .04L-.155 -.08ZM-.165 .14L.185 .26L.187 .36L-.17 .24Z', '#4b4560'], ['M-.2 -.84L.2 -.84L.22 -.7L-.22 -.7Z', ['#ffe39a', '#8a5c1c']], ['M-.12 -1L.12 -1L.2 -.84L-.2 -.84Z', ['#5b5470', '#14101c']], ['M-.24 .48L.24 .48L.21 .6L-.21 .6Z', ['#ffe39a', '#8a5c1c']], ['M0 .58L.2 .74L0 1.02L-.2 .74Z', ['#e6c8ff', '#5a1fb0']], ['M0 .58L.07 .74L0 1.02L-.07 .74Z', '#fbf0ff']],
  foil: [['M0 -1L.02 -.9L.03 .46L-.03 .46L-.02 -.9Z', ['#fff', '#8f98ac']], ['M-.24 .5C-.24 .32 .24 .32 .24 .5C.16 .6 -.16 .6 -.24 .5Z', ['#fff6d8', '#7a6a48']], ['M-.04 .56L.04 .56L.035 .92L-.035 .92Z', ['#494e60', '#14161f']], ['M.18 .54C.34 .66 .24 .86 .03 .9L.02 .86C.18 .82 .26 .68 .14 .56Z', '#cfd4e2'], ['M-.07 .9L.07 .9L.05 1L-.05 1Z', '#e6d49b']],
  scythe: [['M.26 -.78L.33 -.76L-.02 1L-.09 .99Z', ['#6f7386', '#23252f']], ['M.4 -.9C-.1 -1.08 -.72 -.86 -.98 -.22C-.66 -.56 -.22 -.66 .3 -.6Z', ['#fff', '#6d7488']], ['M.4 -.9C-.1 -1.08 -.72 -.86 -.98 -.22C-.7 -.7 -.2 -.86 .34 -.74Z', ['#dfe6f5', '#99a2b6']], ['M.3 -.92L.52 -.98L.42 -.72L.62 -.58L.3 -.56Z', ['#aab0c2', '#3a3d4b']], ['M.05 -.02L.2 .02L.18 .1L.03 .06Z', '#c8b98a']],
  trident: [['M-.035 -.3L.035 -.3L.035 .92L-.035 .92Z', ['#7f8fb0', '#26304a']], ['M0 -1L.075 -.8L.05 -.3L-.05 -.3L-.075 -.8Z', ['#fff', '#7f97c4']], ['M.4 -.86L.46 -.62C.46 -.3 .2 -.22 0 -.24L0 -.33C.16 -.32 .33 -.4 .33 -.62Z', ['#eaf2ff', '#6d84b2']], ['M-.4 -.86L-.46 -.62C-.46 -.3 -.2 -.22 0 -.24L0 -.33C-.16 -.32 -.33 -.4 -.33 -.62Z', ['#cfdcf5', '#5a6f9c']], ['M-.1 -.3L.1 -.3L.06 -.12L-.06 -.12Z', '#e8d79e'], ['M0 .9L.06 .94L0 1L-.06 .94Z', '#e8d79e']],
  guns: [-1, 1].flatMap((f): [string, string | [string, string]][] => { const X = (x: number) => (x * f).toFixed(3), y = f < 0 ? -0.5 : 0.12; return [[`M${X(-0.02)} ${y}L${X(0.98)} ${y}L${X(0.98)} ${y + 0.13}L${X(0.5)} ${y + 0.13}L${X(0.46)} ${y + 0.2}L${X(-0.02)} ${y + 0.2}Z`, ['#a9afc0', '#252833']], [`M${X(0)} ${y + 0.18}L${X(0.24)} ${y + 0.18}L${X(0.12)} ${y + 0.62}L${X(-0.12)} ${y + 0.58}Z`, ['#5b5f70', '#15171f']], [`M${X(0.3)} ${y + 0.03}L${X(0.9)} ${y + 0.03}L${X(0.9)} ${y + 0.06}L${X(0.3)} ${y + 0.06}Z`, '#f2f4fb'], [`M${X(0.94)} ${y - 0.02}L${X(1)} ${y - 0.02}L${X(1)} ${y + 0.15}L${X(0.94)} ${y + 0.15}Z`, '#d6dae6']]; }),
  disc: [['M0 -1C.55 -1 1 -.55 1 0C1 .55 .55 1 0 1C-.55 1 -1 .55 -1 0C-1 -.55 -.55 -1 0 -1ZM0 -.62C.34 -.62 .62 -.34 .62 0C.62 .34 .34 .62 0 .62C-.34 .62 -.62 .34 -.62 0C-.62 -.34 -.34 -.62 0 -.62Z', ['#fff', '#6d7080']], ...Array.from({ length: 8 }, (_, i): [string, string | [string, string]] => { const a = (i / 8) * 6.283, p = (r: number, d: number) => `${(Math.cos(a + d) * r).toFixed(3)} ${(Math.sin(a + d) * r).toFixed(3)}`; return [`M${p(0.88, -0.2)}L${p(1.18, 0.12)}L${p(0.88, 0.12)}Z`, ['#fff', '#8d92a4']]; }), ['M-.09 -.66L.09 -.66L.09 .66L-.09 .66Z', ['#7a5a34', '#2c1c0e']], ['M-.17 -.2L.17 -.2L.17 .2L-.17 .2Z', ['#e7c98a', '#7c5c2a']]],
  kunai: [['M0 -1L.2 -.1L0 .16Z', ['#fff', '#7d879c']], ['M0 -1L-.2 -.1L0 .16Z', ['#c3ccde', '#4b5367']], ['M-.045 .1L.045 .1L.045 .72L-.045 .72Z', ['#3e4457', '#12141c']], ['M-.05 .2L.05 .26L.05 .3L-.05 .24ZM-.05 .36L.05 .42L.05 .46L-.05 .4ZM-.05 .52L.05 .58L.05 .62L-.05 .56Z', '#c9d2e4'], ['M0 .68A.15 .15 0 1 1 -.001 .68ZM0 .75A.08 .08 0 1 0 .001 .75Z', '#dfe5f2']],
  bow: [['M-.28 -1C.2 -.84 .56 -.5 .5 -.12L.56 0L.5 .12C.56 .5 .2 .84 -.28 1C.08 .78 .4 .46 .36 .14L.34 0L.36 -.14C.4 -.46 .08 -.78 -.28 -1Z', ['#fff', '#5d6b7a']], ['M.33 -.2L.6 -.2L.6 .2L.33 .2Z', ['#c9a36a', '#5b3d1c']], ['M-.29 -.98L-.27 -.98L-.27 .98L-.29 .98Z', '#eaffff']],
  claw: [-0.62, -0.2, 0.22, 0.64].map((x, i): [string, string | [string, string]] => [`M${x - 0.1} .5C${x - 0.14} -.1 ${x - 0.02} -.6 ${x + 0.16} ${-0.96 + Math.abs(i - 1.5) * 0.1}C${x + 0.14} -.5 ${x + 0.12} 0 ${x + 0.1} .5Z`, ['#fff', '#686f80']]).concat([['M-.8 .46L.82 .46L.7 .72L.3 .98L-.3 .98L-.7 .72Z', ['#c6ccd9', '#393e4b']], ['M-.66 .54L.68 .54L.62 .62L-.6 .62Z', '#f4f6fb']] as [string, string | [string, string]][]),
  lyre: [['M-.26 .9C-.86 .5 -.5 -.2 -.72 -.94C-.58 -1.02 -.46 -.9 -.44 -.76C-.36 -.2 -.56 .3 -.16 .62L.16 .62C.56 .3 .36 -.2 .44 -.76C.46 -.9 .58 -1.02 .72 -.94C.5 -.2 .86 .5 .26 .9Z', ['#fff2bd', '#94631c']], ['M-.7 -.74L.7 -.74L.7 -.64L-.7 -.64Z', ['#ffe9a4', '#8b5a16']], ...[-0.28, -0.14, 0, 0.14, 0.28].map((x): [string, string] => [`M${x - 0.009} -.66L${x + 0.009} -.66L${x * 0.62 + 0.009} .64L${x * 0.62 - 0.009} .64Z`, '#fffbe8'])],
  rifle: [['M-1 -.06L-.62 -.14L-.6 .06L-.94 .2L-1 .18Z', ['#6b7383', '#1d2129']], ['M-.64 -.16L.34 -.16L.34 .02L-.64 .04Z', ['#8d95a6', '#20242d']], ['M.34 -.12L.74 -.12L.74 -.0L.34 0Z', ['#5f6777', '#1b1f27']], ['M.74 -.09L1 -.09L1 -.045L.74 -.045Z', ['#c3cad8', '#454c5a']], ['M.1 .02L.2 .4L.04 .44L-.08 .04Z', ['#7a8292', '#1b1e26']], ['M-.4 .04L-.28 .04L-.36 .34L-.5 .31Z', ['#59606f', '#15181e']], ['M-.24 -.32L.16 -.32L.16 -.2L-.24 -.2ZM-.16 -.21L.08 -.21L.08 -.15L-.16 -.15Z', ['#aab2c2', '#272c36']], ['M-.6 -.13L.3 -.13L.3 -.105L-.6 -.105Z', '#e6ebf5']],
  sniper: [['M-1 -.08L-.6 -.13L-.58 .06L-.9 .2L-1 .16Z', ['#7a705c', '#241e14']], ['M-.62 -.15L.24 -.13L.24 0L-.62 .05Z', ['#99907a', '#2b2519']], ['M.24 -.105L1 -.095L1 -.055L.24 -.045Z', ['#cfd4de', '#444a56']], ['M.9 -.12L1 -.12L1 -.03L.9 -.03Z', '#aeb5c3'], ['M-.42 -.36L.22 -.36L.26 -.4L.26 -.2L.22 -.24L-.42 -.24L-.46 -.2L-.46 -.4Z', ['#a5acba', '#20242c']], ['M-.26 -.25L-.2 -.25L-.2 -.13L-.26 -.13ZM.02 -.25L.08 -.25L.08 -.12L.02 -.12Z', '#6f7684'], ['M-.44 .03L-.34 .03L-.4 .28L-.52 .26Z', ['#6d6452', '#1f1a11']], ['M.5 -.05L.54 -.05L.44 .38L.4 .38ZM.52 -.05L.56 -.05L.68 .38L.64 .38Z', '#7f8694'], ['M-.14 .02L.02 .01L.02 .16L-.12 .18Z', ['#7d8492', '#1d2027']]],
  lmg: [['M-1 -.08L-.6 -.15L-.58 .06L-.94 .19L-1 .16Z', ['#646b78', '#1a1d24']], ['M-.62 -.2L.3 -.2L.3 .04L-.62 .06Z', ['#8a919f', '#1f232b']], ['M.3 -.15L.72 -.13L.72 -.01L.3 .02Z', ['#5b626f', '#191c23']], ['M.72 -.1L1 -.1L1 -.045L.72 -.045Z', ['#c0c6d2', '#3f4552']], ['M-.18 .04L.18 .04L.2 .38L-.2 .38Z', ['#7b8a5e', '#23291a']], ['M-.44 .05L-.32 .05L-.4 .32L-.52 .29Z', ['#565d6a', '#14161c']], ['M.6 -.03L.64 -.03L.52 .42L.48 .42ZM.62 -.03L.66 -.03L.8 .42L.76 .42Z', '#757c89'], ['M-.2 -.3L.16 -.3L.16 -.2L-.2 -.2Z', ['#9aa1af', '#2a2e37']], ...Array.from({ length: 6 }, (_, i): [string, string] => [`M${0.34 + i * 0.06} -.14L${0.37 + i * 0.06} -.14L${0.37 + i * 0.06} -.0L${0.34 + i * 0.06} -.0Z`, '#12141a'])],
};
FACES.other = FACES.sword;
export function drawArm(kind: string): ImageData {
  const F = FACES[kind] || FACES.sword, wide = /rifle|sniper|lmg/.test(kind), c = new OffscreenCanvas(wide ? 640 : 480, wide ? 480 : 640), g = c.getContext('2d') as G;
  g.translate(c.width / 2, c.height / 2); g.scale(wide ? 300 : 300, 300);
  for (const [d, col] of F) { const p = P(d); if (typeof col === 'string') g.fillStyle = col; else { const l = g.createLinearGradient(-0.4, -1, 0.5, 1); l.addColorStop(0, col[0]); l.addColorStop(1, col[1]); g.fillStyle = l; } g.fill(p, 'evenodd'); g.lineWidth = 0.008; g.strokeStyle = '#0008'; g.stroke(p); }
  return g.getImageData(0, 0, c.width, c.height);
}
/** 星兽、星座里的轮廓：一条线稿变成“灵体”用的底图（身子半透明、线条亮） */
export function drawSpirit(d: string, detail = true, z = 1): ImageData {
  const c = new OffscreenCanvas(512, 512), g = c.getContext('2d') as G, p = P(d);
  g.translate(256, 256); g.scale(232 * z, 232 * z); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = 'rgb(120,120,120)'; g.fill(P('M' + d.split('M')[1]));
  if (detail) { g.strokeStyle = '#fff'; g.lineWidth = 0.022 / z; g.stroke(p); }
  return g.getImageData(0, 0, 512, 512);
}

/* ---------- 怎么打光 ---------- */
export const PROP_VS = `layout(location=0) in vec2 a;uniform vec2 uO,uS,uZ;uniform float uR,uCam,uPad;uniform vec3 uPos;uniform mat3 uM;out vec2 u;out vec3 wp;
void main(){vec2 q=a*uPad;u=vec2(q.x*.5+.5,.5-q.y*.5);vec3 P=uM*vec3(q*uZ,0.)+uPos;wp=P;float z=uCam/max(uCam-P.z,.12);gl_Position=vec4((uO+P.xy*z*uR)/uS*2.-1.,0.,1.);}`;
export const PROP_FS = `in vec2 u;in vec3 wp;/* uMet 像金属几成（照出屋子里的灯）；uSide 侧面那几层：给它厚度；uBl 虚成什么样；uShw 只画影子 */uniform float uMet,uSide,uBl,uShw,uSpin;/* 一对里只画一把：斜缝的两头、哪一边 */uniform vec3 uHalf;uniform vec3 uKy,uRm;uniform sampler2D uIm,uNo,uN;uniform mat3 uM;uniform vec3 cA,cB,cW,uL,uTone;uniform float uK,uT,uEm,uRim,uSweep,uDis,uHalo,uSpirit,uFl,uGh,uInk,uCrop,uOut;out vec4 o;
float lum3(vec3 c){return dot(c,vec3(.32,.5,.18));}float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
${ENV}void main(){vec2 v=clamp(u,0.,1.);
if(uHalo>0.){float a=0.;for(int i=0;i<12;i++){float t=float(i)*2.39996,r=sqrt((float(i)+.5)/12.)*.105;vec2 q=u+vec2(cos(t),sin(t))*r*vec2(1.3,1.);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<uOut)a+=textureLod(uIm,q,3.2).a;}a/=12.;float fl=.72+.5*n1(vec2(u.x*5.,u.y*7.+uT*1.6))*1.1;o=vec4((cA*a*1.5+mix(cA,cW,.5)*pow(a,3.)*1.5)*fl*uHalo*uK,0.);return;}
if(u.x<0.||u.x>1.||u.y<0.||u.y>uOut)discard;if(uHalf.z!=0.&&(u.x-mix(uHalf.x,uHalf.y,u.y))*uHalf.z<0.)discard;if((uCrop<0.?u.x<-uCrop:u.x>uCrop)&&abs(u.y-.5)<.462)discard;if(uShw>0.){float a=0.;for(int i=0;i<6;i++){float w=float(i)*1.047;a+=textureLod(uIm,v+vec2(cos(w),sin(w))*.028,3.6).a;}o=vec4(0.,0.,0.,a/6.*uShw*uK);return;}vec4 t=texture(uIm,v,uBl);if(t.a<.01)discard;if(uGh>0.&&uDis<=0.){o=vec4(mix(cA,cW,.4)*t.a*uGh*uK,0.);return;}if(uSide>0.){vec4 g=texture(uNo,v);float e=pow(1.-g.w,1.6);o=vec4((t.rgb*uTone*(.05+.22*uSide)+(uRm*.35+uKy*.10)*e*uSide)*uK,uK)*t.a;return;}vec4 n=texture(uNo,v);float nz=n1(u*vec2(9.,13.))*.62+n1(u*vec2(31.,41.))*.38;float burn=0.;
if(uDis>0.){float th=uDis*1.25-.12;if(nz<th)discard;burn=smoothstep(th+.16,th,nz);}
if(uGh>0.){o=vec4(mix(cA,cW,.4)*t.a*uGh*uK,0.);return;}
vec3 N=normalize(uM*vec3(n.xy*2.-1.,.75)),L=normalize(uL-wp),V=normalize(vec3(0.,0.,3.2)-wp),H=normalize(L+V);float df=max(dot(N,L),0.),sp=pow(max(dot(N,H),0.),46.),fr=pow(1.-max(dot(N,V),0.),2.6);float e=pow(1.-n.w,2.2);vec3 b=t.rgb;
if(uSpirit>.5){float fl=n1(vec2(u.x*4.,u.y*4.+uT*.7))*.6+n1(vec2(u.x*11.,u.y*11.+uT*1.2))*.4,fur=n1(vec2(u.x*30.+fl*3.,u.y*9.-uT*.5));float ln=smoothstep(.55,.95,b.r),lt=max(0.,dot(N,L)),ed=pow(1.-n.w,3.);vec3 c=mix(cA,cB,fl)*(.10+.95*fl*fl+.35*lt)*(.35+.65*fur)*(.5+.5*n.w)+mix(cA,cW,.5)*(ln*.34*(.35+fl)+ed*(.25+1.1*lt))+cW*burn*4.;c*=.75+uEm;float gone=smoothstep(1.,.5,u.y+(fl-.5)*.55);o=vec4(c*t.a*uK*gone,.2*t.a*uK*gone);return;}
b*=uTone;vec3 R=reflect(-V,N);float amb_=smoothstep(-.3,.7,R.y)*.5+.5*pow(.5+.5*sin(R.x*5.+R.y*3.+uT*.6),6.);
float K=1.-uInk;vec3 c=b*(.24+1.25*df+.32*amb_)+b*b*uEm*2.2+(cW*.75+.25)*sp*mix(2.6,.8,uInk)+cA*(fr*mix(.8,.12,uInk)+e*uRim*1.5*K)+mix(cA,cW,.5)*e*uRim*.5*K;
/* 黑的兵器：身子是黑的，只在边上勾一线光 */c*=1.-.35*uInk;c+=mix(cA,cW,.3)*pow(e,6.)*uRim*1.1*uInk;
if(uMet>0.){vec3 er=env(R,uSpin,uKy,uRm),bb=mix(b,vec3(lum3(b)),.12);/* 黑的地方是黑漆：只映出灯的正中间，不蒙一层灰 */vec3 gl=max(er-.55,0.);c=mix(c,bb*(.10+.55*df)+er*bb*1.35*(.55+.45*n.z)+gl*gl*.05+uKy*sp*(.25+1.6*lum3(b))+uRm*(fr*.8+e*.75)*(.25+.75*smoothstep(.02,.35,lum3(b))),uMet*(1.-.35*uInk));}
float sw=exp(-sq((u.y+u.x*.35-uSweep)*mix(8.5,13.,uMet)));c+=(cW*.9+b*.8)*sw*(.35+1.5*n.z)*(1.-.72*uInk)*mix(1.,.12+.75*smoothstep(.0,.5,lum3(b)),uMet);c+=mix(cB,cW,burn)*burn*5.;{float fl_=uFl*(1.-.75*uInk);c=mix(mix(c,cW*3.2,fl_),c*(1.+2.6*fl_)+cW*(.05+1.1*e)*fl_+cW*2.6*fl_*fl_,uMet>0.?1.:0.);}if(uOut<1.)c+=mix(cA,cW,.5)*1.6*exp(-(uOut-u.y)*70.);o=vec4(c*uK,uK)*t.a;}`;

/** 带子：光丝、水流、龙身、长鞭、火尾巴、藤条。顶点由外面排好 */
export const BAND_VS = `layout(location=0) in vec4 a;layout(location=1) in vec2 b;uniform vec2 uO,uS;uniform float uR;out vec2 v;out vec2 k;void main(){v=a.zw;k=b;gl_Position=vec4((uO+a.xy*uR)/uS*2.-1.,0.,1.);}`;
export const BAND_FS = `in vec2 v;in vec2 k;uniform sampler2D uN;uniform vec3 cA,cB,cW;uniform float uT,uK,uLen,uSd,uR;uniform int uMat;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){float y=v.y,u=v.x,a=k.x*uK;vec3 c=vec3(0.);float al=0.;
if(uMat==0){float g=exp(-y*y*90.)*2.6+exp(-y*y*14.)*.9,h=(1.-abs(y));c=cW*exp(-y*y*110.)*2.4+mix(cA,cW,.25)*exp(-y*y*16.)*1.1+cA*h*h*.32;float p=pow(.5+.5*sin(u*uLen*7.-uT*9.),6.);c*=.72+.7*p;}
else if(uMat==1){float z=sqrt(max(0.,1.-y*y));vec2 q=vec2(u*uLen*1.8-uT*1.7,y*1.2+uSd*9.);float n=n1(q*2.)*.6+n1(q*5.)*.4,m=n1(vec2(q.x*1.1,y*3.+n*2.));vec3 N=normalize(vec3((n-.5)*1.6,y+(m-.5)*1.1,z*.9+.1));float fr=pow(1.-max(N.z,0.),2.),sp=pow(max(0.,dot(N,normalize(vec3(-.3,.62,.72)))),22.);c=mix(cA*.5,cB,m)*(.32+.7*n)+mix(cA,cW,.7)*fr*1.35+cW*sp*2.8;al=.42+.3*fr;float ed=smoothstep(1.,.86,abs(y)+(n-.5)*.24);c*=ed;al*=ed;}
else if(uMat==2){float z=sqrt(max(0.,1.-y*y));vec2 g=vec2(u*uLen*8.,asin(clamp(y,-1.,1.))*2.6);g.y+=.5*step(1.,mod(g.x,2.));vec2 f=fract(g)-.5;float d=length(f-vec2(-.28,0.));float s=smoothstep(.72,.35,d),ed=exp(-abs(d-.62)*14.);vec3 N=normalize(vec3(f.x*.7,y*.9+f.y*.7,z+.2));float df=max(0.,dot(N,normalize(vec3(-.3,.75,.55)))),sp=pow(df,18.);float bel=smoothstep(.35,.8,-y);c=mix(cA,cB,bel)*(.14+.95*df)*(.55+.6*s)+cW*sp*1.7+mix(cA,cW,.5)*(ed*.35+pow(1.-z,2.)*1.1);float ru=pow(.5+.5*sin(u*uLen*2.4-uT*4.),10.);c+=cA*ru*.9;al=1.;}
else if(uMat==3){float z=sqrt(max(0.,1.-y*y));float br=abs(fract(u*uLen*5.+y*.35)-.5)*2.;float df=max(0.,y*.5+.62)*z;c=mix(vec3(.05,.03,.07),cA*.4,.4)*(.3+1.3*df)*(.55+.6*br)+cW*pow(df,9.)*.9+mix(cA,cW,.65)*exp(-sq((br-.02)*9.))*1.2;float pu=pow(.5+.5*sin(u*uLen*3.-uT*13.),9.);c+=cA*pu*2.2;al=1.;}
else if(uMat==4){float n=n1(vec2(u*uLen*2.2-uT*1.5,y*1.7+uSd*9.))*.6+n1(vec2(u*uLen*5.-uT*2.7,y*4.))*.4;float e=1.-abs(y);float d=clamp(e*1.5-(1.-n)*(.45+u*.75),0.,1.);c=mix(cA,cB,n*e)*d*1.7+cW*pow(d*n*1.35,3.)*2.4+cA*exp(-abs(abs(y)-.72)*12.)*.22;al=d*.28;}
else if(uMat==7){float q=u*uLen*2.6,i=floor(q),f=fract(q)-.5;float od=mod(i,2.);vec2 g=vec2(f*1.0,y);float d;if(od<.5){vec2 e=abs(g)-vec2(.30,.18);d=abs(length(max(e,0.))-.34)-.2;}else{vec2 e=abs(g)-vec2(.46,.0);d=length(max(e,0.))-.17;}float m=smoothstep(.05,-.03,d);float z=sqrt(clamp(-d/.2,0.,1.));float hl=pow(max(0.,z*.7+(y*.5+.2)),6.);c=mix(cA*.25,mix(cB,cW,.4),z)*(.25+1.1*z*(y*.35+.65))+cW*hl*1.5+cA*(1.-z)*1.1;float pu=pow(.5+.5*sin(q*.9-uT*9.),12.);c+=mix(cA,cW,.5)*pu*1.8;c*=m;al=m;c+=cA*exp(-max(d,0.)*9.)*.25*(1.-m);}
else if(uMat==13){/* 实心的一小块：眼睛、牙、鼻头、舌头。cA 亮面 cB 暗面，cW 高光 */float e=1.-y*y;c=mix(cB,cA,smoothstep(-.9,.7,y*.6+e*.5))+cW*pow(max(0.,1.-abs(y-.35)*2.2),4.)*uLen;al=smoothstep(1.,.86,abs(y));c*=al;}
else if(uMat==12){/* 火刺：一根一根实的，根上白热，身子橙，边和尖是红的，尖上燎着 */float n=n1(vec2(u*uLen*2.6-uT*2.1,y*1.4+uSd*9.))*.65+n1(vec2(u*uLen*7.-uT*4.4,y*3.+uSd*5.))*.35;float e=1.-abs(y);float d=smoothstep(.02,.30,e-(1.-n)*(.18+.62*u));float hot=clamp(e*1.35*(1.05-u)+(n-.5)*.5,0.,1.);c=mix(cA*.75,cB,smoothstep(.10,.62,hot))*d*1.15;c+=cW*pow(hot,2.6)*d*1.5;c+=cA*smoothstep(.34,.12,e)*d*.5;al=d*.8*(1.-.5*u);}
else if(uMat==8){float q=u*uLen*2.2-uT*.5,f=fract(q)-.5;float e=smoothstep(1.,.97,abs(y));vec2 h=vec2(fract(q*5.)-.5,abs(y)-.82);float ho=step(max(abs(h.x)*.9,abs(h.y)*4.2),.30);float fr=step(abs(f),.44)*step(abs(y),.62);float n=n1(vec2(floor(q)*3.7,y*2.+f*3.))*.6+n1(vec2(floor(q)*7.1+f*9.,y*5.))*.4;c=vec3(.035,.03,.045)+cA*.05*(y+1.);c=mix(c,mix(cA,cB,n)*(.25+1.6*n*n)+cW*pow(n,5.)*3.,fr);c=mix(c,cW*1.6,ho);c+=cW*pow(max(0.,1.-abs(y-.3-.4*sin(u*6.+uT))*3.),6.)*.5;c*=e;al=e;}
else if(uMat==9){float f=sin(y*15.+sin(u*uLen*1.6+uT*.9)*1.2+sin(u*uLen*4.-uT*.5)*.35)*.5+.5;float n=n1(vec2(y*30.,u*uLen*3.));float s=pow(f,1.6);c=cA*(.10+.95*s)*(.75+.35*n)+mix(cA,cW,.4)*pow(f,9.)*.55+cB*exp(-abs(y+.93)*26.)*1.5;al=1.;}
else if(uMat==6){float z=sqrt(max(0.,1.-y*y));float n=n1(vec2(u*uLen*9.,y*2.5+uSd*9.))*.6+n1(vec2(u*uLen*24.,y*6.))*.4;float df=max(0.,y*.55+z*.6),sp=pow(max(0.,y*.6+z*.72),16.);c=mix(cA*.35,cB*.8,n)*(.16+1.05*df)+cW*sp*.75+mix(cA,cW,.4)*pow(1.-z,1.6)*1.1;c+=mix(cA,cW,.3)*pow(.5+.5*sin(u*uLen*2.2-uT*3.),14.)*1.1;al=1.;}
else if(uMat==17){/* 一道从窗口斜进来的光：边是虚的，里头有浮尘 */float n=n1(vec2(y*2.3+uSd*9.+uT*.05,u*1.2-uT*.04))*.6+n1(vec2(y*7.-uT*.09,u*3.+uSd*4.))*.4,e=1.-y*y;c=mix(cA,cW,.45)*e*e*(.35+.9*n)*.5;}
else if(uMat==18){/* 刀光：一丝丝顺着扫过去的方向，尖那一侧最亮，刃现在在的地方是一线白 */float q=y*.5+.5,n=n1(vec2(q*17.+uSd*9.,u*1.2))*.62+n1(vec2(q*52.+uSd*5.,u*2.))*.38,s=smoothstep(.40,.86,n+.24*q*q);float rim=exp(-(1.-q)*26.),lead=exp(-(1.-u)*20.),in_=smoothstep(0.,.35,q);c=mix(cA,cW,.18+.5*s*q)*(s*.85*q*in_+.16*q*q)+mix(cA,cW,.85)*rim*(.7+1.1*u)+cW*lead*(.35+.6*q)*in_;c*=smoothstep(1.,.985,abs(y))*smoothstep(-.10,.22,q-(1.-u)*(.92+.08*n));}
else if(uMat==16){/* 影子 */float e=1.-abs(y);al=e*e*(3.-2.*e);}
else if(uMat==14||uMat==15){vec2 g=normalize(vec2(dFdx(v.y),dFdy(v.y)));float z=sqrt(max(0.,1.-y*y));vec3 N=normalize(vec3(g*y,z+.02)),L=normalize(vec3(-.45,.72,.55)),R=reflect(vec3(0.,0.,-1.),N);float df=max(dot(N,L),0.),sp=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),30.);al=smoothstep(1.,.90,abs(y));
if(uMat==14){/* 藤：一道道拧着的老皮，几处青苔 */float ph=u*uLen,rd=n1(vec2(y*4.5+ph*1.7+uSd*9.,ph*2.1))*.6+n1(vec2(y*11.+ph*3.4,ph*5.3+uSd*3.))*.4,ms=smoothstep(.45,.75,n1(vec2(y*2.+4.+uSd*7.,ph*1.7)));c=mix(cA,cB,ms)*(.09+1.05*df)*(.32+1.15*rd*rd*1.4)+cW*(sp*.35*rd+pow(1.-z,2.6)*.30);}
else{/* 金丝：照得出灯的细金属 */float e=.10+1.9*exp(-sq((R.x*.8+R.y*.35-.55)*5.))+.8*exp(-sq((R.x+.6)*7.))+1.*exp(-sq((R.y-.78)*6.));c=cA*e*1.15+cW*pow(e*.52,3.);}c*=al;}
else if(uMat==10){float x=abs(y)*k.y*uR,s=max(.62,uLen*(.42+.4*min(k.x,1.4))),e=1.-abs(y);float core=exp(-x*x/(2.*s*s)),h=1./(1.+x*x/(s*s*7.));c=cW*core*2.6+mix(cA,cW,.42)*h*e*.55+cA*e*e*e*.3;}
else if(uMat==11){float n=n1(vec2(y*4.+uSd*7.,u*uLen*1.3-uT*.35))*.5+n1(vec2(y*15.+uSd*3.,u*uLen*2.2-uT*.6))*.5,e=1.-y*y;float ed=smoothstep(0.,.5,e+(n-.5)*.7);c=mix(cA,cW,.25+.5*n)*(.2+.9*n*n)*(.55+.45*e)+cW*pow(max(0.,y*.6+.4),3.)*.3;float en=smoothstep(.02,.3,u)*(1.-smoothstep(.8,1.,u));c*=ed*(.3+.7*u)*en;al=ed*.22*en;}
else{c=cW*exp(-y*y*60.)*1.7+cA*exp(-y*y*9.)*.8;c*=.35+.65*pow(.5+.5*sin(u*uLen*5.-uT*5.),2.);}
o=vec4(c*a,al*a);}`;

/* ---------- 道具：齿轮、钟、面具、书…… 一块块带明暗的面，打光以后就是立体的 ---------- */
type Face = [string, string | [string, string]];
const ring = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const pt = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`;
const petal = (r0: number, r1: number, a: number, w: number) => `M${pt(r0, a - w * 0.5)}C${pt(r1 * 0.75, a - w)} ${pt(r1 * 1.05, a - w * 0.55)} ${pt(r1, a)}C${pt(r1 * 1.05, a + w * 0.55)} ${pt(r1 * 0.75, a + w)} ${pt(r0, a + w * 0.5)}Z`;
const circ = (r: number, x = 0, y = 0) => `M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}Z`;
const ICONS: Record<string, Face[]> = {
  gear: [['M' + ring(48, (i) => (i ? 'L' : '') + pt(i % 4 < 2 ? 1 : 0.8, (i / 48) * 6.2832)) + 'Z' + circ(0.26), ['#fff2d0', '#6b4a22']], [circ(0.66) + circ(0.52), ['#8d6a3a', '#fff0c4']], ...Array.from({ length: 6 }, (_, i): Face => [circ(0.085, Math.cos(i * 1.047) * 0.39, Math.sin(i * 1.047) * 0.39), '#2c1d0c'])],
  rose: [...[[1, 5, 0.72], [0.84, 5, 0.7], [0.66, 5, 0.72], [0.47, 4, 0.8], [0.29, 3, 0.95]].flatMap(([r, n, w], j) => Array.from({ length: n }, (_, i): Face => [petal(0.04, r, (i / n) * 6.2832 + j * 0.62, w), [['#ff7d95', '#7d0c26'], ['#ff5f7c', '#64081e'], ['#f64566', '#520618'], ['#e93257', '#430413'], ['#ff6a86', '#5a0719']][j] as [string, string]])), [circ(0.07), '#3a0310']],
  blackrose: [...[[1, 5, 0.72], [0.84, 5, 0.7], [0.66, 5, 0.72], [0.47, 4, 0.8], [0.29, 3, 0.95]].flatMap(([r, n, w], j) => Array.from({ length: n }, (_, i): Face => [petal(0.04, r, (i / n) * 6.2832 + j * 0.62, w), ['#6d6382', '#0c0912']]))],
  lotus: [['M0 -1C.42 -.62 .52 -.1 .34 .4C.22 .74 .1 .92 0 1C-.1 .92 -.22 .74 -.34 .4C-.52 -.1 -.42 -.62 0 -1Z', ['#fff', '#e58bb4']], ['M0 -.9C.1 -.4 .1 .4 0 .96C-.1 .4 -.1 -.4 0 -.9Z', ['#fff3b8', '#ffb7d0']]],
  mask: [['M-.78 -.72C-.3 -.9 .3 -.9 .78 -.72C.86 .1 .56 .76 0 1C-.56 .76 -.86 .1 -.78 -.72Z', ['#fff', '#a48f6c']], ['M-.55 -.26C-.42 -.5 -.2 -.46 -.1 -.22C-.24 -.1 -.42 -.1 -.55 -.26ZM.55 -.26C.42 -.5 .2 -.46 .1 -.22C.24 -.1 .42 -.1 .55 -.26ZM-.42 .26C-.14 .4 .14 .4 .42 .26C.34 .7 -.34 .7 -.42 .26Z', '#120608'], ['M-.6 -.5C-.44 -.66 -.22 -.62 -.08 -.48L-.1 -.42C-.24 -.54 -.42 -.56 -.58 -.44ZM.6 -.5C.44 -.66 .22 -.62 .08 -.48L.1 -.42C.24 -.54 .42 -.56 .58 -.44Z', '#c79a3e'], ['M-.05 -.2L.05 -.2L.1 .12L-.1 .12Z', ['#fff', '#c4ae88']]],
  mask2: [['M-.78 -.72C-.3 -.9 .3 -.9 .78 -.72C.86 .1 .56 .76 0 1C-.56 .76 -.86 .1 -.78 -.72Z', ['#cfd8f2', '#4b5478']], ['M-.55 -.2C-.42 -.34 -.2 -.4 -.1 -.32C-.16 -.12 -.42 -.06 -.55 -.2ZM.55 -.2C.42 -.34 .2 -.4 .1 -.32C.16 -.12 .42 -.06 .55 -.2ZM-.4 .62C-.3 .3 .3 .3 .4 .62C.14 .46 -.14 .46 -.4 .62Z', '#06070f'], ['M-.42 -.06L-.36 -.06L-.38 .36L-.42 .36Z', '#8fc4ff']],
  bell: [['M-.09 -.86L.09 -.86L.13 -.7L-.13 -.7Z', ['#fff1bd', '#8a641f']], ['M0 -.74C.44 -.72 .46 -.3 .5 .1C.54 .4 .7 .5 .8 .66L-.8 .66C-.7 .5 -.54 .4 -.5 .1C-.46 -.3 -.44 -.72 0 -.74Z', ['#ffe9a8', '#6d4712']], ['M-.84 .62L.84 .62L.84 .74L-.84 .74Z', ['#fff4cc', '#9a7024']], ['M-.52 .2L.52 .2L.53 .28L-.53 .28ZM-.46 -.3L.46 -.3L.47 -.24L-.47 -.24Z', '#fff2c0'], [circ(0.14, 0, 0.86), ['#fff0b4', '#7a5215']], [circ(0.12, 0, -0.9) + circ(0.06, 0, -0.9), '#e8c468']],
  coin: [[circ(0.98), ['#fff6c8', '#9a6a12']], [circ(0.82) + circ(0.75), ['#8a5c0e', '#ffe690']], ['M0 -.6L.15 -.19L.58 -.18L.24 .08L.36 .5L0 .25L-.36 .5L-.24 .08L-.58 -.18L-.15 -.19Z', ['#fff9da', '#b07c1c']]],
  chip: [[circ(0.98), ['#ff8a8a', '#7c0c1c']], [Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.2832; return `M${pt(0.98, a - 0.16)}L${pt(0.98, a + 0.16)}L${pt(0.7, a + 0.16)}L${pt(0.7, a - 0.16)}Z`; }).join(''), '#fff5ea'], [circ(0.62) + circ(0.56), '#ffe9c0'], ['M0 -.36C.16 -.14 .36 0 .36 .16C.36 .32 .18 .34 .07 .22L.13 .4L-.13 .4L-.07 .22C-.18 .34 -.36 .32 -.36 .16C-.36 0 -.16 -.14 0 -.36Z', '#fff5ea']],
  pageL: [['M1 -.72C.6 -.92 -.2 -.9 -1 -.74L-1 .74C-.2 .58 .6 .56 1 .76Z', ['#d9c79c', '#fffaea']], [Array.from({ length: 8 }, (_, i) => `M-.8 ${-0.5 + i * 0.14}C-.2 ${-0.62 + i * 0.14} .4 ${-0.64 + i * 0.14} .82 ${-0.5 + i * 0.14}L.82 ${-0.46 + i * 0.14}C.4 ${-0.6 + i * 0.14} -.2 ${-0.58 + i * 0.14} -.8 ${-0.46 + i * 0.14}Z`).join(''), '#6d573880']],
  heart: [['M0 .92C-1.55 -.2 -.78 -1.16 0 -.4C.78 -1.16 1.55 -.2 0 .92Z', ['#ffb3c4', '#a80f38']], ['M-.5 -.6C-.72 -.5 -.8 -.26 -.7 -.06C-.62 -.3 -.5 -.46 -.3 -.54C-.36 -.6 -.42 -.62 -.5 -.6Z', '#fff']],
  cross: [['M-.32 -.98L.32 -.98L.32 -.32L.98 -.32L.98 .32L.32 .32L.32 .98L-.32 .98L-.32 .32L-.98 .32L-.98 -.32L-.32 -.32Z', ['#fff', '#9ad8c4']], ['M-.2 -.84L.2 -.84L.2 -.2L.84 -.2L.84 .2L.2 .2L.2 .84L-.2 .84L-.2 .2L-.84 .2L-.84 -.2L-.2 -.2Z', ['#ff8d9c', '#c41e3a']]],
  flask: [['M-.2 -.96L.2 -.96L.2 -.3L.78 .7C.84 .86 .74 .98 .58 .98L-.58 .98C-.74 .98 -.84 .86 -.78 .7L-.2 -.3Z', ['#eafcff', '#6fa6b8']], ['M-.42 .22C-.2 .12 .16 .32 .42 .22L.7 .72C.74 .84 .68 .9 .56 .9L-.56 .9C-.68 .9 -.74 .84 -.7 .72Z', ['#7ff6ff', '#8b3bff']], ['M-.27 -1L.27 -1L.27 -.88L-.27 -.88Z', '#fff'], ['M-.1 -.8L-.04 -.8L-.04 -.28L-.44 .5L-.5 .48L-.1 -.32Z', '#fff']],
  shield: [['M0 -1C.3 -.8 .64 -.74 .86 -.74C.9 0 .66 .66 0 1C-.66 .66 -.9 0 -.86 -.74C-.64 -.74 -.3 -.8 0 -1Z', ['#eef4ff', '#48566f']], ['M0 -.84C.26 -.68 .54 -.62 .72 -.61C.75 0 .54 .54 0 .83Z', ['#8fb4e8', '#26405f']], ['M0 -.84C-.26 -.68 -.54 -.62 -.72 -.61C-.75 0 -.54 .54 0 .83Z', ['#c5dcff', '#476a98']], ['M-.07 -.6L.07 -.6L.07 .6L-.07 .6ZM-.5 -.2L.5 -.2L.5 -.06L-.5 -.06Z', '#ffe6a8']],
  stamp: [['M-.2 -.98C.2 -1.06 .34 -.8 .24 -.6C.14 -.4 .14 -.2 .2 0L-.2 0C-.14 -.2 -.14 -.4 -.24 -.6C-.32 -.78 -.3 -.94 -.2 -.98Z', ['#e8a06a', '#5a2410']], ['M-.6 0L.6 0L.7 .3L-.7 .3Z', ['#f0b27e', '#6a2c14']], ['M-.86 .3L.86 .3L.86 .62L-.86 .62Z', ['#b0683c', '#3c160a']], ['M-.82 .62L.82 .62L.82 .74L-.82 .74Z', '#e0243a']],
  clapper: [['M-.9 -.24L.9 -.24L.9 .9L-.9 .9Z', ['#3a3f52', '#0c0e16']], ['M-.9 -.52L.9 -.52L.9 -.26L-.9 -.26Z', '#f4f6ff'], [ring(5, (i) => `M${-0.86 + i * 0.38} -.52L${-0.66 + i * 0.38} -.52L${-0.78 + i * 0.38} -.26L${-0.98 + i * 0.38} -.26Z`), '#10121a'], ['M-.92 -.58L.82 -.98L.88 -.74L-.86 -.34Z', '#e8ecfa'], [ring(5, (i) => { const x = -0.8 + i * 0.36, y = -0.61 - i * 0.083; return `M${x} ${y}L${x + 0.19} ${y - 0.044}L${x + 0.12} ${y + 0.21}L${x - 0.07} ${y + 0.254}Z`; }), '#10121a'], ['M-.74 0L.74 0L.74 .04L-.74 .04ZM-.74 .34L.74 .34L.74 .38L-.74 .38ZM-.1 .04L-.06 .04L-.06 .34L-.1 .34Z', '#cfd6ec']],
  lens: [[circ(1), ['#5a6278', '#10131c']], [circ(0.86) + circ(0.8), '#c9d2e8'], [circ(0.76), ['#0a1024', '#2a3f78']], [Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.2832; return `M${pt(0.7, a)}L${pt(0.7, a + 0.8)}L${pt(0.24, a + 1.1)}Z`; }).join(''), ['#38415c', '#0b0e18']], [circ(0.27), ['#a5c8ff', '#1c2a66']], [circ(0.1, -0.3, -0.34), '#fff']],
  quill: [['M.86 -1C.3 -.98 -.24 -.5 -.36 .16L-.52 .5L-.62 1L-.44 .62C.1 .56 .7 .1 .82 -.5C.7 -.42 .6 -.42 .5 -.44C.68 -.54 .84 -.74 .86 -1Z', ['#fff', '#8d9ad0']], ['M.7 -.84C.2 -.4 -.2 .1 -.46 .6L-.5 .58C-.26 .06 .14 -.46 .66 -.88Z', '#fdf6d8'], ['M-.62 1L-.54 .62L-.44 .66Z', '#e2b84c']],
  needle: [['M0 -1L.05 -.7L.075 .5L0 .7L-.075 .5L-.05 -.7Z', ['#ffd0d0', '#b00820']], ['M0 -1L.02 -.7L.02 .5L-.02 .5L-.02 -.7Z', '#fff'], ['M0 .5C.16 .54 .2 .68 .12 .8L0 1L-.12 .8C-.2 .68 -.16 .54 0 .5Z', ['#ff5a6c', '#5c0412']]],
  arrow: [['M0 -1L.15 -.62L.05 -.66L.05 .5L-.05 .5L-.05 -.66L-.15 -.62Z', ['#fffbe0', '#b67c12']], ['M.04 .34L.26 .56L.26 .98L.04 .74ZM-.04 .34L-.26 .56L-.26 .98L-.04 .74Z', ['#fff1b0', '#a06a10']]],
  horn: [['M.1 .6C-.5 .62 -.96 .2 -.9 -.36C-.88 -.7 -.7 -.92 -.5 -1C-.6 -.62 -.5 -.2 -.16 -.04C.1 .06 .3 .06 .42 .1L.36 .56Z', ['#fff6d4', '#8c5a14']], ['M-.5 -1C-.66 -.62 -.6 -.14 -.2 .1C-.5 .08 -.8 -.2 -.74 -.6C-.7 -.8 -.62 -.92 -.5 -1Z', '#fffbe6']],
  skull: [['M0 -.96C.6 -.96 .86 -.54 .82 -.1C.8 .2 .6 .3 .52 .42L.48 .8L.3 .92L-.3 .92L-.48 .8L-.52 .42C-.6 .3 -.8 .2 -.82 -.1C-.86 -.54 -.6 -.96 0 -.96ZM-.36 -.22A.24 .24 0 1 0 -.35 .24A.24 .24 0 1 0 -.36 -.22ZM.36 -.22A.24 .24 0 1 0 .37 .24A.24 .24 0 1 0 .36 -.22ZM0 .2L.1 .46L-.1 .46Z', ['#fff', '#6a7aa0']], ['M-.2 .6L-.17 .6L-.17 .9L-.2 .9ZM.17 .6L.2 .6L.2 .9L.17 .9ZM-.015 .6L.015 .6L.015 .9L-.015 .9Z', '#1a2036']],
  bfly: [['M-1 .02C-.8 -.5 -.2 -1 .5 -.98C1 -.94 1.02 -.5 .8 -.2C.6 .06 -.1 .16 -1 .1Z', ['#fff', '#7b3cff']], ['M-1 .06C-.3 .1 .5 .1 .66 .4C.78 .74 .3 1.02 -.1 .92C-.5 .8 -.84 .4 -1 .12Z', ['#8ff2ff', '#5a1fd0']], [circ(0.13, 0.56, -0.58) + circ(0.1, 0.28, 0.6) + 'M-.86 0C-.4 -.36 .1 -.6 .6 -.86L.62 -.82C.14 -.54 -.36 -.3 -.84 .05ZM-.86 .02C-.3 -.16 .3 -.24 .84 -.36L.84 -.31C.3 -.2 -.3 -.1 -.84 .07Z', '#1b0b3a'], [circ(0.06, 0.56, -0.58), '#fff']],
  tile: [['M-1 -1L1 -1L1 1L-1 1Z', ['#dfe8ff', '#5c6c94']], ['M-.86 -.86L.86 -.86L.86 .86L-.86 .86Z', ['#a8bfef', '#2c3a62']], ['M-.7 -.7L.7 -.7L.7 -.64L-.7 -.64Z', '#ffffff90']],
  sakura: [...Array.from({ length: 5 }, (_, i): Face => { const a = i * 1.2566; return [`M${pt(0.06, a)}C${pt(0.5, a - 0.62)} ${pt(1.02, a - 0.44)} ${pt(0.99, a - 0.13)}L${pt(0.84, a)}L${pt(0.99, a + 0.13)}C${pt(1.02, a + 0.44)} ${pt(0.5, a + 0.62)} ${pt(0.06, a)}Z`, ['#fff6f9', '#ff9dbb']]; }), ...Array.from({ length: 10 }, (_, i): Face => { const a = i * 0.6283 + 0.3; return [`M${pt(0.05, a - 0.3)}L${pt(0.36, a)}L${pt(0.05, a + 0.3)}Z`, '#ff5f8e']; }), [circ(0.1), '#ffd76a']],
  photo: [['M-.78 -1L.78 -1L.78 1L-.78 1Z', ['#fff', '#dcdce8']], ['M-.66 -.88L.66 -.88L.66 .56L-.66 .56Z', ['#8fd0ff', '#f6c9a0']], [circ(0.17, 0.3, -0.46), '#fff6cf'], ['M-.66 .56L-.66 .1L-.3 -.26L.04 .12L.24 -.06L.66 .34L.66 .56Z', ['#4a5f8a', '#1d2a48']], ['M-.66 .56L-.66 .36L-.1 .28L.66 .44L.66 .56Z', '#0f1830']],
  card: [['M-.7 -1L.7 -1L.7 1L-.7 1Z', ['#fff', '#d2c8ee']], ['M-.6 -.9L.6 -.9L.6 .9L-.6 .9ZM-.54 -.84L-.54 .84L.54 .84L.54 -.84Z', '#8a5bd8'], ['M0 -.5C.2 -.2 .48 -.02 .48 .2C.48 .42 .24 .44 .09 .28L.17 .54L-.17 .54L-.09 .28C-.24 .44 -.48 .42 -.48 .2C-.48 -.02 -.2 -.2 0 -.5Z', ['#4a1f96', '#160632']]],
  eye: [['M-1 0C-.56 -.66 .56 -.66 1 0C.56 .66 -.56 .66 -1 0Z', ['#fff', '#b9a6d8']], [circ(0.44), ['#d06bff', '#2a0a6a']], ...Array.from({ length: 22 }, (_, i): Face => { const a = (i / 22) * 6.2832; return [`M${pt(0.42, a - 0.05)}L${pt(0.42, a + 0.05)}L${pt(0.2, a)}Z`, '#ffd9ff']; }), [circ(0.2), '#0a0318'], [circ(0.09, -0.15, -0.17), '#fff'], ['M-1 0C-.56 -.66 .56 -.66 1 0C.58 -.5 -.58 -.5 -1 0Z', '#3a1766']],
  crown: [['M-.9 .5L-1 -.5L-.5 0L0 -.8L.5 0L1 -.5L.9 .5Z', ['#fff3b0', '#a06a10']], ['M-.9 .5L.9 .5L.86 .8L-.86 .8Z', ['#ffe88a', '#80540c']], [circ(0.09, 0, 0.64) + circ(0.08, -0.5, 0.64) + circ(0.08, 0.5, 0.64) + circ(0.1, 0, -0.82), '#ff4d6a']],
  lamp: [['M-.3 -.7L.3 -.7L.46 -.52L-.46 -.52Z', ['#8a6236', '#2c1a0c']], ['M-.4 -.52L.4 -.52L.46 .6L-.46 .6Z', ['#fff3c0', '#ff9a34']], ['M-.46 -.52L-.38 -.52L-.44 .6L-.52 .6ZM.46 -.52L.38 -.52L.44 .6L.52 .6ZM-.04 -.52L.04 -.52L.04 .6L-.04 .6Z', ['#7a5228', '#28170a']], ['M-.56 .6L.56 .6L.5 .8L-.5 .8Z', ['#8a6236', '#241408']], [circ(0.18, 0, -0.84) + circ(0.11, 0, -0.84), '#8a6236']],
  skate: [['M-.5 -.9L.1 -.9L.14 -.3C.4 -.2 .84 -.16 .86 .2L.86 .34L-.56 .34Z', ['#fff', '#8fa4c8']], ['M-.5 .34L-.36 .34L-.36 .6L-.5 .6ZM.5 .34L.64 .34L.64 .6L.5 .6Z', '#b9c6e0'], ['M-.78 .58L.86 .58C1 .58 1 .48 .98 .4L1.06 .4C1.12 .66 1 .74 .86 .74L-.78 .74Z', ['#fff', '#7f93b8']], ['M-.1 -.76L.12 -.74L.12 -.68L-.1 -.7ZM-.08 -.56L.13 -.54L.13 -.48L-.08 -.5ZM-.04 -.36L.16 -.32L.16 -.26L-.04 -.3Z', '#ff8fc4']],
};
export const ICON_NAMES = Object.keys(ICONS);
export function drawIcon(id: string): ImageData | null {
  const F = ICONS[id];
  if (!F) return null;
  const c = new OffscreenCanvas(384, 384), g = c.getContext('2d') as G;
  g.translate(192, 192); g.scale(168, 168);
  for (const [d, col] of F) { const p = P(d); if (typeof col === 'string') g.fillStyle = col; else { const l = g.createLinearGradient(-0.6, -1, 0.6, 1); l.addColorStop(0, col[0]); l.addColorStop(1, col[1]); g.fillStyle = l; } g.fill(p, 'evenodd'); g.lineWidth = 0.01; g.strokeStyle = '#0006'; g.stroke(p); }
  return g.getImageData(0, 0, 384, 384);
}
