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
import { PAGE_ID, currentRoute, useMi, type Route } from './store';

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'home': return <HomePage />;
    case 'worlds': return <Moving eyebrow="WORLDLINES" title="世界" what="世界线地图、正史与 IF 的分支关系会先搬过来。" />;
    case 'timeline': return <Moving eyebrow="TIMELINE" title="时间线" what="按世界线分组的时间节点、筛选与详情。" />;
    case 'people': return <Moving eyebrow="CHARACTERS" title="人物" what="人物卡、参考图、关系与当前状态。" />;
    case 'archive': return <Moving eyebrow="ARCHIVE" title="档案馆" what="记忆、章节、伏笔、设定、修改记录等 16 个分区。" />;
    case 'search': return <Moving eyebrow="SEARCH" title={route.params?.q ? `搜索：${route.params.q}` : '搜索'} what="全库搜索（17 类资料）正在搬家。" />;
    case 'project': return <Moving eyebrow="WORLD STUDIO" title="项目" what="项目总览、时间线、人物、CP、世界线、单元、伏笔和资料柜。" />;
  }
}

export function App() {
  const { session, theme, readingSize, boot, go, back } = useMi();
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
          <section id={PAGE_ID[route.page]} className="page active" key={route.page + JSON.stringify(route.params || {})}>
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
    </>
  );
}
