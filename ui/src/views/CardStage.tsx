// 卡牌鉴赏：把一个人物当成一张收藏卡，拿在手里看。
// · 拖着它歪一歪，镭射面跟着变色；手机本身倾斜也算（有陀螺仪的话）。
// · 点一下翻到背面：身边的人、经历过多少、说过的一句话。
// · 往左右甩出去就换下一位；「随机抽一张」会先洗牌再翻开。
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Fx } from '../components/Fx';
import { Icon } from '../components/Icon';
import { hueOf } from '../components/Monogram';
import { Portrait } from '../components/Portrait';
import type { Archive, Character } from '../data/types';
import { monogram } from '../lib/derive';
import { splitName, titleOf } from '../lib/format';
import { CATS, graphOf } from '../lib/graph';
import { cardIndex } from '../lib/indexes';
import { rowBy } from '../lib/lookup';
import { quotesOf, talesOf, tiesOf } from '../lib/people';
import { CARD, frameStyle, useCover } from '../lib/covers';
import { hasOriginal, sharpUrl } from '../lib/pack';
import type { Photo } from '../lib/photos';
import { CATALOG } from '../fx/catalog';
import { charge, sway } from '../fx/live';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { markBusy } from '../motion/busy';
import { closeModal, openModal } from '../motion/modals';
import { moving } from '../motion/level';
import { clamp, rubber, Spring } from '../motion/spring';
import { openFrom } from '../motion/unfold';
import { useMi } from '../store';
import { useCast } from './Skills';

export function CardStage() {
  const deck = useMi((s) => s.deck);
  const openDeck = useMi((s) => s.openDeck);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (deck && !d.open) { markBusy(400); openModal(d); } if (!deck && d.open) closeModal(d); }, [deck]);
  useLayoutEffect(() => { const d = ref.current; return () => { if (d) closeModal(d); }; }, []);
  return (
    <dialog ref={ref} className="cardstage" aria-label="卡牌鉴赏" onCancel={(e) => { e.preventDefault(); openDeck(null); }}>
      <button type="button" className="close" aria-label="收起卡牌" onClick={() => openDeck(null)}>×</button>
      {deck && <Deck key={deck.ids.length + deck.at} ids={deck.ids} at={deck.at} />}
    </dialog>
  );
}

