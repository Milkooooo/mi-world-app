// 翻页和关页，页面这一头：趁闲把眼前这一页拓好、把上一份下一份垫好，手指一动就把这一页交给后台那张会弯的纸。
// 从手指按下到新的一页露出来，全程只有后台在画：这边换人、排版要多久，纸都不会停。
// 没有显卡、还没准备好，都返回 null，由 motion/unfold.ts 照老办法翻。
import { flushSync } from 'react-dom';
import { useMi } from '../../store';
import { isBusy, markBusy } from '../../motion/busy';
import { buzz } from '../../motion/haptic';
import { moving } from '../../motion/level';
import { topModal } from '../../motion/modals';
import { calmFx } from '../live';
import { rubLeaf, type Plan } from '../rub';
import { lookOf, padOf, type Look } from './pad';
import type { Hear, Say, Side } from './leaf.worker';
import type { Mat } from './paper';
import LeafWorker from './leaf.worker?worker&inline';

export type Next = { id: string; name: string };
type Who = { table: string; id: string };
type Keeper = { d: HTMLDialogElement; /** 眼前这页是谁 */ who(): Who | null; near(dir: Side): Next | null; /** 手里这张拓片还作不作数 */ fresh(): boolean; /** 拓完它：没开始就从头拓，拓到一半就接着拓完 */ take(): boolean; /** 手指按下来了：抓紧拓 */ hurry(): void; /** 后台那边没存货了 */ forget(): void; key: string; soon(ms: number): void; stop(): void };
type Job = { n: number; d: HTMLDialogElement; how: 'hold' | 'back' | 'turn' | 'shut'; shown: boolean; /** 新的一页已经排好 */ landed: boolean; /** 排好以后还有一件事 */ then?: () => void; on: (() => void)[]; cap: ReturnType<typeof setTimeout> };

let tries = 0, idle: ReturnType<typeof setTimeout> | undefined;
let w: Worker | null | undefined, ok = false, box: HTMLDivElement | null = null, seq = 0, job: Job | null = null, lv = -1;
const keepers = new Map<HTMLDialogElement, Keeper>(), looks = new Map<string, Look>(), kept: string[] = [], waiters = new Set<() => void>(), LV = 'mi_leaf_lv';
const say = (m: Say, give: Transferable[] = []) => w!.postMessage(m, give);
const wanted = () => { try { const v = localStorage.getItem('mi_leaf_gl') ?? localStorage.getItem('mi_fx_gl'); return v === '0' ? 0 : v === '2' || v === '3' ? 2 : 1; } catch { return 1; } };

