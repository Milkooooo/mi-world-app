import { currentRoute, PAGE_ID, useMi, type PageName } from '../store';
import { motionLevel } from '../motion/level';
import { Icon } from './Icon';

const TABS: { page: PageName; icon: string; label: string }[] = [
  { page: 'home', icon: 'home', label: '书房' },
  { page: 'worlds', icon: 'world', label: '世界' },
  { page: 'timeline', icon: 'timeline', label: '时间线' },
  { page: 'people', icon: 'people', label: '人物' },
  { page: 'archive', icon: 'archive', label: '档案馆' },
];

/** 已经在这一页了再点一下：滑回最顶上 */
const backToTop = () => document.querySelector('.page.active')?.scrollTo({ top: 0, behavior: motionLevel() === 'off' ? 'auto' : 'smooth' });

/** 底部导航。高亮的小胶囊用 CSS 位移滑过去（显卡合成，页面再忙也跟手）。 */
export function BottomNav() {
  const go = useMi((s) => s.go);
  const page = useMi((s) => currentRoute(s).page);
  // 搜索、项目主页不在底栏里：胶囊停在上一个栏目上，但变淡
  const stack = useMi((s) => s.stack);
  const lit = [...stack].reverse().find((r) => TABS.some((t) => t.page === r.page))?.page || 'home';
  // 纵览模式里，底栏换的是场景，不是页面
  const view = useMi((s) => s.overview), openOverview = useMi((s) => s.openOverview);
  const now = view?.kind || page;
  const i = TABS.findIndex((t) => t.page === (view?.kind || lit));
  const exact = !!view || page === lit;
  return (
    <nav className="bottom" aria-label="主导航" style={{ ['--tab' as string]: i }}>
      <span className={'nav-pill' + (exact ? '' : ' faint')} aria-hidden="true" />
      {TABS.map((t) => (
        <button
          key={t.page}
          className={'nav' + (now === t.page ? ' active' : '')}
          data-go={PAGE_ID[t.page]}
          aria-current={now === t.page ? 'page' : undefined}
          onClick={() => { if (!view && page === t.page) backToTop(); else if (!view) go(t.page, undefined, { root: true }); else if (view.kind !== t.page) openOverview({ kind: t.page as NonNullable<typeof view>['kind'], pid: view.pid }); }}
        >
          <span className="nav-icon"><Icon name={t.icon} size={22} /></span>
          <b>{t.label}</b>
        </button>
      ))}
    </nav>
  );
}
