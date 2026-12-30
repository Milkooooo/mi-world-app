// 档案弹层：可以从人物点进关系、再点进剧情……返回键（或左上角 ‹）一层层退回去。
import { useShallow } from 'zustand/react/shallow';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Fx } from '../components/Fx';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { CardContext } from '../components/Fields';
import { Icon } from '../components/Icon';
import { Knot } from '../components/Knot';
import { Planet, moonsOf, planetHue } from '../components/Planet';
import { hueOf } from '../components/Monogram';
import { Portrait } from '../components/Portrait';
import type { Archive, Character, Relationship, Row, TimelineEvent, World } from '../data/types';
import { EDITABLE } from '../lib/editing';
import { friendly, splitName, titleOf } from '../lib/format';
import { catOf } from '../lib/graph';
import { cardIndex } from '../lib/indexes';
import { frameStyle, useCover } from '../lib/covers';
import { rowBy, storyOrder, TABLE_TITLE } from '../lib/lookup';
import { nearOf } from '../lib/neighbors';
import { deckOf } from '../lib/people';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { spinPlanet } from '../motion/feel';
import { arrive, glowBack } from '../motion/flight';
import { foldBack, handNear, pageable, peek, turnPage, unfold, type Page, type Side } from '../motion/unfold';
import { useMi } from '../store';
import { CharacterDetail, ChunkDetail, EventDetail, GenericDetail, RelationshipDetail, scopeLine, SourceDetail, WorldDetail } from './details';
import { pendingFor, pendingPatch } from './Editor';
import { rouse, shut, tend } from '../fx/leaf';
import { closeBy } from '../fx/manner';
import { Eggs } from './Eggs';
import { Manner } from './Manner';
import { Entrance, PosterTouch, Skills } from './Skills';

