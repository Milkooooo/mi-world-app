import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { useMi } from '../store';
import { Icon } from './Icon';

export function TopBar({ onSettings }: { onSettings: () => void }) {
  const session = useMi((s) => s.session);
  const syncText = useMi((s) => s.syncText);
  const theme = useMi((s) => s.theme);
  const setTheme = useMi((s) => s.setTheme);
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
        <button className="icon" id="miThemeBtn" aria-label={theme === 'paper' ? '切换到星夜主题' : '切换到云笺主题'} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); buzz('tap'); setTheme(theme === 'paper' ? 'night' : 'paper', { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}>
          <span key={theme} className="theme-mark"><Icon name={theme === 'paper' ? 'moon' : 'sun'} /></span>
        </button>
        {session && <SyncButton />}
        {session && (
          <button className="icon" id="miSettingsBtn" aria-label="设置" onClick={onSettings}>
            <Icon name="settings" />
          </button>
        )}
      </div>
    </header>
  );
}

/** 同步按钮：转圈 → 画一个圈收住 → 打勾（没成就摇摇头），过一会儿变回原样 */
function SyncButton() {
  const syncing = useMi((s) => s.syncing), end = useMi((s) => s.syncEnd), sync = useMi((s) => s.sync);
  const [mark, setMark] = useState<'ok' | 'bad' | ''>('');
  const asked = useRef(false), el = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!end) return;
    setMark(end.ok ? 'ok' : 'bad');
    // 自己点的才放小星星、才震；后台悄悄同步的只打个勾
    if (asked.current) { buzz(end.ok ? 'done' : 'nope'); if (end.ok) burstAt(el.current, { bits: ['spark', 'dot', 'star'], hue: 150, sat: 46, n: 12, power: 150, size: 5, up: 10 }); }
    asked.current = false;
    const t = setTimeout(() => setMark(''), end.ok ? 1700 : 2400);
    return () => clearTimeout(t);
  }, [end]);
  return (
    <button ref={el} className={'icon' + (syncing ? ' spinning' : mark ? ' mark-' + mark : '')} aria-label="同步档案" disabled={syncing} onClick={() => { asked.current = true; buzz('tick'); void sync(true); }}>
      {!syncing && mark
        ? <svg className="sync-mark" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" pathLength={1} /><path pathLength={1} d={mark === 'ok' ? 'm7.8 12.4 2.9 2.9 5.6-6.2' : 'M12 7.3v5.4M12 16.3v.01'} /></svg>
        : <Icon name="sync" />}
    </button>
  );
}
