// 招式：档案里的一排招式按钮、整屏放招、换特效的面板。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '../components/Dialog';
import { Fx } from '../components/Fx';
import { Icon } from '../components/Icon';
import { Planet } from '../components/Planet';
import { Portrait } from '../components/Portrait';
import type { Character, World } from '../data/types';
import { CATALOG, castMs, GROUPS, type Aura, type MoveId, type Skill } from '../fx/catalog';
import { cardIndex } from '../lib/indexes';
import { cutOf } from '../fx/cut';
import { afterTurn } from '../fx/leaf';
import { castOn, dragOn, knockOn, litAs, litBy, litOnScreen, onGpu, pokePoster, sprout } from '../fx/live';
import { rubbed, type Backdrop } from '../fx/rub';
import { haunt } from '../fx/stay';
import { asNamed, SIDE, sigFor, sigOf, SIGS, staged } from '../fx/sig';
import { splitPage } from '../motion/split';
import { hatch } from '../fx/eggs';
import { auraOf, auraOfWorld, dress, readPick, ringOf, wornBy, writePick, type Worn } from '../lib/aura';
import { splitName, titleOf } from '../lib/format';
import { rowBy } from '../lib/lookup';
import { anySlot, calledOn, labelOf, NAME_MAX, slotOf, tidyName } from '../lib/names';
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
  const aura = useAura(table, id), cast = useMi((s) => s.cast), names = useMi((s) => s.fxNames), turn = useRef(0);
  return aura && { aura, said: aura.skills[0] ? calledOn(names, id, aura.skills[0]) : '', fire: () => { const s = aura.skills[turn.current++ % aura.skills.length]; cast({ table, id, move: s.move, name: s.name }); } };
}

