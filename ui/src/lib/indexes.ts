// 卡片列表要用的“汇总数”：每份档案快照只算一次（WeakMap 缓存），列表里每张卡直接查表，
// 不用每张卡都把整张关系表、状态表从头翻一遍。
import type { Archive, Character, Relationship } from '../data/types';
import { frameOf, loadCoverPicks, pickCovers, type Frame } from './covers';
import { rowsOf } from './lookup';

export type CardIndex = {
  /** 人物 → 关系条数（成员表或成员名单里有他） */
  relCount: Map<string, number>;
  /** 人物 → 参考图张数 */
  photos: Map<string, number>;
  /** 人物 → 拿哪张参考图当头像 */
  cover: Map<string, string>;
  /** 人物 → 自己调过的取景（没调过就没有） */
  frame: Map<string, Frame>;
  /** 世界线 → 剧情节点数 */
  eventsPerWorld: Map<string, number>;
};

const cache = new WeakMap<Archive, CardIndex>();
const bump = (m: Map<string, number>, k: unknown) => { const key = String(k); m.set(key, (m.get(key) || 0) + 1); };

function countPhotos(a: Archive, idx: CardIndex) {
  const images = rowsOf(a, 'character_reference_images');
  idx.photos = new Map();
  for (const img of images) bump(idx.photos, img.character_id);
  const picks = loadCoverPicks(a.ownerId);
  idx.cover = pickCovers(images, picks);
  idx.frame = new Map();
  for (const [who, p] of Object.entries(picks)) { const f = frameOf(p); if (f && idx.cover.get(who) === p.id) idx.frame.set(who, f); }
}
/** 参考图增减了、或者换了卡面：只重算图片这一块 */
export function recountPhotos(a: Archive) {
  const idx = cache.get(a);
  if (idx) countPhotos(a, idx);
}

export function cardIndex(a: Archive | null): CardIndex {
  const empty: CardIndex = { relCount: new Map(), photos: new Map(), cover: new Map(), frame: new Map(), eventsPerWorld: new Map() };
  if (!a) return empty;
  const hit = cache.get(a);
  if (hit) return hit;
  const idx = empty;
  countPhotos(a, idx);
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
