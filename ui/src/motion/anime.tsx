// anime.js 小动效：标题逐字浮现、数字从 0 数上去、星标一笔一笔画出来。
// 动效强度不是「完整」时一律直接显示最终样子。
import { useEffect, useRef } from 'react';
import { animate, createDrawable, createTimeline, splitText, stagger } from 'animejs';
import { moving } from './level';

/** 标题逐字浮现（中文按字拆，结束后还原成普通文字，不影响复制和读屏） */
export function SplitTitle({ text, as: Tag = 'h1', className, delay = 0 }: { text: string; as?: 'h1' | 'h2' | 'div'; className?: string; delay?: number }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !moving()) return;
    // 读屏用标题上的 aria-label，不另放一份隐藏文字（不然复制、测试读到的是两遍）
    const split = splitText(el, { chars: { wrap: 'clip' }, accessible: false });
    const anim = animate(split.chars, {
      y: ['110%', '0%'],
      opacity: [0, 1],
      duration: 720,
      delay: stagger(38, { start: delay }),
      ease: 'outExpo',
      onComplete: () => split.revert(),
    });
    return () => { anim.revert(); split.revert(); };
  }, [text, delay]);
  return <Tag ref={ref} className={className} aria-label={text}>{text}</Tag>;
}

/** 数字从 0 数到目标值 */
export function Counter({ value, delay = 0 }: { value: number | string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<number>(0);
  useEffect(() => {
    const el = ref.current;
    const target = Number(value);
    if (!el) return;
    if (!Number.isFinite(target) || !moving()) { el.textContent = String(value); shown.current = Number.isFinite(target) ? target : 0; return; }
    const o = { n: shown.current };
    const anim = animate(o, {
      n: target,
      duration: Math.min(800, 400 + Math.abs(target - o.n) * 4),
      delay,
      ease: 'outQuart',
      onUpdate: () => { el.textContent = String(Math.round(o.n)); },
      onComplete: () => { el.textContent = String(target); shown.current = target; },
    });
    // 要切走了就直接到位，别在切页的时候还一格一格地数
    const settle = () => { if (anim.completed) return; anim.pause(); el.textContent = String(target); shown.current = target; };
    const watch = setTimeout(() => window.addEventListener('mi:page', settle), 60);
    return () => { clearTimeout(watch); window.removeEventListener('mi:page', settle); anim.pause(); shown.current = Number(el.textContent) || 0; };
  }, [value, delay]);
  return <span ref={ref} className="counter" data-value={String(value)}>{Number.isFinite(Number(value)) ? (moving() ? '0' : String(value)) : String(value)}</span>;
}

/** 米の世界星标：八道光芒 + 轨道环，一笔一笔画出来，最后中心亮起 */
export function Sigil({ size = 92, className }: { size?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg || !moving()) return;
    const strokes = createDrawable(svg.querySelectorAll('.sg-ray, .sg-orbit'));
    const tl = createTimeline({ defaults: { ease: 'inOutQuad' } })
      .add(strokes, { draw: ['0 0', '0 1'], duration: 900, delay: stagger(70) })
      .add(svg.querySelectorAll('.sg-core'), { scale: [0, 1], opacity: [0, 1], duration: 520, ease: 'outBack' }, '-=300')
      .add(svg.querySelectorAll('.sg-spark'), { scale: [0, 1.25, 1], opacity: [0, 1], duration: 600, delay: stagger(90) }, '-=250');
    return () => { tl.revert(); };
  }, []);
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const long = i % 2 === 0;
    const r1 = 9, r2 = long ? 38 : 26;
    return `M${50 + Math.cos(a) * r1} ${50 + Math.sin(a) * r1}L${50 + Math.cos(a) * r2} ${50 + Math.sin(a) * r2}`;
  });
  return (
    <svg ref={ref} className={'sigil ' + (className || '')} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <ellipse className="sg-orbit" cx="50" cy="50" rx="44" ry="17" transform="rotate(-24 50 50)" />
      {rays.map((d, i) => <path key={i} className="sg-ray" d={d} />)}
      <circle className="sg-core" cx="50" cy="50" r="5.5" />
      <circle className="sg-spark" cx="88" cy="33" r="2.4" />
      <circle className="sg-spark" cx="13" cy="66" r="1.8" />
    </svg>
  );
}
