// 背景氛围层（two.js 画布渲染器）：星夜主题是会眨眼的星空、淡淡的星座连线和偶尔划过的流星；
// 云笺主题是慢慢飘起的光尘。只在「完整」动效下动，其它强度画一帧静止背景。
// 只引入 two.js 的画布渲染器和两种图形，不引整个库（整库约 200 KB）。
import { useEffect, useRef } from 'react';
// two.js 的分文件类型声明是全局写法（declare module），按文件引入时 TS 认不出来，下面自己声明用到的那一点。
// @ts-expect-error 见上
import { Renderer as TwoRenderer } from 'two.js/src/renderers/canvas.js';
// @ts-expect-error 见上
import { Group as TwoGroup } from 'two.js/src/group.js';
// @ts-expect-error 见上
import { Circle as TwoCircle } from 'two.js/src/shapes/circle.js';
// @ts-expect-error 见上
import { Line as TwoLine } from 'two.js/src/shapes/line.js';
import type { Theme } from '../lib/theme';
import { isBusy } from './busy';
import type { MotionLevel } from './level';

type Vec = { x: number; y: number };
interface Shape { position: Vec; opacity: number }
interface Group extends Shape { children: Shape[]; add(...o: Shape[]): Group; remove(...o: Shape[] | Shape[][]): Group }
interface Circle extends Shape { radius: number; fill: string; noStroke(): Circle }
interface Line extends Shape { stroke: string; linewidth: number }
interface Renderer { scene: Group; setSize(w: number, h: number, ratio?: number): Renderer; render(): Renderer }
const Renderer = TwoRenderer as new (p: { domElement?: HTMLCanvasElement }) => Renderer;
const Group = TwoGroup as new () => Group;
const Circle = TwoCircle as new (x: number, y: number, r: number, resolution?: number) => Circle;
const Line = TwoLine as new (x1: number, y1: number, x2: number, y2: number) => Line;

type Star = { c: Circle; base: number; amp: number; speed: number; phase: number; vx: number; vy: number; sway: number };
type Meteor = { l: Line; t: number; life: number; dx: number; dy: number };

