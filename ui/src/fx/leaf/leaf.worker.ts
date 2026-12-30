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
  | { k: 'hush' }
  | { k: 'rest' }
  | { k: 'lose' /* 只给测试用：装作显卡把画布收走了 */ }
  | { k: 'when' /* 只给测试用：最近这些帧都是什么时候画的 */ };
export type Hear = { k: 'up'; ok: boolean } | { k: 'shown'; n: number } | { k: 'over'; n: number; /** 平均一帧几毫秒 */ ms: number; /** 最久的一次停顿 */ gap?: number; frames?: number } | { k: 'lv'; lv: number } | { k: 'gone' } | { k: 'when'; at: number[] };

/** 一个屏幕像素画几个点：从最细的起，跟不上就细一档一档让 */
const LEVELS = [2.75, 2.25, 1.8, 1.35, 1, 0.7];
/** 每种纸先偷偷画一小张：显卡有一半的准备活儿要到真画第一笔时才干，别留到手指底下 */
const PRIME: Mat[] = ['ice', 'bolt', 'metal', 'water', 'void', 'fire', 'light', 'earth', 'wind', 'grass', 'paper'];
const post = (m: Hear) => (self as unknown as Worker).postMessage(m), now = () => performance.now();
/** 上一页还没走完，手指又掀起了下一页：让它在上面赶紧走完，不用一下子没了 */
let ghost: Play | null = null;
let press: Press | null = null, top = 1, lv = 0, run: Play | null = null, spin = 0, last = 0;
type Play = { n: number; id: string; how: 'hold' | 'back' | 'go' | 'shut'; dir: Side; real: boolean; slow: boolean; x: number; want: number; y: number; wy: number; v: number; lit: number; on: boolean; t: number; r: Run | null; m: Move | null; bare: number; baring: boolean; drawn: number; sum: number; cnt: number; gap: number; /** 最近几帧各用了几毫秒 */ raws: number[] };

const scale = () => Math.min(top, LEVELS[lv]);
/** 画粗 k 档；比屏幕还细的那几档本来就等于没差，不算数 */
function coarser(k: number) { const was = lv, end = LEVELS.length - 1; while (lv < end && LEVELS[lv + 1] >= top) lv++; lv = Math.min(end, lv + k); if (lv !== was) post({ k: 'lv', lv }); }
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] || 0;
/** 正演着就明显跟不上（一秒画不到三十帧）：当场画粗一点，别等下一回。看中间那个数、也看去掉最久一次的平均，偶尔顿一下不算，一顿一顿的要算。
 * 正换人的那一小会儿不动：换画布大小要等页面那边点头，它正忙着，画面会跟着停 */
