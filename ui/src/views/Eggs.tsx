// 彩蛋册：招式那一排底下的四颗小蛋。找到的裂了壳、透着自己的颜色；没找到的给一句线索，照着玩就能找到。
import { useState } from 'react';
import { Icon } from '../components/Icon';
import { countEggs, eggKey, eggsOf, useEggs } from '../fx/eggs';
import { onGpu } from '../fx/live';
import { sigFor } from '../fx/sig';
import { buzz } from '../motion/haptic';
import { useMi } from '../store';
import { useAura } from './Skills';

const Shell = ({ on, i }: { on: boolean; i: number }) => <svg className="egg" data-on={on ? '' : undefined} style={{ ['--i' as string]: i }} viewBox="0 0 20 24" width="15" height="18" aria-hidden="true"><path className="egg-in" d="M10 1.6c4 0 7.6 6.3 7.6 11.7A7.6 7.6 0 0 1 10 21.2a7.6 7.6 0 0 1-7.6-7.9C2.4 7.9 6 1.6 10 1.6z" />{on && <path className="egg-crack" d="m2.6 12.4 3-2 2.5 2.6 2.4-3 2.5 2.7 2-2.2 2.4 1.6" />}</svg>;

export function Eggs({ table, id }: { table: string; id: string }) {
  const aura = useAura(table, id), full = useMi((s) => s.fxLevel === 'full' && s.motion === 'full'), got = useEggs((s) => s.got), cast = useMi((s) => s.cast), [open, setOpen] = useState(false), sig = aura && sigFor(aura);
  if (!aura || !sig || !full || !onGpu()) return null;
  const L = eggsOf(sig), n = countEggs(got, sig), first = aura.skills[0];
  return (
    <div className="eggs" data-open={open ? '' : undefined} style={{ ['--h' as string]: aura.hue, ['--s' as string]: (aura.sat ?? 80) + '%' }}>
      <button type="button" className="eggs-row" aria-expanded={open} onClick={() => { buzz('tick'); setOpen(!open); }}>
        <span className="egg-line">{L.map((e, i) => <Shell key={e.slot} on={!!got[eggKey(sig, e.slot)]} i={i} />)}</span>
        <b>{n === L.length ? '彩蛋找齐了！' : n ? `找到 ${n} 颗彩蛋，还藏着 ${L.length - n} 颗` : '这一页藏着四颗彩蛋'}</b><i aria-hidden="true">›</i>
      </button>
      {open && <ul>{L.map((e, i) => { const on = !!got[eggKey(sig, e.slot)]; return (
        <li key={e.slot} data-on={on ? '' : undefined} style={{ ['--i' as string]: i }}>
          <Shell on={on} i={i} />
          <div><b>{on ? e.title : '还没找到'}</b><small>{on ? `「${e.say}」` : `线索：${e.hint}`}</small></div>
          {on && e.slot === 'big' && first && <button type="button" className="egg-again" onClick={() => cast({ table, id, move: first.move, name: first.name, egg: true })}><Icon name="spark" size={13} />再看</button>}
          {!on && (e.slot === 'one' || e.slot === 'two') && <button type="button" className="egg-again egg-seek" onClick={(q) => { const d = q.currentTarget.closest('dialog')!; setOpen(false); buzz('tap'); d.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => d.dispatchEvent(new Event('mi-play')), 260); }}>去找</button>}
        </li>); })}</ul>}
    </div>
  );
}
