// 底部轻提示：“存好了”“没存上”。用 popover 放在最顶层，弹层开着也看得见、摸得着（见 motion/modals）。
// 连着来几条就往上叠（最多三条）；不想看了，点一下或者往旁边一划就走，手指按着的时候不会自己收起。
import { memo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { animate, AnimatePresence, m, useMotionValue, type PanInfo } from 'motion/react';
import { raiseToasts, toastSeat } from '../motion/modals';
import { useMi, type Toast } from '../store';

const MARK = {
  ok: <path d="m6.5 12.5 3.6 3.6 7.6-8.2" />,
  bad: <path d="M12 7v6.2M12 16.6h.01" />,
  info: <path d="M12 11v6M12 7.4h.01" />,
};

export function ToastHost() {
  const toasts = useMi((s) => s.toasts);
  const newest = toasts[toasts.length - 1]?.id;
  useEffect(() => { if (newest) raiseToasts(); }, [newest]);
  return createPortal(
    <AnimatePresence mode="popLayout" onExitComplete={() => { if (!useMi.getState().toasts.length) raiseToasts(); }}>
      {toasts.map((t) => <One key={t.id} t={t} />)}
    </AnimatePresence>,
    toastSeat(),
  );
}

const One = memo(function One({ t, ref }: { t: Toast; ref?: React.Ref<HTMLDivElement> }) {
  const drop = useMi((s) => s.dropToast), x = useMotionValue(0), from = useRef(toastSeat().classList.contains('up') ? -20 : 20);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const arm = () => { clearTimeout(timer.current); timer.current = setTimeout(() => drop(t.id), t.tone === 'bad' ? 5200 : 2800); };
  useEffect(() => { arm(); return () => clearTimeout(timer.current); }, []);
  const end = (_: unknown, i: PanInfo) => {
    const far = Math.abs(i.offset.x) > 72 || Math.abs(i.velocity.x) > 480;
    if (!far) { animate(x, 0, { type: 'spring', stiffness: 420, damping: 30 }); arm(); return; }
    void animate(x, Math.sign(i.offset.x || i.velocity.x) * innerWidth, { duration: 0.2, ease: 'easeIn' }).then(() => drop(t.id));
  };
  return (
    <m.div ref={ref} layout="position" className={'toast-in ' + t.tone} style={{ x }}
      initial={{ opacity: 0, y: from.current, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.16 } }} transition={{ type: 'spring', stiffness: 460, damping: 30 }}
      drag="x" dragMomentum={false} onPointerDown={() => clearTimeout(timer.current)} onPointerUp={arm} onPointerCancel={arm} onDragStart={() => clearTimeout(timer.current)} onDragEnd={end} onTap={() => drop(t.id)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.4" />{MARK[t.tone]}</svg>
      <span>{t.text}</span>
    </m.div>
  );
});
