// 全库搜索：16 类本机资料 + 联网查原文（第 17 类）。
// 每份档案快照建一次“全文索引”（每条记录压成一段小写纯文字），建的时候分小段做、每段让出主线程；
// 同步完成后趁手机空闲先建好，第一次搜索就不用等。
import { rest } from '../data/api';
import type { Archive, Row } from '../data/types';
import { plain, preview, TECH, titleOf } from './format';
import { rowBy, rowsOf } from './lookup';

/** [显示名, 表名]。顺序就是结果分类条的顺序。 */
export const SEARCH_KINDS: [string, string][] = [
  ['人物', 'characters'], ['世界', 'worlds'], ['章节', 'chapters'], ['剧情', 'timeline_events'], ['关系', 'relationships'],
  ['人物变化', 'character_state_history'], ['关系推进', 'relationship_stage_history'], ['伏笔', 'plot_threads'], ['设定', 'lore_entities'],
  ['记载', 'memories'], ['写作规则', 'writing_rules'], ['台词', 'quotes'], ['设定覆盖', 'setting_overrides'], ['章节补丁', 'patch_notes'],
  ['检索词', 'search_terms'], ['来源', 'sources'],
];
export const RAW_KIND = '原文';

export type Doc = { kind: string; table: string; id: string; title: string; text: string; lower: string; titleLower: string; project: string | null; world: string | null };
export type Hit = { kind: string; table: string; id: string; title: string; snippet: string; project: string | null; world: string | null; rank: number };

const CODES = ['chapter_code', 'event_code', 'code'];

/** 一条记录里能读的文字（不带字段名，摘要片段读起来更顺） */
function rowText(r: Row): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(r)) {
    if (v == null || v === '') continue;
    if (TECH.test(k) && !CODES.includes(k)) continue;
    const t = plain(v);
    if (t) parts.push(t);
  }
  return parts.join('\n');
}

const built = new WeakMap<Archive, Doc[]>();
const building = new WeakMap<Archive, Promise<Doc[]>>();

export const peekIndex = (a: Archive | null) => (a ? built.get(a) || null : null);

const nextTick = () => new Promise<void>((r) => {
  // MessageChannel 比 setTimeout(0) 快，不会被节流到 4ms 以上
  const ch = new MessageChannel();
  ch.port1.onmessage = () => r();
  ch.port2.postMessage(0);
});

/** 建索引：每做 8ms 让一次主线程，界面不会卡 */
export function ensureIndex(a: Archive): Promise<Doc[]> {
  const hit = built.get(a);
  if (hit) return Promise.resolve(hit);
  const running = building.get(a);
  if (running) return running;
  const p = (async () => {
    const docs: Doc[] = [];
    let t0 = performance.now();
    for (const [kind, table] of SEARCH_KINDS) {
      for (const r of rowsOf(a, table)) {
        const parent = r.character_id ? rowBy(a, 'characters', r.character_id) : r.relationship_id ? rowBy(a, 'relationships', r.relationship_id) : null;
        const title = titleOf(r);
        const text = rowText(r);
        docs.push({
          kind, table, id: String(r.id), title, text, lower: (title + '\n' + text).toLocaleLowerCase(), titleLower: title.toLocaleLowerCase(),
          project: (r.project_id as string) || (parent?.project_id as string) || null,
          world: (r.world_id as string) || (parent?.world_id as string) || null,
        });
        if (performance.now() - t0 > 8) { await nextTick(); t0 = performance.now(); }
      }
    }
    built.set(a, docs);
    building.delete(a);
    return docs;
  })();
  building.set(a, p);
  return p;
}

/** 同步完成后趁空闲先把索引建好 */
export function warmIndex(a: Archive | null) {
  if (!a?.complete || built.has(a) || building.has(a)) return;
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(() => void ensureIndex(a), { timeout: 4000 });
  else setTimeout(() => void ensureIndex(a), 1500);
}

