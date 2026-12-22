// 把名录和画法拼起来，以及“画一帧”的入口（只在后台线程里用）。
import { hump, out, seg, back, type Brush } from './kit';
import { beast, sky, weapon } from './figures';
import { ELEMENTS } from './elements';
import { COMBAT } from './combat';
import { CRAFT } from './craft';
import { CATALOG, type Aura, type MoveId, type MoveInfo } from './catalog';

/** 一招怎么画 */
export type Draw = {
  /** 平时淡淡地待着 */
  idle(b: Brush): void;
  /** 放出来那一下，q 从 0 到 1 */
  hit(b: Brush, q: number): void;
};
export type Move = MoveInfo & Draw;
const DRAW: Record<string, Draw> = { ...ELEMENTS, ...COMBAT, ...CRAFT };
export const MOVES: Record<string, Move> = Object.fromEntries(Object.entries(CATALOG).map(([id, x]) => [id, { ...x, ...DRAW[id] }]));

export const wear = (b: Brush, x: Aura) => { if (x.own !== undefined) { b.hue = x.own; b.hue2 = (x.own + 44) % 360; } };
export const tint = (b: Brush, id: MoveId, k = 1) => { const m = MOVES[id] || MOVES.starry; b.hue = m.hue; b.hue2 = m.hue2 ?? m.hue; b.sat = m.sat ?? 80; b.k = k; return m; };

/** 平时的一帧。figure：要不要画星座 / 星兽（位置够大才画得清）；grown：星座连线连到哪儿了 */
export function drawIdle(b: Brush, x: Aura, k = 1, figure = true, grown = 1, side?: [number, number, number] | null) {
  const m = tint(b, x.main, k), { cx, cy, R } = b;
  wear(b, x);
  const own = figure && (x.sky || x.beast);
  if (own) {
    // 有星座或星兽的：它当主角，招式退到后面淡一些
    b.k = k * 0.62; m.idle(b); b.k = k;
    if (x.sky) sky(b, x.sky, cx, cy, R * 1.02, grown, 0.95); else if (x.beast) beast(b, x.beast, cx, cy, R, grown, 0.85);
  } else m.idle(b);
  // 副招：只借它一点味道，缩在角落
  const s = x.sub[0];
  if (s && MOVES[s] && side !== null) { const wide = b.w > b.h * 1.8; b.at(...(side || [wide ? cx - R * 2.5 : b.w * 0.2, wide ? cy : b.h * 0.2, R * (wide ? 0.62 : 0.5)] as [number, number, number])); tint(b, s, k * 0.5).idle(b); b.at(cx, cy, R); }
}

/** 放招的一帧：p 从 0 到 1。前三成蓄力（星座连线、星兽现身、光往中间聚），然后放出去 */
export function drawCast(b: Brush, x: Aura, id: MoveId, p: number) {
  const m = tint(b, id), { cx, cy, R } = b, own = id === x.main, v = hump(p, 0, 0.3, 1.02);
  if (own) wear(b, x);
  if (own && x.sky) sky(b, x.sky, cx, cy - R * 0.1, R * 1.5, seg(p, 0, 0.34), v * (p < 0.4 ? 1 : 0.7), 1.25);
  if (own && x.beast) beast(b, x.beast, cx, cy - R * 0.1, R * 1.35 * (0.9 + 0.1 * out(seg(p, 0, 0.4))), seg(p, 0, 0.32), hump(p, 0, 0.3, 0.72) * 0.95);
  const c = seg(p, 0, 0.34);
  if (!own || (!x.sky && !x.beast)) { b.k = hump(p, 0, 0.2, 0.36); if (b.k > 0) m.idle(b); b.k = 1; } // 没有星座和星兽的，蓄力时先亮出招式的样子
  if (c < 1) { b.gather(c, 34); b.arc(cx, cy, R * (1.9 - 1.6 * out(c))).neon(1.6 * b.z, hump(c, 0, 0.6, 1) * 0.8); b.glow(cx, cy, R * (0.2 + c * 0.8), c * (1 - seg(c, 0.9, 1)) * 0.8, 72); }
  if (own && x.weapon) { const e = seg(p, 0.16, 0.46); if (e > 0 && e < 1) weapon(b, x.weapon, cx, cy, R * 1.05 * back(seg(e, 0, 0.4)), -0.95 + 1.9 * out(seg(e, 0.45, 0.8)), hump(e, 0, 0.3, 1) * 1.2, seg(e, 0, 0.5)); }
  if (p > 0.3) m.hit(b, seg(p, 0.3, 1));
}
