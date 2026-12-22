// 时间线（档案模式）。
// · 好几条世界线一起看：每条线一卷“胶片”，横着往后翻，下面的滑杆能一下拨到第几段。
// · 只看一条线：竖着一条轴往下读，读到哪亮到哪；滑杆贴在顶上跟着走。
import { startTransition, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Icon } from '../components/Icon';
import { moonsOf, Planet } from '../components/Planet';
import type { TimelineEvent, World } from '../data/types';
import { projectRank, withUserOrder } from '../lib/derive';
import { pname, rowBy, rowsOf, storyOrder } from '../lib/lookup';
import { useProgressive } from '../lib/progressive';
import { isBusy } from '../motion/busy';
import { useMi } from '../store';
import { EventCard } from './cards';
import { orderLabel } from './details';
import { byProject, Empty } from './lists';
import { SortBar, SortButton, SortGrid, type Scope } from './Sortable';

const LANE_PAGE = 30;
/** 胶片上离手边几格以内的才画内容：平时只画露出来的，手指碰过的那卷多画几格 */
const REACH = 2, REACH_LIVE = 7;

export function TimelineLanes({ projectId, worldId, onWorld }: { projectId: string; worldId: string; onWorld: (id: string) => void }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const events = rowsOf<TimelineEvent>(a, 'timeline_events').filter((e) => (projectId === 'all' || e.project_id === projectId) && (worldId === 'all' || e.world_id === worldId));
  const all = projectId === 'all', rank = projectRank(a), by = new Map<string, TimelineEvent[]>();
  for (const e of events) { const k = String(e.world_id || ''); (by.get(k) || by.set(k, []).get(k)!).push(e); }
  const scope = { type: 'worlds', key: all ? 'timeline-all' : 'timeline-' + projectId };
  const worlds = withUserOrder(rowsOf<World>(a, 'worlds').filter((w) => by.has(w.id)), a?.sortPrefs, 'worlds', scope.key, (w) => rank(w.project_id) + w.name);
  const loose = by.get('');
  const shown = useProgressive(worlds.length, 2, 3);
  const warm = useIdleCount(worlds.length + 1);
  if (!events.length) return <Empty kind="timeline">当前筛选没有剧情节点</Empty>;
  const one = worldId !== 'all', solo = one || worlds.length + (loose ? 1 : 0) === 1;
  return (
    <>
      {!one && worlds.length > 1 && (
        <SortBar left={worlds.length + ' 条世界线'} tip="横着往后翻 · 长按能拖">
          <SortButton scope={scope} title="世界线的先后" label="哪条线在前" items={() => worlds.map((w) => ({ id: w.id, name: w.name, sub: [all && pname(a, w.project_id), w.world_kind].filter(Boolean).join(' · ') }))} bunches={all ? () => byProject(a, worlds) : undefined} />
        </SortBar>
      )}
      {worlds.slice(0, shown).map((w, i) => <Lane key={w.id} warm={i < warm} w={w} rows={by.get(w.id)!} solo={solo} onSwitch={one ? () => onWorld('all') : solo ? undefined : () => onWorld(w.id)} />)}
      {loose && shown >= worlds.length && <Lane warm={warm > worlds.length} w={{ id: 'unassigned', name: '世界尚未确定', project_id: all ? null : projectId } as World} rows={loose} solo={solo} />}
      <p className="muted small lane-note">顺序还空着的节点写“顺序待定”，不拿文件日期冒充剧情时间；拖动只改这里看到的先后。</p>
    </>
  );
}

/** 趁手指没在动，从上往下一卷一卷先画好：等滚过去的时候就不用现画了 */
function useIdleCount(total: number): number {
  const [n, setN] = useState(2); // 最上面两卷一进来就看得见，直接画好，别先空一下
  useEffect(() => {
    if (n >= total) return;
    let t = 0;
    const next = () => { if (isBusy()) t = window.setTimeout(next, 160); else startTransition(() => setN(n + 1)); };
    t = window.setTimeout(next, n > 2 ? 50 : 500);
    return () => clearTimeout(t);
  }, [n, total]);
  return n;
}

