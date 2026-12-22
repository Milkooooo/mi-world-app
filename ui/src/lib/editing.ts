// 提修改：一张卡能改哪些栏、怎么把“改了什么”打包成一份提议、草稿怎么存。
// 只整理数据，不碰界面和网络，方便单独测试。字段范围和草稿键名沿用旧界面，两边的草稿可以互相接着写。
import type { Row } from '../data/types';
import { friendly, parseStructured, TECH } from './format';

type Spec = [key: string, label: string][];
export const EDITABLE: Record<string, Spec> = {
  projects: [['name', '项目名称'], ['short_name', '短名称'], ['description', '项目说明'], ['current_checkpoint', '当前进度'], ['authoritative_source_rule', '权威来源规则']],
  worlds: [['name', '世界线名称'], ['world_kind', '归类'], ['split_status', '分叉状态'], ['canon_level', '权威层级'], ['description', '世界线说明']],
  timeline_events: [['title', '标题'], ['summary', '剧情摘要'], ['consequence', '后续影响'], ['objective_time_label', '故事时间'], ['location_name', '地点'], ['status', '状态']],
  characters: [['display_name', '显示名'], ['role_label', '身份定位'], ['base_profile', '基础资料'], ['personality_core', '性格核心'], ['appearance', '外貌'], ['abilities', '能力'], ['hard_rules', '硬性规则']],
  relationships: [['name', '关系名称'], ['core_dynamic', '核心相处方式'], ['current_stage', '当前阶段'], ['hard_rules', '硬性规则'], ['status', '状态']],
  plot_threads: [['title', '标题'], ['thread_kind', '类型'], ['detail', '详细情况'], ['next_step', '下一步'], ['thread_status', '状态'], ['importance', '重要度']],
  writing_rules: [['title', '标题'], ['rule_scope', '作用范围'], ['rule_text', '具体要求'], ['priority', '优先级'], ['status', '状态']],
  lore_entities: [['name', '名称'], ['entity_type', '类型'], ['description', '设定说明'], ['current_state', '当前状态'], ['hard_rules', '硬性规则']],
  quotes: [['speaker', '说话人'], ['quote_text', '原句'], ['emotion', '情绪'], ['quote_kind', '类型'], ['why_it_matters', '为什么重要'], ['callback_note', '回扣说明']],
  setting_overrides: [['target_label', '覆盖对象'], ['old_setting', '旧设定'], ['new_setting', '新设定'], ['reason', '修改原因'], ['status', '状态']],
  patch_notes: [['patch_title', '标题'], ['patch_detail', '补丁内容'], ['effective_from', '从哪里生效']],
  search_terms: [['term', '检索词'], ['synonyms', '同义词'], ['points_to_type', '指向类型'], ['points_to_label', '指向内容'], ['note', '备注'], ['priority', '优先级']],
  backfill_tasks: [['title', '标题'], ['backfill_status', '状态'], ['priority', '优先级'], ['target_chat_hint', '去哪里找'], ['what_to_extract', '要提取什么'], ['why_needed', '为什么要补'], ['completion_note', '完成备注']],
  memories: [['title', '标题'], ['summary', '完整内容'], ['meaning', '补充记载']],
  chapters: [['title', '标题'], ['summary', '正文 / 摘要'], ['ending_hook', '结尾与承接'], ['status', '状态']],
  character_world_presence: [['identity_in_world', '此世界身份'], ['current_state', '当前状态'], ['knowledge_state', '知情范围'], ['body_state', '身体状态'], ['emotional_state', '情绪状态'], ['current_location', '当前位置'], ['alive_status', '生存状态']],
  character_state_history: [['state_kind', '变化类型'], ['state_before', '变化前'], ['state_after', '变化后'], ['why_changed', '原因与依据']],
  relationship_stage_history: [['stage_name', '阶段名称'], ['stage_detail', '阶段详情'], ['emotional_change', '情感变化'], ['permanent_writeback', '永久写回与约束']],
  sources: [['title', '来源名称'], ['authority_level', '权威范围说明'], ['note', '来源备注']],
  archive_checks: [['note', '核对记录与补充说明']],
  world_links: [['relation_label', '关联性质'], ['relation_note', '关联说明']],
};

const IMPACT: Record<string, string[]> = {
  characters: ['人物当前状态', '人物变化', '相关 CP', '伏笔', '设定覆盖', '章节补丁'],
  relationships: ['关系历程', '相关人物状态', '主线节点', '伏笔'],
  timeline_events: ['人物变化', '关系历程', '伏笔', '章节补丁', '主线顺序'],
  worlds: ['世界树', '时间线归属', '人物所在世界'],
  plot_threads: ['主线进度', '章节补丁', '相关人物'],
  setting_overrides: ['被覆盖的旧设定', '人物、CP、主线引用'],
  lore_entities: ['相关人物能力', '世界规则', '设定覆盖'],
  chapters: ['时间线', '人物变化', '关系历程', '伏笔'],
};
export const impactOf = (table: string) => IMPACT[table] || ['引用了它的地方', '检索词', '来源证据'];

export type EditField = { key: string; path: string[]; label: string; value: unknown; long: boolean };
export type Values = Record<string, string>;

/** 栏目里现在的字：列表一行一个 */
export const textOf = (v: unknown): string => (v == null ? '' : Array.isArray(v) ? v.join('\n') : String(v)).replace(/\r\n/g, '\n');

