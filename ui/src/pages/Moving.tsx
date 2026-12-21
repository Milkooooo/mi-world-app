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
        <button className="primary" onClick={() => go('home')}>回书房</button>
      </div>
    </>
  );
}
