// “改前 → 改后”的对比：文字逐字标出删掉和加上的；结构化内容左右两栏对照。
import { useMemo } from 'react';
import { changeRatio, diffText, leafChanges, type Piece } from '../lib/diff';
import { friendly, parseStructured, plain } from '../lib/format';
import { Value } from './Fields';

const asText = (v: unknown) => (v == null ? '' : typeof v === 'string' && parseStructured(v) === null ? v : null);

const asObject = (v: unknown) => { const x = typeof v === 'string' ? parseStructured(v) : v; return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null; };

/** 没改的长段落只留改动两边的几个字 */
const CONTEXT = 22;
function trim(ps: Piece[]): Piece[] {
  return ps.map((p, i) => {
    if (p.t !== 'same' || p.s.length <= CONTEXT * 2 + 8) return p;
    const head = i > 0 ? p.s.slice(0, CONTEXT) : '', tail = i < ps.length - 1 ? p.s.slice(-CONTEXT) : '';
    return { t: 'same', s: head + ' … ' + tail };
  });
}

/** brief：只列改动附近的字（编辑时用） */
export function Diff({ before, after, brief }: { before: unknown; after: unknown; brief?: boolean }) {
  const a = asText(before), b = asText(after);
  const full = useMemo(() => (a !== null && b !== null ? diffText(a, b) : null), [a, b]);
  if (full && (brief || changeRatio(full) < 0.85)) {
    const pieces = brief ? trim(full) : full;
    return (
      <div className="diff-inline fulltext">
        {pieces.map((p, i) => (p.t === 'same' ? <span key={i}>{p.s}</span> : p.t === 'del' ? <del key={i}>{p.s}</del> : <ins key={i}>{p.s}</ins>))}
      </div>
    );
  }
  // 一大块资料里只改了几项：只列那几项，不用在整块里找
  const x = asObject(before), y = asObject(after);
  const leaves = x && y ? leafChanges(x, y) : [];
  if (leaves.length && leaves.length <= 40) {
    return <>{leaves.map((l) => <div key={l.path.join('.')} className="diff-leaf"><h5>{l.path.map(friendly).slice(-2).join(' · ')}</h5><Diff before={l.before} after={l.after} brief={brief} /></div>)}</>;
  }
  // 几乎整段换掉了、或者是整块新写的：并排看更清楚
  return (
    <div className="diff-cols">
      <section><h5>改前</h5>{before == null || before === '' ? <span className="muted">（空）</span> : <Value v={before} />}</section>
      <section><h5>改后</h5>{after == null || after === '' ? <span className="muted">（空）</span> : <Value v={after} />}</section>
    </div>
  );
}

/** 两份完整记录对比：只列出变了的字段 */
export function changedKeys(before: Record<string, unknown> | null, after: Record<string, unknown> | null): string[] {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  return [...keys].filter((k) => plain(before?.[k]) !== plain(after?.[k]));
}
