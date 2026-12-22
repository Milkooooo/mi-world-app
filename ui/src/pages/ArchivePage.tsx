// 档案馆：16 个抽屉。总览按四组摆好，点进去是这一类的全部档案（可按项目、世界、来源和文字筛选）。
// 待核对修改、修改记录各有专门的看法（见 views/archive）。
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { m, type Variants } from 'motion/react';
import { Icon } from '../components/Icon';
import { Highlight } from '../components/Highlight';
import type { Archive, Row } from '../data/types';
import { openBackfill } from '../lib/derive';
import { leadOf, preview, titleOf } from '../lib/format';
import { pname, rowBy, rowsOf, TABLE_TITLE, wname } from '../lib/lookup';
import { useProgressive } from '../lib/progressive';
import { rowLower } from '../lib/search';
import { Counter } from '../motion/anime';
import { useRoute } from '../route';
import { LookAround } from '../scene/Overview';
import { useMi } from '../store';
import { ChangeList, HistoryList } from '../views/archive';
import { Empty, ProjectSelect } from '../views/lists';

type Sec = { title: string; table?: string; icon: string; desc: string; count: (a: Archive | null) => number | string };
const n = (table: string) => (a: Archive | null) => rowsOf(a, table).length;

export const SECTIONS: Record<string, Sec> = {
  chapters: { title: '章节与正文', table: 'chapters', icon: 'book', desc: '按章节翻阅故事与归档记载', count: n('chapters') },
  relations: { title: 'CP 与关系', table: 'relationships', icon: 'star', desc: '相处方式、当前阶段与关系历程', count: n('relationships') },
  memories: { title: '全部文字记载', table: 'memories', icon: 'spark', desc: '人物冷知识、细节和旧档记录', count: n('memories') },
  quotes: { title: '关键台词', table: 'quotes', icon: 'quote', desc: '留住重要的对白与回扣', count: n('quotes') },
  lore: { title: '世界设定', table: 'lore_entities', icon: 'world', desc: '能力、势力、地点和世界机制', count: n('lore_entities') },
  rules: { title: '写作规则', table: 'writing_rules', icon: 'rule', desc: '总体要求与人物校准', count: n('writing_rules') },
  threads: { title: '伏笔与后续', table: 'plot_threads', icon: 'thread', desc: '悬着的线索与下一步', count: n('plot_threads') },
  overrides: { title: '设定修订', table: 'setting_overrides', icon: 'layers', desc: '新旧设定与生效依据', count: n('setting_overrides') },
  changes: { title: '待核对修改', icon: 'edit', desc: '提议的改动，逐字对照改前改后', count: (a) => a?.pendingEdits?.length || 0 },
  patches: { title: '章节补充', table: 'patch_notes', icon: 'patch', desc: '已归档内容的补充与修正', count: n('patch_notes') },
  backfill: { title: '待补资料', table: 'backfill_tasks', icon: 'search', desc: '缺失原稿与待确认细节', count: (a) => openBackfill(a) },
  history: { title: '修改记录', icon: 'clock', desc: '每一次更新，按时间排好', count: n('change_log') },
  sources: { title: '原始来源', table: 'sources', icon: 'file', desc: '原稿、聊天记录和导入的文件', count: n('sources') },
  checks: { title: '归档核对', table: 'archive_checks', icon: 'check', desc: '联动归档时留下的检查记录', count: n('archive_checks') },
  terms: { title: '检索词', table: 'search_terms', icon: 'tag', desc: '别名、同义词和它们指向谁', count: n('search_terms') },
  settings: { title: '书房设置', icon: 'settings', desc: '外观、字号、动效、同步与账号', count: () => '偏好' },
};
const GROUPS: [string, string[]][] = [
  ['故事与人物', ['chapters', 'relations', 'memories', 'quotes']],
  ['世界与创作', ['lore', 'rules', 'threads', 'overrides']],
  ['整理与更新', ['changes', 'patches', 'backfill', 'history']],
  ['整理工具', ['sources', 'checks', 'terms', 'settings']],
];

export function ArchivePage() {
  const route = useRoute();
  const key = route.params?.section;
  const sec = key ? SECTIONS[key] : null;
  if (!sec || key === 'settings') return <Overview />;
  return <SectionPage k={key!} sec={sec} />;
}

/* ---------- 总览 ---------- */
const listV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.05 } } };
const itemV: Variants = { hidden: { opacity: 0, y: 14, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 320, damping: 28 } } };

