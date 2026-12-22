// 开屏：外壳那颗静静呼吸的八芒星，进来的一瞬间把八道光射出去，再亮出名字。
// 这时候正忙着读档案，所以整段只用显卡动画（位移、缩放、透明度），主线程再忙也不会卡；一秒半自己收走，等不及就点一下。
import { loadMotion } from './level';

const STAR = '<svg viewBox="0 0 512 512"><circle cx="256" cy="256" r="130" fill="#20242c"/><path d="M256 116v280M116 256h280M158 158l196 196M354 158L158 354" stroke="#9182ff" stroke-width="24" stroke-linecap="round"/><circle cx="256" cy="256" r="31" fill="#d9dce3"/></svg>';

export function launch() {
  if (loadMotion() !== 'full' || document.hidden) return;
  const el = document.createElement('div');
  el.className = 'launch';
  el.setAttribute('aria-hidden', 'true');
  const each = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
  el.innerHTML = each(8, (i) => `<i class="la-ray" style="--i:${i}"></i>`) + '<i class="la-ring"></i><i class="la-ring"></i><div class="la-star">' + STAR + '</div><div class="la-name">' + [...'米の世界'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('') + '</div>';
  document.body.append(el);
  const end = () => el.remove();
  el.addEventListener('animationend', (e) => { if (e.target === el) end(); });
  el.addEventListener('pointerdown', () => { el.style.animation = 'none'; el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = end; });
  setTimeout(end, 2600);
}
