// 纵览模式：和平时的“档案模式”并排的另一种看法。底部五个栏目各有一个三维场景：
// 书房 = 宇宙，世界 = 星系，时间线 = 时光隧道，人物 = 卡牌塔，档案馆 = 图书馆。
// 这里只管外面这一圈：标题、切换、信息卡、返回；画面都在各自的场景文件里。
import { buzz } from '../motion/haptic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import type { Archive, Character, Project, Row, TimelineEvent, World } from '../data/types';
import { projectCounts, projectLabel, projectsInOrder } from '../lib/derive';
import { cardText, splitName, titleOf } from '../lib/format';
import { cardIndex } from '../lib/indexes';
import { rowBy, worldGroupKey } from '../lib/lookup';
import { deckOf, presentAt, talesOf } from '../lib/people';
import { THEME_COLOR } from '../lib/theme';
import { motionLevel } from '../motion/level';
import { sceneBack, useMi, type View } from '../store';
import { galaxy } from './galaxy';
import { hsl } from './gl';
import { CASES, library } from './library';
import { Stage, type Host, type Item, type Scene } from './stage';
import { tower } from './tower';
import { mainThread, threads, tunnel } from './tunnel';
import { universe } from './universe';

type Kind = View['kind'];
const MAKE: Record<Kind, (st: Stage, h: Host, a: Archive, pid: string, id?: string) => Scene> = { home: universe, worlds: galaxy, timeline: tunnel, people: tower, archive: library };
const NAME: Record<Kind, [string, string]> = {
  home: ['宇宙', '拖着转 · 双指推近 · 点一座星系'],
  worlds: ['星系', '拖着转 · 双指推近 · 点一颗星球'],
  timeline: ['时光隧道', '往上推，往前飞；甩一下飞得更远'],
  people: ['卡牌塔', '左右转塔 · 上下升降 · 点一张卡'],
  archive: ['图书馆', '左右走 · 上下爬 · 抽一本出来'],
};
/** 星系、隧道一次只看一个项目；没指定就挑内容最多的那个 */
const onlyOne = (k: Kind) => k === 'worlds' || k === 'timeline';
function settle(a: Archive, v: View): string {
  if (!onlyOne(v.kind)) return v.pid && rowBy(a, 'projects', v.pid) ? v.pid : 'all';
  if (v.pid && v.pid !== 'all' && rowBy(a, 'projects', v.pid)) return v.pid;
  const key = v.kind === 'worlds' ? 'worlds' : 'events';
  return [...projectsInOrder(a)].sort((x, y) => projectCounts(a, y.id)[key] - projectCounts(a, x.id)[key])[0]?.id || 'all';
}

/** 页面标题旁边的入口 */
export function LookAround({ kind, pid }: { kind: Kind; pid?: string }) {
  const open = useMi((s) => s.openOverview), ready = useMi((s) => !!s.archive?.projects?.length);
  if (!ready) return null;
  return <button className="lookaround" onClick={() => open({ kind, pid })}><i aria-hidden="true"><Icon name="orbit" size={17} /></i><b>纵览</b></button>;
}

export function Overview() {
  const view = useMi((s) => s.overview);
  return view ? <Space view={view} /> : null;
}

