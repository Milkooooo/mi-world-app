import { useMemo, useState } from 'react';
import { m, type Variants } from 'motion/react';
import { Icon } from '../components/Icon';
import { PackCard } from '../components/Pack';
import { displayNameOf } from '../data/session';
import type { Project } from '../data/types';
import { monogram, openBackfill, projectCounts, projectHue, projectLabel, quickTerms, withUserOrder } from '../lib/derive';
import { recentSearches, rememberSearch } from '../lib/recent';
import { LookAround } from '../scene/Overview';
import { useMi } from '../store';
import { Empty } from '../views/lists';
import { Shelf } from '../views/Shelf';
import { SortButton, SortGrid } from '../views/Sortable';
import { Counter, SplitTitle } from '../motion/anime';
import { openBook } from '../motion/flight';
import { motionLevel } from '../motion/level';

const listV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.12 } } };
const itemV: Variants = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 26 } } };

export function HomePage() {
  const archive = useMi((s) => s.archive);
  const session = useMi((s) => s.session);
  const go = useMi((s) => s.go);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const sortRev = useMi((s) => s.sortRev);
  useMi((s) => s.pendingRev);
  const ready = !!archive?.complete;
  const name = displayNameOf(session?.user);

  const projects = useMemo(() => {
    const rows = withUserOrder(archive?.projects || [], archive?.sortPrefs, 'projects', 'home', projectLabel);
    const f = filter.trim().toLowerCase();
    return f ? rows.filter((p) => [p.name, p.short_name, p.code, p.description].some((x) => String(x || '').toLowerCase().includes(f))) : rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archive, filter, sortRev]);
  const scope = ready && !filter.trim() ? { type: 'projects', key: 'home' } : null;

  const chips = useMemo(() => quickTerms(archive, recentSearches()), [archive]);
  const pending = archive?.pendingEdits || [];
  const n = (rows: unknown[] | undefined) => (ready ? rows?.length || 0 : '…');

  const search = (text: string) => {
    const t = text.trim();
    if (!t) return;
    rememberSearch(t);
    go('search', { q: t });
  };

  return (
    <>
      <div className="hero">
        <div className="eyebrow">{name ? `${name}的私人世界档案馆` : '私人世界档案馆'}</div>
        <div className="hero-star" aria-hidden="true">✧</div>
        <SplitTitle text="今天，翻开哪个世界？" delay={80} />
        <p className="hero-note">把灵感收好，让每一个故事都有迹可循。</p>
        <LookAround kind="home" />
        <form className="search" onSubmit={(e) => { e.preventDefault(); search(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜人物、剧情、CP、伏笔、台词、设定……" aria-label="搜索档案" />
          <button className="primary" type="submit">搜</button>
        </form>
        {chips.length > 0 && (
          <div className="quick">
            {chips.map((c) => <button key={c} className="chip" onClick={() => search(c)}>{c}</button>)}
          </div>
        )}
      </div>

      <div className="banner">
        <span className={'sync-dot' + (ready ? '' : ' busy')} />
        <div>
          <b>{ready ? '所有档案，安心收好' : '正在整理你的档案'}</b>
          <span>{archive?.memories?.length || 0} 条文字记载 · {archive?.sources?.length || 0} 份原始资料</span>
        </div>
        <button className="textbtn" onClick={() => go('archive', { section: 'backfill' })}>
          {openBackfill(archive)} 项待补证 <Icon name="arrow" size={16} />
        </button>
      </div>

      <PackCard />

      <div className="stats" aria-label="档案总览">
        {([
          ['项目', n(archive?.projects), () => document.querySelector('.page.active #my-worlds')?.scrollIntoView({ block: 'start', behavior: motionLevel() === 'off' ? 'auto' : 'smooth' })],
          ['世界线', n(archive?.worlds), () => go('worlds', undefined, { root: true })],
          ['时间节点', n(archive?.events), () => go('timeline', undefined, { root: true })],
          ['人物', n(archive?.characters), () => go('people', undefined, { root: true })],
          ['关系线', n(archive?.relations), () => go('archive', { section: 'relations' })],
          ['待核对修改', n(archive?.pendingEdits), () => go('archive', { section: 'changes' })],
        ] as const).map(([label, value, onClick]) => (
          <button className="card stat" key={label} data-feel="ink" onClick={onClick}>
            <div className="stat-label">{label}</div>
            <div className="num">{ready ? <Counter value={value} delay={150} /> : <span className="shimmer-block" aria-label="正在统计" />}</div>
          </button>
        ))}
      </div>

      <Shelf />

      <div className="section" id="my-worlds">
        <h2>我的世界</h2>
        <label className="filter">
          <Icon name="search" size={16} />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="找一个世界" aria-label="筛选世界项目" />
        </label>
        {scope && projects.length > 1 && <SortButton scope={scope} title="我的世界" items={() => projects.map((p) => ({ id: p.id, name: projectLabel(p), sub: p.current_checkpoint || '' }))} />}
      </div>
      <m.div variants={listV} initial="hidden" animate="show" key={ready ? 'ready' : 'wait'}>
        <SortGrid scope={scope} rows={projects} className="grid" render={(p) => <ProjectCard key={p.id} p={p} />}>
        {!ready && !projects.length && [0, 1].map((i) => <div key={i} className="card project-card skeleton-card" aria-hidden="true"><span className="shimmer-block w60" /><span className="shimmer-block w90" /><span className="shimmer-block w40" /></div>)}
        {ready && !projects.length && <Empty kind={filter ? 'search' : 'book'}>{filter ? '没有找到这个世界' : '还没有世界项目，从第一个故事开始吧'}</Empty>}
        </SortGrid>
      </m.div>

      <div className="section">
        <h2>待核对修改</h2>
        <button className="textbtn" onClick={() => go('archive', { section: 'changes' })}>去看看</button>
      </div>
      <div className="stack">
        {pending.length ? (
          <>
            <p className="muted small">共 {pending.length} 条待核对{pending.length > 3 ? ' · 这里先放最近 3 条' : ''}</p>
            {pending.slice(0, 3).map((x) => (
              <div className="card memo" key={x.change_item_id}>
                <i className="seal" aria-hidden="true">待核对</i>
                <div className="kind">待核对</div>
                <div className="title">{x.summary || x.action_label || '修改提议'}</div>
                <div className="desc">{x.reason || '等待联动检查'}</div>
              </div>
            ))}
          </>
        ) : (
          <Empty kind={ready ? 'clear' : undefined}>{ready ? '目前没有待核对修改，都对得上' : '…'}</Empty>
        )}
      </div>
    </>
  );
}

function ProjectCard({ p }: { p: Project }) {
  const archive = useMi((s) => s.archive);
  const go = useMi((s) => s.go);
  const c = projectCounts(archive, p.id);
  const label = projectLabel(p);
  return (
    <m.article variants={itemV} className="card project-card click" data-feel="book" style={{ ['--project-hue' as string]: projectHue(p) }} onClick={(e) => { openBook(e.currentTarget); go('project', { id: p.id }); }} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') go('project', { id: p.id }); }}>
      <i className="book-pages" aria-hidden="true" />
      <div className="book-cover">
      <div className="project-sigil" aria-hidden="true">{monogram(label)}</div>
      <div className="kind">WORLD STUDIO · 专属入口</div>
      <div className="title">{label}</div>
      <div className="desc">{p.description || '项目说明还没单独填写，完整资料可以进去看。'}</div>
      <div className="project-mini-stats">
        <span>{c.worlds}<small>世界</small></span>
        <span>{c.events}<small>节点</small></span>
        <span>{c.people}<small>人物</small></span>
        <span>{c.cp}<small>关系</small></span>
      </div>
      <div className="project-enter">翻开这本 →</div>
      </div>
    </m.article>
  );
}
