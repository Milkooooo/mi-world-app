// 招式：档案里的一排招式按钮、整屏放招、换特效的面板。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '../components/Dialog';
import { Fx } from '../components/Fx';
import { Icon } from '../components/Icon';
import { Planet } from '../components/Planet';
import { Portrait } from '../components/Portrait';
import type { Character, World } from '../data/types';
import { CATALOG, castMs, GROUPS, type Aura, type MoveId } from '../fx/catalog';
import { cardIndex } from '../lib/indexes';
import { cutOf } from '../fx/cut';
import { castOn, dragOn, litAs, litBy, litOnScreen, onGpu, pokePoster, sprout } from '../fx/live';
import { rubbed, type Backdrop } from '../fx/rub';
import { asNamed, sigFor, sigOf, SIGS } from '../fx/sig';
import { splitPage } from '../motion/split';
import { auraOf, auraOfWorld, dress, readPick, ringOf, wornBy, writePick, type Worn } from '../lib/aura';
import { splitName, titleOf } from '../lib/format';
import { rowBy } from '../lib/lookup';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { motionLevel, moving } from '../motion/level';
import { topModal } from '../motion/modals';
import { useMi } from '../store';

/** 这张卡现在的特效；选了“不要”或者总开关关了就是 null */
export function useAura(table: string, id: string): Aura | null {
  const a = useMi((s) => s.archive), on = useMi((s) => s.fxOn), pick = useMi((s) => s.fx[id]);
  return useMemo(() => (on ? wornBy(a, table, id, pick ? { [id]: pick } : {}) : null), [a, on, pick, table, id]);
}
/** 放这张卡的看家本领 */
export function useCast(table: string, id: string) {
  const aura = useAura(table, id), cast = useMi((s) => s.cast), turn = useRef(0);
  return aura && { aura, fire: () => { const s = aura.skills[turn.current++ % aura.skills.length]; cast({ table, id, move: s.move, name: s.name }); } };
}

/* ---------- 档案里那一排 ---------- */
export function Skills({ table, id }: { table: 'characters' | 'worlds'; id: string }) {
  const aura = useAura(table, id), on = useMi((s) => s.fxOn), cast = useMi((s) => s.cast), openDress = useMi((s) => s.openDress), pick = useMi((s) => s.fx[id]);
  const setFx = useMi((s) => s.setFx), notify = useMi((s) => s.notify), playing = useMi((s) => (s.casting?.id === id ? s.casting : null)), row = useRef<HTMLDivElement>(null);
  /** 刚放过的那一招：看着顺眼，就地设成封面 */
  const [last, setLast] = useState<{ move: MoveId; name: string } | null>(null);
  useEffect(() => { if (playing?.name) setLast({ move: playing.move, name: playing.name }); }, [playing]);
  if (!on) return null;
  const top = aura?.skills[0], ask = !playing && last && !(top && last.move === top.move && last.name === top.name) ? last : null;
  const put = (e: React.MouseEvent) => {
    if (!ask) return;
    const ok = setFx(id, writePick({ ...readPick(pick), main: ask.move, name: ask.name }));
    buzz(ok ? 'done' : 'tap');
    if (ok) burstAt(e.currentTarget, { bits: CATALOG[ask.move].bits, hue: CATALOG[ask.move].hue, n: 22, power: 260 });
    notify(ok ? `封面特效换成「${ask.name}」了` : '手机空间不够，没记住', ok ? 'ok' : 'bad');
    setLast(null);
    row.current?.scrollTo({ left: 0, behavior: moving() ? 'smooth' : 'auto' });
  };
  return (
    <>
      <div className="skills" role="group" aria-label={table === 'worlds' ? '奇景' : '招式'}>
        <div ref={row} className="skill-row">
          {aura?.skills.map((s, i) => (
            <button key={s.name + s.move} type="button" className={'skill' + (i ? '' : ' first')} data-skill={s.move} data-feel="ink" style={{ ['--h' as string]: s.move === aura.main ? aura.hue : CATALOG[s.move].hue, ['--s' as string]: ((s.move === aura.main && aura.sat) || (CATALOG[s.move].sat ?? 80)) + '%' }} aria-label={'放一招：' + s.name + (i ? '' : '（封面特效）')} onClick={() => cast({ table, id, move: s.move, name: s.name })}>
              <i aria-hidden="true" /><b>{s.name}</b>{!i && aura.skills.length > 1 && <small aria-hidden="true">封面</small>}
            </button>
          ))}
        </div>
        <button type="button" className="skill-swap" data-feel="ink" onClick={() => openDress({ table, id })}><Icon name="spark" size={14} />{aura ? '选特效' : '加个特效'}</button>
      </div>
      <div className="skill-ask" data-on={ask ? '' : undefined}><div>{ask && <button type="button" onClick={put}><Icon name="cards" size={15} /><span>把「{ask.name}」设成封面特效</span></button>}</div></div>
    </>
  );
}

