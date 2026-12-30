// 画多细、舍得多少力气，照这台手机的真本事来定。
// 规矩：清晰度最要紧。先省看不见的（云少走几步、草少几根），再省清晰度；只认“一直慢”，偶尔顿一下不算数。
/** 一个屏幕像素画几个点，一档比一档粗。最后三档只给真的带不动的手机：糊一点，总比一卡一卡强 */
export const FINE = [2.5, 2.2, 1.9, 1.65, 1.45, 1.15, 0.8, 0.55];
/** 平时最粗只准到这一档 */
const FLOOR = 4;
/** 画多细（FINE 的第几个）、省几成力气（0 最舍得） */
export type Level = [fine: number, tier: number];
export type Wish = 'hd' | 'swift';
/** 记在手机上的：卡片画多细、每一招画到哪一档、要高清还是要流畅 */
export type Known = { q: number; hd: Record<string, Level>; wish: Wish };
/** 一帧最多花多少毫秒：要高清，一秒三十来帧就够看；要流畅，奔着六十帧去 */
export const AIM: Record<Wish, number> = { hd: 30, swift: 17 };
/** 头一回放这一招，从哪一档试起 */
export const START: Record<Wish, Level> = { hd: [0, 0], swift: [2, 1] };
export const mid = (L: readonly number[]) => { const a = [...L].sort((x, y) => x - y), n = a.length; return n ? (n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2) : 0; };
/** 换成更省的一档。gpu、cpu：显卡和脑子各超了几倍；top：屏幕本身多密；ms：一帧实打实花了多久 */
export function lower([f, t]: Level, gpu: number, cpu: number, top: number, ms: number): Level {
  // 慢在算不在画：画粗了也没用，只少摆点东西
  if (cpu > gpu) return [f, Math.min(2, t + 1)];
  const size = (i: number) => Math.min(top, FINE[i]); let k = gpu, T = t, F = f;
  while (T < 2 && (T === t || k > 1.5)) { T++; k *= 0.78; }
  while (k > 0.92 && F < FINE.length - 1 && (F < FLOOR || (ms * k) / gpu > 50)) { F++; k *= 0.2 + 0.8 * (size(F) / size(F - 1)) ** 2; }
  return [F, T];
}
/** 有富余就往上提一档：先把清晰度提满，再舍得用料。算一算提了以后还跟不跟得上，跟不上就不提 */
export function higher([f, t]: Level, use: number, top: number): Level {
  const size = (i: number) => Math.min(top, FINE[i]), up = f ? use * (0.2 + 0.8 * (size(f - 1) / size(f)) ** 2) : Infinity;
  if (f && up < 0.8) return up < 0.4 && f > 1 ? higher([f - 1, t], up, top) : [f - 1, t];
  return t && use / 0.78 < 0.8 ? [f, t - 1] : [f, t];
}
/** 盯着一招从头放到尾 */
export class Pace {
  private gpu: number[] = []; private cpu: number[] = []; private all: number[] = []; private skip = 3; private fell = false;
  constructor(public lv: Level, private top: number, private aim: number) {}
  /** 一个屏幕像素画几个点 */
  get fine() { return Math.min(this.top, FINE[this.lv[0]]); }
  get tier() { return this.lv[1]; }
  /** 正式开演前试画的那几帧里，最费劲的一帧 */
  trial(gpu: number, cpu: number) { if (Math.max(gpu, cpu) > this.aim * 1.1) this.lv = lower(this.lv, gpu / this.aim, cpu / this.aim, this.top, gpu); }
  /** 画完了一帧。真的一直慢，就换一档，返回 true */
  note(gpu: number, cpu: number): boolean {
    if (this.skip) { this.skip--; return false; }
    this.gpu.push(gpu); this.cpu.push(cpu); this.all.push(Math.max(gpu, cpu)); if (this.gpu.length > 12) { this.gpu.shift(); this.cpu.shift(); }
    // 慢得离谱就别等那么久
    if (this.gpu.length < (gpu > this.aim * 4 ? 4 : 10)) return false;
    const g = mid(this.gpu), c = mid(this.cpu); if (Math.max(g, c) <= this.aim) return false;
    const was = this.lv; this.fell = true; this.lv = lower(was, g / this.aim, c / this.aim, this.top, g); this.gpu = []; this.cpu = []; this.skip = 3; return was[0] !== this.lv[0] || was[1] !== this.lv[1];
  }
  /** 放完了：下回从哪一档开始 */
  get then(): Level { return this.fell || this.all.length < 20 ? this.lv : higher(this.lv, mid(this.all) / this.aim, this.top); }
}
