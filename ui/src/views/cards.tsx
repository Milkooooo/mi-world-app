// 列表里的卡片：人物、世界线、剧情节点、CP。点卡片打开档案弹层。
import { memo } from 'react';
import { Icon } from '../components/Icon';
import { Monogram, hueOf } from '../components/Monogram';
import type { Character, Relationship, TimelineEvent, World } from '../data/types';
import { preview, titleOf } from '../lib/format';
import { cardIndex } from '../lib/indexes';
import { pname, relationshipMembers, wname, worldGroupKey } from '../lib/lookup';
import { useMi } from '../store';
import { orderLabel } from './details';

const press = (fn: () => void) => ({ onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }, role: 'button', tabIndex: 0 });

// 卡片都包了 memo：列表外面有别的东西变（比如开了个档案弹层），卡片自己不用重画
export const CharacterCard = memo(function CharacterCard({ c }: { c: Character }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  useMi((s) => s.photoRev);
  const idx = cardIndex(a);
  const f = (c.profile_facets && typeof c.profile_facets === 'object' ? c.profile_facets : {}) as Record<string, { original_fields?: { identity?: unknown } }>;
  const main = idx.mainWorld.get(String(c.project_id));
  const presence = idx.presence.get(String(c.id)) || [];
  const state = presence.find((p) => p.world_id === main?.id) || presence[0];
  const rels = idx.relCount.get(String(c.id)) || 0;
  const photos = idx.photos.get(String(c.id)) || 0;
  const lead = f.media_card?.original_fields?.identity || c.base_profile || c.personality_core || '人物资料尚待整理';
  const name = titleOf(c);
  return (
    <article className="card identity-card click" style={{ ['--hue' as string]: hueOf(c.id) }} {...press(() => openRecord('characters', c.id))} data-char={c.id}>
      <div className="identity-top">
        <Monogram text={name} seed={c.id} />
        <div>
          <div className="kind">{c.role_label || '人物档案'}</div>
          <h3>{name}</h3>
          <small className="muted">{pname(a, c.project_id)}</small>
        </div>
      </div>
      <p className="desc clamp3">{preview(lead, 120)}</p>
      <div className="tags">
        {rels > 0 && <span>{rels} 条关系</span>}
        {photos > 0 && <span><Icon name="photo" size={12} /> {photos}</span>}
        {String(c.status || '').length > 0 && String(c.status).length <= 10 && <span>{String(c.status)}</span>}
      </div>
      {state && (
        <div className="identity-state">
          <b>{state.world_id ? wname(a, state.world_id) : '人物速览'}</b>
          <p>{preview(state.current_state, 90) || '翻开档案看完整状态。'}</p>
        </div>
      )}
    </article>
  );
});

export const WorldCard = memo(function WorldCard({ w, showProject }: { w: World; showProject?: boolean }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const events = cardIndex(a).eventsPerWorld.get(String(w.id)) || 0;
  return (
    <article className="card world-card click" style={{ ['--hue' as string]: hueOf(w.id) }} {...press(() => openRecord('worlds', w.id))} data-world={w.id}>
      <div className="world-orbit" aria-hidden="true" />
      <div className="kind">{showProject ? pname(a, w.project_id) + ' · ' : ''}{w.world_kind || worldGroupKey(w)}</div>
      <div className="title">{w.name}</div>
      <div className="desc clamp3">{preview(w.description, 110) || '还没写说明'}</div>
      <div className="tags">
        <span>{events} 个节点</span>
        {w.canon_level && <span>{w.canon_level}</span>}
        {w.split_status ? <span>{String(w.split_status)}</span> : null}
      </div>
    </article>
  );
});

export const EventCard = memo(function EventCard({ e }: { e: TimelineEvent }) {
  const openRecord = useMi((s) => s.openRecord);
  return (
    <article className="event-card click" {...press(() => openRecord('timeline_events', e.id))} data-event={e.id}>
      <div className="event-dot" aria-hidden="true" />
      <div className="kind">{orderLabel(e)}{e.event_type ? ' · ' + String(e.event_type) : ''}</div>
      <h3>{e.title}</h3>
      {e.summary && <p className="desc clamp3">{preview(e.summary, 120)}</p>}
      {(e.objective_time_label || e.location_name) ? (
        <div className="tags">
          {e.objective_time_label ? <span>{String(e.objective_time_label)}</span> : null}
          {e.location_name ? <span>{String(e.location_name)}</span> : null}
        </div>
      ) : null}
    </article>
  );
});

export const RelationshipCard = memo(function RelationshipCard({ r }: { r: Relationship }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const members = relationshipMembers(a, r);
  const names = (members.length ? members.map(titleOf) : ((r.member_names as string[] | null) || [])).slice(0, 3);
  return (
    <article className="card cp-card click" style={{ ['--hue' as string]: hueOf(r.id) }} {...press(() => openRecord('relationships', r.id))} data-rel={r.id}>
      <div className="cp-portraits">{names.map((n, i) => <Monogram key={i} text={n} seed={members[i]?.id || n} size="s" />)}</div>
      <div className="kind">{r.relation_kind || 'CP / 关系'} · {wname(a, r.world_id)}</div>
      <h3>{r.name}</h3>
      <p className="cp-stage">{r.current_stage || '当前阶段尚未单独标记'}</p>
      {r.core_dynamic ? <p className="desc clamp3">{preview(r.core_dynamic, 110)}</p> : null}
    </article>
  );
});
