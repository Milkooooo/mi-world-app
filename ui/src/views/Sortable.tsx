// 排序的界面部分：
// · SortGrid：把一组卡片变成“长按就能拖”的（人物墙、CP 墙、世界线、时间线、书房的项目卡都用它）。
// · SortBar：列表上面那行小字，点「整理」打开一行一个名字的紧凑列表，人多的时候好排。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { Monogram } from '../components/Monogram';
import type { Row } from '../data/types';
import { useProgressive } from '../lib/progressive';
import { attachSort } from '../lib/sortable';
import { motionLevel } from '../motion/level';
import { useMi } from '../store';

export type Scope = { type: string; key: string };

/** 拖动时先在本地换位，松手再存。full：完整顺序；shown：画出来了多少（没画出来的跟在后面，顺序不变） */
function useSort(scope: Scope | null, full: string[], shown: number) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<string[] | null>(null);
  const saveOrder = useMi((s) => s.saveOrder);
  const now = useRef({ scope, full, shown, live });
  now.current = { scope, full, shown, live };
  const on = !!scope && full.length > 1;
  useEffect(() => {
    if (!on || !box.current) return;
    return attachSort(box.current, {
      ids: () => now.current.live || now.current.full.slice(0, now.current.shown),
      start: () => setLive(now.current.full.slice(0, now.current.shown)),
      move: setLive,
      end: (ids, changed) => {
        const { scope, full } = now.current;
        // 拖的时候列表可能又多画了几张、或者同步走了几张：以现在的完整名单为准，拖过的排前面，其余跟在后面
        const all = new Set(full), moved = new Set(ids);
        if (changed && scope) void saveOrder(scope.type, scope.key, [...ids.filter((id) => all.has(id)), ...full.filter((id) => !moved.has(id))]);
        setLive(null);
      },
    });
  }, [on, scope?.type, scope?.key, saveOrder]);
  return { box, order: live, on };
}

type GridProps<T extends Row> = { scope: Scope | null; rows: T[]; shown?: number; className: string; render: (r: T) => React.ReactNode; children?: React.ReactNode };
export function SortGrid<T extends Row>({ scope, rows, shown = rows.length, className, render, children }: GridProps<T>) {
  const { box, order, on } = useSort(scope, rows.map((r) => String(r.id)), shown);
  const byId = order && new Map(rows.map((r) => [String(r.id), r]));
  const list = order ? order.map((id) => byId!.get(id)).filter(Boolean) as T[] : rows.slice(0, shown);
  return <div ref={box} className={className + (on ? ' sortable' : '')} data-sort={on ? scope!.type : undefined}>{list.map(render)}{children}</div>;
}

const hasOrder = (scope: Scope | null) => !!scope && (useMi.getState().archive?.sortPrefs || []).some((p) => p.scope_type === scope.type && p.scope_key === scope.key);

export type SortItem = { id: string; name: string; sub?: string };
type SortProps = { scope: Scope; items: () => SortItem[]; title: string };

/** 「整理」：打开一行一个名字的紧凑列表 */
export function SortButton({ scope, items, title }: SortProps) {
  useMi((s) => s.sortRev);
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // 没点过就不建面板：时间线一页有好多条，每条都建一个太费
  return (
    <>
      <button className="textbtn sort-open" data-sort-open={scope.type} onClick={() => { setUsed(true); setOpen(true); }} aria-label={'整理' + title}><Icon name="sort" size={15} />整理</button>
      {used && <SortSheet open={open} onClose={() => setOpen(false)} scope={scope} items={items} title={title} mine={hasOrder(scope)} />}
    </>
  );
}

/** 列表上面那行小字。scope 为空（看的是全部项目、或者正在筛选）时只说 idle 那句 */
export function SortBar({ scope, left, idle, count, ...rest }: Omit<SortProps, 'scope'> & { scope: Scope | null; count: number; left?: string; idle?: string }) {
  useMi((s) => s.sortRev);
  const can = scope && count > 1;
  const tip = can ? (hasOrder(scope) ? '按我排的顺序' : '长按卡片可以拖动') : count > 1 ? idle : '';
  return (
    <div className="sortbar">
      <span className="muted small">{[left, tip].filter(Boolean).join(' · ')}</span>
      {can && <SortButton scope={scope} {...rest} />}
    </div>
  );
}

function SortSheet({ open, onClose, scope, items, title, mine }: { open: boolean; onClose: () => void; scope: Scope; items: () => SortItem[]; title: string; mine: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title={'整理' + title} wide className="sort-sheet" closeLabel="关闭整理">
      {open && <SheetBody scope={scope} rows={items()} mine={mine} onClose={onClose} />}
    </Dialog>
  );
}

function SheetBody({ scope, rows, mine, onClose }: { scope: Scope; rows: SortItem[]; mine: boolean; onClose: () => void }) {
  const saveOrder = useMi((s) => s.saveOrder);
  const shown = useProgressive(rows.length, 16, 40); // 人多的项目上百行，先出第一屏
  const { box, order } = useSort(scope, rows.map((r) => r.id), shown);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const list = order ? order.map((id) => byId.get(id)!) : rows.slice(0, shown);
  // 点「置顶」：那一行滑上去，别的往下让
  const was = useRef<Map<string, number> | null>(null);
  const tops = () => new Map([...(box.current?.children || [])].map((el) => [(el as HTMLElement).dataset.id!, (el as HTMLElement).offsetTop]));
  useLayoutEffect(() => {
    const old = was.current;
    was.current = null;
    if (!old || !box.current || motionLevel() === 'off') return;
    for (const el of box.current.children as unknown as Iterable<HTMLElement>) {
      const dy = (old.get(el.dataset.id!) ?? el.offsetTop) - el.offsetTop;
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });
  const toTop = (id: string) => { was.current = tops(); void saveOrder(scope.type, scope.key, [id, ...rows.map((r) => r.id).filter((x) => x !== id)]); };
  return (
    <>
      <p className="muted small sheet-note">按住右边的 ☰ 拖，或者点「置顶」。只改你看到的先后，不会动剧情顺序和档案内容。</p>
      <div ref={box} className="sort-rows sortable">
        {list.map((r, i) => (
          <div key={r.id} className="sort-row" data-id={r.id}>
            <Monogram text={r.name} seed={r.id} size="s" />
            <span className="sort-name"><b>{r.name}</b>{r.sub && <small className="muted">{r.sub}</small>}</span>
            <button className="textbtn" disabled={i === 0} onClick={() => toTop(r.id)} aria-label={'把' + r.name + '排到最前面'}>置顶</button>
            <span className="sort-handle" data-sort-handle aria-hidden="true"><Icon name="grip" size={18} /></span>
          </div>
        ))}
      </div>
      <div className="row sheet-foot">
        <button disabled={!mine} onClick={() => { was.current = tops(); void saveOrder(scope.type, scope.key, []); }}>恢复默认顺序</button>
        <button className="primary" onClick={onClose}>好了</button>
      </div>
    </>
  );
}
