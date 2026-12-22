// 星图的画面和手感（Konva 三层画布：天空 / 连线 / 星星）。
// 镜头 = 世界坐标的中心点 + 放大倍数；星星的大小只随放大轻轻变，字永远一样大。
// 不用 Konva 自带的点击检测和拖动：手指比星星粗得多，这里自己找“离手指最近的那颗 / 那条”；
// 而且 Konva 一开始拖就收不到第二根手指（双指缩放会变成平移）。
import Konva from 'konva/lib/Core';
import { CATS, type Cat, type GEdge, type GNode, type Graph } from '../../lib/graph';
import { layoutOf, layoutSoon, UNIT, type Layout } from '../../lib/starlayout';
import { isBusy } from '../../motion/busy';
import { motionLevel } from '../../motion/level';
import { makeSprites, measure, type Sprite } from './sprites';

export type Focus = { type: 'star'; id: string } | { type: 'pair'; key: string } | { type: 'group'; key: string };
export type StarMapHandle = {
  focus: (f: Focus | null, bottom?: number) => void;
  filter: (c: Cat | null) => void;
  zoom: (f: number) => void;
  reset: () => void;
  destroy: () => void;
  /** 给测试和截图核对用：现在画面上每颗星、每条线在哪 */
  probe: () => { k: number; fitK: number; settled: boolean; stars: { id: string; label: string; x: number; y: number; a: number; named: boolean }[]; lines: { key: string; x: number; y: number; a: number }[]; regions: { key: string; label: string; x: number; y: number; r: number }[] };
};

type Star = { n: GNode; x: number; y: number; fx: number; fy: number; tx: number; ty: number; r: number; hue: number; sat: number; region: number; a: number; ta: number; s: number; ts: number; la: number; lt: number; slot: number; phase: number; delay: number; big: boolean; label: { t: string; w: number; h: number; s: Sprite | null } };
type Line = { e: GEdge; a: Star; b: Star; o: number; to: number; lit: boolean; grow: number; from: Star | null; bend: number; w: number; dashed: boolean; seed: number };
type Area = { key: string; label: string; x: number; y: number; r: number; fx: number; fy: number; tx: number; ty: number; hue: number; sat: number; o: number; to: number; title: { w: number; h: number } | null; delay: number; loose?: boolean; solo?: boolean; seed: number };
type Cam = { x: number; y: number; k: number };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const out3 = (t: number) => 1 - (1 - t) ** 3;
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const outBack = (t: number) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
const hash = (t: string) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 99991; return h; };
const cut = (t: string) => (t.length > 9 ? t.slice(0, 8) + '…' : t);
const NAME = 11.5, TITLE = 12.5; // 名字、阵营名的字号
const bigLine = (g: Graph) => {
  const w = g.nodes.map((n) => n.weight).sort((a, b) => b - a), max = Math.max(1, w[0] || 0), at = Math.max(3, w[Math.min(5, w.length - 1)] || 0);
  return (n: GNode) => !!n.core || (n.weight >= at && n.weight >= max * 0.35);
};

/** 开场前的准备：排布、量字，都切成小片做 */
export async function prepareStarMap(graph: Graph, w: number, h: number) {
  await layoutSoon(graph, w, h);
  const isBig = bigLine(graph);
  let until = performance.now() + 6;
  const rest = async () => { if (performance.now() > until) { await new Promise((r) => setTimeout(r, 0)); until = performance.now() + 6; } };
  for (const g of graph.groups) if (g.label) { measure(g.label, TITLE, { bold: true, serif: true }); await rest(); }
  for (const n of graph.nodes) { measure(cut(n.label), NAME, { bold: isBig(n) }); await rest(); }
}

const TOP = 54; // 顶上那排按钮的位置，星星不往那儿放
const SIDE = 12;

