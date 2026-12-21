// 收藏和最近翻阅：只存在这台手机上，按账号分开。键名和旧界面一致（mi12_<账号>_recent / favorites）。
export type ShelfItem = { table: string; id: string; title: string; project_id?: string | null; at?: number };

const key = (owner: string, what: 'recent' | 'favorites') => `mi12_${owner}_${what}`;

export function loadShelf(owner: string, what: 'recent' | 'favorites'): ShelfItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(key(owner, what)) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.table === 'string' && x.id) : [];
  } catch {
    return [];
  }
}

export function saveShelf(owner: string, what: 'recent' | 'favorites', items: ShelfItem[]) {
  try { localStorage.setItem(key(owner, what), JSON.stringify(items)); } catch { /* 存不下就算了 */ }
}
