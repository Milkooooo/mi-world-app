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
import { castOn, onGpu, pokePoster } from '../fx/live';
import { auraOf, auraOfWorld, ringOf, wornBy, type FxPick } from '../lib/aura';
import { splitName, titleOf } from '../lib/format';
import { rowBy } from '../lib/lookup';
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
  const aura = useAura(table, id), on = useMi((s) => s.fxOn), cast = useMi((s) => s.cast), dress = useMi((s) => s.openDress);
  if (!on) return null;
  return (
    <div className="skills" role="group" aria-label={table === 'worlds' ? '奇景' : '招式'}>
      {aura?.skills.map((s, i) => (
        <button key={s.name + i} type="button" className={'skill' + (i ? '' : ' first')} data-skill={s.move} data-feel="ink" style={{ ['--h' as string]: s.move === aura.main ? aura.hue : CATALOG[s.move].hue, ['--s' as string]: (CATALOG[s.move].sat ?? 80) + '%' }} aria-label={'放一招：' + s.name} onClick={() => cast({ table, id, move: s.move, name: s.name })}>
          <i aria-hidden="true" /><b>{s.name}</b>
        </button>
      ))}
      <button type="button" className="skill-swap" data-feel="ink" onClick={() => dress({ table, id })}><Icon name="spark" size={14} />{aura ? '换特效' : '加个特效'}</button>
    </div>
  );
}

