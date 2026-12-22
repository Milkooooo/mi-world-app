// 卡片的手感：整个 App 只在最外面听一次手指，按在哪张卡上，就按那张卡的“身份”给反应。
// · 卡片写 data-feel="种类"：holo 收藏卡（倾斜 + 镭射）、orbit 星球、duo 两张脸、film 时间节点、book 书、paper 纸、ink 小按钮（水波纹）。
// · 再写 data-flip="表名:编号" 的卡可以横着划一下翻到背面；背面内容翻的时候才画（见 views/backs）。
// · 只改手指底下这一张卡的 transform 和几个 CSS 变量，其余卡片一动不动，所以一墙卡片也不费力。
// 竖着划是翻页、按住不动是拖着排序，都不拦：横着划才归这里管。
import { create } from 'zustand';
import { burstAt } from './burst';
import { markBusy } from './busy';
import { motionLevel, moving } from './level';
import { buzz } from './haptic';
import { clamp, Spring } from './spring';

/** 哪些卡正翻着面（或正在翻）：背面只给它们画 */
export const useBack = create<{ keys: Record<string, true> }>(() => ({ keys: {} }));
const showBack = (key: string, on: boolean) => useBack.setState(({ keys }) => {
  if (!!keys[key] === on) return { keys };
  const next = { ...keys };
  if (on) next[key] = true; else delete next[key];
  return { keys: next };
});

type Live = { el: HTMLElement; body: HTMLElement; kind: string; key: string; held: boolean; rx: Spring; ry: Spring; on: Spring; turn: Spring; fx: number; fy: number };
const lives = new Map<HTMLElement, Live>();
let raf = 0, last = 0;

const LEAN: Record<string, [number, number]> = { holo: [11, 9], orbit: [9, 8], duo: [4, 3], film: [3, 2], paper: [2, 2], book: [0, 3] };

/** 真正转动的那一块：一般就是卡片自己；时间线节点只转卡片本体，轨道上的圆点留在原处 */
const bodyOf = (el: HTMLElement) => el.querySelector<HTMLElement>(':scope > .turner') || el;

function live(el: HTMLElement): Live {
  let l = lives.get(el);
  if (!l) {
    const turned = el.classList.contains('turned');
    l = { el, body: bodyOf(el), kind: el.dataset.feel || '', key: el.dataset.flip || '', held: false, rx: new Spring(0, 210, 17), ry: new Spring(0, 210, 17), on: new Spring(0, 160, 22), turn: new Spring(turned ? 180 : 0, 150, 19), fx: 0.5, fy: 0.5 };
    lives.set(el, l);
    el.classList.add('feeling');
  }
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  return l;
}

function draw(l: Live) {
  const { el } = l, a = l.turn.x, back = Math.cos((a * Math.PI) / 180) < 0;
  if (l.kind === 'book') {
    // 书：封面从书脊那边掀起来一点
    el.style.setProperty('--lift', l.on.x.toFixed(3));
  } else {
    const mid = Math.sin((Math.abs(a) % 180) * (Math.PI / 180));
    l.body.style.transform = `perspective(900px) rotateX(${l.rx.x.toFixed(2)}deg) rotateY(${(a + l.ry.x).toFixed(2)}deg) scale(${(1 - 0.02 * l.on.x - 0.07 * mid).toFixed(3)})`;
  }
  el.style.setProperty('--fx', l.fx.toFixed(3));
  el.style.setProperty('--fy', l.fy.toFixed(3));
  el.style.setProperty('--on', l.on.x.toFixed(3));
  if (l.key) el.classList.toggle('turned', back);
}

function rest(l: Live, keep = false) {
  const { el } = l;
  lives.delete(el);
  el.classList.remove('feeling');
  for (const v of ['--fx', '--fy', '--on', '--lift']) el.style.removeProperty(v);
  const turned = Math.abs(Math.abs(l.turn.x) % 360 - 180) < 1;
  if (turned) { l.body.style.transform = 'rotateY(180deg)'; el.classList.add('turned'); }
  else { l.body.style.removeProperty('transform'); el.classList.remove('turned'); if (l.key && !keep) showBack(l.key, false); }
}

function tick(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  for (const l of lives.values()) {
    if (!l.el.isConnected) { lives.delete(l.el); if (l.key) showBack(l.key, false); continue; }
    for (const s of [l.rx, l.ry, l.on, l.turn]) s.step(dt);
    if (!l.held && l.rx.still() && l.ry.still() && l.turn.still(0.4) && l.on.still(0.01)) rest(l);
    else draw(l);
  }
  if (lives.size) { markBusy(120); raf = requestAnimationFrame(tick); } else raf = 0;
}

