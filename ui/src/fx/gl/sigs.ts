// 十个人的专属大招。整套的大戏在 film/ 里头，一人一个文件；act-*.ts 里是打开档案时的入场（lite）和番外（连点三下才有）。
import type { Sig } from '../sig';
import { gaze } from './act-light';
import { circuit } from './act-bolt';
import { lattice } from './act-ice';
import { forge } from './act-metal';
import { chainfire } from './act-fire';
import { stomp } from './act-earth';
import { vacuum } from './act-wind';
import { overgrow } from './act-grass';
import { tide } from './act-water';
import { flick } from './blade';
import { roll } from './film';
import type { Play } from './sig-kit';
/** 番外 */
export const ENCORE: Partial<Record<Sig, Play['cast']>> = { circuit: circuit.cast, gaze: gaze.cast, tide: tide.cast, lattice: lattice.cast, chainfire: chainfire.cast, forge: forge.cast, stomp: stomp.cast, vacuum: vacuum.cast, overgrow: overgrow.cast };
export const LITE: Record<Sig, Play['lite']> = { circuit: circuit.lite, gaze: gaze.lite, tide: tide.lite, lattice: lattice.lite, chainfire: chainfire.lite, forge: forge.lite, stomp: stomp.lite, vacuum: vacuum.lite, overgrow: overgrow.lite, rift: (b, p) => flick(b, p) };
export { roll };
