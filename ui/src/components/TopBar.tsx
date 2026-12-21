import { useLayoutEffect, useRef } from 'react';
import { useMi } from '../store';
import { Icon } from './Icon';

export function TopBar({ onSettings }: { onSettings: () => void }) {
  const session = useMi((s) => s.session);
  const syncText = useMi((s) => s.syncText);
  const syncing = useMi((s) => s.syncing);
  const theme = useMi((s) => s.theme);
  const setTheme = useMi((s) => s.setTheme);
  const sync = useMi((s) => s.sync);
  const openSearch = useMi((s) => s.setSearchOpen);
  const ref = useRef<HTMLElement>(null);

  // 页面是在顶栏下面滚动的：把顶栏高度告诉页面，内容从顶栏下面开始
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const put = () => document.documentElement.style.setProperty('--top-h', el.offsetHeight + 'px');
    put();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(put) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  return (
    <header className="top" ref={ref}>
      <div className="top-brand">
        <div className="brand">米の世界</div>
        <div className="sub" role="status" aria-live="polite" title={session ? syncText : undefined}>{session ? syncText : '你的私人世界档案馆'}</div>
      </div>
      <div className="top-tools">
        {session && (
          <button className="icon" aria-label="搜索全部档案" onClick={() => openSearch(true)}>
            <Icon name="search" />
          </button>
        )}
        <button className="icon" id="miThemeBtn" aria-label={theme === 'paper' ? '切换到星夜主题' : '切换到云笺主题'} onClick={() => setTheme(theme === 'paper' ? 'night' : 'paper')}>
          <Icon name={theme === 'paper' ? 'moon' : 'sun'} />
        </button>
        {session && (
          <button className={'icon' + (syncing ? ' spinning' : '')} aria-label="同步档案" disabled={syncing} onClick={() => sync(true)}>
            <Icon name="sync" />
          </button>
        )}
        {session && (
          <button className="icon" id="miSettingsBtn" aria-label="设置" onClick={onSettings}>
            <Icon name="settings" />
          </button>
        )}
      </div>
    </header>
  );
}
