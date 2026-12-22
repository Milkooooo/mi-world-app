// 提修改的面板：一栏一栏展开改，改了哪几个字当场标出来；存成“待核对修改”，不直接覆盖总库。
// 打字时自动留草稿（存在本机，和旧界面共用），关掉、断网、切走都不会丢。
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Diff } from '../components/Diff';
import { Icon } from '../components/Icon';
import type { PendingEdit, Row } from '../data/types';
import { changedFields, fieldsOf, impactOf, loadDraft, pendingValue, proposalOf, saveDraft, textOf, uuid, type Draft, type EditField, type Values } from '../lib/editing';
import { parseStructured, preview, titleOf } from '../lib/format';
import { rowBy, TABLE_TITLE } from '../lib/lookup';
import { useMi, type EditTarget } from '../store';

const obj = (v: unknown): Record<string, unknown> | null => { const x = typeof v === 'string' ? parseStructured(v) : v; return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null; };

/** 这张卡还在等核对的改动（新的在前） */
export const pendingFor = (edits: PendingEdit[] | undefined, table: string, id: string) => (edits || []).filter((e) => e.target_table === table && String(e.target_id) === id);
/** 把几份提议叠起来：同一栏以最近提的为准 */
export const pendingPatch = (edits: PendingEdit[]) => [...edits].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).reduce<Record<string, unknown>>((out, e) => Object.assign(out, obj(obj(e.payload)?.patch) || {}), {});

export function EditorHost() {
  const editing = useMi((s) => s.editing);
  const openEdit = useMi((s) => s.openEdit);
  const archive = useMi((s) => s.archive);
  // 收起动画播放时内容还在；每次打开都是新的一份
  const last = useRef<{ t: EditTarget; n: number }>(null);
  if (editing && last.current?.t !== editing) last.current = { t: editing, n: (last.current?.n || 0) + 1 };
  const t = last.current?.t;
  const row = t ? rowBy(archive, t.table, t.id) : null;
  const busy = useRef(false);
  const close = () => { if (!busy.current) openEdit(null); };
  return (
    <Dialog open={!!editing} onClose={close} title={row ? '修改' + titleOf(row) : '修改'} wide className="editor" closeLabel="关闭编辑"
      head={t && <><div className="kind">修改 · {TABLE_TITLE[t.table] || '档案'}</div><div className="dtitle">{row ? titleOf(row) : ''}</div></>}>
      {t && row ? <Editor key={last.current!.n} t={t} row={row} busy={busy} onDone={() => openEdit(null)} /> : t ? <p className="muted">这张卡在本机找不到了，先同步一下再改。</p> : null}
    </Dialog>
  );
}