/** 叫醒后台：建画布、调颜料都在那边，不占这边的手 */
function wake() {
  if (w !== undefined) return; w = null;
  const force = wanted(); if (!force || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype) || !('popover' in HTMLElement.prototype)) return;
  try {
    const cv = document.createElement('canvas'); box = document.createElement('div'); box.className = 'leaf'; box.popover = 'manual'; box.setAttribute('aria-hidden', 'true'); box.append(cv); document.body.append(box);
    // 上回画粗了一档的，这回再从细一档的试起
    try { lv = Math.max(0, (Number(localStorage.getItem(LV)) || 0) - 1); } catch { lv = 0; }
    w = new LeafWorker(); w.onmessage = ({ data: m }: MessageEvent<Hear>) => hear(m); w.onerror = (e) => { console.warn('翻页的后台没起来', e.message); ok = false; document.documentElement.dataset.miLeaf = 'err'; if (job) close(job); };
    const off = cv.transferControlToOffscreen(); say({ k: 'cv', cv: off, force: force > 1, lv }, [off]);
  } catch (e) { console.warn('翻页用不了显卡', e); w = null; }
}
/** 还没点开谁的时候就趁闲叫醒：调颜料这份力气活，别跟翻开档案的动画、开场那一招撞在一块儿 */
export function rouse(): () => void {
  let t: ReturnType<typeof setTimeout>; const look = () => { if (w !== undefined) return; if (!moving() || document.hidden || isBusy() || topModal()) t = setTimeout(look, 900); else wake(); };
  t = setTimeout(look, 2600); return () => clearTimeout(t);
}
function hear(m: Hear) {
  if (m.k === 'up') { ok = m.ok; document.documentElement.dataset.miLeaf = ok ? 'gl' : 'dom'; if (ok) for (const k of keepers.values()) k.soon(60); else { w?.terminate(); w = null; box?.remove(); box = null; } }
  else if (m.k === 'gone') { // 画布被收走了：整套重来，最多三回
    ok = false; if (job) close(job); w?.terminate(); box?.remove(); box = null; kept.length = 0; whole.clear(); for (const k of keepers.values()) k.forget(); w = ++tries < 4 ? undefined : null; for (const k of keepers.values()) k.soon(1200);
  } else if (m.k === 'lv') { try { localStorage.setItem(LV, String(m.lv)); } catch { /* 记不住就下次再量 */ } }
  else if (m.k === 'shown') { if (job?.n === m.n) { job.shown = true; for (const f of job.on.splice(0)) f(); } }
  else if (m.k === 'over') { if (m.frames) tries = 0; if (box && m.frames) { box.dataset.ms = m.ms.toFixed(1); box.dataset.gap = String(m.gap); box.dataset.frames = String(m.frames); } if (job?.n === m.n) close(job); }
}
/** 这一出演完了：画布收起来 */
function close(j: Job) {
  if (job !== j) return; job = null; calmFx(false); clearTimeout(j.cap); try { box?.hidePopover(); } catch { /* 本来就没开 */ } if (box) { delete box.dataset.how; }
  delete document.documentElement.dataset.miTurning; for (const f of j.on.splice(0)) f(); for (const f of [...waiters]) f(); waiters.clear(); keepers.get(j.d)?.soon(200);
  // 关上档案好一会儿没再打开：把占着的显存还回去
  if (j.how === 'shut') { clearTimeout(idle); idle = setTimeout(() => { if (job || [...keepers.values()].some((k) => k.d.open)) return; for (const id of kept.splice(0)) say({ k: 'drop', id }); whole.clear(); for (const s of [1, -1] as Side[]) say({ k: 'under', side: s, pic: null }); say({ k: 'rest' }); for (const k of keepers.values()) k.forget(); }, 20000); }
}
function open(d: HTMLDialogElement, how: Job['how'], mat: string): Job {
  // 上一页翻得差不多了：让它自己在上面走完；还没露底的就收掉
  if (job?.how === 'turn' && job.landed) { clearTimeout(job.cap); for (const f of job.on.splice(0)) f(); } else if (job) { say({ k: 'hush' }); close(job); }
  clearTimeout(idle); calmFx(true);
  const j: Job = { n: ++seq, d, how, shown: false, landed: false, on: [], cap: setTimeout(() => close(j), 6000) }; job = j;
  if (box) { box.dataset.how = how; box.dataset.mat = mat; try { box.showPopover(); } catch { /* 已经开着 */ } } return j;
}
const recap = (j: Job, ms: number) => { clearTimeout(j.cap); j.cap = setTimeout(() => { if (job === j) { say({ k: 'hush' }); close(j); } }, ms); };
/** 等画布上真的有东西了再动底下的；后台要是卡住了也不能干等 */
const seen = (j: Job, cap: number) => new Promise<void>((go) => { if (j.shown) return go(); const t = setTimeout(go, cap); j.on.push(() => { clearTimeout(t); go(); }); });
const frames = (k: number) => new Promise<void>((go) => { const f = () => (k-- > 0 ? void requestAnimationFrame(f) : go()); const t = setTimeout(() => { k = 0; go(); }, 200); f(); void t; });

