// 专属大招：元素和兵器都对得上的那几位，各有一套只有 TA 才使得出来的本事，而且都是冲着眼前这一页来的。
// 只看“什么元素 + 什么兵器”，不认名字。界面那边（页面、震动、时长）和显卡那边（画面）用同一份。
import type { Aura, MoveId } from './catalog';

export type Sig = 'circuit' | 'gaze' | 'tide' | 'lattice' | 'chainfire' | 'forge' | 'stomp' | 'vacuum' | 'overgrow';
export type SigInfo = { /** 招名 */ title: string; ms: number; /** 走到几成时该震一下、多重 */ beats: [number, 'tick' | 'tap' | 'thud'][]; /** 这一招不晃画面 */ calm?: boolean; /** 不用元素默认的颜色：色相、饱和度 */ tint?: [number, number]; /** 关了动效时停在哪一刻 */ pose: number };
export const SIGS: Record<Sig, SigInfo> = {
  circuit: { title: '雷影', ms: 5000, pose: 0.7, beats: [[0.06, 'tick'], [0.2, 'tick'], [0.3, 'tick'], [0.425, 'thud'], [0.628, 'thud'], [0.683, 'tap'], [0.75, 'tick'], [0.79, 'tick'], [0.83, 'tick'], [0.875, 'tap']] },
  gaze: { title: '天光', ms: 4800, pose: 0.46, beats: [[0.135, 'tick'], [0.172, 'tick'], [0.209, 'tick'], [0.246, 'tick'], [0.27, 'tap'], [0.505, 'thud']], calm: true, tint: [212, 30] },
  tide: { title: '潮生', ms: 5000, pose: 0.6, beats: [[0.13, 'tick'], [0.375, 'thud'], [0.44, 'tick'], [0.52, 'tick'], [0.7, 'thud']] },
  lattice: { title: '凝霜', ms: 4800, pose: 0.52, beats: [[0.075, 'tap'], [0.135, 'tap'], [0.195, 'tap'], [0.34, 'tick'], [0.46, 'tick'], [0.625, 'thud']] },
  chainfire: { title: '燎原', ms: 5000, pose: 0.235, beats: [[0.105, 'tap'], [0.17, 'tick'], [0.2, 'tick'], [0.23, 'tick'], [0.26, 'tick'], [0.29, 'tick'], [0.32, 'tick'], [0.445, 'thud'], [0.765, 'thud']] },
  forge: { title: '骨刃', ms: 5900, pose: 0.545, beats: [[0.205, 'tick'], [0.245, 'tick'], [0.285, 'tick'], [0.325, 'tap'], [0.372, 'thud'], [0.424, 'tap'], [0.497, 'thud'], [0.605, 'thud'], [0.697, 'thud'], [0.85, 'tick'], [0.952, 'tap']] },
  stomp: { title: '山崩', ms: 5200, pose: 0.6, beats: [[0.045, 'tap'], [0.115, 'thud'], [0.21, 'tick'], [0.26, 'tick'], [0.31, 'tick'], [0.5, 'thud'], [0.635, 'tap'], [0.676, 'tap'], [0.717, 'tap'], [0.758, 'tap'], [0.799, 'tap'], [0.84, 'tap'], [0.868, 'thud']] },
  vacuum: { title: '无声', ms: 5200, pose: 0.235, beats: [[0.14, 'tick'], [0.27, 'thud'], [0.455, 'tap'], [0.51, 'tick'], [0.56, 'tick'], [0.6, 'tick'], [0.64, 'thud']] },
  overgrow: { title: '逢春', ms: 5400, pose: 0.555, beats: [[0.045, 'tap'], [0.14, 'tick'], [0.22, 'tick'], [0.3, 'tick'], [0.44, 'tick'], [0.47, 'tick'], [0.5, 'tap'], [0.585, 'thud']] },
};
const WHO: Record<string, Sig> = { 'bolt/whip': 'circuit', 'light/mace': 'gaze', 'water/trident': 'tide', 'ice/kunai': 'lattice', 'fire/guns': 'chainfire', 'metal/claw': 'forge', 'earth/disc': 'stomp', 'wind/bow': 'vacuum', 'grass/scythe': 'overgrow' };
/** 这个人有没有专属大招 */
export const sigFor = (x: Pick<Aura, 'main' | 'weapon'>): Sig | null => WHO[x.main + '/' + x.weapon] || null;
/** 兵器自己就撑得起场面的（专属大招那几位，加上使黑剑的）：平时画面里兵器是主角，角上不再另配小特效 */
export const staged = (x: Pick<Aura, 'main' | 'weapon'>) => !!sigFor(x) || (x.main === 'void' && x.weapon === 'sword');
/** 招放完了，页面上留不留东西给手指玩：glass 是挂在玻璃上的（页面往上滑，它们待在原地：水珠、窗花），page 是长在页面上的，跟着页面走 */
export const playful = (x: Pick<Aura, 'main' | 'weapon'>): 'glass' | 'page' | null => { const s = sigFor(x); return s === 'tide' || s === 'lattice' ? 'glass' : staged(x) ? 'page' : null; };
/** 看家本领叫什么；不是这几位就没有 */
export const calledSig = (x: Pick<Aura, 'main' | 'weapon'>): string | undefined => { const s = sigFor(x); return s ? SIGS[s].title : staged(x) ? '裂空' : undefined; };
/** 这一招是不是专属大招（只有放自己的看家本领才算；plain：放的是同一种元素的别的招） */
export const sigOf = (x: Pick<Aura, 'main' | 'weapon' | 'plain'>, move: MoveId = x.main): Sig | null => (move === x.main && !x.plain && sigFor(x)) || null;
/** 照招名认：TA 会好几招同一种元素的，只有写着大招名字的那一招才是 */
export const asNamed = <A extends Aura>(x: A, name?: string): A => { const s = name && sigFor(x); return s && !name.endsWith(SIGS[s].title) && x.skills.some((k) => k.name.endsWith(SIGS[s].title)) ? { ...x, plain: true } : x; };
