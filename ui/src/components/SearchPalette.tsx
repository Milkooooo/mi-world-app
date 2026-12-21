// 快速搜索面板：顶栏放大镜、档案馆搜索框都打开它。边打字边出前 8 条，回车看全部结果（含联网查原文）。
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { pname } from '../lib/lookup';
import { recentSearches, rememberSearch } from '../lib/recent';
import { ensureIndex, expandTerms, peekIndex, search, type Doc } from '../lib/search';
import { useMi } from '../store';
import { Dialog } from './Dialog';
import { Highlight } from './Highlight';
import { Icon } from './Icon';

export function SearchPalette() {
  const open = useMi((s) => s.searchOpen);
  const setOpen = useMi((s) => s.setSearchOpen);
  const a = useMi((s) => s.archive);
  const go = useMi((s) => s.go);
  const openRecord = useMi((s) => s.openRecord);
  const [q, setQ] = useState('');
  const [docs, setDocs] = useState<Doc[] | null>(() => peekIndex(a));
  const input = useRef<HTMLInputElement>(null);
  const dq = useDeferredValue(q.trim());

  useEffect(() => {
    if (!open) return;
    setQ('');
    const t = setTimeout(() => input.current?.focus(), 60);
    if (a) { const hit = peekIndex(a); if (hit) setDocs(hit); else ensureIndex(a).then(setDocs); }
    return () => clearTimeout(t);
  }, [open, a]);

  const close = () => setOpen(false);
  const all = (text: string) => {
    const t = text.trim();
    if (!t) return;
    rememberSearch(t);
    close();
    go('search', { q: t });
  };
  const hits = dq && docs ? search(a, docs, dq, { limit: 8 }) : [];
  const terms = dq ? expandTerms(a, dq) : [];
  const recent = recentSearches();

  return (
    <Dialog open={open} onClose={close} title="搜索档案" className="cmdk" closeText="×" closeLabel="关闭搜索"
      head={
        <form className="cmdk-input" onSubmit={(e) => { e.preventDefault(); all(q); }}>
          <Icon name="search" size={19} />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="一个名字、一段剧情、一句台词…" aria-label="搜索档案" enterKeyHint="search" autoComplete="off" />
        </form>
      }>
      <div className="cmdk-results" aria-live="polite">
        {!dq && (
          <div className="cmdk-empty">
            <b>从一点印象，找到完整故事。</b>
            <p className="muted small">姓名、别名、章节标题、能力、台词都可以；检索词库里的同义词也算。</p>
            {recent.length > 0 && <div className="quick">{recent.slice(0, 6).map((r) => <button key={r} className="chip" onClick={() => setQ(r)}>{r}</button>)}</div>}
          </div>
        )}
        {dq && !docs && <p className="muted small loading-line">正在整理索引（只有第一次需要）…</p>}
        {dq && docs && hits.map((h) => (
          <button key={h.table + h.id} className="hit" onClick={() => { rememberSearch(dq); close(); openRecord(h.table, h.id); }}>
            <span className="hit-kind">{h.kind}</span>
            <span className="hit-main">
              <b><Highlight text={h.title} terms={terms} /></b>
              <small className="muted"><Highlight text={h.snippet} terms={terms} /></small>
            </span>
            <small className="hit-scope">{pname(a, h.project)}</small>
          </button>
        ))}
        {dq && docs && !hits.length && <p className="cmdk-empty muted small">本机索引里没找到。回车可以再去云端原文里找。</p>}
      </div>
      {dq && <button className="primary wide cmdk-all" onClick={() => all(q)}>查看全部结果（含原文） <Icon name="arrow" size={16} /></button>}
    </Dialog>
  );
}
