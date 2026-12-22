// 震动反馈：交给安卓外壳去震（0.15.0 起的安装包才有这个本事）。旧外壳、浏览器里安静地什么都不做。
// 一共五种手感，别的地方只说“是哪一种”，具体怎么震由手机决定。
export type Buzz =
  | 'tick'   // 极轻的一格：滑杆过一格、排序换一位、拖到头
  | 'tap'    // 轻轻一下：翻面、收藏、拉抽屉
  | 'thud'   // 沉一点：拎起来、盖章、撞到一起
  | 'done'   // 两下：办成了
  | 'nope';  // 没成
type Shell = { version?: string; haptic?: (kind: Buzz) => void };
const KEY = 'mi_haptic';
const shell = () => (window as unknown as { __MI_SHELL__?: Shell }).__MI_SHELL__;

/** 这台手机上的外壳会不会震 */
export const canBuzz = () => typeof shell()?.haptic === 'function';
export function loadBuzz(): boolean { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } }
let on = loadBuzz();
export function setBuzz(v: boolean) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* ignore */ } if (v) buzz('tap'); }

let last = 0;
export function buzz(kind: Buzz) {
  if (!on) return;
  const run = shell()?.haptic, now = performance.now();
  if (!run || now - last < (kind === 'tick' ? 38 : 24)) return; // 连着来的太密，会变成一片嗡嗡声
  last = now;
  try { run(kind); } catch { /* 震不了就算了 */ }
}

/** 普通的小按钮统一在这里管：点导航、单选、开关、折叠条，都是极轻的一格 */
let ready = false;
export function startBuzz() {
  if (ready || typeof document === 'undefined') return;
  ready = true;
  document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('.nav, [role="radio"], [aria-pressed]:not(.fav, .cb-fav), .fold > summary, .drawer, .pgroup-fold')) buzz('tick'); }, { capture: true, passive: true });
}
