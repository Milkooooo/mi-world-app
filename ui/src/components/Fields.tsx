// 档案字段的阅读组件：结构化内容逐层展开，技术字段收起来。
import { createContext, useContext } from 'react';
import { EDITABLE } from '../lib/editing';
import { friendly, isEmpty, parseStructured, TECH } from '../lib/format';
import { EditPencil } from '../views/Editor';

/** 正在看的是哪张卡：有它，栏目标题旁边才出铅笔 */
export const CardContext = createContext<{ table: string; id: string } | null>(null);
function Pencil({ field }: { field?: string }) {
  const card = useContext(CardContext);
  return card && field && EDITABLE[card.table] ? <EditPencil target={{ ...card, focus: field }} /> : null;
}

const STRUCT_TECH = new Set(['format', 'id', 'display_order', 'schema_version', 'import_batch_id']);

export function Value({ v, depth = 0 }: { v: unknown; depth?: number }) {
  if (v === null || v === undefined || v === '') return <span className="muted">（空）</span>;
  if (typeof v === 'boolean') return <>{v ? '是' : '否'}</>;
  if (typeof v === 'string') {
    const x = parseStructured(v);
    return x !== null ? <Value v={x} depth={depth + 1} /> : <div className="fulltext">{v}</div>;
  }
  if (depth > 14) return <span className="muted">内容层级很深，先收起来了</span>;
  if (Array.isArray(v)) {
    if (!v.length) return <span className="muted">（空列表）</span>;
    if (v.every((x) => typeof x === 'string' && x.length <= 24)) return <div className="tags">{v.map((x, i) => <span key={i}>{String(x)}</span>)}</div>;
    return <ol className="full-list">{v.map((x, i) => <li key={i}><Value v={x} depth={depth + 1} /></li>)}</ol>;
  }
  if (typeof v === 'object') {
    const obj = v as Record<string, unknown>;
    const main = Object.fromEntries(Object.entries(obj).filter(([k]) => !STRUCT_TECH.has(k)));
    return <FieldList obj={main} depth={depth + 1} />;
  }
  return <>{String(v)}</>;
}

/** edit：这些栏可以改。填前缀（比如 profile_facets）表示它们嵌在那一块里；填 true 就是卡片自己的栏 */
export function FieldList({ obj, depth = 0, empty = '暂未单独记录', edit }: { obj: Record<string, unknown> | null | undefined; depth?: number; empty?: string; edit?: true | string }) {
  const card = useContext(CardContext);
  const field = (k: string, v: unknown) => (edit === true ? (card && EDITABLE[card.table]?.some(([x]) => x === k) && parseStructured(v) === null ? k : undefined) : edit && !(Array.isArray(v) && v.some((x) => typeof x !== 'string')) ? edit + '.' + k : undefined);
  const entries = Object.entries(obj || {}).filter(([k, v]) => !TECH.test(k) && !isEmpty(v));
  if (!entries.length) return <p className="muted small">{empty}</p>;
  return (
    <dl className="field-list">
      {entries.map(([k, v]) => (
        <div key={k}>
          <dt>{friendly(k)}<Pencil field={field(k, v)} /></dt>
          <dd><Value v={v} depth={depth} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** 一组带标题的字段：[标题, 值, 能改的话是哪一栏]；空值自动跳过 */
export function Fields({ rows }: { rows: [string, unknown, string?][] }) {
  const shown = rows.filter(([, v]) => !isEmpty(v));
  if (!shown.length) return null;
  return (
    <dl className="field-list">
      {shown.map(([k, v, field]) => (
        <div key={k}>
          <dt>{k}<Pencil field={field} /></dt>
          <dd><Value v={v} /></dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ title, count, children, className }: { title: string; count?: number; children: React.ReactNode; className?: string }) {
  return (
    <section className={'dsec' + (className ? ' ' + className : '')}>
      <h4>{title}{count !== undefined ? <small> · {count}</small> : null}</h4>
      {children}
    </section>
  );
}

export const Pill = ({ children, tone }: { children: React.ReactNode; tone?: 'ok' | 'warn' | 'bad' }) => <span className={'pill' + (tone ? ' ' + tone : '')}>{children}</span>;