/* ---------- 翻开档案：先亮一招 ---------- */
const LITE = 1900, TIP = 'mi_fx_tip';
/** 盖在档案上半截的一层光：每次翻开都亮一招（就是封面那一招）。不挡手、不挡读；手一动它就让开。放完提示一次“点海报能放招” */
export function Entrance({ table, id, turned }: { table: string; id: string; turned: boolean }) {
  const aura = useAura(table, id), full = useMi((s) => s.fxLevel === 'full'), box = useRef<HTMLElement>(null), on = !!aura && full, [tip, setTip] = useState(false);
  useEffect(() => {
    const el = box.current, d = el?.closest('dialog');
    if (on && sigFor(aura) === 'overgrow') sprout(id);
    if (!on || !el || !d || !moving()) return;
    let stop: (() => void) | null = null, bye: Animation | null = null;
    const end = () => { stop?.(); stop = null; el.replaceChildren(); delete el.dataset.on; };
    // 手一动：光很快淡掉，把档案让出来
    const away = () => { if (!stop || bye) return; bye = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }); bye.finished.then(() => { end(); bye?.cancel(); }, () => undefined); };
    const timer = setTimeout(() => {
      if (useMi.getState().casting || d.scrollTop > 30) return;
      if (!onGpu()) return pokePoster(d);
      const cv = document.createElement('canvas'), w = el.offsetWidth, h = el.offsetHeight, move = aura.skills[0]?.move || aura.main;
      if (w < 50 || h < 50) return;
      el.replaceChildren(cv);
      let went = false;
      stop = castOn(cv, [table, id], { w, h, dpr: Math.min(devicePixelRatio || 1, 1.4), aura: asNamed(aura, aura.skills[0]?.name), move, seed: ringOf(id + 'in'), lite: true, ms: LITE, at: [w / 2, Math.min(118, h * 0.3), Math.min(w * 0.33, 134)], pic: litBy(el, d.querySelector<HTMLImageElement>('.poster img'), cardIndex(useMi.getState().archive).cover.get(id) || '', [104, 196]) }, false, (m) => {
        if (m === 'go') { went = true; el.dataset.on = ''; setTimeout(() => stop && buzz('tap'), LITE * 0.31); return; }
        end();
        if (!went) return pokePoster(d); // 颜料实在没调好：至少让海报自己亮一下
        try { const n = Number(localStorage.getItem(TIP) || 0); if (n < 3 && d.open) { localStorage.setItem(TIP, String(n + 1)); setTip(true); } } catch { /* 不提示也行 */ }
      });
    }, turned ? 300 : 210);
    const down = (e: Event) => { if (!(e.target as HTMLElement).closest('.poster-touch')) away(); }, roll = () => { if (d.scrollTop > 24) away(); };
    d.addEventListener('pointerdown', down, { passive: true }); d.addEventListener('scroll', roll, { passive: true });
    return () => { clearTimeout(timer); end(); d.removeEventListener('pointerdown', down); d.removeEventListener('scroll', roll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, table, id]);
  return <><i ref={box} className="entrance" aria-hidden="true" />{tip && <span className="poster-tip" aria-hidden="true" onAnimationEnd={() => setTip(false)}>点一下海报，放下一招</span>}</>;
}
/** 海报就是放招的地方：点一下放一招，再点放下一招 */
export function PosterTouch({ table, id }: { table: string; id: string }) {
  const ult = useCast(table, id), at = useRef<[number, number, number] | null>(null);
  if (!ult) return null;
  return <div className="poster-touch" aria-hidden="true" onPointerDown={(e) => { at.current = e.isPrimary ? [e.clientX, e.clientY, e.timeStamp] : null; if (e.isPrimary) knock(); }} onClick={(e) => { const p = at.current; at.current = null; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 9 && e.timeStamp - p[2] < 600) ult.fire(); }} />;
}

