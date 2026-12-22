// 一个人物身边的事：和谁有关系、经历过几段剧情、说过哪句话。卡片背面和卡牌鉴赏用。
import type { Archive, Character, Row } from '../data/types';
import { projectsInOrder, withUserOrder } from './derive';
import { titleOf } from './format';
import { CAT_ORDER, catOf, type Cat } from './graph';
import { eventsOfCharacter, relationsForCharacter, relationshipMembers, rowBy, rowsOf } from './lookup';

export type Tie = { who: Character; cat: Cat; stage: string };
/** 身边的人：同一个人只算一次，按 感情 > 亲缘 > 师徒 > 伙伴 排 */
export function tiesOf(a: Archive | null, c: Character, max = 6): Tie[] {
  const by = new Map<string, Tie>();
  for (const r of relationsForCharacter(a, c)) {
    const cat = catOf(String(r.relation_kind || ''));
    for (const who of relationshipMembers(a, r)) {
      if (who.id === c.id) continue;
      const old = by.get(who.id);
      if (!old || CAT_ORDER.indexOf(cat) < CAT_ORDER.indexOf(old.cat)) by.set(who.id, { who, cat, stage: String(r.current_stage || '') });
    }
  }
  return [...by.values()].sort((x, y) => CAT_ORDER.indexOf(x.cat) - CAT_ORDER.indexOf(y.cat)).slice(0, max);
}
export function talesOf(a: Archive | null, c: Character) {
  return {
    events: eventsOfCharacter(a, c).length,
    worlds: new Set(rowsOf(a, 'character_world_presence').filter((p) => p.character_id === c.id).map((p) => p.world_id)).size,
    memories: rowsOf(a, 'memories').filter((m) => m.character_id === c.id).length,
  };
}
export function quotesOf(a: Archive | null, c: Character): string[] {
  const names = new Set([c.canonical_name, c.display_name, ...(c.aliases || [])].filter(Boolean).map(String));
  return rowsOf<Row>(a, 'quotes').filter((q) => q.character_id === c.id || names.has(String(q.speaker || q.speaker_name || ''))).map((q) => String(q.quote_text || '').trim()).filter((t) => t && t.length <= 60);
}
/** 这一段剧情里谁在场 */
const present = new WeakMap<Archive, Map<string, Set<string>>>();
export function presentAt(a: Archive | null, eventId: string): Character[] {
  if (!a) return [];
  let by = present.get(a);
  if (!by) {
    by = new Map();
    for (const x of [...rowsOf(a, 'event_characters'), ...rowsOf(a, 'character_state_history')]) if (x.event_id) { const k = String(x.event_id); (by.get(k) || by.set(k, new Set()).get(k)!).add(String(x.character_id)); }
    present.set(a, by);
  }
  return [...(by.get(eventId) || [])].map((id) => rowBy<Character>(a, 'characters', id)).filter(Boolean) as Character[];
}
/** 按人物页的先后排好的一副牌：projectId 是 all 就是全部人物 */
export function deckOf(a: Archive | null, projectId: string): string[] {
  const all = rowsOf<Character>(a, 'characters'), known = projectsInOrder(a, 'people').map((p) => p.id);
  const pids = projectId === 'all' ? [...known, ...new Set(all.map((c) => String(c.project_id || '')).filter((id) => !known.includes(id)))] : [projectId];
  return pids.flatMap((pid) => withUserOrder(all.filter((c) => String(c.project_id || '') === pid), a?.sortPrefs, 'characters', pid, titleOf).map((c) => c.id));
}
