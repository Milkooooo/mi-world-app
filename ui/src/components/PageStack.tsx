// 页面层：每一页是一张自己滚动的“卡片层”，叠成一摞。
// · 往里走：新页从右边滑进来，盖在旧页上；旧页往左让一点再淡出，但不卸载，滚动位置也留着。
// · 返回：上面那页滑走，下面那页原样露出来（不用重新渲染，滚动位置还在原处）。
// · 底部导航切换：淡出淡入（换的是“栏目”，不是往深处走）。
// 动画用 Web Animations（transform + opacity），交给显卡合成，主线程正忙着排新页面也不会卡住动画。
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { markBusy } from '../motion/busy';
import type { MotionLevel } from '../motion/level';
import { RouteContext } from '../route';
import { PAGE_ID, useMi, type Route } from '../store';
import { ErrorBoundary } from './ErrorBoundary';

type Kind = 'push' | 'pop' | 'tab';
type Spec = { enter: Keyframe[]; enterMs: number; leave: Keyframe[]; leaveMs: number; leaveOnTop: boolean; delay?: number };

const OUT = 'cubic-bezier(.16, 1, .3, 1)'; // 先快后慢，落地很轻
// 退场一开始就淡得很快：旧页先让开，新页紧跟着进来，两页的字不会叠在一起（页面是透明的，背后是星空）
const LEAVE = 'cubic-bezier(.25, .6, .45, 1)';
const X = (px: number) => `translate3d(${px}px, 0, 0)`;

/** 底部导航的先后：往右边的栏目去，就从右边进来 */
const TABS = ['home', 'worlds', 'timeline', 'people', 'archive'];

function spec(level: MotionLevel, kind: Kind, dir: number): Spec | null {
  if (level === 'off') return null;
  if (level === 'soft') return { enter: [{ opacity: 0 }, { opacity: 1 }], enterMs: 200, leave: [{ opacity: 1 }, { opacity: 0 }], leaveMs: 130, leaveOnTop: kind === 'pop' };
  if (kind === 'push') return { enter: [{ opacity: 0, transform: X(44) }, { opacity: 1, transform: 'none' }], enterMs: 420, delay: 60, leave: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: X(-22) }], leaveMs: 170, leaveOnTop: false };
  if (kind === 'pop') return { enter: [{ opacity: 0, transform: X(-22) }, { opacity: 1, transform: 'none' }], enterMs: 400, delay: 60, leave: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: X(44) }], leaveMs: 170, leaveOnTop: true };
  // 换栏目：新页立刻就开始进来，中间不留一段黑
  return { enter: [{ opacity: 0, transform: X(30 * dir) }, { opacity: 1, offset: 0.45 }, { opacity: 1, transform: 'none' }], enterMs: 300, leave: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: X(-18 * dir) }], leaveMs: 110, leaveOnTop: false };
}

type Trans = { from: number; to: number; kind: Kind; n: number };
const uidOf = (r: Route) => r.uid ?? 0;