function Editor({ t, row, busy, onDone }: { t: EditTarget; row: Row; busy: React.RefObject<boolean>; onDone: () => void }) {
  const owner = useMi((s) => s.session?.user.id) || '';
  const submitEdit = useMi((s) => s.submitEdit);
  const notify = useMi((s) => s.notify);
  const pending = useMi((s) => s.archive?.pendingEdits);
  const fields = useMemo(() => fieldsOf(t.table, row), [t.table, row]);
  const waiting = useMemo(() => pendingPatch(pendingFor(pending, t.table, t.id)), [pending, t]);
  const [draft, setDraft] = useState<Draft>(() => loadDraft(owner, t.table, t.id) || { values: {}, note: '', requestId: uuid(), at: 0 });
  const [restored] = useState(draft.at > 0);
  const [open, setOpen] = useState<Set<string>>(() => {
    const changed = changedFields(fields, draft.values).map((f) => f.key);
    const focus = t.focus && (fields.find((f) => f.key === t.focus) || fields.find((f) => f.key.startsWith(t.focus + '.')) || fields.find((f) => f.key.endsWith('.original_fields.' + t.focus)));
    const first = focus || (!changed.length && (fields.find((f) => /summary|base_profile|description|current_stage|detail|identity$/.test(f.key)) || fields[0]));
    return new Set([...changed, ...(first ? [first.key] : [])]);
  });
  const [state, setState] = useState<'idle' | 'saving'>('idle');
  const [err, setErr] = useState('');
  const changed = changedFields(fields, draft.values);
  const body = useRef<HTMLFormElement>(null);

  // 草稿：停笔一会儿就存；切到后台、关面板时立刻存
  const latest = useRef(draft);
  latest.current = draft;
  const settled = useRef(false);
  const keep = useRef(() => {
    if (settled.current) return;
    const d = latest.current, dirty = changedFields(fields, d.values).length > 0 || !!d.note.trim();
    saveDraft(owner, t.table, t.id, dirty ? { ...d, at: Date.now() } : null);
  });
  useEffect(() => { const id = setTimeout(() => keep.current(), 300); return () => clearTimeout(id); }, [draft]);
  useEffect(() => {
    const f = () => { if (document.hidden) keep.current(); };
    const save = keep.current;
    document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); save(); };
  }, []);

  // 从某一栏旁边的铅笔点进来：直接滚到那一栏
  useEffect(() => {
    if (!t.focus) return;
    const el = body.current?.querySelector('.ed-field.open');
    const id = setTimeout(() => el?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 380);
    return () => clearTimeout(id);
  }, [t.focus]);

  const set = (key: string, v: string | null) => {
    setErr('');
    setDraft((d) => { const values: Values = { ...d.values }; if (v === null) delete values[key]; else values[key] = v; return { ...d, values }; });
  };
  const toggle = (key: string) => setOpen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === 'saving') return;
    const note = draft.note.trim();
    if (!changed.length && !note) { setErr('还没改动呢。只想留句话的话，写在下面的备注里也行。'); return; }
    let p;
    try { p = proposalOf(row, fields, draft.values); } catch (x) { setErr((x as Error).message); return; }
    const sent = JSON.stringify([p.patch, note]);
    // 上次没收到回信、这次内容又变了：要换一个新的保存标记，不然云端会当成同一次
    let requestId = draft.sent && draft.sent !== sent ? uuid() : draft.requestId;
    const remember = () => { const d = { ...latest.current, requestId, sent }; latest.current = d; setDraft(d); saveDraft(owner, t.table, t.id, { ...d, at: Date.now() }); };
    remember();
    setState('saving');
    setErr('');
    busy.current = true;
    const send = () => submitEdit({ requestId, table: t.table, id: t.id, label: `修改${TABLE_TITLE[t.table] || '档案'}：${titleOf(row)}`, before: p.before, patch: p.patch, note });
    try {
      const r = await send().catch((x: Error) => { if (!/同一次保存的内容发生变化/.test(x.message)) throw x; requestId = uuid(); remember(); return send(); });
      settled.current = true;
      saveDraft(owner, t.table, t.id, null);
      busy.current = false;
      notify(r.stale ? '存好了。这张卡别处也改过，会一起核对' : '存好了，等着核对');
      onDone();
    } catch (x) {
      busy.current = false;
      setState('idle');
      const m = (x as Error).message || '';
      setErr(/failed to fetch|network|load failed/i.test(m) ? '网络断了，没存上。写的都在草稿里，连上网再点一次。' : `没存上：${m}。写的都在草稿里。`);
    }
  }

  if (!fields.length) return <p className="muted">这张卡里是表格式的内容，暂时不能在这里直接改。</p>;
  return (
    <form ref={body} onSubmit={submit}>
      <p className="muted small ed-intro" role="status">{restored ? '上次没写完的还在，接着写就行。' : '改完先放进「待核对修改」，不会直接盖掉原文。'}</p>
      <div className="ed-fields">
        {fields.map((f) => <FieldRow key={f.key} f={f} raw={draft.values[f.key]} open={open.has(f.key)} waiting={pendingValue(waiting, f)} onToggle={() => toggle(f.key)} onChange={(v) => set(f.key, v)} />)}
      </div>
      <label className="ed-note"><span>备注（可以不写）</span>
        <Grow value={draft.note} onChange={(v) => { setErr(''); setDraft((d) => ({ ...d, note: v })); }} placeholder="为什么改、想重点核对什么" min={2} />
      </label>
      <p className="muted small">存好以后会顺着核对：{impactOf(t.table).join('、')}。</p>
      <div className="ed-foot">
        <span className={'small ' + (err ? 'ed-err' : 'muted')} role={err ? 'alert' : undefined}>{err || (changed.length ? `改了 ${changed.length} 处：${preview(changed.map((f) => f.label).join('、'), 24)}` : draft.note.trim() ? '只留备注' : '还没改动')}</span>
        <button className="primary" type="submit" disabled={state === 'saving'}>{state === 'saving' ? '正在存…' : '存下修改'}</button>
      </div>
    </form>
  );
}

