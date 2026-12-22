// 取景：图片在各种框里怎么摆。单独放一个文件：后台画卡面的那位也要用，它那边没有界面的东西。
/** 取景：记的是“图上的哪一点最要紧”（一般是脸；x、y 是在图上的比例），和在卡牌上放大了几倍；a：这张图的宽高比。
    不记“往左挪了多少”：卡牌是竖长的，小头像是方的，海报是横的，挪同样多，脸就跑没了。
    记住要紧的那一点，每种框自己算怎么摆，露出来的宽窄也差不多 */
export type Frame = { x: number; y: number; z: number; a: number };
export const ZOOM_MAX = 4;
/** 卡牌的宽高比；要紧的那一点落在卡牌的这个高度（中间偏上） */
export const CARD = 1 / 1.47, EYE = 0.34;
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
export const frameOf = (p?: Partial<Frame> | null): Frame | null => {
  const x = num(p?.x, 0, 1), y = num(p?.y, 0, 1), z = num(p?.z, 1, ZOOM_MAX), a = num(p?.a, 0.05, 20);
  return x === null || y === null || z === null || a === null ? null : { x, y, z, a };
};
/** 图放进一个宽高比是 b 的框：先铺满，再放大 z 倍，x、y 是对齐的比例（和 CSS 的 object-position 一个意思）。没调过的居中偏上，多半正好是脸 */
export function fit(f: Frame | null | undefined, b: number, eye?: number): { x: number; y: number; z: number } {
  if (!f) return { x: 0.5, y: 0.18, z: 1 };
  const { a } = f, inCard = Math.max(CARD / a, 1) * f.z, cover = Math.max(b / a, 1), k = Math.max(cover, (b * inCard) / CARD);
  const at = eye ?? Math.max(EYE, Math.min(0.48, EYE + (b - CARD) * 0.42)), w = a * k, h = k; // 框越扁，那一点越往正中放
  const side = (room: number, off: number) => (room > 1e-4 ? Math.max(0, Math.min(1, off / room)) : 0.5);
  return { x: side(w - b, f.x * w - b * 0.5), y: side(h - 1, f.y * h - at), z: k / cover };
}
