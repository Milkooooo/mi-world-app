// 换封面：从这个人的参考图里挑一张摆在卡上，再拖一拖、放大一点，决定露出哪一块。
// 上面的大卡和旁边两个小样跟着手一起变：人物卡、小头像、卡牌用的是同一份取景。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { hueOf } from '../components/Monogram';
import { ACCEPT, PhotoUpload } from '../components/PhotoForm';
import type { Character } from '../data/types';
import { CARD, EYE, fit, frameOf, frameStyle, loadCoverPicks, useCover, ZOOM_MAX, type Frame } from '../lib/covers';
import { monogram } from '../lib/derive';
import { splitName, titleOf } from '../lib/format';
import { autoCover } from '../lib/indexes';
import { sharedPhotos } from '../lib/kin';
import { rowBy, rowsOf } from '../lib/lookup';
import { hasOriginal, sharpUrl } from '../lib/pack';
import { photoTitle, type Photo } from '../lib/photos';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { moving } from '../motion/level';
import { clamp } from '../motion/spring';
import { useMi } from '../store';

export function CoverHost() {
  const covering = useMi((s) => s.covering), archive = useMi((s) => s.archive), openCover = useMi((s) => s.openCover);
  // 收起动画播放时内容还在
  const last = useRef<{ c: Character; image?: string; n: number } | null>(null), was = useRef<typeof covering>(null);
  const c = covering ? rowBy<Character>(archive, 'characters', covering.id) : null;
  if (covering && c && was.current !== covering) last.current = { c, image: covering.image, n: (last.current?.n || 0) + 1 };
  was.current = covering;
  return (
    <Dialog open={!!c} onClose={() => openCover(null)} title={last.current ? `给${splitName(titleOf(last.current.c))[0]}换封面` : '换封面'} wide className="cover-pick" closeLabel="先不换了">
      {last.current && <Picker key={last.current.n} c={last.current.c} first={last.current.image} onClose={() => openCover(null)} />}
    </Dialog>
  );
}

