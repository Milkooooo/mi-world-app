// 长按拖动排序的手势引擎：不管容器里装的是人物卡、时间线节点还是一行行名字，都用这一套。
// · 按住不动一小会儿卡片“浮起来”；手指先滑动就当普通滚动，不拦。
// · 浮起来的是卡片的替身（放在最顶层，只动 transform），原位留一个虚线框，其余卡片滑开让位。
// · 换位按卡片“排好后的位置”算，不看动画途中的样子，所以不会来回抖。
// · 拖到上下边缘自动滚动；来电、切后台、手势被系统抢走就放回原样。
import { buzz } from '../motion/haptic';
import { flushSync } from 'react-dom';
import { markBusy } from '../motion/busy';
import { letGo } from '../motion/feel';
import { motionLevel } from '../motion/level';

export type SortHooks = {
  /** 现在屏幕上这些卡片的编号，和 container.children 一一对应 */
  ids: () => string[];
  /** 手指移到了新位置：按这个顺序重排界面（引擎随后补让位动画） */
  move: (ids: string[]) => void;
  start: (id: string) => void;
  /** 浮起来的卡片角上挂个小字（一次拖好几个时写“共 5 个”） */
  badge?: (id: string) => string;
  /** 松手；changed：顺序真的变了。cancelled：要放回原样 */
  end: (ids: string[], changed: boolean, cancelled: boolean) => void;
};

/** 卡浮起来的时候，特效那边要跟着动：返回的 move 每挪一下叫一次，end 放下时叫 */
type Lifted = { move: (x: number, y: number) => void; end: () => void };
let lifted: ((ghost: HTMLElement, card: HTMLElement, round: number) => Lifted | null) | null = null;
export const onLift = (f: typeof lifted) => { lifted = f; };

const HOLD = 380, HOLD_HANDLE = 110, SLOP = 9;
type Slot = { l: number; t: number; w: number; h: number };

const scrollerOf = (el: HTMLElement): HTMLElement => {
  for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; }
  return document.scrollingElement as HTMLElement;
};

/** 手指现在该算第几个位置。from：正拖着的卡现在排第几 */
export function slotAt(slots: Slot[], from: number, x: number, y: number): number {
  let to = from;
  // 只有越过对方的中线才换：换完以后对方往回挪，手指不会又落回“该换回去”的那半边
  const past = (s: Slot, forward: boolean) => {
    const sameRow = y >= s.t && y <= s.t + s.h && Math.abs(s.t - slots[from].t) < s.h * 0.5 && Math.abs(s.l - slots[from].l) > 4;
    if (sameRow) return forward ? x > s.l + s.w / 2 : x < s.l + s.w / 2;
    const inColumn = x >= s.l - 12 && x <= s.l + s.w + 12;
    return inColumn && (forward ? y > s.t + s.h / 2 : y < s.t + s.h / 2);
  };
  for (let i = from + 1; i < slots.length; i++) if (past(slots[i], true)) to = i;
  if (to !== from) return to;
  for (let i = from - 1; i >= 0; i--) if (past(slots[i], false)) to = i;
  return to;
}

/** 刚换过位的地方，和在那附近待过的位置 */
export type Trail = { x: number; y: number; been: Set<number> };
/**
 * 决定要不要换位。卡片高低不一时，换完位别的卡会跟着错开，手指没动也可能又落进“该换回去”的范围，
 * 所以：手指没挪开一小段之前，待过的位置不再回去。
 */
export function nextSlot(slots: Slot[], from: number, x: number, y: number, trail: Trail | null): { to: number; trail: Trail | null } {
  const to = slotAt(slots, from, x, y);
  if (to === from) return { to, trail };
  const near = trail && Math.hypot(x - trail.x, y - trail.y) < 22 ? trail : { x, y, been: new Set<number>() };
  if (near.been.has(to)) return { to: from, trail: near };
  near.been.add(from);
  return { to, trail: near };
}

/** 一次挪好几个：以手里拖着的那个（lead）落的位置为准，其余选中的跟过来排在一起；base：它们原来的先后 */
export function gather(order: string[], lead: string, picked: Set<string>, base: string[]): string[] {
  if (!picked.has(lead) || picked.size < 2) return order;
  const at = order.slice(0, order.indexOf(lead)).filter((id) => !picked.has(id)).length;
  const rest = order.filter((id) => !picked.has(id)), here = new Set(order);
  return [...rest.slice(0, at), ...base.filter((id) => picked.has(id) && here.has(id)), ...rest.slice(at)];
}
/** 选中的一起挪到最前 / 最后，各自的先后不变 */
export function moveAll(order: string[], picked: Set<string>, where: 'top' | 'end'): string[] {
  const mine = order.filter((id) => picked.has(id)), rest = order.filter((id) => !picked.has(id));
  return where === 'top' ? [...mine, ...rest] : [...rest, ...mine];
}