/* ---------- 整屏放招 ---------- */
export function CastHost() {
  const x = useMi((s) => s.casting);
  return x ? createPortal(<Cast key={x.n} x={x} />, topModal() || document.body) : null;
}
type Casting = NonNullable<ReturnType<typeof useMi.getState>['casting']>;
/** 连着放：放完八秒之内又放同一个人的，就算接上了 */
const chain = { id: '', n: 0, at: -1e9 };
/** 手指在屏幕上敲过的点，留着当拍子用 */
let knocks: number[] = [];
const knock = () => { const t = performance.now(); if (t - (knocks.at(-1) ?? -1e9) > 1500) knocks = []; knocks.push(t); if (knocks.length > 9) knocks.shift(); };
/** 刚敲出来的节奏：至少四下，每两下之间不超过一秒半。0 是第一下，1 是最后一下 */
const rhythm = () => { const L = knocks; if (L.length < 4 || performance.now() - L.at(-1)! > 4000) return undefined; const a = L[0], d = L.at(-1)! - a; return d > 300 ? L.map((t) => (t - a) / d) : undefined; };
function Cast({ x }: { x: Casting }) {
  const a = useMi((s) => s.archive), picks = useMi((s) => s.fx), row = rowBy(a, x.table, x.id);
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [go, setGo] = useState(false), info = CATALOG[x.move];
  // 自己选了“不要特效”也还能在挑特效的面板里试放
  const aura = useMemo<Aura>(() => asNamed(wornBy(a, x.table, x.id, picks) || { main: x.move, sub: [], skills: [], hue: info.hue }, x.name), []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 专属大招：冲着眼前这一页来，手指划过去还能搭把手 */
  const sig = onGpu() ? sigOf(aura, x.move) : null, own = sig && SIGS[sig];
  const ms = own ? own.ms : castMs(x.move), [name, also] = splitName(row ? titleOf(row) : ''), said = x.name || info.label;
  useLayoutEffect(() => {
    const el = box.current!, c = cv.current!;
    const shut = () => { if (useMi.getState().casting?.n === x.n) useMi.getState().cast(null); };
    const timers: ReturnType<typeof setTimeout>[] = [], later = (f: () => void, t: number) => timers.push(setTimeout(f, t));
    const still = !moving(), slit = still || !onGpu() || sig ? null : cutOf(aura, x.move), now = performance.now(), d = document.querySelector<HTMLDialogElement>('dialog.record[open]');
    chain.n = chain.id === x.id && now - chain.at < 8000 ? chain.n + 1 : 1; chain.id = x.id; chain.at = now + ms;
    const beat = sig === 'stomp' ? rhythm() : undefined;
    // 先把眼前这一页拓下来，再盖上去。拓不下来的话，用几块空框代替
    const page = sig ? rubbed() : null;
    // 主人的图在哪儿：特效站到人的身后去
    const art = !sig || !page ? null : document.querySelector<HTMLImageElement>(`.cardstage[open] .cs-card[data-who="${CSS.escape(x.id)}"] .cs-art img`) || (d && d.scrollTop < 60 ? d.querySelector<HTMLImageElement>('.poster img') : null), hand = sig && page && !art && !topModal() ? document.querySelector<Backdrop>('.space > canvas')?.mi?.held()?.art?.() : null, mine = art || hand ? cardIndex(useMi.getState().archive).cover.get(x.id) || '' : '';
    try { el.showPopover?.(); } catch { /* 老浏览器：普通浮层 */ }
    let mend: (() => void) | null = null;
    if (slit) el.dataset.slit = '';
    const foot = art ? art.getBoundingClientRect().bottom : 0;
    const stop = castOn(c, [x.table, x.id], { w: innerWidth, h: innerHeight, dpr: Math.min(devicePixelRatio || 1, 1.5), aura, move: x.move, seed: ringOf(x.id + x.move), ms, combo: chain.n, beat, pic: art ? litOnScreen(art, mine, [foot - 70, foot]) : hand ? litAs(hand.img, mine, hand.at) : undefined }, still, (m) => {
      if (m === 'end') return shut();
      setGo(true);
      if (still) { buzz('thud'); later(shut, motionLevel() === 'off' ? 1100 : 1500); return; }
      if (own) { for (const [t, how] of own.beats) later(() => buzz(how), ms * t); return; } // 每一下都有出处，画面自己会晃
      if (slit) { later(() => { mend = splitPage(slit, slit.at - 0.004, ms); }, ms * (slit.at - 0.004)); later(() => buzz('thud'), ms * slit.end); }
      // 蓄力：越来越密地轻敲；放出来：沉沉一下，整个画面跟着晃
      for (const t of [0.02, 0.1, 0.17, 0.22, 0.26]) later(() => buzz('tick'), ms * t);
      later(() => { buzz('thud'); for (const part of el.children) part.animate([{ transform: 'none' }, { transform: 'translate3d(-7px, 5px, 0)' }, { transform: 'translate3d(6px, -6px, 0)' }, { transform: 'translate3d(-4px, -3px, 0)' }, { transform: 'translate3d(3px, 2px, 0)' }, { transform: 'none' }], { duration: 420, easing: 'linear', composite: 'add' }); }, ms * 0.31);
      later(() => buzz('tap'), ms * 0.42);
    }, page);
    later(shut, ms + 2600); // 后台没动静：别把人关在里面
    // 点一下是跳过；专属大招里，划一下是搭把手，不算跳过。返回键会先去点弹层的关闭按钮，也算跳过，不关下面的档案
    let from: [number, number] | null = null, drew = -1e9, tick = 0;
    const t0 = performance.now(), skip = (e: Event) => { const t = performance.now(); if (e.type === 'click' && (t - t0 < 260 || t - drew < 350)) { if (t - drew < 350) { e.preventDefault(); e.stopPropagation(); } return; } /* 松手放招时，浏览器随后补的那一下点击 */ e.preventDefault(); e.stopPropagation(); if (e.type === 'click' || (e as KeyboardEvent).key === 'Escape') { chain.at = t; shut(); } };
    const touch = (e: Event) => {
      e.stopPropagation();
      if (!sig || still || !(e instanceof PointerEvent)) return;
      if (e.type === 'pointerdown') { from = [e.clientX, e.clientY]; drew = -1e9; knock(); }
      else if (e.type === 'pointermove' && from) { if (drew < 0 && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) return; drew = performance.now(); for (const v of e.getCoalescedEvents?.().slice(-4) || [e]) dragOn(v.clientX, v.clientY); if (drew - tick > 170) { tick = drew; buzz('tick'); } }
      else if (e.type !== 'pointermove') from = null;
    };
    for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove'] as const) el.addEventListener(n, touch, { passive: true });
    document.addEventListener('click', skip, true);
    document.addEventListener('keydown', skip, true);
    return () => { stop(); mend?.(); timers.forEach(clearTimeout); document.removeEventListener('click', skip, true); document.removeEventListener('keydown', skip, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = [...said].length, hue = (x.move === aura.main && aura.sat !== undefined && [aura.hue, aura.sat]) || [info.hue, info.sat ?? 80];
  return (
    <div ref={box} className={'cast-all' + (go ? ' go' : '')} popover="manual" data-cast={x.move} data-sig={sig || undefined} style={{ ['--ms' as string]: ms + 'ms', ['--h' as string]: hue[0], ['--s' as string]: hue[1] + '%', ['--n' as string]: Math.max(4, n) }} role="status" aria-label={`${name}：${said}`}>
      <canvas ref={cv} aria-hidden="true" />
      {own ? <div className="cast-mark" aria-hidden="true"><strong>{[...(said.split('·').at(-1) || own.title)].map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</strong><small>{[...name].slice(0, 8).map((c, i) => <span key={i}>{c}</span>)}</small></div> : <div className="cast-cut" aria-hidden="true">
        <i className="cast-band" />
        {x.table === 'characters' ? <span className="cast-who"><Portrait id={x.id} name={name} size="l" /></span> : row && <span className="cast-who world"><Planet w={row as World} moons={0} /></span>}
        <div className="cast-say"><small>{name}{also ? ' · ' + also : ''}</small><strong>{[...said].map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</strong>{said !== info.label && <em>{info.label}</em>}</div>
      </div>}
    </div>
  );
}

/* ---------- 选封面特效 ---------- */
export function DressHost() {
  const x = useMi((s) => s.dressing), close = useMi((s) => s.openDress), a = useMi((s) => s.archive);
  const [was, setWas] = useState(x);
  if (x && x !== was) setWas(x);
  const at = x || was, row = at && a ? rowBy(a, at.table, at.id) : null;
  return <Dialog open={!!x} onClose={() => close(null)} title={row ? `给${splitName(titleOf(row))[0]}选封面特效` : '选封面特效'} wide className="dress" onGone={() => setWas(null)}>{at && row && <Dress key={at.id} table={at.table} id={at.id} row={row as Character | World} />}</Dialog>;
}
/** 封面上有两个位置：正中间的大特效，和角上那个小的。先点位置，再点想要的那一样 */
function Dress({ table, id, row }: { table: string; id: string; row: Character | World }) {
  const a = useMi((s) => s.archive), pick = useMi((s) => s.fx[id]), setFx = useMi((s) => s.setFx), cast = useMi((s) => s.cast), notify = useMi((s) => s.notify);
  const auto = table === 'worlds' ? auraOfWorld(row as World) : auraOf(a, row as Character), list = useRef<HTMLDivElement>(null), w = readPick(pick), now = dress(auto, pick);
  const [slot, setSlot] = useState<'main' | 'side'>('main'), [late, setLate] = useState(!moving());
  useEffect(() => { if (late) return; const t = setTimeout(() => setLate(true), 320); return () => clearTimeout(t); }, [late]);
  useEffect(() => { if (late && w.main && w.main !== 'none') list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [late]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (next: Worn) => { buzz('tap'); if (!setFx(id, writePick(next))) notify('手机空间不够，没记住', 'bad'); };
  const first = now?.skills[0], small = now?.sub[0], big = slot === 'main';
  // TA 自己会的：每一招都摆出来，名字是设定里写的那个；角上那个小的只看样子，同一种不重复
  const own = auto.skills.slice(), had = new Set<MoveId>(own.map((s) => s.move));
  for (const m of [auto.main, ...auto.sub]) if (!had.has(m)) { had.add(m); own.push({ name: CATALOG[m].label, move: m }); }
  const mine = big ? own : own.filter((s, i) => own.findIndex((o) => o.move === s.move) === i && s.move !== now?.main);
  const isOn = (m: MoveId, name?: string) => (big ? !!first && now!.main === m && (!name || first.name === name || !own.some((s) => s.name === first.name)) : small === m);
  const wear = (m: MoveId, name?: string) => {
    if (!big) return put({ ...w, side: m === auto.sub[0] && now?.main === auto.main ? undefined : m });
    const same = m === auto.main && (!name || name === auto.skills[0]?.name);
    put({ main: same ? undefined : m, name: same ? undefined : name, side: w.side === m ? undefined : w.side });
  };
  const cell = (m: MoveId, name?: string) => <button key={m + (name || '')} type="button" role="radio" aria-checked={isOn(m, name)} className={'fxcell' + (isOn(m, name) ? ' on' : '')} data-move={m} onClick={() => wear(m, name)}><Fx on={'move:' + m} as="cell" /><b>{name || CATALOG[m].label}</b>{isOn(m, name) && <em aria-hidden="true">{big ? '封面' : '小的'}</em>}</button>;
  const line = (on: boolean, icon: 'spark' | 'close', title: string, note: string, f: () => void) => <button type="button" role="radio" aria-checked={on} className={'dress-row' + (on ? ' on' : '')} onClick={f}><Icon name={icon} size={18} /><span><b>{title}</b><small>{note}</small></span></button>;
  return (
    <>
      <div className="dress-slots" role="tablist" aria-label="换哪个位置的特效">
        <button type="button" role="tab" aria-selected={big} className={big ? 'on' : ''} onClick={() => { buzz('tick'); setSlot('main'); }}><small>封面特效</small><b>{first?.name || '不要'}</b></button>
        <button type="button" role="tab" aria-selected={!big} className={big ? '' : 'on'} disabled={!now} onClick={() => { buzz('tick'); setSlot('side'); }}><small>角上那个小的</small><b>{small ? CATALOG[small].label : '没有'}</b></button>
      </div>
      <div ref={list} role="radiogroup" aria-label={big ? '封面特效' : '角上那个小的'}>
        {mine.length > 0 && <><h4 className="dress-h">{table === 'worlds' ? '和这个世界最搭' : 'TA 自己的招'}</h4><div className="fxgrid">{mine.map((s) => cell(s.move, big ? s.name : undefined))}</div></>}
        <div className="dress-top">
          {big ? <>
            {line(!w.main, 'spark', '照着设定来', `「${auto.skills[0]?.name || CATALOG[auto.main].label}」当封面`, () => put({ side: w.side }))}
            {line(w.main === 'none', 'close', '不要特效', '就这一张素着', () => put({ main: 'none' }))}
          </> : <>
            {line(!w.side, 'spark', '照着设定来', '自己配一个', () => put({ ...w, side: undefined }))}
            {line(w.side === 'none', 'close', '不要小的', '只留封面那一个，更清爽', () => put({ ...w, side: 'none' }))}
          </>}
        </div>
        {late ? GROUPS.map(([g, all]) => { const rest = all.filter((m) => !had.has(m) && (big || m !== now?.main)); return rest.length > 0 && <div key={g}><h4 className="dress-h">{g}</h4><div className="fxgrid">{rest.map((m) => cell(m))}</div></div>; }) : <div className="rest-gap" aria-hidden="true" />}
      </div>
      <div className="dress-foot"><small>只记在这台手机里</small><button type="button" className="primary" disabled={!now} onClick={() => first && cast({ table, id, move: big || !small ? first.move : small, name: big || !small ? first.name : CATALOG[small].label })}><Icon name="spark" size={16} />放一招看看</button></div>
    </>
  );
}