/** 检索词库里的同义词：搜“别名”也能搜到正式名 */
export function expandTerms(a: Archive | null, q: string, projectId = 'all'): string[] {
  const lower = q.trim().toLocaleLowerCase();
  if (!lower) return [];
  const out = new Set([lower]);
  for (const t of rowsOf(a, 'search_terms')) {
    if (projectId !== 'all' && t.project_id && t.project_id !== projectId) continue;
    const names = [t.term, ...(((t.synonyms as unknown[]) || []))].filter(Boolean).map((x) => String(x).toLocaleLowerCase());
    if (names.includes(lower)) {
      if (t.term) out.add(String(t.term).toLocaleLowerCase());
      if (t.points_to_label) out.add(String(t.points_to_label).toLocaleLowerCase());
    }
  }
  return [...out].filter(Boolean);
}

/** 命中位置前后各截一段，读得出上下文。lower 是 text 的小写版（位置一一对应） */
export function snippetAt(text: string, lower: string, terms: string[], len = 90): string {
  let at = -1;
  for (const t of terms) { const i = lower.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; }
  if (at < 0) return preview(text, len);
  const start = Math.max(0, at - 24);
  const s = text.slice(start, start + len).replace(/\s+/g, ' ');
  return (start > 0 ? '…' : '') + s + (start + len < text.length ? '…' : '');
}

export function search(a: Archive | null, docs: Doc[], q: string, opts: { project?: string; world?: string; limit?: number } = {}): Hit[] {
  const terms = expandTerms(a, q, opts.project);
  if (!terms.length) return [];
  const main = terms[0];
  const out: Hit[] = [];
  for (const d of docs) {
    if (opts.project && opts.project !== 'all' && d.project !== opts.project) continue;
    if (opts.world && opts.world !== 'all' && d.world !== opts.world) continue;
    if (!terms.some((t) => d.lower.includes(t))) continue;
    const rank = d.titleLower === main ? 100 : d.titleLower.includes(main) ? 70 : terms.some((t) => d.titleLower.includes(t)) ? 55 : d.table === 'characters' ? 40 : 10;
    const bodyLower = d.lower.slice(d.titleLower.length + 1);
    out.push({ kind: d.kind, table: d.table, id: d.id, title: d.title, snippet: snippetAt(d.text, bodyLower, terms), project: d.project, world: d.world, rank });
  }
  out.sort((x, y) => y.rank - x.rank || x.title.localeCompare(y.title, 'zh'));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

/** 第 17 类：去云端原文里找（需要联网）。只取前 200 块的目录信息，正文点开再读。 */
export async function searchRaw(a: Archive | null, q: string, projectId = 'all'): Promise<Hit[]> {
  const literal = q.trim().replace(/[\\%_*]/g, (c) => '\\' + c); // 和旧界面同样的转义
  if (!literal) return [];
  const sources = rowsOf(a, 'sources').filter((s) => projectId === 'all' || s.project_id === projectId);
  if (!sources.length) return [];
  const scope = projectId === 'all' ? '' : '&source_id=in.(' + sources.map((s) => s.id).join(',') + ')';
  const rows = await rest<Row[]>(`source_chunks?select=id,source_id,heading_path,source_locator,chunk_kind&order=id.asc&limit=200&raw_text=ilike.${encodeURIComponent('%' + literal + '%')}${scope}`);
  return (rows || []).map((r) => {
    const src = rowBy(a, 'sources', r.source_id);
    return { kind: RAW_KIND, table: 'source_chunks', id: String(r.id), title: String(r.source_locator || r.heading_path || '原文命中'), snippet: src ? titleOf(src) : '', project: (src?.project_id as string) || null, world: (src?.world_id as string) || null, rank: 5 };
  });
}

const lowerCache = new WeakMap<Row, string>();
/** 一条记录的小写纯文字（档案馆分区里“筛选”用），每条只算一次 */
export function rowLower(r: Row): string {
  let s = lowerCache.get(r);
  if (s === undefined) { s = (titleOf(r) + '\n' + rowText(r)).toLocaleLowerCase(); lowerCache.set(r, s); }
  return s;
}
