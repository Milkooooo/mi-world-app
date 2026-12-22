// 卡片背面：横着划一下翻过来看到的内容。正面讲“是谁、是什么”，背面讲“和谁有关、走到哪一步了”。
// 翻的时候才画；一墙卡片平时背面什么都没有。
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { cardText, splitName, titleOf } from '../lib/format';
import { tieColor } from '../components/Knot';
import { byStoryOrder, relationshipMembers, rowBy, rowsOf } from '../lib/lookup';
import { talesOf, tiesOf } from '../lib/people';
import { burstAt } from '../motion/burst';
import { useBack } from '../motion/feel';
import { useMi } from '../store';

export function CardBack({ table, id }: { table: string; id: string }) {
  const on = useBack((s) => !!s.keys[table + ':' + id]);
  return on ? <Back table={table} id={id} /> : null;
}

function Back({ table, id }: { table: string; id: string }) {
  const a = useMi((s) => s.archive);
  const fav = useMi((s) => s.favorites.some((x) => x.table === table && x.id === id));
  const toggle = useMi((s) => s.toggleFavorite);
  const row = rowBy(a, table, id);
  if (!a || !row) return null;
  return (
    <div className="card-back" data-back={table}>
      <span className="cb-weave" aria-hidden="true" />
      {table === 'characters' ? <PersonBack a={a} c={row as Character} /> : table === 'worlds' ? <WorldBack a={a} w={row as World} /> : table === 'timeline_events' ? <EventBack a={a} e={row as TimelineEvent} /> : <TieBack a={a} r={row as Relationship} />}
      <button className={'cb-fav' + (fav ? ' on' : '')} aria-pressed={fav} aria-label={fav ? '取消收藏' : '收藏'} onClick={(e) => { e.stopPropagation(); if (toggle(table, id)) burstAt(e.currentTarget, { bits: ['star', 'spark'], hue: 44, n: 14 }); }}><Icon name="star" size={16} /></button>
    </div>
  );
}

const short = (r: Row | null) => splitName(titleOf(r))[0];
function Faces({ people, max = 5 }: { people: { who: Character; style?: React.CSSProperties }[]; max?: number }) {
  return (
    <div className="cb-faces">
      {people.slice(0, max).map(({ who, style }) => <span key={who.id} style={style}><Portrait id={who.id} name={short(who)} size="s" /><small>{short(who)}</small></span>)}
      {people.length > max && <span className="cb-more"><b>+{people.length - max}</b></span>}
    </div>
  );
}

function PersonBack({ a, c }: { a: Archive; c: Character }) {
  const ties = tiesOf(a, c, 12), n = talesOf(a, c);
  return (
    <>
      <div className="kind">{ties.length ? short(c) + '身边的人' : short(c)}</div>
      {ties.length ? <Faces people={ties.map((t) => ({ who: t.who, style: tieColor(t.cat) }))} max={useMi.getState().peopleView === 'tile' ? 2 : 5} /> : <p className="cb-note">还没记下和谁有关系</p>}
      <div className="cb-nums"><span><b>{n.events}</b>段剧情</span><span><b>{n.worlds}</b>条世界线</span><span><b>{n.memories}</b>份记载</span></div>
    </>
  );
}

function WorldBack({ a, w }: { a: Archive; w: World }) {
  const parent = w.parent_world_id ? rowBy<World>(a, 'worlds', w.parent_world_id) : null;
  const kids = rowsOf<World>(a, 'worlds').filter((x) => x.parent_world_id === w.id);
  const people = [...new Set(rowsOf(a, 'character_world_presence').filter((p) => p.world_id === w.id).map((p) => String(p.character_id)))].map((id) => rowBy<Character>(a, 'characters', id)).filter(Boolean) as Character[];
  return (
    <>
      <div className="kind">从哪儿来</div>
      <div className="cb-branch">
        <span className="up">{parent ? titleOf(parent) : '独立的世界'}</span>
        <span className="me">{w.name}</span>
        {kids.length > 0 && <span className="down">又分出 {kids.length} 条</span>}
      </div>
      {people.length ? <Faces people={people.map((who) => ({ who }))} max={3} /> : <p className="cb-note">还没记下谁在这里</p>}
    </>
  );
}

function EventBack({ a, e }: { a: Archive; e: TimelineEvent }) {
  const ids = new Set([...rowsOf(a, 'event_characters'), ...rowsOf(a, 'character_state_history')].filter((x) => x.event_id === e.id).map((x) => String(x.character_id)));
  const people = rowsOf<Character>(a, 'characters').filter((c) => ids.has(String(c.id)));
  return (
    <>
      <div className="kind">{people.length ? '在场的人' : '这一段'}</div>
      {people.length > 0 && <Faces people={people.map((who) => ({ who }))} max={6} />}
      <p className="cb-note">{e.consequence ? '后来：' + cardText(e.consequence, 80) : people.length ? '后续影响还没写' : '在场的人、后续影响都还没写'}</p>
    </>
  );
}

function TieBack({ a, r }: { a: Archive; r: Relationship }) {
  const all = byStoryOrder(rowsOf(a, 'relationship_stage_history').filter((x) => x.relationship_id === r.id));
  const from = Math.max(0, Math.min(all.length - 4, all.findIndex((x) => x.active) - 2)), some = all.slice(from, from + 4);
  const names = relationshipMembers(a, r).map(short);
  return (
    <>
      <div className="kind">{names.length ? names.join(' × ') : r.name} · 一路走来</div>
      {some.length ? (
        <ol className="cb-road">{some.map((h, i) => <li key={String(h.id)} className={h.active ? 'now' : ''}><i /><span>{String(h.stage_name || '第 ' + (from + i + 1) + ' 步')}</span></li>)}</ol>
      ) : <p className="cb-note">还没记下走过哪些阶段</p>}
      {all.length > 4 && <small className="muted">一共 {all.length} 步，点开看全部</small>}
    </>
  );
}
