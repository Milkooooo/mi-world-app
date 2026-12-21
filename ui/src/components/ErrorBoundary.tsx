import { Component } from 'react';

type Props = { children: React.ReactNode; onReset: () => void; resetLabel?: string };

/** 某一页渲染出错时只拦住这一页，给一个回书房的按钮，不让整个界面白屏。 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[mi-ui]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="panel moving">
        <p><b>{this.props.resetLabel ? '这份档案没能显示出来。' : '这一页没能打开。'}</b></p>
        <p className="muted small">{this.state.error.message}</p>
        <button className="primary" onClick={() => { this.setState({ error: null }); this.props.onReset(); }}>{this.props.resetLabel || '回书房'}</button>
      </div>
    );
  }
}
