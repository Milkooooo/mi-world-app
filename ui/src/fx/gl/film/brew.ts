// 样片那一路画法用的颜料：先报个名、写下配方，真要用了再由工作台去调。
// 归工作台管的好处：能提前在旁边慢慢调好；显卡被手机收走又还回来，工作台换新的，颜料也跟着重来。
type Src = [vs: string, fs: string];
const BOOK = new Map<string, Src | ((rest: string) => Src)>();
/** 报一种颜料，还回来的就是它的名字 */
export const brew = (name: string, vs: string, fs: string) => { BOOK.set('x:' + name, [vs, fs]); return 'x:' + name; };
/** 同一个配方、几种用法：名字后头跟着的字交给 f 去改配方 */
export const brews = (name: string, f: (rest: string) => Src) => { BOOK.set('x:' + name, f); return (rest: string) => 'x:' + name + '/' + rest; };
/** 同一支颜料的三档细法：写法里用 LV（0 最细）决定走几步、看几个点；要用的时候照眼下舍得的力气挑一档 */
export const graded = (name: string, vs: string, fs: string) => { const f = brews(name, (t) => [vs, `#define LV ${t}\n` + fs]); return () => f(String(thrift.lv)); };
export const recipe = (key: string): Src => { const i = key.indexOf('/'), f = BOOK.get(i < 0 ? key : key.slice(0, i)); if (!f) throw new Error('没有这种颜料：' + key); return typeof f === 'function' ? f(i < 0 ? '' : key.slice(i + 1)) : f; };

let on: WebGL2RenderingContext | null = null, size = ''; const undo: (() => void)[] = [], again: (() => void)[] = [];
/** 换了显卡要扔掉什么（形状、画布） */
export const stale = (f: () => void) => { undo.push(f); };
/** 换了屏幕大小要重算什么（碎块、石头） */
export const refit = (f: () => void) => { again.push(f); };
/** 动笔之前报一声：哪块显卡、屏幕多大 */
export const claim = (gl: WebGL2RenderingContext) => { if (gl === on) return; if (on) for (const f of undo) f(); on = gl; };
export const measure = (w: number, h: number) => { const k = (w / h).toFixed(3); if (k === size) return; size = k; for (const f of again) f(); };

/** 舍得花多少力气：手机带不动就一档档省 */
export const thrift = { /** 第几档（0 最细） */ lv: 0, /** 缝里的暗：看几个点 */ ao: 14, /** 漏光：走几步 */ ray: 22, /** 虚实：看几个点，0 就不虚 */ dof: 26, /** 页面上最多几截电流 */ cur: 48, /** 细活儿：格子、草、碎渣要几成 */ fine: 1 };
export const TIERS = [{ lv: 0, ao: 14, ray: 22, dof: 26, cur: 48, fine: 1 }, { lv: 1, ao: 9, ray: 14, dof: 18, cur: 34, fine: 0.72 }, { lv: 2, ao: 6, ray: 9, dof: 12, cur: 24, fine: 0.5 }];
/** 换一档。keep：正演着呢，草、碎渣的多少别动，不然画面会忽然少一截 */
export const spare = (tier: number, keep = false) => { const f = thrift.fine; Object.assign(thrift, TIERS[Math.max(0, Math.min(TIERS.length - 1, tier))]); if (keep) thrift.fine = f; };