const LONG = /profile|summary|detail|rule|appearance|abilities|state|note|description|consequence|setting|checkpoint|engine|identity|skills|relation|dynamic|stage|reason|extract|why|hook|quote_text|writeback|change|meaning/;
/** 卡片附带的内部记录，不给手改 */
const SKIP = new Set(['original_fields', 'field_evidence', 'previous_v3_profile', 'source_chapters', 'evidence_level', 'order']);
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const isLeaf = (v: unknown) => ['string', 'number', 'boolean'].includes(typeof v) || (Array.isArray(v) && v.every((x) => typeof x === 'string'));

export function fieldsOf(table: string, row: Row): EditField[] {
  const make = (path: string[], label: string, value: unknown): EditField => ({ key: path.join('.'), path, label, value, long: Array.isArray(value) || LONG.test(path[path.length - 1]) || textOf(value).length > 40 });
  let out = (EDITABLE[table] || []).filter(([k]) => k in row).map(([k, label]) => make([k], label, row[k]));
  if (table === 'characters') {
    const facets = obj(row.profile_facets) || {};
    const original = obj(obj(facets.media_card)?.original_fields);
    if (original) {
      // 这类人物卡的正文放在“逐字人物卡”里，外层那几栏只是摘要，改里面的才算数
      out = out.filter((f) => !['base_profile', 'personality_core', 'appearance', 'abilities'].includes(f.key));
      for (const [k, label] of [['identity', '身份'], ['position', '行业位置'], ['engine', '性格与行动引擎'], ['skills', '能力与专长'], ['appearance', '外貌'], ['relation', '关系位置与边界']]) out.push(make(['profile_facets', 'media_card', 'original_fields', k], label, original[k]));
    }
    out.splice(1, 0, make(['aliases'], '别名', row.aliases || []));
    const expand = (o: Record<string, unknown>, path: string[], names: string[]) => {
      for (const [k, v] of Object.entries(o)) {
        if (TECH.test(k) || SKIP.has(k) || (path.length === 1 && k === 'media_card')) continue;
        const next = [...path, k], label = [...names, friendly(k)], inner = obj(v);
        if (inner) { if (path.length < 5) expand(inner, next, label); }
        else if (isLeaf(v)) out.push(make(next, label.slice(-2).join(' · '), v));
      }
    };
    expand(facets, ['profile_facets'], []);
  }
  // 表格式的内容（结构化文本）不能当普通文字改
  return out.filter((f) => typeof f.value !== 'string' || parseStructured(f.value) === null);
}

const sameText = (f: EditField, raw: string) => raw.replace(/\r\n/g, '\n') === textOf(f.value);
export const changedFields = (fields: EditField[], values: Values) => fields.filter((f) => f.key in values && !sameText(f, values[f.key]));

function valueFrom(f: EditField, raw: string): unknown {
  if (Array.isArray(f.value)) {
    // 原来的条目里本来就有逗号，那逗号就不是分隔符，只按行分
    const cut = f.value.some((x) => /[，,]/.test(String(x))) ? /\n/ : /[\n，,]/;
    return raw.split(cut).map((x) => x.trim()).filter(Boolean);
  }
  if (typeof f.value === 'number') {
    const n = Number(raw);
    if (!raw.trim() || !Number.isFinite(n)) throw new Error(`「${f.label}」要填数字`);
    return n;
  }
  if (typeof f.value === 'boolean') return raw === 'true';
  return typeof f.value === 'string' && f.value.includes('\r\n') ? raw.replace(/\r?\n/g, '\r\n') : raw;
}

export type Proposal = { before: Record<string, unknown>; patch: Record<string, unknown> };
/** 打包提议：只带改过的栏；嵌在里面的栏，连它那一整块一起带上（云端按整块比对） */
export function proposalOf(row: Row, fields: EditField[], values: Values): Proposal {
  const before: Record<string, unknown> = {}, patch: Record<string, unknown> = {};
  for (const f of changedFields(fields, values)) {
    const root = f.path[0], value = valueFrom(f, values[f.key]);
    if (!(root in before)) before[root] = row[root] ?? null;
    if (f.path.length === 1) { patch[root] = value; continue; }
    if (!(root in patch)) patch[root] = JSON.parse(JSON.stringify(row[root] ?? {}));
    let o = patch[root] as Record<string, unknown>;
    for (const k of f.path.slice(1, -1)) o = (obj(o[k]) || (o[k] = {})) as Record<string, unknown>;
    o[f.path[f.path.length - 1]] = value;
  }
  return { before, patch };
}

/** 已经提过、还在等核对的改动里，这一栏改成了什么（没提过是 undefined） */
export function pendingValue(patch: Record<string, unknown>, f: EditField): string | undefined {
  let o: unknown = patch;
  for (const k of f.path) { const x = obj(o); if (!x || !(k in x)) return undefined; o = x[k]; }
  const t = textOf(o);
  return t === textOf(f.value) ? undefined : t;
}

/* ---------- 草稿：只存在这台手机上 ---------- */
export type Draft = { values: Values; note: string; requestId: string; at: number; sent?: string };
const draftKey = (owner: string, table: string, id: string) => `mi12_${owner}_draft_${table}_${id}`;
export function loadDraft(owner: string, table: string, id: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(owner, table, id)) || 'null');
    return d && obj(d.values) ? { values: d.values, note: String(d.note || ''), requestId: String(d.requestId || uuid()), at: Number(d.at) || 0, sent: d.sent } : null;
  } catch { return null; }
}
export function saveDraft(owner: string, table: string, id: string, d: Draft | null): boolean {
  try {
    if (d) localStorage.setItem(draftKey(owner, table, id), JSON.stringify(d)); else localStorage.removeItem(draftKey(owner, table, id));
    return true;
  } catch { return false; }
}

export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
