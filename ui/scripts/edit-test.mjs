// 提修改 / 排顺序背后那几个算法的测试：不开浏览器，全部用编造的资料。
// 看护这几件事：提议只带改过的栏、嵌在里面的栏不丢别的内容、原文里的逗号不会被拆开、拖动换位不来回抖、图片格式认得准。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-edit-'));
const entry = '\0edit-test-entry';
const lib = (f) => JSON.stringify(path.join(root, 'src/lib', f));
const bundle = await rolldown({
  input: entry,
  platform: 'node',
  plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `export * from ${lib('editing.ts')}; export { slotAt, nextSlot, gather, moveAll } from ${lib('sortable.ts')}; export { sniff } from ${lib('photos.ts')}; export { leafChanges } from ${lib('diff.ts')}; export { pickCovers, loadCoverPicks, saveCoverPick, frameOf, fit, ZOOM_MAX, CARD } from ${lib('covers.ts')}; export { splitName, cardText } from ${lib('format.ts')}; export { projectsInOrder } from ${lib('derive.ts')};` : null) }],
  transform: { define: { __MI_UI_VERSION__: '"test"' } },
});
const file = path.join(tmp, 'edit.mjs');
await bundle.write({ file, format: 'esm' });
const { fieldsOf, proposalOf, changedFields, pendingValue, impactOf, EDITABLE, slotAt, nextSlot, sniff, leafChanges, gather, moveAll, pickCovers, loadCoverPicks, saveCoverPick, frameOf, fit, ZOOM_MAX, CARD, splitName, cardText, projectsInOrder } = await import(pathToFileURL(file).href);

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log('PASS ', name); };
const keys = (fs) => fs.map((f) => f.key);

const hero = {
  id: 'c1', owner_id: 'x', canonical_name: '甲', display_name: '甲', aliases: ['阿甲', '灯, 影'], role_label: '守灯人', base_profile: '一', personality_core: '二', appearance: null, abilities: null, hard_rules: null,
  profile_facets: { 爱好: ['旧信', '潮汐'], 小档案: { 口头禅: '再等一下', 身高: 180, 会游泳: true, source_chapters: ['内部记录'] }, record_code: 'X-1' },
};

