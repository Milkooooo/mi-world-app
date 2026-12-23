// 一剑把屏幕划开：什么时候切、从哪儿切、错开多少。界面那边（真的把页面切成两半）和显卡那边（缝里的另一片空间）用同一份，才对得上。
import type { Aura, MoveId } from './catalog';

export type Cut = { /** 走到几成时落刀 */ at: number; /** 刀口多斜（弧度，0 是横着切） */ ang: number; /** 刀口过屏幕哪一点（占宽、占高） */ x: number; y: number; /** 最宽张开多少、错开多少（占屏幕高） */ gap: number; slide: number; /** 什么时候开始合、什么时候合上 */ shut: number; end: number };
const BLADE = /^(sword|foil|scythe|mace|kunai)$/;
/** 这一招要不要切开屏幕。kind：手里拿的是什么 */
export function cutOf(x: Pick<Aura, 'main' | 'weapon'>, move: MoveId, kind = x.weapon): Cut | null {
  if (move === 'void' && x.main === 'void' && BLADE.test(kind || '')) return { at: 0.36, ang: 0.62, x: 0.5, y: 0.42, gap: 0.1, slide: 0.06, shut: 0.8, end: 0.88 };
  if (move === 'sword') return { at: 0.35, ang: 1.36, x: 0.5, y: 0.45, gap: 0.028, slide: 0.045, shut: 0.72, end: 0.82 };
  return null;
}
const clamp = (v: number) => Math.min(1, Math.max(0, v)), back = (v: number) => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2;
/** 走到 p 时张开几成（会先绷一下再弹开，合上时越来越快） */
export function openAt(c: Cut, p: number) {
  if (p <= c.at || p >= c.end) return 0;
  const hold = 0.018, a = clamp((p - c.at - hold) / 0.11), z = clamp((p - c.shut) / (c.end - c.shut));
  return (0.05 * clamp((p - c.at) / hold) + 0.95 * (a > 0 ? back(a) : 0)) * (1 - z * z * z);
}
