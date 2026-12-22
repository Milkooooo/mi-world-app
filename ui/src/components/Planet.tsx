// 世界线的样子：一颗小星球。哪一类世界就是哪一种星球，颜色和星图里那颗星一致；剧情越多，卫星越多。
import type { World } from '../data/types';
import { WORLD_HUE } from '../lib/graph';
import { worldGroupKey } from '../lib/lookup';
import { useSkin, type Skin } from '../lib/planet';
import { hueOf } from './Monogram';

// 正史是恒星；前传是坑坑洼洼的老星球；番外有陆地和云；IF 是带光环的气态行星；平行世界是冰裂纹；旧稿是一团灰
const LOOK: Record<string, { skin: Skin; ring?: boolean; glow?: boolean; dash?: boolean }> = {
  正史主干: { skin: 'sun', glow: true }, 正史前史与前传: { skin: 'rock' }, 正史番外与小插曲: { skin: 'land' }, IF与成人IF: { skin: 'gas', ring: true },
  平行世界与特别篇: { skin: 'ice' }, 独立AU与变体: { skin: 'gas' }, 历史稿件与旧设定: { skin: 'dust', dash: true }, 待考古与未归类: { skin: 'dust', dash: true },
};
export const moonsOf = (events: number) => (events > 30 ? 3 : events > 8 ? 2 : events > 0 ? 1 : 0);

/** 这颗星球是什么颜色（和星图、纵览里那颗一致） */
export function planetHue(w: World): [number, number] { const [hue, sat] = WORLD_HUE[worldGroupKey(w)] || [230, 20]; return [hue + (hueOf(String(w.id)) % 25) - 12, sat]; }

export function Planet({ w, moons = 0, className = '' }: { w: World; moons?: number; className?: string }) {
  const g = worldGroupKey(w), look = LOOK[g] || LOOK.待考古与未归类, [hue, sat] = planetHue(w), n = hueOf(String(w.id));
  useSkin(look.skin);
  return (
    <span className={`planet ${look.skin}${look.glow ? ' glow' : ''}${look.dash ? ' dash' : ''} ${className}`} aria-hidden="true"
      style={{ ['--h' as string]: hue, ['--s' as string]: sat + '%', ['--at' as string]: -(n % 100) + '%', ['--tip' as string]: ((n % 40) - 26) + 'deg' }}>
      {look.ring && <i className="pl-ring" />}
      <i className="pl-ball"><i className="pl-strip" /></i>
      {look.ring && <i className="pl-ring near" />}
      {Array.from({ length: moons }, (_, i) => <i key={i} className="pl-moon" style={{ ['--i' as string]: i, transform: `rotate(${(n * (i + 3)) % 360}deg)` }} />)}
    </span>
  );
}
