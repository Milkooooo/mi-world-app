// 翻纸的后台：自己一根弦、自己一块画布。页面那边正忙着换人、排版的时候，纸照样一帧不落地走。
// 手指按着：纸追着手指弯；松手：从这一刻的弯度和快慢接着走；没过线：弹回去摊平。
import type { Move, Pose, Run } from './moves';
import { shutPose } from './moves';
import type { Mat } from './paper';
import { liftBy, Press, type Sheet, type Under } from './press';

export type Side = -1 | 1;
export type Say =
  | { k: 'cv'; cv: OffscreenCanvas; force: boolean; lv: number }
  | { k: 'page'; id: string; pic: ImageBitmap; s: Sheet }
  | { k: 'drop'; id: string }
  | { k: 'under'; side: Side; pic: ImageBitmap | null; /** 去过的那一页：直接垫它 */ id?: string }
  | { k: 'hold'; n: number; id: string; dir: Side; y: number; /** 那头真有一页吗 */ real: boolean; /** 慢慢掀（提示用） */ slow?: boolean }
  | { k: 'to'; x: number; y: number; lit: boolean }
  | { k: 'go'; n: number; id: string; mat: Mat; seed: number; dir: Side; y: number; /** 手指多快，像素每毫秒，往里拽是正的 */ v: number }
  | { k: 'shut'; n: number; id: string; mat: Mat; seed: number }
  | { k: 'back'; v: number }
  | { k: 'bare' }
  | { k: 'hush' };
export type Hear = { k: 'up'; ok: boolean } | { k: 'shown'; n: number } | { k: 'over'; n: number; /** 平均一帧几毫秒 */ ms: number } | { k: 'lv'; lv: number };

/** 一个屏幕像素画几个点：从最细的起，跟不上就细一档一档让 */
const LEVELS = [2.75, 2.25, 1.8, 1.35, 1, 0.7];
const post = (m: Hear) => (self as unknown as Worker).postMessage(m), now = () => performance.now();
let press: Press | null = null, top = 1, lv = 0, run: Play | null = null, spin = 0, last = 0;
type Play = { n: number; how: 'hold' | 'back' | 'go' | 'shut'; dir: Side; real: boolean; slow: boolean; x: number; want: number; y: number; wy: number; v: number; lit: number; on: boolean; t: number; r: Run | null; m: Move | null; bare: number; baring: boolean; drawn: number; sum: number; cnt: number };

