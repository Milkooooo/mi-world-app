// 星图怎么摆。
// 人物：每个阵营一片圆形天区，天区之间按“谁和谁来往多”靠近、互不重叠；天区里的座位间距均匀，
//       再反复交换座位，直到连线最短、交叉最少、线不从别人身上穿过去。
// 世界线：正史在正中，越往外离正史越远（正史之内 → 从正史分出去的 → 各自独立的）。
// 全程固定随机种子：同一份档案每次打开都长一样。
import type { GEdge, Graph } from './graph';

export type Pt = { x: number; y: number };
export type Region = { key: string; label: string; x: number; y: number; r: number; hue: number; sat: number; loose?: boolean; solo?: boolean };
export type Ring = { rx: number; ry: number; label: string };
export type Layout = { pos: Map<string, Pt>; regions: Region[]; regionOf: Map<string, number>; rings: Ring[]; box: { x0: number; y0: number; x1: number; y1: number } };

export const UNIT = 64; // 相邻两颗星的理想间距

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* ---------- 换座位：连线最短、交叉最少 ----------
   坐标放在数字数组里算（不在 Map 里来回查），几千次试换在手机上也只要几十毫秒 */
type Move = { ids: string[]; next: Pt[] };
function* anneal(pos: Map<string, Pt>, edges: GEdge[], propose: () => Move | null, rounds: number, rand: () => number): Generator<void, void> {
  const ids = [...pos.keys()], N = ids.length, E = edges.length;
  const at = new Map(ids.map((id, i) => [id, i]));
  const X = new Float64Array(N), Y = new Float64Array(N);
  ids.forEach((id, i) => { X[i] = pos.get(id)!.x; Y[i] = pos.get(id)!.y; });
  const A = new Int32Array(E), B = new Int32Array(E), W = new Float64Array(E);
  const inc: number[][] = ids.map(() => []);
  edges.forEach((e, k) => { A[k] = at.get(e.a)!; B[k] = at.get(e.b)!; W[k] = e.cat === 'love' || e.cat === 'family' ? 1.5 : 1; inc[A[k]].push(k); inc[B[k]].push(k); });
  const near = UNIT * 0.3, near2 = near * near;
  // 一颗星压在一条线上要罚
  const onLine = (p: number, k: number) => {
    const ax = X[A[k]], ay = Y[A[k]], dx = X[B[k]] - ax, dy = Y[B[k]] - ay, px = X[p] - ax, py = Y[p] - ay;
    let t = (px * dx + py * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - t * dx, qy = py - t * dy, d2 = qx * qx + qy * qy;
    return d2 < near2 ? 3.2 * (1 - Math.sqrt(d2) / near) + 0.6 : 0;
  };
  const cross = (k: number, f: number) => {
    const a = A[k], b = B[k], c = A[f], d = B[f];
    if (a === c || a === d || b === c || b === d) return false;
    const abx = X[b] - X[a], aby = Y[b] - Y[a], cdx = X[d] - X[c], cdy = Y[d] - Y[c];
    return (abx * (Y[c] - Y[a]) - aby * (X[c] - X[a])) * (abx * (Y[d] - Y[a]) - aby * (X[d] - X[a])) < 0
      && (cdx * (Y[a] - Y[c]) - cdy * (X[a] - X[c])) * (cdx * (Y[b] - Y[c]) - cdy * (X[b] - X[c])) < 0;
  };
  const mark = new Int32Array(E);
  let stamp = 0;
  // 只算和被挪动的星有关的那部分代价
  const cost = (moved: number[]) => {
    stamp++;
    const mine: number[] = [];
    for (const i of moved) for (const k of inc[i]) if (mark[k] !== stamp) { mark[k] = stamp; mine.push(k); }
    let c = 0;
    for (let m = 0; m < mine.length; m++) {
      const k = mine[m], len = Math.hypot(X[A[k]] - X[B[k]], Y[A[k]] - Y[B[k]]) / UNIT;
      c += len * W[k] + len * len * 0.06;
      for (let f = 0; f < E; f++) if (mark[f] !== stamp && cross(k, f)) c += 2.2;
      for (let q = m + 1; q < mine.length; q++) if (cross(k, mine[q])) c += 2.2;
      for (let p = 0; p < N; p++) if (p !== A[k] && p !== B[k]) c += onLine(p, k);
    }
    for (const p of moved) for (let f = 0; f < E; f++) if (mark[f] !== stamp) c += onLine(p, f);
    return c;
  };
  for (let i = 0; i < rounds; i++) {
    if (i % 60 === 59) yield; // 每算一小段就让一让，别堵住界面
    const mv = propose();
    if (!mv) continue;
    const list = mv.ids.map((id) => at.get(id)!);
    if (!list.some((k) => inc[k].length)) continue;
    const before = cost(list);
    const put = (pts: Pt[]) => list.forEach((k, j) => { const p = pos.get(ids[k])!; X[k] = p.x = pts[j].x; Y[k] = p.y = pts[j].y; });
    const old = list.map((k) => ({ x: X[k], y: Y[k] }));
    put(mv.next);
    const after = cost(list);
    const T = 2.4 * (1 - i / rounds) ** 2;
    if (after > before && (T < 0.01 || rand() > Math.exp((before - after) / T))) put(old);
  }
}

const boxOf = (pts: { x: number; y: number; r?: number }[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { const r = p.r || 0; x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r); y0 = Math.min(y0, p.y - r); y1 = Math.max(y1, p.y + r); }
  return pts.length ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 0, y1: 0 };
};