function pace(p: Play, g: Press) { const a = p.raws; if (p.how === 'go' && !p.baring) return void (p.raws = []); if (a.length < 3 || (a.length < 8 && a.reduce((x, y) => x + y, 0) < 400)) return; const ms = Math.max(mid(a), (a.reduce((x, y) => x + y, 0) - Math.max(...a)) / (a.length - 1)); p.raws = []; if (ms > 34 && lv < LEVELS.length - 1) { coarser(ms > 100 ? 3 : ms > 55 ? 2 : 1); g.size(g.s!.w, g.s!.h, scale()); } }
const poseAt = (p: Play, x = p.x): Pose => { const [, , w, h] = press!.s!.R, q = liftBy(Math.max(0, x), p.dir, p.y, w, h, p.real); return { n: q.n, F: q.F, r: q.r, v: 0, at: [p.dir > 0 ? w / 2 - 34 : 34 - w / 2, p.y] }; };
/** 交出去、显卡还没画完的那几帧。先压两帧看看；真画得快（一帧交出去两拍内就画完）才放宽，不然排成长队，手指都走远了它还在补前面的 */
const queue: { s: WebGLSync; at: number }[] = []; let lag = 99;
function room({ gl }: Press) { while (queue.length && gl.clientWaitSync(queue[0].s, 0, 0) !== gl.TIMEOUT_EXPIRED) { const q = queue.shift()!; gl.deleteSync(q.s); lag = now() - q.at; } return queue.length < (lag < 36 && !(queue.length && now() - queue[0].at > 36) ? 3 : 2); }
function handed({ gl }: Press) { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) queue.push({ s, at: now() }); gl.flush(); }
/** 硬要软件画的时候（测试）才记 */
let diary: number[] | null = null;
function frame() {
  const p = run, g = press; spin = 0; if (!p || !g) return; if (g.lost) return gone(); if (!room(g)) return go();
  if (diary) { diary.push(performance.timeOrigin + now()); if (diary.length > 600) diary.shift(); }
  const at = now(), raw = at - last, step = Math.max(0.001, raw / 1000), dt = Math.min(0.05, step); last = at;
  if (p.drawn > 1) { p.gap = Math.max(p.gap, raw); p.sum += raw; p.cnt++; p.raws.push(raw); pace(p, g); }
  if (p.how === 'hold') { const k = 1 - Math.exp(-dt / (p.slow ? 0.17 : 0.024)); p.x += (p.want - p.x) * k; p.y += (p.wy - p.y) * (1 - Math.exp(-dt / 0.09)); p.lit += ((p.on ? 1 : 0) - p.lit) * (1 - Math.exp(-dt / 0.06)); }
  if (p.how === 'back') { const w = 19; p.v += (-w * w * p.x - 2 * w * p.v) * dt; p.x += p.v * dt; p.lit *= Math.exp(-dt / 0.05); if (p.x < 0.6 && Math.abs(p.v) < 40) return done(p); }
  if (p.how === 'hold' || p.how === 'back') { const q = poseAt(p); g.lift(q, p.dir, p.lit); }
  else { if (p.drawn) p.t += Math.min(0.1, step); if (p.baring) p.bare = Math.min(1, p.bare + dt / 0.18); if (p.t >= p.m!.T && (p.bare >= 1 || p.how === 'shut' || p.t > p.m!.T + 2)) return done(p); g.play(p.m!, p.r!, Math.min(p.t, p.m!.T), p.how === 'shut' ? 0 : p.dir, p.bare); }
  if (ghost) { const q = ghost; q.t += dt * 1.7; if (q.t < q.m!.T && g.use(q.id)) g.play(q.m!, q.r!, q.t, q.dir, 1, true); else ghost = null; g.use(p.id); }
  handed(g); if (++p.drawn === 2) post({ k: 'shown', n: p.n });
  go();
}
const go = () => { if (!spin) spin = requestAnimationFrame(frame); };
/** 显卡把画布收走了（切到后台太久）：告诉那边重新来 */
function gone() { run = ghost = null; post({ k: 'gone' }); }
/** 正翻着：垫在底下的不许换，不然会闪一下“下下页”。先记着，翻完或者掀下一页之前再换 */
let later: Extract<Say, { k: 'under' | 'drop' }>[] = [];
const seat = (m: (typeof later)[number]) => { if (m.k === 'drop') return press!.drop(m.id); press!.under(m.side, m.pic, m.id); m.pic?.close(); };
const settle = () => { for (const m of later.splice(0)) seat(m); };
function done(p: Play) { press!.wipe(); run = ghost = null; settle(); const ms = p.cnt ? p.sum / p.cnt : 0; /* 差一口气（掉帧但不严重）：下回画粗一档 */ if (p.cnt > 10 && ms > 21 && ms <= 34) coarser(1); tell(p, ms); }
/** 报一声：演完了，平均一帧几毫秒，最久停了多久 */
function tell(p: Play, ms = p.cnt ? p.sum / p.cnt : 0) { post({ k: 'over', n: p.n, ms, gap: Math.round(p.gap), frames: p.drawn }); }
function start(p: Partial<Play> & Pick<Play, 'n' | 'how' | 'dir'>, id: string): Play | null {
  const g = press; if (!g) return null; if (g.lost) { gone(); return null; } if (!g.use(id)) return null;
  if (run?.how === 'go' && run.baring && run.id !== id) ghost = run; settle(); top = Math.max(0.5, g.s!.top); g.size(g.s!.w, g.s!.h, scale());
  run = { id, real: true, slow: false, x: 0, want: 0, y: 0, wy: 0, v: 0, lit: 0, on: false, t: 0, r: null, m: null, bare: 0, baring: false, drawn: 0, sum: 0, cnt: 0, gap: 0, raws: [], ...p }; last = now(); go(); return run;
}
self.onmessage = ({ data: m }: MessageEvent<Say>) => {
  if (m.k === 'when') return post({ k: 'when', at: diary || [] });
  if (m.k === 'cv') { lv = m.lv; diary = m.force ? [] : null; try { press = new Press(m.cv); if (!m.force && !press.real) press = null; } catch { press = null; } if (!press) return post({ k: 'up', ok: false }); let told = false; const warm = () => {
    const g = press!; if (g.lost) return told ? undefined : post({ k: 'up', ok: false }); /* 开张以后才丢的：下一次要画时自然会发现，走重来那条路 */
    if (g.warm()) return void setTimeout(warm, 40);
    if (!run && room(g)) { const mat = PRIME.shift(); if (mat) { g.prime(mat); handed(g); } }
    if (!told && PRIME.length < 8) { told = true; post({ k: 'up', ok: !g.lost }); }
    if (PRIME.length) setTimeout(warm, run ? 400 : 40);
  }; return void setTimeout(warm, 0); }
  const g = press; if (!g) return;
  if (m.k === 'page') { later = later.filter((q) => q.k !== 'drop' || q.id !== m.id); g.load(m.id, m.pic, m.s); m.pic.close(); g.gl.flush(); /* 现在就搬进显卡，别攒到掀起来那一下 */ return; }
  if (m.k === 'drop' || m.k === 'under') { if (run?.how === 'go') later.push(m); else seat(m); return; }
  if (m.k === 'hold') { if (!start({ n: m.n, how: 'hold', dir: m.dir, y: m.y, wy: m.y, real: m.real, slow: !!m.slow }, m.id)) post({ k: 'over', n: m.n, ms: 0 }); return; }
  if (m.k === 'to') { if (run?.how === 'hold') { run.want = m.x; run.wy = m.y; run.on = m.lit; } return; }
  if (m.k === 'back') { if (run?.how === 'hold') { run.how = 'back'; run.v = Math.max(-1600, Math.min(600, m.v * 1000)); } return; }
  if (m.k === 'bare') { if (run) run.baring = true; return; }
  if (m.k === 'hush') { ghost = null; if (run) { const p = run; run = null; g.wipe(); settle(); tell(p); } return; }
  if (m.k === 'lose') return void g.gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (m.k === 'rest') { if (!run) { g.size(8, 8, 1); g.wipe(); } return; }
  if (ghost && /ice|earth/.test(ghost.r!.mat) && /ice|earth/.test(m.mat)) ghost = null; // 碎片只有一份料
  const was = run?.how === 'hold' && run.n === m.n ? run : null, size = () => { const [, , w, h] = g.s!.R; return { w, h }; };
  if (m.k === 'shut') { const p = start({ n: m.n, how: 'shut', dir: 1 }, m.id); if (!p) return post({ k: 'over', n: m.n, ms: 0 }); const { w, h } = size(); p.r = { mat: m.mat, shut: true, w, h, from: shutPose(m.mat, w, h), seed: m.seed }; p.m = g.plan(p.r); return; }
  const p = was || start({ n: m.n, how: 'go', dir: m.dir, y: m.y, wy: m.y }, m.id); if (!p) return post({ k: 'over', n: m.n, ms: 0 });
  const { w, h } = size();
  // 从手指松开的这个弯度、这个快慢接着走
  const a = poseAt(p), b = poseAt(p, p.x + 1), v = Math.max(0, m.v) * 1000 * (b.F - a.F); p.how = 'go'; p.t = 0; p.r = { mat: m.mat, shut: false, w, h, from: { ...a, v }, seed: m.seed }; p.m = g.plan(p.r); p.drawn = Math.max(p.drawn, was ? 1 : 0); go();
};
export type { Under };
