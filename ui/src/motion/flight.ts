// 打开卡片时的转场：卡片上的头像、星球不是凭空出现在档案里，而是从原来的地方飞过去。
// 飞的是替身，放在最顶层（弹层上面），只动 transform；落地后替身拿掉，露出档案里真正的那个。
// 不管从哪儿点开（卡片、标签、搜索结果、收藏）都不用另外接线：这里自己记着最后一次点在了什么东西上。
import { burstAt } from './burst';
import { markBusy } from './busy';
import { moving } from './level';

type Part = { node: HTMLElement; r: DOMRect; w: number };
let mark: { el: HTMLElement; parts: Part[]; x: number; y: number; at: number } | null = null;

const PIECE = '.face, .mono, .planet, .postmark';
function remember(e: MouseEvent) {
  const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-feel], .rrow, .rchip, .hit, .card, .fly-from, button');
  if (!el || !moving()) { mark = null; return; }
  const parts = [...el.querySelectorAll<HTMLElement>(PIECE)].filter((n) => !n.closest('.card-back') && !n.parentElement!.closest(PIECE)).slice(0, 4)
    .map((n) => ({ node: n.cloneNode(true) as HTMLElement, r: n.getBoundingClientRect(), w: n.offsetWidth })).filter((p) => p.r.width > 4 && p.r.bottom > 0 && p.r.top < innerHeight);
  mark = { el, parts, x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2, at: performance.now() };
}
if (typeof document !== 'undefined') document.addEventListener('click', remember, true);

/** 刚刚那一下点在哪张卡上（只认半秒以内的） */
export const lastTap = () => (mark && performance.now() - mark.at < 600 ? mark : null);

export function layer(): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'flight';
  d.setAttribute('popover', 'manual');
  d.setAttribute('aria-hidden', 'true');
  document.body.append(d);
  try { d.showPopover(); } catch { /* 老浏览器：普通浮层 */ }
  return d;
}

/** 弹层进场动画播完后的样子里，这个元素在哪 */
export function finalRect(d: HTMLElement, el: Element): DOMRect {
  const was = d.style.animation;
  d.style.animation = 'none';
  const r = el.getBoundingClientRect();
  d.style.animation = was;
  return r;
}

type How = { spin: number; arc: number; ms: number; after?: (el: HTMLElement) => void };
function fly(p: Part, to: HTMLElement, r: DOMRect, o: How, i: number) {
  const box = layer(), wrap = document.createElement('div'), back = document.createElement('i');
  wrap.className = 'fly-card';
  wrap.style.cssText = `left:${p.r.left}px;top:${p.r.top}px;width:${p.r.width}px;height:${p.r.height}px`;
  p.node.style.cssText += ';position:absolute;inset:0;width:100%;height:100%;margin:0';
  wrap.append(p.node);
  if (o.spin) { back.className = 'fly-back'; wrap.append(back); }
  box.append(wrap);
  to.classList.add('landing');
  const dx = r.left + r.width / 2 - (p.r.left + p.r.width / 2), dy = r.top + r.height / 2 - (p.r.top + p.r.height / 2);
  const sx = r.width / p.r.width, sy = r.height / p.r.height, side = dx < 0 ? 1 : -1;
  const at = (k: number, lift: number, grow: number) => `translate3d(${dx * k}px, ${dy * k - lift}px, 0) scale(${(1 + (sx - 1) * k) * grow}, ${(1 + (sy - 1) * k) * grow}) rotateY(${o.spin * k}deg) rotate(${side * lift * 0.12}deg)`;
  const run = wrap.animate([{ transform: at(0, 0, 1) }, { transform: at(0.45, o.arc, 1.16), offset: 0.45 }, { transform: at(1, 0, 1) }], { duration: o.ms, delay: i * 50, easing: 'cubic-bezier(.35, .05, .2, 1)', fill: 'both' });
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    to.classList.remove('landing');
    box.remove();
    if (!to.isConnected) return;
    to.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(.97)', offset: 0.55 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    o.after?.(to);
  };
  run.finished.then(land, land);
  setTimeout(land, o.ms + 500); // 切到后台时动画会停，别让头像一直藏着
}

const HOW: Record<string, How> = {
  characters: { spin: 360, arc: 46, ms: 560, after: (el) => burstAt(el, { bits: ['spark', 'dot'], hue: 272, n: 9, power: 130, size: 5 }) },
  relationships: { spin: 0, arc: 34, ms: 500 },
  worlds: { spin: 0, arc: 20, ms: 620 },
};
const ENTER: Record<string, string> = { worlds: 'portal', timeline_events: 'unfold' };

/**
 * 档案弹层刚打开（或在里面又点进一层）时调用。
 * first：弹层是刚打开的，可以换一种进场方式；否则只飞头像。
 */