function Overview() {
  const a = useMi((s) => s.archive);
  useMi((s) => s.pendingRev);
  const go = useMi((s) => s.go);
  const setSettingsOpen = useMi((s) => s.setSettingsOpen);
  const setSearchOpen = useMi((s) => s.setSearchOpen);
  const ready = !!a?.complete;
  const open = (k: string) => (k === 'settings' ? setSettingsOpen(true) : go('archive', { section: k }));
  return (
    <>
      <div className="head"><div><div className="eyebrow">ARCHIVE</div><h1>档案馆</h1><p className="muted small head-note">故事、人物、设定，分好了抽屉。</p></div><LookAround kind="archive" /></div>
      <button className="archive-search" onClick={() => setSearchOpen(true)}>
        <Icon name="search" size={18} />
        <span>记得几个字，就从这里找…</span>
        <small>搜全部 17 类资料</small>
      </button>
      {GROUPS.map(([title, keys]) => (
        <section key={title} className="drawer-group">
          <h2>{title}</h2>
          <m.div className="drawer-grid" variants={listV} initial="hidden" animate="show" key={ready ? 'r' : 'w'}>
            {keys.map((k) => {
              const s = SECTIONS[k];
              const c = s.count(a);
              const alert = (k === 'changes' || k === 'backfill') && Number(c) > 0;
              return (
                <m.button key={k} variants={itemV} className={'drawer' + (alert ? ' alert' : '')} data-feel="ink" data-section={k} onClick={() => open(k)}>
                  <span className="drawer-top">
                    <span className="drawer-icon"><Icon name={s.icon} size={18} /></span>
                    <small>{typeof c === 'number' ? (ready ? <><Counter value={c} delay={120} /> 份</> : '…') : c}</small>
                  </span>
                  <b>{s.title}</b>
                  <span className="drawer-desc">{s.desc}</span>
                  <i aria-hidden="true"><Icon name="arrow" size={15} /></i>
                </m.button>
              );
            })}
          </m.div>
        </section>
      ))}
    </>
  );
}

/* ---------- 某一个分区 ---------- */
function SectionPage({ k, sec }: { k: string; sec: Sec }) {
  const a = useMi((s) => s.archive);
  useMi((s) => s.pendingRev);
  const back = useMi((s) => s.back);
  const count = sec.count(a);
  return (
    <>
      <button className="crumb" onClick={() => back()}><span aria-hidden="true">‹</span> 档案馆</button>
      <div className="head section-head">
        <span className="head-icon" aria-hidden="true"><Icon name={sec.icon} size={22} /></span>
        <div><div className="eyebrow">ARCHIVE · {typeof count === 'number' ? count + ' 份' : count}</div><h1>{sec.title}</h1><p className="muted small head-note">{sec.desc}</p></div>
      </div>
      {k === 'changes' ? <ChangeList /> : k === 'history' ? <HistoryList /> : sec.table ? <TableSection table={sec.table} /> : null}
    </>
  );
}

const PAGE = 30;

/** 和旧界面同一套筛选：项目 → 世界 → 来源（含原文块关联过来的） → 文字 */
function filterRows(a: Archive | null, table: string, f: { project: string; world: string; source: string; q: string }): Row[] {
  let linked: Set<string> | null = null;
  if (f.source !== 'all') {
    const chunkSource = new Map(rowsOf(a, 'source_chunks').map((c) => [String(c.id), String(c.source_id)]));
    linked = new Set(rowsOf(a, 'source_chunk_links').filter((l) => chunkSource.get(String(l.source_chunk_id)) === f.source && l.target_type === table).map((l) => String(l.target_id)));
  }
  return rowsOf(a, table).filter((r) =>
    (f.project === 'all' || r.project_id === f.project) &&
    (f.world === 'all' || r.world_id === f.world) &&
    (f.source === 'all' || r.source_id === f.source || (table === 'sources' && r.id === f.source) || !!linked?.has(String(r.id))) &&
    (!f.q || rowLower(r).includes(f.q)));
}

/** 这份资料归在哪一签下：“全文索引 · E”这种只认前半截 */
const sortOf = (table: string, r: Row) => String((table === 'plot_threads' ? r.thread_status || r.status : table === 'setting_overrides' || table === 'patch_notes' ? r.status : r.memory_type || r.chapter_type || r.entity_type || r.quote_kind || r.rule_scope || r.source_type) || '').split(' · ')[0].trim();

