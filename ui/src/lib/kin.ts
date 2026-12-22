// 同一个人在好几个世界都有卡（联动、客串、另一个世界的 TA）：认出哪几张卡是同一个人，再把“通用外观”的参考图拿出来一起用。
// 只共享标着“通用外观”的图；哪张图写明了属于某个世界，就只留在那个世界。云端一个字也不改，图还是只存一份。
import type { Archive, Character } from '../data/types';
import type { Photo } from './photos';
import { rowsOf } from './lookup';

/** 名字去掉“（某某世界）”这样的尾巴 */
export const bareName = (s: unknown) => String(s || '').replace(/\s*[（(【[][^）)】\]]*[）)】\]]\s*$/, '').trim();
/** 外国名字的译法常常只差一个同音字：艾利欧、艾里欧。只认这些字，别把“某某父亲”和“某某母亲”当成一个人 */
const SOUNDS = ['利里丽莉理力', '欧奥澳', '亚娅雅', '斯丝司思', '罗洛萝', '迪蒂狄', '马玛', '纳娜那', '维薇威', '塔达', '格葛', '克科柯', '尔儿耳', '琳林', '莎沙', '菲非', '伊依', '艾爱', '西希茜', '德得', '卡咖', '穆慕', '修休', '隆龙', '鲁卢', '巴芭', '布卜', '妮尼', '米蜜'];
export const alike = (x: string, y: string) => { if (x === y) return true; if (x.length < 4 || x.length !== y.length) return false; const d = [...x].map((ch, i) => ch + y[i]).filter(([p, q]) => p !== q); return d.length === 1 && SOUNDS.some((s) => s.includes(d[0][0]) && s.includes(d[0][1])); };

const known = new WeakMap<object, Map<string, string[]>>();
/** 人物编号 → 同一个人的所有卡（只有一张的不收） */
function families(a: Archive): Map<string, string[]> {
  const people = rowsOf<Character>(a, 'characters');
  let m = known.get(people);
  if (m) return m;
  known.set(people, m = new Map());
  const by = new Map<string, string[]>();
  for (const c of people) {
    const name = bareName(c.canonical_name || c.display_name);
    if (!name) continue;
    const key = by.has(name) ? name : name.length > 3 ? [...by.keys()].find((k) => alike(k, name)) || name : name;
    (by.get(key) || by.set(key, []).get(key)!).push(String(c.id));
  }
  for (const ids of by.values()) if (ids.length > 1) for (const id of ids) m.set(id, ids);
  return m;
}
export const kinOf = (a: Archive | null, id: string): string[] => (a ? (families(a).get(id) || []).filter((x) => x !== id) : []);

const pools = new WeakMap<object, Map<string, Photo[]>>();
/** 人物编号 → 自己相册里标着“通用外观”的图 */
function pool(a: Archive): Map<string, Photo[]> {
  const rows = rowsOf<Photo>(a, 'character_reference_images');
  let m = pools.get(rows);
  if (m) return m;
  pools.set(rows, m = new Map());
  for (const r of rows) if (!r.archived && !r.world_id) (m.get(r.character_id) || m.set(r.character_id, []).get(r.character_id)!).push(r);
  return m;
}
/** 别的世界的 TA 有哪些图这张卡也能用。关掉了共享就是空的 */
export function sharedPhotos(a: Archive | null, id: string, alone: ReadonlySet<string> = loadAlone(a?.ownerId || '')): Photo[] {
  if (!a || alone.has(id)) return [];
  const all = pool(a);
  return kinOf(a, id).flatMap((k) => all.get(k) || []);
}
/** 不管开没开，一共有几张能共享（好让人知道还能打开） */
export const couldShare = (a: Archive | null, id: string) => sharedPhotos(a, id, NONE).length;
const NONE: ReadonlySet<string> = new Set();

/* ---------- 哪几张卡不要共享（只存这台手机） ---------- */
const key = (owner: string) => `mi12_${owner}_alone`;
export function loadAlone(owner: string): Set<string> {
  try { const v = JSON.parse(localStorage.getItem(key(owner)) || '[]'); return new Set(Array.isArray(v) ? v.filter((x: unknown): x is string => typeof x === 'string') : []); } catch { return new Set(); }
}
export function saveAlone(owner: string, id: string, alone: boolean) {
  const all = loadAlone(owner);
  if (alone) all.add(id); else all.delete(id);
  try { localStorage.setItem(key(owner), JSON.stringify([...all])); return true; } catch { return false; }
}
