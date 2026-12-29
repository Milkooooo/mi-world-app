// 这份档案按谁的脾气来：点按钮、展开、翻到底、翻页、关上时的反应（见 fx/manner）。自己什么也不画，只管搬进来、搬出去。
import { useEffect, useRef } from 'react';
import { attach } from '../fx/manner';
import { useMi } from '../store';
import { useAura } from './Skills';

export function Manner({ table, id }: { table: string; id: string }) {
  const aura = useAura(table, id), motion = useMi((s) => s.motion), at = useRef<HTMLSpanElement>(null);
  useEffect(() => { const d = at.current?.closest('dialog'); return d && aura ? attach(d, aura) : undefined; }, [aura, motion]);
  return <span ref={at} hidden />;
}
