// 招牌特效的测试：不开浏览器，全部用编造的人物。
// 看护这几件事：每一种特效都有画法、怎么画都不报错；从设定里认人认得准；“不是、不等于”这种话不会把人带偏；关系走到哪一步该远该近。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

/* 假画布：什么都接得住，顺便把画错的数字揪出来 */
let bad = null, strokes = 0;
const grad = { addColorStop(k, c) { if (!(k >= 0 && k <= 1) || /NaN|undefined/.test(c)) bad ||= `渐变 ${k} ${c}`; } };
const ctx = () => new Proxy({ canvas: { width: 400, height: 800 } }, {
  get(o, k) {
    if (k in o) return o[k];
    if (/Gradient$/.test(String(k))) return (...a) => { if (a.some((v) => !Number.isFinite(v)) || (k === 'createRadialGradient' && (a[2] < 0 || a[5] < 0))) bad ||= `${String(k)}(${a})`; return grad; };
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    return (...a) => { strokes++; if (a.some((v) => typeof v === 'number' && Number.isNaN(v)) || (k === 'arc' && a[2] < 0) || (k === 'ellipse' && (a[2] < 0 || a[3] < 0))) bad ||= `${String(k)}(${a})`; };
  },
  set(o, k, v) { if (/Style$/.test(String(k)) && /NaN|undefined/.test(String(v))) bad ||= `${String(k)} = ${v}`; o[k] = v; return true; },
});
globalThis.Path2D = class { constructor(d) { this.d = d; } moveTo() {} lineTo() {} arc() {} closePath() {} addPath() {} quadraticCurveTo() {} bezierCurveTo() {} ellipse() {} rect() {} };
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx(); } };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-aura-')), entry = '\0aura-test-entry';
const src = (f) => JSON.stringify(path.join(root, 'src', f));
const bundle = await rolldown({ input: entry, platform: 'node', moduleTypes: { '.webp': 'dataurl' }, transform: { define: { __MI_UI_VERSION__: '"0"' } }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `export * from ${src('lib/aura.ts')}; export * from ${src('lib/arms.ts')}; export * from ${src('lib/kin.ts')}; export * from ${src('lib/names.ts')}; export * as idx from ${src('lib/indexes.ts')}; export * from ${src('lib/ties.ts')}; export { CATALOG, GROUPS, BEASTS, WEAPONS } from ${src('fx/catalog.ts')}; export { MOVES } from ${src('fx/moves.ts')}; export { paint, paintCast } from ${src('fx/paint.ts')}; export { SKY_NAMES, skyOf } from ${src('fx/stars.ts')}; export { matte } from ${src('fx/gl/relight.ts')}; export * from ${src('fx/cut.ts')}; export { WINDS } from ${src('fx/gl/winds.ts')}; export { PLAYS } from ${src('fx/gl/plays.ts')}; export { SIGS, sigFor, sigOf, asNamed } from ${src('fx/sig.ts')}; export { blankPlan } from ${src('fx/gl/page.ts')}; export { Scene } from ${src('fx/gl/scene.ts')}; export { castScene, idleScene } from ${src('fx/gl/direct.ts')}; export { cutOut, forge } from ${src('fx/gl/arms.ts')}; export { POSES, between, joints } from ${src('fx/gl/hand.ts')}; export { World } from ${src('fx/gl/stay.ts')}; export { toyFor } from ${src('fx/gl/toys.ts')}; export { DRESS, plume } from ${src('fx/gl/plumage.ts')}; export { run, ease, point } from ${src('fx/gl/move.ts')};` : null) }] });
const file = path.join(tmp, 'aura.mjs');
await bundle.write({ file, format: 'esm' });
const { SIGS, sigFor, sigOf, asNamed, blankPlan, auraOf, auraOfWorld, wornBy, ringOf, skillNames, clean, moodOf, steps, CATALOG, GROUPS, BEASTS, WEAPONS, MOVES, paint, paintCast, SKY_NAMES, skyOf, armOf, readPick, writePick, dress, alike, bareName, kinOf, sharedPhotos, idx, matte, cutOf, openAt, WINDS, PLAYS, Scene, castScene, idleScene, cutOut, forge, POSES, between, joints, calledOn, labelOf, slotOf, anySlot, tidyName, loadFxNames, saveFxNames, NAME_MAX, World, toyFor, DRESS, plume, run, ease, point } = await import(pathToFileURL(file).href);

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS ', name); };
let n = 0;
const who = (role_label, abilities, more = {}) => ({ id: 'c' + n++, project_id: 'p1', canonical_name: '某人' + n, role_label, abilities, base_profile: null, profile_facets: {}, ...more });
const read = (...a) => auraOf({ characters: [] }, who(...a));
const has = (x, m) => [x.main, ...x.sub].includes(m);

