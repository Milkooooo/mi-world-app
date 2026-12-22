// 空页面里的小饭团（米の世界嘛）：每种空页面它都在忙不一样的事，戳一下会蹦起来搭句话。
// 全是自己画的几笔 SVG，动作用 CSS 循环；动效调成柔和 / 关闭就老实坐着。
import { useRef, useState } from 'react';
import { burstAt } from '../motion/burst';
import { buzz } from '../motion/haptic';
import { motionLevel } from '../motion/level';

export type RiceKind = 'search' | 'people' | 'worlds' | 'ties' | 'timeline' | 'archive' | 'clear' | 'book' | 'photo';
const BODY = 'M0 -30C10 -30 14 -24 20 -13L30 6C37 19 31 28 18 28L-18 28C-31 28 -37 19 -30 6L-20 -13C-14 -24 -10 -30 0 -30Z';
const QUIPS = ['在呢在呢', '别戳啦', '再戳就散了！', '今天也辛苦啦', '嗯？叫我？', '我可是有海苔的', '偷偷歇一会儿', '等你来写呢'];

function Ball({ asleep, x = 0, y = 0, s = 1, look = '' }: { asleep?: boolean; x?: number; y?: number; s?: number; look?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className={'rice-ball ' + look}>
        <path className="rice-body" d={BODY} />
        <path className="rice-nori" d="M-11 11Q-11 8 -8 8L8 8Q11 8 11 11L11 28L-11 28Z" />
        <g className="rice-face">
          {asleep
            ? <path className="rice-line" d="M-13 -2Q-9 1.5 -5 -2M5 -2Q9 1.5 13 -2" />
            : <g className="rice-eyes"><ellipse cx="-9" cy="-3" rx="2.3" ry="3" /><ellipse cx="9" cy="-3" rx="2.3" ry="3" /></g>}
          <path className="rice-line" d={asleep ? 'M-2 3.4Q0 4.8 2 3.4' : 'M-3.2 2.4Q0 5.6 3.2 2.4'} />
          <ellipse className="rice-blush" cx="-15.5" cy="2.6" rx="3.4" ry="2" /><ellipse className="rice-blush" cx="15.5" cy="2.6" rx="3.4" ry="2" />
        </g>
      </g>
    </g>
  );
}
const Spark = ({ x, y, r, i = 0 }: { x: number; y: number; r: number; i?: number }) => <path className="rice-spark" style={{ ['--i' as string]: i }} transform={`translate(${x} ${y}) scale(${r})`} d="M0 -1C.1 -.25 .25 -.1 1 0C.25 .1 .1 .25 0 1C-.1 .25 -.25 .1 -1 0C-.25 -.1 -.1 -.25 0 -1Z" />;

const SCENE: Record<RiceKind, React.ReactNode> = {
  // 举着放大镜左看右看
  search: <><Ball look="peek" /><g className="rice-glass"><circle cx="30" cy="2" r="13" /><path d="M39.5 11.5L50 23" /><path className="shine" d="M23 -2Q25 -7 30 -8" /></g></>,
  // 捧着一张还没写字的卡
  people: <><Ball x={-14} y={2} /><g className="rice-card"><rect x="14" y="-24" width="33" height="46" rx="5" /><path d="M22.5 5C23 -1 38 -1 38.5 5M30.5 -13a4.6 4.6 0 1 0 .01 0" /><path className="faint" d="M21 13H40" /></g></>,
  // 坐在小星球上
  worlds: <><g className="rice-orbit"><Ball y={-19} s={0.72} /></g><circle className="rice-planet" cy="22" r="22" /><path className="rice-ring" d="M-37 17C-26 32 26 32 37 17" /><circle className="rice-crater" cx="-8" cy="15" r="3.4" /><circle className="rice-crater" cx="8" cy="34" r="4.6" /></>,
  // 两只挨在一起
  ties: <><Ball x={-23} y={4} s={0.82} look="lean-r" /><Ball x={23} y={4} s={0.82} look="lean-l" /><path className="rice-heart" d="M0 -14C-9 -21 -5 -29 0 -23C5 -29 9 -21 0 -14Z" /></>,
  // 坐着纸飞机沿着虚线飞
  timeline: <><path className="rice-trail" d="M-62 26C-40 40 -30 10 -10 22" /><g className="rice-fly"><path className="rice-plane" d="M-26 18L46 -6L10 30L2 20Z" /><path className="rice-plane dark" d="M2 20L46 -6L8 22L10 30Z" /><Ball x={0} y={-3} s={0.62} /></g></>,
  // 从抽屉里探出头
  archive: <><g className="rice-pop"><Ball y={-4} s={0.86} look="peek" /></g><path className="rice-drawer" d="M-46 14H46V34Q46 38 42 38H-42Q-46 38 -46 34Z" /><path className="rice-line" d="M-9 25H9" /></>,
  // 事情都做完了，睡着了
  clear: <><Ball asleep y={6} look="sleep" /><text className="rice-z" x="26" y="-14">z</text><text className="rice-z two" x="36" y="-25">z</text></>,
  // 捧着一本空白的书
  book: <><Ball y={-6} /><path className="rice-book" d="M0 18C-10 11 -26 11 -38 15V38C-26 34 -10 34 0 40C10 34 26 34 38 38V15C26 11 10 11 0 18Z" /><path className="rice-line" d="M0 18V40" /></>,
  // 举着相机
  photo: <><Ball y={-2} /><g className="rice-cam"><rect x="-21" y="8" width="42" height="27" rx="6" /><path d="M-8 8L-5 3H5L8 8" /><circle cy="21" r="8.5" /><circle className="flash" cx="14" cy="14" r="2" /></g></>,
};

export function Rice({ kind }: { kind: RiceKind }) {
  const art = useRef<SVGSVGElement>(null), n = useRef(Math.floor(Math.random() * QUIPS.length));
  const [say, setSay] = useState<{ t: string; k: number } | null>(null);
  const poke = () => {
    buzz('tap');
    n.current = (n.current + 1) % QUIPS.length;
    setSay({ t: QUIPS[n.current], k: (say?.k || 0) + 1 });
    if (motionLevel() === 'off') return;
    art.current?.querySelector('.rice-stage')?.animate([{ transform: 'none' }, { transform: 'scale(1.12, .84)', offset: 0.18 }, { transform: 'translateY(-15px) scale(.93, 1.1)', offset: 0.45 }, { transform: 'translateY(0) scale(1.1, .88)', offset: 0.72 }, { transform: 'none' }], { duration: 560, easing: 'ease-out' });
    burstAt(art.current, { bits: kind === 'ties' ? ['heart', 'spark'] : ['spark', 'star', 'dot'], hue: kind === 'ties' ? 340 : 46, n: 10, power: 170, size: 6, spread: 40 });
  };
  return (
    <button type="button" className="rice" data-rice={kind} aria-label="戳一下小饭团" onClick={poke}>
      <svg ref={art} viewBox="-66 -46 132 92" width="132" height="92" aria-hidden="true"><g className="rice-stage">{SCENE[kind]}</g><Spark x={-48} y={-26} r={5} /><Spark x={50} y={-32} r={3.6} i={1} /><Spark x={-56} y={10} r={3} i={2} /></svg>
      {say && <span key={say.k} className="rice-say" onAnimationEnd={() => setSay(null)}>{say.t}</span>}
    </button>
  );
}
