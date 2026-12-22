// 星图数据和排布的测试：不开浏览器，全部用编造的人物。
// 看护这几件事：自动分阵营分得对、同一对人只画一条线、关系种类认得准、天区不重叠、人待在自己的天区里、每次打开都长一样。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-graph-'));
const entry = '\0graph-test-entry';
const lib = (f) => JSON.stringify(path.join(root, 'src/lib', f));
const bundle = await rolldown({
  input: entry,
  platform: 'node',
  plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `export * from ${lib('graph.ts')}; export * from ${lib('starlayout.ts')}; export * from ${lib('factions.ts')}; export { TABLE_KEY } from ${lib('lookup.ts')};` : null) }],
});
const file = path.join(tmp, 'graph.mjs');
await bundle.write({ file, format: 'esm' });
const { catOf, characterGraph, worldGraph, findFactions, roleDetail, layoutOf, layoutSoon, TABLE_KEY } = await import(pathToFileURL(file).href);

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS ', name); };

/* 编一份档案：人 = [名字, 身份]，关系 = [名字, 类型, 世界, ...成员] */
const P = 'p1';
function archive(people, relations, worlds = [['w-main', '主线', '正史'], ['w-if', '假如', '独立IF']]) {
  const characters = people.map(([name, role], i) => ({ id: 'c' + i, project_id: P, canonical_name: name, role_label: role }));
  const idOf = (n) => characters.find((c) => c.canonical_name === n).id;
  const members = relations.flatMap(([, , , ...ms], i) => ms.map((m) => ({ relationship_id: 'r' + i, character_id: idOf(m) })));
  return {
    ownerId: 'x', characters, worlds: worlds.map(([id, name, kind, parent]) => ({ id, project_id: P, name, world_kind: kind, parent_world_id: parent || null })),
    [TABLE_KEY.relationships]: relations.map(([name, kind, w], i) => ({ id: 'r' + i, project_id: P, world_id: w, name, relation_kind: kind, current_stage: '第' + i + '段' })),
    [TABLE_KEY.relationship_members]: members,
  };
}
const SCHOOL = ['甲一', '甲二', '甲三', '甲四', '甲五'], PORT = ['乙一', '乙二', '乙三', '乙四'], SEA = ['丙一', '丙二', '丙三'];
const people = [
  ...SCHOOL.map((n, i) => [n, `灯塔学院·${'一二三四五'[i]}年级`]), ...PORT.map((n, i) => [n, `港口巡逻队${['队长', '副队长', '新人', '医师'][i]}；爱喝茶`]),
  ...SEA.map((n, i) => [n, `${'东南西'[i]}国远航商会代表`]), ['丁一', '灯塔守夜人'], ['丁二', '路过的画家'], ['丁三', '北山巡逻队队长'], ['丁四', ''],
];
const rels = [
  ['甲一×乙一', '爱情｜慢热', 'w-main', '甲一', '乙一'], ['甲一×乙一｜雨夜', '旧日恋人', 'w-if', '甲一', '乙一'], ['甲一×乙一｜海上', 'CP', 'w-if', '乙一', '甲一'],
  ['甲二×乙二', '友情｜非恋爱', 'w-main', '甲二', '乙二'], ['甲三×乙三', '师徒（已出师）', 'w-main', '甲三', '乙三'], ['甲一&甲二', '亲缘', 'w-main', '甲一', '甲二'],
  ['远行小队', '同一个组织', 'w-main', '甲一', '甲二', '甲四', '丙一'], ['丙二×丙三', '长期竞争', 'w-main', '丙二', '丙三'],
];
const a = archive(people, rels);
const g = characterGraph(a, P);
const group = (label) => g.groups.find((x) => x.label === label);
const names = (ids) => ids.map((id) => g.nodes.find((n) => n.id === id).label).sort();

