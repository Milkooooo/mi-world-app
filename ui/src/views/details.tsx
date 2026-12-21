// 各类档案的详情内容（在档案弹层里显示）。
import { Album } from '../components/Album';
import { Fields, FieldList, Pill, Section, Value } from '../components/Fields';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { preview, titleOf } from '../lib/format';
import { byStoryOrder, eventsOfCharacter, pname, relationsForCharacter, relationshipMembers, rowBy, rowsOf, storyOrder, wname, worldGroupKey } from '../lib/lookup';
import { RecordChip, RecordRow } from './RecordLink';

type P<T> = { a: Archive; row: T };
const facets = (c: Character) => (c.profile_facets && typeof c.profile_facets === 'object' ? (c.profile_facets as Record<string, unknown>) : {});

/* ---------- 人物 ---------- */
export function CharacterDetail({ a, row: c }: P<Character>) {
  const f = facets(c);
  const card = (f.media_card || null) as { original_fields?: Record<string, unknown>; personas?: { name?: string; profile?: unknown; current_state?: unknown }[] } | null;
  const original = card?.original_fields;
  const presence = rowsOf(a, 'character_world_presence').filter((p) => p.character_id === c.id);
  const history = rowsOf(a, 'character_state_history').filter((h) => h.character_id === c.id);
  const worldIds = [...new Set([...presence.map((p) => p.world_id), ...history.map((h) => h.world_id)])] as (string | null)[];
  const rels = relationsForCharacter(a, c);
  const events = eventsOfCharacter(a, c);
  const memories = rowsOf(a, 'memories').filter((m) => m.character_id === c.id);
  const rest = Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'media_card'));
  const aliases = (c.aliases || []).filter(Boolean);

  return (
    <>
      {aliases.length > 0 && <div className="tags lead-tags">{aliases.map((x) => <span key={x}>{x}</span>)}</div>}
      <Album c={c} />
      <Section title="人物档案">
        {original ? (
          <Fields rows={[['身份', original.identity], ['行业位置', original.position], ['性格与行动引擎', original.engine], ['能力与专长', original.skills], ['外貌', original.appearance], ['关系位置与边界', original.relation], ['硬性规则', c.hard_rules]]} />
        ) : (
          <Fields rows={[['基础资料', c.base_profile], ['性格核心', c.personality_core], ['外貌', c.appearance], ['能力机制', c.abilities], ['硬性规则', c.hard_rules], ['状态', c.status]]} />
        )}
      </Section>
      {Object.keys(rest).length > 0 && (
        <Section title="人物补充设定">
          <FieldList obj={rest} />
        </Section>
      )}
      {worldIds.length > 0 && (
        <Section title="各世界的状态" count={worldIds.length}>
          <p className="muted small">每条世界线独立保存。</p>
          {worldIds.map((wid) => {
            const ps = presence.filter((p) => p.world_id === wid);
            const hs = byStoryOrder(history.filter((h) => h.world_id === wid), 'active_from_order');
            return (
              <details key={String(wid)} className="fold" open={worldIds.length === 1}>
                <summary><span>{wname(a, wid)}</span><small>{ps.length} 份状态 · {hs.length} 条变化</small></summary>
                <div className="fold-body">
                  {ps.map((p) => (
                    <article key={String(p.id)} className="state-card">
                      <b>{p.active ? '当前状态' : '历史状态'}</b>
                      <FieldList obj={Object.fromEntries(['identity_in_world', 'current_state', 'knowledge_state', 'body_state', 'emotional_state', 'current_location', 'alive_status'].map((k) => [k, p[k]]))} />
                    </article>
                  ))}
                  {hs.map((h) => (
                    <details key={String(h.id)} className="fold inner">
                      <summary><span>{String(h.state_kind || '状态变化')}</span></summary>
                      <div className="fold-body"><FieldList obj={{ state_before: h.state_before, state_after: h.state_after, why_changed: h.why_changed }} /></div>
                    </details>
                  ))}
                </div>
              </details>
            );
          })}
        </Section>
      )}
      {rels.length > 0 && (
        <Section title="CP 与人物关系" count={rels.length}>
          <div className="rrows">{rels.map((r) => <RecordRow key={r.id} table="relationships" row={r} kind={String(r.relation_kind || '关系')} sub={String(r.current_stage || '')} />)}</div>
        </Section>
      )}
      {events.length > 0 && (
        <Section title="有关剧情" count={events.length}>
          <div className="rrows">{events.slice(0, 30).map((e) => <RecordRow key={e.id} table="timeline_events" row={e} kind={wname(a, e.world_id)} sub={preview(e.summary, 60)} />)}</div>
          {events.length > 30 && <p className="muted small">还有 {events.length - 30} 个节点，可以去时间线里看。</p>}
        </Section>
      )}
      {memories.length > 0 && (
        <Section title="相关文字记载" count={memories.length}>
          <div className="rrows">{memories.map((m) => <RecordRow key={String(m.id)} table="memories" row={m} sub={preview(m.summary || m.raw_text, 60)} />)}</div>
        </Section>
      )}
      {!!card?.personas?.length && (
        <Section title="人格分卡" count={card.personas.length}>
          {card.personas.map((p, i) => (
            <article key={i} className="state-card"><b>{p.name || '人格'}</b><Value v={p.profile} />{p.current_state ? <Value v={p.current_state} /> : null}</article>
          ))}
        </Section>
      )}
    </>
  );
}