export function arrive(d: HTMLDialogElement, table: string, first: boolean) {
  const m = lastTap();
  mark = null;
  if (first) delete d.dataset.enter; else d.dataset.enter = 'stay'; // 往里走一层：面板不用再滑一遍
  if (!m || !moving()) return;
  if (first && ENTER[table]) {
    const r = finalRect(d, d);
    d.dataset.enter = ENTER[table];
    d.style.setProperty('--px', `${m.x - r.left}px`);
    d.style.setProperty('--py', `${m.y - r.top}px`);
  }
  const how = HOW[table], spots = how ? [...d.querySelectorAll<HTMLElement>('[data-land]')] : [];
  if (!how || !spots.length || !m.parts.length) return;
  markBusy(how.ms + 120);
  spots.forEach((el, i) => { const p = m.parts[i]; if (p) fly(p, el, finalRect(d, el), how, i); });
}

/** 关掉档案后，原来那张卡亮一下：刚才看的是它 */
/** bring：在档案里翻到了别人才合上，列表也跟着走到那张卡跟前 */
export function glowBack(table: string, id: string, bring = false) {
  const el = document.querySelector<HTMLElement>(`.page.active [data-flip="${table}:${CSS.escape(id)}"], .page.active [data-table="${table}"][data-id="${CSS.escape(id)}"]`);
  if (bring && el) { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: 'center', behavior: 'instant' }); }
  if (!moving()) return;
  const r = el?.getBoundingClientRect();
  if (!el || !r || r.bottom < 60 || r.top > innerHeight - 60) return;
  el.classList.remove('came-back');
  void el.offsetWidth;
  el.classList.add('came-back');
  setTimeout(() => el.classList.remove('came-back'), 1000);
}

/** 书：封面飞到屏幕中间放大，从左边书脊翻开，露出项目主页 */
export function openBook(card: HTMLElement | null) {
  const cover = card?.querySelector<HTMLElement>('.book-cover');
  if (!card || !cover || !moving()) return;
  const r = card.getBoundingClientRect(), box = layer(), book = document.createElement('div'), leaf = document.createElement('i'), copy = cover.cloneNode(true) as HTMLElement;
  box.classList.add('book-flight');
  book.className = 'project-card fly-book';
  book.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--project-hue:${card.style.getPropertyValue('--project-hue')}`;
  leaf.className = 'fly-leaf';
  copy.style.cssText += ';position:absolute;inset:0;margin:0';
  book.append(leaf, copy);
  box.append(book);
  const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.02, dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
  const ms = 640;
  markBusy(ms + 100);
  book.animate([{ transform: 'none' }, { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})`, offset: 0.62, easing: 'linear' }, { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${s})` }], { duration: ms, easing: 'cubic-bezier(.3, .1, .2, 1)', fill: 'both' });
  copy.animate([{ transform: 'rotateY(-14deg)' }, { transform: 'rotateY(-34deg)', offset: 0.35 }, { transform: 'rotateY(-112deg)' }], { duration: ms, easing: 'cubic-bezier(.45, .05, .4, 1)', fill: 'both' });
  leaf.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: ms, fill: 'both' });
  const end = () => box.remove();
  box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.84 }, { opacity: 0 }], { duration: ms, fill: 'both' }).finished.then(end, end);
  setTimeout(end, ms + 400);
}

/** 照片从小图放大飞进大图；from：小图，to：大图所在的框 */
export type PhotoFrom = { r: DOMRect; src: string; nat: number };
export function zoomPhoto(from: PhotoFrom | null, dialog: HTMLElement, to: HTMLElement | null) {
  if (!from || !to || !moving()) return;
  const r = finalRect(dialog, to), box = layer(), im = new Image();
  im.src = from.src;
  im.className = 'fly-photo';
  im.style.cssText = `left:${from.r.left}px;top:${from.r.top}px;width:${from.r.width}px;height:${from.r.height}px`;
  box.append(im);
  to.classList.add('landing');
  // 大图是“完整放进框里”，小图是“裁满”：落点按图片自己的比例算
  const h = Math.min(r.height, r.width / from.nat), w = h * from.nat, x = r.left + (r.width - w) / 2, y = r.top + (r.height - h) / 2;
  const end = () => { to.classList.remove('landing'); box.remove(); };
  im.animate([{}, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: '12px' }], { duration: 380, easing: 'cubic-bezier(.25, .8, .25, 1)', fill: 'both' }).finished.then(end, end);
  setTimeout(end, 800);
}

/** 盖章：红印从上面砸下来，压一下，抖一抖。返回盖好的时刻 */
export async function stamp(card: HTMLElement | null | undefined, text: string): Promise<void> {
  if (!card || !moving()) return;
  const s = document.createElement('i');
  s.className = 'seal big';
  s.textContent = text;
  card.append(s);
  await s.animate([{ transform: 'rotate(-14deg) scale(2.6)', opacity: 0 }, { transform: 'rotate(-14deg) scale(.9)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-14deg) scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.5, 0, .7, 1)', fill: 'both' }).finished.catch(() => null);
  card.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(4px)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: 160 });
  await new Promise((ok) => setTimeout(ok, 380));
  await card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(60px) rotate(3deg)', opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => null);
}
