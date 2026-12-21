// 全局状态：登录、本机档案、同步进度、页面导航（含返回栈）、主题。
import { create } from 'zustand';
import { bindSession, signIn, updateUserMeta } from './data/api';
import { readArchive, writeArchive } from './data/cache';
import { clearSession, displayNameOf, lastEmail, lastName, legacyLocalArchive, loadSession, type Session } from './data/session';
import { isUpToDate, pullArchive, revisionOf } from './data/sync';
import type { Archive } from './data/types';
import { applyTheme, loadReadingSize, loadTheme, type Theme } from './lib/theme';
import { loadShelf, saveShelf, type ShelfItem } from './lib/personal';
import { titleOf } from './lib/format';
import { rowBy } from './lib/lookup';
import { APP_VERSION } from './data/config';
import { applyMotion, loadMotion, type MotionLevel } from './motion/level';

export type PageName = 'home' | 'worlds' | 'timeline' | 'people' | 'archive' | 'search' | 'project';
export type Route = { page: PageName; params?: Record<string, string> };
export type RecordRef = { table: string; id: string };
/** 和旧界面相同的页面 id，外壳的返回键靠它判断“是不是在首页” */
export const PAGE_ID: Record<PageName | 'auth', string> = {
  auth: 'authPage', home: 'homePage', worlds: 'worldPage', timeline: 'timelinePage', people: 'peoplePage',
  archive: 'archivePage', search: 'searchPage', project: 'projectPage',
};

type State = {
  session: Session | null;
  archive: Archive | null;
  syncText: string;
  syncing: boolean;
  stack: Route[];
  theme: Theme;
  readingSize: number;
  motion: MotionLevel;
  /** 页面切换方向：1 往里走，-1 返回（决定滑入方向） */
  navDir: 1 | -1;
  /** 打开的档案弹层（可以一层层点进去，返回键一层层退） */
  records: RecordRef[];
  recent: ShelfItem[];
  favorites: ShelfItem[];
  boot: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  sync: (force?: boolean) => Promise<void>;
  go: (page: PageName, params?: Record<string, string>, opts?: { root?: boolean }) => void;
  back: () => boolean;
  setParams: (params: Record<string, string>) => void;
  openRecord: (table: string, id: string) => void;
  closeRecord: (all?: boolean) => void;
  toggleFavorite: (table: string, id: string) => boolean;
  setTheme: (t: Theme) => void;
  setReadingSize: (n: number) => void;
  setMotion: (m: MotionLevel) => void;
  setDisplayName: (name: string) => Promise<void>;
};

let syncRun: Promise<void> | null = null;
/** 每一层页面离开时的滚动位置，返回时滚回原处 */
const scrollMemo: number[] = [];
let pendingScroll = 0;
/** 新页面进场后要滚到的位置（返回时是原来的位置，往里走是顶部） */
export const takePendingScroll = () => { const y = pendingScroll; pendingScroll = 0; return y; };

