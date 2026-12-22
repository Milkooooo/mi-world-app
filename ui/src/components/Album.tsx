// 人物参考图相册：按角度 / 世界线 / 重点筛选，小图先用缩略图，点开看原图（左右切换）；
// 可以加图、改说明、设重点、移出相册（移出只是收起来，原图还在云端，能撤销）。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rest } from '../data/api';
import type { Character, World } from '../data/types';
import { useThumb } from '../lib/covers';
import { cardIndex } from '../lib/indexes';
import { couldShare, sharedPhotos } from '../lib/kin';
import { pname, rowBy, rowsOf, wname } from '../lib/lookup';
import { hasOriginal, localOriginal, originalUrl, sharpUrl } from '../lib/pack';
import { ANGLES, patchPhoto, photoTitle, plain, previews, type Photo as Img } from '../lib/photos';
import { attachPinch } from '../lib/pinch';
import { zoomPhoto, type PhotoFrom } from '../motion/flight';
import { moving } from '../motion/level';
import { useMi } from '../store';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { Rice } from './Rice';
import { ACCEPT, PhotoEdit, PhotoUpload } from './PhotoForm';

const PAGE = 9, LENT = 6;
/** 一个人物多久去云端核对一次相册（毫秒） */
const FRESH = 90_000;
const looked = new Map<string, number>();
const order = (x: Img, y: Img) => Number(!!y.is_primary) - Number(!!x.is_primary) || String(y.created_at || '').localeCompare(String(x.created_at || '')) || x.id.localeCompare(y.id);
const stamp = (rows: Img[]) => rows.map((r) => [r.id, r.revision ?? '', !!r.is_primary].join(':')).sort().join('|');

