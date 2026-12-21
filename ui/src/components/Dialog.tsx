// 原生 <dialog> 弹层。关闭按钮带 .close，外壳的安卓返回键会先点它。
import { useEffect, useRef } from 'react';

type Props = { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean };

export function Dialog({ open, onClose, title, children, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={wide ? 'wide' : undefined} aria-label={title} onClose={() => open && onClose()}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className="close" aria-label="关闭" onClick={onClose}>×</button>
      <div className="dtitle">{title}</div>
      {children}
    </dialog>
  );
}
