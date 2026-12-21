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
import { applyMotion, loadMotion, type MotionLevel } from './motion/level';
import { warmIndex } from './lib/search';

export type PageName = 'home' | 'worlds' | 'timeline' | 'people' | 'archive' | 'search' | 'project';
/** uid：每次进页面领一个编号，页面层靠它认出“是不是同一页”（返回时上一页原样保留）；via：怎么进来的，决定切页动画 */
export type Route = { page: PageName; params?: Record<string, string>; uid?: number; via?: 'tab' | 'push' };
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
  /** 打开的档案弹层（可以一层层点进去，返回键一层层退） */
  records: RecordRef[];
  recent: ShelfItem[];
  favorites: ShelfItem[];
  /** 设置面板、快速搜索面板（档案馆、顶栏等好几个地方都能打开） */
  settingsOpen: boolean;
  searchOpen: boolean;
  setSettingsOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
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
let uidSeq = 0;
const HOME: Route = { page: 'home', uid: 0 };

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
    stack: [HOME],
    theme: loadTheme(),
    readingSize: loadReadingSize(),
    motion: loadMotion(),
    records: [],
    recent: [],
    favorites: [],
    settingsOpen: false,
    searchOpen: false,
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    setSearchOpen: (searchOpen) => set({ searchOpen }),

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
      if (cached?.complete && cached.ownerId === owner) { set({ archive: cached, syncText: '已打开本机档案 · 正在对一下云端' }); warmIndex(cached); }
      else set({ syncText: '第一次打开 · 正在下载档案' });
      await get().sync(false);
    },

    async login(email, password) {
      const s = await signIn(email.trim(), password);
      lastEmail.set(email.trim());
      if (get().archive?.ownerId !== s.user.id) set({ archive: null });
      set({ stack: [HOME] });
      await get().boot();
    },

    logout() {
      clearSession();
      bindSession(null);
      // 个人档案快照留在本机（IndexedDB），重新登录可以秒开；退出后界面上不再显示。
      set({ session: null, archive: null, stack: [HOME], records: [], recent: [], favorites: [], settingsOpen: false, searchOpen: false, syncText: '已退出登录 · 档案快照保留在本机，重新登录可快速打开' });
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
              set({ syncText: `档案已是最新 · 数据 ${revisionOf(a)}` });
              return;
            }
            set({ syncText: '云端有新内容 · 后台更新中' });
          } else {
            set({ syncText: a?.complete ? '旧档案可阅读 · 正在后台更新云库' : '首次同步 · 正在读取云端资料……' });
          }
          const next = await pullArchive(owner, (done, total) => {
            if (get().session?.user.id === owner) set({ syncText: `${a?.complete ? '后台更新' : '正在下载档案'} · ${done}/${total}` });
          });
          if (get().session?.user.id !== owner) return;
          set({ archive: next });
          warmIndex(next);
          const saved = await writeArchive(next);
          set({ syncText: saved ? `已完整同步 · 数据 ${revisionOf(next)}` : `已完整同步 · 手机空间不足，没存进离线档案` });
        } catch (e) {
          if (get().session?.user.id !== owner) return;
          const msg = (e as Error).message || String(e);
          set({ syncText: a?.complete ? `同步未完成，先用本机档案 · ${msg}` : `同步没成功 · ${msg}` });
        } finally {
          set({ syncing: false });
          syncRun = null;
        }
      })();
      return syncRun;
    },

    go(page, params, opts) {
      set(({ stack }) => {
        // 书房永远是最底下那一层（同一个 uid），回书房时它原样还在
        const home = stack[0]?.page === 'home' ? stack[0] : HOME;
        if (page === 'home') return { stack: [home], records: [] };
        const top = stack[stack.length - 1];
        if (top.page === page && JSON.stringify(top.params || {}) === JSON.stringify(params || {})) return { stack, records: [] };
        const route: Route = { page, params, uid: ++uidSeq, via: opts?.root ? 'tab' : 'push' };
        if (opts?.root) return { stack: [home, route], records: [] };
        return { stack: [...stack, route], records: [] };
      });
    },

    back() {
      const { stack } = get();
      if (stack.length <= 1) return false;
      set({ stack: stack.slice(0, -1) });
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
