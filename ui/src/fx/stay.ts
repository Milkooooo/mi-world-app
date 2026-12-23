// 余韵在界面这头的那一半：招式退下去以后，在档案里铺一层看得见摸得着的东西，替后台递手指的动静、滚动、手机歪了多少，
// 再照后台说的，让页面上真的那块框跳一下、歪一下、晃一下。
// 不挡手：画布自己不接手指，只有能抓的那几处（水珠、花苞、液态金属……）才接；按钮和图上面一处也不放。
import { buzz } from '../motion/haptic';
import { isBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { topModal } from '../motion/modals';
import { useMi } from '../store';
import type { Aura } from './catalog';
import type { Hot, Act } from './gl/stay';
import { casting, onGpu, stayOn, type StayLine } from './live';
import { rubbedIn } from './rub';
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
      const y = -v * 8.5; e.animate([{ translate: '0 0', easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${y}px`, offset: 0.26, easing: 'cubic-bezier(.6,0,.9,.4)' }, { translate: '0 0', offset: 0.55, easing: 'cubic-bezier(.2,.7,.4,1)' }, { translate: `0 ${y * 0.26}px`, offset: 0.74, easing: 'cubic-bezier(.6,0,.9,.4)' }, { translate: '0 0' }], { duration: 430, delay });
    },
    clear() { for (const [e, a] of bent) { a.cancel(); e.style.transformOrigin = ''; } bent.clear(); },
  };
}

/** 在这份档案里住下来；返回怎么收走 */
export function haunt(d: HTMLElement, table: string, id: string, aura: Aura): (() => void) | undefined {
  const kind = playful(aura); if (!kind) return undefined;
  let line: StayLine | null = null, box: HTMLElement | null = null, cv: HTMLCanvasElement, gone = false, els: (HTMLElement | null)[] = [], top0 = 0, last = 0, shown = false, resting = false, strong = false, tall = 0, wet: [number, number, number][] = [];
  const act = stage(), glass = kind === 'glass', offs: (() => void)[] = [], timers = new Set<ReturnType<typeof setTimeout>>(), later = (ms: number, f: () => void) => { const t = setTimeout(() => { timers.delete(t); if (!gone) f(); }, ms); timers.add(t); return t; };
  const on = <K extends keyof HTMLElementEventMap>(e: EventTarget, k: K | string, f: (e: never) => void, o: AddEventListenerOptions = { passive: true }) => { e.addEventListener(k, f as EventListener, o); offs.push(() => e.removeEventListener(k, f as EventListener, o)); };
  const w = () => d.clientWidth, h = () => d.clientHeight;
  /** 拓下眼前这一页交给后台 */
  const press = (soft: boolean) => {
    if (!line || !box) return false; if (!soft) act.clear(); const r = d.getBoundingClientRect(), got = rubbedIn(d, { x: r.left + d.clientLeft, y: r.top + d.clientTop, w: w(), h: h() }); if (!got) return false;
    els = got.els; top0 = last = d.scrollTop; tall = d.scrollHeight; if (!glass) box.style.top = top0 + 'px'; line.leaf(got.rub, { soft, strong }); if (!soft) strong = false; return true;
  };
  const free = () => !document.hidden && topModal() === d && !casting() && !useMi.getState().casting && d.isConnected && !d.matches('.closing, .folding');
  /** 海报上的兵器还没画出来：等等它，不然拓下来的那张里就缺了它 */
  const late = () => { const c = d.querySelector('.fx-poster > canvas'); return !!c && getComputedStyle(c).opacity !== '1'; };
  /* ---------- 开场：等那一小招退下去、手也停了 ---------- */
  const t0 = performance.now(), wait = () => { if (performance.now() - t0 < 900 || !free() || isBusy() || !onGpu() || (performance.now() - t0 < 6000 && late()) || d.getAnimations().some((a) => a.playState === 'running')) { if (performance.now() - t0 < 60000) later(130, wait); return; } open(); };
  function open() {
    if (w() < 200 || h() < 260) return; box = document.createElement('div'); box.className = 'stay ' + (glass ? 'on-glass' : 'on-page'); box.setAttribute('aria-hidden', 'true'); cv = document.createElement('canvas'); box.style.setProperty('--w', w() + 'px'); box.style.setProperty('--h', h() + 'px'); if (glass) { const p = getComputedStyle(d); box.style.setProperty('--pt', p.paddingTop); box.style.setProperty('--pl', p.paddingLeft); } box.append(cv);
    line = stayOn(cv, [table, id], aura, { w: w(), h: h(), strong: false }, (m) => {
      if (gone) return;
      if (m.k === 'live') { shown = true; box!.classList.add('up'); } else if (m.k === 'hot') { spots(m.L); wet = m.wet; } else if (m.k === 'hum') buzz(m.how); else if (m.k === 'act') for (const a of m.L) { const e = els[a.i]; if (e) act.play(e, a); } else box!.dataset.nap = m.on ? '1' : '';
    });
    if (!line) return void (box = null); d.prepend(box); listen(); if (!press(false)) leave();
  }
  /* ---------- 能抓的那几处 ---------- */
  const pool: HTMLElement[] = []; let grabbed: HTMLElement | null = null;
  function spots(L: Hot[]) {
    if (grabbed || !box) return; while (pool.length < L.length) { const e = document.createElement('i'); e.className = 'hot no-turn'; pool.push(e); box.append(e); hold(e); }
    pool.forEach((e, i) => { const q = L[i]; e.hidden = !q; if (!q) return; e.dataset.g = String(q[0]); /* 长在屏幕边上的，能抓的地方往里让一让，不然有一半在外头 */ const x = Math.max(q[3] * 0.75, Math.min(w() - q[3] * 0.75, q[1])); e.style.cssText = `left:${x - q[3]}px;top:${q[2] - q[3]}px;width:${q[3] * 2}px;height:${q[3] * 2}px`; });
  }
  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = cv.getBoundingClientRect(), k = r.width ? w() / r.width : 1; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const tell = (how: 'down' | 'move' | 'up' | 'off', e: { clientX: number; clientY: number; timeStamp: number }, g?: number) => { const [x, y] = at(e); line?.poke({ how, x, y, g, at: e.timeStamp }); };
  function hold(e: HTMLElement) {
    e.addEventListener('pointerdown', (p) => { if (!p.isPrimary || resting) return; p.stopPropagation(); grabbed = e; try { e.setPointerCapture(p.pointerId); } catch { /* 抓不住就跟着走一段算一段 */ } tell('down', p, Number(e.dataset.g)); });
    e.addEventListener('pointermove', (p) => { if (grabbed === e) for (const q of p.getCoalescedEvents?.().slice(-3) || [p]) tell('move', q); });
    for (const n of ['pointerup', 'pointercancel'] as const) e.addEventListener(n, (p) => { if (grabbed !== e) return; grabbed = null; tell(n === 'pointerup' ? 'up' : 'off', p); });
    e.addEventListener('touchstart', (q) => q.stopPropagation(), { passive: true });
  }
  /* ---------- 别处的手指只看不拦：滚动、点按钮都照常 ---------- */
  function listen() {
    /* 横着划本来是翻页。落在水珠、藤蔓上，或者先按住一小会儿再划，就是在玩：翻页那边看见 data-play 就不接 */
    let hold: ReturnType<typeof setTimeout> | undefined, p0: [number, number, number] = [0, 0, 0], far = false; const letgo = () => { clearTimeout(hold); setTimeout(() => delete d.dataset.play, 0); };
    on(d, 'pointerdown', (e: PointerEvent) => { if (!e.isPrimary || resting) return; const [x, y] = at(e); p0 = [e.clientX, e.clientY, e.timeStamp]; far = false; clearTimeout(hold); delete d.dataset.play; if (wet.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2])) { d.dataset.play = ''; far = true; } else hold = later(190, () => { d.dataset.play = ''; }); }, { passive: true, capture: true });
    on(d, 'pointermove', (e: PointerEvent) => { if (!e.isPrimary || far || Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) <= 9) return; far = true; clearTimeout(hold); /* 手机卡了一下，闹钟先响、手指后到：按手指真正动起来的时刻算 */ if (e.timeStamp - p0[2] < 190) delete d.dataset.play; }, { passive: true, capture: true }); for (const n of ['pointerup', 'pointercancel']) on(window, n, letgo, { passive: true, capture: true }); offs.push(letgo);
    const turning = () => d.dataset.paging !== undefined;
    let finger = -1, from = 0; const mine = (t: EventTarget | null) => !!(t as HTMLElement)?.closest?.('.hot, input, textarea, select');
    on(d, 'touchstart', (e: TouchEvent) => { if (resting || finger >= 0 || mine(e.target)) return; const t = e.changedTouches[0]; finger = t.identifier; from = d.scrollTop; tell('down', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    const find = (e: TouchEvent) => [...e.changedTouches].find((t) => t.identifier === finger);
    on(d, 'touchmove', (e: TouchEvent) => { const t = find(e); if (t && turning()) { finger = -1; tell('off', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); } else if (t) tell('move', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    for (const n of ['touchend', 'touchcancel']) on(d, n, (e: TouchEvent) => { const t = find(e); if (!t) return; finger = -1; tell(n === 'touchend' && Math.abs(d.scrollTop - from) < 4 ? 'up' : 'off', { clientX: t.clientX, clientY: t.clientY, timeStamp: e.timeStamp }); });
    let mouse = false; on(d, 'pointerdown', (e: PointerEvent) => { if (e.pointerType !== 'mouse' || resting || mine(e.target)) return; mouse = true; from = d.scrollTop; tell('down', e); }); on(d, 'pointermove', (e: PointerEvent) => { if (mouse && e.pointerType === 'mouse') { if (turning()) mouse = false; tell(mouse ? 'move' : 'off', e); } }); for (const n of ['pointerup', 'pointercancel']) on(d, n, (e: PointerEvent) => { if (mouse && e.pointerType === 'mouse') { mouse = false; tell(n === 'pointerup' ? 'up' : 'off', e); } });
    /* 滑页面：玻璃上的待在原地，等停下来再重新拓一张；长在页面上的跟着走，走远了就搬过来重新长 */
    let calm: ReturnType<typeof setTimeout> | undefined; const settle = (ms: number) => { clearTimeout(calm); calm = later(ms, () => { if (finger >= 0 || mouse || grabbed || isBusy()) return settle(160); if (!free() || resting) return; const moved = Math.abs(d.scrollTop - top0), grew = Math.abs(d.scrollHeight - tall) > 6; if (glass) { if (moved > 1 || grew || dirty) press(true); dirty = false; } else if (moved > h() * 0.42 || grew) { box!.classList.remove('up'); later(shown ? 240 : 0, () => { if (free() && !resting && press(false)) box!.classList.add('up'); else settle(300); }); dirty = false; } else if (dirty) { dirty = false; const back = d.scrollTop; if (Math.abs(back - top0) < 1) press(true); } }); };
    on(d, 'scroll', () => { const y = d.scrollTop, by = y - last; last = y; line?.roll(y - top0, by); settle(280); });
    /* 图到了、折叠展开了：重新拓一张 */
    let dirty = false; on(d, 'load', () => { dirty = true; settle(700); }, { passive: true, capture: true }); on(d, 'toggle', () => { dirty = true; settle(520); }, { passive: true, capture: true });
    const ro = new ResizeObserver(() => { if (Math.abs(d.scrollHeight - tall) > 6) settle(620); }); for (const e of d.children) if (e !== box) ro.observe(e); offs.push(() => ro.disconnect());
    /* 上头又开了一层、切到后台、正在放招：歇着 */
    const look = () => { const no = !free(); if (no === resting) return; resting = no; line?.rest(no); box!.classList.toggle('away', no); if (!no && strong) { later(60, () => { if (free()) press(false); }); } }; const watch = setInterval(look, 200); offs.push(() => clearInterval(watch)); on(document, 'visibilitychange', look);
    offs.push(useMi.subscribe((s, was) => { if (s.casting && !was.casting) { strong = true; act.clear(); look(); } if (s.theme !== was.theme || s.motion !== was.motion || s.fxLevel !== was.fxLevel) { if (motionLevel() !== 'full' || s.fxLevel !== 'full') leave(); else { dirty = true; settle(700); } } }));
    /* 水往低处流：手机歪一点，水面就跟着找平 */
    if (sigFor(aura) === 'tide') { let sent = 0; on(window, 'deviceorientation', (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null || e.timeStamp - sent < 60 || resting) return; sent = e.timeStamp; const q = Math.PI / 180, x = Math.sin(e.gamma * q) * Math.cos(e.beta * q * 0.5), y = Math.max(0.3, Math.sin(Math.min(90, Math.max(0, e.beta)) * q)), l = Math.hypot(x, y); line?.tilt(x / l, y / l); }); }
  }
  function leave() { if (gone) return; gone = true; timers.forEach(clearTimeout); offs.forEach((f) => f()); act.clear(); line?.leave(); const b = box; box = null; if (b) { b.classList.remove('up'); setTimeout(() => b.remove(), 200); } }
  later(700, wait);
  return leave;
}