/* ---------- 人物 ---------- */
const slotR = (i: number, n: number) => (n === 1 ? 0 : UNIT * 0.62 * Math.sqrt(i + (n < 5 ? 0.9 : 0.6)));
const regionR = (n: number) => (n === 1 ? UNIT * 0.5 : slotR(n - 1, n) + UNIT * 0.42);

export function* layoutPeople(g: Graph, aspect: number): Generator<void, Layout> {
  const rand = rng(g.nodes.length * 7919 + g.edges.length * 31 + 11);
  // 天区：每个阵营一个；散星里关系多的（比如谁都认识的主角）自己单独一块，其余的凑成一片
  type Area = Region & { ids: string[] };
  const areas: Area[] = [];
  const weight = new Map(g.nodes.map((n) => [n.id, n.weight]));
  for (const gr of g.groups) {
    if (!gr.loose) { areas.push({ key: gr.key, label: gr.label, hue: gr.hue, sat: gr.sat, x: 0, y: 0, r: regionR(gr.ids.length), ids: gr.ids }); continue; }
    const solo = g.groups.length > 1 ? gr.ids.filter((id) => (weight.get(id) || 0) >= 3) : [];
    const rest = gr.ids.filter((id) => !solo.includes(id));
    for (const id of solo) areas.push({ key: gr.key, label: '', hue: gr.hue, sat: gr.sat, x: 0, y: 0, r: regionR(1), ids: [id], loose: true, solo: true });
    if (rest.length) areas.push({ key: gr.key, label: gr.label, hue: gr.hue, sat: gr.sat, x: 0, y: 0, r: regionR(rest.length), ids: rest, loose: true });
  }
  const areaOf = new Map<string, number>();
  areas.forEach((ar, i) => ar.ids.forEach((id) => areaOf.set(id, i)));
  const n = areas.length;
  const pull = Array.from({ length: n }, () => new Float64Array(n));
  for (const e of g.edges) { const i = areaOf.get(e.a)!, j = areaOf.get(e.b)!; if (i !== j) { pull[i][j]++; pull[j][i]++; } }

  // 天区之间：从几十种随机开局里挑最紧凑、来往多的挨得最近的那种
  const GAP = UNIT * 0.5;
  let bestScore = Infinity;
  let best: Pt[] = areas.map(() => ({ x: 0, y: 0 }));
  const tries = n > 1 ? 26 : 1;
  for (let t = 0; t < tries; t++) {
    yield;
    const ps = areas.map(() => ({ x: (rand() - 0.5) * UNIT * 8 * aspect, y: (rand() - 0.5) * UNIT * 8 }));
    for (let it = 0; it < 120; it++) {
      const k = 0.09 * (1 - it / 160);
      for (let i = 0; i < n; i++) {
        let fx = (-ps[i].x / aspect) * 0.5, fy = -ps[i].y * aspect * 0.5;
        for (let j = 0; j < n; j++) if (pull[i][j]) { const w = Math.min(3, Math.sqrt(pull[i][j])); fx += (ps[j].x - ps[i].x) * w * 0.5; fy += (ps[j].y - ps[i].y) * w * 0.5; }
        ps[i].x += fx * k; ps[i].y += fy * k;
      }
      for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        // 上下叠放时多留一点：阵营名字写在天区顶上
        let dx = ps[j].x - ps[i].x, dy = (ps[j].y - ps[i].y) * 0.92;
        let d = Math.hypot(dx, dy);
        if (d < 0.01) { dx = rand() - 0.5; dy = rand() - 0.5; d = Math.hypot(dx, dy) || 1; }
        const need = areas[i].r + areas[j].r + (areas[i].solo || areas[j].solo ? GAP * 0.4 : GAP);
        if (d >= need) continue;
        const push = (need - d) / d / 2, wi = areas[j].r / (areas[i].r + areas[j].r);
        ps[i].x -= dx * push * 2 * wi; ps[i].y -= dy * push * 2 * wi; ps[j].x += dx * push * 2 * (1 - wi); ps[j].y += dy * push * 2 * (1 - wi);
      }
    }
    const b = boxOf(ps.map((p, i) => ({ ...p, r: areas[i].r })));
    const size = Math.max((b.x1 - b.x0) / aspect, b.y1 - b.y0) / UNIT;
    let links = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) links += pull[i][j] * Math.max(0, Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) - areas[i].r - areas[j].r) / UNIT;
    const score = size * 4 + links * 0.5;
    if (score < bestScore) { bestScore = score; best = ps; }
  }
  areas.forEach((ar, i) => { ar.x = best[i].x; ar.y = best[i].y; });

  // 天区里面：向日葵排法，间距均匀；再换座位、转角度
  const pos = new Map<string, Pt>();
  for (const ar of areas) {
    const turn = rand() * 6.28;
    ar.ids.forEach((id, i) => { const t = i * 2.39996 + turn, r = slotR(i, ar.ids.length); pos.set(id, { x: ar.x + Math.cos(t) * r, y: ar.y + Math.sin(t) * r }); });
  }
  const movable = areas.filter((ar) => ar.ids.length > 1 && ar.ids.some((id) => weight.get(id)));
  if (movable.length) {
    const pickArea = () => movable[Math.floor(rand() * movable.length)];
    const rounds = Math.min(5000, 1000 + g.edges.length * 80);
    yield* anneal(pos, g.edges, () => {
      const ar = pickArea();
      if (rand() < 0.07) { // 整片转一个角度
        const t = (rand() - 0.5) * 2.4, c = Math.cos(t), s = Math.sin(t);
        return { ids: ar.ids, next: ar.ids.map((id) => { const p = pos.get(id)!; const dx = p.x - ar.x, dy = p.y - ar.y; return { x: ar.x + dx * c - dy * s, y: ar.y + dx * s + dy * c }; }) };
      }
      const i = ar.ids[Math.floor(rand() * ar.ids.length)], j = ar.ids[Math.floor(rand() * ar.ids.length)];
      if (i === j) return null;
      return { ids: [i, j], next: [{ ...pos.get(j)! }, { ...pos.get(i)! }] };
    }, rounds, rand);
  }
  return { pos, regions: areas.map(({ ids: _ids, ...r }) => r), regionOf: areaOf, rings: [], box: boxOf(areas) };
}