const scale = () => Math.min(top, LEVELS[lv]);
const poseAt = (p: Play, x = p.x): Pose => { const [, , w, h] = press!.s!.R, q = liftBy(Math.max(0, x), p.dir, p.y, w, h, p.real); return { n: q.n, F: q.F, r: q.r, v: 0, at: [p.dir > 0 ? w / 2 - 34 : 34 - w / 2, p.y] }; };
function frame() {
  const p = run, g = press; spin = 0; if (!p || !g || g.lost) return;
  const at = now(), raw = at - last, dt = Math.min(0.05, Math.max(0.001, raw / 1000)); last = at;
  if (p.drawn > 1 && raw < 400) { p.sum += raw; p.cnt++; }
  if (p.how === 'hold') { const k = 1 - Math.exp(-dt / (p.slow ? 0.17 : 0.024)); p.x += (p.want - p.x) * k; p.y += (p.wy - p.y) * (1 - Math.exp(-dt / 0.09)); p.lit += ((p.on ? 1 : 0) - p.lit) * (1 - Math.exp(-dt / 0.06)); }
  if (p.how === 'back') { const w = 19; p.v += (-w * w * p.x - 2 * w * p.v) * dt; p.x += p.v * dt; p.lit *= Math.exp(-dt / 0.05); if (p.x < 0.6 && Math.abs(p.v) < 40) return done(p); }
  if (p.how === 'hold' || p.how === 'back') { const q = poseAt(p); g.lift(q, p.dir, p.lit); }
  else { if (p.drawn) p.t += dt; if (p.baring) p.bare = Math.min(1, p.bare + dt / 0.18); if (p.t >= p.m!.T && (p.bare >= 1 || p.how === 'shut' || p.t > p.m!.T + 2)) return done(p); g.play(p.m!, p.r!, Math.min(p.t, p.m!.T), p.how === 'shut' ? 0 : p.dir, p.bare); }
  if (++p.drawn === 2) post({ k: 'shown', n: p.n });
  go();
}
const go = () => { if (!spin) spin = requestAnimationFrame(frame); };
function done(p: Play) { press!.wipe(); run = null; const ms = p.cnt ? p.sum / p.cnt : 0; /* 跟不上：下回画粗一档 */ if (p.cnt > 10 && ms > 21 && lv < LEVELS.length - 1 && LEVELS[lv + 1] >= 0.7) { while (LEVELS[lv] >= top && lv < LEVELS.length - 2) lv++; lv++; post({ k: 'lv', lv }); } post({ k: 'over', n: p.n, ms }); }
function start(p: Partial<Play> & Pick<Play, 'n' | 'how' | 'dir'>, id: string): Play | null {
  const g = press; if (!g || g.lost || !g.use(id)) return null; top = Math.max(0.5, g.s!.top); g.size(g.s!.w, g.s!.h, scale());
  run = { real: true, slow: false, x: 0, want: 0, y: 0, wy: 0, v: 0, lit: 0, on: false, t: 0, r: null, m: null, bare: 0, baring: false, drawn: 0, sum: 0, cnt: 0, ...p }; last = now(); go(); return run;
}
self.onmessage = ({ data: m }: MessageEvent<Say>) => {
  if (m.k === 'cv') { lv = m.lv; try { press = new Press(m.cv); if (!m.force && !press.real) press = null; } catch { press = null; } if (!press) return post({ k: 'up', ok: false }); const warm = () => { if (press!.warm()) setTimeout(warm, 40); else post({ k: 'up', ok: !press!.lost }); }; return void setTimeout(warm, 0); }
  const g = press; if (!g) return;
  if (m.k === 'page') { g.load(m.id, m.pic, m.s); m.pic.close(); return; }
  if (m.k === 'drop') return g.drop(m.id);
  if (m.k === 'under') { g.under(m.side, m.pic, m.id); m.pic?.close(); return; }
  if (m.k === 'hold') { if (!start({ n: m.n, how: 'hold', dir: m.dir, y: m.y, wy: m.y, real: m.real, slow: !!m.slow }, m.id)) post({ k: 'over', n: m.n, ms: 0 }); return; }
  if (m.k === 'to') { if (run?.how === 'hold') { run.want = m.x; run.wy = m.y; run.on = m.lit; } return; }
  if (m.k === 'back') { if (run?.how === 'hold') { run.how = 'back'; run.v = Math.max(-1600, Math.min(600, m.v * 1000)); } return; }
  if (m.k === 'bare') { if (run) run.baring = true; return; }
  if (m.k === 'hush') { if (run) { const n = run.n; run = null; g.wipe(); post({ k: 'over', n, ms: 0 }); } return; }
  const was = run?.how === 'hold' && run.n === m.n ? run : null, size = () => { const [, , w, h] = g.s!.R; return { w, h }; };
  if (m.k === 'shut') { const p = start({ n: m.n, how: 'shut', dir: 1 }, m.id); if (!p) return post({ k: 'over', n: m.n, ms: 0 }); const { w, h } = size(); p.r = { mat: m.mat, shut: true, w, h, from: shutPose(m.mat, w, h), seed: m.seed }; p.m = g.plan(p.r); return; }
  const p = was || start({ n: m.n, how: 'go', dir: m.dir, y: m.y, wy: m.y }, m.id); if (!p) return post({ k: 'over', n: m.n, ms: 0 });
  const { w, h } = size();
  // 从手指松开的这个弯度、这个快慢接着走
  const a = poseAt(p), b = poseAt(p, p.x + 1), v = Math.max(0, m.v) * 1000 * (b.F - a.F); p.how = 'go'; p.t = 0; p.r = { mat: m.mat, shut: false, w, h, from: { ...a, v }, seed: m.seed }; p.m = g.plan(p.r); p.drawn = Math.max(p.drawn, was ? 1 : 0); go();
};
export type { Under };
