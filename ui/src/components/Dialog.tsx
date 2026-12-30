// 原生 <dialog> 弹层。关闭按钮带 .close，外壳的安卓返回键会先点它。
// 手机上是从底部滑出的面板：按住顶部的小横条往下拖就能收起（motion 拖拽）；关闭时先滑下去再真正关掉。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { m, useDragControls, useMotionValue, type PanInfo } from 'motion/react';
import { markBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { closeModal, openModal } from '../motion/modals';
import type { Fold } from '../motion/unfold';

type Props = {
  /** 自己有一套收场的动作（比如缩回手里那张卡）；返回 null 就照常滑下去 */
  exit?: (d: HTMLDialogElement, dragged: boolean) => Fold | null;
  /** 真的关好了 */
  onGone?: () => void;
  /** 面板刚装好：给别的手势（左右翻页）一个入口，calm 是“别再把面板往下拽了” */
  onReady?: (d: HTMLDialogElement, calm: () => void) => () => void;
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean; closeLabel?: string; closeText?: string; head?: React.ReactNode; className?: string };

const CLOSE_MS = 190;
/** 拽下去松手：接着手指那一下的快慢往下沉，不许先顿一下再走。v：像素每秒 */
function sinkAway(d: HTMLElement, from: number, to: number, v: number) {
  const way = Math.max(1, to - from), ms = Math.min(330, Math.max(170, (way / Math.max(v, 600)) * 1150)), k = Math.min(3, (Math.max(v, 0) * ms) / 1000 / way), x = 0.3;
  d.dataset.sink = ''; return d.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { duration: ms, easing: `cubic-bezier(${x},${Math.min(0.95, k * x).toFixed(3)},.72,1)`, fill: 'forwards' });
}

/** 真点在面板外头才算：面板自己的边和段落之间的空隙也会报成“点在弹层上”，那儿一碰就关太容易误触 */
const outside = (d: HTMLElement, e: { clientX: number; clientY: number }) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };

export function Dialog({ open, onClose, title, children, wide, closeLabel = '关闭', closeText = '×', head, className, exit, onGone, onReady }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const y = useMotionValue(0);
  const drag = useDragControls();
  const dragged = useRef(false), sink = useRef<Animation | null>(null);
  const [closing, setClosing] = useState<'' | 'closing' | 'folding'>('');
  const own = useRef({ exit, onGone, onReady });
  own.current = { exit, onGone, onReady };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const rise = () => { sink.current?.cancel(); sink.current = null; delete d.dataset.sink; };
    if (open) {
      dragged.current = false; rise();
      y.set(0);
      setClosing('');
      if (!d.open) { markBusy(450); openModal(d); }
      return;
    }
    if (!d.open) return;
    const fold = own.current.exit?.(d, dragged.current), ms = fold ? fold.ms : dragged.current || motionLevel() === 'off' ? 0 : CLOSE_MS;
    const shut = () => { closeModal(d); rise(); setClosing(''); y.set(0); fold?.end(); own.current.onGone?.(); };
    if (fold?.wait) { let off = false; setClosing('folding'); void fold.wait.then(() => { if (!off) { off = true; shut(); } }); return () => { if (!off) { off = true; fold.end(); } }; }
    if (!ms) return shut();
    setClosing(fold ? 'folding' : 'closing');
    const t = setTimeout(shut, ms);
    return () => { clearTimeout(t); fold?.end(); };
  }, [open, y]);
  useEffect(() => { const d = ref.current; return d ? own.current.onReady?.(d, () => { drag.cancel(); y.set(0); }) : undefined; }, [drag, y]);

  useLayoutEffect(() => { const d = ref.current; return () => { if (d) closeModal(d); }; }, []);

  // 用鼠标拽的时候，别把一路上的字都选蓝了
  const still = (on: boolean) => { if (on) getSelection()?.removeAllRanges(); if (ref.current) ref.current.style.userSelect = on ? 'none' : ''; };
  function onDragEnd(_: unknown, info: PanInfo) {
    still(false);
    const h = ref.current?.offsetHeight || 400;
    if (info.offset.y > Math.min(140, h * 0.28) || info.velocity.y > 700) {
      dragged.current = true;
      const d = ref.current; if (!d) return onClose(); markBusy(400); sink.current = sinkAway(d, y.get(), h + 40, info.velocity.y * 0.85); sink.current.finished.then(onClose, () => undefined);
    }
  }

  const startDrag = (e: React.PointerEvent) => {
    if (motionLevel() === 'off' || (e.target as HTMLElement).closest('button, input, select, a')) return;
    drag.start(e);
  };

  return (
    <m.dialog ref={ref} className={[wide ? 'wide' : '', className || '', closing].join(' ').trim() || undefined} aria-label={title}
      style={{ y }} drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.85 }} dragMomentum={false} onDragStart={() => still(true)}
      onDragEnd={onDragEnd}
      onCancel={(e) => { if (e.target !== e.currentTarget) return; /* 里面选文件点了取消，不是要关面板 */ e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && Math.abs(y.get()) < 2 && outside(e.currentTarget, e)) onClose(); /* 刚拽完松手也会补一下点击，那不算点在外面 */ }}>
      <div className="grab" aria-hidden="true" onPointerDown={startDrag}><span /></div>
      <button type="button" className={'close' + (closeText === '‹' ? ' back' : '')} aria-label={closeLabel} onClick={onClose}>{closeText}</button>
      <div className="dhead" onPointerDown={startDrag}>{head ?? <div className="dtitle">{title}</div>}</div>
      {children}
    </m.dialog>
  );
}
