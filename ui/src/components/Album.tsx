// 人物参考图相册：按角度 / 世界线 / 重点筛选，小图先用缩略图，点开看原图（左右切换）；
// 可以加图、改说明、设重点、移出相册（移出只是收起来，原图还在云端，能撤销）。
import { useCallback, useEffect, useRef, useState } from 'react';
import { rest, signedUrl } from '../data/api';
import type { Character, World } from '../data/types';
import { cardIndex } from '../lib/indexes';
import { rowsOf, wname } from '../lib/lookup';
import { ANGLES, BUCKET, patchPhoto, photoTitle, plain, previews, type Photo as Img } from '../lib/photos';
import { attachPinch } from '../lib/pinch';
import { zoomPhoto, type PhotoFrom } from '../motion/flight';
import { moving } from '../motion/level';
import { useMi } from '../store';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { Rice } from './Rice';
import { ACCEPT, PhotoEdit, PhotoUpload } from './PhotoForm';

const PAGE = 6;

function filterOf(cid: string, angle: string, world: string, primary: boolean) {
  let f = 'character_id=eq.' + encodeURIComponent(cid) + '&archived=eq.false';
  if (angle !== 'all') f += '&angle=eq.' + encodeURIComponent(angle);
  if (world !== 'all') f += world === 'general' ? '&world_id=is.null' : '&world_id=eq.' + encodeURIComponent(world);
  if (primary) f += '&is_primary=eq.true';
  return f;
}

