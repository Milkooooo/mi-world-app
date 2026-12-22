// 卡片里放特效的那一格（画布由 fx/live 塞进来）。
import type { CSSProperties } from 'react';
import { fxRef, type FxAs } from '../fx/live';

export const Fx = ({ on, as, at, busy, away, style }: { /** characters:编号 / worlds:编号 / move:招式 */ on: string; as: FxAs; /** 前面那件东西站在哪儿：x,y,宽,高,圆角 */ at?: string; /** 别处再忙它也接着画 */ busy?: boolean; /** 先避一避 */ away?: boolean; style?: CSSProperties }) => <i key={as + on} ref={fxRef} className={'fx fx-' + as + (away ? ' away' : '')} data-fx={on} data-as={as} data-at={at} data-busy={busy ? '' : undefined} style={style} aria-hidden="true" />;