export function Album({ c }: { c: Character }) {
  const archive = useMi((s) => s.archive);
  const session = useMi((s) => s.session);
  const owner = session?.user.id || '';
  const rev = useMi((s) => s.photoRev);
  const photosChanged = useMi((s) => s.photosChanged);
  const notify = useMi((s) => s.notify);
  const worlds = rowsOf<World>(archive, 'worlds').filter((w) => w.project_id === c.project_id);
  const [angle, setAngle] = useState('all');
  const [world, setWorld] = useState('all');
  const [primary, setPrimary] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [state, setState] = useState<'ready' | 'asking' | 'offline'>('ready');
  /** 刚在这儿改过、本机目录还没跟上的：先按改完的样子显示（null = 移出去了） */
  const [over, setOver] = useState<Record<string, Img | null>>({});
  const [viewer, setViewer] = useState<number | null>(null);
  const [files, setFiles] = useState<File[] | null>(null);
  const [editing, setEditing] = useState<Img | null>(null);
  /** 刚移出相册的那张：给一次后悔的机会 */
  const [gone, setGone] = useState<Img | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** 从哪张小图点开的：大图从那里放大飞出来 */
  const from = useRef<PhotoFrom | null>(null);
  const cover = cardIndex(archive).cover.get(c.id);
  const filtered = angle !== 'all' || world !== 'all' || primary;

  // 图片目录本来就在本机：打开就有，不等云端
  const mine = useMemo(() => {
    const own = rowsOf<Img>(archive, 'character_reference_images').filter((r) => r.character_id === c.id && !r.archived && over[r.id] === undefined);
    return [...own, ...Object.values(over).filter((r): r is Img => !!r && r.character_id === c.id && !r.archived)].sort(order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archive, c.id, over, rev]);
  const fit = useMemo(() => mine.filter((r) => (angle === 'all' || r.angle === angle) && (world === 'all' || (world === 'general' ? !r.world_id : r.world_id === world)) && (!primary || r.is_primary)), [mine, angle, world, primary]);
  const rows = useMemo(() => fit.slice(0, shown), [fit, shown]);
  // 别的世界的 TA 有通用外观的图：接在自己的后面一起用
  const setAlone = useMi((s) => s.setAlone), [wide, setWide] = useState(false);
  const lent = useMemo(() => sharedPhotos(archive, c.id).filter((r) => (angle === 'all' || r.angle === angle) && (world === 'all' || world === 'general') && (!primary || r.is_primary)).sort(order), [archive, c.id, angle, world, primary, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const could = useMemo(() => couldShare(archive, c.id), [archive, c.id, rev]), sharing = useMemo(() => sharedPhotos(archive, c.id).length > 0, [archive, c.id, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const lentRows = useMemo(() => (wide ? lent : lent.slice(0, LENT)), [lent, wide]), every = useMemo(() => [...rows, ...lentRows], [rows, lentRows]);
  /** 这些图是从哪几个世界借来的 */
  const homes = useMemo(() => [...new Set(sharedPhotos(archive, c.id).map((r) => pname(archive, rowBy<Character>(archive, 'characters', r.character_id)?.project_id)))], [archive, c.id, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setShown(PAGE), [c.id, angle, world, primary]);

  /** 去云端核对一眼：别的设备加过图、改过说明，这里也跟上 */
  const here = useRef(mine);
  here.current = mine;
  const check = useCallback(async (loud = false) => {
    if (loud) setState('asking');
    try {
      const cloud = await rest<Img[]>(`character_reference_images?select=*&character_id=eq.${encodeURIComponent(c.id)}&archived=eq.false&order=id.asc&limit=1000`);
      looked.set(c.id, Date.now());
      if (stamp(cloud) !== stamp(here.current)) await photosChanged();
      setState('ready');
    } catch { setState('offline'); }
  }, [c.id, photosChanged]);
  useEffect(() => {
    if (Date.now() - (looked.get(c.id) || 0) < FRESH) return;
    const t = setTimeout(() => void check(), 900); // 等档案翻开了再问，别抢动画的力气
    return () => clearTimeout(t);
  }, [c.id, check]);

  /** 改完了：先照改完的样子显示，等本机目录补回来再换成它的 */
  const settle = (xs: [string, Img | null][]) => {
    setOver((o) => ({ ...o, ...Object.fromEntries(xs) }));
    void photosChanged().then((ok) => { if (ok) setOver((o) => Object.fromEntries(Object.entries(o).filter(([id, v]) => !xs.some(([i, w]) => i === id && w === v)))); });
  };
  async function togglePrimary(r: Img) {
    try {
      const after = await patchPhoto(r.id, { is_primary: !r.is_primary });
      settle([[r.id, { ...r, ...after }]]);
      notify(after.is_primary ? '设成重点了，会排在最前面' : '不再是重点了');
    } catch (e) { notify(`没改成：${plain(e)}`, 'bad'); }
  }
  async function takeOut(r: Img) {
    try {
      await patchPhoto(r.id, { archived: true });
      setViewer(null);
      settle([[r.id, null]]);
      setGone(r);
    } catch (e) { notify(`没移成：${plain(e)}`, 'bad'); }
  }
  async function putBack(r: Img) {
    try { const after = await patchPhoto(r.id, { archived: false }); setGone(null); settle([[r.id, { ...r, ...after }]]); } catch (e) { notify(`没放回来：${plain(e)}`, 'bad'); }
  }

  const status = state === 'asking' ? '正在看云端有没有新的…' : state === 'offline' && !mine.length ? '现在连不上云端，联网后点刷新再看。' : rows.length ? `${filtered ? '挑出' : '一共'} ${fit.length} 张${rows.length < fit.length ? `，先摆出 ${rows.length} 张` : ''} · 点图放大` : lent.length ? '' : filtered ? '这个分类暂时没有图片，换个筛选看看。' : '还没有参考图，点上面的「加图」放第一张进来。';

  return (
    <section className="dsec album" aria-label={`${c.display_name || c.canonical_name}的图片参考`}>
      <div className="album-head">
        <div>
          <h4><Icon name="photo" size={15} />图片参考</h4>
        </div>
        <span className="muted small">{mine.length ? `已存 ${mine.length} 张` : sharing ? `借来 ${lent.length} 张` : '角色专属相册'}</span>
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
        <button className="icon small-icon" aria-label="刷新参考图" onClick={() => void check(true)}><Icon name="sync" size={16} /></button>
      </div>
      {status && <p className="muted small album-status" role="status">{status}</p>}
      {gone && <p className="notice small undo-bar"><span>「{photoTitle(gone)}」移出相册了，原图还在云端。</span><button className="textbtn" onClick={() => putBack(gone)}><Icon name="undo" size={14} />放回来</button></p>}
      {!rows.length && !lent.length && !gone && <div className="album-none"><Rice kind={filtered ? 'search' : 'photo'} /></div>}
      {rows.length > 0 && <div className="photo-grid" role="list">{rows.map((r, i) => <Tile key={r.id} r={r} i={i} owner={owner} archive={archive} cover={cover === r.id} from={from} onOpen={setViewer} />)}</div>}
      {rows.length < fit.length && <button className="wide more" onClick={() => setShown(shown + PAGE)}>再展开一些</button>}
      {could > 0 && (sharing ? lent.length > 0 && (
        <div className="lent">
          <div className="lent-head">
            <Icon name="link" size={15} />
            <p><b>和{homes.length > 1 ? '别的世界' : `《${homes[0]}》`}的 TA 共用</b><small>{lent.length} 张通用外观{mine.length ? '' : '，封面也先跟着摆'}</small></p>
            <button className="textbtn" onClick={() => { setAlone(c.id, true); notify('这张卡不共用了，随时能再打开'); }}>不共用</button>
          </div>
          <div className="photo-grid" role="list">{lentRows.map((r, i) => <Tile key={r.id} r={r} i={i} owner={owner} archive={archive} cover={cover === r.id} from={from} onOpen={(k) => setViewer(rows.length + k)} />)}</div>
          {lentRows.length < lent.length && <button className="wide more" onClick={() => setWide(true)}>再展开 {lent.length - lentRows.length} 张</button>}
        </div>
      ) : <button className="lent-on" onClick={() => setAlone(c.id, false)}><Icon name="link" size={15} /><span>别的世界的 TA 有 {could} 张通用外观的图，点这里拿来一起用</span></button>)}
      <Lightbox who={c.id} from={from} rows={every} index={viewer} owner={owner} onIndex={setViewer} onEdit={setEditing} onPrimary={togglePrimary} onRemove={takeOut} />
      <PhotoEdit c={c} r={editing} onClose={() => setEditing(null)} onSaved={(before, after) => settle(before.id === after.id ? [[after.id, { ...before, ...after }]] : [[before.id, null], [after.id, after]])} />
      <PhotoUpload c={c} files={files} start={{ angle: angle === 'all' ? '其他' : angle, world_id: world === 'all' || world === 'general' ? null : world }} onClose={() => setFiles(null)} onSaved={(added) => settle(added.map((x) => [x.id, x]))} />
    </section>
  );
}

type TileProps = { r: Img; i: number; owner: string; archive: ReturnType<typeof useMi.getState>['archive']; cover: boolean; from: React.RefObject<PhotoFrom | null>; onOpen: (i: number) => void };
function Tile({ r, i, owner, archive, cover, from, onOpen }: TileProps) {
  return (
    <article className="photo-tile" role="listitem" data-photo={r.id} style={{ ['--i' as string]: i % PAGE }}>
      <button className="photo-frame" aria-label={'放大查看' + photoTitle(r)} onClick={(e) => { const im = e.currentTarget.querySelector('img'); from.current = im?.naturalWidth ? { r: im.getBoundingClientRect(), src: im.currentSrc || im.src, nat: im.naturalWidth / im.naturalHeight } : null; onOpen(i); }}>
        <Thumb r={r} owner={owner} />
        {r.is_primary && <span className="photo-primary"><Icon name="star" size={12} />重点</span>}
        {cover && <span className="photo-cover"><Icon name="cards" size={12} />封面</span>}
      </button>
      <div className="photo-caption">
        <b>{photoTitle(r)}</b>
        <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span></div>
      </div>
    </article>
  );
}

function Thumb({ r, owner }: { r: Img; owner: string }) {
  const { src: small, none } = useThumb(owner, r.id);
  const [big, setBig] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // 小图在内存里的（一般都在）当场就摆出来，不用再“显影”一遍
  const [ready, setReady] = useState(!!small);
  useEffect(() => {
    if (!none) return;
    let alive = true;
    originalUrl(owner, r).then((u) => alive && setBig(u), () => alive && setFailed(true));
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id, none, owner]);
  const src = small || big;
  return (
    <>
      {(!src || !ready || failed) && <span className="photo-placeholder"><Icon name="photo" size={22} />{failed ? <small>点开重试</small> : null}</span>}
      {src && !failed && <img src={src} alt={photoTitle(r)} decoding="async" className={ready ? 'ready' : ''} onLoad={() => setReady(true)} onError={() => setFailed(true)} />}
    </>
  );
}

type ViewProps = { /** 在谁的相册里看 */ who: string; from: React.RefObject<PhotoFrom | null>; rows: Img[]; index: number | null; owner: string; onIndex: (i: number | null) => void; onEdit: (r: Img) => void; onPrimary: (r: Img) => Promise<void>; onRemove: (r: Img) => Promise<void> };
function Lightbox({ who, from, rows, index, owner, onIndex, onEdit, onPrimary, onRemove }: ViewProps) {
  const archive = useMi((s) => s.archive);
  const openCover = useMi((s) => s.openCover);
  useMi((s) => s.photoRev);
  const r = index === null ? null : rows[index];
  const isCover = !!r && cardIndex(archive).cover.get(who) === r.id, openRecord = useMi((s) => s.openRecord);
  /** 借来的图：说明、重点都归本尊那张卡管 */
  const home = r && r.character_id !== who ? rowBy<Character>(archive, 'characters', r.character_id) : null;
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState('');
  /** 原图下到几成了 */
  const [got, setGot] = useState(1);
  const [busy, setBusy] = useState(false);
  const act = (f: (r: Img) => Promise<void>) => async () => { if (!r || busy) return; setBusy(true); await f(r); setBusy(false); };
  const stage = useRef<HTMLDivElement>(null);
  const slid = useRef(0);
  useEffect(() => {
    if (!r) return;
    let alive = true;
    setErr(''); setGot(hasOriginal(r.id) ? 1 : 0);
    setSrc(previews.get(owner + '/' + r.id) || null);
    sharpUrl(owner, r, (k) => alive && setGot(k)).then((u) => {
      if (!alive) return;
      setSrc(u); setGot(1);
      // 左右两张也先备好（手机里有的话），划过去当场就是清楚的
      for (const d of [1, -1]) { const x = rows[(index! + d + rows.length) % rows.length]; if (x && x.id !== r.id) void localOriginal(owner, x.id); }
    }, (e) => alive && setErr(plain(e)));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r?.id, owner]);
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
            {src && (err ? <span className="photo-got bad">原图没拿到（{err}），先看小图</span> : got < 1 && <span className="photo-got" style={{ ['--k' as string]: got }}>原图 {Math.round(got * 100)}%</span>)}
          </div>
          <div className="tags"><span>{r.angle || '其他'}</span><span>{r.world_id ? wname(archive, r.world_id) : '通用外观'}</span>{r.is_primary && <span>重点参考</span>}{home && <span>来自《{pname(archive, home.project_id)}》</span>}</div>
          {r.note && <p className="small">{r.note}</p>}
          <div className="row lightbox-tools">
            {!home && <button onClick={() => onEdit(r)}><Icon name="edit" size={15} />改说明</button>}
            {!home && <button className={'toggle' + (r.is_primary ? ' on' : '')} aria-pressed={!!r.is_primary} disabled={busy} onClick={act(onPrimary)}><Icon name="star" size={15} />{r.is_primary ? '取消重点' : '设为重点'}</button>}
            <button className={'toggle' + (isCover ? ' on' : '')} onClick={() => openCover({ id: who, image: r.id })}><Icon name="cards" size={15} />{isCover ? '调封面' : '当封面'}</button>
            {home ? <button onClick={() => { onIndex(null); openRecord('characters', home.id); }}><Icon name="people" size={15} />去看那张卡</button> : <button className="danger" disabled={busy} onClick={act(onRemove)}><Icon name="trash" size={15} />移出相册</button>}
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
