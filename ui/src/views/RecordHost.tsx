// 档案弹层：可以从人物点进关系、再点进剧情……返回键（或左上角 ‹）一层层退回去。
import { useShallow } from 'zustand/react/shallow';
import { useEffect, useMemo, useRef } from 'react';
import { Dialog } from '../components/Dialog';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { CardContext } from '../components/Fields';
import { Icon } from '../components/Icon';
import { Monogram } from '../components/Monogram';
import type { Character, Relationship, TimelineEvent, World } from '../data/types';
import { EDITABLE } from '../lib/editing';
import { friendly, titleOf } from '../lib/format';
import { rowBy, TABLE_TITLE } from '../lib/lookup';
import { useMi } from '../store';
import { CharacterDetail, ChunkDetail, EventDetail, GenericDetail, RelationshipDetail, scopeLine, SourceDetail, WorldDetail } from './details';
import { pendingFor, pendingPatch } from './Editor';

export function RecordHost() {
  const { records, archive, closeRecord, favorites, toggleFavorite } = useMi(useShallow((s) => ({ records: s.records, archive: s.archive, closeRecord: s.closeRecord, favorites: s.favorites, toggleFavorite: s.toggleFavorite })));
  const top = records[records.length - 1];
  const row = top && archive ? rowBy(archive, top.table, top.id) : null;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.closest('dialog')?.scrollTo({ top: 0 }); }, [top?.table, top?.id]);

  const openEdit = useMi((s) => s.openEdit);
  const go = useMi((s) => s.go);
  useMi((s) => s.pendingRev);
  const waiting = top ? pendingFor(archive?.pendingEdits, top.table, top.id) : [];
  const waitingKeys = Object.keys(pendingPatch(waiting));
  const card = useMemo(() => (top ? { table: top.table, id: top.id } : null), [top?.table, top?.id]);
  const deep = records.length > 1;
  const fav = !!top && favorites.some((x) => x.table === top.table && x.id === top.id);
  const title = row ? titleOf(row) : '档案';

  const head = top && row && archive ? (
    <div className="rhead">
      {(top.table === 'characters' || top.table === 'relationships') && <Monogram text={title} seed={top.id} size="l" />}
      <div className="rhead-text">
        <div className="kind">{TABLE_TITLE[top.table] || '档案'}{top.table === 'characters' && row.role_label ? ' · ' + String(row.role_label) : ''}</div>
        <div className="dtitle">{title}</div>
        <div className="muted small">{scopeLine(archive, top.table, row)}</div>
      </div>
      {EDITABLE[top.table] && <button className="icon edit-card" aria-label="修改这张卡" onClick={() => openEdit({ table: top.table, id: top.id })}><Icon name="edit" size={17} /></button>}
      <button className={'icon fav' + (fav ? ' on' : '')} aria-pressed={fav} aria-label={fav ? '取消收藏' : '收藏'} onClick={() => toggleFavorite(top.table, top.id)}><Icon name="star" size={18} /></button>
    </div>
  ) : undefined;

  return (
    <Dialog open={!!top} onClose={() => closeRecord(false)} title={title} wide className="record" head={head}
      closeText={deep ? '‹' : '×'} closeLabel={deep ? '返回上一层' : '关闭'}>
      <div ref={body} className="record-body" key={top ? top.table + top.id : 'none'}>
        {top && !row && <p className="muted">这条档案在本机找不到了，可能已被删除或还没同步。</p>}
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
      {deep && <button className="textbtn close-all" onClick={() => closeRecord(true)}>全部收起</button>}
    </Dialog>
  );
}