await test('关系种类认得准（“非恋爱”不算感情）', () => {
  assert.deepEqual(['爱情｜慢热', '友情｜非恋爱', '亲缘｜兄弟', '师徒（已出师）', '长期竞争', '室友', '好感', '同名的陌生人', ''].map(catOf), ['love', 'friend', 'family', 'mentor', 'rival', 'friend', 'love', 'other', 'other']);
});
await test('按身份描述自动分出三个阵营', () => {
  assert.deepEqual(names(group('灯塔学院').ids).filter((n) => n.startsWith('甲')), SCHOOL.slice().sort());
  assert.deepEqual(names(group('港口巡逻队').ids), PORT.slice().sort());
  assert.deepEqual(names(group('远航商会代表').ids), SEA.slice().sort());
});
await test('只有词尾一样不算一伙；没有身份的留作散星', () => {
  const loose = names(g.groups.find((x) => x.loose).ids);
  assert.ok(loose.includes('丁三'), '“北山巡逻队”不该并进“港口巡逻队”：' + loose);
  assert.ok(loose.includes('丁二') && loose.includes('丁四'));
});
await test('阵营名不会切成半个词', () => {
  const f = findFactions(['美', '英', '法'].map((c, i) => ({ id: String(i), name: '人' + c, text: c + '国骑手／同队' })));
  assert.ok(f.every((x) => !/^国/.test(x.label)), f.map((x) => x.label).join());
  assert.equal(roleDetail('灯塔学院·三年级', '灯塔学院'), '三年级');
});
await test('同一对人不管多少条关系只画一条线，正篇排最前', () => {
  const e = g.edges.filter((x) => x.items.some((i) => i.id === 'r0'));
  assert.equal(e.length, 1);
  assert.deepEqual(e[0].items.map((i) => i.id), ['r0', 'r1', 'r2']);
  assert.deepEqual(e[0].items.map((i) => i.main), [true, false, false]);
  assert.equal(e[0].cat, 'love');
});
await test('多人关系围着最熟的那位连，不两两连成一团', () => {
  assert.equal(g.edges.filter((x) => x.items.some((i) => i.id === 'r6')).length, 3);
});
await test('“中文名 / 英文名”只写中文', () => {
  assert.equal(characterGraph(archive([['Ann Lee / 安李', '']], []), P).nodes[0].label, '安李');
});

for (const [w, h] of [[334, 528], [360, 700], [900, 520]]) {
  await test(`排布 ${w}×${h}：天区不重叠，人都在自己的天区里，星星不挤`, () => {
    const l = layoutOf(g, w, h);
    for (let i = 0; i < l.regions.length; i++) for (let j = i + 1; j < l.regions.length; j++) { const p = l.regions[i], q = l.regions[j]; assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > (p.r + q.r) * 0.97, `${p.label} 和 ${q.label} 叠在一起`); }
    for (const n of g.nodes) { const p = l.pos.get(n.id), r = l.regions[l.regionOf.get(n.id)]; assert.equal(r.key, n.group); assert.ok(Math.hypot(p.x - r.x, p.y - r.y) <= r.r + 0.01, n.label + ' 跑出去了'); }
    const ps = [...l.pos.values()];
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) assert.ok(Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) > 34, '两颗星太近');
  });
}
await test('每次打开都长一样；切小片算和一口气算结果相同', async () => {
  const one = layoutOf(characterGraph(a, P), 334, 528), two = await layoutSoon(characterGraph(a, P), 334, 528);
  assert.deepEqual([...one.pos], [...two.pos]);
});
await test('世界线：正史在正中，分出去的在外圈，只画一条线', () => {
  const wa = archive([], [], [['m', '本篇', '正史'], ['x', '番外', '正史番外/小插曲', 'm'], ['i', '假如', '独立IF', 'm'], ['z', '别处', '独立平行世界IF']]);
  wa[TABLE_KEY.world_links || 'world_links'] = [{ id: 'l1', from_world_id: 'm', to_world_id: 'i', relation_label: '从正史分出去' }];
  const wg = worldGraph(wa, P), l = layoutOf(wg, 334, 528), far = (id) => Math.hypot(l.pos.get(id).x, l.pos.get(id).y);
  assert.equal(wg.edges.length, 2);
  assert.ok(far('m') === 0 && far('x') < far('i') && far('i') < far('z'));
});
await test('空项目不出错', () => { const e = characterGraph(archive([], []), P); assert.equal(e.nodes.length, 0); layoutOf(e, 334, 528); layoutOf(worldGraph(null, P), 334, 528); });

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n星图数据 ${passed}/${passed} 通过`);