function Picker({ c, first, onClose }: { c: Character; first?: string; onClose: () => void }) {
  const archive = useMi((s) => s.archive)!, owner = archive.ownerId;
  const setCover = useMi((s) => s.setCover), notify = useMi((s) => s.notify), photosChanged = useMi((s) => s.photosChanged);
  const [name] = splitName(titleOf(c));
  const byKey = (a: Photo, b: Photo) => Number(!!b.is_primary) - Number(!!a.is_primary) || String(b.created_at).localeCompare(String(a.created_at));
  // 自己的在前，别的世界的 TA 那边能共用的接在后面
  const photos = [...rowsOf<Photo>(archive, 'character_reference_images').filter((r) => r.character_id === c.id && !r.archived).sort(byKey), ...sharedPhotos(archive, c.id).sort(byKey)];
  /** 没指定过的话会挑哪张 */
  const autoPick = useMemo(() => autoCover(archive, c.id), [photos.length, c.id]), auto = autoPick?.id;
  const saved = useMemo(() => loadCoverPicks(owner)[c.id], [owner, c.id]);
  const kept = saved && photos.some((r) => r.id === saved.id) ? saved : undefined;
  const [mode, setMode] = useState<'auto' | 'mine'>(first || kept ? 'mine' : 'auto');
  const [id, setId] = useState(first || kept?.id || auto);
  const [frame, setFrame] = useState<Frame | null>(() => frameOf(kept && (!first || first === kept.id) ? kept : null));
  const [files, setFiles] = useState<File[] | null>(null);
  const [room, setRoom] = useState(true), grip = useRef<((z: number) => void) | null>(null);
  const picker = useRef<HTMLInputElement>(null), strip = useRef<HTMLDivElement>(null);
  const shown = mode === 'auto' ? auto : id, r = photos.find((x) => x.id === shown), f = mode === 'auto' ? autoPick?.frame || null : frame;
  const small = useCover(owner, shown);
  const [big, setBig] = useState<{ id: string; src: string } | null>(null);
  // 停在这张上才去拿清楚的原图
  useEffect(() => {
    if (!r) return;
    let alive = true;
    const t = setTimeout(() => sharpUrl(owner, r).then((u) => alive && setBig({ id: r.id, src: u }), () => null), hasOriginal(r.id) ? 120 : 450);
    return () => { alive = false; clearTimeout(t); };
  }, [r?.id]);
  useEffect(() => { strip.current?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, []);

  const choose = (x: string) => {
    buzz('tick');
    setFrame(frameOf(kept?.id === x ? kept : null));
    setMode('mine'); setId(x);
  };
  const save = () => {
    const ok = mode === 'auto' ? setCover(c.id, null) : id ? setCover(c.id, { id, ...(frame && { x: +frame.x.toFixed(4), y: +frame.y.toFixed(4), z: +frame.z.toFixed(3), a: +frame.a.toFixed(4) }) }) : true;
    const card = strip.current?.closest('dialog')?.querySelector('.cv-stage');
    if (ok) { burstAt(card, { bits: ['spark', 'star', 'dot'], hue: 46, n: 26, power: 320, size: 8, spread: 90 }); buzz('done'); }
    notify(ok ? (mode === 'auto' ? '交还给自动挑了' : '封面换好了') : '手机空间不够，没记住', ok ? 'ok' : 'bad');
    if (moving() && ok) setTimeout(onClose, 260); else onClose();
  };
  const src = big?.id === shown ? big?.src : small, touched = !!f;
  const pic = (b: number) => (src || small) && <img src={(src || small)!} alt="" draggable={false} style={frameStyle(f, b)} />;
  /** 一动手，就从“自动挑”变成“我说了算” */
  const change = (next: Frame) => { if (mode === 'auto') { setMode('mine'); setId(shown); } setFrame(next); };

  return (
    <div className="cv-box" style={{ ['--hue' as string]: hueOf(c.id) }}>
      <div className="cv-top">
        <Stage src={src || null} hold={small} name={name} role={String(c.role_label || '人物档案')} frame={f} onFrame={change} onRoom={setRoom} still={!r} grip={grip} />
        <div className="cv-side">
          <figure><span className="face face-l"><b>{monogram(name)}</b>{pic(0.75)}</span><figcaption>人物卡</figcaption></figure>
          <figure><span className="face cv-round"><b>{monogram(name)}</b>{pic(1)}</span><figcaption>小头像</figcaption></figure>
        </div>
      </div>
      {r && (
        <div className="cv-zoom">
          <Icon name="photo" size={14} />
          <input type="range" min={1} max={ZOOM_MAX} step={0.01} value={f?.z ?? 1} aria-label="放大封面" style={{ ['--at' as string]: ((f?.z ?? 1) - 1) / (ZOOM_MAX - 1) }}
            onChange={(e) => grip.current?.(Number(e.target.value))} />
          <Icon name="photo" size={20} />
          <button type="button" className="textbtn" disabled={!touched} onClick={() => { if (mode === 'auto') { setMode('mine'); setId(shown); } setFrame(null); }}>摆回去</button>
        </div>
      )}
      <p className="muted small cv-tip" role="status">{r ? (room ? '在卡上拖一拖、双指放大，决定露出哪一块' : '这张刚好铺满，放大一点就能挪了') : '还没有参考图，先加一张吧'}</p>
      <div ref={strip} className="cv-strip" role="radiogroup" aria-label="用哪张图">
        {photos.length > 0 && (
          <button type="button" role="radio" aria-checked={mode === 'auto'} className={'cv-thumb auto' + (mode === 'auto' ? ' on' : '')} onClick={() => { buzz('tick'); setMode('auto'); }}>
            <Icon name="spark" size={20} /><small>自动挑</small>
          </button>
        )}
        {photos.map((x) => <Thumb key={x.id} r={x} lent={x.character_id !== c.id} owner={owner} on={mode === 'mine' && id === x.id} onPick={() => choose(x.id)} />)}
        <button type="button" className="cv-thumb add" onClick={() => picker.current?.click()}><Icon name="plus" size={20} /><small>加图</small></button>
        <input ref={picker} type="file" accept={ACCEPT} multiple hidden data-up-cover onChange={(e) => { const xs = [...(e.target.files || [])]; e.target.value = ''; if (xs.length) setFiles(xs); }} />
      </div>
      <div className="row cv-foot">
        <button type="button" onClick={onClose}>先不换</button>
        <button type="button" className="primary" disabled={!r} onClick={save}>{mode === 'auto' ? '就让它自动挑' : '就用这张'}</button>
      </div>
      <PhotoUpload c={c} files={files} start={{ angle: '正脸', world_id: null }} onClose={() => setFiles(null)} onSaved={() => {
        const had = new Set(photos.map((x) => x.id));
        void photosChanged().then(() => { // 刚加的那张直接摆上来
          const fresh = rowsOf<Photo>(useMi.getState().archive, 'character_reference_images').find((x) => x.character_id === c.id && !x.archived && !had.has(x.id));
          if (fresh) { setFrame(null); setMode('mine'); setId(fresh.id); }
        });
      }} />
    </div>
  );
}

function Thumb({ r, lent, owner, on, onPick }: { r: Photo; lent: boolean; owner: string; on: boolean; onPick: () => void }) {
  const src = useCover(owner, r.id);
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={photoTitle(r)} data-image={r.id} className={'cv-thumb' + (on ? ' on' : '')} onClick={onPick}>
      {src ? <img src={src} alt="" draggable={false} loading="lazy" decoding="async" /> : <Icon name="photo" size={20} />}
      <small>{lent ? '共用' : r.angle || '其他'}</small>
    </button>
  );
}