/* ---------- 每种卡按下去时的小动作 ---------- */
const spun = new WeakMap<Element, number>();
/** 星球自转一圈（贴图左右是接得上的，转完正好回到原样） */
export function spinPlanet(el: Element | null | undefined, ms = 1900) {
  if (!el || !moving() || performance.now() - (spun.get(el) || -1e9) < ms * 0.6) return;
  spun.set(el, performance.now());
  el.querySelector('.pl-strip')?.animate([{ transform: 'none' }, { transform: 'translate3d(-66.6667%, 0, 0)' }], { duration: ms, easing: 'cubic-bezier(.2, .65, .25, 1)' });
  el.querySelectorAll('.pl-moon').forEach((m, i) => m.animate([{ rotate: '0deg' }, { rotate: (i % 2 ? '-' : '') + '360deg' }], { duration: ms * (1 + i * 0.12), easing: 'cubic-bezier(.2, .65, .25, 1)' }));
}
/** 两张脸往中间凑一下，中间的小图标跳一跳 */
export function meet(el: Element | null | undefined) {
  if (!el || !moving()) return;
  const faces = [...el.querySelectorAll('.face')], mid = (faces.length - 1) / 2;
  faces.forEach((f, i) => { const d = i === mid ? 0 : Math.sign(mid - i); f.animate([{ transform: 'none' }, { transform: `translateX(${-d * 7}px) rotate(${-d * 5}deg)`, offset: 0.3 }, { transform: `translateX(${d * 5}px) rotate(${d * 6}deg)`, offset: 0.55 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3, .7, .3, 1)' }); });
  el.querySelector('.knot')?.animate([{ transform: 'none' }, { transform: 'scale(.7)', offset: 0.3 }, { transform: 'scale(1.45)', offset: 0.55 }, { transform: 'none' }], { duration: 620 });
}
/** 时间轨上的圆点荡开一圈 */
const ripple = (el: Element) => { if (moving()) el.querySelector('.event-dot')?.animate([{ boxShadow: '0 0 0 0 color-mix(in srgb, var(--a) 60%, transparent)' }, { boxShadow: '0 0 0 15px transparent' }], { duration: 620, easing: 'ease-out' }); };
/** 水波纹：从手指落下的地方荡开 */
function ink(el: HTMLElement, x: number, y: number) {
  if (!moving()) return;
  const r = el.getBoundingClientRect(), i = document.createElement('i');
  i.className = 'ink';
  const d = 2 * Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y));
  i.style.cssText = `width:${d}px;height:${d}px;left:${x - r.left - d / 2}px;top:${y - r.top - d / 2}px`;
  el.append(i);
  i.animate([{ transform: 'scale(.08)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }], { duration: 560, easing: 'cubic-bezier(.2, .7, .3, 1)' }).finished.then(() => i.remove(), () => i.remove());
}
const START: Record<string, (el: HTMLElement) => void> = {
  orbit: (el) => spinPlanet(el.querySelector('.planet')),
  duo: (el) => meet(el.querySelector('.cp-portraits')),
  film: ripple,
};

/* ---------- 手指 ---------- */
type Hold = { el: HTMLElement; id: number; x0: number; y0: number; w: number; h: number; l: number; t: number; mode: 'wait' | 'press' | 'flip'; from: number; vx: number; px: number; pt: number; timer: ReturnType<typeof setTimeout> };
let hold: Hold | null = null;
let quiet = 0;

function aim(h: Hold, x: number, y: number) {
  const l = live(h.el), [ax, ay] = LEAN[l.kind] || [0, 0];
  l.fx = clamp((x - h.l) / h.w, 0, 1); l.fy = clamp((y - h.t) / h.h, 0, 1);
  // 宽卡片转同样的角度会歪得厉害，按宽度收一点
  const k = Math.min(1, 210 / h.w);
  l.ry.to = (l.fx - 0.5) * 2 * ax * k; l.rx.to = (0.5 - l.fy) * 2 * ay;
}
let pressed: ((el: HTMLElement, x: number, y: number) => void) | null = null;
/** 按稳了一张卡的时候叫一声（特效那边要跟着动） */
export const onPress = (f: typeof pressed) => { pressed = f; };
/** 手指还按在这张卡上吗 */
export const holding = (el: HTMLElement) => hold?.el === el && hold.mode === 'press';
function pressIn(h: Hold) {
  if (hold !== h || h.mode !== 'wait' || !moving()) return;
  h.mode = 'press';
  const l = live(h.el);
  l.held = true; l.on.to = 1;
  aim(h, h.x0, h.y0);
  START[l.kind]?.(h.el);
  pressed?.(h.el, h.x0, h.y0);
}
function letDown(l: Live) { l.held = false; l.rx.to = l.ry.to = l.on.to = 0; }

/** 翻过去 / 翻回来 */
function settleTurn(l: Live, to: number) {
  l.turn.to = to;
  if (motionLevel() === 'off') l.turn.set(to);
  if (Math.abs(to) % 360 === 180) {
    // 同一时间只留一张翻着的
    for (const el of document.querySelectorAll<HTMLElement>('[data-flip].turned')) if (el !== l.el) unflip(el);
  }
}
export function flip(el: HTMLElement, dir = 1) {
  const l = live(el);
  showBack(l.key, true);
  const base = Math.round(l.turn.x / 180) * 180;
  buzz('tap');
  settleTurn(l, base + 180 * dir);
}
export function unflip(el: HTMLElement) { if (el.classList.contains('turned')) flip(el, -1); }

/** 别处接手了（长按浮起来要拖了）：马上恢复成平平整整的样子 */
export function letGo(el: HTMLElement) {
  const mine = hold?.el === el, key = el.dataset.flip || '';
  if (mine) { clearTimeout(hold!.timer); hold = null; }
  const l = lives.get(el);
  if (l) { l.turn.set(0); l.rx.set(0); l.ry.set(0); l.on.set(0); rest(l, mine); } else if (el.classList.contains('turned')) { el.classList.remove('turned'); bodyOf(el).style.removeProperty('transform'); if (!mine) showBack(key, false); }
  if (!mine || !key) return;
  // 手指正按在背面上：这会儿就把背面拆掉，系统会当成手指没了，拖不起来。先藏着，抬手再拆
  const off = () => { document.removeEventListener('pointerup', off, true); document.removeEventListener('pointercancel', off, true); if (!el.classList.contains('turned')) showBack(key, false); };
  document.addEventListener('pointerup', off, true);
  document.addEventListener('pointercancel', off, true);
}

function down(e: PointerEvent) {
  if (e.button !== 0 || !e.isPrimary) return;
  const t = e.target as HTMLElement, el = t.closest?.<HTMLElement>('[data-feel]');
  if (!el || motionLevel() === 'off' && !el.dataset.flip) return;
  if (el.dataset.feel === 'ink') { ink(el, e.clientX, e.clientY); return; }
  if (t.closest('[data-sort-handle], input, textarea, select')) return;
  const r = el.getBoundingClientRect();
  const h: Hold = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, w: r.width, h: r.height, l: r.left, t: r.top, mode: 'wait', from: 0, vx: 0, px: e.clientX, pt: e.timeStamp, timer: setTimeout(() => pressIn(h), 75) };
  hold = h;
}
function move(e: PointerEvent) {
  const h = hold;
  if (!h || e.pointerId !== h.id) return;
  const dx = e.clientX - h.x0, dy = e.clientY - h.y0;
  if (h.mode !== 'flip') {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return drop(false);
    if (h.el.dataset.flip && h.el.dataset.flat === undefined && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      clearTimeout(h.timer);
      h.mode = 'flip';
      const l = live(h.el);
      l.held = true; l.rx.to = l.ry.to = 0; l.on.to = moving() ? 0.6 : 0;
      h.from = Math.round(l.turn.x / 180) * 180;
      h.x0 += Math.sign(dx) * 12;
      showBack(l.key, true);
    } else { if (h.mode === 'press') aim(h, e.clientX, e.clientY); return; }
  }
  const dt = Math.max(1, e.timeStamp - h.pt);
  h.vx = h.vx * 0.6 + ((e.clientX - h.px) / dt) * 0.4; h.px = e.clientX; h.pt = e.timeStamp;
  const l = live(h.el), go = clamp((e.clientX - h.x0) / Math.min(h.w, 260), -1, 1);
  l.fx = clamp((e.clientX - h.l) / h.w, 0, 1);
  if (motionLevel() === 'full') { l.turn.x = l.turn.to = h.from + go * 180; l.turn.v = 0; }
}
function drop(done: boolean) {
  const h = hold;
  if (!h) return;
  clearTimeout(h.timer);
  hold = null;
  const l = lives.get(h.el);
  if (h.mode === 'flip' && l) {
    quiet = performance.now() + 80;
    const go = (h.px - h.x0) / Math.min(h.w, 260), far = Math.abs(go) > 0.3 || (Math.abs(h.vx) > 0.35 && Math.sign(h.vx) === Math.sign(go));
    letDown(l);
    if (done && far) buzz('tap');
    settleTurn(l, h.from + (done && far ? Math.sign(go) * 180 : 0));
  } else if (l) letDown(l);
}

let ready = false;
export function startFeel() {
  if (ready || typeof document === 'undefined') return;
  ready = true;
  document.addEventListener('pointerdown', down, { passive: true });
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', (e) => { if (hold && e.pointerId === hold.id) drop(true); }, { passive: true });
  document.addEventListener('pointercancel', (e) => { if (hold && e.pointerId === hold.id) drop(false); }, { passive: true });
  // 刚横划完那一下不算点卡片（手机上本来就不会触发，鼠标会）
  document.addEventListener('click', (e) => { if (performance.now() < quiet) { e.preventDefault(); e.stopPropagation(); } }, true);
}

/** 第一次来的时候，让第一张卡自己掀一下角，提示“可以翻” */
export function hintFlip(box: HTMLElement | null, key: string) {
  if (!box || !moving()) return;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
  setTimeout(() => {
    const el = box.querySelector<HTMLElement>('[data-flip]');
    if (!el || lives.has(el) || hold) return;
    el.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(-38deg) scale(.97)', offset: 0.42 }, { transform: 'perspective(900px) rotateY(6deg)', offset: 0.75 }, { transform: 'perspective(900px) rotateY(0)' }], { duration: 1100, easing: 'cubic-bezier(.4, 0, .3, 1)' });
    burstAt(el, { bits: ['spark', 'dot'], hue: 268, n: 8, power: 120, size: 5 });
  }, 900);
}
