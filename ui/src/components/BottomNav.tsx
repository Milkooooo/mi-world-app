import { currentRoute, PAGE_ID, useMi, type PageName } from '../store';
import { Icon } from './Icon';

const TABS: { page: PageName; icon: string; label: string }[] = [
  { page: 'home', icon: 'home', label: '书房' },
  { page: 'worlds', icon: 'world', label: '世界' },
  { page: 'timeline', icon: 'timeline', label: '时间线' },
  { page: 'people', icon: 'people', label: '人物' },
  { page: 'archive', icon: 'archive', label: '档案馆' },
];

/** 底部导航。高亮的小胶囊用 CSS 位移滑过去（显卡合成，页面再忙也跟手）。 */
export function BottomNav() {
  const go = useMi((s) => s.go);
  const page = useMi((s) => currentRoute(s).page);
  // 搜索、项目主页不在底栏里：胶囊停在上一个栏目上，但变淡
  const stack = useMi((s) => s.stack);
  const lit = [...stack].reverse().find((r) => TABS.some((t) => t.page === r.page))?.page || 'home';
  const i = TABS.findIndex((t) => t.page === lit);
  const exact = page === lit;
  return (
    <nav className="bottom" aria-label="主导航" style={{ ['--tab' as string]: i }}>
      <span className={'nav-pill' + (exact ? '' : ' faint')} aria-hidden="true" />
      {TABS.map((t) => (
        <button
          key={t.page}
          className={'nav' + (page === t.page ? ' active' : '')}
          data-go={PAGE_ID[t.page]}
          aria-current={page === t.page ? 'page' : undefined}
          onClick={() => go(t.page, undefined, { root: true })}
        >
          <span className="nav-icon"><Icon name={t.icon} size={22} /></span>
          <b>{t.label}</b>
        </button>
      ))}
    </nav>
  );
}
