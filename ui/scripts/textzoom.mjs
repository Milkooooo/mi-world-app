// 模拟“手机系统字号调大”：安卓会把网页里的字统一放大，但写死的宽高不变。
// 桌面浏览器没有这个开关，所以测试时直接把样式里所有字号乘上倍数，效果一样。
import fs from 'node:fs';

const scale = (v, z) => v.replace(/(\d*\.?\d+)px/g, (_, n) => +(n * z).toFixed(3) + 'px');

export function zoomCss(css, z) {
  if (!z || z === 1) return css;
  return css
    .replace(/(^|[{;\s])font-size:([^;}]+)/g, (_, a, v) => `${a}font-size:${scale(v, z)}`)
    // font 简写：斜杠前面是字号，后面是行高（写成像素的行高不会跟着放大）
    .replace(/(^|[{;\s])font:([^;}]+)/g, (_, a, v) => { const [size, ...rest] = v.split('/'); return `${a}font:${[scale(size, z), ...rest].join('/')}`; })
    + `\nhtml{font-size:${16 * z}px}`;
}

/** 读界面包，按倍数放大字号后返回 JSON 文本 */
export function bundleText(path, z = Number(process.env.ZOOM || 1)) {
  const text = fs.readFileSync(path, 'utf8');
  if (z === 1) return text;
  const b = JSON.parse(text);
  return JSON.stringify({ ...b, css: zoomCss(b.css, z) });
}
