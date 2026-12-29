// 专属大招：元素和兵器都对得上的那几位，各有一套只有 TA 才使得出来的本事，而且都是冲着眼前这一页来的。
// 只看“什么元素 + 什么兵器”，不认名字。界面那边（页面、震动、时长）和显卡那边（画面）用同一份。
import type { Aura, MoveId } from './catalog';

export type Sig = 'circuit' | 'gaze' | 'tide' | 'lattice' | 'chainfire' | 'forge' | 'stomp' | 'vacuum' | 'overgrow' | 'rift';
export type SigInfo = { /** 招名 */ title: string; ms: number; /** 走到几成时该震一下、多重 */ beats: [number, 'tick' | 'tap' | 'thud'][]; /** 这一招不晃画面 */ calm?: boolean; /** 不用元素默认的颜色：色相、饱和度 */ tint?: [number, number]; /** 关了动效时停在哪一刻 */ pose: number };
/** 每一招都从头排到尾（见 gl/film）：秒数写实，换成“走到几成”给界面用 */
const cue = (dur: number, L: Partial<Record<'tick' | 'tap' | 'thud', number[]>>): SigInfo['beats'] => (Object.entries(L) as ['tick' | 'tap' | 'thud', number[]][]).flatMap(([k, v]) => v.map((t): SigInfo['beats'][number] => [t / dur, k])).sort((a, b) => a[0] - b[0]);
export const SIGS: Record<Sig, SigInfo> = {
  circuit: { title: '雷影', ms: 8700, pose: 0.31, beats: cue(8.7, { thud: [1.02, 1.72, 2.6, 6.28], tick: [0.4, 3.3, 3.7, 4.1, 4.5, 5.6, 5.9, 6.1, 7.04, 7.16], tap: [7.24, 7.48] }) },
  gaze: { title: '天光', ms: 9400, pose: 0.6, beats: cue(9.4, { tick: [1.42, 3.86, 5.55, 7.3], tap: [1.86, 8.32], thud: [4.77] }), calm: true, tint: [212, 30] },
  tide: { title: '潮生', ms: 8750, pose: 0.575, beats: cue(8.75, { tick: [0.42, 5.9, 6.1, 6.25, 6.45], tap: [2.92, 3.37, 3.77, 7.71], thud: [0.98, 4.19, 5.07] }) },
  lattice: { title: '凝霜', ms: 8800, pose: 0.52, beats: cue(8.8, { tap: [0.6, 2.62, 2.9, 3.12, 7.12], thud: [3.82], tick: [5.3, 5.5, 5.7, 5.85, 6.0, 6.15, 6.28] }) },
  chainfire: { title: '燎原', ms: 7500, pose: 0.655, beats: cue(7.5, { tick: [0.3, 0.52, 0.74, 0.96, 1.18, 1.4, 1.62, 5.86], tap: [2.92, 3.18, 3.33, 3.47, 3.62, 3.76, 3.91, 4.05, 5.28], thud: [3.04, 4.2, 4.62] }) },
  forge: { title: '骨刃', ms: 8900, pose: 0.335, beats: cue(8.9, { tick: [0.36, 1.28, 1.42, 1.58, 1.74], tap: [0.52, 0.78, 0.92, 2.92, 3.04, 3.16, 7.92, 8.12], thud: [2.12, 2.4, 6.24] }) },
  stomp: { title: '山崩', ms: 9300, pose: 0.56, beats: cue(9.3, { tap: [0.36, 0.66, 0.96, 1.11, 1.26, 7.1, 7.4, 7.7, 7.85, 8], tick: [1.52, 5.92, 6.42], thud: [2.02, 2.78, 3.26, 4.02, 5.02] }) },
  vacuum: { title: '无声', ms: 8600, pose: 0.21, beats: cue(8.6, { tick: [1.34, 2.15, 2.45, 2.7, 2.9, 3.14, 8.2], tap: [1.8], thud: [4.56] }), calm: true },
  overgrow: { title: '逢春', ms: 9500, pose: 0.68, beats: cue(9.5, { tick: [1.9, 2.1, 2.3, 2.5, 2.65, 4.2, 4.6], tap: [1.74, 5.52, 7.42], thud: [3.22, 5.74] }) },
  /** 黑剑：从一道缝里捅进去，从另一道缝里插到你眼前 */
  rift: { title: '裂空', ms: 9100, pose: 0.21, beats: cue(9.1, { tap: [0.56, 5.6, 5.98], tick: [3.1, 3.3, 3.48, 3.67, 7.06], thud: [1.66, 4.12, 6.6] }) },
};
/** 番外：放着招连点三下，换成另一段小戏。几毫秒、哪几下该震。没写的，番外就在大招里头 */
export const SIDE: Partial<Record<Sig, Pick<SigInfo, 'ms' | 'beats'>>> = {
  circuit: { ms: 5000, beats: [[0.06, 'tick'], [0.2, 'tick'], [0.3, 'tick'], [0.425, 'thud'], [0.628, 'thud'], [0.683, 'tap'], [0.75, 'tick'], [0.79, 'tick'], [0.83, 'tick'], [0.875, 'tap']] },
  gaze: { ms: 4800, beats: [[0.135, 'tick'], [0.172, 'tick'], [0.209, 'tick'], [0.246, 'tick'], [0.27, 'tap'], [0.505, 'thud']] },
  tide: { ms: 5000, beats: [[0.13, 'tick'], [0.375, 'thud'], [0.44, 'tick'], [0.52, 'tick'], [0.7, 'thud']] },
  lattice: { ms: 4800, beats: [[0.075, 'tap'], [0.135, 'tap'], [0.195, 'tap'], [0.34, 'tick'], [0.46, 'tick'], [0.625, 'thud']] },
  chainfire: { ms: 5000, beats: [[0.105, 'tap'], [0.17, 'tick'], [0.2, 'tick'], [0.23, 'tick'], [0.26, 'tick'], [0.29, 'tick'], [0.32, 'tick'], [0.445, 'thud'], [0.765, 'thud']] },
  forge: { ms: 5900, beats: [[0.205, 'tick'], [0.245, 'tick'], [0.285, 'tick'], [0.325, 'tap'], [0.372, 'thud'], [0.424, 'tap'], [0.497, 'thud'], [0.605, 'thud'], [0.697, 'thud'], [0.85, 'tick'], [0.952, 'tap']] },
  stomp: { ms: 5200, beats: [[0.045, 'tap'], [0.115, 'thud'], [0.21, 'tick'], [0.26, 'tick'], [0.31, 'tick'], [0.5, 'thud'], [0.635, 'tap'], [0.676, 'tap'], [0.717, 'tap'], [0.758, 'tap'], [0.799, 'tap'], [0.84, 'tap'], [0.868, 'thud']] },
  vacuum: { ms: 5200, beats: [[0.14, 'tick'], [0.27, 'thud'], [0.455, 'tap'], [0.51, 'tick'], [0.56, 'tick'], [0.6, 'tick'], [0.64, 'thud']] },
  overgrow: { ms: 5400, beats: [[0.045, 'tap'], [0.14, 'tick'], [0.22, 'tick'], [0.3, 'tick'], [0.44, 'tick'], [0.47, 'tick'], [0.5, 'tap'], [0.585, 'thud']] },
};
export const WHO: Record<string, Sig> = { 'bolt/whip': 'circuit', 'light/mace': 'gaze', 'water/trident': 'tide', 'ice/kunai': 'lattice', 'fire/guns': 'chainfire', 'metal/claw': 'forge', 'earth/disc': 'stomp', 'wind/bow': 'vacuum', 'grass/scythe': 'overgrow', 'void/sword': 'rift' };
/** 这个人有没有专属大招 */
export const sigFor = (x: Pick<Aura, 'main' | 'weapon'>): Sig | null => WHO[x.main + '/' + x.weapon] || null;
/** 兵器自己就撑得起场面的（有专属大招的那几位）：平时画面里兵器是主角，角上不再另配小特效 */
export const staged = (x: Pick<Aura, 'main' | 'weapon'>) => !!sigFor(x);
/** 招放完了，页面上留不留东西给手指玩：glass 是挂在玻璃上的（页面往上滑，它们待在原地：水珠、窗花），page 是长在页面上的，跟着页面走 */
export const playful = (x: Pick<Aura, 'main' | 'weapon'>): 'glass' | 'page' | null => { const s = sigFor(x); return s === 'tide' || s === 'lattice' ? 'glass' : s ? 'page' : null; };
/** 看家本领叫什么；不是这几位就没有 */
export const calledSig = (x: Pick<Aura, 'main' | 'weapon'>): string | undefined => { const s = sigFor(x); return s ? SIGS[s].title : undefined; };
/** 这一招是不是专属大招（只有放自己的看家本领才算；plain：放的是同一种元素的别的招） */
export const sigOf = (x: Pick<Aura, 'main' | 'weapon' | 'plain'>, move: MoveId = x.main): Sig | null => (move === x.main && !x.plain && sigFor(x)) || null;
/** 照招名认：TA 会好几招同一种元素的，只有写着大招名字的那一招才是 */
export const asNamed = <A extends Aura>(x: A, name?: string): A => { const s = name && sigFor(x); return s && !name.endsWith(SIGS[s].title) && x.skills.some((k) => k.name.endsWith(SIGS[s].title)) ? { ...x, plain: true } : x; };
