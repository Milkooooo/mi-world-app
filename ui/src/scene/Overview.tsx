// 纵览模式：和平时的“档案模式”并排的另一种看法。底部五个栏目各有一个三维场景：
// 书房 = 宇宙，世界 = 星系，时间线 = 时光隧道，人物 = 卡牌塔，档案馆 = 图书馆。
// 这里只管外面这一圈：标题、切换、信息卡、返回；画面都在各自的场景文件里。
import type { Backdrop } from '../fx/rub';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Fx } from '../components/Fx';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import type { Archive, Character, Project, Row, TimelineEvent, World } from '../data/types';
import { projectCounts, projectHue, projectLabel, projectsInOrder } from '../lib/derive';
import { CATS } from '../lib/graph';
import { cardText, splitName, titleOf } from '../lib/format';
import { cardIndex } from '../lib/indexes';
import { rowBy, worldGroupKey } from '../lib/lookup';
import { deckOf, presentAt, talesOf, tiesOf } from '../lib/people';
import { THEME_COLOR } from '../lib/theme';
import { buzz } from '../motion/haptic';
import { motionLevel } from '../motion/level';
import { forget, openFrom, type Hand } from '../motion/unfold';
import { sceneBack, useMi, type View } from '../store';
import { useCast } from '../views/Skills';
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
  people: ['卡牌塔', '左右走一级 · 上下换一层 · 点一张拿下来'],
  archive: ['图书馆', '左右走 · 上下爬 · 抽一本出来'],
};
/** 幕布后面在忙什么（等得久了才看得到） */
const SETTING: Record<Kind, string> = { home: '正在点亮群星', worlds: '正在排星轨', timeline: '正在印票根', people: '正在摆卡牌', archive: '正在上书架' };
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
  const space = useRef<HTMLElement>(null);
  const live = useRef({ pick, pid, view });
  live.current = { pick, pid, view };

  const go = (kind: Kind, p: string, id?: string) => { trail.current.push({ ...live.current.view, pid: live.current.pid, id: live.current.pick?.id }); openOverview({ kind, pid: p, id }); };
  const choose = (x: Item | null) => { setPick(x); stage.current?.scene?.focus(x?.id || null); };
  // 翻开档案：手里的卡、书、票根自己翻开，档案从里面长出来；合上时收回手里
  const hand = useRef<Hand>({
    held: (_, id) => stage.current?.scene?.held?.(id) || null,
    lend: (on) => stage.current?.scene?.lend?.(on),
    follow: (table, id) => { if (live.current.view.kind !== 'timeline') setPick({ table, id }); stage.current?.scene?.focus(id, true); },
    near: (_, id) => stage.current?.scene?.near?.(id) || null,
  }).current;
  const read = useCallback((table: string, id: string) => openFrom(hand, table, id, () => openRecord(table, id)), [hand, openRecord]);

  // 画布只开一张，换场景不换画布
  useEffect(() => {
    let st: Stage;
    try { st = new Stage(canvas.current!, tags.current!, () => { closeOverview(); notify('画面被系统收走了，再点一次「纵览」就回来', 'info'); }, () => { closeOverview(); notify('这个画面在这台手机上没画出来，先用档案模式吧', 'bad'); }); }
    catch (e) { closeOverview(); notify((e as Error).message + '，先用档案模式吧', 'bad'); return; }
    stage.current = st;
    // 放大招时要把眼前这一幕拓下来：画面自己不留底，得当场再画一帧
    (canvas.current as Backdrop).mi = { still: () => st.still(), held: () => { const x = live.current.pick; return (x && st.scene?.held?.(x.id)) || null; } };
    st.onHold = (on) => space.current?.toggleAttribute('data-hold', on);
    (window as unknown as { __miScene?: unknown }).__miScene = { probe: () => ({ ...st.scene?.probe?.(), fade: st.fade, frames: st.frames, w: st.w, h: st.h }), stage: st };
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), root = document.documentElement;
    root.toggleAttribute('data-overview', true);
    if (meta) meta.content = '#0b0915';
    return () => {
      forget(); st.drop(); stage.current = null;
      delete (window as unknown as { __miScene?: unknown }).__miScene;
      root.removeAttribute('data-overview');
      if (meta) meta.content = THEME_COLOR[useMi.getState().theme];
    };
  }, [closeOverview, notify]);

  const tall = useCallback((px: number) => { const sc = stage.current?.scene; if (sc) sc.low = px; }, []);

  // 换场景
  useEffect(() => {
    const st = stage.current;
    if (!st || !a) return;
    const from = last.current, id = view.id;
    last.current = view;
    setPick(null); setAt({ at: 0, total: 0 });
    const host: Host = {
      pick: (x) => { buzz('tap'); setTouched(true); setPick(x); st.scene?.focus(x?.id || null); },
      open: (x) => read(x.table, x.id),
      arm: (k) => { const e = space.current; if (!e) return; e.style.setProperty('--arm', k.toFixed(3)); e.toggleAttribute('data-armed', k >= 1); },
      tell: (x) => setAt((o) => (o.at === x.at && o.total === (x.total || 0) ? o : { at: x.at, total: x.total || 0 })),
      enter: go as Host['enter'],
    };
    const deep = !!from && ((from.kind === 'home' && view.kind === 'worlds') || (from.kind === 'worlds' && view.kind === 'home') || (from.kind === 'worlds' && view.kind === 'timeline'));
    st.show(() => {
      const s = MAKE[view.kind](st, host, a, pid, id);
      return s;
    }, { warp: deep ? 1 : 0, color: hsl(230, 0.8, 0.82), key: view.kind });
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
    <section ref={space} className={'space space-' + view.kind} aria-label={'纵览 · ' + name} data-scene={view.kind}>
      <canvas ref={canvas} aria-hidden="true" onPointerDown={() => setTouched(true)} />
      {pick && (pick.table === 'characters' || (pick.table === 'worlds' && view.kind === 'worlds')) && <Aura key={pick.id} x={pick} stage={stage} away={covered} />}
      <div className="sc-tags" ref={tags} aria-hidden="true" />
      <div className="sc-hold" aria-hidden="true"><i /><i /><i /><b>{SETTING[view.kind]}</b></div>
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
      {view.kind === 'people' && <Lift a={a} pid={pid} at={at.at} hide={!!pick} onJump={(i) => { setTouched(true); stage.current?.scene?.jump?.(i); }} />}
      {view.kind === 'people' && !pick && <Plate a={a} pid={pid} at={at.at} tip={touched ? '' : tip} onPick={(id) => { buzz('tap'); choose({ table: 'characters', id }); }} onLucky={() => { setTouched(true); stage.current?.scene?.lucky?.(); }} onTall={tall} />}
      {!pick && !touched && view.kind !== 'people' && <p className="sc-tip">{tip}</p>}
      {pick && <Info key={view.kind === 'timeline' ? 'line' : pick.table + pick.id} a={a} x={pick} at={at} kind={view.kind}
        step={(d) => stage.current?.scene?.step?.(d)} jump={(k) => stage.current?.scene?.jump?.(k)} close={() => choose(null)} go={go} choose={(id) => { buzz('tap'); choose({ table: pick.table, id }); }} read={read} />}
    </section>
  );
}

/** 手里这件东西身后的特效：等它飞到面前停稳了，量好位置再亮起来 */
function Aura({ x, stage, away }: { x: Item; stage: React.RefObject<Stage | null>; away: boolean }) {
  const [at, setAt] = useState('');
  useEffect(() => {
    let last = '', n = 0;
    const t = setInterval(() => {
      const h = stage.current?.scene?.held?.(x.id);
      if (!h) { n = 0; return; }
      const now = [h.x, h.y, h.w, h.h, x.table === 'worlds' ? h.w / 2 : h.round ?? 14, h.hue].map((v) => Math.round(v)), was = last.split(',').map(Number);
      last = now.join(',');
      if (was.length < 5 || now.some((v, i) => i < 5 && Math.abs(v - was[i]) > 7)) { n = 0; return; }
      if (++n >= 2) { clearInterval(t); setAt(last); }
    }, 90);
    return () => clearInterval(t);
  }, [x, stage]);
  return at ? <Fx on={x.table + ':' + x.id} as="held" at={at} away={away} /> : null;
}
/** 放一招 */
function CastBtn({ table, id }: { table: string; id: string }) {
  const c = useCast(table, id);
  return c && <button className="sc-cast" style={{ ['--h' as string]: c.aura.hue }} aria-label={'放一招：' + c.aura.skills[0]?.name} onClick={c.fire}><Icon name="spark" size={19} /></button>;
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

/* ---------- 卡牌塔：正前方那位的名牌、右边的电梯 ---------- */
const deckIn = (a: Archive, pid: string) => deckOf(a, pid).map((id) => rowBy<Character>(a, 'characters', id)).filter(Boolean) as Character[];
function Plate({ a, pid, at, tip, onPick, onLucky, onTall }: { a: Archive; pid: string; at: number; tip: string; onPick: (id: string) => void; onLucky: () => void; onTall: (px: number) => void }) {
  const list = useMemo(() => deckIn(a, pid), [a, pid]), c = list[at], box = useRef<HTMLDivElement>(null);
  // 名牌占了多高（字号大的手机更高）：告诉画面，标签别落进来。横屏时它在左边，不挡
  useLayoutEffect(() => { const e = box.current; if (e) onTall(e.offsetWidth > window.innerWidth * 0.6 ? e.offsetHeight + 14 : 60); }, [c?.id, tip, onTall]);
  if (!c) return <p className="sc-tip still">这里还没有人物</p>;
  const [name, also] = splitName(titleOf(c)), p = rowBy<Project>(a, 'projects', String(c.project_id || ''));
  return (
    <div className="plate" ref={box}>
      <button className="plate-who" onClick={() => onPick(c.id)} aria-label={'拿下来看：' + name}>
        <small>{String(at + 1).padStart(String(list.length).length, '0')} / {list.length}{pid === 'all' && p ? ' · ' + projectLabel(p) : ''}</small>
        <b key={c.id}>{name}</b>
        <em>{tip || c.role_label || also || '人物档案'}</em>
      </button>
      <button className="plate-luck" onClick={onLucky}><Icon name="spark" size={17} /><span>抽一张</span></button>
    </div>
  );
}
/** 右边的电梯：一格一段世界，按住拖就飞过去 */
function Lift({ a, pid, at, hide, onJump }: { a: Archive; pid: string; at: number; hide: boolean; onJump: (i: number) => void }) {
  const list = useMemo(() => deckIn(a, pid), [a, pid]), n = list.length, box = useRef<HTMLDivElement>(null), [drag, setDrag] = useState<number | null>(null), last = useRef(-1);
  const parts = useMemo(() => { const out: { id: string; from: number; n: number; hue: number }[] = []; list.forEach((c, i) => { const p = String(c.project_id || ''); if (out[out.length - 1]?.id !== p) { const r = rowBy<Project>(a, 'projects', p); out.push({ id: p, from: i, n: 0, hue: r ? projectHue(r) : 262 }); } out[out.length - 1].n++; }); return out; }, [a, list]);
  if (n < 10) return null;
  const now = drag ?? at, who = list[Math.min(now, n - 1)], p = rowBy<Project>(a, 'projects', String(who?.project_id || ''));
  const move = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(), i = Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * (n - 1)); setDrag(i); if (i !== last.current) { last.current = i; onJump(i); } };
  return (
    <div className={'lift' + (drag !== null ? ' drag' : '') + (hide ? ' hide' : '')} style={{ ['--at' as string]: n > 1 ? now / (n - 1) : 0 }}
      role="slider" tabIndex={hide ? -1 : 0} aria-label="电梯：第几位" aria-orientation="vertical" aria-valuemin={1} aria-valuemax={n} aria-valuenow={now + 1} aria-valuetext={who ? splitName(titleOf(who))[0] : ''}
      onKeyDown={(e) => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); onJump(Math.max(0, Math.min(n - 1, now + d))); } }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = -1; move(e); }} onPointerMove={(e) => { if (drag !== null) move(e); }} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <div className="lift-rail" ref={box}>{parts.map((x) => <i key={x.id} style={{ flexGrow: x.n, ['--h' as string]: x.hue }} />)}<span className="lift-car" /></div>
      {drag !== null && who && <output className="lift-say"><b>{splitName(titleOf(who))[0]}</b><small>{p ? projectLabel(p) : ''}</small></output>}
    </div>
  );
}

