// 全局状态：登录、本机档案、同步进度、页面导航（含返回栈）、主题。
import { create } from 'zustand';
import { bindSession, rest, rpc, signIn, updateUserMeta } from './data/api';
import { readArchive, writeArchive } from './data/cache';
import { clearSession, displayNameOf, lastEmail, lastName, legacyLocalArchive, loadSession, type Session } from './data/session';
import { absorbPhotos, isUpToDate, pullArchive, pullLight, pullPending, revisionOf } from './data/sync';
import type { Archive, PendingEdit, SortPref } from './data/types';
import { applyTheme, loadReadingSize, loadTheme, type Theme } from './lib/theme';
import { loadFxNames, saveFxNames, tidyName, type FxNames } from './lib/names';
import { loadFxLevel, loadFxPicks, saveFxLevel, saveFxPick, type FxLevel, type FxPick } from './lib/aura';
import { saveCoverPick, type CoverPick } from './lib/covers';
import { loadPeopleView, loadShelf, savePeopleView, saveShelf, type PeopleView, type ShelfItem } from './lib/personal';
import { titleOf } from './lib/format';
import { recountPhotos } from './lib/indexes';
import { saveAlone } from './lib/kin';
import { forgetIndex, rowBy } from './lib/lookup';
import { buzz } from './motion/haptic';
import { applyMotion, loadMotion, type MotionLevel } from './motion/level';
import { reveal } from './motion/reveal';
import { feedPack, onPacked } from './lib/pack';
import { warmIndex } from './lib/search';