function Lane({ w, rows, solo, warm, onSwitch }: { warm: boolean; w: World; rows: TimelineEvent[]; solo: boolean; onSwitch?: () => void }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  useMi((s) => s.sortRev);
  const known = w.id !== 'unassigned' && !!rowBy(a, 'worlds', w.id);
  const scope = known ? { type: 'timeline_events', key: String(w.id) } : null;
  const ordered = withUserOrder(rows, a?.sortPrefs, 'timeline_events', String(w.id), (e) => storyOrder(e));
  const orb = <Planet w={w} moons={Math.max(0, moonsOf(ordered.length) - 1)} />;
  return (
    <section className={'lane ' + (solo ? 'tall' : 'wide-lane')} data-world={w.id}>
      <div className="lane-head">
        {known ? <button className="lane-orb" onClick={() => openRecord('worlds', w.id)} aria-label={'翻开「' + w.name + '」的档案'}>{orb}</button> : <span className="lane-orb">{orb}</span>}
        <div className="lane-name">
          <h2>{w.name}</h2>
          <div className="kind">{[pname(a, w.project_id), w.world_kind].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="lane-tools">
          {scope && ordered.length > 1 && <SortButton scope={scope} title={w.name + '的节点'} items={() => ordered.map((e) => ({ id: e.id, name: e.title, sub: orderLabel(e) }))} />}
          {onSwitch && <button className="icon lane-turn" onClick={onSwitch} aria-label={solo ? '回到全部世界线' : '只看这条线，竖着读'}><Icon name={solo ? 'cards' : 'rows'} size={17} /></button>}
        </div>
      </div>
      {solo ? <Tall scope={scope} rows={ordered} /> : <Reel scope={scope} rows={ordered} warm={warm} />}
    </section>
  );
}

/* ---------- 滑杆：现在第几段 / 一共几段，拖着能跳 ---------- */
type Tell = { tell: (i: number) => void };
function Scrub({ n, onTo, ref }: { n: number; onTo: (i: number) => void; ref: Ref<Tell> }) {
  const [at, setAt] = useState(0);
  const held = useRef(false);
  useImperativeHandle(ref, () => ({ tell: (i) => { if (!held.current) setAt(i); } }), []);
  const i = Math.min(at, n - 1);
  return (
    <div className="scrub">
      <span className="scrub-no" aria-hidden="true"><b>{i + 1}</b> / {n}</span>
      <input type="range" min={0} max={n - 1} value={i} aria-label="拨到第几个节点" aria-valuetext={`第 ${i + 1} 个，共 ${n} 个`} style={{ ['--at' as string]: n > 1 ? i / (n - 1) : 0 }}
        onPointerDown={() => { held.current = true; }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}
        onChange={(e) => { const k = Number(e.target.value); setAt(k); onTo(k); }} />
    </div>
  );
}

type RowsProps = { scope: Scope | null; rows: TimelineEvent[] };

/* ---------- 横着的一卷胶片 ---------- */
// 每一格的位置一开始就全占好，只有手边这十几格真的画内容。
// 这样翻的时候版面一点都不变：要是边翻边往后加格子，浏览器会把它弹回原来对齐的那张。
function Reel({ scope, rows, warm }: RowsProps & { warm: boolean }) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<Tell>(null);
  const [seen, setSeen] = useState(false); // 离屏幕还远的世界线先空着：高度是固定的，位置不会跳
  const near = seen || warm;
  const [cur, setCur] = useState(0), [reach, setReach] = useState(REACH);
  const film = () => box.current?.querySelector<HTMLElement>('.reel');
  const step = (el: HTMLElement) => { const n = el.children.length; return n > 1 ? ((el.lastElementChild as HTMLElement).offsetLeft - (el.firstElementChild as HTMLElement).offsetLeft) / (n - 1) : 1; };
  useEffect(() => {
    const el = box.current!;
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setSeen(true); io.disconnect(); } }, { root: el.closest('.page'), rootMargin: '500px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = film();
    if (!el || !near) return;
    let raf = 0, calm = 0;
    // 翻页的倾斜动画只在这一卷被碰到的时候开着；一屏好几卷都开着，上下滚就卡
    const live = () => { el.classList.add('live'); setReach(REACH_LIVE); clearTimeout(calm); calm = window.setTimeout(() => el.classList.remove('live'), 700); };
    const read = () => {
      raf = 0;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 3, k = end ? rows.length - 1 : Math.round(el.scrollLeft / step(el));
      bar.current?.tell(k);
      setCur(k);
    };
    const on = () => { live(); if (!raf) raf = requestAnimationFrame(read); };
    el.addEventListener('scroll', on, { passive: true });
    el.addEventListener('pointerdown', live, { passive: true });
    return () => { cancelAnimationFrame(raf); clearTimeout(calm); el.removeEventListener('scroll', on); el.removeEventListener('pointerdown', live); };
  }, [near, rows.length]);
  const to = (k: number) => { const el = film(); if (el?.children.length) el.scrollLeft = k * step(el); };
  useLayoutEffect(() => { if (near && cur) to(cur); }, [near]); // 还没画出来就拨了滑杆：画好再对准
  const no = new Map(rows.map((e, i) => [e.id, i]));
  return (
    <div ref={box}>
      {near ? <SortGrid scope={scope} rows={rows} className="reel" render={(e) => { const i = no.get(e.id)!; return <EventCard key={e.id} e={e} no={i + 1} reel={Math.abs(i - cur) > reach ? 'blank' : i < cur ? 'past' : i > cur ? 'next' : 'now'} />; }} /> : <div className="reel" />}
      {rows.length > 3 && <Scrub ref={bar} n={rows.length} onTo={(k) => { setCur(k); to(k); }} />}
    </div>
  );
}

