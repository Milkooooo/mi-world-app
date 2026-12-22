// 随身兵器的参考图：谁的相册里有一张标着“武器”的图，就拿那张真图去用。
import type { Aura } from '../fx/catalog';
import { WEAPONS } from '../fx/catalog';
import type { Archive, Character, Row } from '../data/types';
import { auraOf } from './aura';
import { rowBy, rowsOf } from './lookup';

const IS_ARM = /武器|兵器|法器|神器|圣器|佩剑|佩刀|配枪|长鞭|专属器/, NOT_ARM = /没有武器|无武器|不带武器|不是武器|非武器/;
const textOf = (r: Row) => `${r.title || ''} ${r.note || ''} ${r.original_filename || ''}`;
const known = new WeakMap<object, Map<string, Row>>();
/** 人物编号 → TA 的兵器图（标题里就写着武器的优先，再看说明） */
function shelf(a: Archive): Map<string, Row> {
  const rows = rowsOf(a, 'character_reference_images');
  let m = known.get(rows);
  if (!m) {
    known.set(rows, m = new Map());
    const v = (r: Row) => (IS_ARM.test(String(r.title || '')) ? 2 : 0) + (String(r.angle || '') === '其他' || String(r.angle || '') === '细节' ? 1 : 0);
    for (const r of rows) {
      const t = textOf(r), who = String(r.character_id);
      if (r.archived || !IS_ARM.test(t) || NOT_ARM.test(t) || v(r) < 1) continue;
      const had = m.get(who);
      if (!had || v(r) > v(had)) m.set(who, r);
    }
  }
  return m;
}
const kindIn = (t: string) => WEAPONS.find(([re]) => re.test(t))?.[1];
const plain = (c: Character) => String(c.canonical_name || c.display_name || '').replace(/[（(·・].*$/, '').trim();

export type ArmOf = { id?: string; kind?: string };
/** 这个人手里的兵器：参考图编号和种类。没有就是 undefined */
export function armOf(a: Archive | null, table: string, id: string, x: Aura): ArmOf | undefined {
  if (table !== 'characters' || !a) return undefined;
  const all = shelf(a);
  let pic = all.get(id);
  // 联动过来的同一个人：本事写着同一样兵器的，去本尊的相册里借
  if (!pic && x.weapon) {
    const me = rowBy<Character>(a, 'characters', id), name = me && plain(me);
    if (name) for (const who of all.keys()) { const c = rowBy<Character>(a, 'characters', who); if (c && plain(c) === name && auraOf(a, c).weapon === x.weapon) { pic = all.get(who); break; } }
  }
  const kind = (pic && kindIn(textOf(pic))) || x.weapon;
  return pic || kind ? { id: pic ? String(pic.id) : undefined, kind } : undefined;
}