/* ---------- 档案里那一排 ---------- */
export function Skills({ table, id }: { table: 'characters' | 'worlds'; id: string }) {
  const aura = useAura(table, id), on = useMi((s) => s.fxOn), cast = useMi((s) => s.cast), openDress = useMi((s) => s.openDress), pick = useMi((s) => s.fx[id]);
  const names = useMi((s) => s.fxNames), setFx = useMi((s) => s.setFx), notify = useMi((s) => s.notify), playing = useMi((s) => (s.casting?.id === id ? s.casting : null)), row = useRef<HTMLDivElement>(null);
  /** 刚放过的那一招：看着顺眼，就地设成封面 */
  const [last, setLast] = useState<{ move: MoveId; name: string } | null>(null);
  useEffect(() => { if (playing?.name) setLast({ move: playing.move, name: playing.name }); }, [playing]);
  if (!on) return null;
  const top = aura?.skills[0], ask = !playing && last && !(top && last.move === top.move && last.name === top.name) ? last : null;
  const askName = ask && calledOn(names, id, aura?.skills.find((s) => s.move === ask.move && s.name === ask.name) || ask);
  const put = (e: React.MouseEvent) => {
    if (!ask) return;
    const ok = setFx(id, writePick({ ...readPick(pick), main: ask.move, name: ask.name }));
    buzz(ok ? 'done' : 'tap');
    if (ok) burstAt(e.currentTarget, { bits: CATALOG[ask.move].bits, hue: CATALOG[ask.move].hue, n: 22, power: 260 });
    notify(ok ? `封面特效换成「${askName}」了` : '手机空间不够，没记住', ok ? 'ok' : 'bad');
    setLast(null);
    row.current?.scrollTo({ left: 0, behavior: moving() ? 'smooth' : 'auto' });
  };
  return (
    <>
      <div className="skills" role="group" aria-label={table === 'worlds' ? '奇景' : '招式'}>
        <div ref={row} className="skill-row">
          {aura?.skills.map((s, i) => (
            <button key={s.name + s.move} type="button" className={'skill' + (i ? '' : ' first')} data-skill={s.move} data-feel="ink" style={{ ['--h' as string]: s.move === aura.main ? aura.hue : CATALOG[s.move].hue, ['--s' as string]: ((s.move === aura.main && aura.sat) || (CATALOG[s.move].sat ?? 80)) + '%' }} aria-label={'放一招：' + calledOn(names, id, s) + (i ? '' : '（封面特效）')} onClick={() => cast({ table, id, move: s.move, name: s.name })}>
              <i aria-hidden="true" /><b>{calledOn(names, id, s)}</b>{!i && aura.skills.length > 1 && <small aria-hidden="true">封面</small>}
            </button>
          ))}
        </div>
        <button type="button" className="skill-swap" data-feel="ink" onClick={() => openDress({ table, id })}><Icon name="spark" size={14} />{aura ? '选特效' : '加个特效'}</button>
      </div>
      <div className="skill-ask" data-on={ask ? '' : undefined}><div>{ask && <button type="button" onClick={put}><Icon name="cards" size={15} /><span>把「{askName}」设成封面特效</span></button>}</div></div>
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
    let wait: (() => void) | null = null;
    const timer = setTimeout(() => { wait = afterTurn(() => {
      if (useMi.getState().casting || d.scrollTop > 30) return;
      if (!onGpu()) return pokePoster(d);
      const cv = document.createElement('canvas'), w = el.offsetWidth, h = el.offsetHeight, move = aura.skills[0]?.move || aura.main;
      if (w < 50 || h < 50) return;
      el.replaceChildren(cv);
      let went = false;
      stop = castOn(cv, [table, id], { w, h, dpr: devicePixelRatio || 1, aura: asNamed(aura, aura.skills[0]?.name), move, seed: ringOf(id + 'in'), lite: true, ms: LITE, at: [w / 2, Math.min(118, h * 0.3), Math.min(w * 0.33, 134)], pic: litBy(el, d.querySelector<HTMLImageElement>('.poster img'), cardIndex(useMi.getState().archive).cover.get(id) || '', [104, 196]) }, false, (m) => {
        if (m === 'go') { went = true; el.dataset.on = ''; setTimeout(() => stop && buzz('tap'), LITE * 0.31); return; }
        end();
        if (!went) return pokePoster(d); // 颜料实在没调好：至少让海报自己亮一下
        try { const n = Number(localStorage.getItem(TIP) || 0); if (n < 3 && d.open) { localStorage.setItem(TIP, String(n + 1)); setTip(true); } } catch { /* 不提示也行 */ }
      });
    }); }, turned ? 300 : 210);
    const down = (e: Event) => { if (!(e.target as HTMLElement).closest('.poster-touch')) away(); }, roll = () => { if (d.scrollTop > 24) away(); };
    d.addEventListener('pointerdown', down, { passive: true }); d.addEventListener('scroll', roll, { passive: true });
    return () => { clearTimeout(timer); wait?.(); end(); d.removeEventListener('pointerdown', down); d.removeEventListener('scroll', roll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, table, id]);
  // 招式退下去以后，留点东西在页面上给手指玩
  useEffect(() => { const d = box.current?.closest('dialog'); return on && d && moving() ? haunt(d, table, id, aura) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, table, id, aura?.main, aura?.weapon]);
  return <><i ref={box} className="entrance" aria-hidden="true" />{tip && <span className="poster-tip" aria-hidden="true" onAnimationEnd={() => setTip(false)}>点一下海报，放下一招</span>}</>;
}
/** 海报就是放招的地方：点一下放一招，再点放下一招 */
export function PosterTouch({ table, id }: { table: string; id: string }) {
  const ult = useCast(table, id), at = useRef<[number, number, number] | null>(null), el = useRef<HTMLDivElement>(null), fire = useRef(() => undefined as void);
  useEffect(() => { fire.current = () => ult?.fire(); });
  // 锁着页面玩的时候，海报点不到：那一排里的「再放一招」替它点
  useEffect(() => { const d = el.current?.closest('dialog'), go = () => fire.current(); d?.addEventListener('mi-again', go); return () => d?.removeEventListener('mi-again', go); }, [!ult]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ult) return null;
  return <div ref={el} className="poster-touch" aria-hidden="true" onPointerDown={(e) => { at.current = e.isPrimary ? [e.clientX, e.clientY, e.timeStamp] : null; }} onClick={(e) => { const p = at.current; at.current = null; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 9 && e.timeStamp - p[2] < 600) ult.fire(); }} />;
}

