// 加参考图 / 改参考图说明的两个面板。
// 传图：可以一次选好几张，每张各自显示进度；断网、失败的留在原处，点一下接着传。
import { keepJob } from '../lib/pack';
import { useEffect, useRef, useState } from 'react';
import type { Character, World } from '../data/types';
import { MAX_FILES, ANGLES, discard, patchPhoto, photoTitle, plain, prepare, previews, push, type Job, type Photo, type PhotoInfo } from '../lib/photos';
import { rowsOf } from '../lib/lookup';
import { useMi } from '../store';
import { Grow } from '../views/Editor';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
type Item = { key: string; file: File; job: Job | null; stage: 'check' | 'ready' | 'up' | 'done' | 'fail' | 'bad'; p: number; err: string };
const keyOf = (f: File) => [f.name, f.size, f.lastModified].join('|');

export function InfoFields({ c, v, onChange, single }: { c: Character; v: PhotoInfo; onChange: (v: PhotoInfo) => void; single: boolean }) {
  const archive = useMi((s) => s.archive);
  const worlds = rowsOf<World>(archive, 'worlds').filter((w) => w.project_id === c.project_id);
  const set = (part: Partial<PhotoInfo>) => onChange({ ...v, ...part });
  return (
    <div className="photo-form">
      <div className="pf-row"><span>角度</span>
        <div className="chips">{ANGLES.map((a) => <button type="button" key={a} className={'chip' + (v.angle === a ? ' on' : '')} aria-pressed={v.angle === a} onClick={() => set({ angle: a })}>{a}</button>)}</div>
      </div>
      <label className="pf-row"><span>哪条世界线</span>
        <select value={v.world_id || ''} onChange={(e) => set({ world_id: e.target.value || null })}>
          <option value="">通用外观</option>
          {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>
      {single && <label className="pf-row"><span>标题（可以不写）</span><input value={v.title} maxLength={300} onChange={(e) => set({ title: e.target.value })} placeholder="比如：初登场的礼服" /></label>}
      <label className="pf-row"><span>说明（可以不写）</span><Grow value={v.note} min={2} onChange={(note) => set({ note: note.slice(0, 5000) })} placeholder="哪里要特别留意，比如瞳色、伤疤的位置" /></label>
      <button type="button" className={'toggle pf-star' + (v.is_primary ? ' on' : '')} aria-pressed={v.is_primary} onClick={() => set({ is_primary: !v.is_primary })}><Icon name="star" size={15} />设为重点参考</button>
    </div>
  );
}

/* ---------- 加图 ---------- */
export function PhotoUpload({ c, files, start, onClose, onSaved }: { c: Character; files: File[] | null; start: { angle: string; world_id: string | null }; onClose: () => void; onSaved: (added: Photo[]) => void }) {
  // 收起动画播放时内容还在；每次重新选图都是新的一份
  const last = useRef<{ files: File[]; n: number }>(null);
  if (files && last.current?.files !== files) last.current = { files, n: (last.current?.n || 0) + 1 };
  const closer = useRef<() => void>(onClose);
  return (
    <Dialog open={!!files} onClose={() => closer.current()} title="加参考图" wide className="photo-upload" closeLabel="关闭加图">
      {last.current && <UploadBody key={last.current.n} c={c} files={last.current.files} start={start} closer={closer} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function UploadBody({ c, files, start, closer, onClose, onSaved }: { c: Character; files: File[]; start: { angle: string; world_id: string | null }; closer: React.RefObject<() => void>; onClose: () => void; onSaved: (added: Photo[]) => void }) {
  const owner = useMi((s) => s.session?.user.id) || '';
  const notify = useMi((s) => s.notify);
  const [items, setItems] = useState<Item[]>([]);
  const [info, setInfo] = useState<PhotoInfo>({ title: '', note: '', angle: start.angle, world_id: start.world_id, is_primary: false });
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const now = useRef<Item[]>([]);
  const stop = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const left = useRef(false);
  const put = (f: (xs: Item[]) => Item[]) => { now.current = f(now.current); if (alive.current) setItems(now.current); };
  const mark = (key: string, part: Partial<Item>) => put((xs) => xs.map((x) => (x.key === key ? { ...x, ...part } : x)));

  // 选中的图一张一张过：认格式、做缩略图（一起做的话，几十张大照片会把手机内存占满）
  const checking = useRef(Promise.resolve());
  const add = (list: File[]) => {
    const fresh = list.filter((f, i) => list.findIndex((x) => keyOf(x) === keyOf(f)) === i && !now.current.some((x) => x.key === keyOf(f)));
    const room = Math.max(0, MAX_FILES - now.current.length);
    if (fresh.length > room) notify(`一次最多 ${MAX_FILES} 张，多出来的下一批再传`, 'info');
    const xs = fresh.slice(0, room).map((file): Item => ({ key: keyOf(file), file, job: null, stage: 'check', p: 0, err: '' }));
    put((old) => [...old, ...xs]);
    for (const x of xs) checking.current = checking.current.then(async () => {
      if (!alive.current || !now.current.some((y) => y.key === x.key)) return;
      try { mark(x.key, { job: await prepare(x.file), stage: 'ready' }); } catch (e) { mark(x.key, { stage: 'bad', err: plain(e) }); }
    });
  };
  const first = useRef(false);
  useEffect(() => {
    alive.current = true;
    if (!first.current) { first.current = true; add(files); }
    return () => { alive.current = false; stop.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = (...s: Item['stage'][]) => items.filter((x) => s.includes(x.stage)).length;
  const good = items.filter((x) => x.stage !== 'bad'), done = count('done'), failed = count('fail'), waiting = count('ready', 'fail');

  async function run() {
    if (busy) return;
    setBusy(true);
    const ctl = new AbortController();
    stop.current = ctl;
    const meta = { ...info, title: good.length === 1 ? info.title.trim() : '', note: info.note.trim() };
    const queue = now.current.filter((x) => x.job && (x.stage === 'ready' || x.stage === 'fail')).map((x) => x.key);
    const saved: Photo[] = [];
    const work = async () => {
      for (let key = queue.shift(); key && !ctl.signal.aborted; key = queue.shift()) {
        const x = now.current.find((y) => y.key === key);
        if (!x?.job) continue;
        mark(key, { stage: 'up', p: 0, err: '' });
        try { await push(owner, c.id, x.job, meta, (p) => mark(key!, { p }), ctl.signal); keepJob(owner, x.job); saved.push(x.job.saved!); mark(key, { stage: 'done', p: 1 }); }
        catch (e) { mark(key, ctl.signal.aborted ? { stage: 'ready', p: 0 } : { stage: 'fail', err: plain(e) }); }
      }
    };
    await Promise.all([work(), work()]);
    stop.current = null;
    if (saved.length) onSaved(saved);
    if (left.current || !alive.current) { sweep(); return; }
    setBusy(false);
    setAsking(false);
    if (!now.current.some((x) => x.stage === 'fail') && !ctl.signal.aborted && saved) { notify(`收好了 ${now.current.filter((x) => x.stage === 'done').length} 张`); onClose(); }
  }

  /** 真的走了：传上去却没登记完的原图，顺手清掉。正传着的要等手上这张有了结果再清，不然可能误删刚登记好的 */
  const sweep = () => { for (const x of now.current) if (x.job && x.stage !== 'done') void discard(owner, c.id, x.job).catch(() => {}); };
  const leave = () => {
    left.current = true;
    if (stop.current) stop.current.abort(); else sweep();
    onClose();
  };
  closer.current = () => { if (busy) setAsking(true); else leave(); };

  const drop = (x: Item) => { put((xs) => xs.filter((y) => y.key !== x.key)); if (x.job) void discard(owner, c.id, x.job).catch(() => {}); };

  return (
    <>
      <div className="up-grid" role="list">
        {items.map((x) => (
          <div key={x.key} className={'up-tile ' + x.stage} role="listitem" data-stage={x.stage}>
            {x.job?.preview ? <img src={x.job.preview} alt={x.file.name} /> : <span className="photo-placeholder"><Icon name="photo" size={20} /></span>}
            {x.stage === 'up' && <span className="up-ring" style={{ ['--p' as string]: Math.max(0.04, x.p) }} aria-label={`已传 ${Math.round(x.p * 100)}%`}>{Math.round(x.p * 100)}</span>}
            {x.stage === 'done' && <span className="up-ok" aria-label="存好了">✓</span>}
            {(x.stage === 'fail' || x.stage === 'bad') && <small className="up-err">{x.err}</small>}
            {!busy && x.stage !== 'done' && <button type="button" className="up-x" aria-label={'不要' + x.file.name} onClick={() => drop(x)}>×</button>}
          </div>
        ))}
        {!busy && items.length < MAX_FILES && <button type="button" className="up-tile up-more" onClick={() => picker.current?.click()}><Icon name="plus" size={20} /><small>再选几张</small></button>}
      </div>
      <input ref={picker} type="file" accept={ACCEPT} multiple hidden data-up-more onChange={(e) => { add([...(e.target.files || [])]); e.target.value = ''; }} />
      <fieldset disabled={busy} className="pf-set">
        <InfoFields c={c} v={info} onChange={setInfo} single={good.length === 1} />
      </fieldset>
      {good.length > 1 && <p className="muted small">这几张先用同一份说明，传完可以点开一张张改。</p>}
      <div className="ed-foot">
        {asking && busy ? (
          <>
            <span className="small">还在传，要停下吗？</span>
            <button type="button" onClick={() => setAsking(false)}>接着传</button>
            <button type="button" className="danger" onClick={leave}>停下</button>
          </>
        ) : (
          <>
            <span className={'small ' + (failed && !busy ? 'ed-err' : 'muted')} role="status">
              {busy ? `正在传，存好 ${done} / ${good.length} 张` : failed ? `${failed} 张没传上，点一下接着传` : count('check') ? '正在看这些图…' : waiting ? '原图会存进你自己的私密相册' : '先选几张图'}
            </span>
            <button type="button" className="primary" disabled={busy || !waiting || count('check') > 0} onClick={run}>{busy ? '正在传…' : failed ? '接着传' : waiting ? `传 ${waiting} 张` : '传上去'}</button>
          </>
        )}
      </div>
    </>
  );
}

/* ---------- 改说明 / 换图 ---------- */
export function PhotoEdit({ c, r, onClose, onSaved }: { c: Character; r: Photo | null; onClose: () => void; onSaved: (before: Photo, after: Photo) => void }) {
  const last = useRef<{ r: Photo; n: number }>(null);
  const shown = useRef(false);
  // 每次打开都是新的一份；收起动画播放时内容还在
  if (r && !shown.current) last.current = { r, n: (last.current?.n || 0) + 1 };
  shown.current = !!r;
  const busy = useRef(false);
  return (
    <Dialog open={!!r} onClose={() => { if (!busy.current) onClose(); }} title="改图片说明" wide className="photo-edit" closeLabel="关闭图片说明">
      {last.current && <EditBody key={last.current.n} c={c} r={last.current.r} busy={busy} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function EditBody({ c, r, busy, onClose, onSaved }: { c: Character; r: Photo; busy: React.RefObject<boolean>; onClose: () => void; onSaved: (before: Photo, after: Photo) => void }) {
  const owner = useMi((s) => s.session?.user.id) || '';
  const notify = useMi((s) => s.notify);
  const [info, setInfo] = useState<PhotoInfo>({ title: r.title || '', note: r.note || '', angle: r.angle || '其他', world_id: r.world_id || null, is_primary: !!r.is_primary });
  const [job, setJob] = useState<Job | null>(null);
  const [saving, setSaving] = useState(false);
  const [p, setP] = useState(0);
  const [err, setErr] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const old = previews.get(owner + '/' + r.id);

  async function pick(f?: File) {
    if (!f) return;
    setErr('');
    try { const j = await prepare(f); if (job) void discard(owner, c.id, job).catch(() => {}); setJob(j); } catch (e) { setErr(plain(e)); }
  }
  // 换了图却没存就关掉：传到一半的原图清掉
  const latest = useRef(job);
  latest.current = job;
  useEffect(() => () => { if (latest.current) void discard(owner, c.id, latest.current).catch(() => {}); }, [owner, c.id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErr('');
    busy.current = true;
    const meta = { ...info, title: info.title.trim(), note: info.note.trim() };
    try {
      let after: Photo;
      if (job) {
        // 换图 = 先存新图，再把旧图移出相册；旧图还在云端，没有删
        after = await push(owner, c.id, job, meta, setP);
        keepJob(owner, job);
        await patchPhoto(r.id, { archived: true });
      } else after = await patchPhoto(r.id, meta);
      busy.current = false;
      notify(job ? '换好了' : '说明改好了');
      onSaved(r, after);
      onClose();
    } catch (x) {
      busy.current = false;
      setSaving(false);
      setErr(`没存上：${plain(x)}。改的都还在，再点一次就行。`);
    }
  }

  const src = job?.preview || old;
  return (
    <form onSubmit={save}>
      <div className="pe-top">
        <span className="up-tile">{src ? <img src={src} alt={photoTitle(r)} /> : <span className="photo-placeholder"><Icon name="photo" size={20} /></span>}</span>
        <div>
          <b>{photoTitle(r)}</b>
          <p className="muted small">{job ? '存下以后用新图，旧图移出相册。' : '图不对的话可以直接换一张，说明照留。'}</p>
          <button type="button" className="textbtn" disabled={saving} onClick={() => picker.current?.click()}><Icon name="photo" size={15} />换一张图</button>
        </div>
      </div>
      <input ref={picker} type="file" accept={ACCEPT} hidden data-up-swap onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      <fieldset disabled={saving} className="pf-set"><InfoFields c={c} v={info} onChange={setInfo} single /></fieldset>
      <div className="ed-foot">
        <span className={'small ' + (err ? 'ed-err' : 'muted')} role={err ? 'alert' : undefined}>{err || (saving && job ? `正在传 ${Math.round(p * 100)}%` : '')}</span>
        <button className="primary" type="submit" disabled={saving}>{saving ? '正在存…' : '存下'}</button>
      </div>
    </form>
  );
}