await test('每一种特效都有名字、颜色、画法，也都能在“换特效”里挑到', () => {
  const ids = Object.keys(CATALOG), listed = GROUPS.flatMap(([, all]) => all);
  assert.ok(ids.length >= 80, String(ids.length));
  for (const id of ids) { assert.ok(CATALOG[id].label && CATALOG[id].bits.length, id); assert.equal(typeof MOVES[id].idle, 'function', id + ' 没有平时的画法'); assert.equal(typeof MOVES[id].hit, 'function', id + ' 没有放招的画法'); }
  assert.deepEqual([...listed].sort(), [...ids].sort());
  assert.equal(new Set(ids.map((id) => CATALOG[id].label)).size, ids.length);
});
await test('每一种特效从头画到尾：不报错，没有画错的数字，也确实画了东西', () => {
  for (const main of Object.keys(CATALOG)) {
    const aura = { main, sub: ['starry'], skills: [], hue: CATALOG[main].hue };
    for (const [w, h, shade] of [[380, 118, 'left'], [110, 160, 'face'], [412, 915, undefined]]) for (const t of [0, 0.4, 3.7, 61.3]) { strokes = 0; paint(ctx(), { w, h, dpr: 1, aura, seed: 0.37, dark: t > 1, k: 1, figure: true, shade }, { t, born: 0, poke: t - 0.5, charge: 0.6, still: false }); assert.ok(!bad, `${main} ${w}×${h} 第 ${t} 秒：${bad}`); assert.ok(strokes > 3, main + ' 什么都没画'); }
    for (let p = 0; p <= 1.0001; p += 0.04) { paintCast(ctx(), { w: 412, h: 915, dpr: 1, aura, move: main, seed: 0.6 }, Math.min(1, p), p * 2.7); assert.ok(!bad, `${main} 放到 ${p.toFixed(2)}：${bad}`); }
  }
});
await test('星座图、星兽、兵器每一样都画得出来', () => {
  const kinds = [...new Set(SKY_NAMES.map(([, id]) => id))];
  assert.ok(kinds.length >= 40, String(kinds.length));
  for (const id of kinds) { const s = skyOf(id); assert.ok(s.stars.length >= 2 && s.lines.length, id); for (const l of s.lines) for (const i of l) assert.ok(s.stars[i], id + ' 的连线指到了没有的星'); }
  const one = (x) => { paint(ctx(), { w: 412, h: 300, dpr: 1, aura: { main: 'cosmo', sub: [], skills: [], hue: 40, ...x }, seed: 0.2, dark: true, k: 1, figure: true }, { t: 2, born: 0, poke: -9, charge: 0, still: false }); assert.ok(!bad, JSON.stringify(x) + '：' + bad); };
  for (const sky of kinds) one({ sky });
  for (const [, beast] of BEASTS) one({ beast });
  for (const [, weapon] of WEAPONS) one({ weapon });
});
await test('认本事：元素、职业、兵器各归各的，一个人可以占好几样', () => {
  assert.equal(read('冰系术士', '操控寒冰，能把湖面冰封。').main, 'ice');
  const both = read('金系元素使／顶级黑客', '金元素：操控金属，凝成刀刃。擅长电脑技术、入侵系统。');
  assert.ok(has(both, 'metal') && has(both, 'code'), JSON.stringify(both));
  assert.equal(read('舞台魔术师', '用扑克牌和幻术脱身。').main, 'magic');
  assert.equal(read('狙击手', '远距离狙击，一枪毙命。').main, 'scope');
});
await test('星座身份配上对应的星座图', () => {
  assert.equal(read('天蝎座战士', '用毒针刺中要害。').sky, 'Sco');
  assert.equal(read('双子座战士', '撕开异次元空间。').sky, 'Gem');
});
await test('说“不是、不等于、不得”的句子不会把人带偏', () => {
  const x = read('冰系术士', '操控寒冰。不是火系能力者，不得写成能放火焰。【边界】火焰、岩浆属于另一个人。');
  assert.equal(x.main, 'ice'); assert.ok(!has(x, 'fire'), JSON.stringify(x));
  assert.ok(!/火/.test(clean('操控寒冰。不是火系。')));
});
await test('招式名只要像样的：不把“限制、代价”当成招', () => {
  assert.deepEqual(skillNames('绝技：赤潮一击（Red Tide）、霜环（Frost Ring）。'), ['赤潮一击', '霜环']);
  for (const s of skillNames('限制（Limit）每天三次；代价（Cost）很大；霜环（Frost Ring）')) assert.ok(!/限制|代价/.test(s), s);
});
await test('谁都有特效：什么本事都没写的，也有一份固定的底子', () => {
  const c = who('路过的人', null), a = auraOf({ characters: [] }, c), b = auraOf({ characters: [] }, { ...c });
  assert.ok(CATALOG[a.main]); assert.deepEqual(a, b);
  assert.ok(CATALOG[auraOfWorld({ id: 'w1', name: '某个世界', world_kind: '正史' }).main]);
  for (let i = 0; i < 200; i++) { const v = ringOf('id' + i); assert.ok(v >= 0 && v < 1); }
});
await test('武器图认得准：是谁的、是哪一样，没图就按设定画', () => {
  const own = (x) => ({ profile_facets: { 专属武器: x } }), a = who('光系术士', '操控光。', own('锏')), b = who('守门人', '守门。', own('苦无')), c = who('光系术士', '操控光。', { ...own('锏'), project_id: 'p2', canonical_name: a.canonical_name }), d = who('路人', '什么都不会。');
  const img = (id, x, title, more = {}) => ({ id, character_id: x.id, title, angle: '其他', archived: false, ...more });
  const db = { characters: [a, b, c, d], referenceImages: [img('i0', a, '正面立绘', { angle: '全身' }), img('i1', a, '随身武器·锏'), img('i2', b, '旧武器', { archived: true }), img('i3', d, '这张没有武器')] };
  const of = (x) => armOf(db, 'characters', x.id, auraOf(db, x));
  assert.deepEqual(of(a), { id: 'i1', kind: 'mace' }, '锏就是锏，不是剑');
  assert.deepEqual(of(b), { id: undefined, kind: 'kunai' }, '收起来的图不算，照设定画');
  assert.equal(of(c)?.id, 'i1', '同一个人在别的故事里，用同一把');
  assert.equal(of(d), undefined);
  assert.equal(armOf(db, 'worlds', 'w1', auraOf(db, a)), undefined);
});
await test('自己换的算数：换一种、不要、恢复', () => {
  const c = who('冰系术士', '操控寒冰。'), db = { characters: [c], worlds: [] };
  assert.equal(wornBy(db, 'characters', c.id, {}).main, 'ice');
  const x = wornBy(db, 'characters', c.id, { [c.id]: 'sea' });
  assert.equal(x.main, 'sea'); assert.ok(x.sub.includes('ice')); assert.ok(x.skills.length);
  assert.equal(wornBy(db, 'characters', c.id, { [c.id]: 'none' }), null);
  assert.equal(wornBy(db, 'characters', '没有这个人', {}), null);
});
await test('封面特效和角上那个小的：各选各的，选中的那一招排最前', () => {
  for (const s of ['none', 'sea', 'sea#潮声', 'sea+radar', 'sea#潮声+none', '+radar', '+none']) assert.equal(writePick(readPick(s)), s);
  for (const s of ['', null, 'nosuch', '+nosuch', 'nosuch#x']) assert.equal(writePick(readPick(s)), null, String(s));
  const x = { main: 'ice', sub: ['radar'], hue: 200, skills: [{ name: '霜环', move: 'ice' }, { name: '冰墙', move: 'ice' }, { name: '洞察', move: 'radar' }] };
  assert.equal(dress(x, null), x); assert.equal(dress(x, 'none'), null);
  assert.deepEqual(dress(x, 'ice#冰墙').skills.map((s) => s.name), ['冰墙', '霜环', '洞察'], '同一种特效也分得清是哪一招');
  const y = dress(x, 'radar'); assert.equal(y.main, 'radar'); assert.deepEqual(y.sub, ['ice']); assert.equal(y.skills[0].name, '洞察'); assert.equal(y.skills.length, 3);
  assert.deepEqual(dress(x, '+none').sub, []); assert.equal(dress(x, '+none').main, 'ice');
  assert.deepEqual(dress(x, 'sea+fire').sub.slice(0, 1), ['fire']); assert.equal(dress(x, 'sea+fire').main, 'sea');
  assert.equal(x.skills[0].name, '霜环', '不动原来那份');
});
await test('同一个人认得出，不是同一个人不乱认', () => {
  assert.equal(bareName('守门人（长夜）'), '守门人'); assert.equal(bareName('守（一）门人'), '守（一）门人');
  assert.ok(alike('艾德利安', '艾德里安')); assert.ok(!alike('守门人父亲', '守门人母亲')); assert.ok(!alike('角色01', '角色02')); assert.ok(!alike('小利', '小里'));
});
await test('通用的人设图一起用：自己的优先，写明世界的不借，可以关掉', () => {
  const p = (id, canonical_name, project_id) => ({ id, canonical_name, project_id }), img = (id, character_id, more = {}) => ({ id, character_id, angle: '正脸', world_id: null, archived: false, created_at: '2026-01-0' + id.slice(1), ...more });
  const a = { ownerId: 'u', projects: [], worlds: [], events: [], characters: [p('a', '守门人', 'p1'), p('b', '守门人', 'p2'), p('c', '守门人（长夜）', 'p3'), p('d', '别人', 'p2')], characterReferences: [], tables: {} };
  a.referenceImages = [img('i1', 'a', { is_primary: true }), img('i2', 'a', { world_id: 'w1' }), img('i3', 'a', { archived: true }), img('i4', 'c')];
  const ids = (id, alone) => sharedPhotos(a, id, alone).map((r) => r.id).sort().join();
  assert.deepEqual(kinOf(a, 'b').sort(), ['a', 'c']); assert.deepEqual(kinOf(a, 'd'), []);
  assert.equal(ids('b', new Set()), 'i1,i4'); assert.equal(ids('c', new Set()), 'i1'); assert.equal(ids('d', new Set()), ''); assert.equal(ids('b', new Set(['b'])), '');
  assert.equal(idx.autoCover(a, 'b').id, 'i1', '跟着本尊摆'); assert.equal(idx.autoCover(a, 'c').id, 'i4', '自己有就用自己的'); assert.equal(idx.autoCover(a, 'd'), null);
});
await test('关系走到哪一步：越亲越近，闹翻就远', () => {
  const at = (stage_name, base = 'love', emotional_change = '') => moodOf({ stage_name, emotional_change }, base);
  const road = ['初识', '熟悉以后', '并肩作战', '互相守护', '心动', '告白'].map((s) => at(s).near);
  assert.deepEqual(road, [...road].sort((a, b) => a - b)); assert.equal(new Set(road).size, road.length);
  assert.ok(at('第一次争吵').rift && at('第一次争吵').cat === 'rival' && at('第一次争吵').near < 0.1);
  assert.ok(!at('冷战修复').rift, '和好了就不算闹翻');
  assert.equal(at('告白').cat, 'love'); assert.equal(at('初识').cat, 'friend');
  assert.equal(at('第三章', 'love', '两个人尚未交往，也没有告白。').near, 0.5, '带否定的话不算数');
  assert.ok(at('第三章', 'love', '他开始依恋对方。').near > 0.7);
  assert.equal(at('听TA说起心动的人', 'friend').cat, 'friend'); assert.ok(at('听TA说起心动的人', 'friend').near <= 0.7, '朋友聊心动，说的是别人');
  assert.equal(at('师徒重逢', 'mentor').cat, 'mentor');
});
await test('没排先后的归档记录不算一步', () => {
  assert.equal(steps([{ story_order: 1 }, { story_order: 2 }, { story_order: null }]).length, 2);
  assert.equal(steps([{ story_order: null }, { story_order: null }, { story_order: 1 }]).length, 3);
});
await test('封面图里哪儿是人：背景干净就描准，背景花就猜个头和肩膀', () => {
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const W = 60, H = 88, pic = (back) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const man = Math.hypot((x - 30) / 14, (y - 32) / 18) < 1 || (y > 50 && Math.abs(x - 30) < 22); d.set([...(man ? [224, 190, 170] : back(x, y)), 255], (y * W + x) * 4); } return matte(new ImageData(d, W, H)); };
  const at = (m, x, y) => m.data[(y * W + x) * 4 + 3] / 255;
  for (const [name, m] of [['干净', pic((x, y) => [40 + y, 60 + y, 140])], ['花', pic((x, y) => ((x * 7 + y * 13) % 5 < 2 ? [250, 240, 90] : [20, 30, 60]))]]) {
    assert.ok(at(m, 30, 32) > 0.75 && at(m, 30, 78) > 0.75, name + '：脸和身子算人');
    assert.ok(at(m, 3, 5) < 0.12 && at(m, 56, 5) < 0.12 && at(m, 3, 30) < 0.12, name + '：角上和两边不算');
    assert.ok([...m.data].every((v) => Number.isFinite(v)));
  }
});

await test('每一招都有自己的起手和镜头', () => {
  const none = Object.keys(CATALOG).filter((id) => !WINDS[id] && !PLAYS[id]?.wind);
  assert.deepEqual(none, []);
  const cams = new Set(Object.values(WINDS).map((w) => w[0]));
  assert.ok(cams.size >= 10, '镜头走法不能翻来覆去就那几种');
});
await test('一剑划开屏幕：有刃才切，切开、弹开、合上都接得住', () => {
  const dark = { main: 'void', weapon: 'sword' };
  assert.ok(cutOf(dark, 'void')); assert.equal(cutOf({ main: 'void' }, 'void'), null, '手里没有刃就不切'); assert.equal(cutOf({ main: 'void', weapon: 'whip' }, 'void'), null); assert.equal(cutOf(dark, 'fire'), null);
  for (const c of [cutOf(dark, 'void'), cutOf({ main: 'sword' }, 'sword')]) {
    assert.equal(openAt(c, c.at), 0); assert.equal(openAt(c, c.end), 0); assert.equal(openAt(c, 0), 0); assert.equal(openAt(c, 1), 0);
    const v = Array.from({ length: 200 }, (_, i) => openAt(c, i / 199));
    assert.ok(v.every((x) => Number.isFinite(x) && x >= 0 && x < 1.3)); assert.ok(Math.max(...v) > 1 && Math.abs(openAt(c, c.shut) - 1) < 0.02, '张到位');
    assert.ok(openAt(c, c.end - 0.002) < 0.12, '合上前那一刻已经快贴住了');
  }
});
/** 把一幕里摆了哪些线、哪些转着的粒子记下来 */
const watch = (run) => {
  const S = Scene.prototype, was = { band: S.band, bits: S.bits }, log = [];
  S.band = function (pts, o) { log.push(['band', pts.map((p) => [p[0], p[1]])]); return was.band.call(this, pts, o); };
  S.bits = function (o) { if (!Array.isArray(o.spr)) log.push(['bits', o]); return was.bits.call(this, o); };
  try { const b = new Scene(); run(b); } finally { Object.assign(S, was); }
  return log;
};
/** 有专属大招的十种搭配：什么元素、手里拿什么 */
const PAIRS = [['bolt', 'whip'], ['light', 'mace'], ['water', 'trident'], ['ice', 'kunai'], ['fire', 'guns'], ['metal', 'claw'], ['earth', 'disc'], ['wind', 'bow'], ['grass', 'scythe'], ['void', 'sword']];
await test('专属大招：元素和兵器都对上才有，只认本事不认名字', () => {
  const own = (x) => ({ profile_facets: { 专属武器: x } });
  const x = read('雷系术士', '操控雷电。', own('长鞭')); assert.equal(sigFor(x), 'circuit'); assert.match(x.skills[0].name, /·雷影$/);
  const y = read('光系术士', '操控光。', own('锏')); assert.equal(sigFor(y), 'gaze'); assert.match(y.skills[0].name, /·天光$/); assert.ok(y.sat <= 40, '这位的光是冷白的，不是金黄的');
  assert.equal(sigFor(read('雷系术士', '操控雷电。')), null, '没拿兵器就没有'); assert.equal(sigFor(read('雷系术士', '操控雷电。', own('长剑'))), null, '兵器不对也没有');
  assert.equal(new Set(PAIRS.map(([main, weapon]) => sigFor({ main, weapon }))).size, Object.keys(SIGS).length);
  assert.equal(sigOf(x), 'circuit'); assert.equal(sigOf(x, 'sword'), null, '放别的招时不算');
  const two = { ...x, skills: [...x.skills, { name: '放电', move: 'bolt' }] };
  assert.equal(sigOf(asNamed(two, x.skills[0].name)), 'circuit'); assert.equal(sigOf(asNamed(two, '放电')), null, '同一种元素的另一招，还是原来的放法'); assert.equal(sigOf(asNamed(two)), 'circuit');
  const z = dress(y, 'sea'); assert.equal(z.sat, undefined, '换了封面特效，颜色也跟着换'); assert.equal(sigFor(z), null);
  for (const [k, v] of Object.entries(SIGS)) { assert.ok(v.ms >= 6000 && v.ms <= 10000 /* 第五版设计稿：一招是一段七到九秒半的戏 */ && v.pose > 0 && v.pose < 1, k); v.beats.forEach(([t], i) => assert.ok(t > 0 && t < 1 && (!i || t > v.beats[i - 1][0]), k + ' 的震动要一下接一下')); }
});
await test('招式的名字：兵器打头的颜色不念，库里的名字不撞车', () => {
  const own = (x) => ({ profile_facets: { 专属武器: x } }), name = (x) => read('水系术士', '操控水。', own(x)).skills[0].name;
  assert.equal(name('深蓝色三叉戟'), '三叉戟·潮生'); assert.equal(name('翠绿三叉戟'), '三叉戟·潮生'); assert.equal(name('三叉戟／备用短刀'), '三叉戟·潮生'); assert.equal(name('金刚三叉戟'), '金刚三叉戟·潮生', '不是颜色就别乱删');
  const all = [...Object.values(CATALOG).map((m) => m.label), ...Object.values(SIGS).map((s) => s.title)]; assert.equal(new Set(all).size, all.length, all.filter((x, i) => all.indexOf(x) !== i).join());
  for (const s of all) assert.ok([...s].length >= 2 && [...s].length <= 6, s);
});
await test('自己改的名字：只在给人看的时候用，认招照旧', () => {
  const box = new Map(), was = globalThis.localStorage; globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v) };
  try {
    const x = read('雷系术士', '操控雷电。', { profile_facets: { 专属武器: '长鞭' } }), [top] = x.skills, text = { name: '放电', move: 'bolt' }, lib = { name: CATALOG.sea.label, move: 'sea', own: true };
    assert.equal(calledOn({}, 'c1', top), top.name); assert.equal(calledOn({}, 'c1', text), '放电');
    const N = { [slotOf('c1', top)]: '长鞭·惊蛰', [slotOf('c1', text)]: '跳闸', [anySlot('sea')]: '大浪' };
    assert.equal(calledOn(N, 'c1', top), '长鞭·惊蛰'); assert.equal(calledOn(N, 'c1', text), '跳闸'); assert.equal(calledOn(N, 'c2', top), top.name, '别的卡不跟着变');
    assert.equal(labelOf(N, 'sea'), '大浪'); assert.equal(calledOn(N, 'c1', lib), '大浪', '库里的改了，哪张卡上都跟着变'); assert.equal(calledOn({ ...N, [slotOf('c1', lib)]: '小浪' }, 'c1', lib), '小浪', '这张卡上单独改过的更优先');
    assert.equal(sigOf(asNamed(x, top.name)), 'circuit', '认招用的是本名');
    assert.equal(tidyName('  一\n二\u200b 三  '), '一 二 三'); assert.equal([...tidyName('字'.repeat(40))].length, NAME_MAX); assert.equal(tidyName(' \n '), '');
    assert.ok(saveFxNames('u', N)); assert.deepEqual(loadFxNames('u'), N); assert.deepEqual(loadFxNames('别人'), {});
    box.set('mi12_u_fxname', '{"a":1,"b":"  ","c":"好"}'); assert.deepEqual(loadFxNames('u'), { c: '好' }); box.set('mi12_u_fxname', '坏的'); assert.deepEqual(loadFxNames('u'), {});
  } finally { globalThis.localStorage = was; }
});
await test('专属大招从头放到尾：有页面、没页面、连着放、手指在划，都接得住', () => {
  const S = Scene.prototype, was = {}, bad = new Set(); let tag = '', count = 0;
  const sick = (v, d = 0) => typeof v === 'number' ? Number.isNaN(v) : d < 4 && v && typeof v === 'object' && !(v instanceof Map) && (ArrayBuffer.isView(v) ? v.some?.(Number.isNaN) : Object.values(v).some((q) => sick(q, d + 1)));
  for (const k of ['band', 'bits', 'prop', 'glow', 'star', 'wave', 'slabs', 'tufts', 'sheet', 'fur', 'rim', 'hand', 'post', 'lens', 'wire', 'hoop', 'solids', 'puffs', 'drops', 'stream', 'spray', 'dust', 'field', 'web', 'gather', 'cube']) if (S[k]) { was[k] = S[k]; S[k] = function (...a) { count++; if (sick(a)) bad.add(`${tag} ${k}`); return was[k].apply(this, a); }; }
  try {
    for (const [main, weapon] of PAIRS) {
      const x = { main, weapon, arm: { kind: weapon }, sub: [], skills: [], hue: 0, leaf: 30 }, sig = sigFor(x);
      for (const [w, h] of [[412, 915], [360, 640], [915, 412]]) for (const [combo, page] of [[1, true], [4, true], [1, false]]) for (let p = 0; p <= 1.0001; p += 0.04) {
        const s = new Scene(); s.begin(w, h, 5 + p * 4, 0.37); s.plan = page ? { ...blankPlan(w, h), hero: combo > 1 ? [0, 40, w, 240, 0] : null } : null; s.combo = combo; s.beat = combo > 1 ? [0, 0.2, 0.7, 1] : undefined; s.touch = page ? [{ x: 0.1, y: 0, s: 0.1 }, { x: 0.3, y: 0.2, s: 0.6 }] : []; s.knock = combo > 1 ? [{ x: -0.3, y: 0.7, s: (p * 5) % 1.3, i: 3 }, { x: 0.4, y: -0.8, s: (p * 9) % 1.3, i: 4 }] : [];
        tag = `${SIGS[sig].title} ${w}×${h} 第${combo}次 ${p.toFixed(2)}`; count = 0;
        castScene(s, x, main, Math.min(1, p), { ms: SIGS[sig].ms }); const all = ['soft', 'back', 'main', 'wet', 'over', 'dry'].flatMap((k) => s[k]); if (p > 0.05 && p < 0.9) assert.ok(all.length || s.paper || s.tiles, tag + ' 什么都没画'); for (const q of all) if (sick(q)) bad.add(`${tag} 有一层里混进了坏数字`);
      }
      for (const [w, h] of [[412, 260], [180, 260], [390, 118]]) for (const t of [0, 3.3, 5.9, 61]) { const s = new Scene(); s.begin(w, h, t, 0.37); s.touch = [{ x: 0, y: 0, s: 0.2 }]; tag = SIGS[sig].title + ' 平时'; count = 0; idleScene(s, x, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: 0.3 }); }
    }
  } finally { Object.assign(S, was); }
  assert.deepEqual([...bad], []);
});
await test('app 开了一整天，平时的特效也不会越转越快、越绕越密', () => {
  const day = 86400, dt = 1 / 60, bad = [];
  const arms = (id) => [undefined, ...PAIRS.filter((q) => q[0] === id).map((q) => q[1]), ...(id === 'bolt' ? ['sword'] : [])];
  for (const id of Object.keys(CATALOG)) for (const kind of arms(id)) {
    const x = { main: id, sub: [], skills: [], hue: 0, ...(kind && { weapon: kind, arm: { kind } }) };
    for (const T of [day + 0.21, day + 3.4]) {
      const [a, b] = [T, T + dt].map((t) => watch((s) => { s.begin(412, 260, t, 0.37); idleScene(s, x, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: -1 }); }));
      if (a.length !== b.length) continue; // 这一刻刚好有东西出来或者收走
      a.forEach(([k, v], i) => {
        const w = b[i][1];
        if (b[i][0] !== k) return;
        if (k === 'bits') { if (v.age === undefined && !v.fixed && v.way === w.way) for (const n of ['w', 'v', 'dir', 'life', 'freq', 'spin']) if (n === 'w' ? /orbit|disk/.test(v.way || '') : n === 'dir' || n === 'v' ? v.way === 'fall' : n === 'life') { if (JSON.stringify(v[n]) !== JSON.stringify(w[n])) bad.push(`${id}${kind || ''} 粒子的 ${n} 在变`); } return; }
        // 同一根线一帧之间挪得太远，就是被总时间放大了。电弧本来就一跳一跳的，不算
        if (v.length !== w.length || v.length < 30 || (id === 'bolt' && kind !== 'whip')) return;
        const far = v.reduce((m, p, j) => m + Math.hypot(p[0] - w[j][0], p[1] - w[j][1]), 0) / v.length;
        if (far > 0.35) bad.push(`${id}${kind || ''} 的线一帧挪了 ${far.toFixed(2)}`);
      });
    }
    // 越绕越密：最长的那根线，开了一天以后不该比刚打开时长出好几倍
    const long = (t0) => Math.max(...Array.from({ length: 8 }, (_, i) => watch((s) => { s.begin(412, 260, t0 + i * 0.83, 0.37); idleScene(s, x, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: -1 }); }).filter((y) => y[0] === 'band').reduce((m, y) => Math.max(m, y[1].reduce((l, p, j, P) => (j ? l + Math.hypot(p[0] - P[j - 1][0], p[1] - P[j - 1][1]) : 0), 0)), 0)));
    const now = long(1), late = long(day);
    if (late > now * 2.2 + 1) bad.push(`${id}${kind || ''} 的线从 ${now.toFixed(1)} 绕到了 ${late.toFixed(1)}`);
  }
  assert.deepEqual([...new Set(bad)], []);
});
await test('放招时点一下：每一种特效都在手指那儿有反应，点完就散', () => {
  const S = Scene.prototype, was = {}, bad = new Set(); let n = 0, tag = '';
  const sick = (v, d = 0) => typeof v === 'number' ? Number.isNaN(v) : d < 4 && v && typeof v === 'object' && !(v instanceof Map) && (ArrayBuffer.isView(v) ? v.some?.(Number.isNaN) : Object.values(v).some((q) => sick(q, d + 1)));
  for (const k of ['band', 'bits', 'glow', 'star', 'wave', 'web', 'solids', 'puffs', 'drops', 'field', 'hoop', 'dust', 'slabs']) { was[k] = S[k]; S[k] = function (...a) { n++; if (sick(a)) bad.add(`${tag} ${k}`); return was[k].apply(this, a); }; }
  const draw = (id, kind, s) => { n = 0; tag = id; const b = new Scene(); b.begin(412, 915, 7, 0.37); b.plan = blankPlan(412, 915); b.knock = s === null ? [] : [{ x: 0.2, y: -0.4, s, i: 5 }]; castScene(b, { main: id, sub: [], skills: [], hue: 200, ...(kind && { weapon: kind, arm: { kind } }) }, id, 0.4); return n; };
  try { for (const id of Object.keys(CATALOG)) { const kind = PAIRS.find((q) => q[0] === id)?.[1], none = draw(id, kind, null); for (const s of [0.02, 0.2, 0.6]) assert.ok(draw(id, kind, s) > none, `${id} 点了没反应 ${s}`); for (const s of [0.9, 1.4, 2]) draw(id, kind, s); assert.equal(draw(id, kind, 30), none, id + ' 点过的还赖着不走'); } } finally { Object.assign(S, was); }
  assert.deepEqual([...bad], []);
});
await test('放招从零走起：刚打开和开了一整天，画出来一个样', () => {
  for (const id of ['bolt', 'void', 'magic', 'galaxy', 'wind']) for (const p of [0.2, 0.36, 0.6]) {
    const [a, b] = [3, 86400].map((t) => JSON.stringify(watch((s) => { s.begin(412, 915, t, 0.37); castScene(s, { main: id, sub: [], skills: [], hue: 0, ...(id === 'bolt' && { arm: { kind: 'whip' } }) }, id, p); }).filter((x) => x[0] === 'band')));
    assert.equal(a, b, id + ' ' + p);
  }
});
await test('放招时，绕圈的粒子转速不会半路变：一变就整圈乱甩', () => {
  const bad = new Set(), dt = 1 / 60;
  for (const id of Object.keys(CATALOG)) for (const more of PAIRS.some((q) => q[0] === id) ? [{}, ...PAIRS.filter((q) => q[0] === id).map((q) => ({ weapon: q[1], arm: { kind: q[1] } }))] : id === 'void' ? [{}, { weapon: 'sword', arm: { kind: 'sword' } }] : [{}]) {
    const x = { main: id, sub: [], skills: [], hue: 0, ...more }, ms = CATALOG[id].ms || 2600;
    for (let p = 0.03; p < 0.97; p += 0.045) {
      const [a, b] = [p, p + (dt * 1000) / ms].map((q) => watch((s) => { s.begin(412, 915, 5, 0.37); castScene(s, x, id, q); }).filter((y) => y[0] === 'bits' && /orbit|disk/.test(y[1].way || '') && !y[1].fixed && y[1].w));
      if (a.length === b.length) a.forEach(([, v], i) => { const w = b[i][1]; if (v.way === w.way && v.n === w.n && Math.abs(v.w - w.w) > 0.02) bad.add(`${id}${more.arm?.kind || ''} ${v.way} ${v.w.toFixed(2)}→${w.w.toFixed(2)}`); });
    }
  }
  assert.deepEqual([...bad], []);
});
await test('锏：描边太浅、被当成影子擦掉的那一侧，照着另一侧补回来', () => {
  const W = 160, H = 400, d = new Uint8ClampedArray(W * H * 4).fill(255), dot = (x, y, c) => d.set([...c, 255], (y * W + x) * 4), line = [150, 130, 95], pale = [226, 226, 226];
  for (let y = 30; y < 300; y++) { const e = y < 60 ? Math.round(3 + ((y - 30) / 30) * 9) : 12, side = y > 40 && y < 110 ? pale : line; for (let t = 0; t < 3; t++) { dot(80 - e - t, y, line); dot(80 + e + t, y, side); } if (y % 40 === 0) for (let x = 80 - e; x <= 80 + e; x++) for (let t = 0; t < 3; t++) dot(x, y + t, line); }
  for (let y = 300; y < 370; y++) for (let x = 58; x < 103; x++) dot(x, y, [70, 55, 30]);
  const c = cutOut({ width: W, height: H, data: d }); assert.ok(c, '抠得出来'); const t = forge(c, 'mace');
  // 每一行都从左到右连着，两边一样宽
  let bad = 0; for (let y = 0; y < t.h; y++) { let l = -1, r = -1, n = 0; for (let x = 0; x < t.w; x++) if (t.rgba[(y * t.w + x) * 4 + 3] > 120) { if (l < 0) l = x; r = x; n++; } if (l >= 0 && (n < r - l + 1 || Math.abs(l + r - (t.w - 1)) > 3)) bad++; }
  assert.equal(bad, 0, `有 ${bad} 行缺了一块`);
});
await test('剑的护手上那种交叉星芒是光，不是剑：摘下来换成真的光', () => {
  globalThis.ImageData = class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
  const W = 300, H = 760;
  const draw = (star) => {
    const d = new Uint8ClampedArray(W * H * 4).fill(255), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) d.set([...c, 255], ((y | 0) * W + (x | 0)) * 4); };
    const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, x - x0 < 3 || x1 - x < 3 || y - y0 < 3 || y1 - y < 3 ? [12, 10, 18] : [40, 36, 54]); };
    if (star) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 100; i += 0.25) for (let w = -4 * (1 - i / 100) - 0.6; w <= 4 * (1 - i / 100) + 0.6; w += 0.5) put(150 + sx * i * 0.9 - sy * w * 0.6, 560 + sy * i * 0.55 + sx * w * 0.6, [120, 104, 150]);
    box(136, 30, 164, 556); box(100, 548, 200, 572); box(142, 572, 158, 700); box(134, 700, 166, 730);
    return new ImageData(d, W, H);
  };
  const made = (star) => { const c = cutOut(draw(star)); assert.ok(c, '抠得出来'); return forge(c, 'sword'); };
  const plain = made(false), lit = made(true);
  assert.equal(plain.glint, undefined, '没有星芒就别乱认');
  assert.ok(lit.glint, '认得出星芒'); assert.ok(lit.glint.tips.length >= 3 && lit.glint.tips.flat().every(Number.isFinite));
  assert.ok(Math.abs(lit.w / lit.h - plain.w / plain.h) < 0.12, '摘掉以后还是原来那把剑的长短胖瘦');
});
await test('手：每个手势的骨头都接得上，换手势时不会散架', () => {
  const names = Object.keys(POSES), m = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  for (const a of names) for (const b of names) for (const k of [0, 0.5, 1]) assert.ok([...joints({ pose: between(POSES[a], POSES[b], k), at: [0, 0, 0], m, size: 1 })].every((v) => Number.isFinite(v) && Math.abs(v) < 6), a + '→' + b);
});

/* 一张假页面：上下两列十四块框 */
const lamps = () => { const w = new World(26, 52), t = toyFor({ main: 'bolt', weapon: 'whip', arm: { kind: 'whip' }, sub: [], skills: [], hue: 0 }); w.w = 400; w.h = 860; w.salt(0.4); w.plan = { ...w.plan, w: 400, h: 860, blocks: Array.from({ length: 14 }, (_, i) => [12 + (i % 2) * 194, 60 + Math.floor(i / 2) * 108, 182, 92, 14]) }; t.fresh(w); const lit = []; const go = (s) => { for (let q = 0; q < s; q += 1 / 30) { w.dt = 1 / 30; w.t += w.dt; w.age += w.dt; w.quiet += w.dt; t.step(w); if (w.hum) lit.push(w.hum); w.hum = null; w.acts = []; w.taps = []; w.segs = []; w.let = -1; } }; go(1); lit.length = 0; return { w, t, go, lit }; };
await test('点灯：随手点几下就全亮，点在亮着的上头不会灭', () => {
  const { w, go, lit } = lamps(); let n = 0; while (!lit.includes('done') && n < 12) { w.taps = [[100 + (n % 2) * 190, 100 + ((n * 230) % 640)]]; go(0.6); n++; } go(2); assert.ok(lit.includes('done') && n <= 7, '点了 ' + n + ' 下');
  const b = lamps(); for (let i = 0; i < 9; i++) { b.w.taps = [[100, 100]]; b.go(0.6); } b.go(2); assert.ok(b.lit.includes('done'), '一直点同一盏，电也能自己跳满整页');
});
await test('点灯：捏着那团静电拖一圈，路过的全亮，包括接触不良的那盏', () => {
  const { w, t, go, lit } = lamps(), [id, x, y] = t.hot(w)[0]; w.grab = id; let a = [x, y]; for (const p of [[100, 60], [100, 780], [300, 780], [300, 60]]) for (let i = 1; i <= 20; i++) { const q = [a[0] + (p[0] - a[0]) * i / 20, a[1] + (p[1] - a[1]) * i / 20], o = [w.hand.x, w.hand.y]; w.segs = [[i === 1 ? a[0] : o[0], i === 1 ? a[1] : o[1], ...q]]; Object.assign(w.hand, { on: true, x: q[0], y: q[1] }); go(1 / 30); if (i === 20) a = p; } w.hand.on = false; w.grab = -1; go(1); assert.ok(lit.includes('done'), lit.join());
});
await test('羽毛：一身根上白、往下是淡金；一身飞羽白、覆羽黑', () => {
  const sum = (c) => c[0] + c[1] + c[2], l = DRESS.light, w = DRESS.wind; assert.ok(Math.min(...l.root) > 0.9 && l.tip[0] > l.tip[2] * 1.5 && l.tip[1] > 0.75 * l.tip[0], '淡金，不是橙的'); assert.ok(Math.min(...l.cover) > 0.85); assert.ok(Math.min(...w.root) > 0.9 && sum(w.cover) < 0.25); assert.ok([0, 1, 2].some((i) => sum(plume('wind', i).c) < 0.25) && [0, 1, 2].some((i) => sum(plume('wind', i).c) > 2.6), '飘下来的两种都有');
});
await test('姿势：每种走法都从头走到尾，尖朝哪儿都是个正经的朝向', () => {
  for (const e of ['io', 'in', 'out', 'whip', 'over', 'lin']) { assert.equal(ease(e, 0), 0); assert.equal(ease(e, 1), 1); } assert.deepEqual(run(0.5, [[0, [0, 2]], [1, [2, 4], 'lin']]), [1, 3]);
  for (const d of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [1, 2, 3], [-0.2, 0.1, 0.97]]) { const m = point(d, 0.7), dot = (a, b) => m[a] * m[b] + m[a + 1] * m[b + 1] + m[a + 2] * m[b + 2]; for (const [a, b, v] of [[0, 0, 1], [3, 3, 1], [6, 6, 1], [0, 3, 0], [0, 6, 0], [3, 6, 0]]) assert.ok(Math.abs(dot(a, b) - v) < 1e-4, String(d)); }
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n招牌特效：${passed}/${passed} 通过`);
