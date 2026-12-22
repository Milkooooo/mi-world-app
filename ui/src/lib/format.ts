// 把数据库里的字段变成人能读的文字：字段中文名、结构化 JSON 展开、预览截断。
import type { Row } from '../data/types';

/** 技术字段（编号、时间戳、外键……）阅读时不显示 */
export const TECH = /^(id|owner_id|revision|created_at|updated_at|format|schema_version|import_batch_id|raw_sha256|content_hash|file_id|library_path|metadata|display_order|code|.*_code|.*_id|.*_ids)$/;

export const FIELD_NAMES: Record<string, string> = {
  project_id: '所属项目', world_id: '所属世界', source_id: '来源文件', chapter_id: '关联章节', event_id: '关联事件', character_id: '关联人物', relationship_id: '关联关系',
  summary: '完整内容', meaning: '结构化索引', title: '标题', name: '名称', active: '当前启用', is_latest: '本范围最新来源', source_locator: '原件定位', source_type: '来源类型',
  source_date: '来源日期', source_version_at: '来源版本时间', written_at: '写作时间', status: '状态', confidence: '来源确认度', note: '说明', notes: '说明', keywords: '关键词',
  aliases: '别名', canonical_name: '正式名称', display_name: '显示名', role_label: '身份定位', base_profile: '基础资料', appearance: '外貌', personality_core: '性格核心',
  abilities: '能力', hard_rules: '硬性规则', profile_facets: '完整人物维度', current_state: '当前状态', identity_in_world: '此世界身份', knowledge_state: '知情范围',
  body_state: '身体状态', emotional_state: '情绪状态', current_location: '当前位置', alive_status: '生存状态', state_kind: '变化类型', state_before: '变化前', state_after: '变化后',
  why_changed: '变化原因与证据', active_from_order: '起始顺序', active_to_order: '结束顺序', story_order: '故事内顺序', stage_name: '阶段名称', stage_detail: '阶段详情',
  emotional_change: '情感变化', permanent_writeback: '永久写回与约束', core_dynamic: '核心相处方式', current_stage: '当前阶段', member_names: '关系成员', relation_kind: '关系类型',
  relation_note: '关联说明', relation_label: '关联性质', member_role: '成员角色', chapter_type: '章节类型', ending_hook: '结尾与承接', event_type: '事件类型',
  objective_time_label: '客观时间', subjective_time_label: '主观时间', location_name: '地点', consequence: '后续影响', world_kind: '世界分类', split_status: '分叉确认状态',
  canon_level: '权威层级', affects_parent: '是否影响父世界', description: '完整说明', target_type: '关联记录类型', chunk_order: '原件块顺序', chunk_kind: '原文类型',
  heading_path: '原始标题路径', chat_hint: '原聊天线索', authority_level: '来源权威范围', memory_type: '条目类型', importance: '重要度', superseded_by: '后续替代记录',
  raw_text: '完整原文', patch_title: '补丁标题', patch_detail: '完整补丁', effective_from: '生效范围', target_label: '覆盖对象', old_setting: '旧处理', new_setting: '新处理',
  reason: '原因', thread_kind: '伏笔类型', thread_status: '伏笔状态', detail: '完整详情', next_step: '下一步', rule_scope: '规则范围', rule_text: '规则全文', priority: '优先级',
  term: '检索词', synonyms: '同义词', points_to_type: '指向类型', points_to_label: '指向条目', completion_note: '完成说明', what_to_extract: '待提取内容', why_needed: '缺口影响',
  target_chat_hint: '查找线索', backfill_status: '考古状态', current_checkpoint: '当前进度', authoritative_source_rule: '权威来源规则', short_name: '项目简称',
  table_name: '变更表', action_label: '操作', old_data: '修改前完整记录', new_data: '修改后完整记录', role_in_event: '剧情中的作用', speaker_name: '说话人', quote_text: '台词',
  quote_kind: '台词类型', why_it_matters: '重要之处', emotion: '情绪', callback_note: '后续回扣', entity_type: '设定类型', affected_areas: '影响范围', original_filename: '原图名称',
  angle: '参考角度', is_primary: '重点参考', label: '说明', value: '内容', text: '文字', content: '内容', body: '正文', scope: '适用范围', latest_in_scope: '当前有效',
};

export function friendly(k: string): string {
  return FIELD_NAMES[k] || (/[^\x00-\x7f]/.test(k) ? k : k.replace(/_/g, ' '));
}

export function parseStructured(v: unknown): unknown {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || (s[0] !== '{' && s[0] !== '[')) return null;
  try { return JSON.parse(s); } catch { return null; }
}

/** 任意值压成一段纯文字（卡片预览用） */
export function plain(v: unknown, depth = 0): string {
  if (v == null) return '';
  if (depth > 16) return '…';
  if (typeof v === 'string') { const j = parseStructured(v); return j !== null ? plain(j, depth + 1) : v; }
  if (Array.isArray(v)) return v.map((x) => plain(x, depth + 1)).filter(Boolean).join('；');
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).filter(([k]) => !TECH.test(k)).map(([k, x]) => `${friendly(k)}：${plain(x, depth + 1)}`).join('\n');
  return typeof v === 'boolean' ? (v ? '是' : '否') : String(v);
}

export function preview(v: unknown, max = 150): string {
  const t = plain(v).replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max) + '…' : t;
}

/** 卡片上用的摘要：去掉正文里标来源等级的记号（“[S]”“[A/B]”这种），细看时原文里都还在 */
export const cardText = (v: unknown, max = 120) => preview(plain(v).replace(/\[[SABC](?:[/→][^\]]{0,8})?\]\s*/g, ''), max);

/** “中文名 / English Name” 拆成两截：卡片上大字只放前一截，后一截小字跟在下面 */
export function splitName(name: string): [string, string] {
  const [main, ...rest] = name.split(/\s+[/／|｜]\s+/);
  return [main || name, rest.join(' / ')];
}

export function titleOf(r: Row | null | undefined): string {
  if (!r) return '档案';
  for (const k of ['display_name', 'canonical_name', 'name', 'title', 'patch_title', 'term', 'target_label', 'stage_name', 'state_kind', 'summary', 'source_locator', 'heading_path']) {
    const v = r[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  // 台词、规则、待补证这些没有标题的：拿正文开头当标题
  for (const k of ['quote_text', 'rule_text', 'what_to_extract', 'detail', 'note', 'description', 'action_label']) {
    const v = preview(r[k], 28);
    if (v) return v;
  }
  return String(r.id || '档案');
}

/** 卡片上那一段摘要：按表挑最能代表内容的字段 */
export function leadOf(r: Row): unknown {
  for (const k of ['summary', 'core_dynamic', 'detail', 'description', 'rule_text', 'patch_detail', 'new_setting', 'what_to_extract', 'note', 'quote_text', 'current_stage', 'stage_detail', 'state_after', 'base_profile', 'why_it_matters']) {
    if (!isEmpty(r[k])) return r[k];
  }
  return null;
}

export const isEmpty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
