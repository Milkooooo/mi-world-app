// 一段关系走到某一步，两个人离得多近、是什么颜色。照着这一步的名字和情感变化里的字眼猜，只用来画画面，不写回档案。
import { CATS, type Cat } from './graph';
import type { Row } from '../data/types';

export type Mood = { near: number; cat: Cat; rift: boolean };

const txt = (v: unknown) => (typeof v === 'string' ? v : '');
// 从近到远；同一句里先看最重的那个
const NEAR: [RegExp, number][] = [
  [/告白|表白|说破|在一起|确定关系|吻|亲吻|相爱|恋人|情侣|热恋|结婚|婚后|同居/, 1],
  [/心动|暧昧|喜欢|依恋|吃醋|舍不得|想念|私留|约会|独照|亲密|上瘾|撒娇/, 0.82],
  [/救援|害怕失去|锚定|牵连|守护|保护|拼命|托付|秘密|交心|知晓心事|生死/, 0.7],
  [/和解|信任|默契|道歉|照料|照护|照顾|关怀|关照|陪|送行|兄弟|姐妹|挚友|搭档|战友|结拜|共同|并肩|休养|支持/, 0.6],
  [/熟悉|熟络|友情|同学|约好|帮忙|互助|玩笑|拌嘴|打赌|拍照|继续/, 0.46],
  [/初识|初见|初遇|起点|认识|第一次见|试探|好奇|探问/, 0.24],
];
const RIFT = /裂痕|冷战|争吵|争论|吵架|冲突|决裂|闹翻|误会|疏远|反目|背叛|失望|对立|敌对|隐瞒|失踪|分手|旧账|疑虑|抗争/;
const HEAL = /和解|修复|道歉|和好|冰释|说开/;

/** 情感变化是整句话，里面常有“尚未交往”“没有告白”：带否定的半句不算数 */
const said = (s: string) => s.slice(0, 200).split(/[，。；：,;:、]/).filter((x) => !/不|没|未|无|非|否认|另有|别人/.test(x)).join('，');
const plain = (s: string) => s.replace(/(非|不是|并非|不|没有|没|未|拒绝)(恋爱|爱情|恋人|喜欢|心动|暧昧|信任|和解|告白|表白)/g, '');
const look = (s: string) => NEAR.find(([re]) => re.test(s))?.[1];

export function moodOf(h: Row, base: Cat): Mood {
  const name = plain(txt(h.stage_name)), more = said(txt(h.emotional_change)), at = look(name);
  const rift = (RIFT.test(name) && !HEAL.test(name)) || (at === undefined && RIFT.test(more) && !HEAL.test(more));
  let near = rift ? 0.06 : at ?? look(more) ?? 0.5;
  // 朋友、家人之间聊到“心动”“喜欢”，说的多半是别人
  if (base !== 'love' && near > 0.7 && near < 1) near = 0.7;
  // 颜色：闹翻是对手色；感情线动心之前先是伙伴色；其余就是这段关系本来的颜色
  const cat: Cat = rift ? 'rival' : near === 1 ? 'love' : base === 'love' && near < 0.7 ? 'friend' : base;
  return { near, cat, rift };
}

/** 真正走过的步子：有先后顺序的才算；“当前快照”这种没排序的归档记录不算一步 */
export function steps(rows: Row[]): Row[] {
  const has = rows.filter((h) => h.story_order !== null && h.story_order !== undefined && h.story_order !== '');
  return has.length >= 2 ? has : rows;
}

export const hueOf = (m: Mood) => `hsl(${CATS[m.cat].hue} ${CATS[m.cat].sat}% 62%)`;