export type PageName = 'home' | 'worlds' | 'timeline' | 'people' | 'archive' | 'search' | 'project';
/** uid：每次进页面领一个编号，页面层靠它认出“是不是同一页”（返回时上一页原样保留）；via：怎么进来的，决定切页动画 */
export type Route = { page: PageName; params?: Record<string, string>; uid?: number; via?: 'tab' | 'push' };
/** 纵览模式现在看的是哪个场景、哪个项目；id：一进去就对准谁 */
export type View = { kind: 'home' | 'worlds' | 'timeline' | 'people' | 'archive'; pid?: string; id?: string };
/** 纵览模式自己先处理返回键：放下手里的、退回上一个场景；处理不了再退出 */
export const sceneBack: { fn: (() => boolean) | null } = { fn: null };
export type RecordRef = { table: string; id: string };
/** 正在改哪张卡；focus：直接展开哪一栏 */
export type EditTarget = RecordRef & { focus?: string };
export type Toast = { id: number; text: string; tone: 'ok' | 'bad' | 'info' };
export type CardEdit = { requestId: string; table: string; id: string; label: string; before: Record<string, unknown>; patch: Record<string, unknown>; note: string };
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
  /** 上一次同步成没成（顶栏的小勾、下拉同步要看） */
  syncEnd: { ok: boolean; n: number } | null;
  stack: Route[];
  theme: Theme;
  readingSize: number;
  motion: MotionLevel;
  peopleView: PeopleView;
  /** 打开的档案弹层（可以一层层点进去，返回键一层层退） */
  records: RecordRef[];
  recent: ShelfItem[];
  favorites: ShelfItem[];
  /** 设置面板、快速搜索面板（档案馆、顶栏等好几个地方都能打开） */
  settingsOpen: boolean;
  searchOpen: boolean;
  /**
   * 档案里这几类会在本机单独更新（不换整份档案，别的索引不用重建）。
   * 数字变了就说明那一类换过，用到它的界面订阅对应的数字就行。
   */
  sortRev: number;
  pendingRev: number;
  photoRev: number;
  editing: EditTarget | null;
  /** 卡牌鉴赏：一副牌（人物编号）和从哪张看起 */
  deck: { ids: string[]; at: string } | null;
  /** 纵览模式：null 就是平时的档案模式 */
  overview: View | null;
  /** 底部的轻提示，最多叠三条，新的在最下面 */
  toasts: Toast[];
  dropToast: (id: number) => void;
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
  /** 翻页：最上面这一份换成另一份，不多叠一层 */
  turnRecord: (table: string, id: string) => void;
  closeRecord: (all?: boolean) => void;
  toggleFavorite: (table: string, id: string) => boolean;
  /** at：从屏幕上哪一点荡开 */
  setTheme: (t: Theme, at?: { x: number; y: number }) => void;
  setReadingSize: (n: number) => void;
  setMotion: (m: MotionLevel) => void;
  setPeopleView: (v: PeopleView) => void;
  /** 正在给谁换封面；image：先摆上哪张来看 */
  covering: { id: string; image?: string } | null;
  openCover: (c: { id: string; image?: string } | null) => void;
  /** 封面用哪张图、怎么取景（只存在这台手机上）；传 null = 交还给自动挑 */
  setCover: (characterId: string, pick: CoverPick | null) => boolean;
  /** 这张卡要不要用别的世界的 TA 的通用图 */
  setAlone: (characterId: string, alone: boolean) => void;
  /** 招牌特效：总开关、自己给谁换过哪一样（只存在这台手机上）、正在给谁挑 */
  /** 招牌特效开几成：full 全开、calm 安静点、off 关 */
  fxLevel: FxLevel;
  fxOn: boolean;
  fx: Record<string, FxPick>;
  dressing: RecordRef | null;
  setFxLevel: (v: FxLevel) => void;
  setFx: (id: string, pick: FxPick | null) => boolean;
  /** 自己给招式起的名字；nameFx 传 null 或空的 = 用回原来的 */
  fxNames: FxNames;
  nameFx: (slot: string, name: string | null) => boolean;
  openDress: (r: RecordRef | null) => void;
  /** 整屏放一招；n：第几次（同一招连着放也算新的一次） */
  /** egg：这一场是彩蛋 */
  casting: (RecordRef & { move: string; name: string; egg?: boolean; n: number }) | null;
  cast: (c: (RecordRef & { move: string; name: string; egg?: boolean }) | null) => void;
  setDisplayName: (name: string) => Promise<void>;
  notify: (text: string, tone?: Toast['tone']) => void;
  /** 换掉档案里的某几类，并在空闲时存进本机 */
  patchArchive: (part: Partial<Archive>) => void;
  openEdit: (t: EditTarget | null) => void;
  openDeck: (d: { ids: string[]; at: string } | null) => void;
  openOverview: (v: View) => void;
  /** 回档案模式：在纵览里换过栏目的，就停在对应的那一页；stay = 别的地方会接着跳转 */
  closeOverview: (stay?: boolean) => void;
  /** 存成“待核对修改”，不直接改总库。返回编辑期间原卡是不是被别处改过 */
  submitEdit: (e: CardEdit) => Promise<{ stale: boolean }>;
  withdrawEdit: (e: PendingEdit, before?: () => Promise<void>) => Promise<void>;
  /** 保存我排的顺序；ids 传空数组 = 恢复默认顺序 */
  saveOrder: (type: string, key: string, ids: string[]) => Promise<boolean>;
  /** 改过参考图：把图片目录补回来。没补成返回 false */
  photosChanged: () => Promise<boolean>;
};

let syncRun: Promise<void> | null = null;
let toastSeq = 0, castSeq = 0;
let syncSeq = 0;
let photoRun: Promise<unknown> = Promise.resolve();
/** 同一个列表连着拖几次：排着队存，只有最后一次算数 */
const orderRuns = new Map<string, { n: number; busy: number; tail: Promise<unknown>; saved: SortPref[] }>();

/** 本机档案有小改动：等手闲下来再存（整份写一次不便宜）；切到后台前一定存掉 */
let dirty: Archive | null = null;
let dirtyTimer: ReturnType<typeof setTimeout> | undefined;
function flushArchive() {
  clearTimeout(dirtyTimer);
  const a = dirty;
  dirty = null;
  if (a) void writeArchive(a);
}
function persistSoon(a: Archive) {
  dirty = a;
  clearTimeout(dirtyTimer);
  dirtyTimer = setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => flushArchive(), { timeout: 4000 }) : flushArchive()), 1500);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) flushArchive(); });
/** 是从哪个栏目进纵览的：没换过栏目，出来时就还是原来那一页 */
let wayIn: View['kind'] = 'home';
let uidSeq = 0;
const HOME: Route = { page: 'home', uid: 0 };

