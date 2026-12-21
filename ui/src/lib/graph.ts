// 星图的数据和布局：人物关系网（人物 = 星，关系 = 连线）、世界线网（世界 = 星，分支/关联 = 连线）。
// 布局用简单的力导向（互相排斥 + 连线拉近 + 向中心收拢），固定种子，同一份档案每次排出来一样。
import type { Archive, Character, Relationship, World } from '../data/types';
import { titleOf } from './format';
import { hueOf } from '../components/Monogram';
import { isMainWorld, relationshipMembers, rowsOf, worldGroupKey } from './lookup';

export type GNode = { id: string; table: string; label: string; hue: number; weight: number; tag?: string; core?: boolean };
export type GEdge = { a: string; b: string; id: string; table: string; label: string; strong?: boolean };
export type Graph = { nodes: GNode[]; edges: GEdge[] };

const ROMANCE = /CP|恋|爱|情侣|夫|妻|婚|暧昧|心动|伴侣/i;

export function characterGraph(a: Archive | null, projectId: string): Graph {
  const chars = rowsOf<Character>(a, 'characters').filter((c) => c.project_id === projectId);
  const known = new Set(chars.map((c) => c.id));
  const edges: GEdge[] = [];
  for (const r of rowsOf<Relationship>(a, 'relationships').filter((x) => x.project_id === projectId)) {
    const ms = relationshipMembers(a, r).filter((c) => known.has(c.id)).slice(0, 6);
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      edges.push({ a: ms[i].id, b: ms[j].id, id: r.id, table: 'relationships', label: titleOf(r) || '关系', strong: ROMANCE.test(String(r.relation_kind || '') + r.name) });
    }
  }
  const degree = new Map<string, number>();
  for (const e of edges) { degree.set(e.a, (degree.get(e.a) || 0) + 1); degree.set(e.b, (degree.get(e.b) || 0) + 1); }
  const nodes = chars
    .map((c) => ({ id: c.id, table: 'characters', label: String(c.display_name || c.canonical_name || '无名'), hue: hueOf(c.id), weight: degree.get(c.id) || 0, tag: c.role_label ? String(c.role_label) : undefined }))
    .sort((x, y) => y.weight - x.weight)
    .slice(0, 160);
  const kept = new Set(nodes.map((n) => n.id));
  return { nodes, edges: edges.filter((e) => kept.has(e.a) && kept.has(e.b)) };
}

const GROUP_HUE: Record<string, number> = {
  正史主干: 42, 正史前史与前传: 28, 正史番外与小插曲: 160, IF与成人IF: 335, 平行世界与特别篇: 265, 独立AU与变体: 205, 历史稿件与旧设定: 0, 待考古与未归类: 230,
};

export function worldGraph(a: Archive | null, projectId: string): Graph {
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => w.project_id === projectId);
  const known = new Set(worlds.map((w) => w.id));
  const edges: GEdge[] = [];
  for (const w of worlds) {
    if (w.parent_world_id && known.has(w.parent_world_id)) edges.push({ a: w.parent_world_id, b: w.id, id: w.id, table: 'worlds', label: '分支自', strong: true });
  }
  for (const l of rowsOf(a, 'world_links')) {
    const x = String(l.from_world_id), y = String(l.to_world_id);
    if (known.has(x) && known.has(y) && x !== y) edges.push({ a: x, b: y, id: String(l.id), table: 'world_links', label: String(l.relation_label || '关联') });
  }
  const degree = new Map<string, number>();
  for (const e of edges) { degree.set(e.a, (degree.get(e.a) || 0) + 1); degree.set(e.b, (degree.get(e.b) || 0) + 1); }
  const nodes = worlds.map((w) => {
    const g = worldGroupKey(w);
    return { id: w.id, table: 'worlds', label: titleOf(w) || '未命名世界', hue: GROUP_HUE[g] ?? 230, weight: (degree.get(w.id) || 0) + (isMainWorld(w) ? 4 : 0), tag: g, core: isMainWorld(w) };
  });
  return { nodes, edges };
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 力导向布局，返回每颗星的坐标（以 0,0 为中心） */
export function layout(g: Graph, size: number): Map<string, { x: number; y: number }> {
  const n = g.nodes.length;
  const pos = new Map<string, { x: number; y: number; vx: number; vy: number }>();
  const rand = rng(n * 7919 + g.edges.length);
  g.nodes.forEach((node, i) => {
    // 金色螺旋撒点：重要的星在里圈
    const r = size * 0.42 * Math.sqrt((i + 0.5) / Math.max(1, n));
    const t = i * 2.39996 + rand() * 0.2;
    pos.set(node.id, { x: Math.cos(t) * r, y: Math.sin(t) * r, vx: 0, vy: 0 });
  });
  if (n < 2) return new Map([...pos].map(([k, v]) => [k, { x: v.x, y: v.y }]));
  const R = size / 2; // 星图是一个圆形的天区，所有星都留在里面
  const k = Math.max(24, 0.72 * Math.sqrt((Math.PI * R * R) / n)); // 理想间距：按人数平分天区
  const nodes = g.nodes.map((x) => ({ node: x, p: pos.get(x.id)! }));
  const links = g.edges.map((e) => [pos.get(e.a)!, pos.get(e.b)!] as const).filter(([x, y]) => x && y);
  let temp = size * 0.08;
  const rounds = n > 100 ? 160 : 260;
  for (let it = 0; it < rounds; it++) {
    for (let i = 0; i < n; i++) {
      const pi = nodes[i].p;
      for (let j = i + 1; j < n; j++) {
        const pj = nodes[j].p;
        let dx = pi.x - pj.x, dy = pi.y - pj.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 0.01) { dx = rand() - 0.5; dy = rand() - 0.5; d2 = 0.25; }
        const f = (k * k) / d2;
        pi.vx += dx * f; pi.vy += dy * f; pj.vx -= dx * f; pj.vy -= dy * f;
      }
    }
    for (const [x, y] of links) {
      const dx = x.x - y.x, dy = x.y - y.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.1;
      const f = d / k;
      x.vx -= dx * f; x.vy -= dy * f; y.vx += dx * f; y.vy += dy * f;
    }
    for (const { node, p } of nodes) {
      // 向心力要和所有星的排斥力同一个量级，不然星全被挤到天区边上（试过 0.02～0.8 都是这样）
      const pull = node.core ? 6 : 2.5 * (1 + Math.min(0.6, node.weight * 0.08));
      p.vx -= p.x * pull; p.vy -= p.y * pull;
      const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
      const step = Math.min(v, temp);
      p.x += (p.vx / v) * step; p.y += (p.vy / v) * step;
      const d = Math.sqrt(p.x * p.x + p.y * p.y);
      if (d > R) { p.x *= R / d; p.y *= R / d; }
      p.vx = 0; p.vy = 0;
    }
    temp *= 0.975;
  }
  return new Map([...pos].map(([id, v]) => [id, { x: v.x, y: v.y }]));
}
