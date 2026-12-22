// 星图的数据：人物关系网（人物 = 星，关系 = 连线）、世界线网（世界 = 星，分支/关联 = 连线）。
// 同一对人之间不管有多少条关系（正篇、前传、各种 IF），星图上只画一条线，点开再看全部。
// 人物按身份描述自动分阵营（lib/factions），世界按正史/番外/IF 分类。怎么摆见 lib/starlayout。
import type { Archive, Character, Relationship, Row, World } from '../data/types';
import { findFactions, roleDetail } from './factions';
import { titleOf } from './format';
import { isMainWorld, relationshipMembers, rowBy, rowsOf, worldGroupKey } from './lookup';

export type Cat = 'love' | 'family' | 'mentor' | 'friend' | 'rival' | 'other' | 'branch' | 'link';
/** 关系种类：名字、颜色（色相、饱和度）。线、图例、信息卡用同一套颜色 */
export const CATS: Record<Cat, { label: string; hue: number; sat: number }> = {
  love: { label: '感情', hue: 338, sat: 72 },
  family: { label: '亲缘', hue: 38, sat: 78 },
  mentor: { label: '师徒', hue: 190, sat: 62 },
  friend: { label: '伙伴', hue: 148, sat: 45 },
  rival: { label: '对手', hue: 14, sat: 78 },
  other: { label: '其他', hue: 262, sat: 26 },
  branch: { label: '分支', hue: 262, sat: 58 },
  link: { label: '关联', hue: 200, sat: 45 },
};
export const CAT_ORDER: Cat[] = ['love', 'family', 'mentor', 'friend', 'rival', 'other', 'branch', 'link'];

export type GItem = { id: string; table: string; label: string; kind: string; stage: string; cat: Cat; main: boolean; world?: string };
export type GEdge = { key: string; a: string; b: string; cat: Cat; items: GItem[] };
export type GNode = { id: string; table: string; label: string; weight: number; group: string; role?: string; sub?: string; core?: boolean };
export type GGroup = { key: string; label: string; hue: number; sat: number; ids: string[]; loose?: boolean };
export type Graph = { mode: 'people' | 'worlds'; nodes: GNode[]; edges: GEdge[]; groups: GGroup[]; items: number };

export const LOOSE = '散星';

/** 按关系类型的文字分类。先看“师徒、亲缘”这种说得很死的，再看感情；“非恋爱”不算感情 */
export function catOf(kind: string): Cat {
  const k = kind.replace(/(非|不是|并非|不)(恋爱|爱情|恋人|CP)/gi, '');
  if (/师徒|师生|师父|师傅|弟子|导师|徒弟|教官/.test(k)) return 'mentor';
  if (/亲缘|亲情|血缘|血亲|家庭|家人|家属|父|母|兄妹|姐弟|双胞胎/.test(k)) return 'family';
  if (/CP|恋|爱|感情|好感|喜欢|成人|情侣|伴侣|夫妻|丈夫|妻|婚|暧昧|心动|亲密|配对|多角/i.test(k)) return 'love';
  if (/CB|友|伙伴|搭档|兄弟|姐妹|同学|室友|闺蜜|结拜|同盟|盟|战友|组织|班组|训练伙伴/i.test(k)) return 'friend';
  if (/对手|竞争|宿敌|敌|仇|对立|冲突/.test(k)) return 'rival';
  return 'other';
}

const pairKey = (a: string, b: string) => (a < b ? a + '|' + b : b + '|' + a);
const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// 阵营颜色：名字里带颜色的就用那个颜色（“黄金”是金色、“白银”是银色），其余从调色板里挑还没用过的
const HINTS: [RegExp, number, number][] = [[/金|黄/, 44, 82], [/银|白/, 214, 22], [/铜/, 22, 62], [/红|火|血|赤/, 352, 62], [/蓝|海|水|青/, 202, 66], [/绿|草|木|森/, 140, 46], [/紫|冥|暗|夜/, 274, 50]];
const PALETTE = [268, 174, 330, 205, 96, 14, 234];
function groupColors(labels: string[]): { hue: number; sat: number }[] {
  const used: number[] = [];
  const far = (h: number, gap = 24) => used.every((u) => Math.min(Math.abs(u - h), 360 - Math.abs(u - h)) > gap);
  const out = labels.map((l) => { const h = HINTS.find(([re, hue]) => re.test(l) && far(hue, 18)); if (h) used.push(h[1]); return h ? { hue: h[1], sat: h[2] } : null; });
  return out.map((c) => { if (c) return c; const hue = PALETTE.find((h) => far(h)) ?? PALETTE[used.length % PALETTE.length]; used.push(hue); return { hue, sat: 58 }; });
}