/* ---------- 竖着的一条轴 ---------- */
function Tall({ scope, rows }: RowsProps) {
  const box = useRef<HTMLDivElement>(null), bar = useRef<Tell>(null), goal = useRef(-1);
  const [shown, setShown] = useState(LANE_PAGE);
  const cards = () => box.current!.querySelectorAll<HTMLElement>('.event-card');
  /** 滑杆底下那条线：排在它下面的第一张，就是正在看的 */
  const line = () => box.current!.closest('.page')!.getBoundingClientRect().top + (parseFloat(getComputedStyle(box.current!).scrollMarginTop) || 0);
  const put = () => {
    const el = goal.current >= 0 ? cards()[goal.current] : null, page = box.current?.closest('.page');
    if (!el || !page) return;
    goal.current = -1;
    // 没进过屏幕的卡片高度是估的，挪过去以后会变，接着几帧跟着对准
    let left = 7;
    const aim = () => {
      if (goal.current >= 0 || !el.isConnected) return; // 又拨到别处去了
      page.scrollTop += el.getBoundingClientRect().top - line();
      if (left--) requestAnimationFrame(aim);
    };
    aim();
  };
  useEffect(() => {
    const page = box.current?.closest('.page');
    if (!page || rows.length <= 8) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      if (!box.current) return;
      const xs = cards(), y = line() + 12;
      let lo = 0, hi = xs.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid].getBoundingClientRect().bottom > y) hi = mid; else lo = mid + 1; }
      const end = page.scrollTop + page.clientHeight >= page.scrollHeight - 3;
      bar.current?.tell(end && xs.length >= rows.length ? rows.length - 1 : lo);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    page.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); page.removeEventListener('scroll', on); };
  }, [rows.length]);
  useLayoutEffect(put, [shown]);
  const no = new Map(rows.map((e, i) => [e.id, i + 1]));
  const left = rows.length - shown;
  return (
    <div ref={box} className="tall-box">
      {rows.length > 8 && <Scrub ref={bar} n={rows.length} onTo={(k) => { goal.current = k; if (k + 6 > shown) setShown(k + LANE_PAGE); else put(); }} />}
      <SortGrid scope={scope} rows={rows} shown={shown} className="lane-list" render={(e) => <EventCard key={e.id} e={e} no={no.get(e.id)} />} />
      {left > 0 && <button className="wide more" onClick={() => setShown(shown + LANE_PAGE * 2)}>再展开 {Math.min(LANE_PAGE * 2, left)} 个（还剩 {left}）</button>}
    </div>
  );
}
