// 翻开档案。手里拿着的那件东西（人物卡、书页、票根、星球）不会凭空消失：封面当场翻开，档案从它里面长出来；
// 合上的时候原路收回去，封面盖上，还是手里那张。档案里左右一划就是翻页，换到上一份、下一份。
// 会动的只有 transform 和透明度（显卡自己转，主线程正忙着排版也不会卡），外加档案面板上的一道裁边。
import { flushSync } from 'react-dom';
import { burst } from './burst';
import { able, afterLand, flip, grip, turning, type Grip } from '../fx/leaf';
import { leaveBy } from '../fx/manner';
import { markBusy } from './busy';
import { finalRect, layer } from './flight';
import { buzz } from './haptic';
import { moving } from './level';

/** 手里这件东西，现在在屏幕上是什么样 */
export type Held = {
  /** 正着看时的中心和大小（像素） */
  x: number; y: number; w: number; h: number;
  /** 这会儿歪了多少度 */
  rx?: number; ry?: number;
  /** 圆角 */
  round?: number;
  hue: number;
  /** 眼睛离画面多远（像素），和画布里的镜头对得上才不会跳一下 */
  depth?: number;
  /** 封面。没有封面的是一颗球：档案从球心透出来 */
  face?: () => HTMLElement;
  /** 卡面用的那张图（已经读好了的话），和它整张铺在屏幕的哪儿 */
  art?: () => { img: HTMLImageElement; at: [x: number, y: number, w: number, h: number] } | null;
  /** 从哪边翻开：左边（卡、书）还是上边（票根） */
  hinge?: 'left' | 'top';
};
/** 拿着东西的那只手：纵览里的场景，或者卡牌鉴赏 */
export type Hand = {
  held(table: string, id: string): Held | null;
  /** 借走：画面里先别画它（替身在外面翻着呢）；还回来就接着画 */
  lend?(on: boolean): void;
  /** 在档案里翻到了别人：手里也换成这位，不用飞，直接就是 */
  follow?(table: string, id: string): void;
  /** 按场景里的先后，上一份和下一份 */
  near?(table: string, id: string): Near | null;
};
export type Near = { prev?: string; next?: string; at: number; total: number };

type Cover = { box: HTMLDivElement; wrap: HTMLElement; tilt: HTMLElement; leaf: HTMLElement; glow: HTMLElement; shade: HTMLElement };
type Loan = { hand: Hand; table: string; id: string; held: Held | null; cover: Cover | null; stop: () => void };
let loan: Loan | null = null;

const OPEN = 680, FOLD = 460, TURN = 520;
const GROW = 'cubic-bezier(.3, .02, .12, 1)', SHRINK = 'cubic-bezier(.45, 0, .2, 1)';
const frames = (n: number, then: () => void) => { const go = () => (n-- > 0 ? void requestAnimationFrame(go) : then()); go(); };
const el = (cls: string, tag = 'i') => { const e = document.createElement(tag); e.className = cls; return e; };

/** 替身：和手里那件一模一样，放在最顶层 */
function build(h: Held): Cover {
  const box = layer(), wrap = el('fo-wrap', 'div'), tilt = el('fo-tilt', 'div'), leaf = el('fo-leaf', 'div'), glow = el('fo-glow'), shade = el('fo-shade');
  box.classList.add('folder');
  wrap.style.cssText = `left:${h.x - h.w / 2}px;top:${h.y - h.h / 2}px;width:${h.w}px;height:${h.h}px;--round:${h.round ?? 14}px;--hue:${h.hue};`
    + `perspective:${Math.round(h.depth || 1000)}px;perspective-origin:${innerWidth / 2 - h.x + h.w / 2}px ${innerHeight / 2 - h.y + h.h / 2}px`; // 从屏幕正中看过去
  if (h.face) { const f = h.face(); f.classList.add('fo-face'); leaf.append(f, shade); }
  for (const e of [leaf, glow]) e.classList.toggle('lid', h.hinge === 'top');
  glow.classList.toggle('orb', !h.face);
  tilt.append(leaf);
  wrap.append(glow, tilt);
  box.append(wrap);
  return { box, wrap, tilt, leaf, glow, shade };
}
/** 弹层开了以后会盖在替身上面：替身再坐到它前面去（同一帧里做完，看不出来） */
const raise = (box: HTMLElement) => { try { box.hidePopover(); box.showPopover(); } catch { /* 老浏览器：普通浮层 */ } };
const angle = (h: Held, deg: number) => (h.hinge === 'top' ? `rotateX(${deg}deg)` : `rotateY(${-deg}deg)`);

