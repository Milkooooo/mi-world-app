// 星图（Konva）：人物关系网 / 世界线网。单指拖动、双指缩放、点一颗星看它连着谁，再点「打开档案」。
// 星星从中心炸开飞到各自的位置；完整动效下会轻轻呼吸。读屏和测试用下面那份隐藏的列表。
import { useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva/lib/Core';
import { Circle } from 'konva/lib/shapes/Circle';
import { Line } from 'konva/lib/shapes/Line';
import { Text } from 'konva/lib/shapes/Text';
import { Easings, Tween } from 'konva/lib/Tween';
import { Icon } from '../components/Icon';
import { layout, type GEdge, type GNode, type Graph } from '../lib/graph';
import { isBusy } from '../motion/busy';
import { motionLevel } from '../motion/level';
import { useMi } from '../store';

type Picked = { node: GNode; links: { edge: GEdge; other: GNode }[] };

const cssVar = (name: string, fb: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;

export function StarMap({ graph, kind, empty }: { graph: Graph; kind: string; empty: string }) {
  const host = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const fitRef = useRef<() => void>(() => {});
  const selectRef = useRef<(id: string | null) => void>(() => {});
  const theme = useMi((s) => s.theme);
  const motion = useMi((s) => s.motion);
  const openRecord = useMi((s) => s.openRecord);
  const [picked, setPicked] = useState<Picked | null>(null);
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);

  useEffect(() => {
    const el = host.current;
    if (!el || !graph.nodes.length) return;
    const W = el.clientWidth || 360;
    const H = el.clientHeight || 420;
    const night = theme === 'night';
    const ink = cssVar('--t', '#34313c');
    const accent = cssVar('--a', '#79668e');
    const rose = cssVar('--b', '#ad657d');
    const live = motionLevel() === 'full';
    const animated = motionLevel() !== 'off';

    const stage = new Konva.Stage({ container: el, width: W, height: H, draggable: true });
    stageRef.current = stage;
    (el as unknown as { __stage?: Konva.Stage }).__stage = stage; // 方便测试里检查画了什么
    const edgeLayer = new Konva.Layer({ listening: false });
    const starLayer = new Konva.Layer();
    stage.add(edgeLayer, starLayer);

    const pos = layout(graph, Math.min(W, H) * 1.6);
    const maxW = Math.max(1, ...graph.nodes.map((n) => n.weight));
    const small = graph.nodes.length > 40;
    const radius = (n: GNode) => (n.core ? 12 : (small ? 4 : 5.5) + Math.sqrt(n.weight / maxW) * (small ? 6 : 8));
    const color = (n: GNode, l = night ? 68 : 56) => `hsl(${n.hue} ${night ? 55 : 42}% ${l}%)`;
    const showLabelsAll = graph.nodes.length <= 24;
    const topIds = new Set([...graph.nodes].sort((x, y) => y.weight - x.weight).slice(0, 14).map((n) => n.id));

    const lines = graph.edges.map((e) => {
      const line = new Line({ points: [0, 0, 0, 0], stroke: e.strong ? rose : accent, strokeWidth: e.strong ? 1.8 : 1.2, opacity: e.strong ? 0.7 : 0.45, lineCap: 'round', dash: e.table === 'world_links' ? [4, 4] : undefined, perfectDrawEnabled: false });
      edgeLayer.add(line);
      return { e, line };
    });

    const stars = graph.nodes.map((n) => {
      const g = new Konva.Group({ name: 'star' });
      const r = radius(n);
      // 不用画布阴影（shadowBlur 每帧都要重新模糊，最费力）：用两圈半透明的光晕代替
      const halo = new Circle({ radius: r * 3, fill: color(n), opacity: night ? 0.06 : 0.04, listening: false, perfectDrawEnabled: false });
      const glow = new Circle({ radius: r * 1.9, fill: color(n), opacity: night ? 0.16 : 0.12, listening: false, perfectDrawEnabled: false });
      const core = new Circle({ radius: r, fill: color(n), stroke: night ? '#fff' : '#fffcf8', strokeWidth: n.core ? 2.4 : 1.4, perfectDrawEnabled: false, hitStrokeWidth: 12 });
      const label = new Text({ text: n.label.length > 9 ? n.label.slice(0, 8) + '…' : n.label, fontSize: 12, fontStyle: n.weight >= maxW * 0.5 || n.core ? 'bold' : 'normal', fill: ink, y: r + 6, align: 'center', listening: false, perfectDrawEnabled: false });
      label.offsetX(label.width() / 2);
      g.add(halo, glow, core, label);
      g.on('click tap', (ev) => { ev.cancelBubble = true; selectRef.current(n.id); });
      g.on('mouseenter', () => { stage.container().style.cursor = 'pointer'; });
      g.on('mouseleave', () => { stage.container().style.cursor = ''; });
      starLayer.add(g);
      return { n, g, glow, label, p: pos.get(n.id)!, phase: (n.hue / 360) * Math.PI * 2 };
    });
    const starOf = new Map(stars.map((st) => [st.n.id, st]));

    // 视图：缩放只拉开星星之间的距离，星星和字的大小不变（人少的时候不会缩成小点）
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [, p] of pos) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const pad = 54;
    // 星少的时候不要撑满画框（三颗星被拉到对角很难看），按人数决定占画框多大
    const fill = Math.min(1, 0.42 + graph.nodes.length / 40);
    const fitZs = Math.min(3, Math.max(0.05, fill * Math.min((W - pad * 2) / Math.max(1, maxX - minX), (H - pad * 2) / Math.max(1, maxY - minY))));
    let zs = fitZs;
    let intro = animated ? 0 : 1; // 开场：0 = 全挤在中心，1 = 各就各位
    const ease = (t: number) => 1 - Math.pow(1 - t, 4);

    const place = () => {
      const k = ease(intro);
      for (const st of stars) st.g.position({ x: (cx + (st.p.x - cx) * k) * zs, y: (cy + (st.p.y - cy) * k) * zs });
      for (const { e, line } of lines) {
        const a = starOf.get(e.a)!.g, b = starOf.get(e.b)!.g;
        line.points([a.x(), a.y(), b.x(), b.y()]);
      }
      edgeLayer.batchDraw();
      starLayer.batchDraw();
    };

    let selected: string | null = null;
    let labelsOn = !animated; // 开场飞散时先不画名字（每帧排几十个字很费），落定后再淡入
    const updateLabels = () => {
      const near = selected ? new Set(graph.edges.filter((e) => e.a === selected || e.b === selected).flatMap((e) => [e.a, e.b])) : null;
      const zoomed = zs > fitZs * 1.5;
      for (const st of stars) st.label.visible(labelsOn && (showLabelsAll || zoomed || topIds.has(st.n.id) || !!near?.has(st.n.id)));
    };

    // 小补间：在 ms 毫秒里把 0→1 交给 step
    let running: number[] = [];
    const tween = (ms: number, step: (t: number) => void) => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        step(t);
        if (t < 1) running.push(requestAnimationFrame(tick));
      };
      running.push(requestAnimationFrame(tick));
    };

    const fit = (smooth: boolean) => {
      const to = { zs: fitZs, x: W / 2 - cx * fitZs, y: H / 2 - cy * fitZs };
      if (!smooth || !animated) { zs = to.zs; stage.position({ x: to.x, y: to.y }); place(); updateLabels(); return; }
      const from = { zs, x: stage.x(), y: stage.y() };
      tween(420, (t) => {
        const k = 1 - Math.pow(1 - t, 3);
        zs = from.zs + (to.zs - from.zs) * k;
        stage.position({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
        place();
        if (t === 1) updateLabels();
      });
    };
    fitRef.current = () => fit(true);

    selectRef.current = (id) => {
      selected = id;
      const near = id ? new Set(graph.edges.filter((e) => e.a === id || e.b === id).flatMap((e) => [e.a, e.b])) : null;
      for (const st of stars) {
        const on = !near || near.has(st.n.id) || st.n.id === id;
        st.g.opacity(on ? 1 : 0.16);
        const s = st.n.id === id ? 1.35 : 1;
        if (st.g.scaleX() === s) continue; // 只动大小真的变了的那一两颗
        if (animated) new Tween({ node: st.g, duration: 0.25, scaleX: s, scaleY: s, easing: Easings.BackEaseOut }).play();
        else st.g.scale({ x: s, y: s });
      }
      for (const { e, line } of lines) line.opacity(!id ? (e.strong ? 0.7 : 0.45) : e.a === id || e.b === id ? 0.95 : 0.05);
      updateLabels();
      edgeLayer.batchDraw();
      starLayer.batchDraw();
      if (!id) { setPicked(null); return; }
      const node = byId.get(id)!;
      const links = graph.edges.filter((e) => e.a === id || e.b === id).map((edge) => ({ edge, other: byId.get(edge.a === id ? edge.b : edge.a)! })).filter((x) => x.other);
      setPicked({ node, links });
    };
    stage.on('click tap', (ev) => { if (ev.target === stage) selectRef.current(null); });

    // 双指缩放 + 滚轮缩放（以手指中点为中心）
    let lastDist = 0;
    const zoomAt = (px: number, py: number, factor: number) => {
      const next = Math.min(fitZs * 6, Math.max(fitZs * 0.45, zs * factor));
      const lx = (px - stage.x()) / zs, ly = (py - stage.y()) / zs;
      zs = next;
      stage.position({ x: px - lx * zs, y: py - ly * zs });
      place();
      updateLabels();
    };
    stage.on('touchmove', (ev) => {
      const t = (ev.evt as TouchEvent).touches;
      if (t.length !== 2) return;
      ev.evt.preventDefault();
      if (stage.isDragging()) stage.stopDrag();
      const rect = el.getBoundingClientRect();
      const [a, b] = [t[0], t[1]];
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (lastDist) zoomAt((a.clientX + b.clientX) / 2 - rect.left, (a.clientY + b.clientY) / 2 - rect.top, dist / lastDist);
      lastDist = dist;
    });
    stage.on('touchend', () => { lastDist = 0; });
    stage.on('wheel', (ev) => {
      ev.evt.preventDefault();
      const p = stage.getPointerPosition();
      if (p) zoomAt(p.x, p.y, (ev.evt as WheelEvent).deltaY > 0 ? 0.9 : 1.1);
    });

    fit(false);

    // 开场：所有星从中心炸开飞到各自位置，连线跟着拉开；飞的时候星图不接点击（省掉每帧重画点击层）
    if (animated) {
      starLayer.listening(false);
      for (const st of stars) st.g.setAttrs({ opacity: 0, scaleX: 0.3, scaleY: 0.3 });
      tween(900, (t) => {
        intro = t;
        const o = Math.min(1, t * 1.8), sc = 0.3 + 0.7 * ease(t);
        for (const st of stars) st.g.setAttrs({ opacity: selected && st.g.opacity() < 0.5 ? st.g.opacity() : o, scaleX: sc, scaleY: sc });
        place();
        if (t === 1) {
          starLayer.listening(true);
          labelsOn = true;
          updateLabels();
          for (const st of stars) if (st.label.visible()) { st.label.opacity(0); new Tween({ node: st.label, duration: 0.35, opacity: 1 }).play(); }
          starLayer.batchDraw();
        }
      });
    }

    // 呼吸：光晕轻轻明暗。约 20 帧就够；拖动、缩放、切页时停笔；星图不在屏幕上（被别的页盖住、滚出去）就整个停掉
    let breath = 0, lastBreath = 0, visible = true;
    const breathe = (now: number) => {
      breath = requestAnimationFrame(breathe);
      if (now - lastBreath < 50 || intro < 1 || stage.isDragging() || lastDist || isBusy(now)) return;
      lastBreath = now;
      const t = now / 1000;
      for (const st of stars) st.glow.opacity((night ? 0.15 : 0.11) + Math.sin(t * 1.3 + st.phase) * (night ? 0.08 : 0.05));
      starLayer.batchDraw();
    };
    const startBreath = () => { if (live && !breath && visible && !document.hidden) breath = requestAnimationFrame(breathe); };
    const stopBreath = () => { cancelAnimationFrame(breath); breath = 0; };
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) startBreath(); else stopBreath(); }) : null;
    io?.observe(el);
    startBreath();

    const onVis = () => { if (document.hidden) stopBreath(); else startBreath(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      io?.disconnect();
      running.forEach(cancelAnimationFrame);
      running = [];
      stopBreath();
      stage.destroy();
      stageRef.current = null;
      setPicked(null);
    };
  }, [graph, byId, theme, motion]);

  if (!graph.nodes.length) return <div className="empty">{empty}</div>;
  const strongCount = graph.edges.filter((e) => e.strong).length;

  return (
    <div className="starmap">
      <div className="starmap-frame">
        <div ref={host} className="starmap-canvas" role="img" aria-label={`${kind}星图：${graph.nodes.length} 颗星，${graph.edges.length} 条连线`} />
        <div className="starmap-tools">
          <button className="icon" aria-label="星图复位" onClick={() => { selectRef.current(null); fitRef.current(); }}><Icon name="orbit" size={18} /></button>
        </div>
        <div className="starmap-legend muted small">
          {graph.nodes.length} 颗星 · {graph.edges.length} 条连线{strongCount ? ` · 粉线 ${strongCount} 条是感情线` : ''}
        </div>
      </div>
      {picked ? (
        <div className="card starmap-pick" key={picked.node.id}>
          <div className="kind">{picked.node.tag || kind}</div>
          <div className="title">{picked.node.label}</div>
          <div className="muted small">{picked.links.length ? `连着 ${picked.links.length} 条线` : '还是一颗孤星'}</div>
          {picked.links.length > 0 && (
            <div className="pick-links">
              {picked.links.slice(0, 6).map(({ edge, other }, i) => (
                <button key={edge.id + i} className="chip" onClick={() => (edge.table === 'world_links' ? openRecord('worlds', other.id) : openRecord(edge.table, edge.id))}>
                  {edge.table === 'relationships' ? `${edge.label}` : `${edge.label} · ${other.label}`}
                </button>
              ))}
            </div>
          )}
          <button className="primary wide" onClick={() => openRecord(picked.node.table, picked.node.id)}>打开档案</button>
        </div>
      ) : (
        <p className="muted small starmap-hint">单指拖动，双指缩放，点一颗星看看它连着谁。</p>
      )}
      <ul className="sr-only" aria-label={`${kind}星图里的星`}>
        {graph.nodes.map((n) => <li key={n.id}><button data-star={n.id} onClick={() => openRecord(n.table, n.id)}>{n.label}</button></li>)}
      </ul>
    </div>
  );
}
