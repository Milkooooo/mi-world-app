// “改前 → 改后”的对比：文字逐字标出删掉和加上的；结构化内容左右两栏对照。
import { useMemo } from 'react';
import { changeRatio, diffText } from '../lib/diff';
import { parseStructured, plain } from '../lib/format';
import { Value } from './Fields';

const asText = (v: unknown) => (v == null ? '' : typeof v === 'string' && parseStructured(v) === null ? v : null);

export function Diff({ before, after }: { before: unknown; after: unknown }) {
  const a = asText(before), b = asText(after);
  const pieces = useMemo(() => (a !== null && b !== null ? diffText(a, b) : null), [a, b]);
  if (pieces && changeRatio(pieces) < 0.85) {
    return (
      <div className="diff-inline fulltext">
        {pieces.map((p, i) => (p.t === 'same' ? <span key={i}>{p.s}</span> : p.t === 'del' ? <del key={i}>{p.s}</del> : <ins key={i}>{p.s}</ins>))}
      </div>
    );
  }
  // 几乎整段换掉了、或者是结构化内容：并排看更清楚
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
