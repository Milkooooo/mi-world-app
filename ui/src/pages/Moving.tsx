// 还没搬进新界面的页面：说清楚在搬，并给出现成可用的入口。
import { useMi } from '../store';

export function Moving({ title, eyebrow, what }: { title: string; eyebrow: string; what: string }) {
  const go = useMi((s) => s.go);
  return (
    <>
      <div className="head">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="panel moving">
        <div className="hero-star" aria-hidden="true">✧</div>
        <p><b>这一页正在搬进新界面。</b></p>
        <p className="muted">{what}</p>
        {(window as unknown as { __MI_SHELL__?: { setChannel?: unknown } }).__MI_SHELL__?.setChannel ? (
          <p className="muted small">现在要用这一页的话，可以在右上角「设置 → 界面版本」切回旧界面。</p>
        ) : null}
        <button className="primary" onClick={() => go('home')}>回书房</button>
      </div>
    </>
  );
}
