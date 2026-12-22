import type { Play } from './play1';
import { ELEMENTAL } from './play1';
import { MYTH } from './play2';
import { POWER } from './play3';
import { CRAFTS, WORLDS } from './play4';
export type { Play };
export const PLAYS: Record<string, Play> = { ...ELEMENTAL, ...MYTH, ...POWER, ...CRAFTS, ...WORLDS };
