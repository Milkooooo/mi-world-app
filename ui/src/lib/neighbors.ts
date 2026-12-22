// 翻档案时的上一份、下一份：和列表页里看到的先后一样。
import type { Archive, Row, TimelineEvent, World } from '../data/types';
import { withUserOrder } from './derive';
import { rowsOf, storyOrder, WORLD_GROUPS, worldGroupKey } from './lookup';
import { deckOf } from './people';

function siblings(a: Archive, table: string, row: Row): string[] {
  const pid = String(row.project_id || '');
  if (table === 'characters') return deckOf(a, pid);
  if (table === 'timeline_events') {
    const w = String(row.world_id || '');
    return withUserOrder(rowsOf<TimelineEvent>(a, table).filter((e) => String(e.project_id || '') === pid && String(e.world_id || '') === w), a.sortPrefs, table, w || 'unassigned', (e) => storyOrder(e)).map((e) => e.id);
  }
  if (table === 'worlds') {
    const mine = rowsOf<World>(a, table).filter((w) => String(w.project_id || '') === pid);
    return WORLD_GROUPS.flatMap((g) => withUserOrder(mine.filter((w) => worldGroupKey(w) === g), a.sortPrefs, table, pid + ':' + g, (w) => w.name)).map((w) => w.id);
  }
  return [];
}
/** 其他种类的档案没有固定的先后，不翻页 */
export function nearOf(a: Archive, table: string, row: Row): { prev?: string; next?: string; at: number; total: number } | null {
  const ids = siblings(a, table, row), at = ids.indexOf(String(row.id));
  return at < 0 || ids.length < 2 ? null : { prev: ids[at - 1], next: ids[at + 1], at, total: ids.length };
}
