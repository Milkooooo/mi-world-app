// 特效名录：叫什么、什么颜色、按下去迸什么。只有名字，不含画法（画法在后台线程里，见 fx.worker）。
import type { Bit } from '../motion/burst';

export type MoveId = string;
export type MoveInfo = {
  /** 菜单里的叫法 */
  label: string;
  hue: number; hue2?: number; sat?: number;
  /** 手指按下去时迸出来的小东西 */
  bits: Bit[];
  /** 放招用多久（毫秒） */
  ms?: number;
};
/** 一张卡的特效：主招、副招，加上星座 / 星兽 / 武器这几样身份 */
export type Aura = { main: MoveId; sub: MoveId[]; sky?: string; beast?: string; weapon?: string; /** 招式：名字 + 放哪一个特效 */ skills: { name: string; move: MoveId }[]; hue: number; /** 颜色有多浓；没写就用这一招默认的 */ sat?: number; /** 用自己的颜色，不用这一招默认的 */ own?: number; /** 这回放的不是专属大招 */ plain?: boolean; /** 攒了几片叶子（这台手机上翻开过几次） */ leaf?: number };

export const CATALOG: Record<MoveId, MoveInfo> = {
  bolt: { label: '雷电', hue: 252, hue2: 214, sat: 66, bits: ['bolt', 'spark'] },
  light: { label: '圣光', hue: 46, hue2: 210, sat: 70, bits: ['spark', 'star'] },
  void: { label: '黑洞', hue: 276, hue2: 320, sat: 78, bits: ['dot', 'spark'], ms: 3600 },
  metal: { label: '金属', hue: 42, hue2: 205, sat: 46, bits: ['spark', 'dot'] },
  grass: { label: '草木', hue: 134, hue2: 78, sat: 62, bits: ['leaf', 'petal'] },
  water: { label: '水流', hue: 202, hue2: 176, sat: 84, bits: ['dot', 'spark'] },
  fire: { label: '烈火', hue: 14, hue2: 42, sat: 96, bits: ['spark', 'dot'] },
  wind: { label: '疾风', hue: 168, hue2: 196, sat: 52, bits: ['petal', 'spark'] },
  earth: { label: '岩土', hue: 30, hue2: 48, sat: 46, bits: ['dot', 'spark'] },
  ice: { label: '寒冰', hue: 198, hue2: 216, sat: 74, bits: ['spark', 'dot'] },
  blood: { label: '血月', hue: 350, hue2: 320, sat: 78, bits: ['petal', 'dot'] },
  sea: { label: '怒海', hue: 208, hue2: 46, sat: 82, bits: ['dot', 'spark'] },
  cosmo: { label: '小宇宙', hue: 46, hue2: 30, sat: 88, bits: ['star', 'spark'] },
  needle: { label: '毒针', hue: 352, hue2: 12, sat: 92, bits: ['spark', 'dot'], ms: 3000 },
  galaxy: { label: '银河星爆', hue: 226, hue2: 290, sat: 80, bits: ['star', 'spark'], ms: 3000 },
  rift: { label: '异次元', hue: 248, hue2: 310, sat: 76, bits: ['spark', 'dot'] },
  illusion: { label: '幻惑', hue: 312, hue2: 262, sat: 74, bits: ['spark', 'dot'] },
  diamond: { label: '冻气', hue: 194, hue2: 158, sat: 80, bits: ['spark', 'star'] },
  lotus: { label: '宝轮莲华', hue: 44, hue2: 330, sat: 78, bits: ['petal', 'spark'] },
  crystal: { label: '水晶墙', hue: 286, hue2: 46, sat: 66, bits: ['spark', 'star'] },
  dragon: { label: '升龙', hue: 152, hue2: 48, sat: 70, bits: ['spark', 'dot'] },
  arrow: { label: '黄金箭', hue: 44, hue2: 20, sat: 92, bits: ['star', 'spark'] },
  plasma: { label: '光速拳', hue: 50, hue2: 205, sat: 92, bits: ['bolt', 'spark'] },
  soul: { label: '积尸气', hue: 206, hue2: 268, sat: 62, bits: ['dot', 'spark'] },
  phoenix: { label: '凤翼', hue: 18, hue2: 46, sat: 98, bits: ['petal', 'spark'] },
  rose: { label: '玫瑰', hue: 344, hue2: 130, sat: 80, bits: ['petal', 'petal'] },
  horn: { label: '巨角冲击', hue: 40, hue2: 20, sat: 88, bits: ['spark', 'star'] },
  sword: { label: '圣剑', hue: 58, hue2: 200, sat: 58, bits: ['spark', 'star'], ms: 3200 },
  meteor: { label: '流星拳', hue: 212, hue2: 46, sat: 88, bits: ['star', 'spark'] },
  chain: { label: '锁链', hue: 322, hue2: 262, sat: 58, bits: ['spark', 'dot'] },
  goddess: { label: '女神之辉', hue: 44, hue2: 280, sat: 76, bits: ['star', 'spark'] },
  odin: { label: '北境神谕', hue: 176, hue2: 214, sat: 62, bits: ['spark', 'star'] },
  hades: { label: '冥界', hue: 272, hue2: 230, sat: 58, bits: ['petal', 'dot'] },
  foxfire: { label: '狐火', hue: 208, hue2: 268, sat: 86, bits: ['dot', 'spark'] },
  orbit: { label: '星际', hue: 214, hue2: 32, sat: 74, bits: ['star', 'dot'] },
  starry: { label: '星尘', hue: 266, hue2: 200, sat: 66, bits: ['star', 'spark'] },
  camo: { label: '变色', hue: 100, hue2: 200, sat: 72, bits: ['petal', 'dot'] },
  mindread: { label: '读心', hue: 266, hue2: 190, sat: 62, bits: ['dot', 'spark'] },
  stone: { label: '石化', hue: 92, hue2: 40, sat: 34, bits: ['dot', 'leaf'] },
  crow: { label: '鸦群', hue: 250, hue2: 280, sat: 34, bits: ['petal', 'dot'] },
  barrier: { label: '气流屏障', hue: 184, hue2: 150, sat: 54, bits: ['dot', 'spark'] },
  puppet: { label: '傀儡线', hue: 284, hue2: 0, sat: 60, bits: ['spark', 'dot'] },
  force: { label: '怪力', hue: 24, hue2: 48, sat: 78, bits: ['spark', 'dot'] },
  psy: { label: '念力', hue: 292, hue2: 200, sat: 62, bits: ['dot', 'spark'] },
  mindbreak: { label: '精神重击', hue: 300, hue2: 26, sat: 78, bits: ['spark', 'dot'] },
  kick: { label: '拳脚', hue: 22, hue2: 200, sat: 82, bits: ['spark', 'bolt'] },
  rune: { label: '符文', hue: 196, hue2: 40, sat: 70, bits: ['spark', 'star'] },
  magic: { label: '魔术', hue: 288, hue2: 48, sat: 66, bits: ['star', 'spark'], ms: 5600 },
  cube: { label: '魔方空间', hue: 210, hue2: 24, sat: 66, bits: ['spark', 'dot'] },
  scan: { label: '洞察', hue: 178, hue2: 20, sat: 72, bits: ['dot', 'spark'] },
  magnet: { label: '附着', hue: 348, hue2: 212, sat: 72, bits: ['dot', 'spark'] },
  echo: { label: '回声', hue: 256, hue2: 168, sat: 66, bits: ['dot', 'spark'] },
  zip: { label: '拉链', hue: 46, hue2: 268, sat: 66, bits: ['spark', 'star'] },
  butterfly: { label: '彩墨蝶', hue: 276, hue2: 190, sat: 74, bits: ['petal', 'dot'] },
  quill: { label: '落笔成真', hue: 234, hue2: 42, sat: 58, bits: ['paper', 'spark'] },
  fence: { label: '击剑', hue: 210, hue2: 46, sat: 58, bits: ['spark', 'star'] },
  scope: { label: '狙击镜', hue: 146, hue2: 8, sat: 66, bits: ['dot', 'spark'] },
  rifle: { label: '突击火力', hue: 34, hue2: 96, sat: 84, bits: ['spark', 'dot'] },
  grenade: { label: '榴弹', hue: 20, hue2: 48, sat: 86, bits: ['spark', 'dot'] },
  radio: { label: '电台', hue: 164, hue2: 40, sat: 58, bits: ['dot', 'spark'] },
  radar: { label: '战术指挥', hue: 128, hue2: 40, sat: 52, bits: ['dot', 'spark'] },
  guard: { label: '固守', hue: 206, hue2: 34, sat: 48, bits: ['spark', 'dot'] },
  code: { label: '黑客代码', hue: 150, hue2: 190, sat: 78, bits: ['dot', 'spark'] },
  gear: { label: '发明机械', hue: 32, hue2: 196, sat: 74, bits: ['spark', 'dot'] },
  film: { label: '动作戏', hue: 28, hue2: 210, sat: 62, bits: ['spark', 'paper'] },
  stage: { label: '舞台', hue: 304, hue2: 196, sat: 78, bits: ['star', 'heart'] },
  music: { label: '乐章', hue: 216, hue2: 48, sat: 62, bits: ['spark', 'star'] },
  lyre: { label: '琴弦', hue: 48, hue2: 210, sat: 68, bits: ['star', 'spark'] },
  skate: { label: '冰上', hue: 196, hue2: 316, sat: 66, bits: ['spark', 'star'] },
  stamp: { label: '运筹公文', hue: 8, hue2: 44, sat: 66, bits: ['paper', 'spark'] },
  lab: { label: '科研', hue: 190, hue2: 300, sat: 70, bits: ['dot', 'spark'] },
  chalk: { label: '讲台', hue: 150, hue2: 44, sat: 26, bits: ['dot', 'star'] },
  lens: { label: '镜头', hue: 206, hue2: 40, sat: 44, bits: ['spark', 'paper'] },
  run: { label: '疾跑', hue: 18, hue2: 196, sat: 84, bits: ['spark', 'star'] },
  medic: { label: '医者', hue: 168, hue2: 350, sat: 66, bits: ['heart', 'dot'] },
  hearth: { label: '暖灯', hue: 36, hue2: 20, sat: 78, bits: ['heart', 'dot'] },
  coin: { label: '筹码与合同', hue: 46, hue2: 168, sat: 74, bits: ['star', 'spark'] },
  web: { label: '情报网', hue: 356, hue2: 210, sat: 72, bits: ['paper', 'dot'] },
  dream: { label: '梦境', hue: 258, hue2: 326, sat: 66, bits: ['star', 'heart'] },
  winter: { label: '雪国', hue: 206, hue2: 36, sat: 46, bits: ['spark', 'dot'] },
  bell: { label: '雾钟', hue: 200, hue2: 44, sat: 30, bits: ['dot', 'spark'] },
  neon: { label: '夜场霓虹', hue: 318, hue2: 186, sat: 92, bits: ['heart', 'star'] },
  crossword: { label: '字谜', hue: 226, hue2: 46, sat: 52, bits: ['paper', 'spark'] },
  theatre: { label: '剧场', hue: 354, hue2: 44, sat: 72, bits: ['star', 'petal'] },
  mirror: { label: '镜像', hue: 240, hue2: 176, sat: 54, bits: ['spark', 'dot'] },
  dawn: { label: '破晓', hue: 22, hue2: 262, sat: 80, bits: ['dot', 'spark'] },
  blossom: { label: '花季', hue: 338, hue2: 140, sat: 70, bits: ['petal', 'heart'] },
  book: { label: '手稿', hue: 38, hue2: 226, sat: 52, bits: ['paper', 'spark'] },
  fusion: { label: '合流', hue: 262, hue2: 24, sat: 74, bits: ['dot', 'spark'] },
};
/** 分门别类，挑特效的时候按这个摆 */
export const GROUPS: [string, MoveId[]][] = [
  ['元素', 'bolt light void metal grass water fire wind earth ice blood sea'.split(' ')],
  ['星辰与神话', 'cosmo needle galaxy rift illusion diamond lotus crystal dragon arrow plasma soul phoenix rose horn sword meteor chain goddess odin hades foxfire orbit starry'.split(' ')],
  ['异能与格斗', 'camo mindread stone crow barrier puppet force psy mindbreak kick rune magic cube scan magnet echo zip butterfly quill'.split(' ')],
  ['战场', 'fence scope rifle grenade radio radar guard'.split(' ')],
  ['行当', 'code gear film stage music lyre skate stamp lab chalk lens run medic hearth coin web'.split(' ')],
  ['世界', 'dream winter bell neon crossword theatre mirror dawn blossom book fusion'.split(' ')],
];
export const castMs = (id: MoveId) => CATALOG[id]?.ms || 2700;

