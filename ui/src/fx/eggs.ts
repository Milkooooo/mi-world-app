// 彩蛋册：每个人四个。big 藏在大招里（连点三下），one、two 藏在招放完留下来的那些小玩意儿里，pull 藏在页面最底下（拉到底了再往上拽）。
// 找到过哪些只记在这台手机上。话里不提名字：同一种元素、同一种兵器的人都会用到。
import { create } from 'zustand';
import type { Sig } from './sig';

export type EggSlot = 'big' | 'one' | 'two' | 'pull';
export type Egg = { slot: EggSlot; title: string; /** 冒出来的那句话 */ say: string; /** 没找到之前给的线索 */ hint: string };
export const SLOTS: EggSlot[] = ['big', 'one', 'two', 'pull'];
const BIG = '放大招的时候，连点三下';
const T: Record<Sig, [string, string, string][]> = {
  circuit: [['跳闸', '跳闸了……等两秒。', BIG], ['谁关的灯', '谁关的灯！手电呢手电呢……', '手指别抬，一笔划过五个框'], ['别戳', '啪！说了静电很疼的！', '那团静电，连着戳它五下'], ['有点高', '有、有点高……快放我下去。', '拉到最底下，再往上拽住不放']],
  gaze: [['一颗星的一辈子', '一颗星的一辈子。', BIG], ['流星', '许愿了吗？', '拎起那颗星，用力甩出去'], ['借你一对翅膀', '借你一会儿，记得还。', '一口气把落下的羽毛全扫起来'], ['日食', '挡一会儿，省得晃眼。', '拉到最底下，再往上拽一把']],
  tide: [['水面平了', '嘘，水面平了。', BIG], ['笑一个', '笑一个嘛～', '把整面玻璃擦干净'], ['真生气了', '我说，别再戳啦。', '一直戳底下那汪水'], ['泼你一脸', '是你先拽我的哦。', '拉到最底下，再往上拽一把']],
  lattice: [['花屏', '卡带花屏了，吹一吹。', BIG], ['暂停', '我说继续，才继续。', '找块空地方，按住别动'], ['三连', '三连。手感还行。', '把冰刀拔出来甩飞，连着三把'], ['续关', '投个币，从头再来。', '拉到最底下，再往上拽一把']],
  chainfire: [['俯冲', '抓稳，要俯冲了！', BIG], ['连环响', '再来一次！！', '让火星一颗带一颗，连响十二下'], ['灭了吗', '灭、灭了吗？……骗你的！', '把烧着的框角一个个全捂灭'], ['跳楼机', '啊啊啊啊——再来一次！', '拉到最底下，再往上拽高点，松手']],
  forge: [['99%', '99%……工作永远做不完的。', BIG], ['补糖', '用脑就得补糖。', '点那滴液态金属，点到它变成棒棒糖'], ['少颗螺丝', '少颗螺丝，也能跑。', '把同一块框上的螺丝全拧一遍'], ['假进度条', '好了。其实早就好了。', '拉到最底下，它卡在 99%，再拽一把']],
  stomp: [['照你的拍子', '照着你敲的拍子来。', BIG], ['看我的', '都看好了，看我的！', '框歪了就替它拍正，拍正三回'], ['脚下留神', '脚下留神。', '两秒里使劲敲六下'], ['踩稳了', '踩稳了！', '拉到最底下，再往上拽一把']],
  vacuum: [['····', '····', BIG], ['风停了', '····', '什么都别碰，安静五秒'], ['归队', '……跟上。', '来回快划，把羽毛全吹起来'], ['离弦', '走了。', '拉到最底下，当弓弦拽满，松手']],
  overgrow: [['先喝口水', '渴了，先喝口水。', BIG], ['浇水', '谢了，正渴。', '把手机往一边歪，给它浇点水（按住小苗不放也行）'], ['越割越精神', '割吧，割完它更精神。', '快快地划，连着割断三根藤'], ['记仇', '轻点拽，它记仇。', '拉到最底下，再往上拽，跟藤比比力气']],
  rift: [['装反了', '哎，整页装反了。', BIG], ['没修好', '骗你的，没修好。', '掉下来的那块，替它拼回去三回'], ['背面', '背面也看看？', '把一道裂隙拖进另一道里'], ['走捷径', '走捷径，不用谢。', '拉到最底下再拽，会从另一头出来']],
};
export const eggsOf = (s: Sig): Egg[] => T[s].map(([title, say, hint], i) => ({ slot: SLOTS[i], title, say, hint }));
export const eggOf = (s: Sig, slot: EggSlot) => eggsOf(s)[SLOTS.indexOf(slot)];

const KEY = 'mi_eggs';
const load = (): Record<string, 1> => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export const useEggs = create<{ got: Record<string, 1> }>(() => ({ got: load() }));
export const eggKey = (s: Sig, slot: EggSlot) => s + '.' + slot;
/** 找到一个：头一回返回 true */
export function hatch(s: Sig, slot: EggSlot): boolean {
  const k = eggKey(s, slot), { got } = useEggs.getState(); if (got[k]) return false;
  const next = { ...got, [k]: 1 as const }; useEggs.setState({ got: next });
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 存不了，这回照样算数 */ }
  return true;
}
export const countEggs = (got: Record<string, 1>, s: Sig) => SLOTS.filter((q) => got[eggKey(s, q)]).length;
