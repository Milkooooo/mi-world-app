// 原生 <dialog> 弹层。关闭按钮带 .close，外壳的安卓返回键会先点它。
// 手机上是从底部滑出的面板：按住顶部的小横条往下拖就能收起（motion 拖拽）；关闭时先滑下去再真正关掉。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, m, useDragControls, useMotionValue, type PanInfo } from 'motion/react';
import { markBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { closeModal, openModal } from '../motion/modals';

type Props = { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean; closeLabel?: string; closeText?: string; head?: React.ReactNode; className?: string };

const CLOSE_MS = 190;

export function Dialog({ open, onClose, title, children, wide, closeLabel = '关闭', closeText = '×', head, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const y = useMotionValue(0);
  const drag = useDragControls();
  const dragged = useRef(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      dragged.current = false;
      y.set(0);
      setClosing(false);
      if (!d.open) { markBusy(450); openModal(d); }
      return;
    }
    if (!d.open) return;
    if (dragged.current || motionLevel() === 'off') { closeModal(d); y.set(0); return; }
    setClosing(true);
    const t = setTimeout(() => { closeModal(d); setClosing(false); y.set(0); }, CLOSE_MS);
    return () => clearTimeout(t);
  }, [open, y]);

  useLayoutEffect(() => { const d = ref.current; return () => { if (d) closeModal(d); }; }, []);

  function onDragEnd(_: unknown, info: PanInfo) {
    const h = ref.current?.offsetHeight || 400;
    if (info.offset.y > Math.min(140, h * 0.28) || info.velocity.y > 700) {
      dragged.current = true;
      animate(y, h + 40, { duration: 0.18, ease: 'easeIn' }).then(onClose);
    }
  }

  const startDrag = (e: React.PointerEvent) => {
    if (motionLevel() === 'off' || (e.target as HTMLElement).closest('button, input, select, a')) return;
    drag.start(e);
  };

  return (
    <m.dialog ref={ref} className={[wide ? 'wide' : '', className || '', closing ? 'closing' : ''].join(' ').trim() || undefined} aria-label={title}
      style={{ y }} drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.85 }} dragMomentum={false}
      onDragEnd={onDragEnd}
      onCancel={(e) => { if (e.target !== e.currentTarget) return; /* 里面选文件点了取消，不是要关面板 */ e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="grab" aria-hidden="true" onPointerDown={startDrag}><span /></div>
      <button type="button" className={'close' + (closeText === '‹' ? ' back' : '')} aria-label={closeLabel} onClick={onClose}>{closeText}</button>
      <div className="dhead" onPointerDown={startDrag}>{head ?? <div className="dtitle">{title}</div>}</div>
      {children}
    </m.dialog>
  );
}
