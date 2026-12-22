// 各类档案的详情内容（在档案弹层里显示）。
import { startTransition, useEffect, useState, type ReactNode } from 'react';
import { Album } from '../components/Album';
import { CardContext, Fields, FieldList, Pill, Section, Value } from '../components/Fields';
import { rest } from '../data/api';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { preview, titleOf } from '../lib/format';
import { byStoryOrder, eventsOfCharacter, pname, relationsForCharacter, relationshipMembers, rowBy, rowsOf, storyOrder, wname, worldGroupKey } from '../lib/lookup';
import { moving } from '../motion/level';
import { useMi } from '../store';
import { RecordChip, RecordRow } from './RecordLink';
import { TieRoad } from './TieRoad';
import { catOf } from '../lib/graph';

/** 屏幕底下还看不见的那几节：等档案翻开了再摆，翻开的那一下就轻快 */
function Rest({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(() => !moving());
  useEffect(() => { if (on) return; const t = setTimeout(() => startTransition(() => setOn(true)), 430); return () => clearTimeout(t); }, [on]);
  return on ? <>{children}</> : <div className="rest-gap" aria-hidden="true" />;
}

type P<T> = { a: Archive; row: T };
const facets = (c: Character) => (c.profile_facets && typeof c.profile_facets === 'object' ? (c.profile_facets as Record<string, unknown>) : {});

/** 卡里套着的小卡（某个世界里的状态、某次变化）：铅笔改的是它自己，不是外面那张 */
const Card = ({ table, row, children }: { table: string; row: Row; children: React.ReactNode }) => <CardContext value={{ table, id: String(row.id) }}>{children}</CardContext>;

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
          <Fields rows={[['身份', original.identity, 'identity'], ['行业位置', original.position, 'position'], ['性格与行动引擎', original.engine, 'engine'], ['能力与专长', original.skills, 'skills'], ['外貌', original.appearance, 'appearance'], ['关系位置与边界', original.relation, 'relation'], ['硬性规则', c.hard_rules, 'hard_rules']]} />
        ) : (
          <Fields rows={[['基础资料', c.base_profile, 'base_profile'], ['性格核心', c.personality_core, 'personality_core'], ['外貌', c.appearance, 'appearance'], ['能力机制', c.abilities, 'abilities'], ['硬性规则', c.hard_rules, 'hard_rules'], ['状态', c.status]]} />
        )}
      </Section>
      <Rest>
      {Object.keys(rest).length > 0 && (
        <Section title="人物补充设定">
          <FieldList obj={rest} edit="profile_facets" />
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
                      <Card table="character_world_presence" row={p}><FieldList edit obj={Object.fromEntries(['identity_in_world', 'current_state', 'knowledge_state', 'body_state', 'emotional_state', 'current_location', 'alive_status'].map((k) => [k, p[k]]))} /></Card>
                    </article>
                  ))}
                  {hs.map((h) => (
                    <details key={String(h.id)} className="fold inner">
                      <summary><span>{String(h.state_kind || '状态变化')}</span></summary>
                      <div className="fold-body"><Card table="character_state_history" row={h}><FieldList edit obj={{ state_before: h.state_before, state_after: h.state_after, why_changed: h.why_changed }} /></Card></div>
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
      </Rest>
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
        <Fields rows={[['完整说明', w.description, 'description'], ['分叉状态', w.split_status, 'split_status'], ['是否影响父世界', w.affects_parent], ['状态', w.status]]} />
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
      <Rest>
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
      </Rest>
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
        <Fields rows={[['剧情摘要', e.summary, 'summary'], ['后续影响', e.consequence, 'consequence'], ['故事时间', e.objective_time_label, 'objective_time_label'], ['主观时间', e.subjective_time_label], ['地点', e.location_name, 'location_name']]} />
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
              <div className="fold-body"><Card table="character_state_history" row={h}><FieldList edit obj={{ state_before: h.state_before, state_after: h.state_after, why_changed: h.why_changed }} /></Card></div>
            </details>
          ))}
        </Section>
      )}
      {relStates.length > 0 && (
        <Section title="关系推进" count={relStates.length}>
          {relStates.map((h) => (
            <details key={String(h.id)} className="fold">
              <summary><span>{titleOf(rowBy(a, 'relationships', h.relationship_id))} · {String(h.stage_name || '关系变化')}</span></summary>
              <div className="fold-body"><Card table="relationship_stage_history" row={h}><FieldList edit obj={{ stage_detail: h.stage_detail, emotional_change: h.emotional_change, permanent_writeback: h.permanent_writeback }} /></Card></div>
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
          {members.length > 1 && members.length < 5 ? <TieRoad people={members} cat={catOf(String(r.relation_kind || ''))} rows={stages} /> : <div className="chips">
            {members.map((c) => <RecordChip key={c.id} table="characters" row={c} mono />)}
            {names.map((n) => <span key={n} className="rchip static">{n}</span>)}
          </div>}
        </Section>
      )}
      <Section title="关系卡">
        <Fields rows={[['当前阶段', r.current_stage, 'current_stage'], ['核心相处方式', r.core_dynamic, 'core_dynamic'], ['硬性规则', r.hard_rules, 'hard_rules'], ['状态', r.status]]} />
      </Section>
      {stages.length > 0 && (
        <Section title="关系历程" count={stages.length}>
          <ol className="stage-line">
            {stages.map((h) => (
              <li key={String(h.id)} data-step={String(h.id)}>
                <details className="fold">
                  <summary><span>{String(h.stage_name || '关系变化')}</span>{h.active ? <Pill tone="ok">当前</Pill> : null}</summary>
                  <div className="fold-body"><Card table="relationship_stage_history" row={h}><FieldList edit obj={{ stage_detail: h.stage_detail, emotional_change: h.emotional_change, permanent_writeback: h.permanent_writeback }} /></Card></div>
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

/* ---------- 其它档案：先给出它连着的档案，再把所有可读字段列出来 ---------- */
const LINKS: [string, string, string][] = [
  ['character_id', 'characters', '人物'], ['relationship_id', 'relationships', '关系'], ['world_id', 'worlds', '世界线'], ['event_id', 'timeline_events', '剧情节点'],
  ['chapter_id', 'chapters', '章节'], ['source_id', 'sources', '来源'],
];
export function GenericDetail({ a, row }: P<Row>) {
  const links = LINKS.map(([k, table, label]) => [rowBy(a, table, row[k]), table, label] as const).filter(([r]) => r);
  return (
    <>
      {links.length > 0 && (
        <div className="chips lead-chips">
          {links.map(([r, table, label]) => <RecordChip key={table} table={table} row={r!} label={label} />)}
        </div>
      )}
      <Section title="完整内容">
        <FieldList obj={row} edit />
      </Section>
    </>
  );
}

/* ---------- 原始来源：原文块目录（按原件顺序），点开一块从云端读全文 ---------- */
const FORMATS = ['word_blocks_v1', 'excel_rows_v1', 'word_parts_v1', 'verbatim_text_v1'];
const meta = (c: Row) => (c.metadata && typeof c.metadata === 'object' ? (c.metadata as Record<string, unknown>) : {});
export function SourceDetail({ a, row: s }: P<Row>) {
  const [legacy, setLegacy] = useState(false);
  const [limit, setLimit] = useState(20);
  const all = byStoryOrder(rowsOf(a, 'source_chunks').filter((c) => c.source_id === s.id), 'chunk_order');
  const canonical = all.filter((c) => FORMATS.includes(String(meta(c).format || '')));
  const chunks = canonical.length && !legacy ? canonical : all;
  const memories = rowsOf(a, 'memories').filter((m) => m.source_id === s.id);
  return (
    <>
      <Section title="来源说明">
        <Fields rows={[['所属范围', scopeLine(a, 'sources', s)], ['来源类型', s.source_type], ['来源日期', s.source_date], ['证据层级', s.authority_level], ['说明', s.note, 'note']]} />
      </Section>
      <Section title="原文" count={chunks.length}>
        <p className="muted small">{canonical.length ? `${canonical.length} 块完整重建的原文` : `${all.length} 块原文`}，按原件顺序排。点开一块读全文（要联网）。</p>
        {canonical.length > 0 && all.length > canonical.length && <button className="textbtn" onClick={() => setLegacy(!legacy)}>{legacy ? '只看完整重建版' : '也看较早的迁移副本'}</button>}
        <div className="rrows">
          {chunks.slice(0, limit).map((c) => <RecordRow key={String(c.id)} table="source_chunks" row={c} kind={`第 ${String(c.chunk_order ?? '?')} 块${meta(c).format ? ' · 完整重建' : ''}`} sub={String(c.chunk_kind || '')} />)}
        </div>
        {chunks.length > limit && <button className="wide more" onClick={() => setLimit(limit + 40)}>再列 {Math.min(40, chunks.length - limit)} 块（还剩 {chunks.length - limit}）</button>}
        {!chunks.length && <p className="muted small">这份来源还没有拆出原文块。</p>}
      </Section>
      {memories.length > 0 && (
        <Section title="从这里整理出的记载" count={memories.length}>
          <div className="rrows">{memories.slice(0, 30).map((m) => <RecordRow key={String(m.id)} table="memories" row={m} sub={preview(m.summary, 60)} />)}</div>
          {memories.length > 30 && <p className="muted small">还有 {memories.length - 30} 条，可以去档案馆按来源筛。</p>}
        </Section>
      )}
    </>
  );
}

const rawCache = new Map<string, Row>();
export function ChunkDetail({ a, row: c }: P<Row>) {
  const [raw, setRaw] = useState<Row | null>(rawCache.get(String(c.id)) || null);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const owner = useMi((s) => s.session?.user.id);
  useEffect(() => {
    const id = String(c.id);
    if (rawCache.has(id)) { setRaw(rawCache.get(id)!); return; }
    let alive = true;
    setErr('');
    rest<Row[]>('source_chunks?select=*&id=eq.' + encodeURIComponent(id)).then((rs) => {
      if (!alive || useMi.getState().session?.user.id !== owner) return;
      if (!rs?.[0]) { setErr('原文块不存在，或这个账号没有权限读'); return; }
      rawCache.set(id, rs[0]);
      setRaw(rs[0]);
    }, (e: Error) => { if (alive) setErr(e.message || '读取失败'); });
    return () => { alive = false; };
  }, [c.id, tries, owner]);
  const src = rowBy(a, 'sources', c.source_id);
  return (
    <>
      {src && <div className="chips lead-chips"><RecordChip table="sources" row={src} label="来源" /></div>}
      {!meta(c).format && <p className="notice small">这一块是较早的迁移副本；完整重建版在来源目录里。</p>}
      {!raw && !err && <p className="muted small loading-line">正在从云端读原文…</p>}
      {err && <p className="notice small">原文暂时读不到：{err}。没有把“读不到”当成“内容为空”。<button className="textbtn" onClick={() => setTries(tries + 1)}>重试</button></p>}
      {raw && <RawBody row={raw} />}
    </>
  );
}

function RawBody({ row }: { row: Row }) {
  const text = String(row.raw_text ?? '');
  let parsed: Record<string, unknown> | null = null;
  try { const j = JSON.parse(text); if (j && typeof j === 'object' && !Array.isArray(j)) parsed = j; } catch { /* 纯文字 */ }
  const fmt = parsed?.format;
  if (fmt === 'word_parts_v1') {
    return <>{((parsed!.parts as Row[]) || []).map((p, i) => <Section key={i} title={`${String(p.kind ?? '')} · ${String(p.part ?? '')}`}><Value v={p.text} /></Section>)}</>;
  }
  if (fmt === 'word_blocks_v1') {
    return (
      <div className="raw-body">
        {((parsed!.blocks as Row[]) || []).map((b, i) => b.kind === 'table' ? (
          <section key={i} className="source-table"><h5>原表 · {String(b.index ?? i + 1)}</h5>
            {((b.rows as unknown[][]) || []).map((r, j) => <div key={j} className="source-row"><b>第 {j + 1} 行</b>{Array.isArray(r) ? r.map((x, k) => <div key={k}><small>第 {k + 1} 列</small><Value v={x} /></div>) : <Value v={r} />}</div>)}
          </section>
        ) : <div key={i} className="source-paragraph"><Value v={b.text} /></div>)}
      </div>
    );
  }
  if (fmt === 'excel_rows_v1') {
    const headers = ((row.metadata as Record<string, unknown> | null)?.columns as string[] | undefined) || [];
    return (
      <div className="raw-body">
        <h4>{String(parsed!.sheet ?? '')}</h4>
        {((parsed!.rows as Row[]) || []).map((r, i) => (
          <details key={i} className="fold" open={i < 3}>
            <summary><span>原表第 {String(r.row ?? i + 1)} 行 · {String((r.values as unknown[])?.[0] ?? '')}</span></summary>
            <div className="fold-body"><FieldList obj={Object.fromEntries(((r.values as unknown[]) || []).map((v, j) => [`${j + 1}. ${headers[j] || '未命名列'}`, v]))} /></div>
          </details>
        ))}
      </div>
    );
  }
  return <div className="raw-body fulltext">{text || '（这一块是空的）'}</div>;
}

export function scopeLine(a: Archive, table: string, row: Row): string {
  if (table === 'projects') return String(row.current_checkpoint || '世界项目');
  const parts = [row.project_id ? pname(a, row.project_id) : ''];
  if (row.world_id && table !== 'worlds') parts.push(wname(a, row.world_id));
  return parts.filter(Boolean).join(' · ') || '通用资料';
}