export function attachSort(box: HTMLElement, hooks: SortHooks): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let press: { x: number; y: number; id: number; el: HTMLElement; handle: boolean } | null = null;
  let live: { id: string; first: string[]; ghost: HTMLElement; dx: number; dy: number; slots: Slot[]; scroller: HTMLElement; raf: number; x: number; y: number; lean: number; px: number; trail: Trail | null; fx?: Lifted | null } | null = null;
  let quietUntil = 0;

  const kids = () => [...box.children] as HTMLElement[];
  const held = () => kids()[hooks.ids().indexOf(live!.id)];

  /** 卡片排好后的位置（按内容坐标，不含让位动画的偏移）。屏幕外的卡片高度会变，所以每次用之前现量 */
  const measure = (): Slot[] => {
    const els = kids(), g = live!, base = els[0]?.offsetParent as HTMLElement | null;
    const r = (base || document.body).getBoundingClientRect();
    const left = r.left + (base?.clientLeft || 0) - (base === box ? box.scrollLeft : 0), top = r.top + (base?.clientTop || 0) + (base === g.scroller ? 0 : g.scroller.scrollTop);
    return hooks.ids().map((_, i) => ({ l: left + els[i].offsetLeft, t: top + els[i].offsetTop, w: els[i].offsetWidth, h: els[i].offsetHeight }));
  };

  function lift() {
    const p = press!;
    const i = kids().indexOf(p.el), id = hooks.ids()[i];
    if (i < 0 || id === undefined) return;
    letGo(p.el);
    for (const el of box.querySelectorAll<HTMLElement>('.turned')) letGo(el);
    const r = p.el.getBoundingClientRect(), w = p.el.offsetWidth, h = p.el.offsetHeight;
    const ghost = document.createElement('div');
    ghost.className = 'sort-ghost';
    ghost.setAttribute('popover', 'manual');
    ghost.setAttribute('aria-hidden', 'true');
    const copy = p.el.cloneNode(true) as HTMLElement;
    for (const x of [copy, ...copy.querySelectorAll<HTMLElement>('[id]')]) x.removeAttribute('id');
    copy.style.transform = 'none';
    copy.querySelector('.card-back')?.remove();
    copy.querySelector(':scope > .fx')?.remove(); // 画布搬不过来，另给它一圈
    ghost.append(copy);
    const badge = hooks.badge?.(id);
    if (badge) ghost.dataset.badge = badge;
    ghost.style.width = w + 'px';
    ghost.style.height = h + 'px';
    document.body.append(ghost);
    try { ghost.showPopover(); } catch { /* 太老的浏览器：普通浮层也能用 */ }
    live = { id, first: hooks.ids().slice(), ghost, dx: p.x - (r.left + r.width / 2 - w / 2), dy: p.y - (r.top + r.height / 2 - h / 2), slots: [], scroller: scrollerOf(box), raf: 0, x: p.x, y: p.y, lean: 0, px: p.x, trail: null };
    live.slots = measure();
    p.el.classList.add('sort-hole');
    box.classList.add('sorting');
    try { box.setPointerCapture(p.id); } catch { /* 抓不住也能用，手指别出容器就行 */ }
    buzz('thud');
    hooks.start(id);
    live.fx = lifted?.(ghost, p.el, parseFloat(getComputedStyle(p.el).borderTopLeftRadius) || 16);
    place();
    live.raf = requestAnimationFrame(edge);
  }

  function place() {
    const g = live!;
    g.ghost.style.transform = `translate3d(${g.x - g.dx}px, ${g.y - g.dy}px, 0) scale(1.03)`;
    g.fx?.move(g.x - g.dx, g.y - g.dy);
    markBusy(250);
  }

  function track() {
    const g = live!, ids = hooks.ids(), from = ids.indexOf(g.id);
    if (from < 0) return;
    g.slots = measure();
    const { to, trail } = nextSlot(g.slots, from, g.x, g.y + g.scroller.scrollTop, g.trail);
    g.trail = trail;
    if (to === from) return;
    const next = ids.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    const seen = new Map(ids.map((id, i) => [id, kids()[i].getBoundingClientRect()]));
    buzz('tick');
    held().classList.remove('sort-hole');
    flushSync(() => hooks.move(next));
    held().classList.add('sort-hole');
    const els = kids(), h = innerHeight;
    for (const el of els) for (const a of el.getAnimations()) if (a.id === 'sort') a.cancel();
    g.slots = measure();
    if (motionLevel() === 'off') return;
    next.forEach((id, i) => {
      if (id === g.id) return;
      const was = seen.get(id)!, now = g.slots[i], y = now.t - g.scroller.scrollTop;
      if ((was.bottom < 0 && y + now.h < 0) || (was.top > h && y > h)) return;
      const dx = was.left - now.l, dy = was.top - y;
      if (Math.abs(dx) + Math.abs(dy) > 1) els[i].animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 210, easing: 'cubic-bezier(.2,.8,.2,1)', id: 'sort' });
    });
  }

  /** 拖到顶上、底下的边缘：越靠边滚得越快 */
  function edge() {
    if (!live) return;
    const g = live;
    // 左右甩着走时卡片跟着歪一点，停下就正回来
    if (motionLevel() === 'full') {
      const lean = g.lean * 0.86 + Math.max(-9, Math.min(9, (live.x - g.px) * 0.9)) * 0.14;
      g.px = g.x;
      if (Math.abs(lean - g.lean) > 0.02) { g.lean = lean; (g.ghost.firstElementChild as HTMLElement).style.transform = `rotate(${lean.toFixed(2)}deg)`; }
    }
    const page = g.scroller.classList.contains('page'), r = g.scroller.getBoundingClientRect();
    const top = r.top + (page ? 118 : 70), bottom = Math.min(r.bottom, innerHeight) - (page ? 130 : 60);
    const v = g.y < top ? -Math.min(16, (top - g.y) / 6) : g.y > bottom ? Math.min(16, (g.y - bottom) / 6) : 0;
    if (v) { const was = g.scroller.scrollTop; g.scroller.scrollTop += v; if (g.scroller.scrollTop !== was) track(); }
    // 横着一排的（时间线胶片）：拖到左右边上，往那边滚
    if (live && box.scrollWidth > box.clientWidth + 4) {
      const b = box.getBoundingClientRect(), side = g.x < b.left + 46 ? -(b.left + 46 - g.x) / 5 : g.x > b.right - 46 ? (g.x - b.right + 46) / 5 : 0;
      if (side) { const was = box.scrollLeft; box.scrollLeft += Math.max(-11, Math.min(11, side)); if (box.scrollLeft !== was) track(); }
    }
    if (live) live.raf = requestAnimationFrame(edge);
  }

  function drop(cancelled: boolean) {
    clearTimeout(timer);
    const p = press;
    press = null;
    if (!live) return;
    const g = live, ids = hooks.ids(), el = held();
    live = null;
    cancelAnimationFrame(g.raf);
    try { if (p) box.releasePointerCapture(p.id); } catch { /* 已经放开了 */ }
    quietUntil = performance.now() + 160;
    buzz('tap');
    box.classList.remove('sorting');
    const done = () => { el?.classList.remove('sort-hole'); g.fx?.end(); g.ghost.remove(); };
    const r = el?.getBoundingClientRect();
    if (r && motionLevel() !== 'off') g.ghost.animate([{ transform: g.ghost.style.transform }, { transform: `translate3d(${r.left}px, ${r.top}px, 0) scale(1)` }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).finished.then(done, done);
    else done();
    hooks.end(cancelled ? g.first : ids, !cancelled && ids.join() !== g.first.join(), cancelled);
  }

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || live) return;
    const t = e.target as HTMLElement, handle = t.closest('[data-sort-handle]');
    if (!handle && t.closest('button, a, input, textarea, select, summary')) return;
    const el = kids().find((x) => x.contains(t));
    if (!el || kids().indexOf(el) >= hooks.ids().length || hooks.ids().length < 2) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, el, handle: !!handle };
    clearTimeout(timer);
    timer = setTimeout(lift, handle ? HOLD_HANDLE : HOLD);
  };
  const move = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    if (!live) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) <= (press.handle ? 3 : SLOP)) return;
      clearTimeout(timer);
      if (press.handle) lift(); else press = null; // 按着 ☰ 就是要拖；按着卡片先滑动，是想翻页
      if (!live) return;
    }
    live.x = e.clientX; live.y = e.clientY;
    place();
    track();
  };
  const up = (e: PointerEvent) => { if (press && e.pointerId === press.id) drop(false); };
  const cancel = (e: PointerEvent) => { if (press && e.pointerId === press.id) drop(true); };
  const abort = () => drop(true);
  // 已经浮起来以后，手指移动不能再变成滚动。这个监听必须一开始就挂好，浏览器只在手指落下那一刻认它
  const hold = (e: TouchEvent) => { if (live && e.cancelable) e.preventDefault(); };
  // 松手那一下不算点卡片；长按也别弹系统的“复制 / 全选”
  const click = (e: MouseEvent) => { if (performance.now() < quietUntil) { e.preventDefault(); e.stopPropagation(); } };
  const menu = (e: Event) => { if (press || live || performance.now() < quietUntil) e.preventDefault(); };
  const key = (e: KeyboardEvent) => { if (live && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); drop(true); } };

  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', cancel);
  box.addEventListener('touchmove', hold, { passive: false });
  box.addEventListener('click', click, true);
  box.addEventListener('contextmenu', menu);
  window.addEventListener('blur', abort);
  document.addEventListener('visibilitychange', abort);
  document.addEventListener('keydown', key, true);
  return () => {
    drop(true);
    box.removeEventListener('pointerdown', down);
    box.removeEventListener('pointermove', move);
    box.removeEventListener('pointerup', up);
    box.removeEventListener('pointercancel', cancel);
    box.removeEventListener('touchmove', hold);
    box.removeEventListener('click', click, true);
    box.removeEventListener('contextmenu', menu);
    window.removeEventListener('blur', abort);
    document.removeEventListener('visibilitychange', abort);
    document.removeEventListener('keydown', key, true);
  };
}
