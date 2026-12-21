import { useEffect, useLayoutEffect, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domMax, m, type Variants } from 'motion/react';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Settings } from './components/Settings';
import { TopBar } from './components/TopBar';
import { APP_VERSION } from './data/config';
import { applyTheme } from './lib/theme';
import { Ambient } from './motion/Ambient';
import { applyMotion, type MotionLevel } from './motion/level';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { Moving } from './pages/Moving';
import { PeoplePage } from './pages/PeoplePage';
import { ProjectPage } from './pages/ProjectPage';
import { TimelinePage } from './pages/TimelinePage';
import { WorldsPage } from './pages/WorldsPage';
import { RouteContext } from './route';
import { RecordHost } from './views/RecordHost';
import { PAGE_ID, currentRoute, takePendingScroll, useMi, type Route } from './store';

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'home': return <HomePage />;
    case 'worlds': return <WorldsPage />;
    case 'timeline': return <TimelinePage />;
    case 'people': return <PeoplePage />;
    case 'archive': return <Moving eyebrow="ARCHIVE" title="档案馆" what="记忆、章节、伏笔、设定、修改记录等 16 个分区。" />;
    case 'search': return <Moving eyebrow="SEARCH" title={route.params?.q ? `搜索：${route.params.q}` : '搜索'} what="全库搜索（17 类资料）正在搬家。" />;
    case 'project': return <ProjectPage />;
  }
}

/** 页面切换：往里走从右边滑进来，返回从左边；柔和模式只淡入淡出 */
const pageVariants = (level: MotionLevel): Variants => level === 'full' ? {
  enter: (dir: number) => ({ opacity: 0, x: 26 * dir, scale: 0.995 }),
  center: { opacity: 1, x: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 36, mass: 0.8 } },
  exit: (dir: number) => ({ opacity: 0, x: -16 * dir, transition: { duration: 0.13, ease: 'easeIn' } }),
} : {
  enter: { opacity: 0 },
  center: { opacity: 1, transition: { duration: 0.18 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};

/** 新页面进场时滚到该在的位置：返回时回到原来看到的地方，往里走从顶部开始 */
function ScrollOnEnter() {
  useLayoutEffect(() => { window.scrollTo({ top: takePendingScroll() }); }, []);
  return null;
}

export function App() {
  const { session, theme, readingSize, motion, boot, go, back, stack, navDir } = useMi();
  const route = useMi(currentRoute);
  const [settings, setSettings] = useState(false);

  useEffect(() => {
    applyTheme(theme, readingSize);
    applyMotion(motion, false);
    (window as unknown as { __MI_UI__: unknown }).__MI_UI__ = {
      version: APP_VERSION,
      /** 外壳的返回键先问界面：界面自己能退一步就返回 true */
      back: () => back(),
    };
    if (useMi.getState().session) boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const authed = !!session;
  useEffect(() => {
    document.documentElement.classList.toggle('mi-auth-state', !authed);
    window.scrollTo({ top: 0 });
  }, [authed]);

  const key = stack.length + ':' + route.page + ':' + (route.params?.id || '');
  const section = (
    <m.section id={PAGE_ID[route.page]} className="page active" key={key} custom={navDir}
      variants={pageVariants(motion)} initial={motion === 'off' ? false : 'enter'} animate="center" exit="exit">
      <ScrollOnEnter />
      <RouteContext.Provider value={route}>
        <ErrorBoundary onReset={() => go('home')}>
          <Page route={route} />
        </ErrorBoundary>
      </RouteContext.Provider>
    </m.section>
  );

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={motion === 'off' ? 'always' : 'user'}>
        <Ambient theme={theme} motion={motion} />
        <TopBar onSettings={() => setSettings(true)} />
        <main>
          {authed ? (
            motion === 'off' ? section : <AnimatePresence mode="wait" initial={false} custom={navDir}>{section}</AnimatePresence>
          ) : (
            <section id="authPage" className="page active"><AuthPage /></section>
          )}
        </main>
        {authed && <BottomNav />}
        {authed && <Settings open={settings} onClose={() => setSettings(false)} />}
        {authed && <RecordHost />}
      </MotionConfig>
    </LazyMotion>
  );
}
