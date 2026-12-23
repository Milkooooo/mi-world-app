// 专属大招的总表。
import type { Sig } from '../sig';
import { circuit, gaze, tide } from './sig-a';
import { chainfire, forge, lattice } from './sig-b';
import { overgrow, stomp, vacuum } from './sig-c';
import type { Play } from './sig-kit';

export const SIGPLAY: Record<Sig, Play> = { circuit, gaze, tide, lattice, chainfire, forge, stomp, vacuum, overgrow };