/* ---------- 下面那张信息卡 ---------- */
type InfoProps = { a: Archive; x: Item; at: { at: number; total: number }; kind: Kind; step: (d: number) => void; jump: (k: number) => void; close: () => void; go: (k: Kind, pid: string, id?: string) => void; choose: (id: string) => void; read: (table: string, id: string) => void };
function Info({ a, x, at, kind, step, jump, close, go, choose, read: open }: InfoProps) {
  const openDeck = useMi((s) => s.openDeck), leave = useMi((s) => s.closeOverview), goPage = useMi((s) => s.go);
  const row = rowBy(a, x.table, x.id);
  if (!row) return null;
  const [name, also] = splitName(titleOf(row)), pid = String(row.project_id || '');
  const read = <button className={'sc-main' + (x.table === 'characters' ? ' liftable' : '')} onClick={() => open(x.table, x.id)}>{x.table === 'characters' ? <><span className="arm-rest">翻开档案</span><span className="arm-go" aria-hidden="true">松手翻开</span></> : x.table === 'worlds' ? '翻开档案' : '看全文'}</button>;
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
        {read}{n > 0 && <button className="sc-side" onClick={() => go('timeline', pid, w.id)}>进时间线</button>}<CastBtn table="worlds" id={w.id} />{turn}
      </Card>
    );
  }
  if (x.table === 'characters') {
    const c = row as Character, n = talesOf(a, c), kin = tiesOf(a, c, 12);
    return (
      <Card close={close} kind={c.role_label || '人物档案'} title={name} also={also} text={`${n.events} 段剧情 · ${n.worlds} 条世界线 · ${n.memories} 份记载`}
        more={kin.length > 0 && <div className="kin" role="group" aria-label="和 TA 有关的人">{kin.map((k) => <button key={k.who.id} data-kin={k.who.id} style={{ ['--c' as string]: `hsl(${CATS[k.cat].hue} ${CATS[k.cat].sat}% 70%)` }} onClick={() => choose(k.who.id)} aria-label={`${CATS[k.cat].label}：${titleOf(k.who)}`}><Portrait id={k.who.id} name={titleOf(k.who)} size="s" /><small>{splitName(titleOf(k.who))[0]}</small><i>{CATS[k.cat].label}</i></button>)}</div>}>
        {read}<button className="sc-side" onClick={() => openDeck({ ids: deckOf(a, pid), at: c.id })}>拿起来看</button><CastBtn table="characters" id={c.id} />{turn}
      </Card>
    );
  }
  if (x.table === 'timeline_events' && kind === 'timeline') return <Ride a={a} e={row as TimelineEvent} at={at} jump={jump} step={step} read={open} />;
  return <Card close={close} slim>{read}<button className="sc-side" onClick={close}>放回去</button>{turn}</Card>;
}

