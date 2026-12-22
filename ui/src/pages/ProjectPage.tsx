// 项目主页：每个世界项目一间自己的档案室。
import { useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { Value } from '../components/Fields';
import { Icon } from '../components/Icon';
import type { Project, World } from '../data/types';
import { monogram, projectCounts, projectHue, projectLabel } from '../lib/derive';
import { preview } from '../lib/format';
import { isMainWorld, rowBy, rowsOf, wname } from '../lib/lookup';
import { motionLevel } from '../motion/level';
import { LookAround } from '../scene/Overview';
import { useMi } from '../store';
import { useRoute } from '../route';
import { CPGrid, PeopleGrid, WorldGroups } from '../views/lists';
import { TimelineLanes } from '../views/timeline';
import { StarMap, warmStarMap } from '../views/StarMap';
import { graphOf } from '../lib/graph';
import { RecordRow } from '../views/RecordLink';
import { SECTIONS, TableSection } from './ArchivePage';
import { WorldSelect } from './TimelinePage';

const TABS = [
  ['overview', '总览'],
  ['map', '星图'],
  ['timeline', '时间线'],
  ['people', '人物'],
  ['cp', 'CP'],
  ['worlds', '世界线'],
  ['archive', '资料柜'],
] as const;
type Tab = (typeof TABS)[number][0];

export function ProjectPage() {
  const route = useRoute();
  const a = useMi((s) => s.archive);
  const setParams = useMi((s) => s.setParams);
  const go = useMi((s) => s.go);
  const p = rowBy<Project>(a, 'projects', route.params?.id);
  const tab = (route.params?.tab as Tab) || 'overview';
  const [q, setQ] = useState('');
  const [world, setWorld] = useState('all');
  // 趁空闲提前排好人物星图
  const pid = p?.id;
  useEffect(() => {
    if (!a || !pid) return;
    const t = setTimeout(() => warmStarMap(graphOf(a, pid, 'people')), 900);
    return () => clearTimeout(t);
  }, [a, pid]);
  if (!a) return <div className="empty">正在打开档案…</div>;
  if (!p) return (
    <div className="panel moving"><p><b>这个世界项目在本机找不到了。</b></p><button className="primary" onClick={() => go('home')}>回书房</button></div>
  );
  const n = projectCounts(a, p.id);
  const setTab = (t: Tab) => { setQ(''); setParams({ tab: t }); };

  return (
    <>
      <div className="project-hero" style={{ ['--project-hue' as string]: projectHue(p) }}>
        <div className="project-sigil" aria-hidden="true">{monogram(projectLabel(p))}</div>
        <div className="kind">WORLD STUDIO · 专属档案室</div>
        <LookAround kind="worlds" pid={p.id} />
        <h1>{projectLabel(p)}</h1>
        <p className="muted small">{p.current_checkpoint || '当前进度尚未单独标记'}</p>
        <div className="project-mini-stats">
          <span>{n.worlds}<small>世界线</small></span>
          <span>{n.events}<small>剧情节点</small></span>
          <span>{n.people}<small>人物</small></span>
          <span>{n.cp}<small>CP / 关系</small></span>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="项目分栏">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} data-project-tab={k} onClick={() => setTab(k)}>
            {tab === k && <m.span className="tab-pill" layoutId="project-tab-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} aria-hidden="true" />}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="tab-body">
        {tab === 'overview' && <Overview p={p} onJump={setTab} />}
        {tab === 'map' && <MapTab p={p} />}
        {tab === 'timeline' && (
          <>
            <div className="filters with-look"><WorldSelect projectId={p.id} value={world} onChange={setWorld} /><LookAround kind="timeline" pid={p.id} /></div>
            <TimelineLanes key={world} projectId={p.id} worldId={world} onWorld={setWorld} />
          </>
        )}
        {tab === 'people' && (
          <>
            <div className="filters"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜名字、别名、身份" aria-label="筛选人物" /></div>
            <PeopleGrid projectId={p.id} q={q} />
          </>
        )}
        {tab === 'cp' && (
          <>
            <div className="filters"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜 CP、成员、当前阶段" aria-label="筛选 CP" /></div>
            <CPGrid projectId={p.id} q={q} />
          </>
        )}
        {tab === 'worlds' && <WorldGroups projectId={p.id} />}
        {tab === 'archive' && <Cabinet key={p.id} p={p} />}
      </div>
    </>
  );
}

/** 星图：人物关系网 / 世界线网 */
function MapTab({ p }: { p: Project }) {
  const a = useMi((s) => s.archive);
  const route = useRoute();
  const setParams = useMi((s) => s.setParams);
  const mode = route.params?.map === 'worlds' ? 'worlds' : 'people';
  const graph = graphOf(a, p.id, mode);
  const top = useRef<HTMLDivElement>(null);
  // 点进星图时把它滚到顶栏下面，整张图一眼看全
  useEffect(() => { top.current?.scrollIntoView({ block: 'start', behavior: motionLevel() === 'off' ? 'auto' : 'smooth' }); }, []);
  return (
    <>
      <div className="seg map-seg" ref={top} role="tablist" aria-label="星图种类">
        {([['people', '人物关系'], ['worlds', '世界线']] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setParams({ map: k })}>
            {mode === k && <m.span className="seg-pill" layoutId="map-seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} aria-hidden="true" />}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <StarMap key={mode} graph={graph} kind={mode === 'people' ? '人物关系' : '世界线'} empty={mode === 'people' ? '这个世界还没有人物，星空空荡荡的' : '这个世界还没有世界线'} />
    </>
  );
}

function Overview({ p, onJump }: { p: Project; onJump: (t: Tab) => void }) {
  const a = useMi((s) => s.archive);
  const n = projectCounts(a, p.id);
  const mainIds = new Set(rowsOf<World>(a, 'worlds').filter((w) => w.project_id === p.id && isMainWorld(w)).map((w) => w.id));
  const num = (v: unknown) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : -Infinity);
  const chapters = rowsOf(a, 'chapters').filter((c) => c.project_id === p.id && (!mainIds.size || mainIds.has(String(c.world_id)))).sort((x, y) => num(y.story_order) - num(x.story_order)).slice(0, 5);
  return (
    <>
      <article className="card story-card">
        <div className="kind">这个世界的故事</div>
        <p>{p.description || '这里收好了这个世界的人物、剧情与设定。'}</p>
      </article>
      <button className="card map-teaser click" data-feel="ink" onClick={() => onJump('map')}>
        <span className="map-teaser-sky" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
        <span className="map-teaser-text">
          <b>打开星图</b>
          <small>{n.people} 颗人物星 · {n.cp} 条关系线 · {n.worlds} 条世界线</small>
        </span>
        <Icon name="orbit" size={22} />
      </button>
      <div className="shortcut-grid">
        {([['timeline', '故事时间线', n.events, '按世界线翻阅剧情'], ['people', '人物图鉴', n.people, '设定、状态与相关故事'], ['cp', 'CP 与关系', n.cp, '感情与关系的变化'], ['worlds', '世界分支', n.worlds, '正史、番外与各条 IF']] as const).map(([t, title, count, desc]) => (
          <button key={t} className="shortcut" data-feel="ink" onClick={() => onJump(t)}><b>{count}</b><span>{title}</span><small>{desc}</small></button>
        ))}
      </div>
      {chapters.length > 0 && (
        <>
          <div className="section"><h2>最近的章节记载</h2></div>
          <div className="rrows">{chapters.map((c) => <RecordRow key={String(c.id)} table="chapters" row={c} kind={wname(a, c.world_id)} sub={preview(c.summary, 60)} />)}</div>
        </>
      )}
      {p.authoritative_source_rule ? (
        <details className="fold rules">
          <summary><span><Icon name="book" size={16} /> 这个世界的写作与来源规则</span></summary>
          <div className="fold-body"><Value v={p.authoritative_source_rule} /></div>
        </details>
      ) : null}
    </>
  );
}

const CABINET: [string, string][] = [['threads', '伏笔'], ['chapters', '章节'], ['memories', '文字记载'], ['lore', '设定'], ['quotes', '台词'], ['rules', '写作规则'], ['overrides', '设定覆盖'], ['patches', '章节补丁']];

/** 资料柜：一只八个抽屉的柜子。点哪个，哪个就拉出来，里面的卡片摊在下面的托盘里。 */
function Cabinet({ p }: { p: Project }) {
  const a = useMi((s) => s.archive);
  const count = useMemo(() => Object.fromEntries(CABINET.map(([k]) => [k, rowsOf(a, SECTIONS[k].table!).filter((r) => r.project_id === p.id).length])), [a, p.id]);
  const [open, setOpen] = useState(() => (CABINET.find(([k]) => count[k]) || CABINET[0])[0]);
  const total = CABINET.reduce((n, [k]) => n + count[k], 0), table = SECTIONS[open].table!;
  return (
    <>
      <div className="cab-top"><span className="muted small">八个抽屉，一共 {total} 份</span><LookAround kind="archive" pid={p.id} /></div>
      <div className="cabinet">
        <div className="chest" role="tablist" aria-label="资料柜的抽屉">
          {CABINET.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={open === k} data-cab={k} className={'cdrawer' + (open === k ? ' out' : '') + (count[k] ? '' : ' bare')} onClick={() => setOpen(k)}>
              <span className="cd-in" aria-hidden="true"><i /><i /><i /></span>
              <span className="cd-front">
                <span className="cd-plate"><b>{label}</b><small>{count[k]}</small></span>
                <i className="cd-pull" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
        <div className="cab-tray" role="tabpanel" key={open} aria-label={CABINET.find(([k]) => k === open)![1]} style={{ ['--from' as string]: CABINET.findIndex(([k]) => k === open) % 4 }}>
          <TableSection table={table} pid={p.id} tabs />
        </div>
      </div>
    </>
  );
}