export function RecordHost() {
  const { records, archive, closeRecord, favorites, toggleFavorite } = useMi(useShallow((s) => ({ records: s.records, archive: s.archive, closeRecord: s.closeRecord, favorites: s.favorites, toggleFavorite: s.toggleFavorite })));
  // 收起的那一小会儿，里面的字还得在：不然看见的是一张白板在往回缩
  const live = records.at(-1), [ghost, setGhost] = useState(live);
  if (live && live !== ghost) setGhost(live);
  const top = live || ghost;
  const row = top && archive ? rowBy(archive, top.table, top.id) : null;
  const body = useRef<HTMLDivElement>(null);
  useEffect(rouse, []);
  useEffect(() => { body.current?.closest('dialog')?.scrollTo({ top: 0 }); }, [top?.table, top?.id]);

  // 往里走一层：头像、星球从点的地方飞过来；全部收起：原来那张卡亮一下
  const seen = useRef<typeof records>([]), first = useRef('');
  useEffect(() => {
    const was = seen.current, d = body.current?.closest('dialog') as HTMLDialogElement | null;
    seen.current = records;
    const now = records[records.length - 1];
    if (!was.length && now) first.current = now.id;
    if (d && records.length > was.length && (was.length || !unfold(d, now.table, now.id))) arrive(d, now.table, !was.length);
    if (was.length && !records.length) glowBack(was[0].table, was[0].id, was[0].id !== first.current);
  }, [records]);

  /* 左右划翻页：前后是谁，跟着从哪儿翻开的走（纵览里的先后，或者列表页的先后） */
  const turnRecord = useMi((s) => s.turnRecord);
  const near = useMemo(() => {
    if (!top || !row || !archive) return null;
    const n = (records.length < 2 && handNear(top.table, top.id)) || nearOf(archive, top.table, row);
    if (!n) return null;
    const page = (id: string | undefined, label: string) => { const r = id ? rowBy(archive, top.table, id) : null; return r ? { id: String(r.id), label, name: splitName(titleOf(r))[0] } : null; };
    return { at: n.at, total: n.total, prev: page(n.prev, '上一份'), next: page(n.next, '下一份') };
  }, [archive, top?.table, top?.id, records.length]);
  const pages = useRef(near);
  pages.current = near;
  const turn = useCallback((dir: Side, from = 0, hold?: (commit: () => void) => void) => {
    const d = body.current?.closest('dialog'), to = dir > 0 ? pages.current?.next : pages.current?.prev, t = useMi.getState().records.at(-1)?.table;
    if (!d || !to || !t) return;
    const commit = () => turnRecord(t, to.id);
    if (hold) hold(commit); else turnPage(d, dir, commit, from);
  }, [turnRecord]);
  const onReady = useCallback((d: HTMLDialogElement, calm: () => void) => {
    const near = (dir: Side): Page | null => (dir > 0 ? pages.current?.next : pages.current?.prev) || null;
    // 开着的时候趁闲把这一页拓好、上一份下一份垫好，翻页和关页就能当场交给显卡
    const a = pageable(d, () => ({ calm, turn, near })), b = tend(d, { who: () => useMi.getState().records.at(-1) || null, near });
    return () => { a(); b(); };
  }, [turn]);
  const exit = useCallback((d: HTMLDialogElement, dragged: boolean) => foldBack(d, seen.current[0], dragged) || (dragged ? null : shut(d)) || closeBy(d, dragged), []);
  const opened = records.length === 1;
  useEffect(() => { const d = body.current?.closest('dialog'); return opened && d ? peek(d, pages.current?.next || null) : undefined; }, [opened]);

  const openEdit = useMi((s) => s.openEdit);
  const openDeck = useMi((s) => s.openDeck);
  const go = useMi((s) => s.go);
  useMi((s) => s.pendingRev);
  const waiting = top ? pendingFor(archive?.pendingEdits, top.table, top.id) : [];
  const waitingKeys = Object.keys(pendingPatch(waiting));
  const card = useMemo(() => (top ? { table: top.table, id: top.id } : null), [top?.table, top?.id]);
  const deep = records.length > 1;
  useMi((s) => s.photoRev);
  const cover = useCover(archive?.ownerId || '', archive && top?.table === 'characters' ? cardIndex(archive).cover.get(top.id) : undefined);
  // 有没有海报直接写在弹层的名字上。别用 :has() 去猜：那样页面每长出一格，浏览器都要回头核对一遍
  const look = ['record', postered(top?.table) ? 'has-poster' : '', cover ? 'has-pic' : '', deep ? 'deep' : ''].filter(Boolean).join(' ');
  const fav = !!top && favorites.some((x) => x.table === top.table && x.id === top.id);
  const title = row ? titleOf(row) : '档案';

  const head = top && row && archive ? (
    <>
    <Poster key={top.table + top.id} a={archive} table={top.table} row={row} src={cover} />
    {live && postered(top.table) && <Entrance key={'in' + top.table + top.id} table={top.table} id={top.id} turned={records.length > 1} />}
    <div className="rhead">
      {top.table === 'characters' && <button className="rhead-face" data-land aria-label="拿起这张卡看看" onClick={() => openDeck({ ids: deckOf(archive, String((row as Character).project_id || '')), at: top.id })}><Portrait id={top.id} name={title} size="m" /><i aria-hidden="true"><Icon name="expand" size={11} /></i></button>}
      {top.table === 'worlds' && <button className="rhead-planet" data-land aria-label="转一转这颗星球" onClick={(e) => spinPlanet(e.currentTarget.querySelector('.planet'), 2600)}><Planet w={row as World} moons={moonsOf(cardIndex(archive).eventsPerWorld.get(top.id) || 0)} /></button>}
      {top.table === 'relationships' && <span className="rhead-knot"><Knot cat={catOf(String((row as Relationship).relation_kind || ''))} /></span>}
      {top.table === 'timeline_events' && <span className="postmark" aria-hidden="true"><small>第</small><b>{Number.isFinite(storyOrder(row)) ? String(row.story_order) : '?'}</b><small>段</small></span>}
      <div className="rhead-text">
        <div className="kind">{TABLE_TITLE[top.table] || '档案'}{top.table === 'characters' && row.role_label ? ' · ' + String(row.role_label) : ''}</div>
        <div className="dtitle">{title}</div>
        <div className="muted small">{scopeLine(archive, top.table, row)}</div>
      </div>
      {EDITABLE[top.table] && <button className="icon edit-card" aria-label="修改这张卡" onClick={() => openEdit({ table: top.table, id: top.id })}><Icon name="edit" size={17} /></button>}
      <button className={'icon fav' + (fav ? ' on' : '')} aria-pressed={fav} aria-label={fav ? '取消收藏' : '收藏'} onClick={(e) => { buzz('tap'); if (toggleFavorite(top.table, top.id)) burstAt(e.currentTarget, { bits: ['star', 'spark', 'star'], hue: 44, n: 18, power: 230 }); }}><Icon name="star" size={18} /></button>
    </div>
    </>
  ) : undefined;

  return (
    <Dialog open={!!live} onClose={() => closeRecord(false)} title={title} wide className={look} head={head} exit={exit} onGone={() => setGhost(undefined)} onReady={onReady}
      closeText={deep ? '‹' : '×'} closeLabel={deep ? '返回上一层' : '关闭'}>
      <div className="record-page">
      <div ref={body} className="record-body" key={top ? top.table + top.id : 'none'}>
        {top && !row && <p className="muted">这条档案在本机找不到了，可能已被删除或还没同步。</p>}
        {top && row && postered(top.table) && <Skills table={top.table as 'characters' | 'worlds'} id={top.id} />}
        {top && row && postered(top.table) && <Manner key={'mn' + top.id} table={top.table} id={top.id} />}
        {top && row && postered(top.table) && <Eggs key={'egg' + top.id} table={top.table} id={top.id} />}
        {waiting.length > 0 && (
          <button className="waiting-note" onClick={() => go('archive', { section: 'changes' })}>
            <Icon name="clock" size={16} />
            <span>提过 {waiting.length} 份修改，还在等核对{waitingKeys.length ? `：${waitingKeys.map(friendly).slice(0, 3).join('、')}` : ''}</span>
            <i aria-hidden="true">›</i>
          </button>
        )}
        {top && row && archive && (
          <CardContext value={card}>
          <ErrorBoundary onReset={() => closeRecord(true)} resetLabel="收起档案">
            {top.table === 'characters' ? <CharacterDetail a={archive} row={row as Character} /> :
              top.table === 'worlds' ? <WorldDetail a={archive} row={row as World} /> :
              top.table === 'timeline_events' ? <EventDetail a={archive} row={row as TimelineEvent} /> :
              top.table === 'relationships' ? <RelationshipDetail a={archive} row={row as Relationship} /> :
              top.table === 'sources' ? <SourceDetail a={archive} row={row} /> :
              top.table === 'source_chunks' ? <ChunkDetail a={archive} row={row} /> :
              <GenericDetail a={archive} row={row} />}
          </ErrorBoundary>
          </CardContext>
        )}
      </div>
      {near && (
        <nav className="turns" aria-label="翻页">
          <button disabled={!near.prev} onClick={() => turn(-1)}><small>‹ 上一份</small><b>{near.prev?.name || '到头了'}</b></button>
          <span>{near.at + 1}<i>/</i>{near.total}</span>
          <button disabled={!near.next} onClick={() => turn(1)}><small>下一份 ›</small><b>{near.next?.name || '到头了'}</b></button>
        </nav>
      )}
      {deep && <button className="textbtn close-all" onClick={() => closeRecord(true)}>全部收起</button>}
      </div>
    </Dialog>
  );
}

