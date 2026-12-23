// 谁留下什么：只看“什么元素 + 什么兵器”，不认名字。
import { sigFor, type Sig } from '../sig';
import type { Cast } from './direct';
import type { Toy } from './stay';
import { boltToy } from './toy-bolt';
import { iceToy } from './toy-ice';
import { lightToy } from './toy-light';
import { voidToy } from './toy-void';
import { earthToy } from './toy-earth';
import { fireToy } from './toy-fire';
import { windToy } from './toy-wind';
import { grassToy } from './toy-grass';
import { metalToy } from './toy-metal';
import { waterToy } from './toy-water';

const TOYS: Partial<Record<Sig | 'rift', () => Toy>> = { tide: waterToy, overgrow: grassToy, forge: metalToy, lattice: iceToy, gaze: lightToy, circuit: boltToy, rift: voidToy, chainfire: fireToy, stomp: earthToy, vacuum: windToy };
export const toyFor = (x: Cast): Toy | null => TOYS[sigFor(x) || (x.main === 'void' && x.weapon === 'sword' ? 'rift' : ('' as Sig))]?.() || null;