const css = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/** 固定种子的随机数：每次打开星星位置都一样，不会“跳” */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function Ambient({ theme, motion }: { theme: Theme; motion: MotionLevel }) {
  const host = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = host.current;
    if (!canvas || !canvas.getContext('2d')) return;
    const night = theme === 'night';
    const animate = motion === 'full';
    const r = new Renderer({ domElement: canvas });
    const sky = new Group();
    const lines = new Group();
    r.scene.add(lines, sky);
    const meteors: Meteor[] = [];
    let stars: Star[] = [];
    let w = 0, h = 0;

    const accent = css('--a', '#79668e');
    const gold = css('--gold', '#b59968');

    function build() {
      w = window.innerWidth;
      h = window.innerHeight + 90; // 画布比屏幕高一截，留给视差平移
      r.setSize(w, h, Math.min(window.devicePixelRatio || 1, 1.5));
      sky.remove(sky.children.slice());
      lines.remove(lines.children.slice());
      const rand = rng(night ? 20261221 : 1221);
      const count = Math.round(Math.min(night ? 90 : 34, (w * h) / (night ? 9000 : 22000)));
      stars = [];
      for (let i = 0; i < count; i++) {
        const big = rand() < (night ? 0.12 : 0.3);
        const radius = night ? (big ? 1.3 + rand() * 0.9 : 0.5 + rand() * 0.7) : (big ? 3 + rand() * 4 : 1.2 + rand() * 1.8);
        const c = new Circle(rand() * w, rand() * h, radius, night ? 8 : 12);
        c.noStroke();
        c.fill = night ? (rand() < 0.18 ? gold : rand() < 0.4 ? accent : '#ffffff') : (rand() < 0.5 ? accent : gold);
        const base = night ? 0.35 + rand() * 0.45 : 0.06 + rand() * 0.1;
        c.opacity = base;
        sky.add(c);
        stars.push({ c, base, amp: night ? 0.25 + rand() * 0.35 : 0.04, speed: 0.4 + rand() * 1.4, phase: rand() * Math.PI * 2,
          vx: night ? -0.6 - rand() * 0.8 : (rand() - 0.5) * 3, vy: night ? 0 : -3 - rand() * 5, sway: rand() * 8 });
      }
      if (night) {
        // 星座：每颗亮星连到最近的一两颗亮星
        const bright = stars.filter((s) => s.c.radius > 1.2);
        for (const s of bright) {
          const near = bright.filter((o) => o !== s).map((o) => ({ o, d: Math.hypot(o.c.position.x - s.c.position.x, o.c.position.y - s.c.position.y) }))
            .filter((x) => x.d < Math.min(w, h) * 0.32).sort((a, b) => a.d - b.d).slice(0, 1);
          for (const { o } of near) {
            const l = new Line(s.c.position.x, s.c.position.y, o.c.position.x, o.c.position.y);
            l.stroke = accent;
            l.linewidth = 0.6;
            l.opacity = 0.16;
            lines.add(l);
          }
        }
      }
      r.render();
    }

    // 视差：页面往下翻，整块画布慢慢上移（只改 transform，不重画）
    let parallaxRaf = 0;
    const parallax = () => {
      parallaxRaf = 0;
      const page = document.querySelector('.page.active') as HTMLElement | null;
      const y = Math.min(90, (page?.scrollTop || 0) * (night ? 0.05 : 0.09));
      canvas.style.transform = y ? `translate3d(0, ${-y.toFixed(1)}px, 0)` : '';
    };
    const onScroll = () => { if (!parallaxRaf) parallaxRaf = requestAnimationFrame(parallax); };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('mi:page', onScroll);
    const unParallax = () => { cancelAnimationFrame(parallaxRaf); document.removeEventListener('scroll', onScroll, { capture: true }); window.removeEventListener('mi:page', onScroll); };

    build();
    if (!animate) {
      const onResize = () => build();
      window.addEventListener('resize', onResize);
      return () => { window.removeEventListener('resize', onResize); unParallax(); };
    }

    let raf = 0, last = 0, t = 0, nextMeteor = 4 + Math.random() * 6;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // 平时约 24 帧（星星眨眼很慢，够用），有流星划过时 30 帧；切页、滚动、开弹层时先停笔
      if (now - last < (meteors.length ? 33 : 41) || isBusy(now)) return;
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      t += dt;
      for (const s of stars) {
        s.c.opacity = Math.max(0, s.base + Math.sin(t * s.speed + s.phase) * s.amp);
        const p = s.c.position;
        p.x += s.vx * dt + (night ? 0 : Math.sin(t * 0.6 + s.phase) * s.sway * dt * 0.3);
        p.y += s.vy * dt;
        if (p.x < -10) p.x += w + 20; else if (p.x > w + 10) p.x -= w + 20;
        if (p.y < -10) p.y += h + 20;
      }
      if (night) {
        // 星座连线跟着星星一起慢慢漂
        lines.position.x = (lines.position.x - 0.9 * dt);
        if (lines.position.x < -w) lines.position.x += w;
        nextMeteor -= dt;
        if (nextMeteor <= 0) {
          nextMeteor = 8 + Math.random() * 10;
          const x = w * (0.3 + Math.random() * 0.7), y = h * Math.random() * 0.45;
          const l = new Line(x, y, x + 46, y - 18);
          l.stroke = '#ffffff';
          l.linewidth = 1.2;
          l.opacity = 0;
          r.scene.add(l);
          meteors.push({ l, t: 0, life: 1.1, dx: -320, dy: 125 });
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.t += dt;
          m.l.position.x += m.dx * dt;
          m.l.position.y += m.dy * dt;
          m.l.opacity = Math.sin(Math.min(1, m.t / m.life) * Math.PI) * 0.75;
          if (m.t >= m.life) { r.scene.remove(m.l); meteors.splice(i, 1); }
        }
      }
      r.render();
    };
    const start = () => { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVis = () => (document.hidden ? stop() : start());
    const onResize = () => build();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    start();
    return () => {
      stop();
      unParallax();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
    };
  }, [theme, motion]);

  return <canvas ref={host} className="ambient" aria-hidden="true" data-ambient={motion === 'full' ? 'live' : 'still'} />;
}
