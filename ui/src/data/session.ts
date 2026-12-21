// 登录状态：和旧界面共用同一个本机键名 mi_session_v3，切换新旧界面不用重新登录。
export type User = { id: string; email?: string; user_metadata?: Record<string, unknown> };
export type Session = { access_token: string; refresh_token: string; user: User };

const SESSION_KEY = 'mi_session_v3';
const LEGACY_CACHE_KEY = 'mi_cache_v3';
const LAST_EMAIL_KEY = 'mi_last_email';
const LAST_NAME_KEY = 'mi_last_name';

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

export function loadSession(): Session | null {
  const s = read<Session>(SESSION_KEY);
  return s && s.access_token && s.refresh_token && s.user?.id ? s : null;
}

export function saveSession(s: Session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* 存不下也能继续用，只是下次要重新登录 */ }
}

export function clearSession() {
  for (const k of [SESSION_KEY, LEGACY_CACHE_KEY]) try { localStorage.removeItem(k); } catch { /* ignore */ }
}

export const lastEmail = {
  get: () => { try { return localStorage.getItem(LAST_EMAIL_KEY) || ''; } catch { return ''; } },
  set: (v: string) => { try { localStorage.setItem(LAST_EMAIL_KEY, v); } catch { /* ignore */ } },
};

/** 登录页的称呼：登录前还不知道是谁，就用上次登录的人的称呼。 */
export const lastName = {
  get: () => { try { return localStorage.getItem(LAST_NAME_KEY) || ''; } catch { return ''; } },
  set: (v: string) => { try { v ? localStorage.setItem(LAST_NAME_KEY, v) : localStorage.removeItem(LAST_NAME_KEY); } catch { /* ignore */ } },
};

export function displayNameOf(user: User | undefined | null): string {
  const m = user?.user_metadata || {};
  for (const k of ['display_name', 'nickname', 'name', 'full_name']) {
    const v = m[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

/** 旧界面在 localStorage 里也可能存过一份快照（IndexedDB 不可用时的备份）。 */
export function legacyLocalArchive<T>(): T | null {
  return read<T>(LEGACY_CACHE_KEY);
}
