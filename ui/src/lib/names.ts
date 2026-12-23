// 招式的名字能自己改：只存这台手机。认人、配特效一直用本名，这里只管“给人看的时候叫什么”，所以改名不会让特效认错人。
import { CATALOG, type MoveId, type Skill } from '../fx/catalog';

/** `卡编号/招` → 只有这张卡这么叫；`*\/特效` → 特效库里的，哪张卡上都这么叫 */
export type FxNames = Record<string, string>;
export const NAME_MAX = 12;
const box = (owner: string) => `mi12_${owner}_fxname`;
/** 这一招在这张卡上记在哪一格。配出来的名字跟着特效走，卡上写的跟着原文走 */
export const slotOf = (id: string, s: Skill) => id + '/' + (s.own ? '@' + s.move : s.name);
export const anySlot = (m: MoveId) => '*/' + m;
/** 库里这一样叫什么 */
export const labelOf = (N: FxNames, m: MoveId) => N[anySlot(m)] || CATALOG[m].label;
/** 这张卡上的这一招叫什么 */
export const calledOn = (N: FxNames, id: string, s: Skill) => N[slotOf(id, s)] || (s.name === CATALOG[s.move].label ? labelOf(N, s.move) : s.name);
/** 去掉两头的空白、看不见的字符，太长就截断 */
export const tidyName = (s: string) => [...s.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim();
export function loadFxNames(owner: string): FxNames {
  try { const v = JSON.parse(localStorage.getItem(box(owner)) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, s]) => [k, typeof s === 'string' ? tidyName(s) : '']).filter(([, s]) => s)) : {}; } catch { return {}; }
}
export function saveFxNames(owner: string, all: FxNames) { try { localStorage.setItem(box(owner), JSON.stringify(all)); return true; } catch { return false; } }
