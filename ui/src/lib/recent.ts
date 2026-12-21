// 最近搜过的词（只存在这台手机上）
const KEY = 'mi_recent_searches';
export function recentSearches(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
export function rememberSearch(q: string) {
  const t = q.trim();
  if (!t) return;
  const next = [t, ...recentSearches().filter((x) => x !== t)].slice(0, 8);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
}
