// 人物参考图相册：按角度 / 世界线 / 重点筛选，小图先用缩略图，点开看原图（左右切换）。
import { useCallback, useEffect, useRef, useState } from 'react';
import { rest, signedUrl } from '../data/api';
import type { Character, Row, World } from '../data/types';
import { rowsOf, wname } from '../lib/lookup';
import { useMi } from '../store';
import { Dialog } from './Dialog';
import { Icon } from './Icon';

const BUCKET = 'character-references';
const PAGE = 6;
export const ANGLES = ['正脸', '侧脸', '背面', '全身', '服饰', '细节', '表情', '其他'];
const previews = new Map<string, string>();

type Img = Row & { id: string; character_id: string; world_id: string | null; title: string | null; note: string | null; angle: string | null; is_primary: boolean | null; storage_path: string; original_filename?: string | null };
const photoTitle = (r: Img) => r.title || r.original_filename || '参考图';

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
  const worlds = rowsOf<World>(archive, 'worlds').filter((w) => w.project_id === c.project_id);
  const cached = rowsOf<Img>(archive, 'character_reference_images').filter((r) => r.character_id === c.id && !r.archived);
  const [angle, setAngle] = useState('all');
  const [world, setWorld] = useState('all');
  const [primary, setPrimary] = useState(false);
  const [rows, setRows] = useState<Img[]>([]);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [viewer, setViewer] = useState<number | null>(null);
  const req = useRef(0);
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

  const status = state === 'loading' ? '正在打开相册…' : state === 'offline' ? '现在连不上云端，先列出本机记得的图片；联网后点刷新就能看图。' : rows.length ? `已展开 ${rows.length} 张 · 点图放大` : filtered ? '这个分类暂时没有图片，换个筛选看看。' : '还没有参考图。';

  return (
    <section className="dsec album" aria-label={`${c.display_name || c.canonical_name}的图片参考`}>
      <div className="album-head">
        <div>
          <div className="eyebrow"><Icon name="photo" size={14} /> CHARACTER REFERENCES</div>
          <h4>图片参考</h4>
        </div>
        <span className="muted small">{cached.length ? `已存 ${cached.length} 张` : '角色专属相册'}</span>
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
      <div className="photo-grid" role="list" aria-busy={state === 'loading'}>
        {state === 'loading' && !rows.length && Array.from({ length: 4 }, (_, i) => <div key={i} className="photo-skeleton" aria-hidden="true" />)}
        {rows.map((r, i) => (
          <article key={r.id} className="photo-tile" role="listitem">
            <button className="photo-frame" aria-label={'放大查看' + photoTitle(r)} onClick={() => setViewer(i)}>
              <Thumb r={r} owner={owner} offline={state === 'offline'} />
              {r.is_primary && <span className="photo-primary"><Icon name="star" size={12} />重点</span>}
            </button>
            <div className="photo-caption">
              <b>{photoTitle(r)}</b>
              <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span></div>
            </div>
          </article>
        ))}
      </div>
      {more && <button className="wide more" onClick={() => load(rows.length)}>再展开一些</button>}
      <Lightbox rows={rows} index={viewer} owner={owner} onIndex={setViewer} />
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

function Lightbox({ rows, index, owner, onIndex }: { rows: Img[]; index: number | null; owner: string; onIndex: (i: number | null) => void }) {
  const archive = useMi((s) => s.archive);
  const r = index === null ? null : rows[index];
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const touch = useRef<number | null>(null);
  useEffect(() => {
    if (!r) return;
    let alive = true;
    setErr('');
    setSrc(previews.get(owner + '/' + r.id) || null);
    signedUrl(BUCKET, r.storage_path).then((u) => alive && setSrc(u), (e) => alive && setErr((e as Error).message || '原图暂时打不开'));
    return () => { alive = false; };
  }, [r, owner]);
  const step = (d: number) => { if (index !== null && rows.length) onIndex((index + d + rows.length) % rows.length); };
  return (
    <Dialog open={!!r} onClose={() => onIndex(null)} title={r ? photoTitle(r) : ''} wide closeLabel="关闭大图">
      {r && (
        <div className="lightbox" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { const x = touch.current; touch.current = null; if (x === null) return; const dx = e.changedTouches[0].clientX - x; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); }}>
          <div className="lightbox-stage">
            {src ? <img src={src} alt={photoTitle(r)} /> : <span className="photo-placeholder"><Icon name="photo" size={32} /><small>{err || '正在打开原图…'}</small></span>}
          </div>
          <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span>{r.is_primary && <span>重点参考</span>}</div>
          {r.note && <p className="small">{r.note}</p>}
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
