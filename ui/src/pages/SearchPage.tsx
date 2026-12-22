// 搜索结果页：本机 16 类资料马上出结果，同时去云端原文里找（第 17 类），找到了接在后面。
// 上面一排分类条带数量，点一下只看那一类；可以按项目缩小范围；命中的字会标出来。
import { memo, useEffect, useMemo, useState } from 'react';
import { Highlight } from '../components/Highlight';
import { Icon } from '../components/Icon';
import { pname, wname } from '../lib/lookup';
import { useProgressive } from '../lib/progressive';
import { rememberSearch } from '../lib/recent';
import { ensureIndex, expandTerms, peekIndex, RAW_KIND, search, searchRaw, SEARCH_KINDS, type Doc, type Hit } from '../lib/search';
import { useRoute } from '../route';
import { useMi } from '../store';
import { Empty, ProjectSelect } from '../views/lists';

const PAGE = 40;
type Raw = { key: string; state: 'idle' | 'loading' | 'done' | 'offline'; hits: Hit[] };

export function SearchPage() {
  const route = useRoute();
  const a = useMi((s) => s.archive);
  const setParams = useMi((s) => s.setParams);
  const q = route.params?.q || '';
  const kind = route.params?.kind || 'all';
  const project = route.params?.project || 'all';
  const [text, setText] = useState(q);
  const [docs, setDocs] = useState<Doc[] | null>(() => peekIndex(a));
  const [rawAt, setRaw] = useState<Raw>({ key: '', state: 'idle', hits: [] });
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => { setText(q); setLimit(PAGE); }, [q]);
  useEffect(() => { if (a) ensureIndex(a).then(setDocs); }, [a]);
  // 原文要联网查：换了词或项目才重新查
  const key = q + '\u0000' + project;
  useEffect(() => {
    if (!q || !a) return;
    let alive = true;
    searchRaw(a, q, project).then((hits) => { if (alive) setRaw({ key, state: 'done', hits }); }, () => { if (alive) setRaw({ key, state: 'offline', hits: [] }); });
    return () => { alive = false; };
  }, [key, a]); // eslint-disable-line react-hooks/exhaustive-deps
  // 结果是哪个词查的就只给哪个词用：换了词，旧词的原文结果不会混进来
  const raw: Raw = !q ? { key, state: 'idle', hits: [] } : rawAt.key === key ? rawAt : { key, state: 'loading', hits: [] };

  const local = useMemo(() => (q && docs ? search(a, docs, q, { project }) : []), [a, docs, q, project]);
  const all = useMemo(() => [...local, ...raw.hits], [local, raw.hits]);
  const counts = useMemo(() => { const m = new Map<string, number>(); for (const h of all) m.set(h.kind, (m.get(h.kind) || 0) + 1); return m; }, [all]);
  const list = kind === 'all' ? all : all.filter((h) => h.kind === kind);
  const terms = useMemo(() => expandTerms(a, q, project), [a, q, project]);
  const shown = useProgressive(Math.min(list.length, limit), 12);
  const order = [...SEARCH_KINDS.map(([k]) => k), RAW_KIND].filter((k) => counts.has(k));

  const submit = (t: string) => { const v = t.trim(); if (!v) return; rememberSearch(v); setParams({ q: v, kind: 'all' }); };

  return (
    <>
      <div className="head"><div><div className="eyebrow">SEARCH · 17 类资料</div><h1>{q ? <>关于“<span className="accent">{q}</span>”</> : '搜索'}</h1></div></div>
      <form className="search" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="换个词再找找…" aria-label="搜索档案" enterKeyHint="search" />
        <button className="primary" type="submit">搜</button>
      </form>
      {q && (
        <>
          <div className="kind-strip" role="tablist" aria-label="按类别看">
            <button role="tab" aria-selected={kind === 'all'} className={'chip' + (kind === 'all' ? ' on' : '')} onClick={() => { setParams({ kind: 'all' }); setLimit(PAGE); }}>全部 {all.length}</button>
            {order.map((k) => <button key={k} role="tab" aria-selected={kind === k} className={'chip' + (kind === k ? ' on' : '')} data-kind={k} onClick={() => { setParams({ kind: k }); setLimit(PAGE); }}>{k} {counts.get(k)}</button>)}
          </div>
          <div className="filters"><ProjectSelect value={project} onChange={(v) => { setParams({ project: v }); setLimit(PAGE); }} /></div>
          <p className="muted small search-status" data-raw={raw.state}>
            {!docs ? '正在整理本机索引…' : raw.state === 'loading' ? `本机找到 ${local.length} 条 · 正在去云端原文里找…` : raw.state === 'offline' ? `本机找到 ${local.length} 条 · 现在连不上云端，原文没查（联网后再搜一次）` : `本机 ${local.length} 条 · 原文 ${raw.hits.length} 块${raw.hits.length >= 200 ? '（只列前 200 块）' : ''}`}
          </p>
          <div className="stack results">
            {list.slice(0, shown).map((h) => <ResultCard key={h.table + h.id} h={h} terms={terms} />)}
            {docs && !list.length && raw.state !== 'loading' && <Empty kind="search">没找到“{q}”。换个说法，或者用别名试试。</Empty>}
          </div>
          {list.length > limit && <button className="wide more" onClick={() => setLimit(limit + PAGE)}>再看 {Math.min(PAGE, list.length - limit)} 条（还剩 {list.length - limit}）</button>}
        </>
      )}
      {!q && <Empty kind="search">输入一个名字、一段剧情或一句台词，16 类本机资料和云端原文一起找。</Empty>}
    </>
  );
}

const ResultCard = memo(function ResultCard({ h, terms }: { h: Hit; terms: string[] }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  return (
    <article className="card result-card click" data-table={h.table} data-id={h.id} data-feel="paper" role="button" tabIndex={0} onClick={() => openRecord(h.table, h.id)} onKeyDown={(e) => { if (e.key === 'Enter') openRecord(h.table, h.id); }}>
      <div className="kind">{h.kind} · {pname(a, h.project)}{h.world ? ' · ' + wname(a, h.world) : ''}</div>
      <h3 className="title"><Highlight text={h.title} terms={terms} /></h3>
      {h.snippet && <p className="desc"><Highlight text={h.snippet} terms={terms} /></p>}
      <span className="readmore">{h.kind === RAW_KIND ? '读这一块原文' : '展开这份记载'} <Icon name="arrow" size={14} /></span>
    </article>
  );
});