/**
 * 从手里翻开一份档案。先把替身拎起来（这一下显卡自己会动），再去开档案面板：
 * 档案内容多的时候排版要几十毫秒，正好藏在拎起来这一下里。
 */
export function openFrom(hand: Hand, table: string, id: string, go: () => void) {
  if (loan?.cover) return; // 正翻着，又点了一下
  const h = moving() && !document.hidden ? hand.held(table, id) : null;
  loan = { hand, table, id, held: h, cover: null, stop: () => undefined };
  if (!h) return go();
  const me = loan, c = build(h);
  me.cover = c;
  markBusy(OPEN + 500);
  buzz('tap');
  c.wrap.animate([{ transform: 'none' }, { transform: `translate3d(${-h.w * 0.02}px, ${-h.h * 0.02 - 5}px, 0) scale(1.04)` }], { duration: 170, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'both' });
  c.wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 70, fill: 'both' }); // 画布里的有光有颗粒，替身是干净的：叠着换，不闪
  c.tilt.animate([{ transform: `rotateX(${h.rx || 0}deg) rotateY(${h.ry || 0}deg)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out', fill: 'both' });
  const drop = () => { clearTimeout(late); c.box.remove(); if (me.cover === c) { me.cover = null; hand.lend?.(false); } };
  const late = setTimeout(drop, 5000); // 档案没开起来：把东西还回手里，别一直挂着
  me.stop = drop;
  // 等画布画过一帧“手里空了”，再开面板：面板一开画布就停笔了
  setTimeout(() => { if (me.cover !== c) return; hand.lend?.(true); frames(3, () => { if (me.cover === c) go(); }); }, 70);
}

/** 档案面板刚开好：封面翻开，档案从里面长到整屏。不是从手里翻开的，返回 false */
export function unfold(d: HTMLDialogElement, table: string, id: string): boolean {
  const l = loan;
  if (!l || l.table !== table || l.id !== id) { l?.stop(); loan = null; return false; }
  const c = l.cover, h = l.held;
  if (!c || !h) return false;
  d.dataset.enter = 'leaf';
  const R = finalRect(d, d), was = new DOMMatrix(getComputedStyle(c.wrap).transform), left = h.x - h.w / 2, top = h.y - h.h / 2;
  raise(c.box);
  const all: Animation[] = [], on = (e: HTMLElement, k: Keyframe[], o: KeyframeAnimationOptions = {}) => { const a = e.animate(k, { duration: OPEN, easing: GROW, fill: 'both', ...o }); all.push(a); return a; };
  if (h.face) {
    // 面板和封面从同一个地方、用同一条曲线变大，边始终贴着边
    const s0 = (h.w * was.a) / R.width, x0 = left + was.e, y0 = top + was.f, tall = (h.h * was.d) / s0;
    d.style.transformOrigin = '0 0';
    on(d, [{ transform: `translate3d(${x0 - R.left}px, ${y0 - R.top}px, 0) scale(${s0})` }, { transform: 'none' }]);
    on(d, [{ clipPath: `inset(0 0 ${Math.max(0, R.height - tall)}px 0 round ${(h.round ?? 14) / s0}px)` }, { clipPath: 'inset(0 0 0 0 round 26px 26px 0 0)' }]);
    on(c.wrap, [{ transform: `translate3d(${was.e}px, ${was.f}px, 0) scale(${was.a})` }, { transform: `translate3d(${R.left - left}px, ${R.top - top}px, 0) scale(${R.width / h.w})` }]);
    on(c.leaf, [{ transform: angle(h, 0), easing: 'cubic-bezier(.5, 0, .7, .6)' }, { transform: angle(h, 24), offset: 0.2, easing: 'cubic-bezier(.3, .4, .3, 1)' }, { transform: angle(h, 140) }], { duration: OPEN * 0.86, easing: 'linear' });
    on(c.leaf, [{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: OPEN * 0.8, easing: 'linear' });
    on(c.shade, [{ opacity: 0 }, { opacity: 0.6, offset: 0.6 }, { opacity: 0.8 }], { easing: 'linear' });
    on(c.glow, [{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 0.8, offset: 0.36 }, { opacity: 0 }], { duration: OPEN * 0.92, easing: 'linear' });
    setTimeout(() => { if (l.cover === c) { buzz('thud'); burst(R.left + R.width * 0.5, R.top + Math.min(150, R.height * 0.3), { bits: ['spark', 'dot', 'star'], hue: 44, n: 24, power: 380, size: 7, up: 60 }); } }, OPEN * 0.3);
  } else {
    // 星球：光从球心漫开，档案就在光里
    const x = h.x - R.left, y = h.y - R.top, far = Math.hypot(Math.max(x, R.width - x), Math.max(y, R.height - y)) * 1.05;
    on(d, [{ clipPath: `circle(${h.w * 0.42}px at ${x}px ${y}px)`, opacity: 0 }, { opacity: 1, offset: 0.14 }, { clipPath: `circle(${far}px at ${x}px ${y}px)`, opacity: 1 }], { easing: 'cubic-bezier(.45, .02, .25, 1)' });
    on(c.wrap, [{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${(far * 2) / h.w})`, opacity: 0 }], { easing: 'cubic-bezier(.45, .02, .25, 1)' });
    burst(h.x, h.y, { bits: ['spark', 'dot'], hue: h.hue, n: 20, power: 340, size: 7, up: 0 });
  }
  const tidy = () => { if (l.cover !== c) return; clearTimeout(end); for (const a of all) a.cancel(); d.style.transformOrigin = ''; c.box.remove(); l.cover = null; };
  const end = setTimeout(tidy, OPEN + 20);
  l.stop = () => { tidy(); };
  return true;
}