/** pid：只看这个项目的（项目页的资料柜）；tabs：按种类插几枚索引签 */
export function TableSection({ table, pid, tabs }: { table: string; pid?: string; tabs?: boolean }) {
  const a = useMi((s) => s.archive);
  const [project, setProject] = useState(pid || 'all');
  const [sort, setSort] = useState('');
  const [world, setWorld] = useState('all');
  const [source, setSource] = useState('all');
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const dq = useDeferredValue(q.trim().toLocaleLowerCase());
  const found = useMemo(() => filterRows(a, table, { project, world, source, q: dq }), [a, table, project, world, source, dq]);
  const sorts = useMemo(() => {
    if (!tabs) return [];
    const by = new Map<string, number>();
    for (const r of found) { const k = sortOf(table, r); if (k) by.set(k, (by.get(k) || 0) + 1); }
    return [...by].sort((x, y) => y[1] - x[1]).slice(0, 9);
  }, [found, table, tabs]);
  const picked = sorts.some(([k]) => k === sort) ? sort : '';
  const rows = useMemo(() => (picked ? found.filter((r) => sortOf(table, r) === picked) : found), [found, picked, table]);
  const worlds = rowsOf(a, 'worlds').filter((w) => project === 'all' || w.project_id === project);
  const sources = rowsOf(a, 'sources').filter((s) => project === 'all' || s.project_id === project);
  const shown = useProgressive(Math.min(rows.length, limit), 10);
  const active = [pid ? 'all' : project, world, source].filter((x) => x !== 'all').length;
  const reset = () => { setProject(pid || 'all'); setWorld('all'); setSource('all'); setQ(''); setLimit(PAGE); };
  const terms = dq ? [dq] : [];

  return (
    <>
      <div className="filterbar">
        <label className="filter grow">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="标题、正文都能筛" aria-label="筛选这一类档案" />
        </label>
        <button className={'chip' + (more || active ? ' on' : '')} aria-expanded={more} onClick={() => setMore(!more)}>筛选{active ? ` · ${active}` : ''}</button>
      </div>
      {more && (
        <div className="filters">
          {!pid && <ProjectSelect value={project} onChange={(v) => { setProject(v); setWorld('all'); setSource('all'); setLimit(PAGE); }} />}
          <select value={world} onChange={(e) => { setWorld(e.target.value); setLimit(PAGE); }} aria-label="世界线">
            <option value="all">全部世界</option>
            {worlds.map((w) => <option key={String(w.id)} value={String(w.id)}>{titleOf(w)}</option>)}
          </select>
          {table !== 'sources' && (
            <select value={source} onChange={(e) => { setSource(e.target.value); setLimit(PAGE); }} aria-label="来源">
              <option value="all">全部来源</option>
              {sources.map((s) => <option key={String(s.id)} value={String(s.id)}>{titleOf(s)}</option>)}
            </select>
          )}
          {(active > 0 || q) && <button className="textbtn" onClick={reset}>清除筛选</button>}
        </div>
      )}
      {sorts.length > 1 && (
        <div className="sigtabs" role="group" aria-label="按种类看">
          {[['', found.length] as const, ...sorts].map(([k, c]) => <button key={k} className={picked === k ? 'on' : ''} aria-pressed={picked === k} onClick={() => { setSort(k); setLimit(PAGE); }}>{k || '全部'}<small>{c}</small></button>)}
        </div>
      )}
      <p className="muted small count-line">{rows.length} 份{dq || active ? '（已筛选）' : ''}</p>
      <div className="stack archive-list" key={picked}>
        {rows.slice(0, shown).map((r) => <ArchiveCard key={String(r.id)} table={table} row={r} terms={terms} />)}
        {!rows.length && <Empty kind={dq || active ? 'search' : 'archive'}>{dq || active ? '没有符合条件的档案' : '这一类还没有档案'}</Empty>}
      </div>
      {rows.length > limit && <button className="wide more" onClick={() => setLimit(limit + PAGE)}>再看 {Math.min(PAGE, rows.length - limit)} 份（还剩 {rows.length - limit}）</button>}
    </>
  );
}

const DONE = /已完成|完成|done|通过|已回收/i;

export const ArchiveCard = memo(function ArchiveCard({ table, row: r, terms }: { table: string; row: Row; terms: string[] }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const historical = r.active === false || r.is_latest === false;
  const kind = String(r.memory_type || r.chapter_type || r.source_type || r.entity_type || r.quote_kind || r.rule_scope || r.relation_kind || TABLE_TITLE[table] || '档案');
  const status = String(r.thread_status || r.backfill_status || r.status || '');
  const scope = r.world_id ? wname(a, r.world_id) : r.project_id ? pname(a, r.project_id) : '通用资料';
  const chunks = table === 'sources' ? chunkCount(a, String(r.id)) : 0;
  const who = r.character_id ? rowBy(a, 'characters', r.character_id) : null;
  const lead = table === 'quotes' ? r.why_it_matters || r.callback_note : leadOf(r);
  return (
    <article className={'card archive-card click' + (historical ? ' historical' : '')} data-table={table} data-id={String(r.id)} data-feel="paper" role="button" tabIndex={0}
      onClick={() => openRecord(table, String(r.id))} onKeyDown={(e) => { if (e.key === 'Enter') openRecord(table, String(r.id)); }}>
      <div className="kind">{kind}{historical ? ' · 历史记录' : ''}</div>
      <h3 className="title"><Highlight text={titleOf(r)} terms={terms} /></h3>
      {lead ? <p className="desc clamp3"><Highlight text={preview(lead, 150)} terms={terms} /></p> : null}
      <div className="tags">
        <span>{scope}</span>
        {who && <span>{titleOf(who)}</span>}
        {status && status.length <= 10 && <span className={DONE.test(status) ? 'ok' : 'warn'}>{status}</span>}
        {chunks > 0 && <span>{chunks} 块原文</span>}
      </div>
    </article>
  );
});

const chunkCounts = new WeakMap<Archive, Map<string, number>>();
function chunkCount(a: Archive | null, sourceId: string): number {
  if (!a) return 0;
  let m = chunkCounts.get(a);
  if (!m) {
    m = new Map();
    for (const c of rowsOf(a, 'source_chunks')) m.set(String(c.source_id), (m.get(String(c.source_id)) || 0) + 1);
    chunkCounts.set(a, m);
  }
  return m.get(sourceId) || 0;
}
