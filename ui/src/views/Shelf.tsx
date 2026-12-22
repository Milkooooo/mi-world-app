// 书房里的“我的收藏”和“接着上次翻阅”（只存在这台手机上）。
import { useShallow } from 'zustand/react/shallow';
import { Icon } from '../components/Icon';
import { pname, rowBy, TABLE_TITLE } from '../lib/lookup';
import { useMi } from '../store';

export function Shelf() {
  const { archive: a, favorites, recent, openRecord } = useMi(useShallow((s) => ({ archive: s.archive, favorites: s.favorites, recent: s.recent, openRecord: s.openRecord })));
  if (!a?.complete) return null;
  const favs = favorites.filter((x) => rowBy(a, x.table, x.id));
  const recents = recent.filter((x) => rowBy(a, x.table, x.id));
  if (!favs.length && !recents.length) return null;
  return (
    <>
      {favs.length > 0 && (
        <>
          <div className="section"><h2><Icon name="star" size={17} /> 我的收藏</h2><span className="muted small">{favs.length} 张卡片</span></div>
          <div className="shelf-row" data-shelf="favorites">
            {favs.slice(0, 12).map((x) => (
              <button key={x.table + x.id} className="shelf-card" data-table={x.table} data-feel="ink" onClick={() => openRecord(x.table, x.id)}>
                <i className="ribbon" aria-hidden="true" />
                <small>{TABLE_TITLE[x.table] || '档案'}</small>
                <b>{x.title}</b>
                <span>{x.project_id ? pname(a, x.project_id) : '通用资料'}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {recents.length > 0 && (
        <>
          <div className="section"><h2>接着上次翻阅</h2><span className="muted small">最近打开</span></div>
          <div className="rrows" data-shelf="recent">
            {recents.slice(0, 5).map((x) => (
              <button key={x.table + x.id} className="rrow" data-feel="ink" onClick={() => openRecord(x.table, x.id)}>
                <span className="rrow-main"><small className="kind">{TABLE_TITLE[x.table] || '档案'}</small><b>{x.title}</b><small className="muted">{x.project_id ? pname(a, x.project_id) : '文字档案'}</small></span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
