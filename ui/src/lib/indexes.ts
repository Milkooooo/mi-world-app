// 卡片列表要用的“汇总数”：每份档案快照只算一次（WeakMap 缓存），列表里每张卡直接查表，
// 不用每张卡都把整张关系表、状态表从头翻一遍。
import type { Archive, Character, Relationship, Row, World } from '../data/types';
import { isMainWorld, rowsOf } from './lookup';

export type CardIndex = {
  /** 人物 → 各世界里“当前有效”的状态 */
  presence: Map<string, Row[]>;
  /** 人物 → 关系条数（成员表或成员名单里有他） */
  relCount: Map<string, number>;
  /** 人物 → 参考图张数 */
  photos: Map<string, number>;
  /** 项目 → 正史主世界 */
  mainWorld: Map<string, World>;
  /** 世界线 → 剧情节点数 */
  eventsPerWorld: Map<string, number>;
};

const cache = new WeakMap<Archive, CardIndex>();
const bump = (m: Map<string, number>, k: unknown) => { const key = String(k); m.set(key, (m.get(key) || 0) + 1); };

/** 参考图增减了：只重数图片张数 */
export function recountPhotos(a: Archive) {
  const idx = cache.get(a);
  if (!idx) return;
  idx.photos = new Map();
  for (const img of rowsOf(a, 'character_reference_images')) bump(idx.photos, img.character_id);
}

export function cardIndex(a: Archive | null): CardIndex {
  const empty: CardIndex = { presence: new Map(), relCount: new Map(), photos: new Map(), mainWorld: new Map(), eventsPerWorld: new Map() };
  if (!a) return empty;
  const hit = cache.get(a);
  if (hit) return hit;
  const idx = empty;
  for (const p of rowsOf(a, 'character_world_presence')) {
    if (!p.active) continue;
    const k = String(p.character_id);
    const list = idx.presence.get(k);
    if (list) list.push(p); else idx.presence.set(k, [p]);
  }
  for (const img of rowsOf(a, 'character_reference_images')) bump(idx.photos, img.character_id);
  for (const w of rowsOf<World>(a, 'worlds')) if (isMainWorld(w) && !idx.mainWorld.has(String(w.project_id))) idx.mainWorld.set(String(w.project_id), w);
  for (const e of rowsOf(a, 'timeline_events')) if (e.world_id) bump(idx.eventsPerWorld, e.world_id);

  // 关系条数：和 relationsForCharacter 同一套规则（成员表里有，或成员名单里写了名字）
  const membersOf = new Map<string, Set<string>>();
  for (const m of rowsOf(a, 'relationship_members')) {
    const k = String(m.relationship_id);
    (membersOf.get(k) || membersOf.set(k, new Set()).get(k)!).add(String(m.character_id));
  }
  const byProject = new Map<string, Character[]>();
  for (const c of rowsOf<Character>(a, 'characters')) {
    const k = String(c.project_id);
    (byProject.get(k) || byProject.set(k, []).get(k)!).push(c);
  }
  for (const r of rowsOf<Relationship>(a, 'relationships')) {
    const ids = membersOf.get(String(r.id));
    const names = new Set(((r.member_names as string[] | null) || []).map(String));
    for (const c of byProject.get(String(r.project_id)) || []) {
      if (ids?.has(String(c.id)) || names.has(c.canonical_name) || (c.display_name && names.has(c.display_name))) bump(idx.relCount, c.id);
    }
  }
  cache.set(a, idx);
  return idx;
}
