// 各人的脾气：同一张档案页，落在谁手里就是谁的手感。点按钮、展开、往下翻、翻到头还往外拽、翻页、关上，十种元素各有各的反应。
// 只认元素和兵器，不认名字；没有专属大招的人按能力归到最接近的那一种，颜色用自己的。
// 都是顺手的回应：不拦滚动、不耽误点按钮，手一停就什么都不画；动效调轻或者关掉的时候不出现。
import { buzz } from '../../motion/haptic';
import { layer } from '../../motion/flight';
import { moving } from '../../motion/level';
import { topModal } from '../../motion/modals';
import type { Aura } from '../catalog';
import { crack } from '../prank';
import { sigFor, SIGS } from '../sig';
import { clamp, inkOf, paleInk, Pane, type Ink } from './brush';
import { film, PULLS, type Tug } from './pulls';
import { FINALES, RAILS } from './rails';
import { TAPS, type Flair } from './taps';
import { leave, shutBy, type Shut } from './turns';

/** 八十几种本事，各归哪一种脾气 */
const KIN: Record<Flair, string> = {
  bolt: 'bolt plasma neon radio kick magnet scan',
  light: 'light cosmo needle galaxy diamond lotus goddess orbit starry meteor horn lyre music stage dawn lens film dream coin hearth sword',
  water: 'water sea illusion soul echo lab medic bell',
  ice: 'ice skate winter crystal mirror odin',
  fire: 'fire phoenix foxfire rifle grenade run blood',
  metal: 'metal code gear scope radar guard chain cube zip crossword',
  earth: 'earth stone force stamp chalk dragon',
  wind: 'wind arrow barrier crow butterfly fence quill book',
  grass: 'grass rose blossom camo',
  void: 'void rift hades puppet mindread psy mindbreak rune magic web theatre fusion',
};
const OF = new Map(Object.entries(KIN).flatMap(([k, v]) => v.split(' ').map((id) => [id, k as Flair] as const)));
/** 这个人是哪一种脾气 */
export const flairOf = (a: Pick<Aura, 'main'>): Flair => OF.get(a.main) || 'light';

const night = () => document.documentElement.dataset.miTheme === 'night';
const inkIn = (d: HTMLElement): Ink => { const q = getComputedStyle(d), h = Number(q.getPropertyValue('--mn-h')) || 262, s = parseFloat(q.getPropertyValue('--mn-s')) || 60, dark = night(); return !dark && d.dataset.manner === 'light' ? paleInk(h, s) : inkOf(h, s, dark); };
const flairIn = (d: HTMLElement) => (d.dataset.manner as Flair | undefined) || null;

