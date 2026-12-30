// 余韵在界面这头的那一半：招式退下去以后，在档案里铺一层看得见摸得着的东西，替后台递手指的动静、滚动、手机歪了多少，
// 再照后台说的，让页面上真的那块框跳一下、歪一下、晃一下。
// 不挡手：画布自己不接手指，只有能抓的那几处（水珠、花苞、液态金属……）才接；按钮和图上面一处也不放。
// 真要玩起来就把页面锁住（latch.ts）：大招放完、抓住过一样东西、点了「玩一会儿」，手指就只管玩，点不进按钮，也划不走页面。
import { buzz } from '../motion/haptic';
import { isBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { topModal } from '../motion/modals';
import { useMi } from '../store';
import type { Aura } from './catalog';
import type { Hot, Act } from './gl/stay';
import { casting, onGpu, stayOn, type StayLine } from './live';
import { latch, type Latch } from './latch';
import { rubbedIn } from './rub';
import { prank } from './prank';
import { playful, sigFor } from './sig';

const SOFT = 'cubic-bezier(.3,.1,.3,1)';
/** 让页面上真的那块框动一下。用单独的位移、旋转，不碰它本来的样子 */
function stage() {
  const bent = new Map<HTMLElement, Animation>();
  return {
    play(e: HTMLElement, { how, v, wait = 0, dir = 1 }: Act) {
      if (!e.isConnected) return; const delay = wait * 1000, was = bent.get(e);
      if (how === 'crook') { was?.cancel(); e.style.transformOrigin = dir > 0 ? '4px 6px' : 'calc(100% - 4px) 6px'; bent.set(e, e.animate([{ rotate: '0deg' }, { rotate: `${dir * v * 1.35}deg`, offset: 0.45, easing: SOFT }, { rotate: `${dir * v * 0.86}deg`, offset: 0.7, easing: SOFT }, { rotate: `${dir * v}deg` }], { duration: 620, delay, fill: 'both', easing: 'cubic-bezier(.5,0,.9,.5)' })); return; }
      if (how === 'fix') { const now = getComputedStyle(e).rotate; was?.cancel(); bent.delete(e); const a = parseFloat(now) || 0; e.animate([{ rotate: `${a}deg`, translate: '0 0' }, { rotate: `${-a * 0.22}deg`, translate: '0 3px', offset: 0.3 }, { rotate: `${a * 0.08}deg`, translate: '0 -2px', offset: 0.55 }, { rotate: '0deg', translate: '0 0' }], { duration: 420, easing: 'ease-out' }).finished.then(() => { if (!bent.has(e)) e.style.transformOrigin = ''; }, () => undefined); return; }
      if (how === 'sway') { const k = v * dir, big = Math.min(1, 220 / Math.max(80, e.offsetWidth)); e.animate([0, 1, -0.55, 0.3, -0.14, 0].map((q) => ({ translate: `${k * q * 7}px ${-Math.abs(k * q) * 1.5}px`, rotate: `${k * q * 1.5 * (0.4 + 0.6 * big)}deg` })), { duration: 1250, delay, easing: 'ease-in-out' }); return; }
      /* 螺丝全松了：挂着一个角荡两下，再自己装回去 */
      if (how === 'hang') { was?.cancel(); const o = e.style.transformOrigin; e.style.transformOrigin = '10px 10px'; const a = Math.min(26, 5200 / Math.max(180, e.offsetWidth)); e.animate([0, 1.35, 0.72, 1.16, 0.9, 1.05, 1, 1].map((q, i) => ({ rotate: `${a * q * v}deg`, offset: [0, 0.09, 0.19, 0.29, 0.39, 0.49, 0.6, 0.9][i], easing: i === 0 ? 'cubic-bezier(.5,0,.9,.5)' : i === 7 ? 'cubic-bezier(.3,1.5,.5,1)' : SOFT })).concat({ rotate: '0deg', offset: 1, easing: 'linear' }), { duration: 4300, delay }).finished.then(() => (e.style.transformOrigin = o), () => undefined); return; }
      const y = -v * 8.5; e.animate([{ translate: '0 0', easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${y}px`, offset: 0.26, easing: 'cubic-bezier(.6,0,.9,.4)' }, { translate: '0 0', offset: 0.55, easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${y * 0.26}px`, offset: 0.74, easing: 'cubic-bezier(.6,0,.9,.4)' }, { translate: '0 0' }], { duration: 430, delay });
    },
    clear() { for (const [e, a] of bent) { a.cancel(); e.style.transformOrigin = ''; } bent.clear(); },
  };
}

/** 在这份档案里住下来；返回怎么收走 */
export function haunt(d: HTMLElement, table: string, id: string, aura: Aura): (() => void) | undefined {
  const kind = playful(aura); if (!kind) return undefined;
  let line: StayLine | null = null, box: HTMLElement | null = null, cv: HTMLCanvasElement, gone = false, els: (HTMLElement | null)[] = [], top0 = 0, last = 0, shown = false, resting = false, napping = false, strong = false, tall = 0, wet: [number, number, number][] = [], keep: Latch | null = null, spot: Hot[] = [], mineCast = false;
  const act = stage(), glass = kind === 'glass', offs: (() => void)[] = [], timers = new Set<ReturnType<typeof setTimeout>>(), later = (ms: number, f: () => void) => { const t = setTimeout(() => { timers.delete(t); if (!gone) f(); }, ms); timers.add(t); return t; };
  const on = <K extends keyof HTMLElementEventMap>(e: EventTarget, k: K | string, f: (e: never) => void, o: AddEventListenerOptions = { passive: true }) => { e.addEventListener(k, f as EventListener, o); offs.push(() => e.removeEventListener(k, f as EventListener, o)); };
  const w = () => d.clientWidth, h = () => d.clientHeight;
  /** 拓下眼前这一页交给后台 */
  const press = (soft: boolean) => {
    if (!line || !box) return false; if (!soft) act.clear(); const r = d.getBoundingClientRect(), got = rubbedIn(d, { x: r.left + d.clientLeft, y: r.top + d.clientTop, w: w(), h: h() }, Math.min(1.6, Math.max(1, devicePixelRatio || 1))); if (!got) return false;
    els = got.els; top0 = last = d.scrollTop; tall = d.scrollHeight; if (!glass) box.style.top = top0 + 'px'; line.leaf(got.rub, { soft, strong }); if (!soft) strong = false; return true;
  };
  const free = () => !document.hidden && topModal() === d && !casting() && !useMi.getState().casting && d.isConnected && !d.matches('.closing, .folding');
  /** 海报上的兵器还没画出来：等等它，不然拓下来的那张里就缺了它 */
  const late = () => { const c = d.querySelector('.fx-poster > canvas'); return !!c && getComputedStyle(c).opacity !== '1'; };
  /* ---------- 大招看完，满页都是能玩的：先锁上，手指随便来。自己点了「跳过」的是有正事，不锁；放完已经又动过手的，也不锁 ---------- */
  const ripe = () => { if (!mineCast || !shown || resting) return; mineCast = false; if (d.dataset.skip === undefined) keep?.lock(); delete d.dataset.skip; };
  offs.push(useMi.subscribe((s, was) => { if (!s.casting || was.casting) return; mineCast = topModal() === d; delete d.dataset.skip; /* 刚打开就放招，这一层还没铺：记着，铺好了再锁 */ if (!box) strong = true; }));
  on(d, 'pointerdown', () => { if (mineCast && !useMi.getState().casting && !casting()) mineCast = false; }, { passive: true, capture: true });
  /* ---------- 开场：等那一小招退下去、手也停了 ---------- */
  const t0 = performance.now(), wait = () => { if (performance.now() - t0 < 900 || !free() || isBusy() || !onGpu() || (performance.now() - t0 < 6000 && late()) || d.getAnimations().some((a) => a.playState === 'running')) { if (performance.now() - t0 < 60000) later(130, wait); return; } open(); };
  function open() {
    if (w() < 200 || h() < 260) return; box = document.createElement('div'); box.className = 'stay ' + (glass ? 'on-glass' : 'on-page'); box.setAttribute('aria-hidden', 'true'); cv = document.createElement('canvas'); box.style.setProperty('--w', w() + 'px'); box.style.setProperty('--h', h() + 'px'); if (glass) { const p = getComputedStyle(d); box.style.setProperty('--pt', p.paddingTop); box.style.setProperty('--pl', p.paddingLeft); } box.append(cv);
    line = stayOn(cv, [table, id], aura, { w: w(), h: h(), strong: false }, (m) => {
      if (gone) return;
      if (m.k === 'live') { shown = true; box!.classList.add('up'); if (!resting) keep?.chip(true); ripe(); } else if (m.k === 'hot') { spots(m.L); wet = m.wet; } else if (m.k === 'hum') { buzz(m.how); if (performance.now() - tapped < 500) fun(); } else if (m.k === 'egg') prank(d, sigFor(aura)!, m.slot, { n: m.n, at: [m.x, m.y], halt: (on) => { if (!resting) line?.rest(on); } }); else if (m.k === 'act') for (const a of m.L) { const e = els[a.i]; if (e) act.play(e, a); } else { napping = m.on; box!.dataset.nap = m.on ? '1' : ''; if (m.on) calmDown(); guard(); }
    });
    if (!line) return void (box = null); d.prepend(box); listen(); guard();
    keep = latch(d, { size: () => [w(), h()], grab: (e) => { const [x, y] = at(e); /* 手指粗：离得近的也算抓着 */ return spot.map((q) => [Math.hypot(q[1] - x, q[2] - y) - q[3], q[0]]).filter((q) => q[0] < 16).sort((a, b) => a[0] - b[0])[0]?.[1]; }, tell, held: (on) => { grabbed = on ? box : null; }, freed: () => calmDown(), again: () => d.dispatchEvent(new Event('mi-again')) }); offs.push(() => { keep?.end(); keep = null; });
    if (!press(false)) leave();
  }
  /* ---------- 正玩着吗：刚碰过这层东西的几秒里，手指再上来就还是在玩——横着划不翻页，慢慢拖不滚动，按久了也不选字。
     平时照旧：没玩过它，长按照样能选字、复制；使劲一甩照样能滚。 ---------- */
  const FUN = 4200; let played = -1e9, tapped = -1e9, ease: ReturnType<typeof setTimeout> | undefined;
  const calmDown = () => { played = -1e9; clearTimeout(ease); d.classList.remove('toying'); };
  const fun = () => { played = performance.now(); if (!d.classList.contains('toying')) { d.classList.add('toying'); getSelection()?.removeAllRanges(); } clearTimeout(ease); ease = later(FUN + 1800, calmDown); };
  /** 点了一下空处（点按钮、点图、点折叠条不算，那是在办正事） */ const tap = (t: EventTarget | null) => { if (!(t as HTMLElement)?.closest?.('button, a, summary, img, [role=button], [data-feel]')) tapped = performance.now(); };
  const playing = () => performance.now() - played < FUN;
  offs.push(calmDown);
  /* 拦滚动得先挂好一个“会拦”的耳朵；它睡着、歇着的时候就摘掉，不拖累平时滑页面 */
  let grip = false, guarded = false; const stop = (e: TouchEvent) => { if (grip && e.cancelable) e.preventDefault(); };
  const guard = () => { const want = !!box && !resting && !napping && !gone; if (want === guarded) return; guarded = want; if (want) d.addEventListener('touchmove', stop, { passive: false }); else d.removeEventListener('touchmove', stop); };
  offs.push(() => { d.removeEventListener('touchmove', stop); guarded = false; });
  /* ---------- 能抓的那几处 ---------- */
  const pool: HTMLElement[] = []; let grabbed: HTMLElement | null = null, g0 = [0, 0, 0];
  function spots(L: Hot[]) {
    if (grabbed || !box) return; spot = L; while (pool.length < L.length) { const e = document.createElement('i'); e.className = 'hot no-turn'; pool.push(e); box.append(e); hold(e); }
    pool.forEach((e, i) => { const q = L[i]; e.hidden = !q; if (!q) return; e.dataset.g = String(q[0]); /* 长在屏幕边上的，能抓的地方往里让一让，不然有一半在外头 */ const x = Math.max(q[3] * 0.75, Math.min(w() - q[3] * 0.75, q[1])); e.style.cssText = `left:${x - q[3]}px;top:${q[2] - q[3]}px;width:${q[3] * 2}px;height:${q[3] * 2}px`; });
  }
  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = cv.getBoundingClientRect(), k = r.width ? w() / r.width : 1; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const tell = (how: 'down' | 'move' | 'up' | 'off', e: { clientX: number; clientY: number; timeStamp: number }, g?: number) => { const [x, y] = at(e); line?.poke({ how, x, y, g, at: e.timeStamp }); };
  function hold(e: HTMLElement) {
    e.addEventListener('pointerdown', (p) => { if (!p.isPrimary || resting) return; p.stopPropagation(); fun(); grabbed = e; g0 = [p.clientX, p.clientY, p.timeStamp]; try { e.setPointerCapture(p.pointerId); } catch { /* 抓不住就跟着走一段算一段 */ } tell('down', p, Number(e.dataset.g)); });
    e.addEventListener('pointermove', (p) => { if (grabbed === e) for (const q of p.getCoalescedEvents?.().slice(-3) || [p]) tell('move', q); });
    for (const n of ['pointerup', 'pointercancel'] as const) e.addEventListener(n, (p) => { if (grabbed !== e) return; grabbed = null; fun(); /* 抓着玩过了，下一下多半还是玩：锁上。很快地往上一撩是想翻页面，不算 */ const dx = Math.abs(p.clientX - g0[0]), dy = Math.abs(p.clientY - g0[1]); if (n === 'pointerup' && !(dy > 24 && dy > dx * 1.4 && p.timeStamp - g0[2] < 260)) keep?.lock(); tell(n === 'pointerup' ? 'up' : 'off', p); });
    e.addEventListener('touchstart', (q) => q.stopPropagation(), { passive: true });
  }
  /* ---------- 别处的手指只看不拦：滚动、点按钮都照常 ---------- */
  function listen() {
    /* 横着划本来是翻页。落在水珠、藤蔓上，或者先按住一小会儿再划，就是在玩：翻页那边看见 data-play 就不接 */
    let hold: ReturnType<typeof setTimeout> | undefined, p0: [number, number, number] = [0, 0, 0], far = false, wetly = false, eager = false; const letgo = () => { clearTimeout(hold); if (grip) { fun(); if (far && getSelection()?.isCollapsed !== false) keep?.lock(); } grip = false; setTimeout(() => delete d.dataset.play, 0); };
    on(d, 'pointerdown', (e: PointerEvent) => { if (!e.isPrimary || resting || keep?.on || (e.target as HTMLElement).closest?.('.play')) return; const [x, y] = at(e); p0 = [e.clientX, e.clientY, e.timeStamp]; far = false; clearTimeout(hold); delete d.dataset.play; grip = false; eager = playing(); wetly = eager || wet.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2]); if (wetly) d.dataset.play = ''; hold = later(190, () => { d.dataset.play = ''; grip = true; }); }, { passive: true, capture: true });
    on(d, 'pointermove', (e: PointerEvent) => { if (!e.isPrimary || far || keep?.on || Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) <= 9) return; far = true; clearTimeout(hold); const ms = e.timeStamp - p0[2], dx = Math.abs(e.clientX - p0[0]), dy = Math.abs(e.clientY - p0[1]); /* 手机卡了一下，闹钟先响、手指后到：按手指真正动起来的时刻算 */ if (ms < 190) { grip = eager && !(dy > dx * 1.4 && ms < 90); if (!wetly) delete d.dataset.play; } if (d.dataset.play !== undefined && (grip || dx > dy)) fun(); }, { passive: true, capture: true }); for (const n of ['pointerup', 'pointercancel']) on(window, n, letgo, { passive: true, capture: true }); offs.push(letgo);
    on(d, 'contextmenu', (e: Event) => { if ((keep?.on || d.classList.contains('toying')) && !(e.target as HTMLElement).closest?.('input, textarea')) e.preventDefault(); }, { passive: false });
    const turning = () => d.dataset.paging !== undefined;
    let finger = -1, from = 0; const mine = (t: EventTarget | null) => !!(t as HTMLElement)?.closest?.('.hot, .play, input, textarea, select');
    on(d, 'touchstart', (e: TouchEvent) => { if (resting || finger >= 0 || mine(e.target)) return; const t = e.changedTouches[0]; finger = t.identifier; from = d.scrollTop; tell('down', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    const find = (e: TouchEvent) => [...e.changedTouches].find((t) => t.identifier === finger);
    on(d, 'touchmove', (e: TouchEvent) => { const t = find(e); if (t && turning()) { finger = -1; tell('off', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); } else if (t) tell('move', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    for (const n of ['touchend', 'touchcancel']) on(d, n, (e: TouchEvent) => { const t = find(e); if (!t) return; finger = -1; if (n === 'touchend') tap(e.target); tell(n === 'touchend' && Math.abs(d.scrollTop - from) < 4 ? 'up' : 'off', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    let mouse = false; on(d, 'pointerdown', (e: PointerEvent) => { if (e.pointerType !== 'mouse' || resting || mine(e.target)) return; mouse = true; from = d.scrollTop; tell('down', e); }); on(d, 'pointermove', (e: PointerEvent) => { if (mouse && e.pointerType === 'mouse') { if (turning()) mouse = false; tell(mouse ? 'move' : 'off', e); } }); for (const n of ['pointerup', 'pointercancel']) on(d, n, (e: PointerEvent) => { if (mouse && e.pointerType === 'mouse') { mouse = false; if (n === 'pointerup') tap(e.target); tell(n === 'pointerup' ? 'up' : 'off', e); } });
    /* 滑页面：玻璃上的待在原地，等停下来再重新拓一张；长在页面上的跟着走，走远了就搬过来重新长 */
    let calm: ReturnType<typeof setTimeout> | undefined; const settle = (ms: number) => { clearTimeout(calm); calm = later(ms, () => { if (finger >= 0 || mouse || grabbed || isBusy()) return settle(160); if (!free() || resting) return; const moved = Math.abs(d.scrollTop - top0), grew = Math.abs(d.scrollHeight - tall) > 6; if (glass) { if (moved > 1 || grew || dirty) press(true); dirty = false; } else if (moved > h() * 0.42 || grew) { box!.classList.remove('up'); later(shown ? 240 : 0, () => { if (free() && !resting && press(false)) box!.classList.add('up'); else settle(300); }); dirty = false; } else if (dirty) { dirty = false; const back = d.scrollTop; if (Math.abs(back - top0) < 1) press(true); } }); };
    on(d, 'scroll', () => { const y = d.scrollTop, by = y - last; last = y; line?.roll(y - top0, by); settle(280); });
    /* 图到了、折叠展开了：重新拓一张 */
    let dirty = false; on(d, 'load', () => { dirty = true; settle(700); }, { passive: true, capture: true }); on(d, 'toggle', () => { dirty = true; settle(520); }, { passive: true, capture: true });
    const ro = new ResizeObserver(() => { if (Math.abs(d.scrollHeight - tall) > 6) settle(620); }); for (const e of d.children) if (e !== box) ro.observe(e); offs.push(() => ro.disconnect());
    /* 上头又开了一层、切到后台、正在放招：歇着 */
    const look = () => { const no = !free(); if (no === resting) return; resting = no; line?.rest(no); box!.classList.toggle('away', no); if (no) { calmDown(); keep?.open(); } keep?.chip(!no && shown); guard(); if (!no) ripe(); if (!no && strong) { later(60, () => { if (free()) press(false); }); } }; const watch = setInterval(look, 200); offs.push(() => clearInterval(watch)); on(document, 'visibilitychange', look);
    offs.push(useMi.subscribe((s, was) => { if (s.casting && !was.casting) { strong = true; act.clear(); look(); } if (s.theme !== was.theme || s.motion !== was.motion || s.fxLevel !== was.fxLevel) { if (motionLevel() !== 'full' || s.fxLevel !== 'full') leave(); else { dirty = true; settle(700); } } }));
    /* 水往低处流：手机歪一点，水面就跟着找平；藤蔓那边是歪过去就浇水 */
    if (sigFor(aura) === 'tide' || sigFor(aura) === 'overgrow') { let sent = 0; on(window, 'deviceorientation', (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null || e.timeStamp - sent < 60 || resting) return; sent = e.timeStamp; const q = Math.PI / 180, x = Math.sin(e.gamma * q) * Math.cos(e.beta * q * 0.5), y = Math.max(0.3, Math.sin(Math.min(90, Math.max(0, e.beta)) * q)), l = Math.hypot(x, y); line?.tilt(x / l, y / l); }); }
  }
  function leave() { if (gone) return; gone = true; timers.forEach(clearTimeout); offs.forEach((f) => f()); act.clear(); line?.leave(); const b = box; box = null; if (b) { b.classList.remove('up'); setTimeout(() => b.remove(), 200); } }
  later(700, wait);
  return leave;
}
