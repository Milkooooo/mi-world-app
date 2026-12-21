import { m } from 'motion/react';
import { PAGE_ID, currentRoute, useMi, type PageName } from '../store';
import { Icon } from './Icon';

const TABS: { page: PageName; icon: string; label: string }[] = [
  { page: 'home', icon: 'home', label: '书房' },
  { page: 'worlds', icon: 'world', label: '世界' },
  { page: 'timeline', icon: 'timeline', label: '时间线' },
  { page: 'people', icon: 'people', label: '人物' },
  { page: 'archive', icon: 'archive', label: '档案馆' },
];

export function BottomNav() {
  const go = useMi((s) => s.go);
  const route = useMi(currentRoute);
  return (
    <nav className="bottom" aria-label="主导航">
      {TABS.map((t) => (
        <button
          key={t.page}
          className={'nav' + (route.page === t.page ? ' active' : '')}
          data-go={PAGE_ID[t.page]}
          aria-current={route.page === t.page ? 'page' : undefined}
          onClick={() => go(t.page, undefined, { root: true })}
        >
          {route.page === t.page && <m.span className="nav-pill" layoutId="nav-pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} aria-hidden="true" />}
          <m.span className="nav-icon" animate={route.page === t.page ? { y: -1, scale: 1.08 } : { y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 30 }}>
            <Icon name={t.icon} size={22} />
          </m.span>
          <b>{t.label}</b>
        </button>
      ))}
    </nav>
  );
}