/* ---------- 世界线 ---------- */
const CANON = /^正史/;
export function* layoutWorlds(g: Graph, aspect: number): Generator<void, Layout> {
  const rand = rng(g.nodes.length * 104729 + g.edges.length);
  const pos = new Map<string, Pt>();
  if (!g.nodes.length) return { pos, regions: [], regionOf: new Map(), rings: [], box: boxOf([]) };
  const adj = new Map<string, string[]>();
  for (const e of g.edges) { (adj.get(e.a) || adj.set(e.a, []).get(e.a)!).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)!).push(e.a); }
  const root = [...g.nodes].sort((x, y) => Number(!!y.core) - Number(!!x.core) || y.weight - x.weight)[0];
  // 从正史出发一层层往外走
  const parent = new Map<string, string>();
  const depth = new Map([[root.id, 0]]);
  for (const q = [root.id]; q.length;) { const id = q.shift()!; for (const o of adj.get(id) || []) if (!depth.has(o)) { depth.set(o, depth.get(id)! + 1); parent.set(o, id); q.push(o); } }
  const level = new Map<string, number>([[root.id, 0]]);
  for (const n of [...g.nodes].sort((x, y) => (depth.get(x.id) ?? 99) - (depth.get(y.id) ?? 99))) {
    if (n.id === root.id) continue;
    const base = !depth.has(n.id) ? 3 : CANON.test(n.group) ? 1 : 2;
    level.set(n.id, Math.max(base, depth.has(n.id) ? Math.min(3, (level.get(parent.get(n.id)!) || 0) + 1) : 0));
  }
  const NAMES = ['', '正史之内', '从正史分出去', '各自独立'];
  const used = [1, 2, 3].filter((l) => g.nodes.some((n) => level.get(n.id) === l));
  const rings: Ring[] = [];
  const ringOf = new Map<string, { rx: number; ry: number; ids: string[] }>();
  let R = 0;
  for (const l of used) {
    const ids = g.nodes.filter((n) => level.get(n.id) === l).sort((x, y) => x.group.localeCompare(y.group, 'zh')).map((n) => n.id);
    // 世界的名字长，圈上每颗星要占更宽的地方；一圈放不下就再开一圈
    const cap = Math.max(5, Math.floor((2 * Math.PI * (R + UNIT * 1.7)) / (UNIT * 1.75)));
    const rows = Math.ceil(ids.length / Math.max(cap, 1));
    for (let k = 0; k < rows; k++) {
      R += UNIT * (rings.length ? 1.45 : 1.75);
      const part = ids.filter((_, i) => i % rows === k);
      const rx = R * Math.min(1, aspect * 1.12), ry = R * Math.min(1.12, 1 / Math.sqrt(aspect));
      const ring = { rx, ry, ids: part };
      rings.push({ rx, ry, label: k === 0 ? NAMES[l] : '' });
      const turn = -Math.PI / 2 + Math.PI / Math.max(2, part.length) + (k % 2 ? Math.PI / part.length : 0);
      part.forEach((id, i) => { const t = turn + (i / part.length) * Math.PI * 2; pos.set(id, { x: Math.cos(t) * rx, y: Math.sin(t) * ry }); ringOf.set(id, ring); });
    }
  }
  pos.set(root.id, { x: 0, y: 0 });
  const rs = [...new Set(ringOf.values())].filter((r) => r.ids.length > 1);
  if (rs.length && g.edges.length) {
    yield* anneal(pos, g.edges, () => {
      const r = rs[Math.floor(rand() * rs.length)];
      const i = r.ids[Math.floor(rand() * r.ids.length)], j = r.ids[Math.floor(rand() * r.ids.length)];
      return i === j ? null : { ids: [i, j], next: [{ ...pos.get(j)! }, { ...pos.get(i)! }] };
    }, 2600, rand);
  }
  const last = rings[rings.length - 1] || { rx: UNIT, ry: UNIT };
  const hub = g.groups.find((x) => x.key === root.group);
  return {
    pos, rings, regionOf: new Map(),
    regions: [{ key: root.group, label: '', x: 0, y: 0, r: UNIT * 1.3, hue: hub?.hue ?? 44, sat: hub?.sat ?? 80, solo: true }],
    box: { x0: -last.rx - UNIT * 0.6, x1: last.rx + UNIT * 0.6, y0: -last.ry - UNIT * 0.5, y1: last.ry + UNIT * 0.6 },
  };
}

