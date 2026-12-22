// 长列表分批画：先画第一屏（切页动画开始时只用排这么点），之后每帧在后台补一批，直到补齐。
// 补的时候用 startTransition：React 边渲染边让出主线程，手指的操作和动画不会被卡住；
// 分批提交，每次往页面里插的卡片不多，不会有一下子很长的停顿。
import { startTransition, useEffect, useState, type RefObject } from 'react';
import { isBusy } from '../motion/busy';

export function useProgressive(total: number, first = 12, step = 24): number {
  const [n, setN] = useState(first);
  useEffect(() => {
    if (n >= total) return;
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => startTransition(() => setN((x) => x + step))); });
    return () => cancelAnimationFrame(id);
  }, [n, total, step]);
  return Math.min(n, total);
}

/**
 * 趁空闲把还没滚到的卡片先排好版。
 * 卡片刚出现时用 content-visibility 只排屏幕里的，进页面才快；但那样滚起来是边滚边排，会掉帧。
 * 所以等画面静下来，再一次几张地排完；手指一碰、页面一动就让开。key 变了（换了样子、换了筛选）就重新来一轮。
 */
export function useWarm(box: RefObject<HTMLElement | null>, selector: string, key: string, each = 4) {
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      if (!box.current) return;
      if (isBusy()) { timer = window.setTimeout(tick, 120); return; }
      const rest = box.current.querySelectorAll(`${selector}:not(.laid)`);
      for (let i = 0; i < rest.length && i < each; i++) rest[i].classList.add('laid');
      if (rest.length > each) timer = window.setTimeout(tick, 32);
    };
    timer = window.setTimeout(tick, 450);
    return () => clearTimeout(timer);
  }, [box, selector, key, each]);
}
