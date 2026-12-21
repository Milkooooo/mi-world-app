import { Component } from 'react';

type Shell = { setChannel?: (ch: 'stable' | 'beta') => Promise<boolean> };

/** 整个界面出错时的最后一道兜底：不白屏，给“重新打开”和“切回旧界面”两个按钮。 */
export class RootBoundary extends Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[mi-ui] fatal', error); }
  render() {
    if (!this.state.error) return this.props.children;
    const shell = (window as unknown as { __MI_SHELL__?: Shell }).__MI_SHELL__;
    return (
      <div className="authwrap" id="miFatal">
        <div className="panel auth">
          <div className="eyebrow">米の世界</div>
          <h1>界面出了点问题</h1>
          <p className="lead">资料都在，没有丢。可以先重新打开试试{shell?.setChannel ? '，或者切回旧界面继续用' : ''}。</p>
          <p className="muted small">{this.state.error.message}</p>
          <div className="row">
            <button className="primary" onClick={() => location.reload()}>重新打开</button>
            {shell?.setChannel && <button onClick={() => shell.setChannel?.('stable')}>切回旧界面</button>}
          </div>
        </div>
      </div>
    );
  }
}