const cache = new WeakMap<Graph, Map<number, Layout>>();
const slot = (g: Graph, w: number, h: number) => {
  let m = cache.get(g);
  if (!m) cache.set(g, (m = new Map()));
  return { m, aspect: Math.round(Math.min(1.8, Math.max(0.55, w / Math.max(1, h))) * 10) / 10 };
};
const start = (g: Graph, aspect: number) => (g.mode === 'worlds' ? layoutWorlds(g, aspect) : layoutPeople(g, aspect));

/** 同一张图、同样的画框比例只排一次；没排过就当场排完 */
export function layoutOf(g: Graph, w: number, h: number): Layout {
  const { m, aspect } = slot(g, w, h);
  let l = m.get(aspect);
  if (!l) {
    const it = start(g, aspect);
    let r = it.next();
    while (!r.done) r = it.next();
    m.set(aspect, (l = r.value));
  }
  return l;
}

/** 同样的结果，但是一小片一小片地算（每片几毫秒），算的时候界面照常能动 */
export async function layoutSoon(g: Graph, w: number, h: number): Promise<Layout> {
  const { m, aspect } = slot(g, w, h);
  const ready = m.get(aspect);
  if (ready) return ready;
  const it = start(g, aspect);
  for (;;) {
    const until = performance.now() + 6;
    let r = it.next();
    while (!r.done && performance.now() < until) r = it.next();
    if (r.done) { const l = m.get(aspect) || r.value; m.set(aspect, l); return l; }
    await new Promise((res) => setTimeout(res, 0));
  }
}
