// 扩展包：设置里的三个包（文字、小图、原图），和书房里那张“把原图装进手机”的卡片。
import { useEffect, useRef, useState } from 'react';
import { clearPack, complete, mb, onCell, packNow, pausePack, startPack, usePack, type Pack } from '../lib/pack';
import { revisionOf } from '../data/sync';
import type { Archive } from '../data/types';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { useMi } from '../store';
import { Icon } from './Icon';

const HIDE = 'mi_pack_card';
const share = (p: Pack) => (p.bytes ? Math.min(1, p.got / p.bytes) : 0);
const left = (p: Pack) => mb(Math.max(0, p.bytes - p.got));

/** 现在是什么情况，一句话 */
function say(p: Pack): string {
  if (!p.able) return '这台手机存不了，看图时还是现下';
  if (complete(p) && p.run !== 'going') return p.bad ? `装好了 ${p.have} 张，有 ${p.bad} 张云端没给出来` : '都在手机里，断网也能看';
  if (p.run === 'going') return `正在装 ${p.have} / ${p.total} 张 · 还剩\u00a0${left(p)}`;
  if (p.run === 'paused') return `停在 ${p.have} / ${p.total} 张 · 还剩\u00a0${left(p)}`;
  if (p.run === 'wait') return `网断了，连上自己接着下 · ${p.have} / ${p.total} 张`;
  if (p.run === 'cell') return `现在用的是流量，等连上 Wi-Fi 自己下（${left(p)}）`;
  if (p.run === 'full') return `手机空间不够，还差 ${left(p)}，腾点地方再来`;
  return p.have ? `看过的 ${p.have} 张已经存下了，全装还要 ${left(p)}` : '装好以后，大图点开就是清楚的，不用等';
}
/** 该给哪个按钮 */
function Go({ p, big }: { p: Pack; big?: boolean }) {
  if (!p.able || (complete(p) && p.run !== 'going' && !p.bad)) return null;
  const c = big ? 'primary pk-go' : 'pk-go';
  if (p.run === 'going') return <button className="pk-go" onClick={() => { buzz('tap'); pausePack(); }}><Icon name="pause" size={15} />暂停</button>;
  if (p.run === 'cell') return <button className={c} onClick={() => { buzz('tap'); void startPack(true); }}>用流量下</button>;
  return <button className={c} onClick={() => { buzz('tap'); void startPack(); }}><Icon name="down" size={15} />{p.run === 'paused' ? '接着装' : p.run === 'wait' || p.run === 'full' || p.bad ? '再试试' : '装进手机'}</button>;
}
const Bar = ({ k, live }: { k: number; live?: boolean }) => <span className={'pk-bar' + (live ? ' live' : '')} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(k * 100)}><i style={{ ['--k' as string]: k }} /></span>;

const lines = (a: Archive | null) => (a ? Object.values(a).reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 0), 0) : 0);

/** 设置里：三个包摆成一排 */
export function PackShelf() {
  const p = usePack(), a = useMi((s) => s.archive), [sure, setSure] = useState(false);
  const allSmall = p.ready && p.small >= p.total, done = complete(p) && p.run !== 'going';
  useEffect(() => { if (!p.have) setSure(false); }, [p.have]);
  if (!a?.complete) return null;
  return (
    <div className="dsec" id="miPack">
      <h4>扩展包</h4>
      <div className="packs">
        <article className="pk on"><i className="pk-ico"><Icon name="file" size={19} /></i><div><b>文字档案</b><span>{lines(a)} 条 · 数据 {String(revisionOf(a) ?? '—')}</span></div><em>已装</em></article>
        <article className={'pk' + (allSmall ? ' on' : '')}>
          <i className="pk-ico"><Icon name="tiles" size={19} /></i>
          <div><b>小图包</b><span>{!p.able ? '这台手机存不了' : allSmall ? `${p.total} 张 · 卡面、相册都用它` : `自己在后台装 · ${p.small} / ${p.total} 张`}</span>{p.able && !allSmall && <Bar k={p.total ? p.small / p.total : 0} live />}</div>
          {allSmall && p.able && <em>已装</em>}
        </article>
        <article className={'pk' + (done ? ' on' : '')} data-run={p.run}>
          <i className="pk-ico"><Icon name="photo" size={19} /></i>
          <div><b>原图包{p.bytes > 0 && <small>{p.total} 张 · {mb(p.bytes)}</small>}</b><span>{say(p)}</span>{!done && (p.want || p.have > 0) && p.able && <Bar k={share(p)} live={p.run === 'going'} />}</div>
          {done && !p.bad ? <em>已装</em> : p.total > 0 && <Go p={p} />}
        </article>
      </div>
      {p.have > 0 && p.run !== 'going' && (sure
        ? <p className="notice small undo-bar"><span>只清手机里的，云端的一张不动。</span><button className="textbtn" onClick={() => { setSure(false); void clearPack(); }}>清掉</button><button className="textbtn" onClick={() => setSure(false)}>留着</button></p>
        : <button className="textbtn pk-clear" onClick={() => setSure(true)}>清掉手机里的原图，腾出 {mb(p.got)}</button>)}
      <p className="muted small">{p.want ? '以后加了新图，会自己跟着装。' : '装一次就行，以后新加的图会自己跟着装。'}</p>
    </div>
  );
}

/** 书房里：还没装过原图的，提一句；装的时候看得见进度；装好了闪一下就收起来 */
export function PackCard() {
  const p = usePack(), el = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDE) === 'off'; } catch { return false; } });
  const [cheer, setCheer] = useState(false), was = useRef(p.run);
  const ok = complete(p) && p.run !== 'going';
  useEffect(() => {
    const before = was.current;
    was.current = p.run;
    if (before !== 'going' || !ok) return;
    setCheer(true); buzz('done');
    burstAt(el.current?.querySelector('.pk-ico'), { bits: ['star', 'spark', 'dot'], hue: 46, n: 18, power: 220, size: 7, up: 30 });
    const t = setTimeout(() => setCheer(false), 3600);
    return () => clearTimeout(t);
  }, [p.run, ok]);
  const later = () => { setHidden(true); try { localStorage.setItem(HIDE, 'off'); } catch { /* 记不住就下次再问 */ } };
  if (!p.ready || !p.able || p.total < 3 || (!cheer && (ok || (hidden && !p.want) || (p.want && p.run === 'off')))) return null;
  return (
    <div ref={el} className={'banner pack-card' + (cheer ? ' cheer' : p.want ? '' : ' ask')} data-run={p.run}>
      <i className="pk-ico"><Icon name={cheer ? 'tick' : 'pack'} size={21} /></i>
      <div>
        <b>{cheer ? '原图包装好了' : '原图扩展包'}{!cheer && <small>{p.total} 张 · {mb(p.bytes)}</small>}</b>
        <span>{cheer ? `${p.have} 张都在手机里，断网也能看` : say(p)}</span>
        {!cheer && p.want && <Bar k={share(p)} live={p.run === 'going'} />}
      </div>
      {!cheer && !p.want && <button className="pk-x" aria-label="先不装" onClick={() => { buzz('tick'); later(); useMi.getState().notify('想装的时候，去「设置 · 扩展包」里点', 'info'); }}><Icon name="close" size={15} /></button>}
      {!cheer && <Go p={p} big />}
    </div>
  );
}
if (typeof window !== 'undefined') (window as unknown as { __miPack?: unknown }).__miPack = { now: packNow, cell: onCell };