export function characterGraph(a: Archive | null, projectId: string): Graph {
  const chars = rowsOf<Character>(a, 'characters').filter((c) => c.project_id === projectId);
  const known = new Set(chars.map((c) => c.id));
  const rels = rowsOf<Relationship>(a, 'relationships').filter((x) => x.project_id === projectId)
    .map((r) => ({ r, ms: relationshipMembers(a, r).filter((c) => known.has(c.id)).map((c) => c.id) }))
    .filter((x) => x.ms.length >= 2)
    .sort((x, y) => x.ms.length - y.ms.length); // 两个人的先来，多人的后来

  const pairs = new Map<string, GEdge>();
  const degree = new Map<string, number>();
  const connect = (x: string, y: string, item: GItem) => {
    const key = pairKey(x, y);
    let e = pairs.get(key);
    if (!e) {
      pairs.set(key, (e = { key, a: x, b: y, cat: item.cat, items: [] }));
      degree.set(x, (degree.get(x) || 0) + 1); degree.set(y, (degree.get(y) || 0) + 1);
    }
    e.items.push(item);
  };
  for (const { r, ms } of rels) {
    const kind = txt(r.relation_kind);
    const world = r.world_id ? rowBy<World>(a, 'worlds', r.world_id) : null;
    const item: GItem = { id: r.id, table: 'relationships', label: titleOf(r) || '关系', kind, stage: txt(r.current_stage), cat: catOf(kind), main: !/IF|独立|分支/i.test(kind + txt(r.name)) && (!world || isMainWorld(world)), world: world ? titleOf(world) : undefined };
    if (ms.length === 2) { connect(ms[0], ms[1], item); continue; }
    // 三个人以上的群像关系：两两连线会糊成一团（而且情敌之间不该画感情线）。
    // 彼此已经有线的并进那条线；还没连上的，连到这群人里关系最多的那位
    const hub = [...ms].sort((x, y) => (degree.get(y) || 0) - (degree.get(x) || 0))[0];
    for (const id of ms) if (id !== hub) connect(hub, id, item);
  }
  const edges = [...pairs.values()];
  for (const e of edges) {
    e.items.sort((x, y) => Number(y.main) - Number(x.main) || CAT_ORDER.indexOf(x.cat) - CAT_ORDER.indexOf(y.cat));
    // 这条线算什么关系：正篇里的优先，同时有好几种就按 感情 > 亲缘 > 师徒 > 伙伴
    const pool = e.items.some((i) => i.main) ? e.items.filter((i) => i.main) : e.items;
    e.cat = CAT_ORDER.find((c) => pool.some((i) => i.cat === c)) || 'other';
  }

  const roleOf = new Map(chars.map((c) => [c.id, txt(c.role_label)]));
  for (const p of rowsOf(a, 'character_world_presence')) { const id = String(p.character_id); if (known.has(id) && !roleOf.get(id)) roleOf.set(id, txt(p.identity_in_world)); }
  // “中文名 / 英文名”这种只写中文那半，星图上地方小
  const nameOf = (c: Character) => { const full = String(c.display_name || c.canonical_name || '无名'), parts = full.split(/\s+[/／|｜]\s+/); return parts.find((x) => /\p{Script=Han}/u.test(x)) || parts[0] || full; };
  const factions = findFactions(chars.map((c) => ({ id: c.id, name: nameOf(c), text: roleOf.get(c.id) || '' })));
  const facOf = new Map(factions.flatMap((f) => f.ids.map((id) => [id, f.label] as const)));

  const nodes: GNode[] = chars
    .map((c) => { const g = facOf.get(c.id); return { id: c.id, table: 'characters', label: nameOf(c), weight: degree.get(c.id) || 0, group: g || LOOSE, role: roleOf.get(c.id) || undefined, sub: roleDetail(roleOf.get(c.id) || '', g) || undefined }; })
    .sort((x, y) => y.weight - x.weight || x.label.localeCompare(y.label, 'zh'))
    .slice(0, 160);
  const kept = new Set(nodes.map((x) => x.id));
  const colors = groupColors(factions.map((f) => f.label));
  const groups: GGroup[] = factions.map((f, i) => ({ key: f.label, label: f.label, ...colors[i], ids: nodes.filter((x) => x.group === f.label).map((x) => x.id) }));
  const loose = nodes.filter((x) => x.group === LOOSE).map((x) => x.id);
  if (loose.length) groups.push({ key: LOOSE, label: groups.length ? '散落的星' : '', hue: 244, sat: groups.length ? 18 : 46, ids: loose, loose: true });
  const shown = edges.filter((e) => kept.has(e.a) && kept.has(e.b));
  return { mode: 'people', nodes, edges: shown, groups, items: new Set(shown.flatMap((e) => e.items.map((i) => i.id))).size };
}

