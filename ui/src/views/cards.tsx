// 列表里的卡片：人物、世界线、剧情节点、CP。点卡片打开档案弹层。
import { memo } from 'react';
import { Icon } from '../components/Icon';
import { Knot, tieColor } from '../components/Knot';
import { hueOf } from '../components/Monogram';
import { moonsOf, Planet } from '../components/Planet';
import { Portrait } from '../components/Portrait';
import type { Character, Relationship, TimelineEvent, World } from '../data/types';
import { cardText, splitName, titleOf } from '../lib/format';
import { catOf } from '../lib/graph';
import { cardIndex } from '../lib/indexes';
import type { PeopleView } from '../lib/personal';
import { pname, relationshipMembers, wname, worldGroupKey } from '../lib/lookup';
import { useMi } from '../store';
import { CardBack } from './backs';
import { orderLabel } from './details';

const press = (fn: () => void) => ({ onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }, role: 'button', tabIndex: 0 });

// 卡片都包了 memo：列表外面有别的东西变（比如开了个档案弹层），卡片自己不用重画。
// 人物卡有两种样子，高度都是固定的：flat 横版（头像在左、文字在右），tile 小卡牌（整张是头像，名字压在下面）
export const CharacterCard = memo(function CharacterCard({ c, view }: { c: Character; view: PeopleView }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  useMi((s) => s.photoRev);
  const idx = cardIndex(a);
  const f = (c.profile_facets && typeof c.profile_facets === 'object' ? c.profile_facets : {}) as Record<string, { original_fields?: { identity?: unknown } }>;
  const rels = idx.relCount.get(String(c.id)) || 0;
  const photos = idx.photos.get(String(c.id)) || 0;
  const [name, also] = splitName(titleOf(c));
  const flat = view === 'flat';
  return (
    <article className={`card identity-card click ${view}`} style={{ ['--hue' as string]: hueOf(c.id) }} {...press(() => openRecord('characters', c.id))} data-char={c.id} data-feel="holo" data-flip={'characters:' + c.id}>
      <Portrait id={c.id} name={name} size={flat ? 'l' : 'full'} />
      <div className="ic-text">
        <div className="ic-top">
          <h3>{name}</h3>
          {flat && (rels > 0 || photos > 0) && (
            <span className="ic-marks">
              {rels > 0 && <span aria-label={rels + ' 条关系'}><Icon name="link" size={12} />{rels}</span>}
              {photos > 0 && <span aria-label={photos + ' 张参考图'}><Icon name="photo" size={12} />{photos}</span>}
            </span>
          )}
        </div>
        {flat && also && <small className="ic-also">{also}</small>}
        <div className="kind">{c.role_label || '人物档案'}</div>
        {flat && <p className={'desc' + (also ? ' one' : '')}>{cardText(f.media_card?.original_fields?.identity || c.base_profile || c.personality_core, 90) || '人物资料尚待整理'}</p>}
      </div>
      <CardBack table="characters" id={c.id} />
    </article>
  );
});

export const WorldCard = memo(function WorldCard({ w, showProject }: { w: World; showProject?: boolean }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const events = cardIndex(a).eventsPerWorld.get(String(w.id)) || 0;
  return (
    <article className="card world-card click" style={{ ['--hue' as string]: hueOf(w.id) }} {...press(() => openRecord('worlds', w.id))} data-world={w.id} data-feel="orbit" data-flip={'worlds:' + w.id}>
      <Planet w={w} moons={moonsOf(events)} />
      <div className="kind">{showProject ? pname(a, w.project_id) + ' · ' : ''}{w.world_kind || worldGroupKey(w)}</div>
      <div className="title">{w.name}</div>
      <div className="desc clamp3">{cardText(w.description, 110) || '还没写说明'}</div>
      <div className="tags">
        <span>{events} 个节点</span>
        {w.canon_level && <span>{w.canon_level}</span>}
        {w.split_status ? <span>{String(w.split_status)}</span> : null}
      </div>
      <CardBack table="worlds" id={w.id} />
    </article>
  );
});

export const EventCard = memo(function EventCard({ e }: { e: TimelineEvent }) {
  const openRecord = useMi((s) => s.openRecord);
  return (
    <article className="event-card click" {...press(() => openRecord('timeline_events', e.id))} data-event={e.id} data-feel="film" data-flip={'timeline_events:' + e.id}>
      <div className="event-dot" aria-hidden="true" />
      <div className="turner">
      <div className="kind">{orderLabel(e)}{e.event_type ? ' · ' + String(e.event_type) : ''}</div>
      <h3>{e.title}</h3>
      {e.summary && <p className="desc clamp3">{cardText(e.summary, 120)}</p>}
      {(e.objective_time_label || e.location_name) ? (
        <div className="tags">
          {e.objective_time_label ? <span>{String(e.objective_time_label)}</span> : null}
          {e.location_name ? <span>{String(e.location_name)}</span> : null}
        </div>
      ) : null}
      <CardBack table="timeline_events" id={e.id} />
      </div>
    </article>
  );
});

export const RelationshipCard = memo(function RelationshipCard({ r }: { r: Relationship }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const members = relationshipMembers(a, r), cat = catOf(String(r.relation_kind || ''));
  const faces = (members.length ? members.map((c) => ({ id: c.id as string | undefined, name: titleOf(c) })) : ((r.member_names as string[] | null) || []).map((name) => ({ id: undefined, name }))).slice(0, 3);
  return (
    <article className="card cp-card click" style={tieColor(cat)} {...press(() => openRecord('relationships', r.id))} data-rel={r.id} data-feel="duo" data-flip={'relationships:' + r.id}>
      {faces.length > 0 && <div className="cp-portraits">{faces.map((x, i) => <Portrait key={i} id={x.id} name={x.name} size="m" />)}{faces.length > 1 && <Knot cat={cat} />}</div>}
      <div className="ic-text">
        <div className="kind">{r.relation_kind || 'CP / 关系'} · {wname(a, r.world_id)}</div>
        <h3>{r.name}</h3>
        <p className="cp-stage">{r.current_stage || '当前阶段尚未单独标记'}</p>
        {r.core_dynamic ? <p className="desc">{cardText(r.core_dynamic, 90)}</p> : null}
      </div>
      <CardBack table="relationships" id={r.id} />
    </article>
  );
});
