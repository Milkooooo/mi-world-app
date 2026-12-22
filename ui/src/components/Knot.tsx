// 两个人之间那个小图标：什么关系就是什么图形，碰到一起时迸出来的粒子也跟着变。颜色和星图上的线一致。
import { SHAPES, type Bit } from '../motion/burst';
import { CATS, type Cat } from '../lib/graph';

export const TIE: Record<Cat, { icon: Bit; bits: Bit[] }> = {
  love: { icon: 'heart', bits: ['heart', 'petal', 'heart', 'dot'] },
  family: { icon: 'leaf', bits: ['leaf', 'leaf', 'dot'] },
  mentor: { icon: 'spark', bits: ['spark', 'paper', 'dot'] },
  friend: { icon: 'star', bits: ['star', 'star', 'dot'] },
  rival: { icon: 'bolt', bits: ['bolt', 'spark', 'dot'] },
  other: { icon: 'dot', bits: ['dot', 'spark'] },
  branch: { icon: 'spark', bits: ['spark', 'dot'] },
  link: { icon: 'dot', bits: ['dot'] },
};
export const tieColor = (cat: Cat) => ({ ['--ch' as string]: CATS[cat].hue, ['--cs' as string]: CATS[cat].sat + '%' });
export const tieBurst = (cat: Cat) => ({ bits: TIE[cat].bits, hue: CATS[cat].hue, sat: CATS[cat].sat });

export function Knot({ cat }: { cat: Cat }) {
  return <i className="knot" style={tieColor(cat)} aria-hidden="true"><svg viewBox="-1.3 -1.3 2.6 2.6"><path d={SHAPES[TIE[cat].icon]} /></svg></i>;
}
