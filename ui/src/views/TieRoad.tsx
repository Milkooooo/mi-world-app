// 关系档案里的“一路走来”：拖着走，两个人会跟着靠近、疏远，线的颜色也跟着这一步变。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import type { Character, Row } from '../data/types';
import type { Cat } from '../lib/graph';
import { cardText } from '../lib/format';
import { hueOf, moodOf, steps } from '../lib/ties';
import { buzz } from '../motion/haptic';
import { moving } from '../motion/level';
import { TiesStage } from './TiesStage';

const W = 320, H = 58, PAD = 12;

export function TieRoad({ people, cat, rows }: { people: Character[]; cat: Cat; rows: Row[] }) {
  const list = useMemo(() => steps(rows), [rows]);
  return list.length < 2 ? <TiesStage people={people} cat={cat} /> : <Road people={people} cat={cat} list={list} />;
}
function Road({ people, cat, list }: { people: Character[]; cat: Cat; list: Row[] }) {
  const n = list.length;
  const moods = useMemo(() => list.map((h) => moodOf(h, cat)), [list, cat]);
  const now = useMemo(() => { let k = -1; list.forEach((h, i) => { if (h.active) k = i; }); return k < 0 ? n - 1 : k; }, [list, n]);
  const [at, setAt] = useState(now), [play, setPlay] = useState(false);
  const say = useRef<HTMLButtonElement>(null);
  const i = Math.min(at, n - 1), h = list[i];
  const x = (k: number) => PAD + (k / (n - 1)) * (W - PAD * 2), y = (k: number) => H - 10 - moods[k].near * (H - 22);
  const d = useMemo(() => { let s = `M${x(0)} ${y(0)}`; for (let k = 1; k < n; k++) { const m = (x(k - 1) + x(k)) / 2; s += `C${m} ${y(k - 1)} ${m} ${y(k)} ${x(k)} ${y(k)}`; } return s; }, [moods]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (k: number) => { if (k === i) return; setAt(k); buzz(moods[k].rift ? 'nope' : 'tick'); };
  // 从头放一遍
  useEffect(() => {
    if (!play) return;
    if (at >= n - 1) { const t = setTimeout(() => setPlay(false), 500); return () => clearTimeout(t); }
    const t = setTimeout(() => go(at + 1), moving() ? Math.max(420, Math.min(900, 9000 / n)) : 900);
    return () => clearTimeout(t);
  }, [play, at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (moving()) say.current?.firstElementChild?.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); }, [i]);

  /** 翻到下面那一步的完整记录 */
  const read = () => {
    const li = say.current?.closest('dialog')?.querySelector<HTMLElement>(`[data-step="${CSS.escape(String(h.id))}"]`), fold = li?.querySelector('details');
    if (!li || !fold) return;
    fold.open = true;
    li.scrollIntoView({ block: 'center', behavior: moving() ? 'smooth' : 'auto' });
  };
  const m = moods[i];
  return (
    <div className="tie-road" style={{ ['--step' as string]: hueOf(m) }}>
      <TiesStage people={people} cat={m.cat} near={m.near} rift={m.rift} />
      <div className="tr-bar">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="trInk" gradientUnits="userSpaceOnUse" x1={PAD} x2={W - PAD} y1="0" y2="0">{moods.map((q, k) => <stop key={k} offset={k / (n - 1)} stopColor={hueOf(q)} />)}</linearGradient>
            <clipPath id="trDone"><rect x="0" y="0" width={x(i)} height={H} /></clipPath>
          </defs>
          <path className="tr-all" d={d} />
          <path className="tr-done" d={d} stroke="url(#trInk)" clipPath="url(#trDone)" />
        </svg>
        {moods.map((q, k) => <i key={k} className={'tr-dot' + (k === i ? ' on' : k < i ? ' past' : '') + (k === now ? ' now' : '')} style={{ left: (x(k) / W) * 100 + '%', top: y(k), background: hueOf(q) }} />)}
        <input type="range" min={0} max={n - 1} step={1} value={i} aria-label="拖着看关系怎么一步步变过来" aria-valuetext={String(h.stage_name || '')} onChange={(e) => { setPlay(false); go(Number(e.target.value)); }} />
      </div>
      <div className="tr-foot">
        <button className="tr-play" aria-label={play ? '停下' : '从头放一遍'} onClick={() => { if (!play) setAt(0); setPlay(!play); }}><Icon name={play ? 'pause' : 'play'} size={15} /></button>
        <button ref={say} className="tr-say" onClick={read}>
          <span>
            <small>第 {i + 1} / {n} 步{i === now ? ' · 现在' : ''}</small>
            <b>{String(h.stage_name || '关系变化')}</b>
            {h.emotional_change || h.stage_detail ? <em>{cardText(String(h.emotional_change || h.stage_detail), 60)}</em> : null}
          </span>
        </button>
      </div>
    </div>
  );
}