/* ---------- 世界线 ---------- */
export function WorldDetail({ a, row: w }: P<World>) {
  const links = rowsOf(a, 'world_links').filter((l) => l.from_world_id === w.id || l.to_world_id === w.id);
  const parent = w.parent_world_id ? rowBy<World>(a, 'worlds', w.parent_world_id) : null;
  const children = rowsOf<World>(a, 'worlds').filter((x) => x.parent_world_id === w.id);
  const events = byStoryOrder(rowsOf<TimelineEvent>(a, 'timeline_events').filter((e) => e.world_id === w.id));
  const people = [...new Set(rowsOf(a, 'character_world_presence').filter((p) => p.world_id === w.id).map((p) => String(p.character_id)))].map((id) => rowBy<Character>(a, 'characters', id)).filter(Boolean) as Character[];
  return (
    <>
      <div className="tags lead-tags"><span>{worldGroupKey(w)}</span>{w.world_kind && <span>{w.world_kind}</span>}{w.canon_level && <span>{w.canon_level}</span>}</div>
      <Section title="世界说明">
        <Fields rows={[['完整说明', w.description], ['分叉状态', w.split_status], ['是否影响父世界', w.affects_parent], ['状态', w.status]]} />
        {!w.description && <p className="muted small">还没写说明。</p>}
      </Section>
      <Section title="世界之间">
        <div className="rrows">
          {parent ? <RecordRow table="worlds" row={parent} kind="父世界" /> : <p className="muted small">独立根世界，或父世界还没确定。</p>}
          {children.map((x) => <RecordRow key={x.id} table="worlds" row={x} kind="分出去的世界" sub={String(x.world_kind || '')} />)}
          {links.map((l) => {
            const other = rowBy<World>(a, 'worlds', l.from_world_id === w.id ? l.to_world_id : l.from_world_id);
            return other ? <RecordRow key={String(l.id)} table="worlds" row={other} kind={String(l.relation_label || '关联')} sub={preview(l.relation_note, 60)} /> : null;
          })}
        </div>
      </Section>
      {people.length > 0 && (
        <Section title="这条世界线上的人物" count={people.length}>
          <div className="chips">{people.map((c) => <RecordChip key={c.id} table="characters" row={c} mono />)}</div>
        </Section>
      )}
      {events.length > 0 && (
        <Section title="剧情节点" count={events.length}>
          <div className="rrows">{events.slice(0, 12).map((e) => <RecordRow key={e.id} table="timeline_events" row={e} kind={orderLabel(e)} sub={preview(e.summary, 60)} />)}</div>
          {events.length > 12 && <p className="muted small">完整的 {events.length} 个节点在时间线里。</p>}
        </Section>
      )}
    </>
  );
}

export const orderLabel = (e: Row) => (Number.isFinite(storyOrder(e)) ? '顺序 ' + String(e.story_order) : '顺序待定');

