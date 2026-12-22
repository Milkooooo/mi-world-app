import { memo, useEffect } from 'react';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import { BottomNav } from './components/BottomNav';
import { PageStack } from './components/PageStack';
import { PullSync } from './components/PullSync';
import { Settings } from './components/Settings';
import { ToastHost } from './components/Toast';
import { TopBar } from './components/TopBar';
import { APP_VERSION } from './data/config';
import { warmSkins } from './lib/planet';
import { watchText } from './lib/textzoom';
import { applyTheme } from './lib/theme';
import { Ambient } from './motion/Ambient';
import { startFeel } from './motion/feel';
import { startBuzz } from './motion/haptic';
import { applyMotion } from './motion/level';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { ArchivePage } from './pages/ArchivePage';
import { SearchPage } from './pages/SearchPage';
import { SearchPalette } from './components/SearchPalette';
import { PeoplePage } from './pages/PeoplePage';
import { ProjectPage } from './pages/ProjectPage';
import { TimelinePage } from './pages/TimelinePage';
import { WorldsPage } from './pages/WorldsPage';
import { Overview } from './scene/Overview';
import { warmPress } from './scene/press';
import { CardStage } from './views/CardStage';
import { CoverHost } from './views/CoverPicker';
import { EditorHost } from './views/Editor';
import { CastHost, DressHost } from './views/Skills';
import { lab, startFx } from './fx/live';
import { RecordHost } from './views/RecordHost';
import { useMi, type Route } from './store';

/** memo：页面层重排时，没变的页面（同一个路由对象）不用重新渲染 */
const Page = memo(function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'home': return <HomePage />;
    case 'worlds': return <WorldsPage />;
    case 'timeline': return <TimelinePage />;
    case 'people': return <PeoplePage />;
    case 'archive': return <ArchivePage />;
    case 'search': return <SearchPage />;
    case 'project': return <ProjectPage />;
  }
});

export function App() {
  const session = useMi((s) => s.session);
  const theme = useMi((s) => s.theme);
  const motion = useMi((s) => s.motion);
  const settings = useMi((s) => s.settingsOpen);
  const setSettings = useMi((s) => s.setSettingsOpen);
  const away = useMi((s) => !!s.overview);

  useEffect(() => {
    const { theme, readingSize, motion, back, boot } = useMi.getState();
    applyTheme(theme, readingSize);
    applyMotion(motion, false);
    watchText();
    startFeel();
    startBuzz();
    startFx();
    (window as unknown as { __MI_UI__: unknown }).__MI_UI__ = {
      version: APP_VERSION,
      /** 外壳的返回键先问界面：界面自己能退一步就返回 true */
      back: () => back(),
    };
    if (useMi.getState().session) boot();
  }, []);

  const authed = !!session;
  useEffect(() => { if (!authed) return; const t = setTimeout(() => { warmSkins(); setTimeout(warmPress, 1200); if (useMi.getState().fxOn) lab(); }, 2500); return () => clearTimeout(t); }, [authed]);
  useEffect(() => {
    document.documentElement.classList.toggle('mi-auth-state', !authed);
  }, [authed]);

  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion={motion === 'off' ? 'always' : 'user'}>
        {!away && <Ambient theme={theme} motion={motion} />}
        <TopBar onSettings={() => setSettings(true)} />
        <main inert={away}>
          {authed ? <PageStack render={(r) => <Page route={r} />} /> : <section id="authPage" className="page active"><AuthPage /></section>}
        </main>
        {authed && <Overview />}
        {authed && <PullSync />}
        {authed && <BottomNav />}
        {authed && <Settings open={settings} onClose={() => setSettings(false)} />}
        {authed && <SearchPalette />}
        {authed && <RecordHost />}
        {authed && <CardStage />}
        {authed && <CoverHost />}
        {authed && <EditorHost />}
        {authed && <DressHost />}
        {authed && <CastHost />}
        <ToastHost />
      </MotionConfig>
    </LazyMotion>
  );
}