export type Fold = { /** 面板过多久再真的关掉 */ ms: number; /** 关好以后收尾 */ end: () => void; /** 不按时间，等它好了就关 */ wait?: Promise<void> };
/** 合上：档案缩回手里，封面盖上。dragged：是用手把面板拽下去的，那就让卡从下面弹回手里 */
export function foldBack(d: HTMLDialogElement, last: { table: string; id: string } | undefined, dragged: boolean): Fold | null {
  const l = loan;
  loan = null;
  if (!l) return null;
  l.stop();
  if (!last) { l.hand.lend?.(false); return null; }
  if (last.id !== l.id || last.table !== l.table) l.hand.follow?.(last.table, last.id);
  const h = moving() && !document.hidden ? l.hand.held(last.table, last.id) : null;
  if (!h) { l.hand.lend?.(false); return null; }
  markBusy(FOLD + 300);
  const c = build(h), ms = dragged ? 480 : FOLD, left = h.x - h.w / 2, top = h.y - h.h / 2;
  const all: Animation[] = [], on = (e: HTMLElement, k: Keyframe[], o: KeyframeAnimationOptions = {}) => { const a = e.animate(k, { duration: ms, easing: SHRINK, fill: 'both', ...o }); all.push(a); return a; };
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    l.hand.lend?.(false);
    buzz('tick');
    // 画布接着画出手里那张以后，替身再淡掉
    frames(2, () => { const gone = () => c.box.remove(); c.wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'both' }).finished.then(gone, gone); setTimeout(gone, 600); });
  };
  const end = () => { for (const a of all) if (a.effect && (a.effect as KeyframeEffect).target === d) a.cancel(); d.style.transformOrigin = ''; land(); };
  if (h.face && dragged) {
    on(c.wrap, [{ transform: `translate3d(0, ${innerHeight - top}px, 0) rotate(7deg)`, easing: 'cubic-bezier(.25, .6, .4, 1)' }, { transform: 'translate3d(0, -16px, 0) rotate(-1.4deg)', offset: 0.7, easing: 'ease-in-out' }, { transform: 'none' }], { easing: 'linear' });
    c.glow.remove();
    setTimeout(end, ms);
    return { ms: 0, end: () => undefined };
  }
  // 面板可能正被手指往下带着：从它现在待的地方开始收
  const sag = new DOMMatrix(getComputedStyle(d).transform).f, now = d.getBoundingClientRect(), R = new DOMRect(now.x, now.y - sag, now.width, now.height), home = `translate3d(0, ${sag}px, 0)`;
  if (h.face) {
    const s1 = h.w / R.width;
    d.style.transformOrigin = '0 0';
    on(d, [{ transform: home }, { transform: `translate3d(${left - R.left}px, ${top - R.top}px, 0) scale(${s1})` }]);
    on(d, [{ clipPath: 'inset(0 0 0 0 round 26px 26px 0 0)' }, { clipPath: `inset(0 0 ${Math.max(0, R.height - h.h / s1)}px 0 round ${(h.round ?? 14) / s1}px)` }]);
    on(c.wrap, [{ transform: `translate3d(${R.left - left}px, ${R.top + sag - top}px, 0) scale(${R.width / h.w})` }, { transform: 'none' }]);
    on(c.leaf, [{ transform: angle(h, 112) }, { transform: angle(h, 96), offset: 0.12, easing: 'cubic-bezier(.4, 0, .4, 1)' }, { transform: angle(h, 0), offset: 0.94 }, { transform: angle(h, 0) }], { easing: 'linear' });
    on(c.shade, [{ opacity: 0.8 }, { opacity: 0 }]);
    on(c.glow, [{ opacity: 0 }, { opacity: 0.7, offset: 0.4 }, { opacity: 0 }], { easing: 'linear' });
  } else {
    const x = h.x - R.left, y = h.y - R.top, far = Math.hypot(Math.max(x, R.width - x), Math.max(y, R.height - y)) * 1.05;
    on(d, [{ clipPath: `circle(${far}px at ${x}px ${y}px)`, opacity: 1 }, { opacity: 1, offset: 0.7 }, { clipPath: `circle(${h.w * 0.4}px at ${x}px ${y}px)`, opacity: 0 }]);
    on(c.wrap, [{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 0.9 }]);
  }
  return { ms, end };
}