/** 动物叫法 → 哪只 */
export const BEASTS: [RegExp, string][] = [[/九尾/, 'ninetail'], [/狐/, 'fox'], [/狮鹫|格里芬/, 'griffin'], [/猎豹|豹/, 'cheetah'], [/狼|犬|狗/, 'wolf'], [/鹿/, 'deer'], [/刺猬/, 'hedgehog'], [/猫鼬|獴/, 'mongoose'], [/臭鼬|松鼠/, 'skunk'], [/蛇|蟒/, 'snake'], [/鸟|鹰|雀|燕|鹤|鸦|隼|羽族/, 'wing'], [/狮|虎/, 'lion'], [/龙/, 'dragon'], [/猫/, 'cat']];
/** 武器叫法 → 哪一样（长鞭会自己甩，另外画） */
export const WEAPONS: [RegExp, string][] = [[/鞭/, 'whip'], [/镰/, 'scythe'], [/三叉戟|鱼叉/, 'trident'], [/双枪|手枪|火枪/, 'guns'], [/刀盘|飞轮|圆刃/, 'disc'], [/苦无|飞刀|匕首/, 'kunai'], [/弓|弩/, 'bow'], [/爪/, 'claw'], [/锏|权杖|法杖|锤/, 'mace'], [/花剑|佩剑|重剑|击剑/, 'foil'], [/竖琴/, 'lyre'], [/狙击|射手|精确射|远距离射/, 'sniper'], [/机枪|自动步枪/, 'lmg'], [/步枪|突击位|榴弹/, 'rifle'], [/剑|刀/, 'sword']];
