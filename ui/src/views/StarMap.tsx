// 星图：人物关系网 / 世界线网。
// 画面和手势在 starmap/engine（Konva），这里管外面这一圈：右上角按钮、信息卡、下面的阵营和关系种类、全屏。
// 单指拖动、双指或双击放大；点星看关系，点线看两个人之间的全部关系，点阵营名飞过去。读屏和测试用最底下那份隐藏的列表。
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { CATS, CAT_ORDER, type Cat, type Graph } from '../lib/graph';
import { useMi } from '../store';
import { Empty } from './lists';
import { StarCard } from './starmap/Card';
import { createStarMap, prepareStarMap, type Focus, type StarMapHandle } from './starmap/engine';

const canFull = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

/** 提前把星图排好：进项目页后趁空闲算，等点开时直接开场 */
export function warmStarMap(graph: Graph) {
  if (!graph.nodes.length) return;
  const w = Math.min(innerWidth, 980) - 30, h = Math.max(380, Math.min(innerHeight * 0.66, 580)); // 和样式里的画框大小一致
  void prepareStarMap(graph, w, h);
}

export function StarMap({ graph, kind, empty }: { graph: Graph; kind: string; empty: string }) {
  const slot = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const map = useRef<StarMapHandle | null>(null);
  const a = useMi((s) => s.archive);
  const motion = useMi((s) => s.motion);
  const openRecord = useMi((s) => s.openRecord);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [only, setOnly] = useState<Cat | null>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el || !graph.nodes.length) return;
    setFocus(null); setOnly(null);
    // 排布是一小片一小片算的（进项目页时多半已经提前算好），算完再开场，点开那一下不卡
    let h: StarMapHandle | null = null, gone = false;
    const t = setTimeout(async () => {
      await prepareStarMap(graph, el.clientWidth, el.clientHeight);
      if (gone) return;
      h = map.current = createStarMap(el, graph, setFocus);
      (el as unknown as { __map?: StarMapHandle }).__map = h; // 给测试看画了什么
    }, 30);
    return () => { gone = true; clearTimeout(t); h?.destroy(); map.current = null; };
  }, [graph, motion]);

  // 信息卡有多高，镜头就把主角往上让多少
  useLayoutEffect(() => { map.current?.focus(focus, focus ? (card.current?.offsetHeight || 0) + 8 : 0); }, [focus, full]);
  useEffect(() => { map.current?.filter(only); }, [only]);

  // 全屏：放进浏览器的“顶层”，不搬动画布（搬了要重画）。人物档案的弹层后开，会盖在它上面
  useLayoutEffect(() => {
    const el = root.current, box = slot.current;
    if (!full || !el || !box) return;
    box.style.minHeight = box.offsetHeight + 'px';
    el.setAttribute('popover', 'manual');
    el.showPopover();
    return () => { if (el.isConnected) el.hidePopover(); el.removeAttribute('popover'); box.style.minHeight = ''; };
  }, [full]);

  const close = useCallback(() => setFocus(null), []);
  if (!graph.nodes.length) return <Empty kind={kind === '人物关系' ? 'people' : 'worlds'}>{empty}</Empty>;

  const cats = CAT_ORDER.map((c) => ({ c, n: graph.edges.filter((e) => e.cat === c).length })).filter((x) => x.n);
  const camps = graph.groups.filter((g) => g.label);
  return (
    <div className="starmap-slot" ref={slot}>
      <div className={'starmap' + (full ? ' full' : '')} ref={root}>
        <div className="starmap-frame">
          <div ref={host} className="starmap-canvas" role="img" aria-label={`${kind}星图：${graph.nodes.length} 颗星，${graph.edges.length} 条连线`} />
          <div className="starmap-count" aria-hidden="true"><b>{graph.nodes.length}</b> 颗星 <b>{graph.edges.length}</b> 条线</div>
          <div className="starmap-tools">
            <button className="icon" aria-label="放大星图" onClick={() => map.current?.zoom(1.6)}><span className="zoom-sign" aria-hidden="true">+</span></button>
            <button className="icon" aria-label="缩小星图" onClick={() => map.current?.zoom(1 / 1.6)}><span className="zoom-sign" aria-hidden="true">−</span></button>
            <button className="icon" aria-label="星图复位" onClick={() => { setOnly(null); if (focus) setFocus(null); else map.current?.reset(); }}><Icon name="orbit" size={18} /></button>
            {canFull && (full
              ? <button className="icon" aria-label="关闭" title="退出全屏" onClick={() => setFull(false)}><Icon name="shrink" size={18} /></button>
              : <button className="icon" aria-label="全屏看星图" onClick={() => setFull(true)}><Icon name="expand" size={18} /></button>)}
          </div>
          {focus && <StarCard ref={card} graph={graph} a={a} focus={focus} onFocus={setFocus} onClose={close} />}
        </div>
        <div className="starmap-keys">
          {camps.length > 0 && (
            <div className="sm-row" role="group" aria-label={graph.mode === 'people' ? '阵营' : '世界线种类'}>
              {camps.map((g) => {
                const on = focus?.type === 'group' && focus.key === g.key;
                return <button key={g.key} className={'sm-key' + (on ? ' on' : '')} aria-pressed={on} style={{ ['--h' as string]: g.hue, ['--s' as string]: g.sat + '%' }} onClick={() => setFocus(on ? null : { type: 'group', key: g.key })}><i className="dot" aria-hidden="true" />{g.label}<small>{g.ids.length}</small></button>;
              })}
            </div>
          )}
          {cats.length > 0 && (
            <div className="sm-row" role="group" aria-label="连线种类">
              {cats.map(({ c, n }) => <button key={c} className={'sm-key' + (only === c ? ' on' : '')} aria-pressed={only === c} style={{ ['--h' as string]: CATS[c].hue, ['--s' as string]: CATS[c].sat + '%' }} onClick={() => setOnly(only === c ? null : c)}><i className="line" aria-hidden="true" />{CATS[c].label}<small>{n}</small></button>)}
            </div>
          )}
          {!full && <p className="muted small starmap-hint">星星、连线、{graph.mode === 'people' ? '阵营名' : '种类'}都能点；双指或双击放大</p>}
        </div>
      </div>
      <ul className="sr-only" aria-label={`${kind}星图里的星`}>
        {graph.nodes.map((n) => <li key={n.id}><button data-star={n.id} onClick={() => openRecord(n.table, n.id)}>{n.label}</button></li>)}
      </ul>
    </div>
  );
}