/* ---------- 剧情节点 ---------- */
export function EventDetail({ a, row: e }: P<TimelineEvent>) {
  const chapter = e.chapter_id ? rowBy(a, 'chapters', e.chapter_id) : null;
  const states = rowsOf(a, 'character_state_history').filter((x) => x.event_id === e.id);
  const relStates = rowsOf(a, 'relationship_stage_history').filter((x) => x.event_id === e.id);
  const ids = new Set([...rowsOf(a, 'event_characters').filter((x) => x.event_id === e.id).map((x) => String(x.character_id)), ...states.map((x) => String(x.character_id))]);
  const chars = rowsOf<Character>(a, 'characters').filter((c) => ids.has(String(c.id)));
  const memories = rowsOf(a, 'memories').filter((x) => x.event_id === e.id || (e.chapter_id && x.chapter_id === e.chapter_id));
  const patches = rowsOf(a, 'patch_notes').filter((x) => x.event_id === e.id || (e.chapter_id && x.chapter_id === e.chapter_id));
  return (
    <>
      <div className="tags lead-tags"><span>{orderLabel(e)}</span>{e.event_type ? <span>{String(e.event_type)}</span> : null}{e.status ? <span>{String(e.status)}</span> : null}</div>
      <Section title="剧情">
        <Fields rows={[['剧情摘要', e.summary], ['后续影响', e.consequence], ['故事时间', e.objective_time_label], ['主观时间', e.subjective_time_label], ['地点', e.location_name]]} />
      </Section>
      {chars.length > 0 && <Section title="出场人物" count={chars.length}><div className="chips">{chars.map((c) => <RecordChip key={c.id} table="characters" row={c} mono />)}</div></Section>}
      {chapter && (
        <Section title="关联章节">
          <RecordRow table="chapters" row={chapter} kind={String(chapter.chapter_type || '章节')} sub={preview(chapter.summary, 80)} />
        </Section>
      )}
      {states.length > 0 && (
        <Section title="人物变化" count={states.length}>
          {states.map((h) => (
            <details key={String(h.id)} className="fold">
              <summary><span>{titleOf(rowBy(a, 'characters', h.character_id))} · {String(h.state_kind || '状态变化')}</span></summary>
              <div className="fold-body"><FieldList obj={{ state_before: h.state_before, state_after: h.state_after, why_changed: h.why_changed }} /></div>
            </details>
          ))}
        </Section>
      )}
      {relStates.length > 0 && (
        <Section title="关系推进" count={relStates.length}>
          {relStates.map((h) => (
            <details key={String(h.id)} className="fold">
              <summary><span>{titleOf(rowBy(a, 'relationships', h.relationship_id))} · {String(h.stage_name || '关系变化')}</span></summary>
              <div className="fold-body"><FieldList obj={{ stage_detail: h.stage_detail, emotional_change: h.emotional_change, permanent_writeback: h.permanent_writeback }} /></div>
            </details>
          ))}
        </Section>
      )}
      {memories.length > 0 && <Section title="关联记载" count={memories.length}><div className="rrows">{memories.map((m) => <RecordRow key={String(m.id)} table="memories" row={m} sub={preview(m.summary || m.raw_text, 60)} />)}</div></Section>}
      {patches.length > 0 && <Section title="章节补充" count={patches.length}><div className="rrows">{patches.map((m) => <RecordRow key={String(m.id)} table="patch_notes" row={m} sub={preview(m.patch_detail, 60)} />)}</div></Section>}
    </>
  );
}

/* ---------- CP / 关系 ---------- */
export function RelationshipDetail({ a, row: r }: P<Relationship>) {
  const members = relationshipMembers(a, r);
  const names = members.length ? [] : ((r.member_names as string[] | null) || []);
  const stages = byStoryOrder(rowsOf(a, 'relationship_stage_history').filter((x) => x.relationship_id === r.id));
  const evIds = new Set(rowsOf(a, 'event_relationships').filter((x) => x.relationship_id === r.id).map((x) => String(x.event_id)));
  const events = byStoryOrder(rowsOf<TimelineEvent>(a, 'timeline_events').filter((e) => evIds.has(String(e.id))));
  return (
    <>
      <div className="tags lead-tags">{r.relation_kind && <span>{r.relation_kind}</span>}<span>{wname(a, r.world_id)}</span></div>
      {(members.length > 0 || names.length > 0) && (
        <Section title="关系成员">
          <div className="chips">
            {members.map((c) => <RecordChip key={c.id} table="characters" row={c} mono />)}
            {names.map((n) => <span key={n} className="rchip static">{n}</span>)}
          </div>
        </Section>
      )}
      <Section title="关系卡">
        <Fields rows={[['当前阶段', r.current_stage], ['核心相处方式', r.core_dynamic], ['硬性规则', r.hard_rules], ['状态', r.status]]} />
      </Section>
      {stages.length > 0 && (
        <Section title="关系历程" count={stages.length}>
          <ol className="stage-line">
            {stages.map((h) => (
              <li key={String(h.id)}>
                <details className="fold">
                  <summary><span>{String(h.stage_name || '关系变化')}</span>{h.active ? <Pill tone="ok">当前</Pill> : null}</summary>
                  <div className="fold-body"><FieldList obj={{ stage_detail: h.stage_detail, emotional_change: h.emotional_change, permanent_writeback: h.permanent_writeback }} /></div>
                </details>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {events.length > 0 && <Section title="有关剧情" count={events.length}><div className="rrows">{events.map((e) => <RecordRow key={e.id} table="timeline_events" row={e} kind={wname(a, e.world_id)} sub={preview(e.summary, 60)} />)}</div></Section>}
    </>
  );
}

/* ---------- 其它档案：把所有可读字段列出来 ---------- */
export function GenericDetail({ row }: P<Row>) {
  return (
    <Section title="完整内容">
      <FieldList obj={row} />
    </Section>
  );
}

export function scopeLine(a: Archive, table: string, row: Row): string {
  if (table === 'projects') return String(row.current_checkpoint || '世界项目');
  const parts = [row.project_id ? pname(a, row.project_id) : ''];
  if (row.world_id && table !== 'worlds') parts.push(wname(a, row.world_id));
  return parts.filter(Boolean).join(' · ') || '通用资料';
}
