// 弹层叠放的次序，和底部提示坐在哪。
// 弹层一开，浏览器会把它外面的东西全冻住：看得见、摸不着。提示要能划走，就得坐进最上面那个弹层里；弹层收了再挪回来。
import { moving } from './level';

const stack: HTMLElement[] = [];
let seat: HTMLDivElement | null = null;

/** 装提示的那个盒子（只有一个，跟着弹层搬家） */
export function toastSeat(): HTMLDivElement {
  if (seat) return seat;
  seat = document.createElement('div');
  seat.className = 'toast';
  seat.popover = 'manual';
  seat.setAttribute('role', 'status');
  // 在提示上按、划，不能被下面的弹层当成在按它
  for (const n of ['pointerdown', 'click', 'touchstart', 'touchmove']) seat.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
  document.body.append(seat);
  return seat;
}

/** 现在最上面的那个弹层 */
export const topModal = (): HTMLElement | null => stack[stack.length - 1] || null;

/** 坐到最上面那一层，并排到所有弹层前面；没有提示就收起来。
    有弹层时坐在屏幕顶上那条空处：弹层的按钮都在下半截，坐老地方正好压住 */
export function raiseToasts() {
  const s = toastSeat(), home = stack[stack.length - 1] || document.body;
  if (s.parentNode !== home || !s.childElementCount) try { s.hidePopover?.(); } catch { /* 本来就没开 */ }
  if (s.parentNode !== home) home.append(s);
  const up = home !== document.body;
  if (s.classList.contains('up') !== up) {
    s.classList.toggle('up', up);
    if (s.childElementCount && moving()) s.animate([{ opacity: 0, transform: `translateY(${up ? -14 : 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
  if (s.childElementCount) try { s.showPopover?.(); } catch { /* 已经开着；或者浏览器太老，就当普通浮层 */ }
}

export function openModal(d: HTMLDialogElement) {
  if (!d.open) d.showModal();
  if (!stack.includes(d)) stack.push(d);
  raiseToasts();
}

/** 弹层收起，或者整个被拿掉以前都要调，不然提示会跟着一起没了 */
export function closeModal(d: HTMLDialogElement) {
  const i = stack.indexOf(d);
  if (i >= 0) { stack.splice(i, 1); raiseToasts(); }
  if (d.open) d.close();
}