/** 不翻了（纵览关掉了、换场了）：替身拿走 */
export function forget() { const l = loan; loan = null; l?.stop(); }
/** 从哪只手里翻开的，就按哪只手里的先后翻页 */
export const handNear = (table: string, id: string) => loan?.hand.near?.(table, id) || null;

/* ---------- 翻页 ---------- */
export type Side = -1 | 1;
export type Page = { id: string; name: string; label: string };
const PAGE_DEPTH = 1500;

/** 翻过去：有显卡就交给会弯的那张纸；没有就用替身，从书脊那边掀走，露出下面新的一页 */
export function turnPage(d: HTMLDialogElement, dir: Side, go: () => void, from = 0) {
  if (!moving()) return go();
  if (!from && flip(d, dir, go)) return;
  const R = d.getBoundingClientRect(), box = layer(), page = el('fo-page', 'div'), dim = el('fo-dim'), copy = d.cloneNode(true) as HTMLElement, shade = el('fo-shade');
  markBusy(TURN + 300);
  buzz('tap');
  box.classList.add('folder', 'turning');
  box.style.perspective = PAGE_DEPTH + 'px';
  for (const x of [page, dim]) x.style.cssText = `left:${R.left}px;top:${R.top}px;width:${R.width}px;height:${R.height}px`;
  // 屏幕外面的不用抄，轻一点
  const src = d.querySelector('.record-body')?.children, dst = copy.querySelector('.record-body')?.children;
  if (src && dst) for (let i = src.length - 1; i >= 0; i--) if (src[i].getBoundingClientRect().top > innerHeight) dst[i]?.remove();
  copy.querySelectorAll('.toast, .mn, input[type="file"]').forEach((x) => x.remove());
  copy.querySelectorAll('img').forEach((x) => { x.decoding = 'sync'; });
  copy.removeAttribute('data-enter');
  copy.removeAttribute('aria-label');
  copy.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;transform:none';
  page.append(copy, shade);
  page.style.transformOrigin = dir > 0 ? '0 50%' : '100% 50%';
  box.append(dim, page);
  copy.scrollTop = d.scrollTop;
  const turn = (a: number) => `rotateY(${-dir * a}deg)`, own = leaveBy(d, box, page, R, dir, from), ms = own || TURN;
  if (!own) page.animate([{ transform: turn(from), easing: 'cubic-bezier(.45, 0, .7, .5)' }, { transform: turn(Math.max(from, 20)), offset: 0.22, easing: 'cubic-bezier(.3, .4, .35, 1)' }, { transform: turn(104) }], { duration: TURN, fill: 'both' });
  if (!own) shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TURN * 0.8, fill: 'both' });
  dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'both' });
  // 先让这一页动起来，再去排新的一页
  frames(2, () => { d.dataset.enter = 'turn'; flushSync(go); d.scrollTop = 0; });
  const over = () => box.remove();
  setTimeout(over, ms + 60);
}

