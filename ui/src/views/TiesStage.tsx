// 关系档案最上面的小舞台：几个人站在那儿，中间牵着一根线。
// 给了 near（0 远…1 近）就按这个远近站；闹翻的时候线是断断续续的。
// 拎起谁都行：线会跟着拉长、绷紧；松手弹回去。把两个人推到一起，会迸出和这段关系对应的粒子。
import { useEffect, useRef } from 'react';
import { Knot, tieBurst, tieColor } from '../components/Knot';
import { Portrait } from '../components/Portrait';
import type { Cat } from '../lib/graph';
import { burst } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { markBusy } from '../motion/busy';
import { moving } from '../motion/level';
import { clamp, Spring } from '../motion/spring';
import { RecordChip } from './RecordLink';
import type { Character } from '../data/types';

export function TiesStage({ people, cat, near: close, rift }: { people: Character[]; cat: Cat; near?: number; rift?: boolean }) {
  const box = useRef<HTMLDivElement>(null), tone = useRef(cat), want = useRef(close), stand = useRef<() => void>(undefined);
  tone.current = cat; want.current = close;
  useEffect(() => { stand.current?.(); }, [close]);
  useEffect(() => {
    const el = box.current;
    if (!el || !moving() || people.length < 2) return;
    const faces = [...el.querySelectorAll<HTMLElement>('.ts-one')], line = el.querySelector<SVGPathElement>('path.ts-line')!, svg = line.ownerSVGElement!, knot = el.querySelector<HTMLElement>('.knot');
    const pos = faces.map(() => ({ x: new Spring(0, 150, 11), y: new Spring(0, 150, 11) }));
    let home: { x: number; y: number; w: number; all: number }[] = [], raf = 0, last = 0, held = -1, sx = 0, sy = 0, near = false, moved = false;
    const measure = () => { const r = el.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); home = faces.map((f) => { const p = f.querySelector('.face')!, q = p.getBoundingClientRect(); return { x: q.left - r.left + q.width / 2, y: q.top - r.top + q.height / 2, w: q.width, all: (f as HTMLElement).offsetWidth }; }); };
    /** 这一步该站多远：最近也不让名字叠上，最远不出框 */
    const seat = (i: number) => {
      const v = want.current;
      if (v === undefined || !home.length) return 0;
      const mid = el.clientWidth / 2, lo = Math.min(1, Math.max(...home.slice(1).map((h, k) => ((h.all + home[k].all) / 2 + 6) / (h.x - home[k].x)))), hi = Math.max(1, Math.min(1.3, ...home.map((h) => (mid - h.all / 2 - 6) / Math.max(1, Math.abs(h.x - mid)))));
      return (home[i].x - mid) * (hi + (lo - hi) * v - 1);
    };
    const draw = () => {
      const at = home.map((h, i) => ({ x: h.x + pos[i].x.x, y: h.y + pos[i].y.x }));
      faces.forEach((f, i) => { f.style.transform = `translate3d(${pos[i].x.x.toFixed(1)}px, ${pos[i].y.x.toFixed(1)}px, 0) rotate(${clamp(pos[i].x.v * 0.012, -14, 14).toFixed(2)}deg)`; });
      let d = '';
      for (let i = 0; i + 1 < at.length; i++) {
        const p = at[i], q = at[i + 1], span = Math.hypot(q.x - p.x, q.y - p.y), rest = home[i + 1].x - home[i].x, sag = Math.max(0, rest * 1.12 - span) * 0.5; // 近了线就垂下来，远了绷直
        d += `M${p.x} ${p.y}Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + sag} ${q.x} ${q.y}`;
        if (i === Math.floor((at.length - 2) / 2) && knot) knot.style.transform = `translate(-50%, -50%) translate3d(${((p.x + q.x) / 2).toFixed(1)}px, ${((p.y + q.y) / 2 + sag / 2).toFixed(1)}px, 0) scale(${clamp(1.5 - (span / rest) * 0.5, 0.75, 1.5).toFixed(2)})`;
        line.style.strokeWidth = String(clamp(2.6 - (span / rest - 1) * 1.6, 1.1, 3));
      }
      line.setAttribute('d', d);
      // 碰到一起了
      let hit = false;
      for (let i = 0; i + 1 < at.length; i++) if (Math.hypot(at[i + 1].x - at[i].x, at[i + 1].y - at[i].y) < home[i].w * 0.92) { hit = true; if (!near) { buzz('thud'); const r = el.getBoundingClientRect(); burst(r.left + (at[i].x + at[i + 1].x) / 2, r.top + (at[i].y + at[i + 1].y) / 2, { ...tieBurst(tone.current), n: 22, power: 280, size: 8 }); el.dataset.met = String(Number(el.dataset.met || 0) + 1); knot?.firstElementChild?.animate([{ transform: 'none' }, { transform: 'scale(1.9)' }, { transform: 'none' }], { duration: 380 }); } }
      near = hit;
    };
    const tick = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      for (const p of pos) { p.x.step(dt); p.y.step(dt); }
      draw(); markBusy(120);
      raf = held >= 0 || pos.some((p) => !p.x.still(0.1) || !p.y.still(0.1)) ? requestAnimationFrame(tick) : 0;
    };
    /** 让这两个人往中间冲：离得越远冲得越快，保证碰得上 */
    const rush = (i: number, j: number) => { const d = home[j].x - home[i].x, v = Math.sign(d) * Math.max(500, (Math.abs(d) - home[i].w * 0.8) * 11.5); pos[i].x.v = v; pos[j].x.v = -v; };
    const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const down = (e: PointerEvent) => {
      held = faces.findIndex((f) => f.querySelector('.face')!.contains(e.target as Node));
      if (held < 0) return;
      sx = e.clientX - pos[held].x.x; sy = e.clientY - pos[held].y.x; moved = false;
      el.setPointerCapture(e.pointerId);
      kick();
    };
    const move = (e: PointerEvent) => {
      if (held < 0) return;
      const p = pos[held], x = e.clientX - sx, y = e.clientY - sy, lim = el.clientWidth * 0.72;
      if (Math.hypot(x, y) > 6) moved = true;
      p.x.v = (x - p.x.x) * 14;
      p.x.x = p.x.to = clamp(x, -lim, lim); p.y.x = p.y.to = clamp(y, -64, 64);
    };
    const up = () => {
      if (held < 0) return;
      const i = held;
      held = -1;
      pos[i].x.to = seat(i); pos[i].y.to = 0;
      // 没拖、只是点一下：往对方那边蹦一下
      if (!moved) rush(i, i + 1 < pos.length ? i + 1 : i - 1);
      kick();
    };
    // 等档案弹层滑到位再量
    let back: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => { measure(); draw(); el.classList.add('ready'); rush(0, 1); kick(); stand.current = () => { pos.forEach((p, i) => { if (i !== held) p.x.to = seat(i); }); kick(); }; back = setTimeout(() => stand.current!(), 620); }, 640);
    const ro = new ResizeObserver(() => { if (held < 0 && !raf && home.length) { faces.forEach((f) => { f.style.transform = ''; }); measure(); pos.forEach((p, i) => p.x.set(seat(i))); draw(); } });
    ro.observe(el);
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { stand.current = undefined; clearTimeout(back); clearTimeout(t); cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people.map((c) => c.id).join()]);
  return (
    <div ref={box} className={'ties-stage' + (rift ? ' rift' : '')} style={tieColor(cat)}>
      <svg aria-hidden="true"><path className="ts-line" /></svg>
      {people.map((c) => <div key={c.id} className="ts-one"><span data-land><Portrait id={c.id} name={String(c.display_name || c.canonical_name || '')} size="l" /></span><RecordChip table="characters" row={c} /></div>)}
      {people.length > 1 && <Knot cat={cat} />}
    </div>
  );
}