function FieldRow({ f, raw, open, waiting, onToggle, onChange }: { f: EditField; raw: string | undefined; open: boolean; waiting?: string; onToggle: () => void; onChange: (v: string | null) => void }) {
  const before = textOf(f.value), value = raw ?? before, dirty = value !== before;
  const later = useDeferredValue(value);
  return (
    <section className={'ed-field' + (open ? ' open' : '') + (dirty ? ' dirty' : '')} data-field={f.key}>
      <button type="button" className="ed-head" aria-expanded={open} onClick={onToggle}>
        <b>{f.label}</b>
        {dirty ? <span className="pill ok">改了</span> : waiting !== undefined ? <span className="pill warn">等核对</span> : null}
        {!open && <small className="muted">{preview(value, 40) || '还没写'}</small>}
      </button>
      {open && (
        <div className="ed-body">
          {typeof f.value === 'boolean' ? (
            <div className="seg">{[['true', '是'], ['false', '否']].map(([v, l]) => <button type="button" key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>
          ) : f.long ? <Grow value={value} onChange={onChange} label={f.label} min={3} placeholder={Array.isArray(f.value) ? '一行一个' : ''} />
            : <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={f.label} inputMode={typeof f.value === 'number' ? 'decimal' : undefined} />}
          {waiting !== undefined && waiting !== value && !dirty && (
            <p className="notice small ed-wait">这一栏提过修改，还在等核对：「{preview(waiting, 50)}」<button type="button" className="textbtn" onClick={() => onChange(waiting)}>接着那版写</button></p>
          )}
          {dirty && (
            <div className="ed-diff">
              <div className="ed-diff-top"><small className="muted">改动对照</small><button type="button" className="textbtn" onClick={() => onChange(null)}><Icon name="undo" size={14} />还原这一栏</button></div>
              <Diff before={before} after={later} brief />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** 跟着字数长高的输入框（最高占半屏，再长就在框里滚） */
export function Grow({ value, onChange, label, min = 3, placeholder }: { value: string; onChange: (v: string) => void; label?: string; min?: number; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el?.offsetWidth) return; // 弹层还没打开，量不出来
    const keep = el.scrollTop;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, Math.round(innerHeight * 0.46)) + 'px';
    el.scrollTop = keep;
  };
  useLayoutEffect(fit, [value]);
  // 弹层打开、手机转屏时宽度会变：重新量一次
  useEffect(() => {
    let w = 0;
    const ro = new ResizeObserver(([e]) => { if (Math.round(e.contentRect.width) !== w) { w = Math.round(e.contentRect.width); fit(); } });
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return <textarea ref={ref} rows={min} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder={placeholder} />;
}

/** 卡片里某一栏旁边的小铅笔 */
export function EditPencil({ target }: { target: EditTarget }) {
  const openEdit = useMi((s) => s.openEdit);
  return <button type="button" className="pencil" aria-label="修改这一栏" onClick={(e) => { e.preventDefault(); e.stopPropagation(); openEdit(target); }}><Icon name="edit" size={13} /></button>;
}
