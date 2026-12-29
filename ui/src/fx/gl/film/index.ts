// 十套大招：每一套都是一段从头排到尾的戏，镜头自己走，页面当成真的东西来演。
// 只认“什么元素 + 什么兵器”，不认名字。时间一律是秒，跟界面那边（震动、字幕）用同一份 SIGS。
import { SIGS, type Sig } from '../../sig';
import type { Scene } from '../scene';
import { trail } from '../sig-kit';
import { measure } from './brew';
import { bow } from './bow';
import { claw } from './claw';
import { disc } from './disc';
import { guns } from './guns';
import { kunai } from './kunai';
import { mace } from './mace';
import { scythe } from './scythe';
import { sword } from './sword';
import { water } from './water';
import { whip } from './whip';
import NEEDS from './needs.json';

const REEL: Record<Sig, (b: Scene, s: number) => void> = { circuit: whip, gaze: mace, tide: water, lattice: kunai, chainfire: guns, forge: claw, stomp: disc, vacuum: bow, overgrow: scythe, rift: sword };
/** 手指划过去撒的是什么 */
const SPR: Partial<Record<Sig, 'spark' | 'snow' | 'leaf' | 'ember'>> = { lattice: 'snow', overgrow: 'leaf', chainfire: 'ember' };
/** 台子摆在哪儿：正中，页面满屏时上下各留 2.77 */
export const seat = (w: number, h: number): [number, number, number] => [w / 2, h / 2, Math.min(w * 0.4, h * 0.1803)];
/** 这一套、这一档细法要用到哪些颜料、素材。表是真的从头演一遍记下来的（scripts/film-needs.mjs），改了画法要重记，测试会对账 */
export const needsOf = (id: Sig, tier: number): string[] => { const n = (NEEDS as unknown as Record<string, { all: string[]; by: string[][] }>)[id]; return n ? [...n.all, ...(n.by[tier] || [])] : []; };
/** 演到第几秒 */
export function roll(b: Scene, id: Sig, p: number) {
  const s = Math.min(1, Math.max(0, p)) * (SIGS[id].ms / 1000);
  // 手指的位置是照原来的台子记的，台子挪了，跟着换算
  const was = [b.cx, b.cy, b.R], Q = seat(b.w, b.h); for (const L of [b.touch, b.knock]) for (const q of L) { q.x = (was[0] + q.x * was[2] - Q[0]) / Q[2]; q.y = (Q[1] - (was[1] - q.y * was[2])) / Q[2]; }
  b.at(...Q); measure(b.w, b.h); b.seed = 0.37; b.t = 5 + s; b.k = 1; b.lit = b.amb = 1; b.folk = false; b.dense = Math.min(1, b.dense);
  REEL[id](b, s);
  if (b.touch.length) b.glass(() => trail(b, { spr: SPR[id], k: 0.8 }));
}