function Card({ close, kind, title, also, text, slim, more, children }: { close: () => void; kind?: string; title?: string; also?: string; text?: string; slim?: boolean; more?: React.ReactNode; children: React.ReactNode }) {
  return (
    <aside className={'sc-card' + (slim ? ' slim' : '')}>
      {!slim && <button className="sc-x" aria-label="放回去" onClick={close}><Icon name="close" size={16} /></button>}
      {kind && <div className="sc-kind">{kind}</div>}
      {title && <h2>{title}{also && <small>{also}</small>}</h2>}
      {text && <p>{text}</p>}
      {more}
      <div className="sc-acts">{children}</div>
    </aside>
  );
}

/** 时间线的操纵台：在场的人、拖一下就飞过去的刻度尺 */
function Ride({ a, e, at, jump, step, read }: { read: (table: string, id: string) => void; a: Archive; e: TimelineEvent; at: { at: number; total: number }; jump: (k: number) => void; step: (d: number) => void }) {
  const who = useMemo(() => presentAt(a, e.id), [a, e.id]);
  const max = Math.max(0, at.total - 1), k = Math.min(at.at, max);
  return (
    <aside className="sc-card ride">
      <div className="ride-top">
        <span className="ride-no"><b>{k + 1}</b><small>/ {at.total}</small></span>
        <span className="ride-who">{who.slice(0, 5).map((c: Row) => <Portrait key={String(c.id)} id={String(c.id)} name={titleOf(c)} size="s" />)}{who.length > 5 && <em>+{who.length - 5}</em>}{!who.length && <small>{String(e.location_name || '在场的人还没记')}</small>}</span>
        <button className="sc-main" onClick={() => read('timeline_events', e.id)}>看全文</button>
      </div>
      <div className="ride-bar">
        <button className="sc-turn" aria-label="上一段" disabled={k <= 0} onClick={() => step(-1)}>‹</button>
        <input type="range" min={0} max={max} value={k} aria-label="飞到第几段" style={{ ['--at' as string]: max ? k / max : 0 }} onChange={(v) => jump(Number(v.target.value))} />
        <button className="sc-turn" aria-label="下一段" disabled={k >= max} onClick={() => step(1)}>›</button>
      </div>
    </aside>
  );
}
