// 下拉同步：翻到最顶上再往下拉，顶栏底下聚起一颗小星星；拉够了松手，就去云端看一眼有没有新的。
// 只有页面停在最顶上时才去拦“手指往下”这个动作；一离开顶上就撤掉，平时翻页一点不受影响。
// 别改成用样式（touch-action）来拦：那样每次离开、回到顶上，整页的样式都要重算，慢手机上会顿 100 毫秒。
import { useEffect, useRef, useState } from 'react';
import { revisionOf } from '../data/sync';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { markBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { rubber } from '../motion/spring';
import { useMi } from '../store';

const FAR = 66, REST = 58; // 拉到多远算够；去看的时候停在哪儿
const STAR = 'M0 -13L3.7 -4.6L12.8 -4L5.8 1.8L8 10.7L0 5.9L-8 10.7L-5.8 1.8L-12.8 -4L-3.7 -4.6Z';
type Step = 'pull' | 'ready' | 'busy' | 'done' | 'bad';
const SAY: Record<Exclude<Step, 'done'>, string> = { pull: '下拉，看看云端有没有新的', ready: '松手就去看', busy: '正在翻云端…', bad: '没连上，等会儿再试' };

export function PullSync() {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<Step>('pull'), [found, setFound] = useState('');
  useEffect(() => {
    const main = document.querySelector('main')!, el = box.current!;
    let page: HTMLElement | null = null, id = -1, x0 = 0, y0 = 0, on = false, far = false, busy = false, home: ReturnType<typeof setTimeout> | undefined;

    /** 在最顶上往下拉，本来也没什么可滚的：拦下来归我们。往上翻、横着划、双指都不拦 */
    const block = (e: TouchEvent) => { if (on || page && !busy && e.touches.length === 1 && e.cancelable && page.scrollTop <= 0 && lean(e.touches[0])) e.preventDefault(); };
    const lean = (t: Touch) => t.clientY - y0 > 2 && t.clientY - y0 >= Math.abs(t.clientX - x0);
    let armed = false, calm: ReturnType<typeof setTimeout> | undefined;
    const arm = (yes: boolean) => { if (yes === armed) return; armed = yes; if (yes) main.addEventListener('touchmove', block, { passive: false }); else main.removeEventListener('touchmove', block); };
    /** 页面停稳了再看要不要拦：换这个开关浏览器要重新量一遍，滚到一半换会顿一下 */
    const mark = (ms = 160) => { clearTimeout(calm); calm = setTimeout(() => { if (id < 0) arm((main.querySelector('.page.active')?.scrollTop ?? 1) <= 0); }, ms); };
    const rolled = (e: Event) => { if ((e.target as HTMLElement).classList?.contains('page')) mark(); };
    const put = (d: number, ease = false) => {
      el.style.setProperty('--d', d.toFixed(1) + 'px');
      el.style.setProperty('--q', Math.min(1, d / FAR).toFixed(3));
      el.classList.toggle('show', d > 0);
      if (!page) return;
      page.style.transition = ease && motionLevel() !== 'off' ? 'transform .38s cubic-bezier(.2, .9, .3, 1)' : '';
      page.style.transform = d > 0 ? `translate3d(0, ${d.toFixed(1)}px, 0)` : '';
    };
    const away = () => {
      const p = page;
      el.classList.add('leaving');
      put(0, true); el.classList.add('show');
      home = setTimeout(() => { el.classList.remove('leaving', 'show'); if (p) p.style.transition = ''; page = null; busy = false; setStep('pull'); mark(0); }, motionLevel() === 'off' ? 0 : 380);
    };
    const run = async () => {
      busy = true;
      setStep('busy');
      put(REST, true);
      const s = useMi.getState(), was = revisionOf(s.archive), t = performance.now();
      await s.sync();
      const now = useMi.getState(), ok = !!now.syncEnd?.ok, slow = 620 - (performance.now() - t);
      if (slow > 0 && motionLevel() !== 'off') await new Promise((r) => setTimeout(r, slow)); // 太快了反而看不清发生了什么
      setFound(revisionOf(now.archive) === was ? '都是最新的' : '有新内容，收好了');
      setStep(ok ? 'done' : 'bad');
      buzz(ok ? 'done' : 'nope');
      if (ok) burstAt(el.querySelector('svg'), { bits: ['star', 'spark', 'dot'], hue: 46, n: 14, power: 170, size: 6, up: 20 });
      home = setTimeout(away, ok ? 640 : 1300);
    };

    const down = (e: PointerEvent) => {
      if (busy || !e.isPrimary || e.pointerType === 'mouse' || useMi.getState().overview) return;
      const t = e.target as HTMLElement, p = t.closest<HTMLElement>('.page.active');
      if (!p || p.scrollTop > 0 || t.closest('canvas, .starmap, input[type=range], textarea, [data-no-pull]')) return;
      page = p; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; on = far = false;
    };
    const move = (e: PointerEvent) => {
      if (!page || busy || e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!on) {
        if (dy < -6 || Math.abs(dx) > 14 && Math.abs(dx) > dy) { page = null; return; }
        if (dy < 14 || dy < Math.abs(dx) * 1.4) return;
        if (page.scrollTop > 0 || document.querySelector('.sorting, .sort-ghost, dialog[open]')) { page = null; return; }
        on = true; y0 += 14;
      }
      markBusy(200);
      const d = rubber(Math.max(0, e.clientY - y0) * 0.72, 210), was = far;
      far = d >= FAR;
      if (far !== was) { buzz('tick'); setStep(far ? 'ready' : 'pull'); }
      put(d);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === id) { id = -1; mark(); }
      else return;
      if (!page || busy) return;
      if (!on) { page = null; return; }
      on = false;
      if (far && e.type === 'pointerup') void run(); else { busy = true; away(); }
    };
    // 拉到一半换页了：把旧页放回原位
    const swap = () => { if (page && !page.classList.contains('active')) { clearTimeout(home); page.style.transform = page.style.transition = ''; page = null; busy = false; el.classList.remove('leaving', 'show'); setStep('pull'); } mark(420); };
    main.addEventListener('pointerdown', down, { passive: true });
    main.addEventListener('pointermove', move, { passive: true });
    main.addEventListener('pointerup', up, { passive: true });
    main.addEventListener('pointercancel', up, { passive: true });
    main.addEventListener('scroll', rolled, { passive: true, capture: true });
    const later = () => requestAnimationFrame(swap);
    window.addEventListener('mi:page', later);
    mark();
    return () => {
      clearTimeout(home); clearTimeout(calm); arm(false);
      main.removeEventListener('pointerdown', down); main.removeEventListener('pointermove', move); main.removeEventListener('pointerup', up); main.removeEventListener('pointercancel', up);
      main.removeEventListener('scroll', rolled, true); window.removeEventListener('mi:page', later);
    };
  }, []);
  return (
    <div ref={box} className="pull" data-step={step} aria-hidden="true">
      <svg viewBox="-26 -26 52 52" width="46" height="46">
        <g className="pull-dust">{[0, 1, 2, 3, 4].map((i) => <circle key={i} r={1.5 + (i % 3) * 0.5} style={{ ['--i' as string]: i }} />)}</g>
        <g className="pull-star"><path className="pull-fill" d={STAR} /><path className="pull-line" d={STAR} pathLength={1} /></g>
        <path className="pull-tick" d="m-6.5 .5 4.4 4.6 8.6 -9.4" pathLength={1} />
      </svg>
      <small>{step === 'done' ? found : SAY[step]}</small>
    </div>
  );
}
