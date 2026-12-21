// 原生 <dialog> 弹层。关闭按钮带 .close，外壳的安卓返回键会先点它。
import { useEffect, useRef } from 'react';

type Props = { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean; closeLabel?: string; closeText?: string; head?: React.ReactNode; className?: string };

export function Dialog({ open, onClose, title, children, wide, closeLabel = '关闭', closeText = '×', head, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={[wide ? 'wide' : '', className || ''].join(' ').trim() || undefined} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className={'close' + (closeText === '‹' ? ' back' : '')} aria-label={closeLabel} onClick={onClose}>{closeText}</button>
      {head ?? <div className="dtitle">{title}</div>}
      {children}
    </dialog>
  );
}
