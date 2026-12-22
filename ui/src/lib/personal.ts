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

/** 人物页里收起来的项目 */
export function loadFolds(owner: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(`mi12_${owner}_fold_people`) || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
export function saveFolds(owner: string, ids: string[]) {
  try { localStorage.setItem(`mi12_${owner}_fold_people`, JSON.stringify(ids)); } catch { /* 存不下就算了 */ }
}

/** 人物卡的样式：flat 横版一行一个，tile 小卡牌一排三个 */
export type PeopleView = 'flat' | 'tile';
export function loadPeopleView(): PeopleView { try { return localStorage.getItem('mi_people_view') === 'tile' ? 'tile' : 'flat'; } catch { return 'flat'; } }
export function savePeopleView(v: PeopleView) { try { localStorage.setItem('mi_people_view', v); } catch { /* 存不下就算了 */ } }

export function saveShelf(owner: string, what: 'recent' | 'favorites', items: ShelfItem[]) {
  try { localStorage.setItem(key(owner, what), JSON.stringify(items)); } catch { /* 存不下就算了 */ }
}
