// 从本机档案算出界面要用的东西（纯函数，方便测试）。
import type { Archive, Project, Row, SortPref } from '../data/types';

const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
export const compareText = (a: string, b: string) => collator.compare(a, b);

/** 排序用的比较：数字按大小（空值排最后），文字按中文顺序 */
export function sortValueCompare(a: string | number, b: string | number): number {
  if (typeof a === 'number' || typeof b === 'number') {
    const x = Number.isFinite(Number(a)) ? Number(a) : Infinity;
    const y = Number.isFinite(Number(b)) ? Number(b) : Infinity;
    return x === y ? 0 : x - y;
  }
  return compareText(String(a ?? ''), String(b ?? ''));
}

/** 按“我拖出来的顺序”排；没排过的按 label。scope 对应 ui_sort_preferences 的 scope_type / scope_key。 */
export function withUserOrder<T extends Row>(rows: T[], prefs: SortPref[] | undefined, type: string, key: string, label: (r: T) => string | number): T[] {
  const pos = new Map((prefs || []).filter((p) => p.scope_type === type && p.scope_key === String(key)).map((p) => [String(p.item_id), Number(p.position)]));
  return [...rows].sort((a, b) => {
    const ap = pos.get(String(a.id));
    const bp = pos.get(String(b.id));
    if (ap !== undefined || bp !== undefined) return (ap ?? Infinity) - (bp ?? Infinity) || sortValueCompare(label(a), label(b));
    return sortValueCompare(label(a), label(b));
  });
}

export const projectLabel = (p: Project) => p.short_name || p.name;

export function projectCounts(a: Archive | null, projectId: string) {
  const by = (rows: Row[] | undefined) => (rows || []).filter((r) => r.project_id === projectId).length;
  return { worlds: by(a?.worlds), events: by(a?.events), people: by(a?.characters), cp: by(a?.relations) };
}

/** 每个项目一个稳定的色相，卡片配色用 */
export function projectHue(p: Project): number {
  const s = p.code || p.id;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

export function monogram(text: string): string {
  const t = text.trim();
  const latin = t.match(/[A-Za-z]+/g);
  if (latin && latin.length >= 2 && !/[\u4e00-\u9fff]/.test(t)) return (latin[0][0] + latin[1][0]).toUpperCase();
  return [...t][0] || '✧';
}

const DONE = new Set(['已完成', 'done', '完成']);
export const openBackfill = (a: Archive | null) => (a?.backfill || []).filter((x) => !DONE.has(String(x.backfill_status || ''))).length;

/** 首页的快捷搜索词：最近搜过的在前，不够就用检索词库里优先级最高的。 */
export function quickTerms(a: Archive | null, recent: string[], n = 4): string[] {
  const out: string[] = [];
  for (const q of recent) if (q && !out.includes(q)) out.push(q);
  const terms = [...(a?.terms || [])].sort((x, y) => (Number(y.priority) || 0) - (Number(x.priority) || 0));
  for (const t of terms) {
    if (out.length >= n) break;
    if (t.term && !out.includes(t.term)) out.push(t.term);
  }
  return out.slice(0, n);
}
