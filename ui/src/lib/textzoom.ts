// 手机系统里把字号调大后，安卓会把 App 里的字统一放大，可是写死的宽高不变，字就会挤出卡片。
// 这里量出实际放大了几倍，写进 --tz；样式里跟字有关的高度都乘上它。
// 标题本来就大，再等比放大会占掉太多地方：--hz 让标题只放大一半。
export function measureText() {
  const probe = document.createElement('span');
  probe.className = 'tz-probe';
  probe.textContent = '米';
  document.body.append(probe);
  const z = probe.offsetHeight / 100;
  probe.remove();
  const tz = z > 0.6 && z < 3 ? Math.round(z * 100) / 100 : 1;
  const root = document.documentElement;
  root.style.setProperty('--tz', String(tz));
  root.style.setProperty('--hz', tz > 1 ? (Math.sqrt(tz) / tz).toFixed(3) : '1');
  root.toggleAttribute('data-big-text', tz >= 1.15);
}

/** 改系统字号不用重开 App：回到前台时再量一次 */
export function watchText() {
  measureText();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) measureText(); });
}
