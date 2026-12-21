import { useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Settings } from './components/Settings';
import { TopBar } from './components/TopBar';
import { APP_VERSION } from './data/config';
import { applyTheme } from './lib/theme';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { Moving } from './pages/Moving';
import { PeoplePage } from './pages/PeoplePage';
import { ProjectPage } from './pages/ProjectPage';
import { TimelinePage } from './pages/TimelinePage';
import { WorldsPage } from './pages/WorldsPage';
import { RecordHost } from './views/RecordHost';
import { PAGE_ID, currentRoute, useMi, type Route } from './store';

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

export function App() {
  const { session, theme, readingSize, boot, go, back, stack } = useMi();
  const route = useMi(currentRoute);
  const [settings, setSettings] = useState(false);

  useEffect(() => {
    applyTheme(theme, readingSize);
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

  return (
    <>
      <TopBar onSettings={() => setSettings(true)} />
      <main>
        {authed ? (
          <section id={PAGE_ID[route.page]} className="page active" key={stack.length + ':' + route.page + ':' + (route.params?.id || '')}>
            <ErrorBoundary onReset={() => go('home')}>
              <Page route={route} />
            </ErrorBoundary>
          </section>
        ) : (
          <section id="authPage" className="page active"><AuthPage /></section>
        )}
      </main>
      {authed && <BottomNav />}
      {authed && <Settings open={settings} onClose={() => setSettings(false)} />}
      {authed && <RecordHost />}
    </>
  );
}