/** 大卡：拖动 = 挪图，双指 = 放大缩小，双击 = 放大 / 还原 */
type StageProps = { src: string | null; hold: string | null; name: string; role: string; frame: Frame | null; onFrame: (f: Frame) => void; onRoom: (ok: boolean) => void; still: boolean; grip: React.RefObject<((z: number) => void) | null> };
function Stage({ src, hold, name, role, frame, onFrame, onRoom, still, grip }: StageProps) {
  const box = useRef<HTMLDivElement>(null), now = useRef({ frame, onFrame, onRoom, still });
  now.current = { frame, onFrame, onRoom, still };
  const ask = useRef(() => {});
  useEffect(() => {
    const el = box.current!, at = new Map<number, { x: number; y: number }>();
    let gap = 0, tap = 0, moved = 0, edge = '';
    const shape = () => { const im = el.querySelector('img'); return im?.naturalWidth ? im.naturalWidth / im.naturalHeight : 0; };
    /** 图现在画多大、左上角在哪（按卡的左上角算） */
    const pose = () => {
      const a = shape(), W = el.clientWidth, H = el.clientHeight;
      if (!a) return null;
      const p = fit(now.current.frame, CARD), k = Math.max(W / a, H) * p.z, w = a * k;
      return { a, W, H, w, h: k, z: p.z, ox: (W - w) * p.x, oy: (H - k) * p.y };
    };
    /** 放大 z 倍、左上角挪到 (ox, oy)：先收进框里，再记下要紧的那一点 */
    const put = (ox: number, oy: number, z: number) => {
      const p = pose();
      if (!p) return;
      const k = Math.max(p.W / p.a, p.H) * z, w = p.a * k, x = clamp(ox, p.W - w, 0), y = clamp(oy, p.H - k, 0);
      const hit = (w - p.W > 8 && x !== ox ? 'x' : '') + (k - p.H > 8 && y !== oy ? 'y' : '');
      if (hit && hit !== edge) buzz('tick'); // 拖到头了
      edge = hit;
      now.current.frame = { x: (p.W * 0.5 - x) / w, y: (p.H * EYE - y) / k, z, a: p.a };
      now.current.onFrame(now.current.frame);
      now.current.onRoom(w - p.W > 8 || k - p.H > 8);
    };
    ask.current = () => { const p = pose(); if (p) now.current.onRoom(p.w - p.W > 8 || p.h - p.H > 8); };
    const zoomTo = (z: number, cx: number, cy: number, dx = 0, dy = 0) => {
      const p = pose();
      if (!p) return;
      const to = clamp(z, 1, ZOOM_MAX), k = to / p.z;
      put(cx - (cx - p.ox) * k + dx, cy - (cy - p.oy) * k + dy, to);
    };
    grip.current = (z) => zoomTo(z, el.clientWidth * 0.5, el.clientHeight * EYE);
    const here = (e: MouseEvent) => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => {
      if (now.current.still || !shape()) return;
      at.set(e.pointerId, here(e));
      try { el.setPointerCapture(e.pointerId); } catch { /* 有的浏览器不让 */ }
      if (at.size === 1) moved = 0;
      if (at.size === 2) { const [a, b] = [...at.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); }
      el.classList.add('held');
    };
    const move = (e: PointerEvent) => {
      const p = at.get(e.pointerId);
      if (!p) return;
      const q = here(e), dx = q.x - p.x, dy = q.y - p.y, old = [...at.values()].map((v) => ({ ...v }));
      moved += Math.hypot(dx, dy);
      p.x = q.x; p.y = q.y;
      const s = pose()!;
      if (at.size >= 2) {
        const [a, b] = [...at.values()], g = Math.hypot(a.x - b.x, a.y - b.y), cx = (old[0].x + old[1].x) / 2, cy = (old[0].y + old[1].y) / 2;
        if (gap > 0) zoomTo(s.z * (g / gap), cx, cy, (a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy);
        gap = g;
      } else if (moved > 4) put(s.ox + dx, s.oy + dy, s.z);
    };
    const up = (e: PointerEvent) => {
      if (!at.delete(e.pointerId)) return;
      if (at.size) { moved = 99; return; }
      el.classList.remove('held');
      if (moved > 6 || e.type === 'pointercancel') return;
      const q = here(e);
      if (e.timeStamp - tap < 320) { tap = 0; zoomTo(pose()!.z > 1.2 ? 1 : 2, q.x, q.y); buzz('tap'); } else tap = e.timeStamp;
    };
    const wheel = (e: WheelEvent) => { const p = pose(); if (now.current.still || !p) return; e.preventDefault(); const q = here(e); zoomTo(p.z * Math.exp(-e.deltaY * 0.0015), q.x, q.y); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false });
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
  }, [grip]);
  return (
    <div ref={box} className={'cv-stage' + (still ? ' still' : '')} role="img" aria-label="封面预览，拖动可以挪图">
      <b className="cv-mono">{monogram(name)}</b>
      {src ? <img key={hold || src} src={src} alt="" draggable={false} style={frameStyle(frame, CARD)} onLoad={() => ask.current()} /> : null}
      <i className="cv-grid" aria-hidden="true" />
      <div className="cv-name"><h3>{name}</h3><small>{role}</small></div>
    </div>
  );
}
