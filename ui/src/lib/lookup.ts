// 档案里的互相引用：按编号找行、项目名、世界名、世界分组、人物的关系……
// 每份档案快照只建一次索引（WeakMap 缓存），换快照自动重建。
import { SYNC_SPECS } from '../data/specs';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { titleOf } from './format';

/** 表名 ↔ 快照里的键名 */
export const TABLE_KEY: Record<string, string> = Object.fromEntries(SYNC_SPECS.map(([key, table]) => [table, key]));
TABLE_KEY.timeline_events = 'events';
TABLE_KEY.character_reference_images = 'referenceImages';

export const TABLE_TITLE: Record<string, string> = {
  characters: '人物', worlds: '世界线', timeline_events: '剧情节点', relationships: 'CP / 关系', chapters: '章节', memories: '文字记载', sources: '原始资料',
  plot_threads: '伏笔', writing_rules: '写作规则', lore_entities: '设定', quotes: '台词', setting_overrides: '设定覆盖', patch_notes: '章节补丁',
  search_terms: '检索词', backfill_tasks: '待补证', archive_checks: '归档核查', character_state_history: '人物变化', relationship_stage_history: '关系推进',
  character_world_presence: '世界内状态', projects: '世界项目', change_log: '修改历史', source_chunks: '原文块',
};

type Index = Map<string, Map<string, Row>>;
const cache = new WeakMap<Archive, Index>();

function indexOf(a: Archive): Index {
  let idx = cache.get(a);
  if (!idx) { idx = new Map(); cache.set(a, idx); }
  return idx;
}

/** 这一类资料刚换过：把它的索引丢掉，下次用到再建 */
export const forgetIndex = (a: Archive, table: string) => { cache.get(a)?.delete(table); };

export function rowsOf<T extends Row = Row>(a: Archive | null | undefined, table: string): T[] {
  if (!a) return [];
  const v = a[TABLE_KEY[table] || table];
  return (Array.isArray(v) ? v : []) as T[];
}

export function rowBy<T extends Row = Row>(a: Archive | null | undefined, table: string, id: unknown): T | null {
  if (!a || id == null) return null;
  const idx = indexOf(a);
  let m = idx.get(table);
  if (!m) {
    m = new Map(rowsOf(a, table).map((r) => [String(r.id), r]));
    idx.set(table, m);
  }
  return (m.get(String(id)) as T) || null;
}

export const pname = (a: Archive | null, id: unknown) => { const p = rowBy(a, 'projects', id); return p ? String(p.short_name || p.name) : '通用资料'; };
export const wname = (a: Archive | null, id: unknown) => (id ? titleOf(rowBy(a, 'worlds', id)) || '世界待核实' : '世界尚未确定');

const MAIN_KINDS = new Set(['main', '正史', '正史主线', '主线']);
export const isMainWorld = (w: World) => MAIN_KINDS.has(String(w.world_kind || ''));

/** 世界线分组（和旧界面同一套规则；只看分类文字，不看具体项目） */
export const WORLD_GROUPS = ['正史主干', '正史前史与前传', '正史番外与小插曲', 'IF与成人IF', '平行世界与特别篇', '独立AU与变体', '历史稿件与旧设定', '待考古与未归类'] as const;
export function worldGroupKey(w: World): (typeof WORLD_GROUPS)[number] {
  const k = String(w.world_kind || '');
  const n = String(w.name || '');
  if (/历史|旧稿/.test(k)) return '历史稿件与旧设定';
  if (/前传|前史/.test(k)) return '正史前史与前传';
  if (MAIN_KINDS.has(k)) return '正史主干';
  if (k === 'canon_side' || /番外|小插曲|游戏规则/.test(k)) return '正史番外与小插曲';
  if (['floating_if', 'fork', 'return_branch'].includes(k) || /IF/i.test(k)) return 'IF与成人IF';
  if (['crossworld', 'return', 'merge'].includes(k) || /平行|跨世界|特别篇/.test(k + n)) return '平行世界与特别篇';
  if (k === 'variant' || /AU|变体/.test(k)) return '独立AU与变体';
  return '待考古与未归类';
}

export function relationsForCharacter(a: Archive | null, c: Character): Relationship[] {
  const ids = new Set(rowsOf(a, 'relationship_members').filter((m) => m.character_id === c.id).map((m) => m.relationship_id));
  const names = new Set([c.canonical_name, c.display_name].filter(Boolean));
  return rowsOf<Relationship>(a, 'relationships').filter((r) => r.project_id === c.project_id && (ids.has(r.id) || ((r.member_names as string[] | null) || []).some((n) => names.has(n))));
}

export function relationshipMembers(a: Archive | null, r: Relationship): Character[] {
  const ids = rowsOf(a, 'relationship_members').filter((m) => m.relationship_id === r.id).map((m) => String(m.character_id));
  const byId = ids.map((id) => rowBy<Character>(a, 'characters', id)).filter(Boolean) as Character[];
  if (byId.length) return byId;
  const names = new Set(((r.member_names as string[] | null) || []).map(String));
  return rowsOf<Character>(a, 'characters').filter((c) => c.project_id === r.project_id && (names.has(c.canonical_name) || names.has(String(c.display_name || ''))));
}

export function eventsOfCharacter(a: Archive | null, c: Character): TimelineEvent[] {
  const ids = new Set([
    ...rowsOf(a, 'event_characters').filter((x) => x.character_id === c.id).map((x) => x.event_id),
    ...rowsOf(a, 'character_state_history').filter((h) => h.character_id === c.id).map((h) => h.event_id).filter(Boolean),
  ]);
  return byStoryOrder(rowsOf<TimelineEvent>(a, 'timeline_events').filter((e) => e.project_id === c.project_id && ids.has(e.id)));
}

const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? Infinity : Number(v));
export const byStoryOrder = <T extends Row>(rows: T[], key = 'story_order') => [...rows].sort((x, y) => num(x[key]) - num(y[key]));
export const storyOrder = (r: Row, key = 'story_order') => num(r[key]);