/* ---------- 翻开档案：先亮一招 ---------- */
/** 刚看过的人，再翻回来就不重复放了 */
const met = new Map<string, number>(), AGAIN = 60_000, LITE = 1900, TIP = 'mi_fx_tip';
/** 盖在档案上半截的一层光：不挡手、不挡读；手一动它就让开。放完提示一次“点海报能放招” */
export function Entrance({ table, id, turned }: { table: string; id: string; turned: boolean }) {
  const aura = useAura(table, id), full = useMi((s) => s.fxLevel === 'full'), box = useRef<HTMLElement>(null), on = !!aura && full, [tip, setTip] = useState(false);
  useEffect(() => {
    const el = box.current, d = el?.closest('dialog');
    if (!on || !el || !d || !moving()) return;
    const key = table + id, fresh = performance.now() - (met.get(key) ?? -1e9) > AGAIN;
    met.set(key, performance.now());
    let stop: (() => void) | null = null, bye: Animation | null = null;
    const end = () => { stop?.(); stop = null; el.replaceChildren(); delete el.dataset.on; };
    // 手一动：光很快淡掉，把档案让出来
    const away = () => { if (!stop || bye) return; bye = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }); bye.finished.then(() => { end(); bye?.cancel(); }, () => undefined); };
    const timer = setTimeout(() => {
      if (useMi.getState().casting || d.scrollTop > 30) return;
      if (!fresh || !onGpu()) return pokePoster(d);
      const cv = document.createElement('canvas'), w = el.offsetWidth, h = el.offsetHeight, move = aura.skills[0]?.move || aura.main;
      if (w < 50 || h < 50) return;
      el.replaceChildren(cv);
      stop = castOn(cv, [table, id], { w, h, dpr: Math.min(devicePixelRatio || 1, 1.4), aura, move, seed: ringOf(id + 'in'), lite: true, ms: LITE, at: [w / 2, Math.min(170, h * 0.36), Math.min(w * 0.33, 150)] }, false, (m) => {
        if (m === 'go') { el.dataset.on = ''; setTimeout(() => stop && buzz('tap'), LITE * 0.31); return; }
        end();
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
  return <div className="poster-touch" aria-hidden="true" onPointerDown={(e) => { at.current = e.isPrimary ? [e.clientX, e.clientY, e.timeStamp] : null; }} onClick={(e) => { const p = at.current; at.current = null; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 9 && e.timeStamp - p[2] < 600) ult.fire(); }} />;
}

/* ---------- 整屏放招 ---------- */
export function CastHost() {
  const x = useMi((s) => s.casting);
  return x ? createPortal(<Cast key={x.n} x={x} />, topModal() || document.body) : null;
}
type Casting = NonNullable<ReturnType<typeof useMi.getState>['casting']>;
function Cast({ x }: { x: Casting }) {
  const a = useMi((s) => s.archive), picks = useMi((s) => s.fx), row = rowBy(a, x.table, x.id);
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [go, setGo] = useState(false);
  const ms = castMs(x.move), info = CATALOG[x.move], [name, also] = splitName(row ? titleOf(row) : ''), said = x.name || info.label;
  useLayoutEffect(() => {
    const el = box.current!, c = cv.current!, st = useMi.getState();
    // 自己选了“不要特效”也还能在挑特效的面板里试放
    const aura = wornBy(st.archive, x.table, x.id, picks) || { main: x.move, sub: [], skills: [], hue: info.hue };
    const shut = () => { if (useMi.getState().casting?.n === x.n) useMi.getState().cast(null); };
    try { el.showPopover?.(); } catch { /* 老浏览器：普通浮层 */ }
    const timers: ReturnType<typeof setTimeout>[] = [], later = (f: () => void, t: number) => timers.push(setTimeout(f, t));
    const still = !moving();
    const stop = castOn(c, [x.table, x.id], { w: innerWidth, h: innerHeight, dpr: Math.min(devicePixelRatio || 1, 1.5), aura, move: x.move, seed: ringOf(x.id + x.move) }, still, (m) => {
      if (m === 'end') return shut();
      setGo(true);
      if (still) { buzz('thud'); later(shut, motionLevel() === 'off' ? 1100 : 1500); return; }
      // 蓄力：越来越密地轻敲；放出来：沉沉一下，整个画面跟着晃
      for (const t of [0.02, 0.1, 0.17, 0.22, 0.26]) later(() => buzz('tick'), ms * t);
      later(() => { buzz('thud'); for (const part of el.children) part.animate([{ transform: 'none' }, { transform: 'translate3d(-7px, 5px, 0)' }, { transform: 'translate3d(6px, -6px, 0)' }, { transform: 'translate3d(-4px, -3px, 0)' }, { transform: 'translate3d(3px, 2px, 0)' }, { transform: 'none' }], { duration: 420, easing: 'linear', composite: 'add' }); }, ms * 0.31);
      later(() => buzz('tap'), ms * 0.42);
    });
    later(shut, ms + 2600); // 后台没动静：别把人关在里面
    // 点哪儿都是跳过。返回键会先去点弹层的关闭按钮，也算跳过，不关下面的档案
    const t0 = performance.now(), skip = (e: Event) => { if (e.type === 'click' && performance.now() - t0 < 260) return; /* 松手放招时，浏览器随后补的那一下点击 */ e.preventDefault(); e.stopPropagation(); if (e.type === 'click' || (e as KeyboardEvent).key === 'Escape') shut(); };
    const quiet = (e: Event) => e.stopPropagation();
    for (const n of ['pointerdown', 'pointerup', 'touchstart', 'touchmove'] as const) el.addEventListener(n, quiet, { passive: true });
    document.addEventListener('click', skip, true);
    document.addEventListener('keydown', skip, true);
    return () => { stop(); timers.forEach(clearTimeout); document.removeEventListener('click', skip, true); document.removeEventListener('keydown', skip, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = [...said].length;
  return (
    <div ref={box} className={'cast-all' + (go ? ' go' : '')} popover="manual" data-cast={x.move} style={{ ['--ms' as string]: ms + 'ms', ['--h' as string]: info.hue, ['--s' as string]: (info.sat ?? 80) + '%', ['--n' as string]: Math.max(4, n) }} role="status" aria-label={`${name}：${said}`}>
      <canvas ref={cv} aria-hidden="true" />
      <div className="cast-cut" aria-hidden="true">
        <i className="cast-band" />
        {x.table === 'characters' ? <span className="cast-who"><Portrait id={x.id} name={name} size="l" /></span> : row && <span className="cast-who world"><Planet w={row as World} moons={0} /></span>}
        <div className="cast-say"><small>{name}{also ? ' · ' + also : ''}</small><strong>{[...said].map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</strong>{said !== info.label && <em>{info.label}</em>}</div>
      </div>
    </div>
  );
}

/* ---------- 换特效 ---------- */
export function DressHost() {
  const x = useMi((s) => s.dressing), close = useMi((s) => s.openDress), a = useMi((s) => s.archive);
  const [was, setWas] = useState(x);
  if (x && x !== was) setWas(x);
  const at = x || was, row = at && a ? rowBy(a, at.table, at.id) : null;
  return <Dialog open={!!x} onClose={() => close(null)} title={row ? `给${splitName(titleOf(row))[0]}换特效` : '换特效'} wide className="dress" onGone={() => setWas(null)}>{at && row && <Dress key={at.id} table={at.table} id={at.id} row={row as Character | World} />}</Dialog>;
}
function Dress({ table, id, row }: { table: string; id: string; row: Character | World }) {
  const a = useMi((s) => s.archive), pick = useMi((s) => s.fx[id]), setFx = useMi((s) => s.setFx), cast = useMi((s) => s.cast), notify = useMi((s) => s.notify);
  const auto = table === 'worlds' ? auraOfWorld(row as World) : auraOf(a, row as Character), list = useRef<HTMLDivElement>(null);
  const [late, setLate] = useState(!moving());
  useEffect(() => { if (late) return; const t = setTimeout(() => setLate(true), 320); return () => clearTimeout(t); }, [late]);
  useEffect(() => { if (late && pick && pick !== 'none') list.current?.querySelector('.on')?.scrollIntoView({ block: 'center' }); }, [late]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (p: FxPick | null) => { buzz('tap'); if (!setFx(id, p)) notify('手机空间不够，没记住', 'bad'); };
  const now: MoveId | null = pick === 'none' ? null : pick || auto.main;
  const mine = [auto.main, ...auto.sub];
  const cell = (m: MoveId) => <button key={m} type="button" role="radio" aria-checked={now === m} className={'fxcell' + (now === m ? ' on' : '')} data-move={m} onClick={() => put(m === auto.main ? null : m)}><Fx on={'move:' + m} as="cell" /><b>{CATALOG[m].label}</b></button>;
  return (
    <>
      <p className="muted small">点一个就换上，只记在这台手机里。</p>
      <div className="dress-top" role="radiogroup" aria-label="特效">
        <button type="button" role="radio" aria-checked={!pick} className={'dress-row' + (pick ? '' : ' on')} onClick={() => put(null)}><Icon name="spark" size={18} /><span><b>照着设定来</b><small>{[...mine.map((m) => CATALOG[m].label), auto.sky ? '星座' : '', auto.beast ? '星兽' : '', auto.weapon ? '兵器' : ''].filter(Boolean).join(' · ')}</small></span></button>
        <button type="button" role="radio" aria-checked={pick === 'none'} className={'dress-row' + (pick === 'none' ? ' on' : '')} onClick={() => put('none')}><Icon name="close" size={18} /><span><b>不要特效</b><small>就这一张素着</small></span></button>
      </div>
      <div ref={list}>
        <h4 className="dress-h">和设定最搭</h4>
        <div className="fxgrid">{mine.map(cell)}</div>
        {late ? GROUPS.map(([g, all]) => { const rest = all.filter((m) => !mine.includes(m)); return rest.length > 0 && <div key={g}><h4 className="dress-h">{g}</h4><div className="fxgrid">{rest.map(cell)}</div></div>; }) : <div className="rest-gap" aria-hidden="true" />}
      </div>
      <div className="dress-foot"><button type="button" className="primary" disabled={!now} onClick={() => now && cast({ table, id, move: now, name: CATALOG[now].label })}><Icon name="spark" size={16} />放一招看看</button></div>
    </>
  );
}
