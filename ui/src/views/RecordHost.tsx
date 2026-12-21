// 档案弹层：可以从人物点进关系、再点进剧情……返回键（或左上角 ‹）一层层退回去。
import { useShallow } from 'zustand/react/shallow';
import { useEffect, useRef } from 'react';
import { Dialog } from '../components/Dialog';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Icon } from '../components/Icon';
import { Monogram } from '../components/Monogram';
import type { Character, Relationship, TimelineEvent, World } from '../data/types';
import { titleOf } from '../lib/format';
import { rowBy, TABLE_TITLE } from '../lib/lookup';
import { useMi } from '../store';
import { CharacterDetail, ChunkDetail, EventDetail, GenericDetail, RelationshipDetail, scopeLine, SourceDetail, WorldDetail } from './details';

export function RecordHost() {
  const { records, archive, closeRecord, favorites, toggleFavorite } = useMi(useShallow((s) => ({ records: s.records, archive: s.archive, closeRecord: s.closeRecord, favorites: s.favorites, toggleFavorite: s.toggleFavorite })));
  const top = records[records.length - 1];
  const row = top && archive ? rowBy(archive, top.table, top.id) : null;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.closest('dialog')?.scrollTo({ top: 0 }); }, [top?.table, top?.id]);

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
      <button className={'icon fav' + (fav ? ' on' : '')} aria-pressed={fav} aria-label={fav ? '取消收藏' : '收藏'} onClick={() => toggleFavorite(top.table, top.id)}><Icon name="star" size={18} /></button>
    </div>
  ) : undefined;

  return (
    <Dialog open={!!top} onClose={() => closeRecord(false)} title={title} wide className="record" head={head}
      closeText={deep ? '‹' : '×'} closeLabel={deep ? '返回上一层' : '关闭'}>
      <div ref={body} className="record-body" key={top ? top.table + top.id : 'none'}>
        {top && !row && <p className="muted">这条档案在本机找不到了，可能已被删除或还没同步。</p>}
        {top && row && archive && (
          <ErrorBoundary onReset={() => closeRecord(true)} resetLabel="收起档案">
            {top.table === 'characters' ? <CharacterDetail a={archive} row={row as Character} /> :
              top.table === 'worlds' ? <WorldDetail a={archive} row={row as World} /> :
              top.table === 'timeline_events' ? <EventDetail a={archive} row={row as TimelineEvent} /> :
              top.table === 'relationships' ? <RelationshipDetail a={archive} row={row as Relationship} /> :
              top.table === 'sources' ? <SourceDetail a={archive} row={row} /> :
              top.table === 'source_chunks' ? <ChunkDetail a={archive} row={row} /> :
              <GenericDetail a={archive} row={row} />}
          </ErrorBoundary>
        )}
      </div>
      {deep && <button className="textbtn close-all" onClick={() => closeRecord(true)}>全部收起</button>}
    </Dialog>
  );
}
