// 可复用的列表：人物墙、世界线分组、时间线泳道、CP 墙。全局页和项目页共用。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { projectLabel, projectRank, projectsInOrder, withUserOrder } from '../lib/derive';
import { findFactions } from '../lib/factions';
import { titleOf } from '../lib/format';
import { pname, rowsOf, storyOrder, WORLD_GROUPS, worldGroupKey } from '../lib/lookup';
import { deckOf } from '../lib/people';
import { loadFolds, saveFolds } from '../lib/personal';
import { useProgressive, useWarm } from '../lib/progressive';
import { hintFlip } from '../motion/feel';
import { motionLevel } from '../motion/level';
import { useMi } from '../store';
import { CharacterCard, EventCard, RelationshipCard, WorldCard } from './cards';
import { orderLabel } from './details';
import { hasOrder, SortBar, SortButton, SortGrid, type Bunch, type Scope } from './Sortable';

export function ProjectSelect({ value, onChange, label = '世界项目' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const projects = projectsInOrder(a);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="all">全部世界项目</option>
      {projects.map((p) => <option key={p.id} value={p.id}>{projectLabel(p)}</option>)}
    </select>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

const match = (q: string, ...xs: unknown[]) => !q || xs.some((x) => (Array.isArray(x) ? x.join(' ') : String(x ?? '')).toLocaleLowerCase().includes(q));

const sortTip = (scope: Scope | null) => (!scope ? '' : hasOrder(scope) ? '按我排的顺序 · 横划翻面' : '长按拖动 · 横划翻面');

/** 人物按项目分成一段一段；看全部时，段的先后默认跟着书房 */
function usePeople(projectId: string, q: string) {
  const a = useMi((s) => s.archive);
  const sortRev = useMi((s) => s.sortRev);
  return useMemo(() => {
    const t = q.trim().toLocaleLowerCase();
    const by = new Map<string, Character[]>();
    for (const c of rowsOf<Character>(a, 'characters')) {
      if ((projectId !== 'all' && c.project_id !== projectId) || !match(t, c.canonical_name, c.display_name, c.aliases, c.role_label)) continue;
      const k = c.project_id ? String(c.project_id) : '';
      (by.get(k) || by.set(k, []).get(k)!).push(c);
    }
    const known = projectsInOrder(a, 'people').filter((p) => by.has(p.id)).map((p) => ({ id: p.id, name: projectLabel(p) }));
    const seen = new Set(known.map((p) => p.id));
    return [...known, ...[...by.keys()].filter((k) => !seen.has(k)).map((k) => ({ id: k, name: pname(a, k) }))]
      .map((p) => ({ ...p, rows: withUserOrder(by.get(p.id)!, a?.sortPrefs, 'characters', p.id, titleOf) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, projectId, q, sortRev]);
}

function PeopleSort({ scope, rows, title, label }: { scope: Scope; rows: Character[]; title: string; label?: string }) {
  const items = () => rows.map((c) => ({ id: c.id, name: titleOf(c), sub: c.role_label || '', person: true }));
  // 从身份描述里认出来的一伙伙人（和星图上的阵营是同一套认法）
  const bunches = () => findFactions(rows.map((c) => ({ id: c.id, name: titleOf(c), text: c.role_label || '' })));
  return <SortButton scope={scope} title={title} label={label} items={items} bunches={bunches} />;
}

const VIEWS = [['flat', 'rows', '横版卡片'], ['tile', 'tiles', '小卡牌']] as const;
function ViewPick() {
  const view = useMi((s) => s.peopleView), set = useMi((s) => s.setPeopleView);
  return <div className="viewpick" role="group" aria-label="人物卡的样子">{VIEWS.map(([k, icon, name]) => <button key={k} className={view === k ? 'on' : ''} aria-pressed={view === k} aria-label={name} data-view={k} onClick={() => set(k)}><Icon name={icon} size={17} /></button>)}</div>;
}

export function PeopleGrid({ projectId, q }: { projectId: string; q: string }) {
  const owner = useMi((s) => s.session?.user.id || '');
  const view = useMi((s) => s.peopleView);
  const openDeck = useMi((s) => s.openDeck);
  const groups = usePeople(projectId, q);
  const [folds, setFolds] = useState(() => new Set(loadFolds(owner)));
  const all = projectId === 'all', finding = !!q.trim();
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const folded = (id: string) => all && !finding && folds.has(id);
  const fold = (id: string) => { const next = new Set(folds); if (!next.delete(id)) next.add(id); setFolds(next); saveFolds(owner, [...next]); };
  let left = useProgressive(groups.reduce((n, g) => n + (folded(g.id) ? 0 : g.rows.length), 0), 14);
  const drawn = left;
  // 换样子的时候轻轻过渡一下
  const box = useRef<HTMLDivElement>(null), was = useRef(view);
  useWarm(box, '.identity-card', [view, projectId, q, drawn, [...folds].join()].join('|'));
  useEffect(() => {
    if (was.current === view) return;
    was.current = view;
    if (motionLevel() !== 'off') box.current?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [view]);
  useEffect(() => { if (total) hintFlip(box.current, 'mi_flip_hint'); }, [!!total]);
  const scope: Scope | null = finding ? null : all ? { type: 'projects', key: 'people' } : { type: 'characters', key: projectId };
  return (
    <>
      <SortBar left={total + ' 位人物'} tip={total < 2 ? '' : all && scope ? '长按拖动 · 横划翻面' : sortTip(scope)}>
        {total > 0 && <ViewPick />}
        {total > 0 && !finding && <button className="icon deck-open" aria-label="拿起卡牌看看" onClick={() => { const ids = deckOf(useMi.getState().archive, projectId); openDeck({ ids, at: ids[0] }); }}><Icon name="cards" size={18} /></button>}
        {scope && all && groups.length > 1 && <SortButton scope={scope} title="项目的先后" label="项目先后" items={() => groups.map((g) => ({ id: g.id, name: g.name, sub: g.rows.length + ' 位人物' })).filter((g) => g.id)} note="整个项目一起挪：点「置顶」，或者按住右边的 ☰ 拖。这里只管人物页，不影响书房。" reset="跟着书房的顺序" />}
        {scope && !all && total > 1 && <PeopleSort scope={scope} rows={groups[0].rows} title="人物" />}
      </SortBar>
      <div ref={box} className="people">
        {groups.map((g) => {
          const shut = folded(g.id), n = shut ? 0 : Math.min(g.rows.length, left);
          if (!shut && !n) return null; // 还没轮到画它
          left -= n;
          const own = finding || !g.id ? null : { type: 'characters', key: g.id };
          return (
            <section key={g.id} className="pgroup" data-group={g.id}>
              {all && (
                <div className="pgroup-head">
                  <button className="pgroup-fold" aria-expanded={!shut} disabled={finding} onClick={() => fold(g.id)}><Icon name="fold" size={17} /><b>{g.name}</b><small>{g.rows.length}</small></button>
                  {own && g.rows.length > 1 && <PeopleSort scope={own} rows={g.rows} title={g.name + '的人物'} />}
                </div>
              )}
              {!shut && <SortGrid scope={own} rows={g.rows} shown={n} className={'identity-grid ' + view} render={(c) => <CharacterCard key={c.id} c={c} view={view} />} />}
            </section>
          );
        })}
        {!total && <Empty>{q ? '没有找到这个人物' : '这里还没有人物'}</Empty>}
      </div>
    </>
  );
}

/** 混着好几个项目时，可以一键选中其中一个项目的 */
function byProject(a: Archive | null, rows: Row[]): Bunch[] {
  const m = new Map<string, string[]>();
  for (const r of rows) { const k = pname(a, r.project_id); (m.get(k) || m.set(k, []).get(k)!).push(String(r.id)); }
  return [...m].map(([label, ids]) => ({ label, ids }));
}

export function WorldGroups({ projectId }: { projectId: string }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.sortRev);
  const all = projectId === 'all', rank = projectRank(a);
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => all || w.project_id === projectId);
  const groups = WORLD_GROUPS.map((g) => [g, withUserOrder(worlds.filter((w) => worldGroupKey(w) === g), a?.sortPrefs, 'worlds', projectId + ':' + g, (w) => (all ? rank(w.project_id) : '') + w.name)] as const).filter(([, xs]) => xs.length);
  const shown = useProgressive(groups.length, 1, 1);
  if (!groups.length) return <Empty>这里还没有世界线</Empty>;
  return (
    <>
      {worlds.length > 1 && <p className="muted small count-line">长按在同一组里拖动，横着划一下翻面</p>}
      {groups.slice(0, shown).map(([g, xs]) => {
        const scope = { type: 'worlds', key: projectId + ':' + g };
        return (
          <section key={g} className="worldgroup">
            <div className="group-head">
              <h3>{g}<small> · {xs.length}</small></h3>
              {xs.length > 1 && <SortButton scope={scope} title={g} items={() => xs.map((w) => ({ id: w.id, name: w.name, sub: [all && pname(a, w.project_id), w.world_kind].filter(Boolean).join(' · ') }))} bunches={all ? () => byProject(a, xs) : undefined} />}
            </div>
            <SortGrid scope={scope} rows={xs} className="grid" render={(w) => <WorldCard key={w.id} w={w} showProject={all} />} />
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
  const all = projectId === 'all', rank = projectRank(a), used = new Set(events.map((e) => e.world_id));
  const scope = { type: 'worlds', key: all ? 'timeline-all' : 'timeline-' + projectId };
  const worlds = withUserOrder(rowsOf<World>(a, 'worlds').filter((w) => used.has(w.id)), a?.sortPrefs, 'worlds', scope.key, (w) => rank(w.project_id) + w.name);
  const loose = events.filter((e) => !e.world_id);
  const shown = useProgressive(worlds.length, 1, 2);
  if (!events.length) return <Empty>当前筛选没有剧情节点</Empty>;
  return (
    <>
      <p className="notice small">正史、番外和 IF 分栏显示；顺序为空的节点写“顺序待定”，不拿文件日期冒充剧情时间。长按节点可以拖动，只改这里看到的先后。</p>
      {worldId === 'all' && worlds.length > 1 && (
        <SortBar left={worlds.length + ' 条世界线'}>
          <SortButton scope={scope} title="世界线的先后" label="哪条线在前" items={() => worlds.map((w) => ({ id: w.id, name: w.name, sub: [all && pname(a, w.project_id), w.world_kind].filter(Boolean).join(' · ') }))} bunches={all ? () => byProject(a, worlds) : undefined} />
        </SortBar>
      )}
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
  const scope: Scope | null = q.trim() ? null : { type: 'relationships', key: projectId };
  const t = q.trim().toLocaleLowerCase();
  const rels = withUserOrder(rowsOf<Relationship>(a, 'relationships').filter((r) => (projectId === 'all' || r.project_id === projectId) && match(t, r.name, r.member_names, r.current_stage, r.relation_kind, r.core_dynamic)), a?.sortPrefs, 'relationships', projectId, (r) => r.name);
  const shown = useProgressive(rels.length, 10);
  return (
    <>
      <SortBar left={rels.length + ' 段关系'} tip={rels.length > 1 ? sortTip(scope) : ''}>
        {scope && rels.length > 1 && <SortButton scope={scope} title="CP 与关系" items={() => rels.map((r) => ({ id: r.id, name: r.name, sub: String(r.current_stage || '') }))} />}
      </SortBar>
      <SortGrid scope={scope} rows={rels} shown={shown} className="cp-grid" render={(r) => <RelationshipCard key={r.id} r={r} />}>
        {!rels.length && <Empty>{q ? '没有找到这段关系' : '这里还没有记录 CP 与关系'}</Empty>}
      </SortGrid>
    </>
  );
}
