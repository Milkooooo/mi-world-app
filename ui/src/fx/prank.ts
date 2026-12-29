// 彩蛋露馅的那一下，界面这头要做的：冒一句话、记进彩蛋册，有几个还要动整张页面（跳闸、暂停、翻到背面……）。
// 画在最顶上单独一层，不接手指；页面本身一个字也不改，演完自己收走。
import { buzz } from '../motion/haptic';
import { layer } from '../motion/flight';
import { motionLevel, moving } from '../motion/level';
import { eggOf, SLOTS, countEggs, hatch, useEggs, type EggSlot } from './eggs';
import type { Sig } from './sig';

export type Clue = { /** 第几句：0 是露馅那一下，1 是后话 */ n?: number; /** 手指在哪儿（面板里的像素） */ at?: [number, number]; /** 让余韵先停一停 / 接着来 */ halt?: (on: boolean) => void };
/** 后话：哄好了、缓过来了 */
const AFTER: Partial<Record<Sig, Partial<Record<EggSlot, string>>>> = { tide: { two: '……好吧，原谅你了。' } };

let bubble: HTMLElement | null = null, gone: ReturnType<typeof setTimeout> | undefined;
/** 冒一句话。fresh：头一回找到，附上找到了几个；high：底下正演着，往上让一让 */
export function murmur(d: HTMLElement, sig: Sig, text: string, fresh = false, high = false) {
  bubble?.remove(); clearTimeout(gone); const box = layer(), b = document.createElement('div'), s = getComputedStyle(d); box.classList.add('egg-layer'); b.className = high ? 'egg-say high' : 'egg-say'; b.dataset.sig = sig;
  for (const v of ['--h', '--s']) { const q = s.getPropertyValue('--mn' + v.slice(1)); if (q) b.style.setProperty(v, q); }
  if (fresh) { const n = countEggs(useEggs.getState().got, sig), t = document.createElement('small'); t.innerHTML = '<i class="egg-shell" aria-hidden="true"></i>'; t.append(`找到一颗彩蛋 ${n}/${SLOTS.length}`); b.append(t); }
  const p = document.createElement('p'); [...text].forEach((c, i) => { const e = document.createElement('span'); e.textContent = c; e.style.setProperty('--i', String(i)); p.append(e); }); b.append(p);
  box.append(b); bubble = box; const ms = 2300 + text.length * 90 + (fresh ? 500 : 0); b.style.setProperty('--ms', ms + 'ms'); gone = setTimeout(() => { box.remove(); if (bubble === box) bubble = null; }, ms + 80);
}
/** 找到一颗：记下来，冒话 */
export function crack(d: HTMLElement, sig: Sig, slot: EggSlot, n = 0) { const fresh = !n && hatch(sig, slot); murmur(d, sig, (n && AFTER[sig]?.[slot]) || eggOf(sig, slot).say, fresh, slot === 'pull'); }

const shake = (d: HTMLElement, v: number, ms: number) => { d.animate(Array.from({ length: 13 }, (_, i) => { const k = v * (1 - i / 12); return { translate: `${(i % 2 ? 1 : -1) * k}px ${((i * 7) % 5 - 2) * k * 0.4}px` }; }), { duration: ms, easing: 'linear' }); };

/** 屋里黑了，手指就是手电 */
function blackout(d: HTMLElement, at: [number, number]) {
  const box = layer(), e = document.createElement('div'), r = d.getBoundingClientRect(); box.classList.add('egg-layer'); e.className = 'egg-dark'; const put = (x: number, y: number) => { e.style.setProperty('--x', x + 'px'); e.style.setProperty('--y', y + 'px'); }; put(r.left + at[0], r.top + at[1]); box.append(e);
  const go = (q: PointerEvent) => put(q.clientX, q.clientY), touch = (q: TouchEvent) => { const t = q.touches[0]; if (t) put(t.clientX, t.clientY); }; d.addEventListener('pointerdown', go, { passive: true }); d.addEventListener('pointermove', go, { passive: true }); d.addEventListener('touchmove', touch, { passive: true });
  const end = () => { box.remove(); d.removeEventListener('pointerdown', go); d.removeEventListener('pointermove', go); d.removeEventListener('touchmove', touch); };
  e.addEventListener('animationend', end); setTimeout(end, 6200); setTimeout(() => buzz('tick'), 4900); setTimeout(() => buzz('tap'), 5250);
}
/** 整页停住：松开再点一下才接着走，等久了自己也会走 */
function pause(d: HTMLElement, halt?: (on: boolean) => void) {
  if (d.classList.contains('egg-paused')) return; const box = layer(); box.classList.add('egg-layer'); box.innerHTML = '<div class="egg-pause"><b><i></i><i></i></b><span>点一下继续</span></div>'; d.classList.add('egg-paused'); halt?.(true); let over = false, eat = false;
  const down = (e: Event) => { e.stopPropagation(); eat = true; end(); }, click = (e: Event) => { if (eat) { e.preventDefault(); e.stopPropagation(); } };
  const end = () => { if (over) return; over = true; clearTimeout(t); d.classList.remove('egg-paused'); halt?.(false); buzz('tap'); box.firstElementChild?.classList.add('go'); setTimeout(() => box.remove(), 420); d.removeEventListener('pointerdown', down, true); setTimeout(() => d.removeEventListener('click', click, true), 500); };
  const t = setTimeout(end, 6500); d.addEventListener('pointerdown', down, true); d.addEventListener('click', click, true);
}
/** 整页转到背面去：字都是反的，过一会儿再转回来 */
function behind(d: HTMLElement) { const at = (a: number, z = 0) => `perspective(1200px) translateZ(${z}px) rotateY(${a}deg)`; d.animate([{ transform: at(0), easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: at(90, -160), offset: 0.12, easing: 'linear' }, { transform: at(180), offset: 0.24, easing: 'linear' }, { transform: at(180), offset: 0.76, easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: at(270, -160), offset: 0.88, easing: 'linear' }, { transform: at(360) }], { duration: 3800 }); }

export function prank(d: HTMLElement, sig: Sig, slot: EggSlot, c: Clue = {}) {
  if (motionLevel() === 'off') return; crack(d, sig, slot, c.n); if (c.n || !moving()) return; const k = sig + '.' + slot;
  if (k === 'circuit.one') blackout(d, c.at || [d.clientWidth / 2, d.clientHeight / 2]);
  else if (k === 'circuit.two') shake(d, 5, 420);
  else if (k === 'lattice.one') pause(d, c.halt);
  else if (k === 'gaze.two') d.animate([0, -13, -6, -15, -4, 0].map((y) => ({ translate: `0 ${y}px`, easing: 'ease-in-out' })), { duration: 3300 });
  else if (k === 'stomp.two') { shake(d, 11, 700); setTimeout(() => shake(d, 7, 420), 1920); }
  else if (k === 'chainfire.two') shake(d, 6, 460);
  else if (k === 'rift.two') behind(d);
}