export function Album({ c }: { c: Character }) {
  const archive = useMi((s) => s.archive);
  const session = useMi((s) => s.session);
  const owner = session?.user.id || '';
  useMi((s) => s.photoRev);
  const photosChanged = useMi((s) => s.photosChanged);
  const notify = useMi((s) => s.notify);
  const worlds = rowsOf<World>(archive, 'worlds').filter((w) => w.project_id === c.project_id);
  const cached = rowsOf<Img>(archive, 'character_reference_images').filter((r) => r.character_id === c.id && !r.archived);
  const [angle, setAngle] = useState('all');
  const [world, setWorld] = useState('all');
  const [primary, setPrimary] = useState(false);
  const [rows, setRows] = useState<Img[]>([]);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [viewer, setViewer] = useState<number | null>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [editing, setEditing] = useState<Img | null>(null);
  /** 刚移出相册的那张：给一次后悔的机会 */
  const [gone, setGone] = useState<Img | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** 从哪张小图点开的：大图从那里放大飞出来 */
  const from = useRef<PhotoFrom | null>(null);
  const req = useRef(0);
  const cover = cardIndex(archive).cover.get(c.id);
  const filtered = angle !== 'all' || world !== 'all' || primary;

  const load = useCallback(async (offset: number) => {
    const token = ++req.current;
    if (!offset) setState('loading');
    try {
      const page = await rest<Img[]>(`character_reference_images?select=*&${filterOf(c.id, angle, world, primary)}&order=is_primary.desc,created_at.desc,id.asc&limit=${PAGE}&offset=${offset}`);
      if (token !== req.current) return;
      const missing = page.map((r) => r.id).filter((id) => !previews.has(owner + '/' + id));
      if (missing.length) {
        try {
          const ps = await rest<{ image_id: string; preview_data_uri: string }[]>(`character_reference_previews?select=image_id,preview_data_uri&image_id=in.(${missing.join(',')})`);
          for (const p of ps || []) if (/^data:image\/(jpeg|png|webp|gif);base64,/i.test(p.preview_data_uri || '')) previews.set(owner + '/' + p.image_id, p.preview_data_uri);
        } catch { /* 没有缩略图就直接用原图 */ }
      }
      if (token !== req.current) return;
      setRows((prev) => (offset ? [...prev, ...page] : page));
      setMore(page.length === PAGE);
      setState('ready');
    } catch {
      if (token !== req.current) return;
      setRows(offset ? rows : cached.filter((r) => (angle === 'all' || r.angle === angle) && (world === 'all' || (world === 'general' ? !r.world_id : r.world_id === world)) && (!primary || r.is_primary)));
      setMore(false);
      setState('offline');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id, angle, world, primary, owner]);

  useEffect(() => { load(0); }, [load]);

  // 重新读一遍这一页，顺便让人物卡上的张数、版本号跟上
  const refresh = () => { void load(0); void photosChanged(); };
  async function togglePrimary(r: Img) {
    try {
      const after = await patchPhoto(r.id, { is_primary: !r.is_primary });
      setRows((xs) => xs.map((x) => (x.id === r.id ? { ...x, ...after } : x)));
      notify(after.is_primary ? '设成重点了，会排在最前面' : '不再是重点了');
      void photosChanged();
    } catch (e) { notify(`没改成：${plain(e)}`, 'bad'); }
  }
  async function takeOut(r: Img) {
    try {
      await patchPhoto(r.id, { archived: true });
      setViewer(null);
      setRows((xs) => xs.filter((x) => x.id !== r.id));
      setGone(r);
      void photosChanged();
    } catch (e) { notify(`没移成：${plain(e)}`, 'bad'); }
  }
  async function putBack(r: Img) {
    try { await patchPhoto(r.id, { archived: false }); setGone(null); refresh(); } catch (e) { notify(`没放回来：${plain(e)}`, 'bad'); }
  }

  const status = state === 'loading' ? '正在打开相册…' : state === 'offline' ? '现在连不上云端，先列出本机记得的图片；联网后点刷新就能看图。' : rows.length ? `已展开 ${rows.length} 张 · 点图放大` : filtered ? '这个分类暂时没有图片，换个筛选看看。' : '还没有参考图，点上面的「加图」放第一张进来。';

  return (
    <section className="dsec album" aria-label={`${c.display_name || c.canonical_name}的图片参考`}>
      <div className="album-head">
        <div>
          <h4><Icon name="photo" size={15} />图片参考</h4>
        </div>
        <span className="muted small">{cached.length ? `已存 ${cached.length} 张` : '角色专属相册'}</span>
        <button className="album-add" onClick={() => picker.current?.click()}><Icon name="plus" size={15} />加图</button>
        <input ref={picker} type="file" accept={ACCEPT} multiple hidden data-up-first onChange={(e) => { const xs = [...(e.target.files || [])]; e.target.value = ''; if (xs.length) setFiles(xs); }} />
      </div>
      <div className="album-filters">
        <select value={angle} onChange={(e) => setAngle(e.target.value)} aria-label="按参考角度筛选">
          <option value="all">全部角度</option>
          {ANGLES.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select value={world} onChange={(e) => setWorld(e.target.value)} aria-label="按世界线筛选参考图">
          <option value="all">全部世界线</option>
          <option value="general">通用外观</option>
          {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <button className={'toggle' + (primary ? ' on' : '')} aria-pressed={primary} onClick={() => setPrimary(!primary)}><Icon name="star" size={15} />重点</button>
        <button className="icon small-icon" aria-label="刷新参考图" onClick={() => load(0)}><Icon name="sync" size={16} /></button>
      </div>
      <p className="muted small album-status" role="status">{status}</p>
      {gone && <p className="notice small undo-bar"><span>「{photoTitle(gone)}」移出相册了，原图还在云端。</span><button className="textbtn" onClick={() => putBack(gone)}><Icon name="undo" size={14} />放回来</button></p>}
      {state === 'ready' && !rows.length && !gone && <div className="album-none"><Rice kind={filtered ? 'search' : 'photo'} /></div>}
      <div className="photo-grid" role="list" aria-busy={state === 'loading'}>
        {state === 'loading' && !rows.length && Array.from({ length: 4 }, (_, i) => <div key={i} className="photo-tile blank" aria-hidden="true" style={{ ['--i' as string]: i }}><div className="photo-skeleton" /><i /><i /></div>)}
        {rows.map((r, i) => (
          <article key={r.id} className="photo-tile" role="listitem" style={{ ['--i' as string]: i % PAGE }}>
            <button className="photo-frame" aria-label={'放大查看' + photoTitle(r)} onClick={(e) => { const im = e.currentTarget.querySelector('img'); from.current = im?.naturalWidth ? { r: im.getBoundingClientRect(), src: im.currentSrc || im.src, nat: im.naturalWidth / im.naturalHeight } : null; setViewer(i); }}>
              <Thumb r={r} owner={owner} offline={state === 'offline'} />
              {r.is_primary && <span className="photo-primary"><Icon name="star" size={12} />重点</span>}
              {cover === r.id && <span className="photo-cover"><Icon name="cards" size={12} />封面</span>}
            </button>
            <div className="photo-caption">
              <b>{photoTitle(r)}</b>
              <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span></div>
            </div>
          </article>
        ))}
      </div>
      {more && <button className="wide more" onClick={() => load(rows.length)}>再展开一些</button>}
      <Lightbox from={from} rows={rows} index={viewer} owner={owner} onIndex={setViewer} onEdit={setEditing} onPrimary={togglePrimary} onRemove={takeOut} />
      <PhotoEdit c={c} r={editing} onClose={() => setEditing(null)} onSaved={(before, after) => { setRows((xs) => xs.map((x) => (x.id === before.id ? { ...x, ...after } : x))); void photosChanged(); }} />
      <PhotoUpload c={c} files={files} start={{ angle: angle === 'all' ? '其他' : angle, world_id: world === 'all' || world === 'general' ? null : world }} onClose={() => setFiles(null)} onSaved={refresh} />
    </section>
  );
}

function Thumb({ r, owner, offline }: { r: Img; owner: string; offline: boolean }) {
  const [src, setSrc] = useState<string | null>(previews.get(owner + '/' + r.id) || null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (src || offline) return;
    let alive = true;
    signedUrl(BUCKET, r.storage_path).then((u) => alive && setSrc(u), () => alive && setFailed(true));
    return () => { alive = false; };
  }, [r.storage_path, src, offline]);
  return (
    <>
      {(!ready || failed) && <span className="photo-placeholder"><Icon name="photo" size={22} />{failed ? <small>点开重试</small> : offline ? <small>联网后显示</small> : null}</span>}
      {src && !failed && <img src={src} alt={photoTitle(r)} loading="lazy" decoding="async" className={ready ? 'ready' : ''} onLoad={() => setReady(true)} onError={() => setFailed(true)} />}
    </>
  );
}

type ViewProps = { from: React.RefObject<PhotoFrom | null>; rows: Img[]; index: number | null; owner: string; onIndex: (i: number | null) => void; onEdit: (r: Img) => void; onPrimary: (r: Img) => Promise<void>; onRemove: (r: Img) => Promise<void> };
function Lightbox({ from, rows, index, owner, onIndex, onEdit, onPrimary, onRemove }: ViewProps) {
  const archive = useMi((s) => s.archive);
  const openCover = useMi((s) => s.openCover);
  useMi((s) => s.photoRev);
  const r = index === null ? null : rows[index];
  const isCover = !!r && cardIndex(archive).cover.get(r.character_id) === r.id;
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const act = (f: (r: Img) => Promise<void>) => async () => { if (!r || busy) return; setBusy(true); await f(r); setBusy(false); };
  const stage = useRef<HTMLDivElement>(null);
  const slid = useRef(0);
  useEffect(() => {
    if (!r) return;
    let alive = true;
    setErr('');
    setSrc(previews.get(owner + '/' + r.id) || null);
    signedUrl(BUCKET, r.storage_path).then((u) => alive && setSrc(u), (e) => alive && setErr((e as Error).message || '原图暂时打不开'));
    return () => { alive = false; };
  }, [r, owner]);
  const step = (d: number) => { if (index !== null && rows.length) { slid.current = d; onIndex((index + d + rows.length) % rows.length); } };
  const now = useRef(step);
  now.current = step;
  const open = !!r;
  useEffect(() => {
    if (!open || !stage.current) return;
    const el = stage.current;
    zoomPhoto(from.current, el.closest('dialog')!, el);
    from.current = null;
    return attachPinch(el, { step: (d) => now.current(d), many: () => rows.length > 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows.length]);
  // 换一张：从手划过去的那一边滑进来
  useEffect(() => {
    const d = slid.current;
    slid.current = 0;
    if (d && moving()) stage.current?.animate([{ transform: `translateX(${d * 46}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [index]);
  return (
    <Dialog open={!!r} onClose={() => onIndex(null)} title={r ? photoTitle(r) : ''} wide closeLabel="关闭大图">
      {r && (
        <div className="lightbox">
          <div ref={stage} className="lightbox-stage">
            {src ? <img key={r.id} src={src} alt={photoTitle(r)} draggable={false} /> : <span className="photo-placeholder"><Icon name="photo" size={32} /><small>{err || '正在打开原图…'}</small></span>}
          </div>
          <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span>{r.is_primary && <span>重点参考</span>}</div>
          {r.note && <p className="small">{r.note}</p>}
          <div className="row lightbox-tools">
            <button onClick={() => onEdit(r)}><Icon name="edit" size={15} />改说明</button>
            <button className={'toggle' + (r.is_primary ? ' on' : '')} aria-pressed={!!r.is_primary} disabled={busy} onClick={act(onPrimary)}><Icon name="star" size={15} />{r.is_primary ? '取消重点' : '设为重点'}</button>
            <button className={'toggle' + (isCover ? ' on' : '')} onClick={() => openCover({ id: r.character_id, image: r.id })}><Icon name="cards" size={15} />{isCover ? '调封面' : '当封面'}</button>
            <button className="danger" disabled={busy} onClick={act(onRemove)}><Icon name="trash" size={15} />移出相册</button>
          </div>
          {rows.length > 1 && (
            <div className="row lightbox-nav">
              <button onClick={() => step(-1)} aria-label="上一张">‹ 上一张</button>
              <span className="muted small">{(index ?? 0) + 1} / {rows.length}</span>
              <button onClick={() => step(1)} aria-label="下一张">下一张 ›</button>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
