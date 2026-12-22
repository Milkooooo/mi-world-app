import { Monogram } from '../components/Monogram';
import type { Row } from '../data/types';
import { titleOf } from '../lib/format';
import { useMi } from '../store';

/** 点了就在档案弹层里再打开一层 */
export function RecordChip({ table, row, mono, label }: { table: string; row: Row; mono?: boolean; label?: string }) {
  const open = useMi((s) => s.openRecord);
  const t = titleOf(row);
  return (
    <button className="rchip" data-feel="ink" onClick={() => open(table, String(row.id))}>
      {mono && <Monogram text={t} seed={String(row.id)} size="s" />}
      {label && <small>{label}</small>}
      <span>{t}</span>
    </button>
  );
}

export function RecordRow({ table, row, kind, sub }: { table: string; row: Row; kind?: string; sub?: string }) {
  const open = useMi((s) => s.openRecord);
  return (
    <button className="rrow" data-feel="ink" onClick={() => open(table, String(row.id))}>
      <span className="rrow-main">
        {kind && <small className="kind">{kind}</small>}
        <b>{titleOf(row)}</b>
        {sub && <small className="muted">{sub}</small>}
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}
