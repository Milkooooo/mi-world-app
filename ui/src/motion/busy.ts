// “界面正忙”信号：切页、滚动、弹层开合的那一小会儿，星空背景先停笔，把手机的力气让给前台。
let busyUntil = 0;

export function markBusy(ms: number) {
  busyUntil = Math.max(busyUntil, performance.now() + ms);
}

export const isBusy = (now = performance.now()) => now < busyUntil;

// 任何页面滚动都算“忙”（scroll 事件不冒泡，所以在捕获阶段统一听）
if (typeof document !== 'undefined') {
  document.addEventListener('scroll', () => markBusy(180), { capture: true, passive: true });
  document.addEventListener('touchstart', () => markBusy(250), { capture: true, passive: true });
}