export const WORLD_HUE: Record<string, [number, number]> = {
  正史主干: [44, 84], 正史前史与前传: [28, 66], 正史番外与小插曲: [160, 48], IF与成人IF: [335, 62], 平行世界与特别篇: [265, 56], 独立AU与变体: [205, 60], 历史稿件与旧设定: [30, 12], 待考古与未归类: [230, 16],
};

export function worldGraph(a: Archive | null, projectId: string): Graph {
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => w.project_id === projectId);
  const known = new Set(worlds.map((w) => w.id));
  const pairs = new Map<string, GEdge>();
  const degree = new Map<string, number>();
  const connect = (x: string, y: string, item: GItem) => {
    const key = pairKey(x, y);
    let e = pairs.get(key);
    if (!e) { pairs.set(key, (e = { key, a: x, b: y, cat: item.cat, items: [] })); degree.set(x, (degree.get(x) || 0) + 1); degree.set(y, (degree.get(y) || 0) + 1); }
    if (item.cat === 'branch') e.cat = 'branch';
    e.items.push(item);
  };
  for (const w of worlds) if (w.parent_world_id && known.has(w.parent_world_id) && w.parent_world_id !== w.id) connect(w.parent_world_id, w.id, { id: w.id, table: 'worlds', label: '从这里分出去', kind: txt(w.world_kind), stage: '', cat: 'branch', main: true });
  for (const l of rowsOf<Row>(a, 'world_links')) {
    const x = String(l.from_world_id), y = String(l.to_world_id);
    if (known.has(x) && known.has(y) && x !== y) connect(x, y, { id: String(l.id), table: 'world_links', label: txt(l.relation_label) || '关联', kind: '', stage: txt(l.relation_note), cat: 'link', main: true });
  }
  const nodes: GNode[] = worlds.map((w) => {
    const g = worldGroupKey(w);
    return { id: w.id, table: 'worlds', label: titleOf(w) || '未命名世界', weight: degree.get(w.id) || 0, group: g, role: [w.world_kind, w.canon_level, w.status].map(txt).filter(Boolean).join(' · ') || undefined, sub: txt(w.world_kind).slice(0, 9) || undefined, core: isMainWorld(w) };
  }).sort((x, y) => Number(!!y.core) - Number(!!x.core) || y.weight - x.weight || x.label.localeCompare(y.label, 'zh'));
  const groups: GGroup[] = [...new Set(nodes.map((n) => n.group))].map((g) => ({ key: g, label: g, hue: (WORLD_HUE[g] || [230, 20])[0], sat: (WORLD_HUE[g] || [230, 20])[1], ids: nodes.filter((n) => n.group === g).map((n) => n.id) }));
  const edges = [...pairs.values()];
  return { mode: 'worlds', nodes, edges, groups, items: edges.reduce((n, e) => n + e.items.length, 0) };
}

const made = new WeakMap<Archive, Map<string, Graph>>();
/** 同一份档案、同一个项目只算一次（进项目页时会提前算好） */
export function graphOf(a: Archive | null, projectId: string, mode: Graph['mode']): Graph {
  const build = mode === 'people' ? characterGraph : worldGraph;
  if (!a) return build(a, projectId);
  let m = made.get(a);
  if (!m) made.set(a, (m = new Map()));
  const key = mode + projectId;
  let g = m.get(key);
  if (!g) m.set(key, (g = build(a, projectId)));
  return g;
}
