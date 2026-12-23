// 专属大招：元素和兵器都对得上的那几位，各有一套只有 TA 才使得出来的本事，而且都是冲着眼前这一页来的。
// 只看“什么元素 + 什么兵器”，不认名字。界面那边（页面、震动、时长）和显卡那边（画面）用同一份。
import type { Aura, MoveId } from './catalog';

export type Sig = 'circuit' | 'gaze' | 'tide' | 'lattice' | 'chainfire' | 'forge' | 'stomp' | 'vacuum' | 'overgrow';
export type SigInfo = { /** 招名 */ title: string; ms: number; /** 走到几成时该震一下、多重 */ beats: [number, 'tick' | 'tap' | 'thud'][]; /** 这一招不晃画面 */ calm?: boolean; /** 不用元素默认的颜色：色相、饱和度 */ tint?: [number, number]; /** 关了动效时停在哪一刻 */ pose: number };
export const SIGS: Record<Sig, SigInfo> = {
  circuit: { title: '合闸', ms: 4400, pose: 0.5, beats: [[0.05, 'tick'], [0.1, 'tick'], [0.31, 'thud'], [0.53, 'thud'], [0.7, 'tick'], [0.74, 'tick'], [0.78, 'tick'], [0.86, 'tap']] },
  gaze: { title: '睁眼', ms: 4600, pose: 0.5, beats: [], calm: true, tint: [212, 30] },
  tide: { title: '水位', ms: 4600, pose: 0.36, beats: [[0.06, 'tick'], [0.29, 'thud'], [0.58, 'thud']] },
  lattice: { title: '锁相', ms: 4400, pose: 0.56, beats: [[0.07, 'tap'], [0.12, 'tap'], [0.17, 'tap'], [0.4, 'tick'], [0.64, 'thud'], [0.8, 'tick']] },
  chainfire: { title: '连锁', ms: 4400, pose: 0.6, beats: [[0.12, 'tick'], [0.17, 'tick'], [0.34, 'tap'], [0.4, 'tick'], [0.45, 'tick'], [0.5, 'tap'], [0.57, 'thud'], [0.74, 'tap']] },
  forge: { title: '组装', ms: 4800, pose: 0.6, beats: [[0.22, 'tick'], [0.27, 'tick'], [0.32, 'tick'], [0.4, 'thud'], [0.72, 'tick'], [0.78, 'tick'], [0.9, 'tap']] },
  stomp: { title: '踩点', ms: 4600, pose: 0.45, beats: [[0.05, 'thud'], [0.13, 'thud'], [0.4, 'thud'], [0.64, 'tap'], [0.71, 'tap'], [0.78, 'tap'], [0.88, 'thud']] },
  vacuum: { title: '真空', ms: 4400, pose: 0.7, beats: [[0.32, 'tap'], [0.62, 'thud'], [0.68, 'thud']] },
  overgrow: { title: '疯长', ms: 4800, pose: 0.44, beats: [[0.07, 'tap'], [0.2, 'tick'], [0.3, 'tick'], [0.46, 'tick'], [0.5, 'tick'], [0.54, 'tick'], [0.6, 'thud']] },
};
const WHO: Record<string, Sig> = { 'bolt/whip': 'circuit', 'light/mace': 'gaze', 'water/trident': 'tide', 'ice/kunai': 'lattice', 'fire/guns': 'chainfire', 'metal/claw': 'forge', 'earth/disc': 'stomp', 'wind/bow': 'vacuum', 'grass/scythe': 'overgrow' };
/** 这个人有没有专属大招 */
export const sigFor = (x: Pick<Aura, 'main' | 'weapon'>): Sig | null => WHO[x.main + '/' + x.weapon] || null;
/** 这一招是不是专属大招（只有放自己的看家本领才算；plain：放的是同一种元素的别的招） */
export const sigOf = (x: Pick<Aura, 'main' | 'weapon' | 'plain'>, move: MoveId = x.main): Sig | null => (move === x.main && !x.plain && sigFor(x)) || null;
/** 照招名认：TA 会好几招同一种元素的，只有写着大招名字的那一招才是 */
export const asNamed = <A extends Aura>(x: A, name?: string): A => { const s = name && sigFor(x); return s && !name.endsWith(SIGS[s].title) && x.skills.some((k) => k.name.endsWith(SIGS[s].title)) ? { ...x, plain: true } : x; };
