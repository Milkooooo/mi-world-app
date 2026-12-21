// 同步：先比对云端 app_meta 的数据版本号，没变就不重新下载；变了就分页拉全部表，拉完再核对一次版本号。
import { rest } from './api';
import { SYNC_SPECS } from './specs';
import type { AppMeta, Archive, Row } from './types';

const PAGE = 200;

async function allRows(table: string, select = '*', order = 'id.asc'): Promise<Row[]> {
  const out: Row[] = [];
  const keys = new Set<string>();
  for (let offset = 0; ; ) {
    const rows = await rest<Row[]>(`${table}?select=${select}&order=${order}&limit=${PAGE}&offset=${offset}`);
    if (!Array.isArray(rows)) throw new Error('云端返回格式异常：' + table);
    if (!rows.length) break;
    for (const r of rows) {
      const key = String(r.id ?? r.change_item_id ?? (r.event_id ? [r.event_id, r.character_id, r.relationship_id].join('/') : JSON.stringify(r)));
      if (keys.has(key)) throw new Error('分页顺序发生变化，请重新同步：' + table);
      keys.add(key);
      out.push(r);
    }
    offset += rows.length;
  }
  return out;
}

export const revisionOf = (a: Archive | null | undefined) => a?.meta?.[0]?.current_revision ?? null;

/** 云端数据版本号和本机一样就返回 true（不用重新下载）。 */
export async function isUpToDate(a: Archive): Promise<boolean> {
  const latest = await rest<AppMeta[]>('app_meta?select=id,current_revision&limit=1');
  const remote = latest?.[0]?.current_revision;
  const local = revisionOf(a);
  return remote != null && local != null && String(remote) === String(local);
}

export async function pullArchive(owner: string, progress: (done: number, total: number) => void): Promise<Archive> {
  const startMeta = (await allRows('app_meta')) as AppMeta[];
  const next: Archive = { ownerId: owner };
  const queue = SYNC_SPECS.slice();
  let done = 0;
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (queue.length) {
        const [key, table, select, order] = queue.shift()!;
        next[key] = await allRows(table, select || '*', order || 'id.asc');
        progress(++done, SYNC_SPECS.length);
      }
    }),
  );
  next.meta = (await allRows('app_meta')) as AppMeta[];
  if (String(startMeta[0]?.current_revision) !== String(next.meta[0]?.current_revision)) {
    throw new Error('同步期间云端版本发生变化，已保留上一份完整档案，请再同步一次');
  }
  next.syncedAt = new Date().toISOString();
  next.complete = true;
  return next;
}
