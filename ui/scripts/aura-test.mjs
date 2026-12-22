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
const bundle = await rolldown({ input: entry, platform: 'node', transform: { define: { __MI_UI_VERSION__: '"0"' } }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `export * from ${src('lib/aura.ts')}; export * from ${src('lib/arms.ts')}; export * from ${src('lib/kin.ts')}; export * as idx from ${src('lib/indexes.ts')}; export * from ${src('lib/ties.ts')}; export { CATALOG, GROUPS, BEASTS, WEAPONS } from ${src('fx/catalog.ts')}; export { MOVES } from ${src('fx/moves.ts')}; export { paint, paintCast } from ${src('fx/paint.ts')}; export { SKY_NAMES, skyOf } from ${src('fx/stars.ts')}; export { matte } from ${src('fx/gl/relight.ts')};` : null) }] });
const file = path.join(tmp, 'aura.mjs');
await bundle.write({ file, format: 'esm' });
const { auraOf, auraOfWorld, wornBy, ringOf, skillNames, clean, moodOf, steps, CATALOG, GROUPS, BEASTS, WEAPONS, MOVES, paint, paintCast, SKY_NAMES, skyOf, armOf, readPick, writePick, dress, alike, bareName, kinOf, sharedPhotos, idx, matte } = await import(pathToFileURL(file).href);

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

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n招牌特效：${passed}/${passed} 通过`);