function Space({ view }: { view: View }) {
  const a = useMi((s) => s.archive);
  const covered = useMi((s) => !!(s.records.length || s.deck || s.editing || s.settingsOpen || s.searchOpen));
  const { openOverview, closeOverview, openRecord, notify } = useMi(useShallow((s) => ({ openOverview: s.openOverview, closeOverview: s.closeOverview, openRecord: s.openRecord, notify: s.notify })));
  const canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null);
  const trail = useRef<View[]>([]), last = useRef<View | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [at, setAt] = useState({ at: 0, total: 0 });
  const [touched, setTouched] = useState(false);
  const pid = useMemo(() => (a ? settle(a, view) : 'all'), [a, view]);
  const live = useRef({ pick, pid, view });
  live.current = { pick, pid, view };

  const go = (kind: Kind, p: string, id?: string) => { trail.current.push({ ...live.current.view, pid: live.current.pid, id: live.current.pick?.id }); openOverview({ kind, pid: p, id }); };
  const choose = (x: Item | null) => { setPick(x); stage.current?.scene?.focus(x?.id || null); };

  // 画布只开一张，换场景不换画布
  useEffect(() => {
    let st: Stage;
    try { st = new Stage(canvas.current!, tags.current!, () => { closeOverview(); notify('画面被系统收走了，再点一次「纵览」就回来', 'info'); }); }
    catch (e) { closeOverview(); notify((e as Error).message + '，先用档案模式吧', 'bad'); return; }
    stage.current = st;
    (window as unknown as { __miScene?: unknown }).__miScene = { probe: () => ({ ...st.scene?.probe?.(), fade: st.fade, frames: st.frames, w: st.w, h: st.h }), stage: st };
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), root = document.documentElement;
    root.toggleAttribute('data-overview', true);
    if (meta) meta.content = '#0b0915';
    return () => {
      st.drop(); stage.current = null;
      delete (window as unknown as { __miScene?: unknown }).__miScene;
      root.removeAttribute('data-overview');
      if (meta) meta.content = THEME_COLOR[useMi.getState().theme];
    };
  }, [closeOverview, notify]);

  // 换场景
  useEffect(() => {
    const st = stage.current;
    if (!st || !a) return;
    const from = last.current, id = view.id;
    last.current = view;
    setPick(null); setAt({ at: 0, total: 0 });
    const host: Host = {
      pick: (x) => { buzz('tap'); setTouched(true); setPick(x); st.scene?.focus(x?.id || null); },
      open: (x) => openRecord(x.table, x.id),
      tell: (x) => setAt((o) => (o.at === x.at && o.total === (x.total || 0) ? o : { at: x.at, total: x.total || 0 })),
      enter: go as Host['enter'],
    };
    const deep = !!from && ((from.kind === 'home' && view.kind === 'worlds') || (from.kind === 'worlds' && view.kind === 'home') || (from.kind === 'worlds' && view.kind === 'timeline'));
    st.show(() => {
      const s = MAKE[view.kind](st, host, a, pid, id);
      return s;
    }, { warp: deep ? 1 : 0, color: hsl(230, 0.8, 0.82) });
    if (id && (view.kind === 'people' || (view.kind === 'archive' && !CASES.some((c) => c.key === id)) || (view.kind === 'worlds' && rowBy(a, 'worlds', id)))) setPick({ table: view.kind === 'people' ? 'characters' : view.kind === 'worlds' ? 'worlds' : CASES.find((c) => rowBy(a, c.table, id))?.table || '', id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, a, pid]);

  useEffect(() => { stage.current?.pause('covered', covered); }, [covered]);

  // 返回键：先放下手里的，再退回上一个场景，最后回档案模式
  useEffect(() => {
    sceneBack.fn = () => {
      const { pick, view } = live.current;
      if (pick && view.kind !== 'timeline') { choose(null); return true; }
      const prev = trail.current.pop();
      if (prev) { openOverview(prev); return true; }
      return false;
    };
    return () => { sceneBack.fn = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!a) return null;
  const p = rowBy<Project>(a, 'projects', pid), [name, tip] = NAME[view.kind];
  const swap = (next: string) => { trail.current = []; openOverview({ kind: view.kind, pid: next }); };
  return (
    <section className={'space space-' + view.kind} aria-label={'纵览 · ' + name} data-scene={view.kind}>
      <canvas ref={canvas} aria-hidden="true" onPointerDown={() => setTouched(true)} />
      <div className="sc-tags" ref={tags} aria-hidden="true" />
      <header className="sc-head">
        <button className="sc-exit" onClick={() => closeOverview()}><span aria-hidden="true">‹</span> 档案模式</button>
        <div className="sc-name">
          <h1>{name}</h1>
          {view.kind === 'home' ? <small>{a.projects?.length || 0} 个世界</small> : (
            <label className="sc-pick">
              <span>{p ? projectLabel(p) : '全部'}</span><Icon name="fold" size={13} />
              <select aria-label="看哪个世界项目" value={pid} onChange={(e) => swap(e.target.value)}>
                {!onlyOne(view.kind) && <option value="all">全部</option>}
                {projectsInOrder(a).map((x) => <option key={x.id} value={x.id}>{projectLabel(x)}</option>)}
              </select>
            </label>
          )}
        </div>
      </header>
      {view.kind === 'timeline' && <Threads a={a} pid={pid} id={view.id} onPick={(id) => openOverview({ kind: 'timeline', pid, id })} />}
      {view.kind === 'archive' && !pick && <Cases at={at.at} onPick={(i) => stage.current?.scene?.jump?.(i)} />}
      {!pick && !touched && <p className="sc-tip">{tip}</p>}
      {pick && <Info key={view.kind === 'timeline' ? 'line' : pick.table + pick.id} a={a} x={pick} at={at} kind={view.kind}
        step={(d) => stage.current?.scene?.step?.(d)} jump={(k) => stage.current?.scene?.jump?.(k)} close={() => choose(null)} go={go} />}
    </section>
  );
}

function useCenter(on: string | number) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current?.querySelector<HTMLElement>('.on'); if (el && box.current) box.current.scrollTo({ left: el.offsetLeft - (box.current.clientWidth - el.offsetWidth) / 2, behavior: motionLevel() === 'off' ? 'auto' : 'smooth' }); }, [on]);
  return box;
}
function Threads({ a, pid, id, onPick }: { a: Archive; pid: string; id?: string; onPick: (id: string) => void }) {
  const all = useMemo(() => threads(a, pid), [a, pid]), on = mainThread(all, id)?.w.id || '', box = useCenter(on);
  if (!all.length) return <p className="sc-tip still">这个世界还没有写下剧情节点</p>;
  return <div className="sc-chips" ref={box} role="group" aria-label="世界线">{all.map(({ w, rows }) => <button key={w.id} className={w.id === on ? 'on' : ''} aria-pressed={w.id === on} data-thread={w.id} onClick={() => onPick(w.id)}>{splitName(w.name)[0]}<small>{rows.length}</small></button>)}</div>;
}
function Cases({ at, onPick }: { at: number; onPick: (i: number) => void }) {
  const box = useCenter(at);
  return <div className="sc-chips" ref={box} role="group" aria-label="书架">{CASES.map((c, i) => <button key={c.key} className={i === at ? 'on' : ''} aria-pressed={i === at} data-case={c.key} onClick={() => onPick(i)}>{c.title}</button>)}</div>;
}

