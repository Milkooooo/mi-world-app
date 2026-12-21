// 长列表分批画：先画第一屏（切页动画开始时只用排这么点），之后每帧在后台补一批，直到补齐。
// 补的时候用 startTransition：React 边渲染边让出主线程，手指的操作和动画不会被卡住；
// 分批提交，每次往页面里插的卡片不多，不会有一下子很长的停顿。
import { startTransition, useEffect, useState } from 'react';

export function useProgressive(total: number, first = 12, step = 24): number {
  const [n, setN] = useState(first);
  useEffect(() => {
    if (n >= total) return;
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => startTransition(() => setN((x) => x + step))); });
    return () => cancelAnimationFrame(id);
  }, [n, total, step]);
  return Math.min(n, total);
}