function Deck({ ids, at }: { ids: string[]; at: string }) {
  const a = useMi((s) => s.archive);
  const openDeck = useMi((s) => s.openDeck), openRecord = useMi((s) => s.openRecord), openCover = useMi((s) => s.openCover);
  const [i, setI] = useState(() => Math.max(0, ids.indexOf(at)));
  const [dealing, setDealing] = useState(false);
  const table = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const s = useRef({ x: new Spring(0, 170, 21), y: new Spring(0, 170, 21), rx: new Spring(0, 150, 15), ry: new Spring(0, 150, 15), turn: new Spring(0, 120, 16), on: new Spring(0.2, 60, 14), raf: 0, last: 0, held: false, gx: 0, gy: 0, told: 0, a: 0, up: 0 }).current;

  const draw = useCallback(() => {
    const el = hand.current;
    if (!el) return;
    const ry = s.ry.x + s.gx, rx = s.rx.x + s.gy;
    el.style.transform = `translate3d(${s.x.x.toFixed(1)}px, ${s.y.x.toFixed(1)}px, 0) rotateZ(${(s.x.x * 0.045).toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateY(${(ry + s.turn.x).toFixed(2)}deg)`;
    // 卡外头那一层跟着手一起走，卡里卡外还是同一件东西；歪了多少、拎起来多高也告诉特效
    const near = Math.abs(s.x.x) < innerWidth * 0.6, deck = table.current?.querySelector<HTMLElement>('.fx-deck'), now = performance.now(), a = near ? clamp(ry * 0.018 + s.x.x * 0.0009, -0.6, 0.6) : 0, up = Math.max(0, -s.y.x);
    if (deck) deck.style.transform = near ? `translate3d(${s.x.x.toFixed(1)}px, ${s.y.x.toFixed(1)}px, 0) rotateZ(${(s.x.x * 0.045).toFixed(2)}deg)` : '';
    if (now - s.told > 40 && (Math.abs(a - s.a) > 0.012 || Math.abs(up - s.up) > 2)) { s.told = now; s.a = a; s.up = up; for (const f of table.current?.querySelectorAll<HTMLElement>('.fx') || []) sway(f, a, up); }
    // 反光只挪位置、改浓淡，不用整张重画
    const foil = el.querySelector<HTMLElement>('.cs-foil'), glare = el.querySelector<HTMLElement>('.cs-glare');
    if (!foil || !glare) return;
    const fx = clamp(ry / 36, -0.5, 0.5), fy = clamp(-rx / 36, -0.5, 0.5), pic = foil.dataset.pic === '1';
    foil.style.opacity = clamp((pic ? 0.02 : 0.1) + s.on.x * (pic ? 0.4 : 0.5), 0, 1).toFixed(3);
    glare.style.opacity = clamp(0.18 + s.on.x * 0.62, 0, 1).toFixed(3);
    (foil.firstElementChild as HTMLElement).style.transform = `translate3d(${(fx * 60).toFixed(2)}%, ${(-fy * 48).toFixed(2)}%, 0)`;
    (glare.firstElementChild as HTMLElement).style.transform = `translate3d(${(fx * 46).toFixed(2)}%, ${(fy * 46).toFixed(2)}%, 0)`;
  }, [s]);
  const kick = useCallback(() => {
    if (s.raf) return;
    s.last = performance.now();
    const tick = (now: number) => {
      const dt = (now - s.last) / 1000; s.last = now;
      const all = [s.x, s.y, s.rx, s.ry, s.turn, s.on];
      for (const x of all) x.step(dt);
      draw();
      markBusy(120);
      s.raf = s.held || all.some((x) => !x.still(0.03)) ? requestAnimationFrame(tick) : 0;
    };
    s.raf = requestAnimationFrame(tick);
  }, [s, draw]);
  useEffect(() => () => cancelAnimationFrame(s.raf), [s]);

  // 换了一张：手上这张的位置归零（甩出去的那张自己滑走），翻回正面
  const jump = useCallback((to: number, keep = false) => {
    if (to < 0 || to >= ids.length) return;
    setI(to);
    for (const k of [s.x, s.y, s.rx, s.ry]) k.set(0);
    if (!keep) s.turn.set(0);
    kick();
  }, [ids.length, s, kick]);
  const flip = useCallback(() => {
    buzz('tap');
    const now = Math.round(s.turn.to / 180) * 180;
    s.turn.to = now + 180;
    if (!moving()) s.turn.set(s.turn.to);
    s.on.x = Math.max(s.on.x, 0.9);
    kick();
  }, [s, kick]);

  /* 手指 */
  const ult = useCast('characters', ids[i]), fire = useRef(ult?.fire);
  fire.current = ult?.fire;
  /** 按住不动：蓄力。攒满了松手就放招；手一挪就算了 */
  const power = useRef({ v: 0, raf: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined, full: false, tick: 0 }).current;
  const glow = useCallback((v: number) => { const t = table.current; if (!t) return; t.style.setProperty('--pow', v.toFixed(3)); t.toggleAttribute('data-full', v >= 1); for (const el of t.querySelectorAll<HTMLElement>('.fx')) charge(el, v); }, []);
  const ease0 = useCallback(() => { clearTimeout(power.timer); cancelAnimationFrame(power.raf); power.full = false; if (power.v) { power.v = 0; glow(0); } }, [power, glow]);
  const windUp = useCallback(() => {
    if (!fire.current || !moving()) return;
    let t0 = 0; power.tick = 0;
    const step = (now: number) => {
      t0 ||= now; power.v = clamp((now - t0) / 780, 0.01, 1);
      glow(power.v);
      if (Math.floor(power.v * 6) > power.tick) { power.tick = Math.floor(power.v * 6); buzz(power.v >= 1 ? 'thud' : 'tick'); }
      if (power.v < 1) { power.raf = requestAnimationFrame(step); return; }
      power.full = true;
      const r = hand.current?.getBoundingClientRect();
      if (r && ult) burstAt(hand.current, { bits: CATALOG[ult.aura.main].bits, hue: ult.aura.hue, n: 22, power: 300, size: 8, spread: r.width * 0.7 });
    };
    power.raf = requestAnimationFrame(step);
  }, [power, glow, ult]);
  useEffect(() => ease0, [ease0]);
  const g = useRef<{ id: number; x: number; y: number; t: number; px: number; vx: number; pt: number; r: DOMRect; moved: boolean; /** 来回晃：正往哪头走、走到了哪儿、哪几下掉的头 */ way: number; peak: number; turns: number[] } | null>(null);
  const spent = useRef(false); // 这一下已经用来翻面了：随后补来的点击别再落到背面的头像上，不然会跳去别人那张
  const down = (e: React.PointerEvent) => {
    spent.current = false;
    if (!e.isPrimary || dealing || (e.target as HTMLElement).closest('button')) return;
    const r = hand.current!.getBoundingClientRect();
    g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, px: e.clientX, vx: 0, pt: e.timeStamp, r, moved: false, way: 0, peak: e.clientX, turns: [] };
    e.currentTarget.setPointerCapture(e.pointerId);
    s.held = true; s.on.to = 1;
    lean(e.clientX, e.clientY);
    kick();
    ease0();
    power.timer = setTimeout(windUp, 340);
  };
  const lean = (x: number, y: number) => {
    const r = g.current!.r;
    s.ry.to = clamp((x - r.left) / r.width - 0.5, -0.6, 0.6) * 30;
    s.rx.to = clamp(0.5 - (y - r.top) / r.height, -0.6, 0.6) * 24;
  };
  const move = (e: React.PointerEvent) => {
    const h = g.current;
    if (!h || e.pointerId !== h.id) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y, dt = Math.max(1, e.timeStamp - h.pt);
    h.vx = h.vx * 0.6 + ((e.clientX - h.px) / dt) * 0.4; h.px = e.clientX; h.pt = e.timeStamp;
    // 一秒里来回掉头三次：这是在晃卡。看走了多远，不看多快：手机卡顿时也认得出来
    const run = e.clientX - h.peak;
    if (h.way && run * h.way > 0) h.peak = e.clientX;
    else if (Math.abs(run) > 26) {
      if (h.way) h.turns = [...h.turns, e.timeStamp].filter((t) => e.timeStamp - t < 1000);
      h.way = Math.sign(run); h.peak = e.clientX;
      if (h.turns.length >= 3) { h.turns = []; buzz('thud'); for (const f of table.current!.querySelectorAll<HTMLElement>('.fx')) sway(f, s.a, s.up, true); }
    }
    if (Math.hypot(dx, dy) > 8) { h.moved = true; if (Math.hypot(dx, dy) > 18 || !power.v) ease0(); }
    lean(e.clientX, e.clientY);
    const edge = (dx < 0 && i >= ids.length - 1) || (dx > 0 && i <= 0);
    s.x.x = s.x.to = edge ? rubber(dx, 90) : dx; s.x.v = 0;
    s.y.x = s.y.to = rubber(dy, 70); s.y.v = 0;
  };
  const up = (e: React.PointerEvent) => {
    const h = g.current;
    if (!h || e.pointerId !== h.id) return;
    g.current = null;
    s.held = false;
    const dx = e.clientX - h.x, full = power.full;
    ease0();
    s.x.to = s.y.to = s.rx.to = s.ry.to = 0; s.on.to = 0.2;
    if (full && e.type === 'pointerup') { spent.current = true; kick(); return fire.current?.(); }
    if (!h.moved && e.type === 'pointerup' && e.timeStamp - h.t < 500) { spent.current = true; return flip(); }
    const go = Math.abs(dx) > h.r.width * 0.32 || (Math.abs(h.vx) > 0.5 && Math.abs(dx) > 24 && Math.sign(h.vx) === Math.sign(dx)) ? -Math.sign(dx) : 0;
    if (go && e.type === 'pointerup' && ids[i + go]) toss(go); else kick();
  };
  /** 甩出去：这张顺着手的方向飞走，下一张顶上来 */
  const toss = useCallback((go: number) => {
    buzz('tick');
    const el = hand.current;
    if (el && moving()) {
      const ghost = el.cloneNode(true) as HTMLElement;
      ghost.classList.add('tossed');
      table.current!.append(ghost);
      const t = el.style.transform || 'none';
      ghost.animate([{ transform: t, opacity: 1 }, { transform: `translate3d(${-go * innerWidth * 1.1}px, ${s.y.x * 1.6 - 30}px, 0) rotateZ(${-go * 24}deg)`, opacity: 0.9 }], { duration: 330, easing: 'cubic-bezier(.3, .4, .5, 1)', fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
      jump(i + go);
      requestAnimationFrame(() => hand.current?.parentElement?.animate([{ transform: go > 0 ? 'translateY(16px) scale(.93)' : 'translateY(10px) scale(.96)', opacity: go > 0 ? 1 : 0.4 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2, .9, .3, 1.15)' }));
    } else jump(i + go);
  }, [i, jump, s]);

  /** 随机抽一张：先洗牌，再把抽中的那张翻开 */
  const draw1 = async () => {
    if (dealing || ids.length < 2) return;
    let to = i;
    while (to === i) to = Math.floor(Math.random() * ids.length);
    if (!moving()) return jump(to);
    setDealing(true);
    const box = table.current!, backs = Array.from({ length: 5 }, () => { const b = document.createElement('i'); b.className = 'blankback'; box.append(b); return b; });
    markBusy(1500);
    await Promise.all(backs.map((b, k) => b.animate([
      { transform: 'none', opacity: 0 },
      { transform: `translate3d(${(k - 2) * 52}px, ${Math.abs(k - 2) * 10}px, 0) rotate(${(k - 2) * 9}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate3d(${(k % 2 ? 1 : -1) * 70}px, -6px, 0) rotate(${(k % 2 ? 1 : -1) * 5}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate3d(${(k % 2 ? -1 : 1) * 40}px, 4px, 0) rotate(${(k % 2 ? -1 : 1) * 3}deg)`, opacity: 1, offset: 0.78 },
      { transform: 'none', opacity: 1 },
    ], { duration: 820, delay: k * 22, easing: 'cubic-bezier(.4, .1, .3, 1)', fill: 'both' }).finished.catch(() => null)));
    if (!hand.current) return;
    s.turn.set(180); jump(to, true); s.turn.x = 180; s.turn.to = 180; draw();
    hand.current.classList.add('blind'); // 翻开之前看不到是谁
    backs.forEach((b) => b.remove());
    await new Promise((ok) => setTimeout(ok, 130));
    s.turn.to = 360; s.turn.v = 260; s.on.x = 1.2; kick();
    setTimeout(() => {
      if (!hand.current) return;
      hand.current.classList.remove('blind');
      buzz('done');
      s.turn.set(0);
      burstAt(hand.current, { bits: ['spark', 'star', 'dot'], hue: 46, n: 30, power: 420, size: 9, spread: 140 });
      setDealing(false);
      kick();
    }, 620);
  };

  /* 手机倾斜：以拿起来时的角度为准，慢慢跟着手的姿势走 */
  useEffect(() => {
    if (!moving()) return;
    let b0: number | null = null, c0 = 0;
    const on = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (b0 === null) { b0 = e.beta; c0 = e.gamma; }
      b0 += (e.beta - b0) * 0.012; c0 += (e.gamma - c0) * 0.012;
      s.gy = clamp((e.beta - b0) * -0.55, -13, 13); s.gx = clamp((e.gamma - c0) * 0.6, -15, 15);
      if (!s.raf) draw();
    };
    window.addEventListener('deviceorientation', on);
    return () => window.removeEventListener('deviceorientation', on);
  }, [s, draw]);
  // 刚拿起来：自己晃一下，光从卡面上扫过去
  useEffect(() => { if (!moving()) return; s.ry.v = 190; s.on.x = 1; kick(); }, [s, kick]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (useMi.getState().covering) return; if (e.key === 'ArrowRight' && ids[i + 1]) toss(1); if (e.key === 'ArrowLeft' && ids[i - 1]) toss(-1); if (e.key === ' ') { e.preventDefault(); flip(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [i, ids, toss, flip]);

  if (!a) return null;
  const c = rowBy<Character>(a, 'characters', ids[i]);
  // 手里这张当场翻开成档案；要是本来就是从档案里拿起来的，收起卡牌就行
  const open = () => {
    const id = ids[i], go = () => { openDeck(null); openRecord('characters', id); };
    if (useMi.getState().records.length) return go();
    openFrom({
      held: () => {
        const el = hand.current, box = el?.parentElement, r = box?.getBoundingClientRect();
        if (!el?.isConnected || !r) return null;
        const back = Math.abs(Math.round(s.turn.x / 180)) % 2 === 1;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, rx: s.rx.x + s.gy, ry: s.ry.x + s.gx, round: 20, hue: 262, depth: 1100, face: () => { const f = document.createElement('div'), c = el.firstElementChild!.cloneNode(true) as HTMLElement; f.className = 'fo-deck' + (back ? ' back' : ''); f.append(c); return f; } };
      },
      lend: (on) => { if (hand.current) hand.current.style.visibility = on ? 'hidden' : ''; },
    }, 'characters', id, go);
  };
  return (
    <>
      <div ref={table} className="cs-table" style={{ ['--aura' as string]: ult?.aura.hue ?? 44 }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (spent.current) { spent.current = false; e.stopPropagation(); } }}>
        {c && <Fx on={'characters:' + c.id} as="deck" busy />}
        {[2, 1].map((k) => ids[i + k] && <div key={k} className="cs-under" style={{ ['--k' as string]: k }} aria-hidden="true"><i className="blankback" /></div>)}
        <div className="cs-slot"><div ref={hand} className="cs-hand">{c && <Face key={c.id} a={a} c={c} no={i + 1} onOpen={open} onWho={(id) => { const to = ids.indexOf(id); if (to >= 0) jump(to); }} />}</div></div>
      </div>
      <div className="cs-foot">
        <button className="icon" aria-label="上一位" disabled={!i || dealing} onClick={() => toss(-1)}>‹</button>
        <button className="cs-draw" disabled={dealing || ids.length < 2} onClick={() => void draw1()}><Icon name="spark" size={16} />随机抽一张</button>
        <button className="icon" aria-label="下一位" disabled={i >= ids.length - 1 || dealing} onClick={() => toss(1)}>›</button>
      </div>
      <div className="cs-tools">
        <button className="cs-cover" disabled={dealing} onClick={() => openCover({ id: ids[i] })}><Icon name="photo" size={15} />换封面</button>
        {ult && <button className="cs-cast" disabled={dealing} style={{ ['--h' as string]: ult.aura.hue }} onClick={ult.fire}><Icon name="spark" size={15} />放招</button>}
      </div>
      <p className="cs-tip">{i + 1} / {ids.length} · 点一下翻面，{ult ? '按住蓄力放招，' : ''}左右甩换人{ult ? '，捏着晃一晃试试' : ''}</p>
    </>
  );
}

const Face = memo(function Face({ a, c, no, onOpen, onWho }: { a: Archive; c: Character; no: number; onOpen: () => void; onWho: (id: string) => void }) {
  useMi((s) => s.photoRev);
  const cover = cardIndex(a).cover.get(c.id), small = useCover(a.ownerId, cover), look = frameStyle(cardIndex(a).frame.get(c.id), CARD);
  const [big, setBig] = useState('');
  const [camp, setCamp] = useState<{ label: string; hue: number } | null>(null);
  const [name, also] = splitName(titleOf(c));
  // 停在这张上看一会儿，才换清楚的原图（手机里有的换得快些）；一路甩过去的不换
  useEffect(() => {
    setBig('');
    if (!cover) return;
    let alive = true;
    const row = rowBy<Photo>(a, 'character_reference_images', cover);
    const t = setTimeout(() => {
      if (!row?.storage_path || (!hasOriginal(cover) && (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData)) return;
      sharpUrl(a.ownerId, row).then((u) => alive && setBig(u), () => null);
    }, hasOriginal(cover) ? 260 : 800);
    return () => { alive = false; clearTimeout(t); };
  }, [a, cover]);
  useEffect(() => {
    const t = setTimeout(() => { const g = graphOf(a, String(c.project_id), 'people').groups.find((x) => !x.loose && x.ids.includes(c.id)); if (g) setCamp({ label: g.label, hue: g.hue }); }, 60);
    return () => clearTimeout(t);
  }, [a, c]);
  const ties = useMemo(() => tiesOf(a, c, 6), [a, c]), n = useMemo(() => talesOf(a, c), [a, c]), said = useMemo(() => { const q = quotesOf(a, c); return q[Math.floor(Math.random() * q.length)] || ''; }, [a, c]);
  const hue = hueOf(c.id);
  return (
    <div className={'cs-card' + (small ? ' pic' : '')} data-who={c.id} style={{ ['--hue' as string]: hue, ['--foil' as string]: camp?.hue ?? 205 + hue * 0.42 }}>
      <div className="cs-front">
        <span className="cs-art"><b>{monogram(name)}</b>{small && <img key={cover} src={small} alt="" draggable={false} style={look} />}{big && <img src={big} alt="" draggable={false} style={look} />}</span>
        <i className={'cs-foil f' + (hue % 4)} data-pic={small ? 1 : 0}><i /></i><i className="cs-glare"><i /></i>
        <span className="cs-frame" aria-hidden="true"><i /><i /><i /><i /></span>
        <Fx on={'characters:' + c.id} as="face" busy />
        <span className="cs-no">No.{String(no).padStart(3, '0')}</span>
        {camp && <span className="cs-camp">{camp.label}</span>}
        <div className="cs-name"><h2>{name}</h2>{also && <small>{also}</small>}<p>{c.role_label || '人物档案'}</p></div>
      </div>
      <div className="cs-back">
        <i className="cs-sigil" aria-hidden="true" />
        <h3>{name}</h3>
        <div className="cs-ring">
          <svg viewBox="-100 -100 200 200" aria-hidden="true">{ties.map((t, k) => { const q = (k / ties.length) * Math.PI * 2 - Math.PI / 2; return <line key={t.who.id} x1={Math.cos(q) * 24} y1={Math.sin(q) * 24} x2={Math.cos(q) * 56} y2={Math.sin(q) * 56} stroke={`hsl(${CATS[t.cat].hue} ${CATS[t.cat].sat}% 64%)`} strokeWidth="1.4" strokeLinecap="round" />; })}</svg>
          <span className="cs-me"><Portrait id={c.id} name={name} size="m" /></span>
          {ties.map((t, k) => { const q = (k / ties.length) * Math.PI * 2 - Math.PI / 2, [who] = splitName(titleOf(t.who)); return <button key={t.who.id} className="cs-tie" style={{ left: 50 + Math.cos(q) * 37 + '%', top: 50 + Math.sin(q) * 37 + '%', ['--ch' as string]: CATS[t.cat].hue, ['--cs' as string]: CATS[t.cat].sat + '%' }} aria-label={`${CATS[t.cat].label}：${who}`} onClick={() => onWho(t.who.id)}><Portrait id={t.who.id} name={who} size="s" /><small>{who}</small></button>; })}
          {!ties.length && <p className="cs-alone">还没记下<br />和谁有关系</p>}
        </div>
        {said && <blockquote>{said}</blockquote>}
        <div className="cb-nums"><span><b>{n.events}</b>段剧情</span><span><b>{n.worlds}</b>条世界线</span><span><b>{n.memories}</b>份记载</span></div>
        <button className="cs-open" onClick={onOpen}>翻开档案</button>
      </div>
    </div>
  );
});