await test('人物：别名排在显示名后面，补充设定一项项摊开，内部记录不给改', () => {
  const k = keys(fieldsOf('characters', hero));
  assert.deepEqual(k.slice(0, 4), ['display_name', 'aliases', 'role_label', 'base_profile']);
  for (const x of ['profile_facets.爱好', 'profile_facets.小档案.口头禅', 'profile_facets.小档案.身高', 'profile_facets.小档案.会游泳']) assert.ok(k.includes(x), x);
  assert.ok(!k.some((x) => /source_chapters|record_code|^id$|owner_id/.test(x)), k.join());
});
await test('没动过的栏不算改动；换行写法不同也不算', () => {
  const f = fieldsOf('characters', { ...hero, base_profile: '一\r\n二' });
  assert.equal(changedFields(f, { base_profile: '一\n二', role_label: '守灯人' }).length, 0);
});
await test('提议只带改过的栏，附上原值', () => {
  const p = proposalOf(hero, fieldsOf('characters', hero), { base_profile: '一改', role_label: '守灯人' });
  assert.deepEqual(p, { before: { base_profile: '一' }, patch: { base_profile: '一改' } });
});
await test('改嵌在里面的一项：同一块里别的内容原样带着，原卡不被动到', () => {
  const copy = structuredClone(hero);
  const p = proposalOf(hero, fieldsOf('characters', hero), { 'profile_facets.小档案.口头禅': '走吧', 'profile_facets.小档案.身高': '181', 'profile_facets.小档案.会游泳': 'false' });
  assert.deepEqual(p.patch.profile_facets, { ...hero.profile_facets, 小档案: { ...hero.profile_facets.小档案, 口头禅: '走吧', 身高: 181, 会游泳: false } });
  assert.deepEqual(p.before.profile_facets, hero.profile_facets);
  assert.deepEqual(hero, copy);
});
await test('列表：原来条目里就有逗号的，只按行分；没有的，逗号也能分', () => {
  const f = fieldsOf('characters', hero);
  assert.deepEqual(proposalOf(hero, f, { aliases: '阿甲\n灯, 影\n小灯' }).patch.aliases, ['阿甲', '灯, 影', '小灯']);
  assert.deepEqual(proposalOf(hero, f, { 'profile_facets.爱好': '旧信，潮汐, 贝壳\n' }).patch.profile_facets.爱好, ['旧信', '潮汐', '贝壳']);
});
await test('数字栏填了别的会拦下来', () => {
  assert.throws(() => proposalOf(hero, fieldsOf('characters', hero), { 'profile_facets.小档案.身高': '很高' }), /要填数字/);
  assert.throws(() => proposalOf(hero, fieldsOf('characters', hero), { 'profile_facets.小档案.身高': ' ' }), /要填数字/);
});
await test('正文放在逐字人物卡里的：改的是卡里那几栏，外层摘要不出现', () => {
  const c = { ...hero, profile_facets: { media_card: { original_fields: { identity: '卡上的身份', engine: '卡上的性格' } } } };
  const f = fieldsOf('characters', c);
  assert.ok(!keys(f).includes('base_profile') && !keys(f).includes('personality_core'));
  const p = proposalOf(c, f, { 'profile_facets.media_card.original_fields.identity': '新身份', 'profile_facets.media_card.original_fields.position': '新位置' });
  assert.deepEqual(p.patch.profile_facets.media_card.original_fields, { identity: '新身份', engine: '卡上的性格', position: '新位置' });
});
await test('表格式的内容不给当普通文字改', () => {
  assert.ok(!keys(fieldsOf('worlds', { id: 'w', name: '一', description: '{"格":[1,2]}' })).includes('description'));
});
await test('已经提过的栏能认出来', () => {
  const f = fieldsOf('characters', hero);
  const at = (k) => f.find((x) => x.key === k);
  const patch = { base_profile: '提过', profile_facets: { ...hero.profile_facets, 小档案: { ...hero.profile_facets.小档案, 口头禅: '提过' } } };
  assert.equal(pendingValue(patch, at('base_profile')), '提过');
  assert.equal(pendingValue(patch, at('profile_facets.小档案.口头禅')), '提过');
  assert.equal(pendingValue(patch, at('profile_facets.小档案.身高')), undefined);
  assert.equal(pendingValue(patch, at('role_label')), undefined);
});
await test('一次挪好几个：跟着手里那个落位，各自先后不变', () => {
  const base = ['a', 'b', 'c', 'd', 'e', 'f'];
  const picked = new Set(['a', 'c', 'f']);
  // 把 c 拖到 e 后面：a、c、f 一起过去，还是 a 在 c 前面
  assert.deepEqual(gather(['a', 'b', 'd', 'e', 'c', 'f'], 'c', picked, base), ['b', 'd', 'e', 'a', 'c', 'f']);
  // 拖着没选中的那个，就只动它自己
  assert.deepEqual(gather(['b', 'a', 'c', 'd', 'e', 'f'], 'b', picked, base), ['b', 'a', 'c', 'd', 'e', 'f']);
  assert.deepEqual(moveAll(base, picked, 'top'), ['a', 'c', 'f', 'b', 'd', 'e']);
  assert.deepEqual(moveAll(base, picked, 'end'), ['b', 'd', 'e', 'a', 'c', 'f']);
});
await test('封面：指定的优先，不然挑正脸；武器图、细节图轮不到', () => {
  const img = (id, angle, extra = {}) => ({ id, character_id: 'c1', angle, is_primary: true, world_id: null, created_at: '2026-01-0' + id.slice(1), ...extra });
  const rows = [img('i1', '全身'), img('i2', '正脸'), img('i3', '正脸'), img('i4', '其他'), img('i5', '细节'), img('i6', '正脸', { world_id: 'w1' }), img('i7', '正脸', { archived: true })];
  assert.equal(pickCovers(rows, {}).get('c1'), 'i3');
  assert.equal(pickCovers(rows, { c1: { id: 'i1' } }).get('c1'), 'i1');
  assert.equal(pickCovers(rows, { c1: { id: '早就没有的' } }).get('c1'), 'i3');
});
await test('封面：老版本只记了哪张图的，照样认；坏掉的当没有；能交还给自动挑', () => {
  const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  box.set('mi12_u_covers', JSON.stringify({ a: 'i1', b: { id: 'i2', x: 0.4, y: 0.3, z: 2, a: 0.7 }, c: 5, d: { x: 1 } }));
  assert.deepEqual(loadCoverPicks('u'), { a: { id: 'i1' }, b: { id: 'i2', x: 0.4, y: 0.3, z: 2, a: 0.7 } });
  assert.equal(saveCoverPick('u', 'a', null), true);
  assert.deepEqual(Object.keys(loadCoverPicks('u')), ['b']);
  assert.equal(frameOf({ id: 'i1' }), null);
  assert.equal(frameOf({ x: 9, y: -1, z: 99, a: 1 }).z, ZOOM_MAX);
  box.set('mi12_u_covers', '{坏的'); assert.deepEqual(loadCoverPicks('u'), {});
  delete globalThis.localStorage;
});
await test('封面取景：横图竖图、放大多少，每种框里都看得到要紧的那一点，也不会露白边', () => {
  for (const a of [0.45, 0.68, 1, 1.78]) for (const z of [1, 1.6, 4]) for (const x of [0.1, 0.5, 0.92]) for (const y of [0.08, 0.35, 0.9]) for (const b of [CARD, 0.75, 1, 1.42]) {
    const p = fit({ x, y, z, a }, b), k = Math.max(b / a, 1) * p.z, left = (b - a * k) * p.x, top = (1 - k) * p.y, fx = left + x * a * k, fy = top + y * k;
    const tag = JSON.stringify({ a, z, x, y, b });
    assert.ok(p.z >= 1 - 1e-9 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, '露白边 ' + tag);
    assert.ok(fx > -1e-9 && fx < b + 1e-9 && fy > -1e-9 && fy < 1 + 1e-9, '看不到了 ' + tag);
  }
});
await test('卡片上的名字和摘要', () => {
  assert.deepEqual(splitName('奥托·白 / Otto Whitely'), ['奥托·白', 'Otto Whitely']);
  assert.deepEqual(splitName('A/B 小队'), ['A/B 小队', '']);
  assert.equal(cardText('[S] 24岁。\n\n[A/B] 左手有伤。[重要] 别动'), '24岁。 左手有伤。[重要] 别动');
});
await test('人物页的项目先后：没单独排过就跟着书房', () => {
  const pref = (scope_key, ids) => ids.map((item_id, position) => ({ scope_type: 'projects', scope_key, item_id, position }));
  const projects = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
  const ids = (sortPrefs, key) => projectsInOrder({ projects, sortPrefs }, key).map((p) => p.id).join('');
  assert.equal(ids(pref('home', ['c', 'a', 'b']), 'people'), 'cab');
  assert.equal(ids([...pref('home', ['c', 'a', 'b']), ...pref('people', ['b'])], 'people'), 'bca');
});
await test('核对时只列一大块资料里真的变了的几项', () => {
  const b = structuredClone(hero.profile_facets);
  b.小档案.口头禅 = '走吧';
  b.新的 = '加上的';
  assert.deepEqual(leafChanges(hero.profile_facets, b), [{ path: ['小档案', '口头禅'], before: '再等一下', after: '走吧' }, { path: ['新的'], before: undefined, after: '加上的' }]);
  assert.deepEqual(leafChanges(b, structuredClone(b)), []);
});
await test('每一类能改的卡都有联动核对的说明', () => { for (const t of Object.keys(EDITABLE)) assert.ok(impactOf(t).length > 1, t); });

