// 星图底下弹起来的信息卡：点一颗星 = 这个人 / 这个世界；点一条线 = 两个人之间的全部关系；点阵营名 = 这一伙人。
import type { CSSProperties, ReactNode, Ref } from 'react';
import { Icon } from '../../components/Icon';
import type { Archive, Character, World } from '../../data/types';
import { CATS, CAT_ORDER, type Cat, type GEdge, type GGroup, type GNode, type Graph } from '../../lib/graph';
import { eventsOfCharacter, rowBy, rowsOf } from '../../lib/lookup';
import { useMi } from '../../store';
import type { Focus } from './engine';

const tint = (hue: number, sat: number) => ({ ['--h' as string]: hue, ['--s' as string]: sat + '%' }) as CSSProperties;
const Cat_ = ({ cat, n }: { cat: Cat; n?: number }) => <span className="sm-cat" style={tint(CATS[cat].hue, CATS[cat].sat)}>{CATS[cat].label}{n && n > 1 ? ` ×${n}` : ''}</span>;

/** 档案里那些一两个词就说得清的小资料（比如某种属性、某件随身物），挑几条放在卡片上 */
function shortFacts(c: Character | null): [string, string][] {
  const f = c?.profile_facets;
  if (!f || typeof f !== 'object') return [];
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(f as Record<string, unknown>)) {
    if (!/\p{Script=Han}/u.test(k) || k.length > 6 || /代词|性别|编号/.test(k)) continue;
    const t = Array.isArray(v) ? v.filter((x) => typeof x === 'string').join('、') : typeof v === 'string' || typeof v === 'number' ? String(v) : '';
    if (t && t.length <= 12) out.push([k, t]);
    if (out.length >= 4) break;
  }
  return out;
}

/** 这条线在列表里的一句话：有进展写进展，没有就写关系类型里最具体的那半句 */
const lineNote = (e: GEdge) => { const i = e.items[0]; return i.stage || i.kind.split(/[｜|]/).pop() || i.label; };