/* ---------- 下面那张信息卡 ---------- */
type InfoProps = { a: Archive; x: Item; at: { at: number; total: number }; kind: Kind; step: (d: number) => void; jump: (k: number) => void; close: () => void; go: (k: Kind, pid: string, id?: string) => void };
function Info({ a, x, at, kind, step, jump, close, go }: InfoProps) {
  const openRecord = useMi((s) => s.openRecord), openDeck = useMi((s) => s.openDeck), leave = useMi((s) => s.closeOverview), goPage = useMi((s) => s.go);
  const row = rowBy(a, x.table, x.id);
  if (!row) return null;
  const [name, also] = splitName(titleOf(row)), pid = String(row.project_id || '');
  const read = <button className="sc-main" onClick={() => openRecord(x.table, x.id)}>{x.table === 'characters' || x.table === 'worlds' ? '翻开档案' : '看全文'}</button>;
  const turn = <><button className="sc-turn" aria-label="上一个" onClick={() => step(-1)}>‹</button><button className="sc-turn" aria-label="下一个" onClick={() => step(1)}>›</button></>;
  if (x.table === 'projects') {
    const n = projectCounts(a, x.id);
    return (
      <Card close={close} kind={`${n.worlds} 条世界线 · ${n.events} 段剧情 · ${n.people} 位人物`} title={projectLabel(row as Project)} text={String((row as Project).current_checkpoint || cardText(row.description, 80) || '')}>
        <button className="sc-main" onClick={() => go('worlds', x.id)}>飞进去</button>
        <button className="sc-side" onClick={() => { leave(true); goPage('project', { id: x.id }); }}>档案室</button>{turn}
      </Card>
    );
  }
  if (x.table === 'worlds') {
    const w = row as World, n = cardIndex(a).eventsPerWorld.get(w.id) || 0, from = w.parent_world_id ? rowBy(a, 'worlds', w.parent_world_id) : null;
    return (
      <Card close={close} kind={[w.world_kind || worldGroupKey(w), n + ' 个节点', from ? '从「' + splitName(titleOf(from))[0] + '」分出来' : ''].filter(Boolean).join(' · ')} title={name} also={also} text={cardText(w.description, 110)}>
        {read}{n > 0 && <button className="sc-side" onClick={() => go('timeline', pid, w.id)}>进时间线</button>}{turn}
      </Card>
    );
  }
  if (x.table === 'characters') {
    const c = row as Character, n = talesOf(a, c);
    return (
      <Card close={close} kind={c.role_label || '人物档案'} title={name} also={also} text={`${n.events} 段剧情 · ${n.worlds} 条世界线 · ${n.memories} 份记载`}>
        {read}<button className="sc-side" onClick={() => openDeck({ ids: deckOf(a, pid), at: c.id })}>拿起来看</button>{turn}
      </Card>
    );
  }
  if (x.table === 'timeline_events' && kind === 'timeline') return <Ride a={a} e={row as TimelineEvent} at={at} jump={jump} step={step} />;
  return <Card close={close} slim>{read}<button className="sc-side" onClick={close}>放回去</button>{turn}</Card>;
}

