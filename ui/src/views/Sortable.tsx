// 排序的界面部分：
// · SortGrid：把一组卡片变成“长按就能拖”的（人物墙、CP 墙、世界线、时间线、书房的项目卡都用它）。
// · SortButton：「整理」，打开一行一个名字的紧凑列表；能多选、能一键选中一伙人，一起挪。
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { Portrait } from '../components/Portrait';
import type { Row } from '../data/types';
import { useProgressive } from '../lib/progressive';
import { attachSort, gather, moveAll } from '../lib/sortable';
import { motionLevel } from '../motion/level';
import { useMi } from '../store';

export type Scope = { type: string; key: string };

type Many = { picked: Set<string>; before: () => void };
/** 拖动时先在本地换位，松手再存。full：完整顺序；shown：画出来了多少（没画出来的跟在后面，顺序不变）；many：多选时拖一个、带一串 */
function useSort(scope: Scope | null, full: string[], shown: number, many?: Many) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<string[] | null>(null);
  const saveOrder = useMi((s) => s.saveOrder);
  const now = useRef({ scope, full, shown, live, many });
  now.current = { scope, full, shown, live, many };
  const on = !!scope && full.length > 1;
  useEffect(() => {
    if (!on || !box.current) return;
    let lead = '';
    const block = (id: string) => { const p = now.current.many?.picked; return p && p.size > 1 && p.has(id) ? p : null; };
    return attachSort(box.current, {
      ids: () => now.current.live || now.current.full.slice(0, now.current.shown),
      badge: (id) => { const p = block(id); return p ? `共 ${p.size} 个` : ''; },
      start: (id) => { lead = id; setLive(now.current.full.slice(0, now.current.shown)); },
      move: setLive,
      end: (ids, changed, cancelled) => {
        const { scope, full, many } = now.current;
        const p = cancelled ? null : block(lead);
        if (scope && (changed || p)) {
          // 拖的时候列表可能又多画了几张、或者同步走了几张：以现在的完整名单为准，拖过的排前面，其余跟在后面
          const all = new Set(full), moved = new Set(ids);
          let next = [...ids.filter((id) => all.has(id)), ...full.filter((id) => !moved.has(id))];
          if (p) { many!.before(); next = gather(next, lead, p, full); }
          if (next.join() !== full.join()) void saveOrder(scope.type, scope.key, next);
        }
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

export const hasOrder = (scope: Scope | null) => !!scope && (useMi.getState().archive?.sortPrefs || []).some((p) => p.scope_type === scope.type && p.scope_key === scope.key);

/** person：是人物，画头像时可以用参考图 */
export type SortItem = { id: string; name: string; sub?: string; person?: boolean };
/** 一键选中的一伙，比如同一个阵营、同一个项目 */
export type Bunch = { label: string; ids: string[] };
type SortProps = { scope: Scope; items: () => SortItem[]; bunches?: () => Bunch[]; title: string; note?: string; reset?: string; label?: string };

/** 「整理」：打开一行一个名字的紧凑列表 */
export function SortButton({ title, label = '整理', ...rest }: SortProps) {
  useMi((s) => s.sortRev);
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // 没点过就不建面板：时间线一页有好多条，每条都建一个太费
  const close = () => setOpen(false);
  return (
    <>
      <button className="textbtn sort-open" data-sort-open={rest.scope.type} onClick={() => { setUsed(true); setOpen(true); }} aria-label={'整理' + title}><Icon name="sort" size={15} />{label}</button>
      {used && (
        <Dialog open={open} onClose={close} title={'整理' + title} wide className="sort-sheet" closeLabel="关闭整理">
          {open && <SheetBody {...rest} rows={rest.items()} mine={hasOrder(rest.scope)} onClose={close} />}
        </Dialog>
      )}
    </>
  );
}

/** 列表上面那行小字，右边放按钮 */
export function SortBar({ left, tip, children }: { left: string; tip?: string; children?: React.ReactNode }) {
  return <div className="sortbar"><span className="muted small">{[left, tip].filter(Boolean).join(' · ')}</span>{children}</div>;
}

const EASE = 'cubic-bezier(.2,.8,.2,1)';
function SheetBody({ scope, rows, bunches, mine, note, reset = '恢复默认顺序', onClose }: Omit<SortProps, 'title' | 'label' | 'items'> & { rows: SortItem[]; mine: boolean; onClose: () => void }) {
  const saveOrder = useMi((s) => s.saveOrder);
  const shown = useProgressive(rows.length, 16, 40); // 人多的项目上百行，先出第一屏
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [groups] = useState(() => (bunches?.() || []).filter((b) => b.ids.length > 1 && b.ids.length < rows.length));
  // 挪动以后：每一行从原来的位置滑到新位置，刚挪的那几行亮一下
  const was = useRef<Map<string, number> | null>(null);
  const lit = useRef<Set<string>>(new Set());
  const before = () => { was.current = new Map([...(box.current?.children || [])].map((el) => [(el as HTMLElement).dataset.id!, (el as HTMLElement).offsetTop])); };
  const { box, order } = useSort(scope, rows.map((r) => r.id), shown, { picked, before });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const list = order ? order.map((id) => byId.get(id)!).filter(Boolean) : rows.slice(0, shown);
  useLayoutEffect(() => {
    const old = was.current;
    if (!old || order) return; // 还在拖，等松手排好再滑
    was.current = null;
    const glow = lit.current;
    lit.current = new Set();
    if (!box.current || motionLevel() === 'off') return;
    for (const el of box.current.children as unknown as Iterable<HTMLElement>) {
      const id = el.dataset.id!, from = old.get(id), dy = Math.max(-700, Math.min(700, (from ?? el.offsetTop) - el.offsetTop));
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 300, easing: EASE });
      if (glow.has(id)) el.animate([{ boxShadow: '0 0 0 2px var(--a)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1100, easing: 'ease-out' });
    }
  });
  const move = (ids: Set<string>, where: 'top' | 'end') => {
    before();
    lit.current = ids;
    void saveOrder(scope.type, scope.key, moveAll(rows.map((r) => r.id), ids, where));
    setPicked(new Set());
    const sheet = box.current?.closest('dialog');
    sheet?.scrollTo({ top: where === 'top' ? 0 : sheet.scrollHeight });
  };
  const toggle = (ids: string[], on: boolean) => setPicked((old) => { const next = new Set(old); for (const id of ids) if (on) next.add(id); else next.delete(id); return next; });
  const n = picked.size;
  return (
    <>
      <p className="muted small sheet-note">{note || '点名字可以多选，选好一起挪；也可以按住右边的 ☰ 拖。只改你看到的先后，不会动剧情顺序和档案内容。'}</p>
      {groups.length > 0 && (
        <div className="bunches" role="group" aria-label="一键选中一伙">
          <span className="muted small">一键选</span>
          {groups.map((b) => { const all = b.ids.every((id) => picked.has(id)); return <button key={b.label} className={'chip' + (all ? ' on' : '')} aria-pressed={all} onClick={() => toggle(b.ids, !all)}>{b.label} {b.ids.length}</button>; })}
        </div>
      )}
      <div ref={box} className={'sort-rows sortable' + (n ? ' picking' : '')}>
        {list.map((r, i) => {
          const on = picked.has(r.id), flip = () => toggle([r.id], !on);
          return (
            <div key={r.id} className={'sort-row' + (on ? ' picked' : '')} data-id={r.id} role="checkbox" aria-checked={on} aria-label={r.name} tabIndex={0}
              onClick={(e) => { if (!(e.target as HTMLElement).closest('button, .sort-handle')) flip(); }} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); } }}>
              <span className="sort-face"><Portrait id={r.person ? r.id : undefined} name={r.name} size="s" /><i className="sort-tick" aria-hidden="true"><Icon name="tick" size={17} /></i></span>
              <span className="sort-name"><b>{r.name}</b>{r.sub && <small className="muted">{r.sub}</small>}</span>
              {!n && <button className="textbtn" disabled={i === 0} onClick={() => move(new Set([r.id]), 'top')} aria-label={'把' + r.name + '排到最前面'}>置顶</button>}
              <span className="sort-handle" data-sort-handle aria-hidden="true"><Icon name="grip" size={18} /></span>
            </div>
          );
        })}
      </div>
      <div className="row nowrap sheet-foot">
        {n ? (
          <>
            <button className="foot-clear" onClick={() => setPicked(new Set())} aria-label={`选了 ${n} 个，点一下全部取消`}>选了 {n} 个 ×</button>
            <button onClick={() => move(picked, 'end')}>排到最后</button>
            <button className="primary" onClick={() => move(picked, 'top')}>排到最前</button>
          </>
        ) : (
          <>
            <button disabled={!mine} onClick={() => { before(); void saveOrder(scope.type, scope.key, []); }}>{reset}</button>
            <button className="primary" onClick={onClose}>好了</button>
          </>
        )}
      </div>
    </>
  );
}