export const useMi = create<State>((set, get) => {
  const setSession = (s: Session | null) => {
    set({ session: s });
    const name = displayNameOf(s?.user);
    if (s) lastName.set(name);
  };
  bindSession(loadSession(), setSession);

  return {
    session: loadSession(),
    archive: null,
    syncText: '正在打开你的书房…',
    syncing: false,
    stack: [{ page: 'home' }],
    theme: loadTheme(),
    readingSize: loadReadingSize(),
    motion: loadMotion(),
    navDir: 1,
    records: [],
    recent: [],
    favorites: [],

    async boot() {
      const s = get().session;
      if (!s) { set({ syncText: '登录后会自动同步。' }); return; }
      const owner = s.user.id;
      set({ recent: loadShelf(owner, 'recent'), favorites: loadShelf(owner, 'favorites') });
      let cached = await readArchive(owner);
      if (!cached) {
        const legacy = legacyLocalArchive<Archive>();
        if (legacy?.complete && legacy.ownerId === owner) cached = legacy;
      }
      if (get().session?.user.id !== owner) return;
      if (cached?.complete && cached.ownerId === owner) set({ archive: cached, syncText: '已打开本机档案 · 检查云端有无更新' });
      else set({ syncText: '首次建立本机档案 · 正在读取云库' });
      await get().sync(false);
    },

    async login(email, password) {
      const s = await signIn(email.trim(), password);
      lastEmail.set(email.trim());
      if (get().archive?.ownerId !== s.user.id) set({ archive: null });
      set({ stack: [{ page: 'home' }] });
      await get().boot();
    },

    logout() {
      clearSession();
      bindSession(null);
      // 个人档案快照留在本机（IndexedDB），重新登录可以秒开；退出后界面上不再显示。
      set({ session: null, archive: null, stack: [{ page: 'home' }], records: [], recent: [], favorites: [], syncText: '已退出登录 · 档案快照保留在本机，重新登录可快速打开' });
    },

    async sync(force = false) {
      if (syncRun) return syncRun;
      const s = get().session;
      if (!s) return;
      const owner = s.user.id;
      syncRun = (async () => {
        set({ syncing: true });
        const a = get().archive;
        try {
          if (!force && a?.complete && a.ownerId === owner) {
            if (await isUpToDate(a)) {
              set({ syncText: `本机档案已是最新 · 数据 ${revisionOf(a)} · 界面 ${APP_VERSION}` });
              return;
            }
            set({ syncText: '旧档案已显示 · 后台更新新增内容' });
          } else {
            set({ syncText: a?.complete ? '旧档案可阅读 · 正在后台更新云库' : '首次同步 · 正在读取云端资料……' });
          }
          const next = await pullArchive(owner, (done, total) => {
            if (get().session?.user.id === owner) set({ syncText: `${a?.complete ? '后台更新' : '首次导入'} · ${done}/${total} 类资料` });
          });
          if (get().session?.user.id !== owner) return;
          set({ archive: next });
          const saved = await writeArchive(next);
          set({ syncText: `云端档案已完整同步 · 数据 ${revisionOf(next)} · 界面 ${APP_VERSION}${saved ? '' : ' · 本机空间不足，这次没存进离线档案'}` });
        } catch (e) {
          if (get().session?.user.id !== owner) return;
          const msg = (e as Error).message || String(e);
          set({ syncText: a?.complete ? `本次同步未完成 · ${msg} · 先用本机档案` : `同步没成功 · ${msg}` });
        } finally {
          set({ syncing: false });
          syncRun = null;
        }
      })();
      return syncRun;
    },

    go(page, params, opts) {
      const route: Route = { page, params };
      const before = get().stack;
      scrollMemo[before.length - 1] = window.scrollY;
      set(({ stack }) => {
        if (page === 'home') return { stack: [route], records: [], navDir: stack.length > 1 ? -1 : 1 };
        if (opts?.root) return { stack: [{ page: 'home' }, route], records: [], navDir: 1 };
        const top = stack[stack.length - 1];
        if (top.page === page && JSON.stringify(top.params || {}) === JSON.stringify(params || {})) return { stack, records: [] };
        return { stack: [...stack, route], records: [], navDir: 1 };
      });
      pendingScroll = 0;
    },

    back() {
      const { stack } = get();
      if (stack.length <= 1) return false;
      pendingScroll = scrollMemo[stack.length - 2] || 0;
      set({ stack: stack.slice(0, -1), navDir: -1 });
      return true;
    },

    setParams(params) {
      set(({ stack }) => {
        const top = stack[stack.length - 1];
        return { stack: [...stack.slice(0, -1), { ...top, params: { ...(top.params || {}), ...params } }] };
      });
    },

    openRecord(table, id) {
      const { records, archive, session } = get();
      const top = records[records.length - 1];
      if (top?.table === table && top.id === id) return;
      set({ records: [...records, { table, id }] });
      const row = rowBy(archive, table, id);
      const owner = session?.user.id;
      if (row && owner) {
        const item: ShelfItem = { table, id, title: titleOf(row), project_id: (row.project_id as string) || null, at: Date.now() };
        const recent = [item, ...get().recent.filter((x) => !(x.table === table && x.id === id))].slice(0, 18);
        set({ recent });
        saveShelf(owner, 'recent', recent);
      }
    },

    closeRecord(all) {
      set(({ records }) => ({ records: all ? [] : records.slice(0, -1) }));
    },

    toggleFavorite(table, id) {
      const { favorites, archive, session } = get();
      const owner = session?.user.id;
      const has = favorites.some((x) => x.table === table && x.id === id);
      const row = rowBy(archive, table, id);
      const next = has ? favorites.filter((x) => !(x.table === table && x.id === id)) : row ? [{ table, id, title: titleOf(row), project_id: (row.project_id as string) || null }, ...favorites] : favorites;
      set({ favorites: next });
      if (owner) saveShelf(owner, 'favorites', next);
      return !has;
    },

    setTheme(theme) {
      set({ theme });
      applyTheme(theme, get().readingSize);
    },
    setReadingSize(readingSize) {
      set({ readingSize });
      applyTheme(get().theme, readingSize);
    },
    setMotion(motion) {
      set({ motion });
      applyMotion(motion);
    },
    async setDisplayName(name) {
      await updateUserMeta({ display_name: name.trim() });
      lastName.set(name.trim());
    },
  };
});

export const currentRoute = (s: State) => s.stack[s.stack.length - 1];