export const useMi = create<State>((set, get) => {
  /** 看过的记进“最近看过” */
  const sawRecord = (table: string, id: string) => {
    const { archive, session } = get(), row = rowBy(archive, table, id), owner = session?.user.id;
    if (!row || !owner) return;
    const item: ShelfItem = { table, id, title: titleOf(row), project_id: (row.project_id as string) || null, at: Date.now() };
    const recent = [item, ...get().recent.filter((x) => !(x.table === table && x.id === id))].slice(0, 18);
    set({ recent });
    saveShelf(owner, 'recent', recent);
  };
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
    syncEnd: null,
    stack: [HOME],
    theme: loadTheme(),
    readingSize: loadReadingSize(),
    motion: loadMotion(),
    peopleView: loadPeopleView(),
    records: [],
    recent: [],
    favorites: [],
    settingsOpen: false,
    searchOpen: false,
    sortRev: 0,
    pendingRev: 0,
    photoRev: 0,
    editing: null,
    deck: null,
    covering: null,
    fxLevel: loadFxLevel(),
    fxNames: {},
    fxOn: loadFxLevel() !== 'off',
    fx: {},
    dressing: null,
    casting: null,
    overview: null,
    toasts: [],
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    setSearchOpen: (searchOpen) => set({ searchOpen }),

    async boot() {
      const s = get().session;
      if (!s) { set({ syncText: '登录后会自动同步。' }); return; }
      const owner = s.user.id;
      set({ recent: loadShelf(owner, 'recent'), favorites: loadShelf(owner, 'favorites'), fx: loadFxPicks(owner), fxNames: loadFxNames(owner) });
      let cached = await readArchive(owner);
      if (!cached) {
        const legacy = legacyLocalArchive<Archive>();
        if (legacy?.complete && legacy.ownerId === owner) cached = legacy;
      }
      if (get().session?.user.id !== owner) return;
      if (cached?.complete && cached.ownerId === owner) { set({ archive: cached, syncText: '已打开本机档案 · 正在对一下云端' }); warmIndex(cached); feedPack(cached); }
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
      flushArchive();
      clearSession();
      bindSession(null);
      feedPack(null);
      // 个人档案快照留在本机（IndexedDB），重新登录可以秒开；退出后界面上不再显示。
      set({ session: null, archive: null, stack: [HOME], records: [], recent: [], favorites: [], settingsOpen: false, searchOpen: false, editing: null, deck: null, covering: null, dressing: null, casting: null, fx: {}, overview: null, toasts: [], syncText: '已退出登录 · 档案快照保留在本机，重新登录可快速打开' });
    },

    async sync(force = false) {
      if (syncRun) return syncRun;
      const s = get().session;
      if (!s) return;
      const owner = s.user.id;
      syncRun = (async () => {
        set({ syncing: true });
        const a = get().archive;
        let ok = false;
        try {
          if (!force && a?.complete && a.ownerId === owner) {
            if (await isUpToDate(a)) {
              ok = true;
              set({ syncText: `档案已是最新 · 数据 ${revisionOf(a)}` });
              // 待核对修改和排序不动版本号，顺手看一眼有没有变
              const light = await pullLight().catch(() => null);
              if (light && get().archive === a && (JSON.stringify(light.pendingEdits) !== JSON.stringify(a.pendingEdits) || JSON.stringify(light.sortPrefs) !== JSON.stringify(a.sortPrefs))) get().patchArchive(light);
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
          dirty = null; // 整份新的马上就存，旧的那份不用再存了
          set({ archive: next });
          warmIndex(next);
          feedPack(next);
          ok = true;
          const saved = await writeArchive(next);
          set({ syncText: saved ? `已完整同步 · 数据 ${revisionOf(next)}` : `已完整同步 · 手机空间不足，没存进离线档案` });
        } catch (e) {
          if (get().session?.user.id !== owner) return;
          const msg = (e as Error).message || String(e);
          set({ syncText: a?.complete ? `同步未完成，先用本机档案 · ${msg}` : `同步没成功 · ${msg}` });
        } finally {
          set({ syncing: false, syncEnd: { ok, n: ++syncSeq } });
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
      const { stack, overview } = get();
      if (overview) { if (!sceneBack.fn?.()) get().closeOverview(); return true; }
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
      const { records } = get();
      const top = records[records.length - 1];
      if (top?.table === table && top.id === id) return;
      set({ records: [...records, { table, id }] });
      sawRecord(table, id);
    },

    turnRecord(table, id) {
      const { records } = get();
      if (!records.length) return;
      set({ records: [...records.slice(0, -1), { table, id }] });
      sawRecord(table, id);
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

    setTheme(theme, at) {
      if (theme === get().theme) return;
      reveal(() => { set({ theme }); applyTheme(theme, get().readingSize); }, theme, get().overview ? undefined : at);
    },
    setReadingSize(readingSize) {
      set({ readingSize });
      applyTheme(get().theme, readingSize);
    },
    setMotion(motion) {
      set({ motion });
      applyMotion(motion);
    },
    setPeopleView(peopleView) { set({ peopleView }); savePeopleView(peopleView); },
    openCover(covering) { set({ covering }); },
    setCover(characterId, pick) {
      const a = get().archive;
      if (!a) return false;
      const ok = saveCoverPick(a.ownerId, characterId, pick);
      recountPhotos(a);
      set((s) => ({ photoRev: s.photoRev + 1 }));
      return ok;
    },
    setAlone(characterId, alone) {
      const a = get().archive;
      if (!a) return;
      saveAlone(a.ownerId, characterId, alone);
      recountPhotos(a);
      set((s) => ({ photoRev: s.photoRev + 1 }));
    },
    setFxLevel(fxLevel) { set({ fxLevel, fxOn: fxLevel !== 'off' }); saveFxLevel(fxLevel); },
    setFx(id, pick) {
      const owner = get().session?.user.id;
      if (!owner) return false;
      const ok = saveFxPick(owner, id, pick), fx = { ...get().fx };
      if (pick) fx[id] = pick; else delete fx[id];
      set({ fx });
      return ok;
    },
    nameFx(slot, name) {
      const owner = get().session?.user.id;
      if (!owner) return false;
      const fxNames = { ...get().fxNames }, say = tidyName(name || '');
      if (say) fxNames[slot] = say; else delete fxNames[slot];
      set({ fxNames });
      return saveFxNames(owner, fxNames);
    },
    openDress(dressing) { set({ dressing }); },
    cast(c) { set({ casting: c && { ...c, n: ++castSeq } }); },
    async setDisplayName(name) {
      await updateUserMeta({ display_name: name.trim() });
      lastName.set(name.trim());
    },

    notify(text, tone = 'ok') {
      buzz(tone === 'bad' ? 'nope' : 'tap');
      // 一模一样的话不叠第二条，换成新的重新计时
      set((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text), { id: ++toastSeq, text, tone }].slice(-3) }));
    },
    dropToast(id) { set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })); },

    patchArchive(part) {
      const a = get().archive;
      if (!a) return;
      Object.assign(a, part);
      if (part.referenceImages) { forgetIndex(a, 'character_reference_images'); recountPhotos(a); feedPack(a); }
      if (part.history) forgetIndex(a, 'change_log');
      if (part.meta && !get().syncing) set({ syncText: `档案已是最新 · 数据 ${revisionOf(a)}` });
      set((s) => ({ sortRev: s.sortRev + (part.sortPrefs ? 1 : 0), pendingRev: s.pendingRev + (part.pendingEdits ? 1 : 0), photoRev: s.photoRev + (part.referenceImages ? 1 : 0) }));
      persistSoon(a);
    },

    openEdit(editing) { set({ editing }); },
    openDeck(deck) { set({ deck }); },
    openOverview(v) {
      if (!get().overview) wayIn = v.kind;
      set({ overview: v });
    },
    closeOverview(stay) {
      const v = get().overview;
      set({ overview: null });
      if (stay || !v || v.kind === wayIn) return;
      get().go(v.kind, v.kind === 'home' || v.kind === 'archive' || !v.pid || v.pid === 'all' ? undefined : { project: v.pid }, { root: true });
    },

    async submitEdit(e) {
      const owner = get().session?.user.id;
      const r = await rpc<{ ok?: boolean; snapshot_stale?: boolean } | null>('submit_card_edit_v2', {
        p_request_id: e.requestId, p_target_table: e.table, p_target_id: e.id, p_card_label: e.label,
        p_before_snapshot: e.before, p_proposed_patch: e.patch, p_user_note: e.note,
      });
      if (!r?.ok) throw new Error('云端没有确认存好');
      // 存好了就算成功；列表这会儿没刷出来也不要紧，下次同步会补上
      const pendingEdits = await pullPending().catch(() => null);
      if (pendingEdits && get().session?.user.id === owner) get().patchArchive({ pendingEdits });
      return { stale: !!r.snapshot_stale };
    },

    async withdrawEdit(e, before) {
      // 只撤还在等核对的：万一这会儿正好被核对执行了，就不能再改它的状态
      const waiting = 'status=in.(待核对,待确认)';
      const body = JSON.stringify({ status: '已撤回', decided_at: new Date().toISOString() });
      const done = await rest<unknown[]>(`change_sets?id=eq.${encodeURIComponent(e.change_set_id)}&${waiting}`, { method: 'PATCH', body });
      const pendingEdits = await (async () => {
        if (done?.length) await rest(`change_items?change_set_id=eq.${encodeURIComponent(e.change_set_id)}&${waiting}`, { method: 'PATCH', body: JSON.stringify({ status: '已撤回' }) }).catch(() => null);
        return pullPending().catch(() => (get().archive?.pendingEdits || []).filter((x) => !done?.length || x.change_set_id !== e.change_set_id));
      })();
      if (done?.length) await before?.(); // 先盖好“已撤回”的章，卡片再从列表里拿走
      get().patchArchive({ pendingEdits });
      if (!done?.length) throw new Error('这条已经被核对处理过了，撤不回来');
    },

    async saveOrder(type, key, ids) {
      const a = get().archive, owner = get().session?.user.id;
      if (!a || !owner) return false;
      const list = ids.slice(0, 500); // 云端一次最多收 500 张；排在后面的仍按默认顺序接着排
      const mine = (p: SortPref) => p.scope_type === type && p.scope_key === key;
      const put = (rows: SortPref[]) => get().patchArchive({ sortPrefs: [...(get().archive?.sortPrefs || []).filter((p) => !mine(p)), ...rows] });
      const scope = type + '/' + key;
      const run = orderRuns.get(scope) || { n: 0, busy: 0, tail: Promise.resolve(), saved: [] };
      // saved：云端确认过的那份顺序，存失败就退回到它
      if (!run.busy) run.saved = (a.sortPrefs || []).filter(mine);
      const rows = list.map((item_id, position) => ({ owner_id: owner, scope_type: type, scope_key: key, item_id, position }));
      put(rows);
      const n = ++run.n;
      run.busy++;
      const job = run.tail.then(async () => {
        if (n !== run.n) return; // 后面又拖了一次，这次不用存了
        if (list.length) await rpc('save_ui_sort_preferences', { p_scope_type: type, p_scope_key: key, p_item_ids: list });
        else await rest(`ui_sort_preferences?scope_type=eq.${encodeURIComponent(type)}&scope_key=eq.${encodeURIComponent(key)}`, { method: 'DELETE' });
      });
      run.tail = job.catch(() => {});
      orderRuns.set(scope, run);
      try {
        await job;
        if (n === run.n) run.saved = rows;
        return true;
      } catch {
        if (n === run.n && get().session?.user.id === owner) { put(run.saved); get().notify('顺序没存上，已经放回原样。连上网再试试', 'bad'); }
        return false;
      } finally {
        run.busy--;
      }
    },

    photosChanged() {
      // 连着改几张：一次一次来，不然后读到的旧结果会盖掉新的
      const mine = photoRun.then(async () => {
        const a = get().archive;
        const part = a && (await absorbPhotos(a).catch(() => null));
        if (!part || get().archive !== a) return false;
        get().patchArchive(part);
        return true;
      });
      photoRun = mine;
      return mine;
    },
  };
});

onPacked((n) => useMi.getState().notify(`原图包装好了，${n} 张都在手机里`));

export const currentRoute = (s: State) => s.stack[s.stack.length - 1];