/** 点得动的东西 */
const PRESS = 'button, a[href], summary, [role="button"], .photo, label.chip';
/** 在这份档案里住下；返回怎么收走 */
export function attach(d: HTMLElement, aura: Aura): () => void {
  const flair = flairOf(aura), sig = sigFor(aura), [h, s] = (sig && SIGS[sig].tint) || [aura.hue, aura.sat ?? 70]; d.dataset.manner = flair; d.style.setProperty('--mn-h', String(h)); d.style.setProperty('--mn-s', s + '%');
  const offs: (() => void)[] = [() => { if (d.dataset.manner === flair) { delete d.dataset.manner; d.style.removeProperty('--mn-h'); d.style.removeProperty('--mn-s'); } }], on = <E extends Event>(k: string, f: (e: E) => void, o: AddEventListenerOptions = { passive: true }) => { d.addEventListener(k, f as EventListener, o); offs.push(() => d.removeEventListener(k, f as EventListener, o)); };
  if (!moving()) return () => offs.forEach((f) => f());
  const pad = getComputedStyle(d), page = document.createElement('div'), glass = document.createElement('div'); for (const e of [page, glass]) { e.className = 'mn ' + (e === page ? 'on-page' : 'on-glass'); e.setAttribute('aria-hidden', 'true'); e.style.setProperty('--pl', pad.paddingLeft); e.style.setProperty('--pt', pad.paddingTop); } d.prepend(page, glass); offs.push(() => { for (const p of panes) p.end(); page.remove(); glass.remove(); });
  const panes = new Set<Pane>(), put = (host: HTMLElement, x: number, y: number, w: number, H: number, f: ConstructorParameters<typeof Pane>[5], done?: () => void) => { const p: Pane = new Pane(host, x, y, w, H, f, () => { panes.delete(p); done?.(); }); panes.add(p); return p; };
  const mine = () => topModal() === d && !document.hidden && !d.matches('.closing, .folding');

  /* ---------- 点一下 ---------- */
  let seq = 0; const tap = TAPS[flair];
  on<MouseEvent>('click', (e) => {
    const t = (e.target as HTMLElement).closest?.<HTMLElement>(PRESS); if (!t || !d.contains(t) || !mine() || panes.size > 5 || t.closest('.stay, .egg-again')) return; const R = t.getBoundingClientRect(), D = d.getBoundingClientRect(); if (R.width < 12 || R.height < 12 || R.height > 420) return;
    const M = 44, x0 = R.left - D.left - d.clientLeft - M, y0 = R.top - D.top - d.clientTop + d.scrollTop - M, q = { b: { x: M, y: M, w: R.width, h: R.height, r: parseFloat(getComputedStyle(t).borderTopLeftRadius) || 8 }, x: 0, y: 0, I: inkIn(d), n: ++seq }; q.b.r = Math.min(q.b.r, R.height / 2); const keyed = !e.clientX && !e.clientY; q.x = keyed ? M + R.width / 2 : e.clientX - R.left + M; q.y = keyed ? M + R.height / 2 : e.clientY - R.top + M;
    // 框出了边的部分不画，免得把面板撑宽
    const W = Math.min(R.width + 2 * M, d.clientWidth - Math.max(0, x0)), cut = Math.max(0, -x0); q.b.x -= cut; q.x -= cut; const top = Math.max(0, -y0); q.b.y -= top; q.y -= top; put(page, x0 + cut, y0 + top, W, Math.min(R.height + 2 * M - top, d.scrollHeight - y0 - top), (c, T) => { const f = (T * 1000) / tap.ms; if (f >= 1) return false; tap.draw(c, f, T, q); return undefined; });
    if (tap.move && t.tagName !== 'SUMMARY') t.animate(tap.move, { duration: tap.for || 240, easing: 'ease-out' });
  }, { capture: true, passive: true });

  /* ---------- 读到哪儿了 ---------- */
  let rail: Pane | null = null, at = d.scrollTop, want = 0, vel = 0, seen = 0, alpha = 0, was = d.scrollTop, armed = true, calm = -1e9;
  const long = () => d.scrollHeight - d.clientHeight, bar = () => { const H = Math.min(d.clientHeight - 120, 640); return { x: d.clientWidth - 50, y: 74, w: 46, h: H }; };
  const end = () => { const fin = FINALES[flair], b = bar(), W = Math.min(260, d.clientWidth), H = 250, x = d.clientWidth - W, y = Math.min(d.clientHeight - H, b.y + b.h - H + 40), I = inkIn(d); calm = performance.now(); buzz('tap'); put(glass, x, y, W, H, (c, T) => { const f = (T * 1000) / fin.ms; if (f >= 1) return false; fin.draw(c, W, H, b.x + b.w - 11 - x, b.y + b.h - 8 - y, f, T, I); return undefined; }); };
  on('scroll', () => {
    const now = performance.now(), y = d.scrollTop, all = long(); if (all < 260) return; want = clamp(y / all); vel += ((y - was) / 34 - vel) * 0.5; was = y; seen = now; if (want < 0.86) armed = true; if (want > 0.995 && armed && now - calm > 5000 && pull.k < 1) { armed = false; end(); }
    if (rail || !mine()) return; at = want; const b = bar(), I = inkIn(d); alpha = 0; rail = put(glass, b.x, b.y, b.w, b.h, (c, T, dt) => { const idle = performance.now() - seen; at += (want - at) * Math.min(1, dt * 13); vel *= Math.exp(-dt * 7); alpha += ((idle < 750 ? 1 : 0) - alpha) * Math.min(1, dt * (idle < 750 ? 11 : 4.5)); if (idle > 750 && alpha < 0.02) return false; c.globalAlpha = alpha; if (alpha < 0.99) rail!.cv.style.opacity = alpha.toFixed(3); else rail!.cv.style.opacity = ''; c.globalAlpha = 1; RAILS[flair](c, b.w, b.h, at, T, clamp(vel, -1, 1), I); return undefined; }, () => { rail = null; });
  });

  /* ---------- 翻到头还往外拽 ---------- */
  const P = PULLS[flair], pull = { k: 0 }, K = 128, FULL = 74, body = () => d.querySelector<HTMLElement>('.record-body'); let g: { id: number; y: number; over: number; side: 'top' | 'bottom'; on: boolean; x: number; got: number; said: boolean } | null = null, strip: Pane | null = null, count = 0, freed = 0;
  const say = (ms = 0) => { if (sig) setTimeout(() => { if (d.isConnected && mine()) crack(d, sig, 'pull'); }, ms); };
  const reach = (over: number) => K * (1 - Math.exp(-Math.max(0, over - 14) / 150));
  function show(side: 'top' | 'bottom', q: { x: number }) {
    strip?.end(); const b = body(); if (!b) return; const H = 240, W = d.clientWidth, I = inkIn(d), own = P.end === side, y = side === 'top' ? b.getBoundingClientRect().top - d.getBoundingClientRect().top - pull.k : d.clientHeight - H, n = own ? count : 0; let gone = -1, won = false, held = 0;
    strip = put(glass, 0, y, W, H, (c, T, dt) => { if (g?.on) { held = pull.k >= FULL ? held + dt : 0; if (pull.k >= FULL && !g.got) { g.got = performance.now(); buzz('tick'); } if (pull.k < FULL - 10) g.got = 0; if (own && P.hold && held > P.hold && !g.said) { g.said = true; say(); buzz('tap'); b.animate([0, 1, -1, 1, -1, 0].map((v) => ({ rotate: `${v * 0.5}deg` })), { duration: 380, iterations: 3 }); } } else if (gone < 0) { gone = T; won = freed >= FULL; }
      const rel = gone < 0 ? -1 : T - gone, k = rel < 0 ? pull.k : freed * (1 - Math.min(1, rel / 0.3)) ** 3; if (rel > (won && own ? (P.stay || 0) / 1000 : 0.3) && rel >= 0.3) return false; const tug: Tug = { k, x: q.x, t: T, I, held, rel, won, n }; if (own) P.draw(c, W, H, tug); else film(c, W, H, tug, side === 'top'); return undefined; }, () => { strip = null; });
  }
  const pullOff = () => {
    if (!g) return; const me = g; g = null; const b = body(); if (!me.on || !b) return; freed = pull.k; pull.k = 0; b.style.translate = ''; delete d.dataset.pulling; const own = P.end === me.side, sgn = me.side === 'top' ? 1 : -1, back = () => b.animate([{ translate: `0 ${sgn * freed}px` }, { translate: '0 0' }], { duration: 460, easing: 'cubic-bezier(.2, 1.25, .35, 1)' }); if (!own || freed < FULL) return void back();
    const n = count++; P.go({ body: b, d, k: freed, x: me.x, I: inkIn(d), H: d.clientHeight, W: d.clientWidth, n, sky: (ms, f) => void put(glass, 0, 0, d.clientWidth, d.clientHeight, (c, T) => { const v = (T * 1000) / ms; if (v >= 1) return false; f(c, d.clientWidth, d.clientHeight, v, T); return undefined; }), feel: (how, ms = 0) => void setTimeout(() => buzz(how), ms), say: (ms = 0) => { if (!P.hold) say(ms); }, top: () => d.scrollTo({ top: 0, behavior: 'smooth' }) });
  };
  on<TouchEvent>('touchstart', (e) => { if (g?.on) return pullOff(); g = null; const t = e.touches[0], el = e.target as HTMLElement; if (e.touches.length > 1 || !mine() || el.closest('.grab, .dhead, input, textarea, select, .hot, [data-sort-handle]')) return; g = { id: t.identifier, y: t.clientY, over: 0, side: 'bottom', on: false, x: t.clientX - d.getBoundingClientRect().left, got: 0, said: false }; });
  on<TouchEvent>('touchmove', (e) => {
    if (!g) return; const t = [...e.touches].find((q) => q.identifier === g!.id); if (!t || e.touches.length > 1 || d.dataset.paging !== undefined || d.dataset.play !== undefined) return pullOff(); const dy = t.clientY - g.y; g.y = t.clientY; g.x = t.clientX - d.getBoundingClientRect().left; const y = d.scrollTop, all = d.scrollHeight - d.clientHeight, top = y <= 0.5, low = y >= all - 1;
    if (g.over <= 0) { if (top && dy > 0) g.side = 'top'; else if (low && dy < 0) g.side = 'bottom'; else return; } g.over += g.side === 'top' ? dy : -dy; if ((g.side === 'top' && !top) || (g.side === 'bottom' && !low && !g.on)) g.over = 0; const b = body(); if (!b) return; pull.k = reach(g.over); if (!g.on) { if (pull.k < 3) return; g.on = true; d.dataset.pulling = ''; show(g.side, g); }
    b.style.translate = `0 ${(g.side === 'top' ? 1 : -1) * pull.k}px`;
  });
  on('touchend', pullOff); on('touchcancel', pullOff); offs.push(() => { const b = body(); if (b) b.style.translate = ''; delete d.dataset.pulling; });
  return () => { offs.forEach((f) => f()); };
}

/** 翻页：旧的那一页照 TA 的脾气走。没住人的、动效关了的返回 0，照老样子翻 */
export function leaveBy(d: HTMLElement, box: HTMLElement, page: HTMLElement, R: DOMRect, dir: -1 | 1, from: number): number { const f = flairIn(d); return f && moving() ? leave(f, { box, page, R, dir, from, I: inkIn(d), thud: (ms) => void setTimeout(() => buzz('thud'), ms) }) : 0; }
/** 关上：整张面板照 TA 的脾气走 */
export function closeBy(d: HTMLElement, dragged: boolean): Shut | null { const f = flairIn(d); return f && !dragged && moving() && !document.hidden ? shutBy(f, d, layer(), inkIn(d), (ms) => void setTimeout(() => buzz('thud'), ms)) : null; }
