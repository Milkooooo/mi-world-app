// 可复用的列表：人物墙、世界线分组、时间线泳道、CP 墙。全局页和项目页共用。
import { useMemo, useState } from 'react';
import type { Character, Project, Relationship, TimelineEvent, World } from '../data/types';
import { projectLabel, withUserOrder } from '../lib/derive';
import { titleOf } from '../lib/format';
import { pname, rowsOf, storyOrder, WORLD_GROUPS, worldGroupKey } from '../lib/lookup';
import { useProgressive } from '../lib/progressive';
import { useMi } from '../store';
import { CharacterCard, EventCard, RelationshipCard, WorldCard } from './cards';
import { orderLabel } from './details';
import { SortBar, SortButton, SortGrid, type Scope } from './Sortable';

export function ProjectSelect({ value, onChange, label = '世界项目' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const projects = withUserOrder(rowsOf<Project>(a, 'projects'), a?.sortPrefs, 'projects', 'home', projectLabel);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="all">全部世界项目</option>
      {projects.map((p) => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}
    </select>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

const match = (q: string, ...xs: unknown[]) => !q || xs.some((x) => (Array.isArray(x) ? x.join(' ') : String(x ?? '')).toLocaleLowerCase().includes(q));

/** 只有单看一个项目、又没在筛选时才能排：不然排的是哪一份就说不清了 */
const scopeOf = (type: string, projectId: string, q = ''): Scope | null => (projectId === 'all' || q.trim() ? null : { type, key: projectId });
const idleTip = (q: string) => (q.trim() ? '' : '选一个项目就能拖动排序');

export function PeopleGrid({ projectId, q }: { projectId: string; q: string }) {
  const a = useMi((s) => s.archive);
  const sortRev = useMi((s) => s.sortRev);
  const people = useMemo(() => {
    const t = q.trim().toLocaleLowerCase();
    const rows = rowsOf<Character>(a, 'characters').filter((c) => (projectId === 'all' || c.project_id === projectId) && match(t, c.canonical_name, c.display_name, c.aliases, c.role_label));
    return withUserOrder(rows, a?.sortPrefs, 'characters', projectId, (c) => (projectId === 'all' ? pname(a, c.project_id) + '/' : '') + titleOf(c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, projectId, q, sortRev]);
  const shown = useProgressive(people.length, 10);
  const scope = scopeOf('characters', projectId, q);
  return (
    <>
      <SortBar scope={scope} count={people.length} left={people.length + ' 位人物'} idle={idleTip(q)} title="人物" items={() => people.map((c) => ({ id: c.id, name: titleOf(c), sub: c.role_label || '' }))} />
      <SortGrid scope={scope} rows={people} shown={shown} className="grid identity-grid" render={(c) => <CharacterCard key={c.id} c={c} />}>
        {!people.length && <Empty>{q ? '没有找到这个人物' : '这里还没有人物'}</Empty>}
      </SortGrid>
    </>
  );
}

export function WorldGroups({ projectId }: { projectId: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => projectId === 'all' || w.project_id === projectId);
  const groups = WORLD_GROUPS.map((g) => [g, withUserOrder(worlds.filter((w) => worldGroupKey(w) === g), a?.sortPrefs, 'worlds', projectId + ':' + g, (w) => w.name)] as const).filter(([, xs]) => xs.length);
  const shown = useProgressive(groups.length, 1, 1);
  if (!groups.length) return <Empty>这里还没有世界线</Empty>;
  return (
    <>
      {worlds.length > 1 && <p className="muted small count-line">{projectId === 'all' ? idleTip('') : '长按卡片可以在同一组里拖动'}</p>}
      {groups.slice(0, shown).map(([g, xs]) => {
        const scope = projectId === 'all' ? null : { type: 'worlds', key: projectId + ':' + g };
        return (
          <section key={g} className="worldgroup">
            <div className="group-head">
              <h3>{g}<small> · {xs.length}</small></h3>
              {scope && xs.length > 1 && <SortButton scope={scope} title={g} items={() => xs.map((w) => ({ id: w.id, name: w.name, sub: w.world_kind || '' }))} />}
            </div>
            <SortGrid scope={scope} rows={xs} className="grid" render={(w) => <WorldCard key={w.id} w={w} showProject={projectId === 'all'} />} />
          </section>
        );
      })}
    </>
  );
}

const LANE_PAGE = 30;

export function TimelineLanes({ projectId, worldId }: { projectId: string; worldId: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const events = rowsOf<TimelineEvent>(a, 'timeline_events').filter((e) => (projectId === 'all' || e.project_id === projectId) && (worldId === 'all' || e.world_id === worldId));
  const worlds = withUserOrder(rowsOf<World>(a, 'worlds').filter((w) => events.some((e) => e.world_id === w.id)), a?.sortPrefs, 'worlds', projectId === 'all' ? 'timeline-all' : 'timeline-' + projectId, (w) => pname(a, w.project_id) + '/' + w.name);
  const loose = events.filter((e) => !e.world_id);
  const shown = useProgressive(worlds.length, 1, 2);
  if (!events.length) return <Empty>当前筛选没有剧情节点</Empty>;
  return (
    <>
      <p className="notice small">正史、番外和 IF 分栏显示；顺序为空的节点写“顺序待定”，不拿文件日期冒充剧情时间。长按节点可以拖动，只改这里看到的先后。</p>
      {worlds.slice(0, shown).map((w) => <Lane key={w.id} w={w} rows={events.filter((e) => e.world_id === w.id)} />)}
      {loose.length > 0 && shown >= worlds.length && <Lane w={{ id: 'unassigned', name: '世界尚未确定', project_id: projectId === 'all' ? null : projectId } as World} rows={loose} />}
    </>
  );
}

function Lane({ w, rows }: { w: World; rows: TimelineEvent[] }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const scope = w.id === 'unassigned' ? null : { type: 'timeline_events', key: String(w.id) };
  const [shown, setShown] = useState(LANE_PAGE);
  const ordered = withUserOrder(rows, a?.sortPrefs, 'timeline_events', String(w.id), (e) => storyOrder(e));
  return (
    <section className="lane" data-world={w.id}>
      <div className="lane-head">
        <div>
          <div className="kind">{pname(a, w.project_id)}{w.world_kind ? ' · ' + w.world_kind : ''}</div>
          <h2>{w.name}</h2>
        </div>
        <div className="lane-tools">
          <span className="pill">{ordered.length} 个节点</span>
          {scope && ordered.length > 1 && <SortButton scope={scope} title={w.name + '的节点'} items={() => ordered.map((e) => ({ id: e.id, name: e.title, sub: orderLabel(e) }))} />}
        </div>
      </div>
      <SortGrid scope={scope} rows={ordered} shown={shown} className="lane-list" render={(e) => <EventCard key={e.id} e={e} />} />
      {ordered.length > shown && <button className="wide more" onClick={() => setShown(shown + LANE_PAGE * 2)}>再展开 {Math.min(LANE_PAGE * 2, ordered.length - shown)} 个（还剩 {ordered.length - shown}）</button>}
    </section>
  );
}

export function CPGrid({ projectId, q }: { projectId: string; q: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const scope = scopeOf('relationships', projectId, q);
  const t = q.trim().toLocaleLowerCase();
  const rels = withUserOrder(rowsOf<Relationship>(a, 'relationships').filter((r) => (projectId === 'all' || r.project_id === projectId) && match(t, r.name, r.member_names, r.current_stage, r.relation_kind, r.core_dynamic)), a?.sortPrefs, 'relationships', projectId, (r) => r.name);
  const shown = useProgressive(rels.length, 10);
  return (
    <>
      <SortBar scope={scope} count={rels.length} left={rels.length + ' 段关系'} idle={idleTip(q)} title="CP 与关系" items={() => rels.map((r) => ({ id: r.id, name: r.name, sub: String(r.current_stage || '') }))} />
      <SortGrid scope={scope} rows={rels} shown={shown} className="grid cp-grid" render={(r) => <RelationshipCard key={r.id} r={r} />}>
        {!rels.length && <Empty>{q ? '没有找到这段关系' : '这里还没有记录 CP 与关系'}</Empty>}
      </SortGrid>
    </>
  );
}
