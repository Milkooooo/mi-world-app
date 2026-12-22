// 白天 ↔ 黑夜：新的颜色从手指点的地方像水一样漫开，盖住旧的，一直漫到整块屏幕的边。
// 用浏览器自带的“视图过渡”：旧画面拍一张照垫在底下，新画面裁成一个越来越大的圆。不支持的手机就直接换。
// 手机最上面、最下面那两条在网页外面，裁不到：新外壳（0.15 起）会自己画同一个圆接上；老外壳就让颜色跟着光圈慢慢过渡。
import { flushSync } from 'react-dom';
import { barColor, THEME_COLOR, type Theme } from '../lib/theme';
import { burst } from './burst';
import { markBusy } from './busy';
import { moving } from './level';

type Transition = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };
type Wash = { color: string; x: number; y: number; r: number; ms: number };
const MS = 620;
let live: Transition | null = null, fading = 0;

const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** 从现在的颜色走到新颜色，分几步走完 */
function fadeBars(to: string) {
  const from = barColor(), t0 = performance.now(), a = /^#[0-9a-f]{6}$/i.test(from) ? rgb(from) : null, b = rgb(to);
  clearInterval(fading);
  if (!a) return void barColor(to);
  fading = window.setInterval(() => {
    const k = Math.min(1, Math.max(0, ((performance.now() - t0) / MS - 0.16) / 0.5)), s = k * k * (3 - 2 * k);
    barColor('#' + a.map((v, i) => Math.round(v + (b[i] - v) * s).toString(16).padStart(2, '0')).join(''));
    if (k >= 1) clearInterval(fading);
  }, 32);
}

export function reveal(change: () => void, theme: Theme, at?: { x: number; y: number }) {
  const start = (document as unknown as { startViewTransition?: (f: () => void) => Transition }).startViewTransition;
  const root = document.documentElement, color = THEME_COLOR[theme];
  live?.skipTransition(); // 连着点：上一次直接到头
  if (!at || !moving() || !start || document.hidden) { live = null; clearInterval(fading); root.classList.remove('theming'); return change(); }
  // 半径多给一截：上下那两条比网页的四个角还远，漫到最后那一下慢下来时也已经在屏幕外面了
  const { x, y } = at, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.12;
  markBusy(MS + 140);
  root.classList.add('theming');
  const t = start.call(document, () => flushSync(change));
  live = t;
  t.ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: MS, easing: 'cubic-bezier(.45, .05, .3, 1)', pseudoElement: '::view-transition-new(root)' });
    const shell = (window as unknown as { __MI_SHELL__?: { washBars?: (o: Wash) => boolean } }).__MI_SHELL__;
    if (shell?.washBars?.({ color, x: x / innerWidth, y: y / innerHeight, r: r / innerWidth, ms: MS })) barColor(color); else fadeBars(color);
    burst(x, y, { bits: ['star', 'spark', 'dot'], hue: theme === 'night' ? 262 : 44, n: 16, power: 240, size: 7, up: 0 });
  }, () => { /* 被跳过了，颜色已经换好 */ });
  const over = () => { if (live !== t) return; live = null; root.classList.remove('theming'); clearInterval(fading); barColor(color); };
  t.finished.then(over, over);
}
