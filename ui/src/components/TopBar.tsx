import { useMi } from '../store';
import { Icon } from './Icon';

export function TopBar({ onSettings }: { onSettings: () => void }) {
  const { session, syncText, syncing, theme, setTheme, sync, go } = useMi();
  return (
    <header className="top">
      <div className="top-brand">
        <div className="brand">米の世界</div>
        <div className="sub" role="status" aria-live="polite">{session ? syncText : '你的私人世界档案馆'}</div>
      </div>
      <div className="top-tools">
        {session && (
          <button className="icon" aria-label="搜索全部档案" onClick={() => go('search')}>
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
