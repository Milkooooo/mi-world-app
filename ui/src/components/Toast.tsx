// 底部轻提示：“存好了”“没存上”。用 popover 放在最顶层，弹层开着也看得见；几秒后自己收起。
import { useEffect, useRef } from 'react';
import { useMi } from '../store';

const MARK = {
  ok: <path d="m6.5 12.5 3.6 3.6 7.6-8.2" />,
  bad: <path d="M12 7v6.2M12 16.6h.01" />,
  info: <path d="M12 11v6M12 7.4h.01" />,
};

export function ToastHost() {
  const toast = useMi((s) => s.toast);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !toast) return;
    const pop = el as HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void };
    // 收起再打开一次：排到刚开的弹层上面去
    try { pop.hidePopover?.(); } catch { /* 本来就没开 */ }
    try { pop.showPopover?.(); } catch { /* 太老的浏览器：就当普通浮层 */ }
    const t = setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => { el.classList.remove('leaving'); try { pop.hidePopover?.(); } catch { /* ignore */ } if (useMi.getState().toast?.id === toast.id) useMi.setState({ toast: null }); }, 200);
    }, toast.tone === 'bad' ? 5200 : 2800);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div ref={ref} className={'toast' + (toast ? ' ' + toast.tone : '')} popover="manual" role="status">
      {toast && (
        <div className="toast-in" key={toast.id}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.4" />{MARK[toast.tone]}</svg>
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
