// 玩的时候把页面锁住。
// 擦水珠、拎星星、割藤蔓都要用手指划和点，可底下就是一页真的档案：一不小心就点进按钮、翻走一页、把整张面板拽没了。
// 所以分得清清楚楚：锁上的时候，手指只管玩，底下什么都不接；解开的时候，它就是一页普通的档案。
import { buzz } from '../motion/haptic';

export type Latch = { readonly on: boolean; /** 锁上。idle：多少毫秒没碰就自己解开 */ lock(idle?: number): void; open(): void; /** 角上那颗「玩一会儿」亮不亮 */ chip(show: boolean): void; /** 手指还在玩：别解开 */ touch(): void; end(): void };
type Point = { clientX: number; clientY: number; timeStamp: number };
const SVG = (d: string) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LOCK = SVG('<rect x="5" y="10.5" width="14" height="9.5" rx="2.6"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'), HAND = SVG('<path d="M9 12.5V5.8a1.7 1.7 0 0 1 3.4 0v5.4l4.3.9a2.4 2.4 0 0 1 1.9 2.7l-.5 3a3.6 3.6 0 0 1-3.6 3H12a4 4 0 0 1-3-1.4l-3.4-4a1.6 1.6 0 0 1 2.3-2.2L9 14.3"/><path d="M6.4 6.6a4.4 4.4 0 0 1 8.6 0" opacity=".55"/>');
/** 放着不碰，多久自己解开 */
const IDLE = 9000;

export function latch(d: HTMLElement, o: { size(): [number, number]; /** 这一点上有没有能抓的东西：几号 */ grab(e: Point): number | undefined; tell(how: 'down' | 'move' | 'up' | 'off', e: Point, g?: number): void; /** 手指按着 / 松开了 */ held(on: boolean): void; /** 解开了：从这一刻起就是一页普通的档案 */ freed(): void; again(): void }): Latch {
  const box = document.createElement('div'), pad = getComputedStyle(d); box.className = 'play'; box.style.setProperty('--pl', pad.paddingLeft); box.style.setProperty('--pt', pad.paddingTop);
  box.innerHTML = `<div class="play-veil no-turn" aria-hidden="true"></div><div class="play-bar no-turn" role="status"><span>${LOCK}页面锁住了</span><button type="button" class="play-again">再放一招</button><button type="button" class="play-done">玩好了</button></div><button type="button" class="play-chip no-turn" aria-label="锁住页面，玩一会儿">${HAND}<b>玩一会儿</b></button>`;
  const [veil, bar, chip] = [...box.children] as HTMLElement[], offs: (() => void)[] = []; let on = false, idle = IDLE, timer: ReturnType<typeof setTimeout> | undefined, wide: ReturnType<typeof setTimeout> | undefined, id = -1, from: [number, number] = [0, 0];
  const fit = () => { const [w, h] = o.size(); box.style.setProperty('--w', w + 'px'); box.style.setProperty('--h', h + 'px'); }, hear = (e: EventTarget, k: string, f: (e: never) => void, q: AddEventListenerOptions = {}) => { e.addEventListener(k, f as EventListener, q); offs.push(() => e.removeEventListener(k, f as EventListener, q)); };
  const L: Latch = {
    get on() { return on; },
    lock(ms = IDLE) { idle = ms; L.touch(); if (on) return; on = true; fit(); box.dataset.on = ''; d.dataset.lock = ''; getSelection()?.removeAllRanges(); },
    open() { clearTimeout(timer); if (!on) return; on = false; if (id >= 0) { id = -1; o.held(false); } delete box.dataset.on; delete d.dataset.lock; o.freed(); },
    chip(show) { if (show === (box.dataset.chip !== undefined)) return; if (!show) { delete box.dataset.chip; return; } fit(); box.dataset.chip = 'wide'; clearTimeout(wide); wide = setTimeout(() => { if (box.dataset.chip) box.dataset.chip = 'small'; }, 4200); },
    touch() { clearTimeout(timer); timer = setTimeout(() => (id >= 0 ? L.touch() : L.open()), idle); },
    end() { L.open(); clearTimeout(wide); offs.forEach((f) => f()); box.remove(); },
  };
  /* 锁上以后，手指全归它 */
  hear(veil, 'pointerdown', (e: PointerEvent) => { if (!on || id >= 0 || !e.isPrimary) return; id = e.pointerId; from = [e.clientX, e.clientY]; try { veil.setPointerCapture(id); } catch { /* 抓不住就跟着走一段算一段 */ } L.touch(); o.held(true); o.tell('down', e, o.grab(e)); });
  hear(veil, 'pointermove', (e: PointerEvent) => { if (e.pointerId === id) for (const q of e.getCoalescedEvents?.().slice(-3) || [e]) o.tell('move', q.clientX || q.clientY ? q : e); });
  for (const n of ['pointerup', 'pointercancel']) hear(veil, n, (e: PointerEvent) => {
    if (e.pointerId !== id) return; id = -1; o.held(false); L.touch(); o.tell(n === 'pointerup' ? 'up' : 'off', e);
    // 点的地方底下正好是个按钮：晃一晃锁，免得以为按钮坏了
    if (n === 'pointerup' && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 9 && document.elementsFromPoint(e.clientX, e.clientY).some((q) => !box.contains(q) && q.matches('button, a[href], summary'))) bar.animate([0, -5, 5, -3, 3, 0].map((x) => ({ translate: x + 'px 0' })), { duration: 320, composite: 'add' });
  });
  for (const n of ['touchstart', 'touchmove'] as const) hear(veil, n, (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // 不滚、不放大、松手不补点击
  hear(bar.querySelector('.play-done')!, 'click', () => { buzz('tick'); L.open(); });
  hear(bar.querySelector('.play-again')!, 'click', () => { L.open(); o.again(); });
  hear(chip, 'click', () => { buzz('tap'); L.lock(); });
  /* 返回键（外壳替人点「关闭」）、键盘上的退出键：先解锁，档案还开着 */
  hear(d, 'click', (e: MouseEvent) => { if (on && !e.isTrusted && (e.target as HTMLElement).closest?.('.close')) { e.preventDefault(); e.stopImmediatePropagation(); L.open(); } }, { capture: true });
  hear(d, 'cancel', (e: Event) => { if (on && e.target === d) { e.preventDefault(); e.stopImmediatePropagation(); L.open(); } }, { capture: true });
  /* 彩蛋册里点了「去找」 */
  hear(d, 'mi-play', () => L.lock(20000));
  hear(d, 'scroll', () => { if (box.dataset.chip === 'wide') box.dataset.chip = 'small'; }, { passive: true }); hear(window, 'resize', fit);
  d.prepend(box); return L;
}