export function PageStack({ render }: { render: (r: Route) => ReactNode }) {
  const stack = useMi((s) => s.stack);
  const level = useMi((s) => s.motion);
  const go = useMi((s) => s.go);
  const [seen, setSeen] = useState(stack);
  /** 已经出栈、还在播退场动画的页面 */
  const [ghosts, setGhosts] = useState<Route[]>([]);
  /** 还在栈里、但被新页面盖住、正在淡出的页面（播完就藏起来） */
  const [fading, setFading] = useState<number[]>([]);
  const [trans, setTrans] = useState<Trans | null>(null);
  const els = useRef(new Map<number, HTMLElement>());
  const scrolls = useRef(new Map<number, number>());
  /** 正在播的这一轮切页：动画 + 收尾。新一轮开始时先把它整个撤掉 */
  const current = useRef<{ anims: Animation[]; done: () => void } | null>(null);

  // 栈变了：在这一次渲染里就算出谁进谁出（旧页面不能先被卸载掉）
  if (seen !== stack) {
    const oldTop = seen[seen.length - 1];
    const newTop = stack[stack.length - 1];
    const inNew = (r: Route) => stack.some((s) => uidOf(s) === uidOf(r));
    const inOld = (r: Route) => seen.some((s) => uidOf(s) === uidOf(r));
    setSeen(stack);
    if (oldTop && uidOf(oldTop) !== uidOf(newTop)) {
      const back = inOld(newTop);
      const kind: Kind = back ? (oldTop.via === 'tab' ? 'tab' : 'pop') : newTop.via === 'tab' ? 'tab' : 'push';
      setGhosts((g) => [...g.filter((r) => !inNew(r)), ...(inNew(oldTop) ? [] : [oldTop])]);
      setFading((f) => [...f.filter((u) => stack.some((s) => uidOf(s) === u) && u !== uidOf(newTop)), ...(inNew(oldTop) ? [uidOf(oldTop)] : [])]);
      setTrans({ from: uidOf(oldTop), to: uidOf(newTop), kind, n: (trans?.n || 0) + 1 });
    }
  }

  const top = stack[stack.length - 1];
  const ghostIds = new Set(ghosts.map(uidOf));

  useLayoutEffect(() => {
    if (!trans) return;
    // 上一轮还没播完就又切了：撤掉它的动画（不是快进，快进会把淡出的那一页又停在透明），立刻收尾
    const prev = current.current;
    current.current = null;
    if (prev) { for (const a of prev.anims) a.cancel(); prev.done(); }

    const enter = els.current.get(trans.to);
    const leave = els.current.get(trans.from);
    // 测试和排查用：最近几次切页
    const log = ((window as unknown as { __miTrans?: unknown[] }).__miTrans ||= []);
    log.push({ from: trans.from, to: trans.to, kind: trans.kind, enter: enter?.dataset.page, leave: leave?.dataset.page });
    if (log.length > 12) log.shift();
    if (leave) scrolls.current.set(trans.from, leave.scrollTop);
    const saved = scrolls.current.get(trans.to);
    if (enter && saved) enter.scrollTop = saved;
    window.dispatchEvent(new CustomEvent('mi:page'));

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (leave) leave.style.zIndex = '';
      if (enter) enter.style.zIndex = '';
      setGhosts((g) => g.filter((r) => uidOf(r) !== trans.from));
      setFading((f) => f.filter((u) => u !== trans.from));
    };
    const dir = TABS.indexOf(enter?.dataset.page || '') < TABS.indexOf(leave?.dataset.page || '') ? -1 : 1;
    const s = spec(level, trans.kind, dir);
    if (!s || !enter || typeof enter.animate !== 'function') { done(); return; }
    markBusy(Math.max(s.enterMs + (s.delay || 0), s.leaveMs) + 80);
    enter.style.zIndex = s.leaveOnTop ? '1' : '2';
    if (leave) leave.style.zIndex = s.leaveOnTop ? '2' : '1';
    const a1 = enter.animate(s.enter, { duration: s.enterMs, delay: s.delay || 0, easing: OUT, fill: 'backwards' });
    const a2 = leave?.animate(s.leave, { duration: s.leaveMs, easing: LEAVE, fill: 'forwards' });
    const anims = [a1, ...(a2 ? [a2] : [])];
    const mine = { anims, done };
    current.current = mine;
    Promise.all(anims.map((a) => a.finished)).then(() => {
      if (current.current !== mine) return; // 已经被下一轮撤掉、收过尾了
      current.current = null;
      // 先把退场那页藏好，再撤动画。反过来的话，它会不透明地闪回来一两帧（手机上主线程一忙就看得见）
      leave?.classList.add('stashed');
      for (const a of anims) a.cancel();
      done();
    }, () => { /* 被撤掉了：收尾已经做过 */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trans?.n]);

  const layers = [...stack, ...ghosts.filter((g) => !stack.some((s) => uidOf(s) === uidOf(g)))];
  return (
    <>
      {layers.map((r) => {
        const uid = uidOf(r);
        const isTop = uid === uidOf(top);
        const shown = isTop || ghostIds.has(uid) || fading.includes(uid);
        return (
          <section key={uid} ref={(el) => { if (el) els.current.set(uid, el); else els.current.delete(uid); }}
            id={isTop ? PAGE_ID[r.page] : undefined} data-page={r.page}
            className={'page' + (isTop ? ' active' : '') + (shown ? '' : ' stashed') + (isTop ? '' : ' behind')}
            aria-hidden={isTop ? undefined : true} inert={!isTop}>
            <RouteContext.Provider value={r}>
              <ErrorBoundary onReset={() => go('home')}>{render(r)}</ErrorBoundary>
            </RouteContext.Provider>
          </section>
        );
      })}
    </>
  );
}