/** 档案顶上的海报：人物用他的封面，世界线用那颗星球的颜色。往下翻时它走得慢一点，再淡出去（纯 CSS，见 touches.css） */
/** 哪些卡顶上有海报 */
const postered = (table?: string) => table === 'characters' || table === 'worlds';
function Poster({ a, table, row, src }: { a: Archive; table: string; row: Row; src: string | null }) {
  const openCover = useMi((s) => s.openCover), id = String(row.id), idx = cardIndex(a), who = table === 'characters';
  if (!postered(table)) return null;
  const [hue, sat] = who ? [205 + hueOf(id) * 0.42, 44] : planetHue(row as World);
  return (
    <>
      <div className={'poster' + (src ? ' pic' : '')} aria-hidden="true" style={{ ['--h' as string]: hue, ['--s' as string]: sat + '%' }}>
        <div className="poster-in">{src ? <img key={src.length} src={src} alt="" draggable={false} style={frameStyle(idx.frame.get(id), 1.42, 0.27)} /> : <i className="poster-glow" />}</div>
      </div>
      <Fx on={table + ':' + id} as="poster" />
      <PosterTouch table={table} id={id} />
      {who && <button type="button" className={'poster-swap' + (src ? ' on-pic' : '')} data-feel="ink" onClick={() => openCover({ id })}><Icon name="photo" size={14} />换封面</button>}
    </>
  );
}
