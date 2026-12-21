import { useState } from 'react';
import { lastEmail, lastName } from '../data/session';
import { useMi } from '../store';
import { Sigil, SplitTitle } from '../motion/anime';

export function AuthPage() {
  const login = useMi((s) => s.login);
  const [email, setEmail] = useState(lastEmail.get());
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('登录后会自动同步。');
  const name = lastName.get();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) return setMsg('请填写完整邮箱，例如 name@qq.com');
    if (!password) return setMsg('请填写密码');
    setBusy(true);
    setMsg('正在登录……');
    try {
      await login(email, password);
    } catch (err) {
      setMsg('登录没成功：' + ((err as Error).message || err));
      setBusy(false);
    }
  }

  return (
    <div className="authwrap">
      <form className="panel auth" onSubmit={submit}>
        <Sigil className="auth-sigil" />
        <div className="eyebrow">私人世界档案馆</div>
        <SplitTitle text={name ? `回来啦，${name}。` : '欢迎回来。'} delay={500} />
        <p className="lead">那些人，那些故事，都在这里等你。</p>
        <label>
          邮箱
          <input type="email" autoComplete="email" placeholder="完整邮箱，例如 name@qq.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          密码
          <input type="password" autoComplete="current-password" placeholder="你的密码" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="primary wide" type="submit" disabled={busy}>{busy ? '正在打开书房…' : '登录米の世界'}</button>
        <div className="notice" role="alert">{msg}</div>
      </form>
    </div>
  );
}
