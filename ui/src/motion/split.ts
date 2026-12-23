// 把正开着的页面真的切成两半：浏览器给页面拍两张一样的照，一张只留刀口这边，一张只留那边，各往一边挪。
// 不支持的手机就只有特效自己裂开。特效那一层单独拎出来盖在上面，照样在动。
import { openAt, type Cut } from '../fx/cut';
import { markBusy } from './busy';

type Transition = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
/** p：这一刻走到几成；ms：整招多久。返回的函数用来马上收场 */
export function splitPage(c: Cut, p: number, ms: number): () => void {
  const start = (document as unknown as { startViewTransition?: (f: () => void) => Transition }).startViewTransition, root = document.documentElement;
  if (!start || document.hidden || root.classList.contains('theming')) return () => undefined;
  const t0 = performance.now(), W = innerWidth, H = innerHeight, x = c.x * W, y = c.y * H, u = Math.cos(c.ang), v = -Math.sin(c.ang), nx = v, ny = -u, far = (W + H) * 1.5;
  root.classList.add('sliced');
  const t = start.call(document, () => undefined), runs: Animation[] = [];
  // 动画挂在整个页面上，页面合好了它也不会自己走：不收掉，下次切日夜时会跟着冒出来
  let done = false;
  const over = () => { done = true; root.classList.remove('sliced'); for (const a of runs.splice(0)) a.cancel(); };
  t.ready.then(() => {
    if (done) return;
    // 拍照花掉的时间也算进去，免得和特效对不上
    const now = p + (performance.now() - t0) / ms, left = Math.max(60, (c.end - now) * ms), N = 40;
    markBusy(left + 80);
    for (const [side, el] of [[1, 'old'], [-1, 'new']] as const) {
      const a = [x + u * far, y + v * far], b = [x - u * far, y - v * far], q = (g: number[]) => `${g[0] + nx * side * far}px ${g[1] + ny * side * far}px`;
      const clipPath = `polygon(${a[0]}px ${a[1]}px, ${b[0]}px ${b[1]}px, ${q(b)}, ${q(a)})`;
      runs.push(root.animate(Array.from({ length: N + 1 }, (_, i) => { const o = i === N ? 0 : openAt(c, now + ((c.end - now) * i) / N), g = c.gap * o * H, s = c.slide * o * H; return { clipPath, transform: `translate(${(nx * g + u * s) * side}px, ${(ny * g + v * s) * side}px)` }; }), { duration: left, fill: 'both', pseudoElement: `::view-transition-${el}(root)` }));
    }
  }, over);
  t.finished.then(over, over);
  return () => { t.skipTransition(); over(); };
}
