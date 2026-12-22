// 文字对比：找出“改前 → 改后”到底动了哪几个字。
// 先去掉两头相同的部分，中间不长就逐字比（最长公共子序列），太长就整段算替换。
export type Piece = { t: 'same' | 'del' | 'ins'; s: string };

export function diffText(a: string, b: string): Piece[] {
  if (a === b) return a ? [{ t: 'same', s: a }] : [];
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let q = 0;
  while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
  const head = a.slice(0, p), tail = a.slice(a.length - q);
  const x = a.slice(p, a.length - q), y = b.slice(p, b.length - q);
  const mid = x.length * y.length <= 250_000 ? lcs(x, y) : [...(x ? [{ t: 'del' as const, s: x }] : []), ...(y ? [{ t: 'ins' as const, s: y }] : [])];
  return merge([...(head ? [{ t: 'same' as const, s: head }] : []), ...mid, ...(tail ? [{ t: 'same' as const, s: tail }] : [])]);
}

function lcs(x: string, y: string): Piece[] {
  const n = x.length, m = y.length;
  const w = m + 1;
  const dp = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * w + j] = x[i] === y[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
  const out: Piece[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { out.push({ t: 'same', s: x[i] }); i++; j++; }
    else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) { out.push({ t: 'del', s: x[i] }); i++; }
    else { out.push({ t: 'ins', s: y[j] }); j++; }
  }
  while (i < n) out.push({ t: 'del', s: x[i++] });
  while (j < m) out.push({ t: 'ins', s: y[j++] });
  return out;
}

export type Leaf = { path: string[]; before: unknown; after: unknown };
/** 一大块结构化内容里到底改了哪几项：一层层往里找，只列真的变了的 */
export function leafChanges(a: Record<string, unknown>, b: Record<string, unknown>, path: string[] = []): Leaf[] {
  const out: Leaf[] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    const o = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
    if (o(x) && o(y)) out.push(...leafChanges(x as Record<string, unknown>, y as Record<string, unknown>, [...path, k]));
    else out.push({ path: [...path, k], before: x, after: y });
  }
  return out;
}

/** 相邻同类合并；夹在改动中间的一两个相同字也并进去，读起来不碎 */
function merge(ps: Piece[]): Piece[] {
  const out: Piece[] = [];
  for (const p of ps) {
    const last = out[out.length - 1];
    if (last && last.t === p.t) last.s += p.s;
    else out.push({ ...p });
  }
  return out;
}

/** 改动有多大：0 没改，1 全换了 */
export function changeRatio(ps: Piece[]): number {
  let same = 0, all = 0;
  for (const p of ps) { all += p.s.length; if (p.t === 'same') same += p.s.length; }
  return all ? 1 - same / all : 0;
}
