// 白天 ↔ 黑夜：新的颜色从手指点的地方像水一样漫开，盖住旧的。
// 用浏览器自带的“视图过渡”：旧画面拍一张照垫在底下，新画面裁成一个越来越大的圆。不支持的手机就直接换。
import { flushSync } from 'react-dom';
import { burst } from './burst';
import { markBusy } from './busy';
import { moving } from './level';

type Transition = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
let live: Transition | null = null;

export function reveal(change: () => void, at?: { x: number; y: number }) {
  const start = (document as unknown as { startViewTransition?: (f: () => void) => Transition }).startViewTransition;
  if (!at || !moving() || !start || document.hidden) return change();
  const root = document.documentElement, { x, y } = at, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  live?.skipTransition(); // 连着点：上一次直接到头
  markBusy(760);
  root.classList.add('theming');
  const t = start.call(document, () => flushSync(change));
  live = t;
  t.ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.45, .05, .3, 1)', pseudoElement: '::view-transition-new(root)' });
    burst(x, y, { bits: ['star', 'spark', 'dot'], hue: root.dataset.miTheme === 'night' ? 262 : 44, n: 16, power: 240, size: 7, up: 0 });
  }, () => { /* 被跳过了，颜色已经换好 */ });
  const over = () => { if (live !== t) return; live = null; root.classList.remove('theming'); };
  t.finished.then(over, over);
}
