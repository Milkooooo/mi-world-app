// 九个人的大招，一人一个文件：整套大招、打开档案时的入场，都在里头。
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
import type { Play } from './sig-kit';
export const SIGPLAY: Record<Sig, Play> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow };
