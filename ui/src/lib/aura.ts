// 认人：从一张人物卡 / 世界卡自己的文字里，认出元素、绝招、武器、动物、星座、职业，给它配好招牌特效。
// 只有通用的说法对照表，不写死任何具体的人；朋友自己写的角色也能认。认错了可以在档案里手动换（只存在这台手机上）。
import type { Archive, Character, Row, World } from '../data/types';
import { hueOf } from '../components/Monogram';
import { BEASTS, CATALOG as MOVES, WEAPONS, type Aura, type MoveId, type Skill } from '../fx/catalog';
import { calledSig, sigFor, SIGS, staged } from '../fx/sig';
import { SKY_NAMES } from '../fx/stars';
import { alike } from './kin';
import { rowBy, rowsOf } from './lookup';

type Rule = [RegExp, MoveId, number];
/** 元素一栏里写的字 → 特效 */
const ELEMENT: Record<string, MoveId> = { 电: 'bolt', 雷: 'bolt', 光: 'light', 暗: 'void', 金: 'metal', 草: 'grass', 木: 'grass', 水: 'water', 火: 'fire', 炎: 'fire', 风: 'wind', 土: 'earth', 岩: 'earth', 冰: 'ice', 雪: 'ice', 星: 'starry', 血: 'blood', 梦: 'dream' };
/** 说法 → 特效，后面的数字是“有多说明问题”。名字越具体，分量越重 */
const PEOPLE: Rule[] = [
  // 元素
  [/[电雷](元素|系)|雷霆|闪电|放电|电流操控|雷电/, 'bolt', 1.5], [/光元素|(?<![极阳时])光系|圣光/, 'light', 1.5], [/暗(元素|系)|黑洞|虫洞|暗物质/, 'void', 1.5], [/金(属)?(元素|系)|金属(塑形|操控)/, 'metal', 1.5],
  [/[草木](元素|系)|控叶|让?叶(子|片)|藤蔓|植物(操控|生长)/, 'grass', 1.5], [/水(元素|系(?!统))|控水|操控水/, 'water', 1.5], [/火(元素|系)|控火|火焰|烈焰|半人马|人马座/, 'fire', 1.3], [/风(元素|系)|控风|御风/, 'wind', 1.5], [/土(元素|系)|岩土|大地之力/, 'earth', 1.5], [/冰(元素|系|封)|寒冰|降温|变冷|冻住|控冰/, 'ice', 1.5],
  // 绝招
  [/毒针|安达里士/, 'needle', 2.2], [/星爆/, 'galaxy', 2.2], [/异次元|次元空间|空间折叠|次元斩/, 'rift', 1.9], [/魔皇拳|幻胧|幻术|幻觉|催眠|迷宫|感官错乱|拟态|扭曲(认知|判断)|诱导错觉/, 'illusion', 1.4], [/冻气|钻石星[尘辰]|极光处刑|冰棺|曙光女神|绝对零度/, 'diamond', 2.2],
  [/天魔降伏|六道|轮回|天舞宝轮|佛/, 'lotus', 2], [/水晶[墙网]|晶壁|星光灭绝/, 'crystal', 2.2], [/升龙|百龙|龙飞翔|天龙座|龙拳/, 'dragon', 2.2], [/黄金之?箭|神箭|射手座|弓箭手/, 'arrow', 1.9], [/光速拳|等离子拳/, 'plasma', 2], [/积尸|黄泉|冥界波|亡魂|灵魂剥离/, 'soul', 2.2],
  [/凤凰|凤翼|不死鸟/, 'phoenix', 2.2], [/狐火|狐仙/, 'foxfire', 2], [/玫瑰|花材|花艺/, 'rose', 2], [/号角|金牛座/, 'horn', 2.1], [/圣剑|剑气|剑圣|剑道/, 'sword', 2], [/流星拳|天马/, 'meteor', 2.2], [/锁链|仙女座/, 'chain', 1.8], [/变色龙|隐身|隐形|伪装成/, 'camo', 1.9],
  [/读心|读取(想法|思想|记忆)|看穿人心|心灵感应/, 'mindread', 2], [/石化|美杜莎|梅杜莎|英仙座/, 'stone', 2.2], [/鸦群|乌鸦|黑鸦/, 'crow', 2.2], [/空气(防御|屏障|壁)|气流屏障|蜥蜴座/, 'barrier', 2], [/傀儡(?!线(导电|反向))|提线|操线|冥界三巨头/, 'puppet', 2.2], [/冥王|哈迪斯|冥界之主|冥界三巨头|冥斗士|死神/, 'hades', 2], [/雅典娜|Athena|(?<!曙光)女神(?!异闻)/i, 'goddess', 0.82], [/奥丁|北欧神|瓦尔基里|阿斯加德/, 'odin', 2],
  [/血族|吸血鬼(?!线)|血源|血(公爵|骑士|伯爵|裔)/, 'blood', 1.8], [/海皇|波塞冬|海将军|海龙|海洋之主|海界/, 'sea', 1.7], [/怪力|蛮力|神力|巨力|肉体力量/, 'force', 1.7], [/念动力|念力|隔空取物|悬浮物体/, 'psy', 1.8],
  // 对着人心动手的：兽人、精神打击
  [/精神(层面|攻击|打击|重击|冲击)|兽人.{0,6}混血|混血.{0,6}兽人|打碎(意志|精神)/, 'mindbreak', 2],
  // 拳脚枪械
  [/散打|格斗|拳击|武术|跆拳道|搏击|功夫|百裂脚|柔道|打架/, 'kick', 1.6], [/击剑|花剑|佩剑/, 'fence', 2], [/狙击|精确射手|稳定射手|远(距离|程)(稳定)?射击|观察[手位]|夜视|夜间识别/, 'scope', 1.9], [/榴弹|爆破|手雷|炸药/, 'grenade', 2], [/无线电|通信兵|通讯兵|电台|呼号/, 'radio', 2], [/步枪|机枪|突击(手|位|兵)|火力/, 'rifle', 1.2], [/士兵|新兵|入伍|服役/, 'rifle', 0.9],
  [/指挥|战术(判断|规划|统筹)|班长|组长|带队|队长/, 'radar', 1.4], [/防守|守门|门点|封控|掩护|护卫|保镖|教官|老兵/, 'guard', 1.4], [/符文|召唤师|魔法师|法师/, 'rune', 1.7],
  // 本事和职业
  [/黑客|程序员|编程|代码|破解|网络安全|解密(技术|\/)|数据(恢复|容器)|技术支援|电脑|算法/, 'code', 1.7], [/发明|机械师|工程师|维修|修理|器件|装置|改装|修[^，。；、]{0,3}(打印机|锁|灯|表|车)/, 'gear', 1.7], [/魔术|戏法|纸牌/, 'magic', 2], [/魔方/, 'cube', 2.2], [/空间系|空间能力/, 'cube', 1.4],
  [/动作(表演|戏|演员)|影视|影帝|拍戏|剧组|电影/, 'film', 1.5], [/舞台|唱跳|偶像|艺人|综艺|出道|舞蹈|主唱/, 'stage', 1.1], [/音乐|钢琴|作曲|歌手|声乐|乐队|小提琴/, 'music', 1.6], [/竖琴|天琴座/, 'lyre', 2], [/滑冰|花滑|冰舞/, 'skate', 2.2],
  [/审批|统筹|秘书|行政|总务|法务|项目(执行|经理)|档案(管理|筛选)|文书|治理|谈判/, 'stamp', 1.3], [/科研|研究员|实验室|博士|物理学|科学家/, 'lab', 1.3], [/老师|教师|班主任|校长|教授|讲台|数学课/, 'chalk', 1.5], [/摄影|相机|拍照|照相|摄像/, 'lens', 1.5], [/短跑|跨栏|田径|接力|长跑|百米/, 'run', 1.6],
  [/蝴蝶|彩墨/, 'butterfly', 2], [/控笔|(?<!被)写作|写故事|作家|编剧|铅笔|记者|小说/, 'quill', 1.5], [/拉链/, 'zip', 2.2], [/附着|吸附|磁力|黏住/, 'magnet', 2], [/复现声音|模仿声|声音(能力|复制)|回声/, 'echo', 2], [/医生|医疗|治疗者|护士|血医|临床|军医|救护|按脉/, 'medic', 1.6],
  [/母亲|父亲|妈妈|爸爸|外婆|奶奶|爷爷|外公|家长/, 'hearth', 1.2], [/商务|投资|财务|信托|赞助|基金|继承人|集团|总裁|老板/, 'coin', 1.3], [/情报(网|员|贩|官|部|工作)|信息(操纵|操控)|侦探|卧底|(?<!主|长)线人(?!物)|间谍|特工|联络人|咨询资源/, 'web', 1.3], [/洞察|弱点|辨认裂|裂纹|透视|内部结构/, 'scan', 1.6], [/梦境|入梦|造梦|七宗罪/, 'dream', 1.6],
  [/历史见证|活历史|传承|史官|前辈谱系/, 'book', 1.3], [/同学|学姐|学长|学妹|学弟|社团|同桌|[高初][一二三][一二三四五六七八九十]?班/, 'blossom', 0.95], [/生活线|友人|邻居|闺蜜/, 'hearth', 1.25],
  [/星屑/, 'starry', 0.5], [/星际|宇宙公司|和平公司|源宇宙|外星|飞船/, 'orbit', 1.4], [/小宇宙|圣斗士|圣衣/, 'cosmo', 0.55],
];
const WORLDS: Rule[] = [
  [/冬|雪|铁路/, 'winter', 2], [/雾|钟/, 'bell', 1.8], [/夜场|夜店|酒吧|霓虹/, 'neon', 2], [/吸血鬼|血族/, 'blood', 2.2], [/九尾|狐/, 'foxfire', 1.8], [/填字|字谜|横[一二三四五六七八九十]|竖[一二三四五六七八九十]/, 'crossword', 2.2], [/散场|剧院|剧场|话剧|戏台/, 'theatre', 2.1], [/镜像|平行|错位|另一个(我|世界)|正确的|分出去/, 'mirror', 1.6],
  [/黎明|破晓|清晨|日出|\d\s*[.:：]\d\d\s*am/i, 'dawn', 2.1], [/符文|召唤师|魔法|学院/, 'rune', 1.7], [/三角洲|战术|使命召唤|\bCOD|特种|军事|战区/i, 'radar', 1.8], [/梦境|梦|七宗罪/, 'dream', 1.8], [/融合|双重人生|合流|性转|共线/, 'fusion', 1.8], [/手稿|稿件|早期|旧设定|旧稿|档案/, 'book', 1.8],
  [/旅费|城邦|货币|商会|港口/, 'coin', 1.7], [/卧底|叛徒|潜入|谍/, 'web', 1.7], [/传媒|偶像|娱乐圈|出道/, 'stage', 1.8], [/超能力|觉醒社会/, 'starry', 1.6], [/校园|青春|春日|初恋|花季/, 'blossom', 1.3], [/血脉|家族|世代|四百年|轮回/, 'lotus', 1.2], [/海皇|海底|群岛|堤|湾/, 'sea', 1.1], [/冥界|冥斗士|冥王|悲怆/, 'hades', 1.6], [/饲养|日常|团建|家里|同居/, 'hearth', 1.5],
  [/圣域|圣斗士|圣战|候补生/, 'cosmo', 1.3], [/实验|设施|研究所/, 'lab', 1], [/源宇宙|星际|银河|宇宙|星球/, 'galaxy', 1], [/异次元|跨界|枢纽|次元/, 'rift', 1.2], [/正史|主线|主世界|基准/, 'orbit', 1],
];

/** 说“不是、不等于、归别人”的句子会把人带偏，先去掉；【边界】【区别】【合击】这几段讲的也多半是别人 */
const SKIP_PART = /边界|区分|区别|禁|注意|限制|待定|待核|合击|协同|关系/, SKIP_LINE = /不等[于同]|不得|并非|不是|不能|不可|没有正式|无法|禁止|未提供|不适用|不默认|不属于|不代表|属于[^，。；]{1,6}$|待核对|待考古|暂未/, SKIP_BIT = /遭|被[^，。；]{0,8}[击打刺穿伤]|等都属|对付|对抗|面对|识破|识别出|看穿/;
export function clean(text: unknown): string {
  return String(text ?? '').replace(/\[[A-Z/]{1,3}\]/g, '').split(/(?=【)/).filter((p) => !SKIP_PART.test(/^【([^】]*)】/.exec(p)?.[1] || '')).join('\n').split(/(?<=[。；\n！？])/).filter((s) => !SKIP_LINE.test(s)).map((s) => (SKIP_BIT.test(s) ? s.split(/(?<=[，；])/).filter((b) => !SKIP_BIT.test(b)).join('') : s)).join('');
}

/* ---------- 招式名 ---------- */
const GLUE = /^.*?(?:绝技|绝招|大招|代表技|终结技|技能|招式|必杀|释放|使用|掌握|通过|最后一[针击拳招]|具有|拥有|能够|可以|以及|则将?|代表|发动|以|是|为|的|与|和|及|可|由|其|将|用|在)(?=[\u4e00-\u9fff]{2})/;
/** 外文名前面、引号里、顿号排开的那些短词，多半就是招式 */
export function skillNames(text: string, max = 5): string[] {
  const out: string[] = [], put = (s: string) => {
    s = s.trim(); if (/[拳技击]系$/.test(s)) s = s.slice(0, -1);
    for (let i = 0; i < 4 && s.length > 3 && GLUE.test(s); i++) s = s.replace(GLUE, '');
    if (s.length >= 2 && s.length <= 8 && !/[把能被让给]|擅长|接受|限制|代价|弱点|缺点|条件|副作用|备注|注意|来源|说明|称号|别名/.test(s) && !out.some((x) => x.includes(s) || s.includes(x))) out.push(s);
  };
  for (const m of text.matchAll(/([\u4e00-\u9fff]{2,14})(?:[/／][\u4e00-\u9fff]{2,8})?\s*[（(/／]?\s*[A-ZĀ-ž][A-Za-zĀ-ž'’-]{2,}/g)) put(m[1]);
  for (const m of text.matchAll(/(?<=^|[；。、，\s】])[\u4e00-\u9fff]{3,7}(?:拳|霸|斩|葬|阵|处刑|之环|冥界波)(?=[/／（(、，；。])/g)) put(m[0]);
  if (out.length < 2) for (const m of text.matchAll(/(?<=^|[；。、，\s】])[\u4e00-\u9fff]{2,5}(?=[、，。；／/])/g)) if (/(刃|墙|刺|盾|剑|拳|波|爆|牢|屏障|冲击|涡流|风暴|刀|箭|网|链|阵|雾|冰封|火线|地裂|放电|结界|藤蔓|导轨|飞刀|重击|踢)$/.test(m[0]) && !/[的是与和为从向或把被能可接抗等则还更打适配断受擅长在于]/.test(m[0])) put(m[0]);
  return out.slice(0, max);
}
const best = (text: string, rules: Rule[]) => { let id = '', v = 0; for (const [re, m, w] of rules) if (w > v && re.test(text)) { id = m; v = w; } return id; };

/* ---------- 人物 ---------- */
type Facets = Record<string, unknown> & { media_card?: { original_fields?: Record<string, unknown> } };
const facetsOf = (c: Row) => (c.profile_facets && typeof c.profile_facets === 'object' ? c.profile_facets : {}) as Facets;
const word = (v: unknown) => (typeof v === 'string' ? v : '');
/** 同名同姓的本尊：把“（某某世界）”这样的尾巴去掉再比 */
const plain = (s: unknown) => String(s || '').replace(/[（(·・].*$/, '').trim();


function tally(parts: [string, number][], rules: Rule[]) {
  const sum = new Map<MoveId, number>();
  for (const [text, k] of parts) {
    if (!text) continue;
    const here = new Map<MoveId, number>();
    for (const [re, id, w] of rules) if (re.test(text)) here.set(id, Math.max(here.get(id) || 0, w * k));
    here.forEach((v, id) => sum.set(id, (sum.get(id) || 0) + v));
  }
  return [...sum].sort((x, y) => y[1] - x[1]);
}
/** 圣斗士这一类：卡上只写了守护星座、没细写招式的，按星座给它那一座最出名的招 */
const SIGN: Record<string, [MoveId, MoveId?]> = { Ari: ['crystal', 'psy'], Tau: ['horn', 'force'], Gem: ['galaxy', 'rift'], Cnc: ['soul'], Leo: ['plasma'], Vir: ['lotus'], Lib: ['dragon'], Sco: ['needle'], Sgr: ['arrow'], Cap: ['sword'], Aqr: ['diamond', 'ice'], Psc: ['rose'], Peg: ['meteor'], Dra: ['dragon'], Cyg: ['diamond', 'ice'], And: ['chain'], Phe: ['phoenix'], Cha: ['camo'], CVn: ['mindread'], Per: ['stone'], Cen: ['fire'], Crv: ['crow'], Cet: ['force'], Lac: ['barrier'], Lyr: ['lyre'] };
/** 十二星座各自的颜色：舞台、小宇宙这些谁都能用的特效，靠颜色分开 */
const SIGN_HUE: Record<string, number> = { Ari: 292, Tau: 34, Gem: 248, Cnc: 214, Leo: 42, Vir: 52, Lib: 152, Sco: 352, Sgr: 46, Cap: 78, Aqr: 194, Psc: 334 };
const ZODIAC = /天蝎|双子|水瓶|双鱼|巨蟹|白羊|摩羯|金牛|天秤/;
const signs = (t: string, bare: boolean) => { for (const [n, id] of SKY_NAMES) if (t.includes(n + '座') || (bare && n.length > 1 && t.includes(n))) return id; return undefined; };
/** 星座：写了“某某座”的最准；职务那一栏和正文里的“双子”“天蝎”这类不会有别的意思，也算 */
function skyIn(role: string, rest: string) {
  const gun = /[枪弹狙]/.test(role + rest), r = gun ? role.replace(/射手(?!座)/g, '') : role;
  return signs(r, true) || signs(rest, false) || (ZODIAC.test(rest) ? signs(ZODIAC.exec(rest)![0], true) : undefined);
}
const pick = (text: string, list: [RegExp, string][]) => list.find(([re]) => re.test(text))?.[1];

/** 谁都能用的那几样，颜色跟着人走，免得一屏全一个色 */
const SHARED = new Set<MoveId>(['stage', 'starry', 'cosmo', 'hearth', 'stamp', 'coin', 'book', 'blossom', 'web', 'orbit', 'music', 'film', 'radar', 'rifle', 'guard', 'neon', 'rune', 'fusion', 'mirror']);
const ANY_HUE = new Set<MoveId>(['stage', 'starry', 'cosmo', 'music', 'neon', 'film']);
const colour = (id: string, main: MoveId, sky?: string): { hue: number; own?: number } => { if (!SHARED.has(main)) return { hue: MOVES[main].hue }; const near = !ANY_HUE.has(main), own = near ? (MOVES[main].hue + (hueOf(id) % 73) - 36 + 360) % 360 : SIGN_HUE[sky || ''] ?? hueOf(id); return { hue: own, own }; };
/** 兵器叫什么：打头的颜色不念（青色长弓 → 长弓） */
const armName = (s: string) => s.split(/[/／、，]/)[0].trim().replace(/^(?:[\u4e00-\u9fff]?[红橙黄绿青蓝紫黑白灰金银粉褐棕]色的?|赤红|血红|翠绿|碧绿|墨绿|湛蓝|冰蓝|漆黑|雪白|银白|金黄|深[红绿蓝紫])(?=[\u4e00-\u9fff]{2})/, '').slice(0, 6) || undefined;
type Read = Aura & { sure: boolean; power: number; /** 随身兵器的名字 */ arm?: string };
function read(c: Character): Read {
  const f = facetsOf(c), of = f.media_card?.original_fields || {}, role = String(c.role_label || ''), able = clean(c.abilities), base = clean(c.base_profile);
  const names = [c.canonical_name, c.display_name, ...(Array.isArray(c.aliases) ? c.aliases : [])].join(' ');
  const el = ELEMENT[word(f['元素']).trim().charAt(0)], beastWord = word(f['动物态']) || word(f['动物塑']), armWord = word(f['专属武器']) || word(f['武器']);
  const rank = tally([[role, 6], [able.slice(0, 420), 4], [able.slice(420), 1.6], [clean(of.skills), 4], [clean(of.engine), 2], [clean(of.position), 1.5], [base, 3], [clean(c.personality_core), 0.6], [names, 3.5]], PEOPLE);
  if (el) { const k = rank.findIndex(([id]) => id === el); if (k >= 0) rank.splice(k, 1); rank.unshift([el, 99]); }
  const sky = skyIn(role, [base, able, clean(of.position), clean(of.identity)].join(' ')), all = role + base + able;
  if (sky && SIGN[sky] && !el && /圣斗士|圣衣|教皇|小宇宙|座[；;／/|｜]|座$/.test(role + base.slice(0, 120) + able.slice(0, 120)) && !/艺人|偶像|信托|席位/.test(all)) SIGN[sky].forEach((id, i) => { if (!id) return; const v = i ? 4 : 13.5, had = rank.find((x) => x[0] === id); if (had) had[1] = Math.max(had[1], v) + 3; else rank.push([id, v]); });
  rank.sort((x, y) => y[1] - x[1]);
  const top = rank[0];
  const main = top?.[0] || (sky ? 'cosmo' : 'starry'), floor = el ? 6.5 : Math.max(3.4, (top?.[1] || 0) * 0.28);
  const sub = rank.slice(1).filter(([id, v]) => v >= floor && id !== 'cosmo').map(([id]) => id).slice(0, 2);
  const sure = (s: { name: string }) => +!best(s.name, PEOPLE), skills = skillNames(able).map((name) => ({ name, move: best(name, PEOPLE) || main })).sort((p, q) => sure(p) - sure(q)); // 一看名字就知道是哪一招的排前面
  return { main, sub, sky, beast: beastWord ? pick(beastWord, BEASTS) : undefined, weapon: pick(armWord || (/狙击|射手|步枪|机枪|榴弹/.test(role + able) && !sky ? role + able : ''), WEAPONS), skills, ...colour(c.id, main, sky), sure: !!top && top[1] >= 3, power: top?.[1] || 0, arm: armName(armWord) };
}

/** 招式表：封面上那一样的招排最前（翻开时先亮的就是它），认出来的名字在前，主招副招补在后面，每一招都不重样 */
function finish(x: Aura & { arm?: string }): Aura {
  const own = sigFor(x), skills: Skill[] = x.arm ? [{ name: x.arm + '·' + (calledSig(x) || MOVES[x.main].label), move: x.main, own: true }, ...x.skills] : x.skills.slice(), had = new Set(skills.map((s) => s.move));
  for (const id of [x.main, ...x.sub]) if (!had.has(id)) { had.add(id); skills.push({ name: MOVES[id].label, move: id, own: true }); }
  const tint = own && SIGS[own].tint;
  return { ...x, ...(tint && { hue: tint[0], sat: tint[1] }), skills: skills.sort((p, q) => +(q.move === x.main) - +(p.move === x.main)).slice(0, 6) };
}

/* ---------- 自己换的（只存这台手机） ---------- */
const key = (owner: string) => `mi12_${owner}_fx`;
/** 存成一小串字：'none' 整张素着；'needle' 换封面特效；'needle#招名' 连是哪一招也记住；后面跟 '+radar' 换旁边那个小的、'+none' 去掉旁边那个 */
export type FxPick = string;
export type Worn = { main?: MoveId | 'none'; name?: string; side?: MoveId | 'none' };
const isMove = (s: string | undefined): s is MoveId => !!s && Object.hasOwn(MOVES, s);
export function readPick(p: FxPick | null | undefined): Worn {
  const [, head = '', side] = /^(.*?)(?:\+([a-z]+))?$/s.exec(p || '') || [], [main, ...name] = head.split('#');
  return { main: main === 'none' || isMove(main) ? main : undefined, name: isMove(main) && name.length ? name.join('#').slice(0, 24) : undefined, side: side === 'none' || isMove(side) ? side : undefined };
}
/** 什么也没换就是 null（交还给自动认） */
export function writePick(w: Worn): FxPick | null {
  if (w.main === 'none') return 'none';
  return (w.main ? w.main + (w.name ? '#' + w.name.replace(/[+#]/g, ' ') : '') : '') + (w.side ? '+' + w.side : '') || null;
}
export function loadFxPicks(owner: string): Record<string, FxPick> {
  try { const v = JSON.parse(localStorage.getItem(key(owner)) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, m]) => typeof m === 'string' && writePick(readPick(m)))) as Record<string, FxPick> : {}; } catch { return {}; }
}
/** 总开关：full 全开（自己会放）、calm 安静点（碰它才动）、off 关 */
export type FxLevel = 'full' | 'calm' | 'off';
export const loadFxLevel = (): FxLevel => { try { const v = localStorage.getItem('mi_fx'); return v === 'off' || v === 'calm' ? v : 'full'; } catch { return 'full'; } };
export const saveFxLevel = (v: FxLevel) => { try { localStorage.setItem('mi_fx', v === 'full' ? 'on' : v); } catch { /* 存不下就这一次有效 */ } };
/** 传 null = 交还给自动认 */
export function saveFxPick(owner: string, id: string, move: FxPick | null) {
  const all = loadFxPicks(owner);
  if (move) all[id] = move; else delete all[id];
  try { localStorage.setItem(key(owner), JSON.stringify(all)); return true; } catch { return false; }
}

const made = new WeakMap<object, Aura>(), raw = new WeakMap<object, Read>();
const readOnce = (c: Character) => { let x = raw.get(c); if (!x) raw.set(c, x = read(c)); return x; };
/** 自动认出来的特效 */
export function auraOf(a: Archive | null, c: Character): Aura {
  let x = made.get(c);
  if (x) return x;
  const own = readOnce(c);
  let out: Aura & { arm?: string } = own;
  // “联动”过来的客人自己没写本事：跟同名的本尊借（好几个世界都有就挑写得最明白的那个）
  if ((/联动|客串/.test(String(c.role_label || '')) || /[（(][^）)]+[）)]\s*$/.test(String(c.canonical_name || '')))) {
    const me = plain(c.canonical_name || c.display_name), src = rowsOf<Character>(a, 'characters').filter((o) => o.id !== c.id && o.project_id !== c.project_id && alike(plain(o.canonical_name || o.display_name), me) && !/联动|客串/.test(String(o.role_label || ''))).map(readOnce).filter((o) => o.sure).sort((p, q) => q.power - p.power)[0];
    if (src && !own.sure) out = { ...src, sky: own.sky || src.sky };
    else if (src && src.main === own.main) out = { ...src, ...own, sky: own.sky || src.sky, beast: own.beast || src.beast, weapon: own.weapon || src.weapon, arm: src.arm, skills: own.skills.length ? own.skills : src.skills }; // 本事写着同一样：星兽和兵器也认得
  }
  made.set(c, x = finish(out));
  return x;
}
export function auraOfWorld(w: World): Aura {
  let x = made.get(w);
  if (x) return x;
  const rank = tally([[String(w.name || ''), 6], [String(w.world_kind || ''), 1.5], [clean(w.description).slice(0, 260), 2.4], [String(w.canon_level || ''), 0.6]], WORLDS), main = rank[0]?.[0] || 'orbit';
  made.set(w, x = finish({ main, sub: rank.slice(1).filter(([id, v]) => v >= 4 && id !== 'orbit').map(([id]) => id).slice(0, 1), skills: [], ...colour(w.id, main) }));
  return x;
}
/** 编号变成 0…1 之间的一个数，永远不变 */
export const ringOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
/** 套上自己换的：挑中的那一招排到最前面，海报、小卡片、翻开时先亮的都是它 */
export function dress(x: Aura, pick?: FxPick | null): Aura | null {
  const w = readPick(pick);
  if (w.main === 'none') return null;
  if (!w.main && !w.side) return staged(x) ? { ...x, sub: [] } : x;
  const main = w.main || x.main, skills = x.skills.slice();
  if (w.main) {
    let at = w.name ? skills.findIndex((s) => s.move === main && s.name === w.name) : -1;
    if (at < 0) at = skills.findIndex((s) => s.move === main);
    skills.unshift(...(at < 0 ? [{ name: MOVES[main].label, move: main, own: true }] : skills.splice(at, 1)));
  }
  const side = w.side || undefined, sub = side === 'none' ? [] : side ? [side, ...x.sub].filter((id, i, l) => id !== main && l.indexOf(id) === i) : [x.main, ...x.sub].filter((id) => id !== main);
  const own = SHARED.has(main) ? x.own ?? x.hue : undefined;
  return { ...x, main, sub: !side && staged({ main, weapon: x.weapon }) ? [] : sub.slice(0, 2), skills: skills.slice(0, 6), ...(main !== x.main && { hue: own ?? MOVES[main].hue, sat: undefined, own }) };
}
/** 这张卡现在该用什么特效：自己换过就用换的，没换过就用认出来的；选了“不要”是 null */
export function wornBy(a: Archive | null, table: string, id: string, picks: Record<string, FxPick>): Aura | null {
  const row = a && (table === 'characters' || table === 'worlds') ? rowBy(a, table, id) : null;
  if (!row) return null;
  return dress(table === 'worlds' ? auraOfWorld(row as World) : auraOf(a, row as Character), picks[id]);
}