/** 左右两边冒出来的小牌子：上一份 / 下一份是谁 */
function sign(side: 'next' | 'prev', label: string, name: string) {
  const box = layer(), b = document.createElement('div'), small = document.createElement('small'), who = document.createElement('b');
  box.classList.add('turn-hint', side);
  small.textContent = label; who.textContent = name;
  b.append(small, who); box.append(b);
  return box;
}
/** 会翻页了，就不用再提示 */
const TIP = 'mi_turn_tip';
const learn = (n: number) => { try { localStorage.setItem(TIP, String(n)); } catch { /* 存不了，下回再提示一次也行 */ } };
let nudge: (() => void) | null = null;

type Turner = { near: (dir: Side) => Page | null; turn: (dir: Side, from: number, /** 纸已经在手里了：换人的事交给它 */ hold?: (commit: () => void) => void) => void; /** 定下来是横着划了：别再把面板往下拽 */ calm: () => void };
const EDGE = 64, FAR = 116;
/** 档案面板上横着划：整页跟着手指掀起来，过了线松手就翻过去 */
export function pageable(d: HTMLDialogElement, o: () => Turner): () => void {
  let s: { id: number; x: number; y: number; dir: Side; on: boolean; k: number; px: number; pt: number; v: number; lit: boolean; /** 划起来的时候上一页还没翻完 */ wait?: boolean } | null = null;
  let lift: Animation | null = null, held: Grip | null = null, hint: HTMLDivElement | null = null;
  /** 页面上还留着能玩的东西：翻页要划得更狠才算，免得玩着玩着把这一页划走了 */
  const edge = () => (d.querySelector('.stay.up:not(.away)') ? FAR : EDGE);
  const slides = (t: Element | null) => { for (let e = t; e && e !== d; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
  const down = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    nudge?.(); // 手已经上来了，提示让开
    if (t.closest('dialog') !== d) return; // 看大图、改资料的弹层叠在上面：在那里头划，不关这一页的事
    if (!o().near(1) && !o().near(-1)) return; // 没有先后的档案：横着划归里面的东西用（比如把两个人拎到一起）
    if (s || !e.isPrimary || e.button || !moving() || t.closest('input, select, textarea, [data-feel], [data-sort-handle], .no-turn') || slides(t)) return;
    s = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: 1, on: false, k: 0, px: e.clientX, pt: e.timeStamp, v: 0, lit: false };
    if (!able()) d.style.willChange = 'transform'; // 没显卡的时候整块面板要歪：先备好，掀起来才不会空一截
  };
  const drop = (e: PointerEvent) => {
    if (!s || e.pointerId !== s.id) return;
    const me = s, g = held;
    s = held = null; delete d.dataset.paging; d.style.willChange = '';
    if (!me.on) { // 上一下还没翻完就又划了一下：记着，等新的一页露面接着翻
      const dx = e.clientX - me.x; if ((turning() || me.wait) && e.type === 'pointerup' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - me.y) * 1.6) { const dir: Side = dx < 0 ? 1 : -1; afterLand(() => { if (o().near(dir)) o().turn(dir, 0); }); }
      return;
    }
    d.style.userSelect = '';
    const page = o().near(me.dir), go = e.type === 'pointerup' && page && (me.lit || (Math.abs(me.v) > 0.55 && Math.sign(me.v) === -me.dir && me.k > (edge() > EDGE ? 64 : 24))), a = tilt(me.k, !!page);
    lift?.cancel(); lift = null; d.style.transformOrigin = '';
    if (hint) { const h = hint; hint = null; h.classList.add('bye'); setTimeout(() => h.remove(), 220); }
    addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60);
    if (g) { if (go) o().turn(me.dir, 0, (commit) => g.go(-me.v * me.dir, commit)); else g.back(-me.v * me.dir); return; }
    if (go) return o().turn(me.dir, a);
    d.style.transformOrigin = me.dir > 0 ? '0 50%' : '100% 50%';
    const back = d.animate([{ transform: `perspective(${PAGE_DEPTH}px) rotateY(${-me.dir * a}deg)` }, { transform: 'perspective(1500px) rotateY(0deg)' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .3, 1)' }), fin = () => { d.style.transformOrigin = ''; };
    back.finished.then(fin, fin);
  };
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
  const tilt = (k: number, real: boolean) => (real ? 46 : 9) * (1 - Math.exp(-k / 210));
  const move = (e: PointerEvent) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.hypot(dx, dy) < 12) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.6) { s = null; d.style.willChange = ''; return; } // 竖着：是在翻看，或者要把面板拽下去
      if (turning()) { s.wait = true; return; } // 上一下还没翻完：先等等，露面了就掀起来追上手指
      if (d.dataset.play !== undefined) { s = null; d.style.willChange = ''; return; } // 手指底下有能玩的东西（擦水珠、拨藤蔓）：这一下不是翻页
      d.dataset.paging = '';
      s.on = true; s.dir = dx < 0 ? 1 : -1; if (!s.wait) s.x = e.clientX; /* 等着的那会儿划过的路也算数 */ s.px = e.clientX;
      o().calm();
      learn(9);
      getSelection()?.removeAllRanges(); // 用鼠标划的时候，别把字选蓝了
      d.style.userSelect = 'none';
      try { d.setPointerCapture(e.pointerId); } catch { /* 有的浏览器不让 */ }
      const page = o().near(s.dir);
      held = grip(d, s.dir, e.clientY, !!page);
      hint = sign(s.dir > 0 ? 'next' : 'prev', page ? page.label : '到头了', page ? page.name : s.dir > 0 ? '这是最后一份' : '这是第一份');
      if (!held) d.style.transformOrigin = s.dir > 0 ? '0 50%' : '100% 50%';
      if (!held) lift = d.animate([{ transform: `perspective(${PAGE_DEPTH}px) rotateY(0deg)` }, { transform: `perspective(${PAGE_DEPTH}px) rotateY(${-s.dir * 50}deg)` }], { duration: 1000, fill: 'both' });
      lift?.pause();
    }
    const dt = Math.max(1, e.timeStamp - s.pt), page = o().near(s.dir);
    s.v = s.v * 0.6 + ((e.clientX - s.px) / dt) * 0.4; s.px = e.clientX; s.pt = e.timeStamp;
    s.k = Math.max(0, (s.x - e.clientX) * s.dir);
    if (lift) lift.currentTime = tilt(s.k, !!page) * 20;
    const lit = !!page && s.k > edge();
    held?.to(s.k, e.clientY, lit);
    if (lit !== s.lit) { s.lit = lit; buzz('tick'); hint?.classList.toggle('lit', lit); }
    hint?.style.setProperty('--k', String(Math.min(1, s.k / edge()).toFixed(3)));
  };
  d.addEventListener('pointerdown', down);
  const evs = [['pointermove', move], ['pointerup', drop], ['pointercancel', drop]] as const;
  for (const [n, f] of evs) addEventListener(n, f);
  return () => { d.removeEventListener('pointerdown', down); for (const [n, f] of evs) removeEventListener(n, f); hint?.remove(); lift?.cancel(); held?.back(0); d.style.willChange = ''; };
}