/* ---------- 颜色和材质 ---------- */
type RGB = [number, number, number];
const TONE: Record<Mat, RGB> = { paper: [0.72, 0.62, 0.95], bolt: [0.72, 0.5, 1], light: [0.62, 0.76, 0.98], water: [0.25, 0.66, 0.95], ice: [0.55, 0.8, 1], fire: [1, 0.45, 0.15], metal: [0.62, 0.72, 0.85], earth: [0.8, 0.58, 0.32], wind: [0.55, 0.85, 0.8], grass: [0.4, 0.78, 0.42], void: [0.55, 0.32, 0.92] };
const hueOf = ([r, g, b]: RGB) => { const a = Math.max(r, g, b), d = a - Math.min(r, g, b) || 1; return (((a === r ? (g - b) / d : a === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60) + 360) % 360; };
const hsl = (h: number, s: number, l: number): RGB => { const f = (n: number) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const rgbOf = (css: string): RGB => { const c = new OffscreenCanvas(1, 1).getContext('2d')!; c.fillStyle = css; c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return [r / 255, g / 255, b / 255]; };
const matOf = (d: HTMLElement): Mat => (d.dataset.manner as Mat | undefined) || 'paper';
/** 本来就是这个元素的颜色：用调好的那支；差得远的（紫色的火、红色的水）用 TA 自己的 */
function tone(d: HTMLElement): RGB { const m = matOf(d), t = TONE[m], h = parseFloat(d.style.getPropertyValue('--mn-h')); if (Number.isNaN(h)) return t; const s = parseFloat(d.style.getPropertyValue('--mn-s')) / 100 || 0.6, gap = Math.abs(((h - hueOf(t) + 540) % 360) - 180), own = hsl(h, Math.min(0.95, Math.max(0.3, s)), 0.62), k = gap < 26 ? 0.25 : 1; return [0, 1, 2].map((i) => t[i] + (own[i] - t[i]) * k) as RGB; }

/* ---------- 趁闲准备 ---------- */
const night = () => document.documentElement.dataset.miTheme === 'night';
const view = (d: HTMLElement) => { const r = d.getBoundingClientRect(), y = Math.max(0, r.top); return { x: r.left, y, w: r.width, h: Math.min(innerHeight, r.bottom) - y }; };
const fine = () => Math.min(2.75, Math.max(1, devicePixelRatio || 1));
/** 这份档案开着的时候照看着它。返回怎么收走 */
export function tend(d: HTMLDialogElement, o: Pick<Keeper, 'who' | 'near'>): () => void {
  if (!moving()) return () => undefined;
  let dirty = true, at = '', last: Who | null = null, timer: ReturnType<typeof setTimeout> | undefined, dead = false, pads = '';
  /** 正在关的时候名单已经空了：认最后那位 */
  const who = () => (last = o.who() || last);
  const now = () => { const r = view(d), q = who(); return q ? [q.table, q.id, Math.round(d.scrollTop), Math.round(r.y), Math.round(r.w), Math.round(r.h), night() ? 1 : 0, matOf(d)].join('|') : ''; };
  const calm = () => !dead && ok && d.open && !document.hidden && topModal() === d && !d.matches('.closing, .folding') && moving();
  /* 拓页面是一小片一小片干的：手机忙着别的（滚动、放招）时一帧也不耽误 */
  type Doing = { it: ReturnType<typeof rubLeaf>; at: string; R: ReturnType<typeof view>; q: Who; ms: number; max: number };
  let doing: Doing | null = null;
  const begin = () => { if (doing && !dirty && doing.at === now()) return true; doing = null; const q = who(), R = view(d); if (!calm() || !q || R.w < 120 || R.h < 200) return false; dirty = false; doing = { it: rubLeaf(d, R, fine()), at: now(), R, q, ms: 0, max: 0 }; return true; };
  /** 干活干到 ms 毫秒就歇 */
  const step = (ms: number) => { const j = doing; if (!j) return; const t0 = performance.now(); let r = j.it.next(); while (!r.done && performance.now() - t0 < ms) r = j.it.next(); const t = performance.now() - t0; j.ms += t; j.max = Math.max(j.max, t); if (!r.done) return; doing = null; if (r.value) keep(j, r.value); else dirty = true; };
  const slice = (ms: number, gap: number) => { timer = setTimeout(() => { if (dead || !doing) return; if (dirty || !calm() || doing.at !== now()) { doing = null; dirty = true; return K.soon(170); } step(ms); if (doing) slice(ms, gap); else K.soon(30); }, gap); };
  const keep = ({ q, R, at: was, ms, max }: Doing, got: { pic: ImageBitmap; plan: Plan }) => {
      at = was; if (box) { box.dataset.rub = String(Math.round(ms)); box.dataset.slice = String(Math.round(max)); }
      const id = [q.table, q.id, night() ? 1 : 0].join(':'); K.key = id;
      say({ k: 'page', id, pic: got.pic, s: { w: innerWidth, h: innerHeight, top: devicePixelRatio || 1, R: [R.x, R.y, R.w, R.h], day: !night(), tint: tone(d), paper: rgbOf(getComputedStyle(d).backgroundColor) } }, [got.pic]);
      const i = kept.indexOf(id); if (i >= 0) kept.splice(i, 1); kept.push(id); whole.delete(id); if (was.split('|')[2] === '0') { whole.set(id, R.w + 'x' + R.h); looks.set(q.table + (night() ? 1 : 0), lookOf(d, R, got.plan)); } while (kept.length > 4) { const old = kept.shift()!; whole.delete(old); say({ k: 'drop', id: old }); }
  };
  const K: Keeper = {
    d, ...o, key: '',
    fresh: () => !dirty && !!at && at === now(),
    take() { if (!begin()) return false; while (doing) step(1e4); return K.fresh(); },
    hurry() { if (!ok || (job && !job.landed) || K.fresh() || !begin()) return; clearTimeout(timer); slice(14, 0); },
    forget() { at = ''; pads = ''; dirty = true; doing = null; },
    soon(ms) { clearTimeout(timer); timer = setTimeout(work, ms); },
    stop() { dead = true; clearTimeout(timer); },
  };
  /** 上一份、下一份各垫什么 */
  async function lay() {
    const q = o.who(); if (!q) return; const L = looks.get(q.table + (night() ? 1 : 0)), R = view(d), both = ([1, -1] as Side[]).map((s) => [s, o.near(s)] as const), key = (s: Next) => [q.table, s.id, night() ? 1 : 0].join(':'), is = both.map(([s, p]) => s + (p ? key(p) + (whole.has(key(p)) ? '*' : '') : '')).join() + '|' + !!L; const set = () => { if (box && K.fresh()) box.dataset.ready = q.id; }; if (is === pads) return set(); pads = is;
    for (const [side, p] of both) {
      if (!p) { say({ k: 'under', side, pic: null }); continue; } if (whole.get(key(p)) === R.w + 'x' + R.h) { say({ k: 'under', side, pic: null, id: key(p) }); continue; }
      const pic = L && L.w === R.w ? await padOf(L, useMi.getState().archive, q.table, p.id, p.name, Math.min(1.8, fine())) : null; if (dead || pads !== is) { pic?.close(); return; } say({ k: 'under', side, pic }, pic ? [pic] : []); await new Promise((go) => setTimeout(go, 40));
    }
    set();
  }
  function work() {
    if (dead || !d.open) return; if (w === undefined) { wake(); return; } if (!ok) return;
    // 手指正按着、页面正滑着、正翻着：等停下来
    if (!calm() || job?.how === 'hold' || job?.how === 'back' || job?.how === 'shut' || (job && !job.landed) || (!job && isBusy())) return K.soon(180);
    if (K.fresh()) return void lay(); if (begin()) slice(7, 12);
  }
  const mark = (ms: number) => () => { dirty = true; if (box) delete box.dataset.ready; K.soon(ms); }; let tapped: ReturnType<typeof setTimeout> | undefined;
  const onScroll = mark(170), onTap = () => { clearTimeout(tapped); tapped = setTimeout(mark(120), 300); /* 点的可能就是关闭：先别急着说这张作废 */ }, seer = new MutationObserver((L) => { if (L.some((m) => !(m.target as Element).closest?.('.mn, .toast, .stay, .entrance, .play'))) mark(240)(); });
  const onDown = (e: PointerEvent) => { if (e.isPrimary) setTimeout(K.hurry, 0); }; d.addEventListener('pointerdown', onDown, { passive: true });
  d.addEventListener('scroll', onScroll, { passive: true }); d.addEventListener('click', onTap, { passive: true }); addEventListener('resize', onScroll); d.addEventListener('load', onScroll, true);
  seer.observe(d, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['open', 'aria-expanded', 'aria-pressed', 'src', 'data-manner'] });
  keepers.set(d, K); K.soon(w === undefined ? 700 : 320);
  return () => { K.stop(); clearTimeout(tapped); seer.disconnect(); d.removeEventListener('pointerdown', onDown); d.removeEventListener('scroll', onScroll); d.removeEventListener('click', onTap); removeEventListener('resize', onScroll); d.removeEventListener('load', onScroll, true); if (keepers.get(d) === K) keepers.delete(d); if (job?.d === d && job.how !== 'shut') { say({ k: 'hush' }); close(job); } };
}
/** 哪几页是没往下翻、整整齐齐拓下来的（能直接垫在底下），多大 */
const whole = new Map<string, string>();
/** 现在能不能用；手里没有这一页的新拓片就当场拓一张 */
function ready(d: HTMLDialogElement): Keeper | null {
  const K = keepers.get(d); if (!ok || !K || document.hidden || !moving()) return null;
  if (job && (job.how === 'shut' || ((job.how === 'turn') && !job.landed))) return null;
  return K.fresh() || K.take() ? K : null;
}
/** 正翻着、新的一页还没露面：这时候再划一下不算 */
export const turning = () => !!job && job.how === 'turn' && !job.landed;
/** 能不能用显卡翻 */
export const able = () => ok;
/** 新的一页露面以后马上做（接着划了第二下） */
export function afterLand(f: () => void) { if (job && turning()) job.then = f; else f(); }
/** 等翻完了再做（开场那一招别和翻页抢）。返回怎么取消 */
export function afterTurn(f: () => void): () => void { if (!job) { f(); return () => undefined; } waiters.add(f); return () => { waiters.delete(f); }; }

/* ---------- 掀、翻、合 ---------- */
export type Grip = { to(k: number, y: number, lit: boolean): void; /** 松手，翻过去：v 手指多快（像素每毫秒，往里拽是正的） */ go(v: number, commit: () => void): void; back(v: number): void };
const seedOf = () => Math.random();
/** 手指横着划起来了：这一页交给那张会弯的纸 */
export function grip(d: HTMLDialogElement, dir: Side, y: number, real: boolean, slow = false): Grip | null {
  const K = ready(d); if (!K) return null; const R = view(d), mid = R.y + R.h / 2, j = open(d, 'hold', matOf(d)), mine = () => job === j; let last = y; document.documentElement.dataset.miTurning = '';
  say({ k: 'hold', n: j.n, id: K.key, dir, y: y - mid, real, slow }); markBusy(400);
  return {
    to(k, yy, lit) { if (!mine()) return; last = yy; say({ k: 'to', x: k, y: yy - mid, lit }); markBusy(300); },
    go(v, commit) { if (!mine()) return void commit(); j.how = 'turn'; if (box) box.dataset.how = 'turn'; say({ k: 'go', n: j.n, id: K.key, mat: matOf(d), seed: seedOf(), dir, y: last - mid, v }); void land(j, matOf(d), commit); },
    back(v) { if (!mine()) return; j.how = 'back'; if (box) box.dataset.how = 'back'; say({ k: 'back', v }); recap(j, 1600); },
  };
}
/** 点按钮翻页：没有手指，从平的开始 */
export function flip(d: HTMLDialogElement, dir: Side, commit: () => void): boolean {
  const K = ready(d); if (!K) return false; const j = open(d, 'turn', matOf(d)), R = view(d); document.documentElement.dataset.miTurning = '';
  say({ k: 'go', n: j.n, id: K.key, mat: matOf(d), seed: seedOf(), dir, y: R.h * 0.22, v: 0 }); void land(j, matOf(d), commit); return true;
}
const THUD: Partial<Record<Mat, number>> = { ice: 170, earth: 150, void: 80, metal: 40 };
/** 底下换成新的一页：等纸盖严了再换，排好、封面解好了再让它露面 */
async function land(j: Job, mat: Mat, commit: () => void) {
  markBusy(1300); recap(j, 5000); buzz('tap'); if (THUD[mat]) setTimeout(() => buzz('thud'), THUD[mat]);
  await seen(j, 260); const { d } = j; d.dataset.enter = 'still'; flushSync(commit); d.scrollTop = 0;
  const pics = [...d.querySelectorAll<HTMLImageElement>('.poster img, .rhead img')].map((i) => i.decode().catch(() => undefined)); await Promise.race([Promise.all(pics), new Promise((go) => setTimeout(go, 220))]); await frames(2);
  if (job !== j) { /* 半路被叫停了：排着队的那一下还是要翻 */ if (j.then && keepers.has(d) && d.open) j.then(); return; } j.landed = true; say({ k: 'bare' }); if (j.then) j.then(); else keepers.get(d)?.soon(130);
}
/** 关上：这一页照 TA 的脾气走，底下的列表马上就能摸到。wait 好了就可以真的关掉面板 */
export function shut(d: HTMLDialogElement): { ms: number; end: () => void; wait: Promise<void> } | null {
  const K = ready(d); if (!K) return null; const mat = matOf(d), j = open(d, 'shut', mat), was = d.style.opacity; markBusy(900); recap(j, 4000); if (THUD[mat]) setTimeout(() => buzz('thud'), THUD[mat]);
  say({ k: 'shut', n: j.n, id: K.key, mat, seed: seedOf() });
  const wait = seen(j, 320).then(() => { d.style.opacity = '0'; d.dataset.gone = ''; return new Promise<void>((go) => setTimeout(go, 150)); });
  return { ms: 0, wait, end: () => { d.style.opacity = was; delete d.dataset.gone; } };
}