/* ---------- 整屏放招 ---------- */
export function CastHost() {
  const x = useMi((s) => s.casting);
  return x ? createPortal(<Cast key={x.n} x={x} />, topModal() || document.body) : null;
}
type Casting = NonNullable<ReturnType<typeof useMi.getState>['casting']>;
/** 彩蛋里插的一句话：从几成演到几成 */
const ASIDE: Record<string, [number, number, string]> = {
  circuit: [0.70, 0.93, '跳闸了……等两秒。'], gaze: [0.52, 0.86, '一颗星的一辈子。'], tide: [0.765, 0.94, '嘘，水面平了。'], lattice: [0.47, 0.72, '卡带花屏了，吹一吹。'], chainfire: [0.49, 0.70, '抓稳，要俯冲了！'],
  forge: [0.27, 0.94, '99%……工作永远做不完的。'], stomp: [0.40, 0.80, '照着你敲的拍子来。'], vacuum: [0.78, 0.97, '····'], overgrow: [0.645, 0.84, '渴了，先喝口水。'], rift: [0.75, 0.93, '哎，整页装反了。'],
};
/** 连点几下出彩蛋；两下之间最多隔多久 */
const EGG = 3, GAP = 1600, HINT = 'mi_fx_egg';
/** 刚敲出来的节奏，0 是第一下、1 是最后一下，再原样来一遍 */
const rhythm = (L: number[]) => { const d = L.at(-1)! - L[0], u = d > 160 ? L.map((t) => (t - L[0]) / d) : [0, 0.5, 1]; return [...u.map((v) => v * 0.42), ...u.map((v) => 0.58 + v * 0.42)]; };
let beatOf: number[] | undefined;
/** 看过几次彩蛋了：前两次把话写明白，之后只留三个小点 */
const eggs = () => { try { return Number(localStorage.getItem(HINT)) || 0; } catch { return 9; } };
/** 收场之后的一小会儿，手指还在点的那几下不算数，免得误碰到底下的东西（只管 r 这一块的话，别处照常能点）。照手指落下的时刻算，手机卡住了也不会漏 */
function hush(r?: DOMRect) {
  const end = performance.now() + 380, no = (e: Event) => { const { clientX: x, clientY: y } = e as MouseEvent; if (e.isTrusted && e.timeStamp < end && (!r || (x > r.left - 14 && x < r.right + 14 && y > r.top - 14 && y < r.bottom + 14))) { e.preventDefault(); e.stopPropagation(); } };
  document.addEventListener('click', no, true); setTimeout(() => document.removeEventListener('click', no, true), 1500);
}
function Cast({ x }: { x: Casting }) {
  const a = useMi((s) => s.archive), picks = useMi((s) => s.fx), names = useMi((s) => s.fxNames), row = rowBy(a, x.table, x.id);
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [go, setGo] = useState(false), [pips, setPips] = useState(0), info = CATALOG[x.move];
  // 自己选了“不要特效”也还能在挑特效的面板里试放
  const aura = useMemo<Aura>(() => asNamed(wornBy(a, x.table, x.id, picks) || { main: x.move, sub: [], skills: [], hue: info.hue }, x.name), []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 专属大招：冲着眼前这一页来，手指划过去还能搭把手 */
  const sig = onGpu() ? sigOf(aura, x.move) : null, own = sig && (x.egg && SIDE[sig] ? { ...SIGS[sig], ...SIDE[sig] } : SIGS[sig]);
  /** 有彩蛋可看（正放着的就是彩蛋，那就没有了） */
  const rift = !sig && onGpu() && cutOf(aura, x.move)?.gap === 0.1, more = (!!own || rift) && !x.egg && moving(), [plainly] = useState(() => eggs() < 2);
  const ms = own ? own.ms : castMs(x.move), [name, also] = splitName(row ? titleOf(row) : ''), kind = labelOf(names, x.move);
  /** 念出来的名字：自己改过就用改过的 */
  const said = calledOn(names, x.id, aura.skills.find((s) => s.move === x.move && s.name === x.name) || { name: x.name || info.label, move: x.move });
  useLayoutEffect(() => {
    const el = box.current!, c = cv.current!;
    const mine_ = () => useMi.getState().casting?.n === x.n, shut = () => {
      if (!mine_()) return;
      // 正要点「跳过」，它自己先放完了：这一下不能漏到底下的档案上。刚才还在连点的，哪儿都不算
      const r = knocked.length && performance.now() - knocked.at(-1)! < 700 ? undefined : el.querySelector('.cast-skip')?.getBoundingClientRect();
      useMi.getState().cast(null); hush(r);
    };
    /** 点过的那几下 */
    let knocked: number[] = [], won = false;
    const timers: ReturnType<typeof setTimeout>[] = [], later = (f: () => void, t: number) => timers.push(setTimeout(f, t));
    const still = !moving(), slit = still || !onGpu() || sig ? null : cutOf(aura, x.move), d = document.querySelector<HTMLDialogElement>('dialog.record[open]');
    const beat = x.egg && sig === 'stomp' ? beatOf : undefined;
    // 先把眼前这一页拓下来，再盖上去。拓不下来的话，用几块空框代替
    const page = sig || (slit && rift) ? rubbed() : null;
    // 主人的图在哪儿：特效站到人的身后去
    const art = !sig || !page ? null : document.querySelector<HTMLImageElement>(`.cardstage[open] .cs-card[data-who="${CSS.escape(x.id)}"] .cs-art img`) || (d && d.scrollTop < 60 ? d.querySelector<HTMLImageElement>('.poster img') : null), hand = sig && page && !art && !topModal() ? document.querySelector<Backdrop>('.space > canvas')?.mi?.held()?.art?.() : null, mine = art || hand ? cardIndex(useMi.getState().archive).cover.get(x.id) || '' : '';
    try { el.showPopover?.(); } catch { /* 老浏览器：普通浮层 */ }
    let mend: (() => void) | null = null;
    if (slit) el.dataset.slit = '';
    const foot = art ? art.getBoundingClientRect().bottom : 0;
    const stop = castOn(c, [x.table, x.id], { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, aura, move: x.move, seed: ringOf(x.id + x.move), ms, combo: x.egg ? EGG : 1, beat, pic: art ? litOnScreen(art, mine, [foot - 70, foot]) : hand ? litAs(hand.img, mine, hand.at) : undefined }, still, (m) => {
      if (m === 'end') return won ? undefined : shut();
      setGo(true); t0 = performance.now(); if (x.egg && sig) hatch(sig, 'big');
      // 起头和收尾都跟底下的真页面叠着淡一下，接得上
      if (own && !still) c.animate([{ opacity: 0 }, { opacity: 1, offset: 110 / ms }, { opacity: 1, offset: 1 - 320 / ms }, { opacity: 0 }], { duration: ms, fill: 'both' });
      if (still) { buzz('thud'); later(shut, motionLevel() === 'off' ? 1100 : 1500); return; }
      if (own) { for (const [t, how] of beat ? [...own.beats.filter(([t]) => t < 0.6 || t > 0.86), ...beat.slice(0, 8).map((v) => [0.635 + 0.205 * v, 'tap'] as const)] : own.beats) later(() => buzz(how), ms * t); return; } // 每一下都有出处，画面自己会晃
      if (slit) { later(() => { mend = splitPage(slit, slit.at - 0.004, ms); }, ms * (slit.at - 0.004)); later(() => buzz('thud'), ms * slit.end); }
      // 蓄力：越来越密地轻敲；放出来：沉沉一下，整个画面跟着晃
      for (const t of [0.02, 0.1, 0.17, 0.22, 0.26]) later(() => buzz('tick'), ms * t);
      later(() => { buzz('thud'); for (const part of el.children) part.animate([{ transform: 'none' }, { transform: 'translate3d(-7px, 5px, 0)' }, { transform: 'translate3d(6px, -6px, 0)' }, { transform: 'translate3d(-4px, -3px, 0)' }, { transform: 'translate3d(3px, 2px, 0)' }, { transform: 'none' }], { duration: 420, easing: 'linear', composite: 'add' }); }, ms * 0.31);
      later(() => buzz('tap'), ms * 0.42);
    }, page);
    later(shut, ms + 2600); // 后台没动静：别把人关在里面
    // 点哪儿哪儿有反应，划过去搭把手；要走就点「跳过」或者按返回（返回键是程序替你点弹层的关闭按钮，一并算跳过，不关下面的档案）
    let from: [number, number] | null = null, drew = -1e9, tick = 0, t0 = performance.now();
    const skip = (e: Event) => {
      // 按手指点下去的时间算，不按轮到它的时间算：手机卡住的时候，连着的三下会被拆散，彩蛋就怎么点都不出来
      const t = e.timeStamp || performance.now(), key = e.type === 'keydown'; if (key && (e as KeyboardEvent).key !== 'Escape') return;
      e.preventDefault(); e.stopPropagation();
      if (key || !e.isTrusted || (e.target as Element).closest?.('.cast-skip')) { buzz('tick'); if (d) d.dataset.skip = ''; shut(); return; }
      if (still) { shut(); hush(); return; } // 关了动效，就是一张画：点一下收走
      if (t - t0 < 200 || t - drew < 350) return; // 松手放招时浏览器补的那一下点击、刚划完抬手的那一下，都不算点
      const { clientX, clientY } = e as MouseEvent; knockOn(clientX, clientY); buzz(knocked.length ? 'tap' : 'tick');
      if (won) return;
      if (t - (knocked.at(-1) ?? -1e9) > GAP) knocked = []; knocked.push(t);
      if (!more) return;
      setPips(knocked.length); clearTimeout(cool); cool = setTimeout(() => { if (!won) setPips(0); }, GAP);
      if (knocked.length < EGG) return;
      // 三下够了：这一场淡出去，彩蛋接着上
      won = true; beatOf = rhythm(knocked); buzz('done'); try { localStorage.setItem(HINT, String(eggs() + 1)); } catch { /* 记不住就多提示几次 */ }
      later(() => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }), 420);
      later(() => { if (mine_()) useMi.getState().cast({ table: x.table, id: x.id, move: x.move, name: x.name, egg: true }); }, 690);
    };
    let cool: ReturnType<typeof setTimeout> | undefined;
    const touch = (e: Event) => {
      e.stopPropagation();
      if (!sig || still || !(e instanceof PointerEvent)) return;
      if (e.type === 'pointerdown') { from = [e.clientX, e.clientY]; drew = -1e9; }
      else if (e.type === 'pointermove' && from) { if (drew < 0 && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 12) return; drew = e.timeStamp; for (const v of e.getCoalescedEvents?.().slice(-4) || [e]) dragOn(v.clientX, v.clientY); if (drew - tick > 170) { tick = drew; buzz('tick'); } }
      else if (e.type !== 'pointermove') from = null;
    };
    for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove'] as const) el.addEventListener(n, touch, { passive: true });
    document.addEventListener('click', skip, true);
    document.addEventListener('keydown', skip, true);
    return () => { stop(); mend?.(); clearTimeout(cool); timers.forEach(clearTimeout); document.removeEventListener('click', skip, true); document.removeEventListener('keydown', skip, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = [...said].length, mark = [...(said.split('·').at(-1)?.trim() || own?.title || said)], hue = (x.move === aura.main && aura.sat !== undefined && [aura.hue, aura.sat]) || [info.hue, info.sat ?? 80];
  return (
    <div ref={box} className={'cast-all' + (go ? ' go' : '')} popover="manual" data-cast={x.move} data-sig={sig || undefined} data-egg={x.egg ? '' : undefined} style={{ ['--ms' as string]: ms + 'ms', ['--h' as string]: hue[0], ['--s' as string]: hue[1] + '%', ['--n' as string]: Math.max(4, n) }} role="status" aria-label={`${name}：${said}`}>
      <canvas ref={cv} aria-hidden="true" />
      {own ? <div className="cast-mark" aria-hidden="true"><strong style={{ ['--len' as string]: mark.length }}>{mark.map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</strong><small>{x.egg && <em>彩蛋</em>}{[...name].slice(0, 8).map((c, i) => <span key={i}>{c}</span>)}</small></div> : <div className="cast-cut" aria-hidden="true">
        <i className="cast-band" />
        {x.table === 'characters' ? <span className="cast-who"><Portrait id={x.id} name={name} size="l" /></span> : row && <span className="cast-who world"><Planet w={row as World} moons={0} /></span>}
        <div className="cast-say"><small>{name}{also ? ' · ' + also : ''}</small><strong>{[...said].map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</strong>{said !== kind && <em>{kind}</em>}</div>
      </div>}
      {x.egg && ASIDE[sig || (rift ? 'rift' : '')] && (([from, to, text]) => <p className="cast-aside" style={{ ['--a' as string]: from, ['--z' as string]: to - from }} aria-hidden="true">{[...text].map((c, i) => <span key={i} style={{ ['--i' as string]: i }}>{c}</span>)}</p>)(ASIDE[sig || 'rift'])}
      <div className="cast-foot">
        {more && <span className="cast-pips" data-n={pips} data-won={pips >= EGG ? '' : undefined} aria-hidden="true"><span>{Array.from({ length: EGG }, (_, i) => <i key={i} data-on={i < pips ? '' : undefined} />)}</span>{pips >= EGG ? <b>彩蛋来了</b> : plainly && <b>连点三下有彩蛋</b>}</span>}
        <button type="button" className="cast-skip">跳过</button>
      </div>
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
  // 改名字：先按「改名字」，再点想改的那一个
  const names = useMi((s) => s.fxNames), nameFx = useMi((s) => s.nameFx), [pen, setPen] = useState(false), [edit, setEdit] = useState<Naming | null>(null);
  const say = (s: Skill) => calledOn(names, id, s);
  const first = now?.skills[0], small = now?.sub[0], big = slot === 'main', lone = !!now && staged(now);
  // TA 自己会的：每一招都摆出来，名字是设定里写的那个；角上那个小的只看样子，同一种不重复
  const own: Skill[] = auto.skills.slice(), had = new Set<MoveId>(own.map((s) => s.move));
  for (const m of [auto.main, ...auto.sub]) if (!had.has(m)) { had.add(m); own.push({ name: CATALOG[m].label, move: m, own: true }); }
  const mine = big ? own : own.filter((s, i) => own.findIndex((o) => o.move === s.move) === i && s.move !== now?.main);
  const isOn = (m: MoveId, name?: string) => (big ? !!first && now!.main === m && (!name || first.name === name || !own.some((s) => s.name === first.name)) : small === m);
  const wear = (m: MoveId, name?: string) => {
    if (!big) return put({ ...w, side: m === auto.sub[0] && now?.main === auto.main && !lone ? undefined : m });
    const same = m === auto.main && (!name || name === auto.skills[0]?.name);
    put({ main: same ? undefined : m, name: same ? undefined : name, side: w.side === m ? undefined : w.side });
  };
  const cell = (m: MoveId, s?: Skill) => {
    const name = s?.name, on = isOn(m, name), said = s ? say(s) : labelOf(names, m);
    const tap = () => { if (!pen) return wear(m, name); buzz('tick'); setEdit({ slot: s ? slotOf(id, s) : anySlot(m), was: s?.name || CATALOG[m].label, now: said, all: !s }); };
    return <button key={m + (name || '')} type="button" role={pen ? undefined : 'radio'} aria-checked={pen ? undefined : on} aria-label={pen ? `给「${said}」改名` : undefined} className={'fxcell' + (on ? ' on' : '') + (pen ? ' pen' : '')} data-move={m} onClick={tap}><Fx on={s?.own && m === auto.main && staged(auto) ? `${table}:${id}` : 'move:' + m} as="cell" /><b>{said}</b>{pen ? <em aria-hidden="true"><Icon name="edit" size={13} /></em> : on && <em aria-hidden="true">{big ? '封面' : '小的'}</em>}</button>;
  };
  const line = (on: boolean, icon: 'spark' | 'close', title: string, note: string, f: () => void) => <button type="button" role="radio" aria-checked={on} className={'dress-row' + (on ? ' on' : '')} onClick={f}><Icon name={icon} size={18} /><span><b>{title}</b><small>{note}</small></span></button>;
  return (
    <>
      <div className="dress-slots" role="tablist" aria-label="换哪个位置的特效">
        <button type="button" role="tab" aria-selected={big} className={big ? 'on' : ''} onClick={() => { buzz('tick'); setSlot('main'); }}><small>封面特效</small><b>{first ? say(first) : '不要'}</b></button>
        <button type="button" role="tab" aria-selected={!big} className={big ? '' : 'on'} disabled={!now} onClick={() => { buzz('tick'); setSlot('side'); }}><small>角上那个小的</small><b>{small ? labelOf(names, small) : '没有'}</b></button>
      </div>
      <div className="dress-bar"><small>{pen ? '点哪个，就给哪个改名' : '点一下就换上'}</small><button type="button" aria-pressed={pen} onClick={() => { buzz('tick'); setPen(!pen); setEdit(null); }}><Icon name={pen ? 'check' : 'edit'} size={14} />{pen ? '改好了' : '改名字'}</button></div>
      <div ref={list} role="radiogroup" aria-label={big ? '封面特效' : '角上那个小的'}>
        {mine.length > 0 && <><h4 className="dress-h">{table === 'worlds' ? '和这个世界最搭' : 'TA 自己的招'}</h4><div className="fxgrid">{mine.map((s) => cell(s.move, big ? s : undefined))}</div></>}
        <div className="dress-top">
          {big ? <>
            {line(!w.main, 'spark', '照着设定来', `「${auto.skills[0] ? say(auto.skills[0]) : labelOf(names, auto.main)}」当封面`, () => put({ side: w.side }))}
            {line(w.main === 'none', 'close', '不要特效', '就这一张素着', () => put({ main: 'none' }))}
          </> : <>
            {line(!w.side, 'spark', '照着设定来', lone ? '兵器自己撑场面，角上空着' : '自己配一个', () => put({ ...w, side: undefined }))}
            {line(w.side === 'none', 'close', '不要小的', '只留封面那一个，更清爽', () => put({ ...w, side: 'none' }))}
          </>}
        </div>
        {late ? GROUPS.map(([g, all]) => { const rest = all.filter((m) => !had.has(m) && (big || m !== now?.main)); return rest.length > 0 && <div key={g}><h4 className="dress-h">{g}</h4><div className="fxgrid">{rest.map((m) => cell(m))}</div></div>; }) : <div className="rest-gap" aria-hidden="true" />}
      </div>
      <div className="dress-foot">{edit ? <Rename key={edit.slot} x={edit} done={(name) => {
        if (name !== undefined && name !== edit.now) { const ok = nameFx(edit.slot, name === edit.was ? null : name); buzz(ok ? 'done' : 'tap'); notify(!ok ? '手机空间不够，没记住' : `以后就叫「${tidyName(name || '') || edit.was}」了`, ok ? 'ok' : 'bad'); }
        setEdit(null);
      }} /> : <><small>只记在这台手机里</small><div className="dress-go">{!!now && onGpu() && !!sigOf(now) && <button type="button" className="dress-egg" onClick={() => first && cast({ table, id, move: first.move, name: first.name, egg: true })}>看彩蛋</button>}<button type="button" className="primary" disabled={!now} onClick={() => first && cast({ table, id, move: big || !small ? first.move : small, name: big || !small ? first.name : CATALOG[small].label })}><Icon name="spark" size={16} />放一招看看</button></div></>}</div>
    </>
  );
}

type Naming = { slot: string; /** 原来的名字 */ was: string; /** 现在叫什么 */ now: string; /** 改的是特效库里的：哪张卡上都跟着变 */ all: boolean };
/** 改名字的那一小条。done()：不改了；done(null)：用回原来的 */
function Rename({ x, done }: { x: Naming; done: (name?: string | null) => void }) {
  const [v, setV] = useState(x.now), box = useRef<HTMLInputElement>(null);
  useEffect(() => { const el = box.current; el?.focus({ preventScroll: true }); el?.select(); }, []);
  return (
    <form className="dress-name" onSubmit={(e) => { e.preventDefault(); done(tidyName(v) || null); }}>
      <small>{x.all ? '特效库里的，哪张卡上都跟着这么叫' : '只改这张卡上的'}{x.now !== x.was && `；原来叫「${x.was}」`}</small>
      <input ref={box} value={v} onChange={(e) => setV(e.target.value)} aria-label={`给「${x.now}」改名`} placeholder={x.was} enterKeyHint="done" autoComplete="off" />
      <small>最多 {NAME_MAX} 个字。中间加个点，放招时的大字就只写点后面那几个</small>
      <div className="dress-go"><button type="button" className="dress-egg" onClick={() => done()}>算了</button>{x.now !== x.was && <button type="button" className="dress-egg" onClick={() => done(null)}>用回原来的</button>}<button type="submit" className="primary"><Icon name="check" size={16} />就叫这个</button></div>
    </form>
  );
}