function Card({ close, kind, title, also, text, slim, children }: { close: () => void; kind?: string; title?: string; also?: string; text?: string; slim?: boolean; children: React.ReactNode }) {
  return (
    <aside className={'sc-card' + (slim ? ' slim' : '')}>
      {!slim && <button className="sc-x" aria-label="放回去" onClick={close}><Icon name="close" size={16} /></button>}
      {kind && <div className="sc-kind">{kind}</div>}
      {title && <h2>{title}{also && <small>{also}</small>}</h2>}
      {text && <p>{text}</p>}
      <div className="sc-acts">{children}</div>
    </aside>
  );
}

/** 时间线的操纵台：在场的人、拖一下就飞过去的刻度尺 */
function Ride({ a, e, at, jump, step }: { a: Archive; e: TimelineEvent; at: { at: number; total: number }; jump: (k: number) => void; step: (d: number) => void }) {
  const openRecord = useMi((s) => s.openRecord), who = useMemo(() => presentAt(a, e.id), [a, e.id]);
  const max = Math.max(0, at.total - 1), k = Math.min(at.at, max);
  return (
    <aside className="sc-card ride">
      <div className="ride-top">
        <span className="ride-no"><b>{k + 1}</b><small>/ {at.total}</small></span>
        <span className="ride-who">{who.slice(0, 5).map((c: Row) => <Portrait key={String(c.id)} id={String(c.id)} name={titleOf(c)} size="s" />)}{who.length > 5 && <em>+{who.length - 5}</em>}{!who.length && <small>{String(e.location_name || '在场的人还没记')}</small>}</span>
        <button className="sc-main" onClick={() => openRecord('timeline_events', e.id)}>看全文</button>
      </div>
      <div className="ride-bar">
        <button className="sc-turn" aria-label="上一段" disabled={k <= 0} onClick={() => step(-1)}>‹</button>
        <input type="range" min={0} max={max} value={k} aria-label="飞到第几段" style={{ ['--at' as string]: max ? k / max : 0 }} onChange={(v) => jump(Number(v.target.value))} />
        <button className="sc-turn" aria-label="下一段" disabled={k >= max} onClick={() => step(1)}>›</button>
      </div>
    </aside>
  );
}
