// 档案馆里两个特别的抽屉：
// · 待核对修改：每条提议一张审阅卡，逐字标出改前改后，附备注和需要联动核对的范围。
// · 修改记录：按日期排的时间轴；点开从云端读这一次的完整前后记录，只列出变了的字段。
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { changedKeys, Diff } from '../components/Diff';
import { FieldList, Value } from '../components/Fields';
import { Highlight } from '../components/Highlight';
import { Icon } from '../components/Icon';
import { rest } from '../data/api';
import type { PendingEdit, Row } from '../data/types';
import { friendly, parseStructured, preview, titleOf } from '../lib/format';
import { rowBy, rowsOf, TABLE_TITLE } from '../lib/lookup';
import { useProgressive } from '../lib/progressive';
import { stamp } from '../motion/flight';
import { useMi } from '../store';
import { Empty } from './lists';

const obj = (v: unknown): Record<string, unknown> | null => {
  const x = typeof v === 'string' ? parseStructured(v) : v;
  return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
};
const when = (iso: unknown) => {
  const d = new Date(String(iso || ''));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/* ---------- 待核对修改 ---------- */
export function ChangeList() {
  const a = useMi((s) => s.archive);
  useMi((s) => s.pendingRev);
  const edits = (a?.pendingEdits || []) as PendingEdit[];
  if (!edits.length) return <Empty kind={a?.complete ? 'clear' : undefined}>{a?.complete ? '没有待核对的修改，一切都对得上 ✓' : '…'}</Empty>;
  return (
    <>
      <p className="notice small">这些是提议的改动，还没有覆盖总库。改前、改后、备注和需要联动核对的范围都在一起。</p>
      <div className="review-deck">
        {edits.map((e, i) => <ChangeCard key={e.change_item_id || i} e={e} index={i + 1} total={edits.length} />)}
      </div>
    </>
  );
}

function ChangeCard({ e, index, total }: { e: PendingEdit; index: number; total: number }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const payload = obj(e.payload) || {};
  const patch = obj(payload.patch) || obj(payload.proposed) || {};
  const before = obj(payload.before) || {};
  const stale = !!payload.snapshot_stale;
  const current = obj(payload.current_at_submission) || {};
  const note = payload.user_note || e.reason;
  const impact = payload.impact_checklist || payload.impact_check;
  const target = e.target_table ? rowBy(a, e.target_table, e.target_id) : null;
  const status = String(e.change_set_status || '待核对');
  return (
    <article className="card review-card" data-change={e.change_item_id}>
      <div className="review-top">
        <span className="seal" data-seal={status}>{status}</span>
        <small className="muted">{index} / {total} · {when(e.created_at)}</small>
      </div>
      <div className="kind">{TABLE_TITLE[String(e.target_table)] || e.target_table || '档案'}{target ? ' · ' + titleOf(target) : ''}</div>
      <h3 className="title">{e.summary || e.action_label || '修改提议'}</h3>
      {note ? <div className="review-note"><b>备注</b><Value v={note} /></div> : null}
      {stale && <p className="notice small">编辑时看到的原值，和提交时云端的值不一样了：联动更新前要再核对一次。</p>}
      {Object.keys(patch).length ? Object.entries(patch).map(([k, v]) => (
        <section key={k} className="review-field">
          <h4>{friendly(k)}</h4>
          <Diff before={before[k]} after={v} />
          {stale && k in current ? <details className="fold"><summary><span>提交时的云端原值</span></summary><div className="fold-body"><Value v={current[k]} /></div></details> : null}
        </section>
      )) : <p className="muted small">这条提议没有附带具体字段的改动。</p>}
      {impact ? <div className="review-impact"><b>需要联动核对</b><Value v={impact} /></div> : null}
      <div className="review-foot">
        {target && <button className="textbtn" onClick={() => openRecord(String(e.target_table), String(e.target_id))}>打开当前卡片 <Icon name="arrow" size={15} /></button>}
        <Withdraw e={e} />
      </div>
    </article>
  );
}

/** 提错了可以撤回：只是不再等核对，提议本身仍留在云端 */
function Withdraw({ e }: { e: PendingEdit }) {
  const withdraw = useMi((s) => s.withdrawEdit);
  const notify = useMi((s) => s.notify);
  const [step, setStep] = useState<'idle' | 'ask' | 'busy'>('idle');
  const at = useRef<HTMLSpanElement>(null);
  if (step === 'idle') return <button className="textbtn quiet" onClick={() => setStep('ask')}><Icon name="undo" size={14} />撤回</button>;
  const go = async () => {
    setStep('busy');
    try { await withdraw(e, () => stamp(at.current?.closest<HTMLElement>('.review-card'), '已撤回')); notify('撤回了，这条不用核对了'); } catch (x) {
      const m = (x as Error).message || '';
      notify(/failed to fetch|network|load failed/i.test(m) ? '网络断了，没撤成，等会儿再试' : m || '没撤成，等会儿再试', 'bad');
      setStep('idle');
    }
  };
  return (
    <span ref={at} className="ask" role="group" aria-label="确定撤回吗">
      <span className="small">不要这条了？</span>
      <button className="danger" disabled={step === 'busy'} onClick={go}>{step === 'busy' ? '正在撤…' : '撤回'}</button>
      <button disabled={step === 'busy'} onClick={() => setStep('idle')}>留着</button>
    </span>
  );
}

/* ---------- 修改记录 ---------- */
const HPAGE = 60;
const day = (iso: unknown) => {
  const d = new Date(String(iso || ''));
  return Number.isNaN(d.getTime()) ? '日期不详' : d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
};

export function HistoryList() {
  const a = useMi((s) => s.archive);
  const rows = rowsOf(a, 'change_log');
  const [table, setTable] = useState('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(HPAGE);
  const [open, setOpen] = useState<Row | null>(null);
  const dq = useDeferredValue(q.trim().toLocaleLowerCase());
  const tables = useMemo(() => [...new Set(rows.map((r) => String(r.table_name || '')))].filter(Boolean).sort(), [rows]);
  const list = useMemo(() => rows.filter((r) => (table === 'all' || r.table_name === table) && (!dq || `${r.summary || ''} ${r.action_label || ''} ${r.revision || ''}`.toLocaleLowerCase().includes(dq))), [rows, table, dq]);
  const shown = useProgressive(Math.min(list.length, limit), 20, 40);
  const groups: [string, Row[]][] = [];
  for (const r of list.slice(0, shown)) {
    const d = day(r.created_at);
    const g = groups[groups.length - 1];
    if (g && g[0] === d) g[1].push(r); else groups.push([d, [r]]);
  }
  return (
    <>
      <div className="filterbar">
        <label className="filter grow">
          <Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(HPAGE); }} placeholder="摘要、操作、版本号" aria-label="筛选修改记录" />
        </label>
        <select className="mini-select" value={table} onChange={(e) => { setTable(e.target.value); setLimit(HPAGE); }} aria-label="改的是哪一类">
          <option value="all">全部类别</option>
          {tables.map((t) => <option key={t} value={t}>{TABLE_TITLE[t] || t}</option>)}
        </select>
      </div>
      <p className="muted small count-line">{list.length} 次更新{dq || table !== 'all' ? '（已筛选）' : ''} · 点开看这一次改了什么</p>
      {!list.length && <Empty kind={rows.length ? 'search' : 'book'}>{rows.length ? '没有符合条件的记录' : '还没有修改记录'}</Empty>}
      <ol className="history">
        {groups.map(([d, xs]) => (
          <li key={d} className="history-day">
            <h3>{d}</h3>
            <ol>
              {xs.map((r) => (
                <li key={String(r.id)}>
                  <button className="history-item" onClick={() => setOpen(r)} data-history={String(r.id)}>
                    <span className="history-dot" aria-hidden="true" />
                    <span className="history-main">
                      <small className="kind">第 {String(r.revision ?? '?')} 版 · {String(r.action_label || '更新')} · {TABLE_TITLE[String(r.table_name)] || String(r.table_name || '')}</small>
                      <b><Highlight text={preview(r.summary, 80) || '（没写摘要）'} terms={dq ? [dq] : []} /></b>
                    </span>
                    <time>{new Date(String(r.created_at)).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</time>
                  </button>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      {list.length > limit && <button className="wide more" onClick={() => setLimit(limit + HPAGE)}>再看 {Math.min(HPAGE, list.length - limit)} 次（还剩 {list.length - limit}）</button>}
      <HistoryDialog row={open} onClose={() => setOpen(null)} />
    </>
  );
}

const fullCache = new Map<string, Row>();

function HistoryDialog({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const a = useMi((s) => s.archive);
  const openRecord = useMi((s) => s.openRecord);
  const [full, setFull] = useState<Row | null>(null);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const id = row ? String(row.id) : '';
  useEffect(() => {
    if (!id) return;
    setErr('');
    const hit = fullCache.get(id);
    setFull(hit || null);
    if (hit) return;
    let alive = true;
    rest<Row[]>('change_log?select=*&id=eq.' + encodeURIComponent(id)).then((rs) => {
      if (!alive) return;
      if (!rs?.[0]) { setErr('云端没找到这条记录'); return; }
      fullCache.set(id, rs[0]);
      setFull(rs[0]);
    }, (e: Error) => { if (alive) setErr(e.message || '读取失败'); });
    return () => { alive = false; };
  }, [id, tries]);

  const r = full || row;
  const oldData = obj(full?.old_data);
  const newData = obj(full?.new_data);
  const keys = full ? changedKeys(oldData, newData) : [];
  const unchanged = oldData && newData ? Object.fromEntries(Object.entries(newData).filter(([k]) => !keys.includes(k))) : null;
  const target = r ? rowBy(a, String(r.table_name), r.row_id) : null;
  return (
    <Dialog open={!!row} onClose={onClose} title="这一次改了什么" wide className="history-dialog"
      head={r ? <div><div className="kind">第 {String(r.revision ?? '?')} 版 · {when(r.created_at)}</div><div className="dtitle">{String(r.action_label || '更新')} · {TABLE_TITLE[String(r.table_name)] || String(r.table_name || '')}</div></div> : undefined}>
      {r && (
        <>
          {r.summary ? <div className="fulltext history-summary">{String(r.summary)}</div> : null}
          {target && <button className="textbtn" onClick={() => { onClose(); openRecord(String(r.table_name), String(r.row_id)); }}>打开这份档案：{titleOf(target)} <Icon name="arrow" size={15} /></button>}
          {!full && !err && <p className="muted small loading-line">正在从云端读这一次的完整记录…</p>}
          {err && <p className="notice small">完整记录暂时读不到：{err}。连上网再试。<button className="textbtn" onClick={() => setTries(tries + 1)}>重试</button></p>}
          {full && (
            <>
              {!oldData && newData && <section className="dsec"><h4>新增的内容</h4><FieldList obj={newData} /></section>}
              {oldData && !newData && <section className="dsec"><h4>删掉的内容</h4><FieldList obj={oldData} /></section>}
              {oldData && newData && (
                <section className="dsec">
                  <h4>改动的地方<small> · {keys.length} 处</small></h4>
                  {keys.length ? keys.map((k) => <div key={k} className="review-field"><h5>{friendly(k)}</h5><Diff before={oldData[k]} after={newData[k]} /></div>) : <p className="muted small">内容没有变化（可能只是重新归档）。</p>}
                </section>
              )}
              {unchanged && Object.keys(unchanged).length > 0 && (
                <details className="fold"><summary><span>没变的字段</span><small>{Object.keys(unchanged).length} 个</small></summary><div className="fold-body"><FieldList obj={unchanged} /></div></details>
              )}
              {!oldData && !newData && <FieldList obj={full} />}
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