export function createStarMap(el: HTMLDivElement, graph: Graph, onPick: (f: Focus | null) => void): StarMapHandle {
  const level = motionLevel();
  const animated = level !== 'off';
  const ambient = level === 'full';
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const sp = makeSprites(Math.max(2, dpr));

  let W = el.clientWidth || 340, H = el.clientHeight || 420;
  const stage = new Konva.Stage({ container: el, width: W, height: H, listening: false });
  const layer = (ratio: number, paint: (c: CanvasRenderingContext2D) => void) => {
    const l = new Konva.Layer({ listening: false });
    l.getCanvas().setPixelRatio(ratio);
    l.add(new Konva.Shape({ listening: false, perfectDrawEnabled: false, sceneFunc: (ctx) => paint((ctx as unknown as { _context: CanvasRenderingContext2D })._context) }));
    stage.add(l);
    return l;
  };

  /* ---------- 数据 → 画面上的东西 ---------- */
  let lay: Layout = layoutOf(graph, W, H);
  const groupOf = new Map(graph.groups.map((g) => [g.key, g]));
  const maxW = Math.max(1, ...graph.nodes.map((n) => n.weight));
  const isBig = bigLine(graph);
  const areas: Area[] = lay.regions.map((r, i) => ({
    key: r.key, label: r.label, x: r.x, y: r.y, r: r.r, fx: r.x, fy: r.y, tx: r.x, ty: r.y, hue: r.hue, sat: r.sat, o: 0, to: 1, loose: r.loose, solo: r.solo, seed: hash(r.key) + i,
    title: r.label ? measure(r.label, TITLE, { bold: true, serif: true }) : null, delay: i * 60,
  }));
  const countIn = new Map<number, number>();
  const stars: Star[] = graph.nodes.map((n) => {
    const g = groupOf.get(n.group), p = lay.pos.get(n.id)!, region = lay.regionOf.get(n.id) ?? -1;
    const i = countIn.get(region) || 0;
    countIn.set(region, i + 1);
    const big = isBig(n);
    return {
      n, x: p.x, y: p.y, fx: p.x, fy: p.y, tx: p.x, ty: p.y, region, hue: g?.hue ?? 250, sat: g?.sat ?? 30,
      r: n.core ? 9 : 2.7 + Math.sqrt(n.weight / maxW) * 4.2, a: 1, ta: 1, s: 1, ts: 1, la: 0, lt: 0, slot: 0, phase: (hash(n.id) % 628) / 100,
      delay: (region >= 0 ? areas[region]?.delay || 0 : (Math.hypot(p.x, p.y) / UNIT) * 70) + Math.min(i, 14) * 22, big,
      label: { t: cut(n.label), ...measure(cut(n.label), NAME, { bold: big }), s: null }, // 名字的贴图等要写出来时再做
    };
  });
  const starOf = new Map(stars.map((s) => [s.n.id, s]));
  const lines: Line[] = graph.edges.map((e) => {
    const seed = hash(e.key);
    return { e, a: starOf.get(e.a)!, b: starOf.get(e.b)!, o: 0, to: 0, lit: false, grow: 1, from: null, bend: (seed % 2 ? 1 : -1) * (e.cat === 'branch' ? 0.03 : 0.1), w: 1 + Math.min(1.5, Math.log2(e.items.length) * 0.5) + (e.cat === 'love' ? 0.35 : 0), dashed: !e.items.some((i) => i.main), seed: (seed % 100) / 100 };
  });

  /* ---------- 镜头 ---------- */
  let inset = 0; // 底下信息卡占掉的高度
  const fitTo = (b: Layout['box'], maxK: number, bottom: number): Cam => {
    const w = W - SIDE * 2, h = Math.max(90, H - TOP - SIDE - bottom);
    const k = Math.min(maxK, w / Math.max(1, b.x1 - b.x0), h / Math.max(1, b.y1 - b.y0));
    return { k, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 - (TOP + h / 2 - H / 2) / k };
  };
  let home = fitTo(lay.box, 1.6, 0);
  const cam: Cam = { ...home };
  const X = (x: number) => (x - cam.x) * cam.k + W / 2;
  const Y = (y: number) => (y - cam.y) * cam.k + H / 2;
  const grow = () => clamp(Math.sqrt(cam.k / home.k), 0.85, 1.9) * clamp((home.k * UNIT) / 34, 0.85, 1.5);
  let flight: { from: Cam; to: Cam; t0: number; ms: number } | null = null;
  let glide = { x: 0, y: 0 }; // 松手后的惯性（像素 / 毫秒）
  const fly = (to: Cam, ms = 620) => {
    glide = { x: 0, y: 0 };
    if (!animated) { Object.assign(cam, to); flight = null; moved(); return; }
    flight = { from: { ...cam }, to, t0: performance.now(), ms: level === 'soft' ? ms * 0.5 : ms };
    wake();
  };

  /* ---------- 谁亮谁暗 ---------- */
  let focus: Focus | null = null;
  let only: Cat | null = null;
  let near = new Set<string>(); // 选中时一定要写出名字的
  const retarget = (restart: boolean) => {
    near = new Set();
    const pass = (l: Line) => !only || l.e.cat === only;
    const touched = new Set<string>();
    if (only) for (const l of lines) if (pass(l)) { touched.add(l.a.n.id); touched.add(l.b.n.id); }
    for (const l of lines) {
      const love = l.e.cat === 'love';
      let to = pass(l) ? (only ? 0.8 : love ? 0.62 : 0.36) : 0, lit = false, from: Star | null = null;
      if (focus?.type === 'star') { lit = pass(l) && (l.e.a === focus.id || l.e.b === focus.id); from = lit ? starOf.get(focus.id)! : null; to = lit ? 0.95 : 0.03; }
      else if (focus?.type === 'pair') { lit = l.e.key === focus.key; from = lit ? l.a : null; to = lit ? 1 : 0.03; }
      else if (focus?.type === 'group') { const ins = Number(l.a.n.group === focus.key) + Number(l.b.n.group === focus.key); to = !pass(l) ? 0 : ins === 2 ? 0.9 : ins === 1 ? 0.34 : 0.02; }
      if (lit) { near.add(l.e.a); near.add(l.e.b); }
      if (lit && (restart || !l.lit)) l.grow = animated ? 0 : 1;
      l.lit = lit; l.from = from; l.to = to;
    }
    if (focus?.type === 'star') near.add(focus.id);
    for (const s of stars) {
      const id = s.n.id;
      if (focus?.type === 'group') { const on = s.n.group === focus.key; if (on) near.add(id); s.ta = on ? 1 : 0.16; } else if (focus) s.ta = near.has(id) ? 1 : 0.14;
      else s.ta = only && !touched.has(id) ? 0.24 : 1;
      s.ts = focus?.type === 'star' && focus.id === id ? 1.5 : focus?.type === 'pair' && near.has(id) ? 1.3 : 1;
    }
    for (const a of areas) a.to = !focus ? 1 : focus.type === 'group' ? (a.key === focus.key ? 1.5 : 0.2) : 0.42;
    labelsAt = 0;
    skyDirty = webDirty = true;
    wake();
  };

  /* ---------- 名字：放得下才写，不叠在一起 ---------- */
  let labelsAt = 0;
  const hit = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const placeLabels = () => {
    const z = grow(), still = !flight && !pts.size && !morph && !glide.x && !glide.y; // 镜头在动时名字别跳来跳去，停稳了再挑最好的位置
    const taken: number[][] = [];
    for (const a of areas) if (a.title && a.to > 0.3) { const x = X(a.x), y = Y(a.y - a.r); taken.push([x - a.title.w / 2, y - 8, x + a.title.w / 2, y + 8]); }
    if (!focus) for (const r of lay.rings) if (r.label) taken.push([X(0) - r.label.length * 5.5 - 3, Y(-r.ry) - 8, X(0) + r.label.length * 5.5 + 3, Y(-r.ry) + 8]);
    const dots = stars.map((s) => ({ s, x: X(s.x), y: Y(s.y), r: s.r * z * s.ts }));
    const order = dots.filter((d) => d.x > -20 && d.y > -20 && d.x < W + 20 && d.y < H + 20)
      .map((d) => ({ d, rank: (near.has(d.s.n.id) ? 1000 : 0) + (d.s.lt ? 2.5 : 0) + d.s.n.weight + (d.s.n.core ? 100 : 0) })).sort((a, b) => b.rank - a.rank);
    for (const s of stars) s.lt = 0;
    for (const { d } of order) {
      const { s } = d, must = near.has(s.n.id);
      if (!must && (s.ta < 0.5)) continue;
      const { w, h } = s.label, r = d.r + 1;
      const box = (slot: number): number[] => {
        const x = slot === 2 ? d.x + r + 1 : slot === 3 ? d.x - r - 1 - w : d.x - w / 2;
        const y = slot === 0 ? d.y + r : slot === 1 ? d.y - r - h : d.y - h / 2;
        return [x + 2, y + 2, x + w - 2, y + h - 2];
      };
      let pick = -1, soft = 0, least = Infinity;
      for (const slot of still ? [0, 1, 2, 3] : [s.slot, 0, 1, 2, 3]) {
        const b = box(slot);
        let bad = b[0] < 2 || b[2] > W - 2 ? 3 : 0;
        for (const t of taken) if (hit(b, t)) bad += 2;
        for (const o of dots) if (o !== d && o.s.ta > 0.5 && hit(b, [o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r])) bad += 1;
        if (bad < least) { least = bad; soft = slot; }
        if (!bad) { pick = slot; break; }
      }
      if (pick < 0) { if (!must) continue; pick = soft; }
      if (pick !== s.slot) { s.slot = pick; if (still) s.la = 0; }
      s.lt = 1;
      taken.push(box(pick));
    }
  };

  /* ---------- 画 ---------- */
  const stamp = (c: CanvasRenderingContext2D, s: Sprite, x: number, y: number, w = s.w, h = s.h) => c.drawImage(s.c, x - w / 2, y - h / 2, w, h);
  const dust = Array.from({ length: 110 }, (_, i) => { const r = (n: number) => { const v = Math.sin((i + 1) * n) * 43758.5; return v - Math.floor(v); }; return { u: r(12.9), v: r(78.2), d: 0.1 + r(37.7) * 0.32, s: 0.5 + r(93.9) * 1.1, a: 0.16 + r(51.3) * 0.5 }; });
  const t0 = performance.now();
  let clock = t0; // 现在这一帧的时间
  const since = (delay: number, ms: number) => (animated ? clamp((clock - t0 - delay) / ms, 0, 1) : 1);
  const introMs = animated ? Math.min(2200, 760 + Math.max(0, ...stars.map((s) => s.delay))) : 0;
  const LINES_AT = animated ? Math.min(900, introMs * 0.62) : 0;

  const sky = layer(1, (c) => {
    // 远处的小星点：镜头动的时候走得比前景慢，有远近
    c.fillStyle = '#dcd4f5';
    for (const d of dust) {
      const x = (((d.u * W * 1.2 - cam.x * cam.k * d.d) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
      const y = (((d.v * H * 1.2 - cam.y * cam.k * d.d) % (H * 1.2)) + H * 1.2) % (H * 1.2) - H * 0.1;
      c.globalAlpha = d.a; c.beginPath(); c.arc(x, y, d.s, 0, 7); c.fill();
    }
    for (const r of lay.rings) {
      c.globalAlpha = 0.2 * since(200, 700) * (focus ? 0.5 : 1); c.strokeStyle = '#b9aede'; c.lineWidth = 1; c.setLineDash([2, 6]);
      c.beginPath(); c.ellipse(X(0), Y(0), r.rx * cam.k, r.ry * cam.k, 0, 0, 7); c.stroke(); c.setLineDash([]);
    }
    for (const a of areas) {
      const t = out3(since(a.delay, 700));
      if (t <= 0) continue;
      const R = a.r * cam.k * (0.6 + 0.4 * t), x = X(a.x), y = Y(a.y);
      if (x + R * 1.7 < 0 || y + R * 1.7 < 0 || x - R * 1.7 > W || y - R * 1.7 > H) continue;
      c.globalAlpha = Math.min(1, (a.loose ? 0.55 : 0.8) * a.o * t);
      stamp(c, sp.nebula(a.hue, a.sat, a.seed), x, y, R * 3.1, R * 3.1);
      if (a.solo) continue;
      c.globalAlpha = Math.min(1, 0.22 * a.o * t); c.strokeStyle = `hsl(${a.hue} ${a.sat}% 72%)`; c.lineWidth = 1; c.setLineDash([1.5, 5]);
      c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.setLineDash([]);
    }
  });

  // 一条线的弯度：去同一片天区的线往中间收成一束，就不会像蜘蛛网
  const bendOf = (l: Line): [number, number] => {
    const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2, ra = areas[l.a.region], rb = areas[l.b.region];
    if (ra && rb && ra !== rb) return [mx + ((ra.x + rb.x) / 2 - mx) * 0.5, my + ((ra.y + rb.y) / 2 - my) * 0.5];
    return [mx - (l.b.y - l.a.y) * l.bend, my + (l.b.x - l.a.x) * l.bend];
  };
  const along = (l: Line, t: number, cx: number, cy: number): [number, number] => {
    const u = 1 - t;
    return [X(u * u * l.a.x + 2 * u * t * cx + t * t * l.b.x), Y(u * u * l.a.y + 2 * u * t * cy + t * t * l.b.y)];
  };
  let meteor = { t0: 0, x: 0, y: 0, next: t0 + 3500 };

  const web = layer(Math.min(dpr, 2), (c) => {
    const drawIn = out3(since(LINES_AT, 650));
    const mixed = graph.mode === 'people' || lines.some((l) => l.lit && l.e.cat === 'link'); // 全是同一种线就不用一条条标
    c.lineCap = 'round';
    const tags: { l: Line; at: (t: number) => [number, number]; s: Sprite }[] = [];
    for (const l of lines) {
      if (l.o < 0.012 || drawIn <= 0) continue;
      const cat = CATS[l.e.cat], [cx, cy] = bendOf(l), color = `hsl(${cat.hue} ${cat.sat}% 70%)`;
      const back = l.from === l.b; // 从选中的那一头开始画
      const [ax, ay] = along(l, back ? 1 : 0, cx, cy), [bx, by] = along(l, back ? 0 : 1, cx, cy);
      const qx = X(cx), qy = Y(cy);
      const g = l.lit ? out3(l.grow) : drawIn;
      const part = (t: number) => { // 只画前 t 这一段
        const q1x = ax + (qx - ax) * t, q1y = ay + (qy - ay) * t, q2x = qx + (bx - qx) * t, q2y = qy + (by - qy) * t;
        c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(q1x, q1y, q1x + (q2x - q1x) * t, q1y + (q2y - q1y) * t); c.stroke();
      };
      c.strokeStyle = color;
      if (l.dashed) c.setLineDash([3, 5]);
      if (l.lit) {
        c.setLineDash([]);
        for (const [w, o] of [[6, 0.06], [3.8, 0.09], [2.3, 0.14]]) { c.globalAlpha = o * l.o; c.lineWidth = l.w * w; part(g); }
        if (l.dashed) c.setLineDash([3, 5]);
      }
      c.globalAlpha = l.o * (l.lit ? 1 : drawIn); c.lineWidth = l.w * (l.lit ? 1.35 : 1); part(g);
      c.setLineDash([]);
      if (l.lit && focus?.type === 'star' && l.grow > 0.7 && mixed) {
        const len = Math.hypot(ax - bx, ay - by);
        if (len > 62) tags.push({ l, at: (t) => along(l, back ? 1 - t : t, cx, cy), s: sp.pill(cat.label + (l.e.items.length > 1 ? ` ×${l.e.items.length}` : ''), cat.hue, cat.sat) });
      }
    }
    const placed = stars.filter((s) => s.lt && near.has(s.n.id)).map((s) => { const x = X(s.x), y = Y(s.y), q = s.r * grow() * s.ts, w = s.label.w, h = s.label.h; return s.slot > 1 ? [x - q - (s.slot === 3 ? w : 0), y - h / 2, x + q + (s.slot === 2 ? w : 0), y + h / 2] : [x - w / 2, y - q - (s.slot === 1 ? h : 0), x + w / 2, y + q + (s.slot === 0 ? h : 0)]; });
    // 线中间的小标签：重要的先放，被占了就沿着线往两边挪；实在挤不下就不写
    for (const { l, at, s } of tags.sort((p, q) => q.l.e.items.length - p.l.e.items.length)) {
      for (const t of [0.56, 0.68, 0.44, 0.78, 0.33]) {
        const [x, y] = at(t), b = [x - s.w / 2 - 2, y - s.h / 2 - 2, x + s.w / 2 + 2, y + s.h / 2 + 2];
        if (placed.some((p) => hit(p, b))) continue;
        placed.push(b);
        c.globalAlpha = clamp((l.grow - 0.7) / 0.3, 0, 1) * l.o;
        stamp(c, s, x, y);
        break;
      }
    }
    c.globalAlpha = 1;
  });

  const ripples: { x: number; y: number; hue: number; sat: number; t0: number; size: number }[] = [];
  const front = layer(dpr, (c) => {
    const z = grow(), sec = clock / 1000;
    const spots: { s: Star; x: number; y: number; r: number; k: number }[] = [];
    for (const s of stars) {
      const k = since(s.delay, 640);
      if (k <= 0) continue;
      const e = outBack(k), from = areas[s.region];
      const wx = from ? from.x + (s.x - from.x) * e : s.x * e, wy = from ? from.y + (s.y - from.y) * e : s.y * e;
      const x = X(wx), y = Y(wy);
      if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
      spots.push({ s, x, y, r: s.r * z * s.s, k });
    }
    // 跑动的光：选中的线上来回跑；平时只有感情线有一点点
    if (ambient && since(LINES_AT, 650) >= 1) for (const l of lines) {
      if (l.o < 0.1 || (l.lit ? l.grow < 1 : !!focus || l.e.cat !== 'love' || l.dashed)) continue;
      const cat = CATS[l.e.cat], [cx, cy] = bendOf(l), pearl = sp.spark(cat.hue, cat.sat, l.e.cat === 'love'), n = l.lit ? 2 : 1, size = l.lit ? 22 : 15;
      for (let i = 0; i < n; i++) {
        let t = (clock / (l.lit ? 2300 : 5200) + i / n + l.seed) % 1;
        c.globalAlpha = Math.sin(t * Math.PI) * (l.lit ? 1 : 0.6) * l.o;
        if (l.from === l.b || (focus?.type === 'pair' && i)) t = 1 - t;
        const [x, y] = along(l, t, cx, cy);
        stamp(c, pearl, x, y, size, size);
      }
    }
    if (meteor.t0) {
      const t = (clock - meteor.t0) / 900;
      if (t >= 1) meteor.t0 = 0;
      else {
        const x = meteor.x + t * 190, y = meteor.y + t * 92, g = c.createLinearGradient(x, y, x - 70, y - 34);
        g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(200,190,255,0)');
        c.globalAlpha = Math.sin(t * Math.PI); c.strokeStyle = g; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 70, y - 34); c.stroke();
      }
    }
    for (const { s, x, y, r, k } of spots) {
      const breath = ambient ? Math.sin(sec * 1.25 + s.phase) : 0;
      c.globalAlpha = s.a * Math.min(1, k * 1.6) * (0.74 + breath * 0.16);
      stamp(c, sp.glow(s.hue, s.sat), x, y, r * (8 + breath * 0.7), r * (8 + breath * 0.7));
      if (s.big || s.s > 1.2) { c.globalAlpha = s.a * k * (0.62 + breath * 0.24); stamp(c, sp.spike(s.hue, s.sat), x, y, r * 9.5, r * 9.5); }
      c.globalAlpha = s.a * Math.min(1, k * 1.6);
      stamp(c, sp.core(s.hue, s.sat), x, y, r * 2, r * 2);
      if (focus?.type === 'star' && focus.id === s.n.id) {
        // 选中：一圈转动的轨道，带一颗小卫星
        const R = r * 2.25 + 3, turn = ambient ? sec * 0.9 : 0;
        c.globalAlpha = 0.8 * s.a; c.strokeStyle = `hsl(${s.hue} ${s.sat}% 82%)`; c.lineWidth = 1.2; c.setLineDash([R * 0.9, R * 0.35]); c.lineDashOffset = -turn * R;
        c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x + Math.cos(turn * 1.6) * R, y + Math.sin(turn * 1.6) * R, 1.9, 0, 7); c.fill();
      }
    }
    for (const rp of ripples) {
      const t = (clock - rp.t0) / 650;
      if (t >= 1) continue;
      c.globalAlpha = (1 - t) * 0.75; c.strokeStyle = `hsl(${rp.hue} ${rp.sat}% 82%)`; c.lineWidth = 2.2 * (1 - t) + 0.3;
      c.beginPath(); c.arc(X(rp.x), Y(rp.y), 5 + out3(t) * rp.size, 0, 7); c.stroke();
    }
    for (const r of lay.rings) if (r.label) { c.globalAlpha = 0.62 * since(400, 600) * (focus ? 0.4 : 1); stamp(c, sp.text(r.label, 10.5, '#cfc5ea', { serif: true }), X(0), Y(-r.ry)); }
    for (const a of areas) if (a.title) { const o = Math.min(1, a.o) * since(a.delay + 260, 420); if (o <= 0) continue; c.globalAlpha = o; stamp(c, sp.text(a.label, TITLE, `hsl(${a.hue} ${a.sat}% 80%)`, { bold: true, serif: true }), X(a.x), Y(a.y - a.r)); }
    let fresh = 0;
    for (const { s, x, y, r } of spots) {
      if (s.la < 0.02) continue;
      if (!s.label.s) { if (++fresh > 6) { s.la = 0; continue; } s.label.s = sp.text(s.label.t, NAME, s.big ? '#fff' : '#e6e0f0', { bold: s.big }); } // 一帧最多做几张，剩下的下一帧
      const { w, h } = s.label, q = r + 1;
      c.globalAlpha = s.la;
      // 对齐到整像素，字才不糊
      const px = Math.round((s.slot === 2 ? x + q + 1 : s.slot === 3 ? x - q - 1 - w : x - w / 2) * dpr) / dpr, py = Math.round((s.slot === 0 ? y + q : s.slot === 1 ? y - q - h : y - h / 2) * dpr) / dpr;
      c.drawImage(s.label.s.c, px, py, w, h);
    }
    c.globalAlpha = 1;
  });

  /* ---------- 一帧一帧往前走 ---------- */
  let raf = 0, last = t0, skyDirty = true, webDirty = true, awake = t0 + introMs + 300, visible = true, dead = false, morph = 0, lastDraw = 0;
  const wake = (ms = 500) => { awake = Math.max(awake, performance.now() + ms); if (!raf && visible && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function moved() { skyDirty = true; webDirty = true; labelsAt = Math.min(labelsAt, clock + 90); wake(); }
  const toward = (v: number, to: number, k: number) => (Math.abs(to - v) < 0.004 ? to : v + (to - v) * k);

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    const intro = now < t0 + introMs;
    const idle = !intro && !flight && !pts.size && now > awake;
    if (idle) {
      if (!ambient) { paint(now); return; } // 不需要一直动：最后画一笔就停
      raf = requestAnimationFrame(frame);
      if (now - lastDraw < 40 || isBusy(now)) return; // 平时一秒二十来帧就够；滚动、切页时停笔
      if (now > meteor.next && !focus) meteor = { t0: now, x: (now % 97) / 97 * W * 0.6, y: (now % 61) / 61 * H * 0.35, next: now + 7000 + (now % 5000) };
    } else raf = requestAnimationFrame(frame);
    paint(now);
  }
  // 手机吃力（开场时老掉帧）就把画布的精细度降一档，换流畅
  let slow = 0, eased = false;
  function paint(now: number) {
    const dt = Math.min(60, now - last);
    if (!eased && now < t0 + introMs + 400 && now - last > 30 && now - last < 400 && ++slow > 14) { eased = true; web.getCanvas().setPixelRatio(1.25); front.getCanvas().setPixelRatio(Math.min(dpr, 1.75)); }
    last = now; clock = now; lastDraw = now;
    if (flight) {
      const t = clamp((now - flight.t0) / flight.ms, 0, 1), e = inOut(t), { from, to } = flight;
      // 倍数按比例走、中心跟着倍数走，画面才不会忽快忽慢
      const k = from.k * (to.k / from.k) ** e, f = Math.abs(to.k - from.k) < 1e-4 ? e : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
      cam.k = k; cam.x = from.x + (to.x - from.x) * f; cam.y = from.y + (to.y - from.y) * f;
      moved();
      if (t >= 1) { Object.assign(cam, to); flight = null; }
    } else if (!pts.size) {
      if (glide.x || glide.y) {
        cam.x -= (glide.x * dt) / cam.k; cam.y -= (glide.y * dt) / cam.k;
        const f = Math.exp(-dt / 240);
        glide = { x: glide.x * f, y: glide.y * f };
        if (Math.hypot(glide.x, glide.y) < 0.02) glide = { x: 0, y: 0 };
        moved();
      }
      // 拖过头了就弹回来，不会把星星全拖没影
      const b = lay.box, tx = clamp(cam.x, b.x0, b.x1), ty = clamp(cam.y, b.y0, b.y1);
      if (Math.abs(tx - cam.x) + Math.abs(ty - cam.y) > 0.5) { const f = animated ? 1 - Math.exp(-dt / 110) : 1; cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f; moved(); }
    }
    if (morph) { // 画框换了形状：星星和天区滑到新位置
      const t = clamp((now - morph) / 700, 0, 1), e = inOut(t);
      for (const o of [...stars, ...areas]) { o.x = o.fx + (o.tx - o.fx) * e; o.y = o.fy + (o.ty - o.fy) * e; }
      moved();
      if (t >= 1) morph = 0;
    }
    if (now >= labelsAt && now >= t0 + introMs * 0.7) { labelsAt = Infinity; placeLabels(); webDirty = true; wake(); }
    const k1 = animated ? 1 - Math.exp(-dt / 95) : 1, k2 = animated ? 1 - Math.exp(-dt / 70) : 1;
    for (const s of stars) { s.a = toward(s.a, s.ta, k1); s.s = toward(s.s, s.n.id === pressed ? s.ts * 1.3 : s.ts, k2); s.la = toward(s.la, s.lt * (near.size && !near.has(s.n.id) ? 0.4 : 1), k1); }
    for (const l of lines) { const o = toward(l.o, l.to, k1); if (o !== l.o) { l.o = o; webDirty = true; } if (l.grow < 1) { l.grow = Math.min(1, l.grow + dt / 520); webDirty = true; wake(); } }
    for (const a of areas) { const o = toward(a.o, a.to, k1); if (o !== a.o) { a.o = o; skyDirty = true; } }
    while (ripples.length && now - ripples[0].t0 > 650) ripples.shift();
    const opening = now < t0 + introMs + 60;
    if (skyDirty || opening) { skyDirty = false; sky.draw(); }
    if (webDirty || (opening && now > t0 + LINES_AT)) { webDirty = false; web.draw(); }
    front.draw();
  }

  /* ---------- 手指 ---------- */
  const starAt = (x: number, y: number) => {
    const z = grow();
    let best: Star | null = null, score = Infinity;
    for (const s of stars) {
      const r = s.r * z * s.s, d = Math.hypot(X(s.x) - x, Y(s.y) - y);
      if (d > Math.max(21, r + 11)) continue;
      const v = d - r * 0.6 + (s.ta < 0.5 ? 12 : 0); // 暗着的星让一让
      if (v < score) { score = v; best = s; }
    }
    return best;
  };
  const lineAt = (x: number, y: number) => {
    let best: Line | null = null, score = 13;
    for (const l of lines) {
      if (l.to < 0.2) continue;
      const [cx, cy] = bendOf(l);
      for (let i = 1; i < 20; i++) { const [px, py] = along(l, i / 20, cx, cy), d = Math.hypot(px - x, py - y) - (l.lit ? 4 : 0); if (d < score) { score = d; best = l; } }
    }
    return best;
  };
  const areaAt = (x: number, y: number) => areas.find((a) => a.title && Math.abs(X(a.x) - x) < a.title.w / 2 + 10 && Math.abs(Y(a.y - a.r) - y) < 17)
    || areas.find((a) => a.label && !a.solo && Math.hypot(X(a.x) - x, Y(a.y) - y) < a.r * cam.k * 0.94);

  const pts = new Map<number, { x: number; y: number }>();
  let anchor: { x: number; y: number; dist: number } | null = null; // 上一次处理时的手指中点和两指距离
  let downAt = { x: 0, y: 0, t: 0 }, dragged = false, pressed: string | null = null, lastTap = { x: 0, y: 0, t: 0 };
  let trail: { x: number; y: number; t: number }[] = [];
  const kMin = () => home.k * 0.6, kMax = () => Math.max(home.k * 6, 2.4);
  const zoomAt = (px: number, py: number, f: number) => {
    const wx = (px - W / 2) / cam.k + cam.x, wy = (py - H / 2) / cam.k + cam.y;
    cam.k = clamp(cam.k * f, kMin(), kMax());
    cam.x = wx - (px - W / 2) / cam.k; cam.y = wy - (py - H / 2) / cam.k;
  };
  const zoomTo = (px: number, py: number, f: number): Cam => {
    const k = clamp(cam.k * f, home.k * 0.9, kMax()), wx = (px - W / 2) / cam.k + cam.x, wy = (py - H / 2) / cam.k + cam.y;
    return { k, x: wx - (px - W / 2) / k, y: wy - (py - H / 2) / k };
  };
  const local = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const reanchor = () => {
    const p = [...pts.values()];
    anchor = !p.length ? null : p.length === 1 ? { ...p[0], dist: 0 } : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) };
    trail = [];
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = local(e);
    pts.set(e.pointerId, p);
    flight = null; glide = { x: 0, y: 0 };
    if (pts.size === 1) { dragged = false; downAt = { ...p, t: performance.now() }; pressed = starAt(p.x, p.y)?.n.id || null; } // 手指一按下，星星先鼓起来
    else { dragged = true; pressed = null; } // 第二根手指放上来：这次是缩放，不是点星
    reanchor();
    wake();
  };
  const onMove = (e: PointerEvent) => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse' && e.target instanceof Node && el.contains(e.target)) { const p = local(e); el.style.cursor = starAt(p.x, p.y) || lineAt(p.x, p.y) ? 'pointer' : ''; } return; }
    const p = local(e);
    pts.set(e.pointerId, p);
    if (!dragged) { if (Math.hypot(p.x - downAt.x, p.y - downAt.y) < 7) return; dragged = true; pressed = null; }
    if (!anchor) return;
    const ps = [...pts.values()], two = ps.length >= 2;
    const mx = two ? (ps[0].x + ps[1].x) / 2 : ps[0].x, my = two ? (ps[0].y + ps[1].y) / 2 : ps[0].y;
    const dist = two ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0;
    cam.x -= (mx - anchor.x) / cam.k; cam.y -= (my - anchor.y) / cam.k;
    if (two && anchor.dist > 0 && dist > 0) zoomAt(mx, my, dist / anchor.dist);
    anchor = { x: mx, y: my, dist };
    const now = performance.now();
    trail.push({ x: mx, y: my, t: now });
    while (trail.length > 2 && now - trail[0].t > 90) trail.shift();
    moved();
  };
  const onUp = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    const now = performance.now(), end = trail[trail.length - 1], start = trail[0];
    pressed = null;
    if (!pts.size && e.type !== 'pointercancel') {
      if (!dragged && now - downAt.t < 600) tap(downAt.x, downAt.y);
      else if (animated && end && start && end !== start && now - end.t < 60) { const ms = Math.max(8, end.t - start.t), v = { x: (end.x - start.x) / ms, y: (end.y - start.y) / ms }, m = Math.hypot(v.x, v.y); if (m > 0.12) { const cap = Math.min(1, 2.6 / m); glide = { x: v.x * cap, y: v.y * cap }; } }
      if (dragged && !focus && cam.k < home.k * 0.92) fly(home, 420); // 缩得太小，弹回全图
    }
    reanchor();
    wake();
  };
  const ripple = (x: number, y: number, hue: number, sat: number, size: number) => { if (animated) { ripples.push({ x, y, hue, sat, t0: performance.now(), size }); wake(750); } };
  const tap = (x: number, y: number) => {
    const now = performance.now(), twice = now - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 34;
    const s = starAt(x, y);
    lastTap = { x, y, t: s ? 0 : now };
    if (s) { ripple(s.x, s.y, s.hue, s.sat, 34); onPick({ type: 'star', id: s.n.id }); return; }
    if (twice) { lastTap.t = 0; fly(zoomTo(x, y, 1.9), 380); return; } // 双击空白处放大
    const l = lineAt(x, y);
    const at = { x: (x - W / 2) / cam.k + cam.x, y: (y - H / 2) / cam.k + cam.y };
    if (l) { const c = CATS[l.e.cat]; ripple(at.x, at.y, c.hue, c.sat, 26); onPick({ type: 'pair', key: l.e.key }); return; }
    const a = areaAt(x, y);
    // 已经选着东西时，点空白是“放下”；什么都没选时，点一片天区就飞过去
    if (a && !focus) { ripple(a.x, a.y, a.hue, a.sat, a.r * cam.k); onPick({ type: 'group', key: a.key }); return; }
    ripple(at.x, at.y, 255, 30, 16);
    if (focus) onPick(null);
  };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); flight = null; zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0014)); cam.k = Math.max(cam.k, home.k * 0.9); moved(); };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  /* ---------- 画框大小变了（全屏、转屏） ---------- */
  const resized = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    stage.size({ width: W, height: H });
    home = fitTo(lay.box, 1.6, 0);
    fly(target(), 420);
    skyDirty = webDirty = true; labelsAt = 0;
    paint(performance.now());
    const w0 = W, h0 = H;
    void layoutSoon(graph, W, H).then((next) => {
      if (dead || next === lay || W !== w0 || H !== h0) return;
      lay = next;
      for (const s of stars) { const p = lay.pos.get(s.n.id)!; Object.assign(s, { fx: s.x, fy: s.y, tx: p.x, ty: p.y }); }
      areas.forEach((a, i) => { const r = lay.regions[i]; if (r) Object.assign(a, { fx: a.x, fy: a.y, tx: r.x, ty: r.y }); });
      if (animated) morph = performance.now(); else for (const o of [...stars, ...areas]) { o.x = o.tx; o.y = o.ty; }
      home = fitTo(lay.box, 1.6, 0);
      fly(target(), 700);
    });
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resized) : null;
  ro?.observe(el);

  // 看不见就整个停掉（被别的页盖住、滚出屏幕、切到后台）
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) wake(); else halt(); }) : null;
  io?.observe(el);
  const onVis = () => { if (document.hidden) halt(); else wake(); };
  document.addEventListener('visibilitychange', onVis);

  /** 选中的东西该怎么取景：它和它连着的星都看得到，又不至于缩得太远 */
  const target = (): Cam => {
    if (!focus) return { ...home };
    if (focus.type === 'group') {
      const key = focus.key, own = areas.filter((a) => a.key === key && (!a.solo || graph.mode === 'worlds'));
      const mine = stars.filter((s) => s.n.group === key);
      const pad = UNIT * 0.6;
      const b = own.length && graph.mode === 'people' ? { x0: Math.min(...own.map((a) => a.tx - a.r)), x1: Math.max(...own.map((a) => a.tx + a.r)), y0: Math.min(...own.map((a) => a.ty - a.r)) - 14, y1: Math.max(...own.map((a) => a.ty + a.r)) }
        : { x0: Math.min(...mine.map((s) => s.tx)) - pad, x1: Math.max(...mine.map((s) => s.tx)) + pad, y0: Math.min(...mine.map((s) => s.ty)) - pad, y1: Math.max(...mine.map((s) => s.ty)) + pad };
      return mine.length ? fitTo(b, home.k * 3, inset) : { ...home };
    }
    const ids = focus.type === 'star' ? [focus.id] : lines.filter((l) => l.e.key === (focus as { key: string }).key).flatMap((l) => [l.e.a, l.e.b]);
    const main = ids.map((id) => starOf.get(id)!).filter(Boolean);
    if (!main.length) return { ...home };
    const all = focus.type === 'star' ? [...near].map((id) => starOf.get(id)!) : main;
    const px = UNIT * 0.55, py = UNIT * 0.5;
    const cam2 = fitTo({ x0: Math.min(...all.map((s) => s.tx)) - px, x1: Math.max(...all.map((s) => s.tx)) + px, y0: Math.min(...all.map((s) => s.ty)) - py, y1: Math.max(...all.map((s) => s.ty)) + py }, home.k * 2.5, inset + 12);
    const least = home.k * (all.length > 8 ? 0.66 : 1.1); // 连着一大圈的，宁可缩一点也别藏到卡片底下
    if (cam2.k < least) { cam2.k = least; const mid = (TOP + (H - inset)) / 2; const cx = all.reduce((n, s) => n + s.tx, 0) / all.length, cy = all.reduce((n, s) => n + s.ty, 0) / all.length; cam2.x = (cx + main[0].tx) / 2; cam2.y = (cy + main[0].ty) / 2 - (mid - H / 2) / cam2.k; }
    // 主角一定要在露出来的那块画面里
    const m = main[0], l = SIDE + 26, t = TOP + 18, b = H - inset - 34;
    const sx = (m.tx - cam2.x) * cam2.k + W / 2, sy = (m.ty - cam2.y) * cam2.k + H / 2;
    cam2.x += (sx - clamp(sx, l, W - l)) / cam2.k; cam2.y += (sy - clamp(sy, t, Math.max(t, b))) / cam2.k;
    return cam2;
  };

  retarget(false);
  // 开场先把第一帧画出来，再慢慢亮
  paint(performance.now());
  wake(introMs + 300);

  return {
    focus: (f, bottom = 0) => {
      const same = JSON.stringify(f) === JSON.stringify(focus);
      if (same && bottom === inset) return;
      const had = !!focus;
      focus = f; inset = bottom;
      retarget(!same);
      if (f || had) fly(target());
    },
    filter: (c) => { if (c === only) return; only = c; retarget(false); if (focus?.type === 'star') fly(target()); },
    zoom: (f) => fly(zoomTo(W / 2, (TOP + H - inset) / 2, f), 300),
    reset: () => fly({ ...home }, 560),
    destroy: () => {
      dead = true;
      halt();
      ro?.disconnect(); io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      stage.destroy();
    },
    probe: () => ({
      k: cam.k, fitK: home.k, settled: performance.now() > t0 + introMs + 100 && !flight && !morph && !glide.x && !glide.y,
      stars: stars.map((s) => ({ id: s.n.id, label: s.n.label, x: X(s.x), y: Y(s.y), a: s.a, named: s.la > 0.5 })),
      lines: lines.map((l) => { const [cx, cy] = bendOf(l), [x, y] = along(l, 0.5, cx, cy); return { key: l.e.key, x, y, a: l.o }; }),
      regions: areas.map((a) => ({ key: a.key, label: a.label, x: X(a.x), y: Y(a.y), r: a.r * cam.k })),
    }),
  };
}