/* 两列的卡片墙，高度不一样 */
const grid = (hs) => { const out = []; let t = 0; for (let i = 0; i < hs.length; i += 2) { const h = Math.max(hs[i], hs[i + 1] || 0); out.push({ l: 0, t, w: 100, h }, ...(i + 1 < hs.length ? [{ l: 110, t, w: 100, h }] : [])); t += h + 10; } return out; };
await test('拖动：同一行过了中线才换，换完不会又换回来', () => {
  const s = grid([100, 100, 100, 100]);
  assert.equal(slotAt(s, 0, 140, 50), 0);
  assert.equal(slotAt(s, 0, 165, 50), 1);
  assert.equal(slotAt(s, 1, 165, 50), 1);
  assert.equal(slotAt(s, 1, 40, 50), 0);
});
await test('拖动：手指停着不动时位置一定会稳下来（随便什么高度的卡片都不来回抖）', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 400; n++) {
    const oneCol = n % 2 === 0, ids = Array.from({ length: 9 }, (_, i) => i), h = ids.map(() => 60 + Math.floor(rnd() * 200));
    const lay = (order) => { if (!oneCol) return grid(order.map((i) => h[i])); let t = 0; return order.map((i) => { const s = { l: 0, t, w: 210, h: h[i] }; t += h[i] + 10; return s; }); };
    let order = ids.slice();
    const held = Math.floor(rnd() * 9), x = rnd() * 210, y = rnd() * 1400, seen = [];
    let trail = null;
    for (let k = 0; k < 14; k++) {
      const from = order.indexOf(held), r = nextSlot(lay(order), from, x + rnd() * 6 - 3, y + rnd() * 6 - 3, trail), to = r.to;
      trail = r.trail;
      if (to === from) break;
      order.splice(to, 0, order.splice(from, 1)[0]);
      seen.push(to);
    }
    assert.ok(seen.length < 10, `一直在换：${seen.join()}（${oneCol ? '单列' : '两列'}，第 ${n} 组）`);
  }
});

await test('图片按内容认格式，不信后缀', async () => {
  const b = (...x) => new Blob([new Uint8Array([...x, ...Array(20).fill(0)])]);
  const t = (s) => [...s].map((c) => c.charCodeAt(0));
  assert.equal((await sniff(b(0xff, 0xd8, 0xff, 0xe0))).ext, 'jpg');
  assert.equal((await sniff(b(0x89, ...t('PNG')))).ext, 'png');
  assert.equal((await sniff(b(...t('RIFF'), 1, 2, 3, 4, ...t('WEBP')))).ext, 'webp');
  assert.equal((await sniff(b(...t('GIF89a')))).ext, 'gif');
  assert.equal(await sniff(b(0, 0, 0, 24, ...t('ftypheic'))), 'heic');
  assert.equal(await sniff(b(...t('<html>'))), null);
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n提修改 / 排顺序的算法：${passed}/${passed} 通过`);