/** 头两回翻开档案：这一页自己掀一下角，让人知道能往左划 */
export function peek(d: HTMLDialogElement, page: Page | null): (() => void) | undefined {
  let n = 9;
  try { n = Number(localStorage.getItem(TIP)) || 0; } catch { /* 存不了就不提示 */ }
  if (!page || n >= 2 || !moving()) return undefined;
  const t = setTimeout(() => {
    if (!d.open || d.scrollTop > 40 || document.hidden || loan?.cover || document.querySelectorAll('dialog[open]').length > 1) return;
    learn(n + 1);
    const box = sign('next', '往左划，翻到下一份', page.name), turn = (a: number) => ({ transform: `perspective(${PAGE_DEPTH}px) rotateY(${a}deg)` });
    box.classList.add('show');
    const g = grip(d, 1, innerHeight * 0.74, true, true); // 有显卡：右下角自己翘起来，再躺回去
    if (g) { try { box.hidePopover(); box.showPopover(); } catch { /* 老浏览器 */ } g.to(62, innerHeight * 0.7, false); }
    if (!g) d.style.transformOrigin = '0 50%';
    const down = g && setTimeout(() => g.back(0), 900), a = g ? null : d.animate([turn(0), { ...turn(-11), offset: 0.3 }, { ...turn(-9), offset: 0.62 }, turn(0)], { duration: 1300, easing: 'ease-in-out' });
    const bye = setTimeout(() => box.classList.add('bye'), 1500), end = setTimeout(() => nudge?.(), 1800);
    nudge = () => { nudge = null; clearTimeout(bye); clearTimeout(end); box.remove(); if (down) clearTimeout(down); g?.back(0); a?.cancel(); d.style.transformOrigin = ''; };
  }, 1500);
  return () => { clearTimeout(t); nudge?.(); };
}