export function StarCard({ ref, graph, a, focus, onFocus, onClose }: { ref: Ref<HTMLElement>; graph: Graph; a: Archive | null; focus: Focus; onFocus: (f: Focus) => void; onClose: () => void }) {
  const openRecord = useMi((s) => s.openRecord);
  const node = (id: string) => graph.nodes.find((n) => n.id === id);
  const group = (key: string) => graph.groups.find((g) => g.key === key);
  const color = (n?: GNode) => { const g = n && group(n.group); return tint(g?.hue ?? 250, g?.sat ?? 30); };
  const people = graph.mode === 'people';

  let head: ReactNode = null, body: ReactNode = null, style: CSSProperties = {};

  if (focus.type === 'star') {
    const n = node(focus.id);
    if (!n) return null;
    const g = group(n.group);
    style = color(n);
    const links = graph.edges.filter((e) => e.a === n.id || e.b === n.id)
      .map((e) => ({ e, other: node(e.a === n.id ? e.b : e.a)! })).filter((x) => x.other)
      .sort((x, y) => CAT_ORDER.indexOf(x.e.cat) - CAT_ORDER.indexOf(y.e.cat) || y.e.items.length - x.e.items.length);
    const row = rowBy(a, n.table, n.id);
    const facts = people ? shortFacts(row as Character | null) : [];
    const events = people ? (row ? eventsOfCharacter(a, row as Character).length : 0) : rowsOf(a, 'timeline_events').filter((x) => x.world_id === n.id).length;
    const cast = people ? 0 : new Set(rowsOf(a, 'character_world_presence').filter((x) => x.world_id === n.id).map((x) => x.character_id)).size;
    head = (
      <>
        <div className="sm-title"><i className="sm-star" aria-hidden="true" /><b className="title">{n.label}</b>{g?.label && !g.loose && <button className="sm-camp" onClick={() => onFocus({ type: 'group', key: g.key })}>{g.label}</button>}</div>
        <button className="sm-open" onClick={() => openRecord(n.table, n.id)}>打开档案</button>
      </>
    );
    body = (
      <>
        {n.role && <p className="sm-role">{n.role}</p>}
        <div className="sm-facts">
          <span>{links.length ? `${links.length} 条连线` : '还是一颗孤星，没有登记关系'}</span>
          {events > 0 && <span>{events} 段剧情</span>}
          {cast > 0 && <span>{cast} 位人物</span>}
          {facts.map(([k, v]) => <span key={k}><em>{k}</em>{v}</span>)}
        </div>
        {links.length > 0 && (
          <ul className="sm-links">
            {links.map(({ e, other }) => (
              <li key={e.key}>
                <button onClick={() => onFocus(people ? { type: 'pair', key: e.key } : { type: 'star', id: other.id })}>
                  <Cat_ cat={e.cat} n={people ? e.items.length : 1} />
                  <b>{other.label}</b>
                  <small>{people ? lineNote(e) : (e.items.find((i) => i.cat === 'link')?.label || (rowBy<World>(a, 'worlds', other.id)?.parent_world_id === n.id ? '从这里分出去' : '分出这个世界'))}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  } else if (focus.type === 'pair') {
    const e = graph.edges.find((x) => x.key === focus.key);
    if (!e) return null;
    const A = node(e.a)!, B = node(e.b)!;
    style = tint(CATS[e.cat].hue, CATS[e.cat].sat);
    head = (
      <div className="sm-title pair">
        <button className="sm-who" style={color(A)} onClick={() => onFocus({ type: 'star', id: A.id })}><i className="sm-star" aria-hidden="true" />{A.label}</button>
        <span className="sm-bond" aria-hidden="true" />
        <button className="sm-who" style={color(B)} onClick={() => onFocus({ type: 'star', id: B.id })}><i className="sm-star" aria-hidden="true" />{B.label}</button>
      </div>
    );
    body = (
      <>
        <div className="sm-facts"><span>{people ? `之间有 ${e.items.length} 条关系` : '两个世界之间'}</span>{e.items.some((i) => !i.main) && e.items.some((i) => i.main) && <span>正篇 {e.items.filter((i) => i.main).length} · 分支 {e.items.filter((i) => !i.main).length}</span>}</div>
        <ul className="sm-links tall">
          {e.items.map((i) => (
            <li key={i.id + i.label}>
              <button onClick={() => (people ? openRecord(i.table, i.id) : openRecord('worlds', i.table === 'worlds' ? i.id : B.id))}>
                <Cat_ cat={i.cat} />
                <b>{i.label}{!i.main && <span className="sm-if">分支</span>}</b>
                <small>{[i.kind, i.stage].filter(Boolean).join(' · ') || '还没写进展'}</small>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  } else {
    const g = group(focus.key) as GGroup | undefined;
    if (!g) return null;
    style = tint(g.hue, g.sat);
    const own = new Set(g.ids);
    const inside = graph.edges.filter((e) => own.has(e.a) && own.has(e.b)).length;
    const out = new Map<string, number>();
    for (const e of graph.edges) if (own.has(e.a) !== own.has(e.b)) { const o = node(own.has(e.a) ? e.b : e.a); if (o) out.set(o.group, (out.get(o.group) || 0) + 1); }
    const top = [...out].sort((x, y) => y[1] - x[1])[0];
    head = <div className="sm-title"><i className="sm-star" aria-hidden="true" /><b className="title">{g.label || '全部'}</b></div>;
    body = (
      <>
        <div className="sm-facts">
          <span>{g.ids.length} {people ? '个人' : '个世界'}</span>
          {inside > 0 && <span>内部 {inside} 条线</span>}
          {top && <span>和「{group(top[0])?.label || top[0]}」来往最多，{top[1]} 条</span>}
        </div>
        <div className="sm-members">{g.ids.map((id) => { const n = node(id); return n ? <button key={id} onClick={() => onFocus({ type: 'star', id })}>{n.label}{n.sub && <small>{n.sub}</small>}</button> : null; })}</div>
      </>
    );
  }

  return (
    <section ref={ref} className={'starmap-card ' + focus.type} style={style} key={JSON.stringify(focus)} aria-live="polite">
      <header>{head}<button className="sm-close" aria-label="关闭" onClick={onClose}><Icon name="close" size={16} /></button></header>
      <div className="sm-body">{body}</div>
    </section>
  );
}
