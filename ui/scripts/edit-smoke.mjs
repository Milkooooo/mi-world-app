// 往云端写东西的那几样：提修改 / 撤回、长按拖动排序、参考图。手机尺寸 + 真触摸事件跑一遍。
// 云端是内存里的假数据，会像真的一样记住写进去的东西；不碰真实账号和档案。
// 用法：npm run build && node scripts/edit-smoke.mjs [edit|sort|group|photo]   （不写就一起跑；SHOT_DIR=目录 可以顺便存截图）
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

// 几段互不相干，各开一个浏览器同时跑
const PART = process.argv[2];
if (!PART) {
  const runs = await Promise.all(['edit', 'sort', 'group', 'photo'].map((part) => new Promise((ok) => {
    let out = '';
    const c = spawn(process.execPath, [new URL(import.meta.url).pathname, part], { env: process.env });
    c.stdout.on('data', (x) => { out += x; });
    c.stderr.on('data', (x) => { out += x; });
    c.on('close', (code) => ok({ code, out }));
  })));
  for (const r of runs) process.stdout.write(r.out);
  process.exit(runs.some((r) => r.code) ? 1 : 0);
}

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(new URL(import.meta.url).pathname);
const www = path.resolve(here, '..', '..', 'www');
const bundlePath = path.resolve(here, '..', 'dist', 'bundle.json');
const SB = 'https://wkcdgzdqidzsnudvqcdu.supabase.co';
const SHOT = process.env.SHOT_DIR;

/* ---------- 假云端 ---------- */
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'tester@example.com', user_metadata: { display_name: '测试员' } };
const chars = Array.from({ length: 16 }, (_, i) => ({
  id: 'c' + String(i + 1).padStart(2, '0'), project_id: 'p1', canonical_name: '角色' + String(i + 1).padStart(2, '0'), display_name: '角色' + String(i + 1).padStart(2, '0'), aliases: i ? [] : ['阿一', '守灯的'], role_label: '身份 ' + (i + 1),
  base_profile: i ? '测试资料。' : '在灯塔值夜的人，左手有一道旧伤，说话很轻。\n第二段：喜欢把旧信按潮汐排好。', personality_core: '安静', appearance: '灰眼睛', abilities: null, hard_rules: null, status: null, profile_facets: i ? {} : { 小档案: { 口头禅: '再等一下' } },
}));
// 另一个项目里的几个人：两拨，用来试“一键选中一伙”和“整个项目一起挪”
const others = ['北山学院·一年级', '港口巡逻队队长', '北山学院·二年级', '港口巡逻队·夜班', '北山学院·三年级', '港口巡逻队·见习'].map((role_label, i) => ({ ...chars[1], id: 'd' + (i + 1), project_id: 'p2', canonical_name: '客人' + (i + 1), display_name: i ? '客人' + (i + 1) : '艾伦·阮 / Alan Nguyen Something', role_label }));
const DB = {
  projects: ['p1', 'p2', 'p3'].map((id, i) => ({ id, code: id, name: ['星海旅人', '雾港茶馆', '长夜列车'][i], short_name: null, description: '测试简介', current_checkpoint: null })),
  worlds: [1, 2, 3].map((i) => ({ id: 'w' + i, project_id: 'p1', name: '世界线 ' + i, world_kind: '独立IF', description: '说明 ' + i, status: 'active' })),
  timeline_events: [1, 2, 3, 4, 5].map((i) => ({ id: 'e' + i, project_id: 'p1', world_id: 'w1', title: '节点 ' + i, story_order: i, summary: '节点 ' + i + ' 的摘要' })),
  characters: [...chars, ...others],
  relationships: [1, 2, 3].map((i) => ({ id: 'r' + i, project_id: 'p1', world_id: 'w1', name: '关系 ' + i, relation_kind: 'cp', current_stage: '试探', member_names: [] })),
  character_reference_images: [], character_reference_previews: [], ui_sort_preferences: [], change_log: [], change_sets: [], change_items: [],
};
const VIEWS = {
  v_character_reference_index: () => DB.character_reference_images.filter((r) => !r.archived),
  v_pending_user_edits: () => DB.change_sets.filter((s) => s.status === '待核对').map((s) => { const i = DB.change_items.find((x) => x.change_set_id === s.id); return { change_set_id: s.id, change_item_id: i.id, created_at: s.created_at, summary: s.summary, action_label: '修改', reason: i.reason, target_table: i.target_table, target_id: i.target_id, payload: i.payload, change_set_status: s.status }; }),
  app_meta: () => [{ id: 1, current_revision: revision }],
};
let revision = 10;
let network = 'online';
let calls = [];
const bodies = [];
const objects = new Map();
const dropped = new Set();
const fail = { rpcOnce: '', reply: '', upload: 0, insert: 0 };
let slowUpload = 0;
const audit = (table, row, was) => { revision++; DB.change_log.unshift({ id: 'cl' + revision, revision, table_name: table, row_id: row.id, action_label: was ? '修改' : '新增', summary: table, created_at: new Date().toISOString() }); };

const results = [];
const check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, ok ? '' : String(extra)]); };
const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
const matches = (rows, params) => {
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k)) continue;
    const val = v.replace(/^[a-z]+\./, '');
    if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === val);
    else if (v.startsWith('gt.')) rows = rows.filter((r) => Number(r[k]) > Number(val));
    else if (v === 'is.null') rows = rows.filter((r) => r[k] == null);
    else if (v.startsWith('in.(')) { const set = new Set(v.slice(4, -1).split(',')); rows = rows.filter((r) => set.has(String(r[k]))); }
  }
  return rows;
};
function rpc(r, name, b) {
  bodies.push([name, b]);
  if (name === 'submit_card_edit_v2') {
    const old = DB.change_sets.find((s) => s.request_id === b.p_request_id);
    const same = JSON.stringify([b.p_proposed_patch, b.p_user_note]);
    if (old && old.same !== same) return json(r, 400, { message: '同一次保存的内容发生变化，请重新保存' });
    if (!old) {
      const id = 's' + (DB.change_sets.length + 1);
      DB.change_sets.push({ id, request_id: b.p_request_id, same, status: '待核对', summary: b.p_card_label, created_at: new Date().toISOString() });
      DB.change_items.push({ id: 'i' + id, change_set_id: id, status: '待核对', reason: b.p_user_note || null, target_table: b.p_target_table, target_id: b.p_target_id, payload: { before: b.p_before_snapshot, patch: b.p_proposed_patch, user_note: b.p_user_note } });
    }
    if (fail.reply) { fail.reply = ''; return r.abort('connectionreset'); } // 云端存上了，回信丢了
    return json(r, 200, { ok: true, deduplicated: !!old, snapshot_stale: false });
  }
  if (name === 'save_ui_sort_preferences') {
    if (fail.rpcOnce) { fail.rpcOnce = ''; return json(r, 500, { message: '云端忙' }); }
    DB.ui_sort_preferences = DB.ui_sort_preferences.filter((x) => x.scope_type !== b.p_scope_type || x.scope_key !== b.p_scope_key);
    b.p_item_ids.forEach((item_id, position) => DB.ui_sort_preferences.push({ owner_id: USER.id, scope_type: b.p_scope_type, scope_key: b.p_scope_key, item_id, position }));
    return json(r, 200, { ok: true });
  }
  return json(r, 404, { message: '没有这个函数' });
}

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, isMobile: true, hasTouch: true, locale: 'zh-CN' });
await ctx.route('**/*', async (r) => {
  const req = r.request(), u = new URL(req.url()), method = req.method();
  if (u.hostname === 'app.local') {
    if (u.pathname === '/builtin/bundle.json') return r.fulfill({ path: bundlePath, contentType: 'application/json' });
    const f = path.join(www, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  }
  if (u.origin !== SB) return r.abort();
  if (method === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: '' });
  if (u.pathname.startsWith('/functions/')) return json(r, 404, {});
  if (network === 'offline') return r.abort('internetdisconnected');
  if (u.pathname.startsWith('/auth/')) return json(r, 200, { access_token: 'test-access', refresh_token: 'test-refresh', user: USER });
  if (u.pathname.startsWith('/rest/v1/')) {
    const table = u.pathname.slice('/rest/v1/'.length);
    calls.push(method + ' ' + table);
    if (table.startsWith('rpc/')) return rpc(r, table.slice(4), req.postDataJSON());
    const rows = VIEWS[table] ? VIEWS[table]() : DB[table] || [];
    if (method === 'GET') {
      const out = matches(rows, u.searchParams), offset = Number(u.searchParams.get('offset') || 0);
      return json(r, 200, out.slice(offset, offset + Number(u.searchParams.get('limit') || 1000)));
    }
    if (method === 'POST') {
      const b = req.postDataJSON();
      if (table === 'character_reference_images' && fail.insert) { fail.insert--; return json(r, 400, { message: '登记失败' }); }
      const key = table === 'character_reference_previews' ? 'image_id' : 'id';
      if (DB[table].some((x) => x[key] === b[key])) return json(r, 201, []);
      const row = { archived: false, created_at: new Date().toISOString(), ...b };
      DB[table].push(row);
      if (table === 'character_reference_images') audit(table, row);
      return json(r, 201, [row]);
    }
    const hit = matches(DB[table], u.searchParams);
    if (method === 'PATCH') { for (const x of hit) { Object.assign(x, req.postDataJSON()); if (table === 'character_reference_images') audit(table, x, true); } return json(r, 200, hit); }
    if (method === 'DELETE') { DB[table] = DB[table].filter((x) => !hit.includes(x)); return json(r, 200, hit); }
  }
  if (u.pathname.startsWith('/storage/v1/object/')) {
    const p = decodeURIComponent(u.pathname.slice('/storage/v1/object/'.length));
    if (p.startsWith('sign/')) return method === 'POST' ? json(r, 200, { signedURL: u.pathname.slice('/storage/v1'.length) + '?token=t' }) : r.fulfill({ status: 200, contentType: objects.get(p.slice(5))?.type || 'image/png', body: objects.get(p.slice(5))?.body || PNG });
    if (method === 'DELETE') { for (const x of req.postDataJSON().prefixes) objects.delete(p + '/' + x); return json(r, 200, []); }
    if (slowUpload) await new Promise((ok) => setTimeout(ok, slowUpload));
    if (dropped.has(req)) return; // 传到一半断开的，云端收不全就不会留下
    if (fail.upload) { fail.upload--; return r.abort('connectionreset'); }
    if (objects.has(p)) return json(r, 400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
    objects.set(p, { type: req.headers()['content-type'], body: req.postDataBuffer() });
    return json(r, 200, { Key: p });
  }
  return json(r, 404, {});
});
await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => false, Plugins: {} }; });

const page = await ctx.newPage();
page.setDefaultTimeout(6000);
const errors = [];
page.on('requestfailed', (q) => dropped.add(q));
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
const settle = (ms) => page.waitForTimeout(ms);
const shot = (name) => (SHOT ? page.screenshot({ path: path.join(SHOT, name + '.png') }) : null);
const until = (f, arg, ms = 5000) => page.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false);
const texts = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim()), sel);
const toast = (re) => until((s) => new RegExp(s).test(document.querySelector('.toast .toast-in')?.textContent || ''), re.source);
const back = () => page.evaluate(() => window.__MI_SHELL__.back());
const dialogs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').length);

/* 真触摸：按住、拖动、松手 */
const cdp = await ctx.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function drag(from, to, { hold = 480, steps = 14, stay = 60, drop = true } = {}) {
  await touch('touchStart', from.x, from.y);
  await settle(hold);
  for (let i = 1; i <= steps; i++) { await touch('touchMove', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps); await settle(16); }
  await settle(stay);
  if (drop) { await touch('touchEnd'); await settle(320); }
}
const center = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, t: r.top, b: r.bottom }; }, sel);
const order = (sel, key) => page.evaluate(([s, k]) => [...document.querySelectorAll(s)].map((e) => e.dataset[k]), [sel, key]);

await page.goto('http://app.local/index.html');
await page.waitForSelector('#authPage input[type=email]');
await page.fill('#authPage input[type=email]', USER.email);
await page.fill('#authPage input[type=password]', 'x');
await page.click('#authPage button[type=submit]');
await until(() => /完整同步|已是最新/.test(document.querySelector('.top .sub')?.textContent || ''), null, 9000);

const PARTS = {
/* ---------- 1 提修改 ---------- */
async edit() {
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('#peoplePage select', 'p1');
await until(() => document.querySelectorAll('.page.active .identity-card').length === 16);
await page.click('.page.active [data-char="c01"]');
await page.waitForSelector('dialog.record[open] .edit-card');
await settle(400);
await shot('m4-1-record');
await page.click('dialog.record[open] .edit-card');
await page.waitForSelector('dialog.editor[open] .ed-field.open textarea');
check('铅笔打开修改面板，先展开基础资料', (await page.getAttribute('.ed-field.open', 'data-field')) === 'base_profile', await page.getAttribute('.ed-field.open', 'data-field'));
check('面板列出人物能改的栏', (await texts('.ed-head b')).join('、').startsWith('显示名、别名、身份定位、基础资料、性格核心、外貌、能力、硬性规则'), (await texts('.ed-head b')).join('、'));
await page.click('.editor button[type=submit]');
check('没改动时不会往云端存', /还没改动/.test((await texts('.editor .ed-foot .small'))[0]) && !bodies.length, (await texts('.editor .ed-foot .small'))[0]);
const area = '.ed-field[data-field="base_profile"] textarea';
const BASE = chars[0].base_profile;
await page.fill(area, BASE.replace('左手有一道旧伤', '右手有一道旧伤'));
await until(() => document.querySelector('.ed-diff ins'));
check('当场标出改了哪几个字', (await texts('.ed-diff del')).join() === '左' && (await texts('.ed-diff ins')).join() === '右', JSON.stringify([await texts('.ed-diff del'), await texts('.ed-diff ins')]));
await settle(500);
await shot('m4-2-editor');
const draftKey = `mi12_${USER.id}_draft_characters_c01`;
check('边写边留草稿（和旧界面同一个位置）', await page.evaluate((k) => /右手/.test(JSON.parse(localStorage.getItem(k) || '{}').values?.base_profile || ''), draftKey));
await back();
await until(() => !document.querySelector('dialog.editor[open]'));
check('返回键只关修改面板，人物卡还在', (await dialogs()) === 1);
await page.click('dialog.record[open] .edit-card');
await page.waitForSelector('dialog.editor[open] textarea');
check('再打开，没写完的还在', /右手/.test(await page.inputValue(area)) && /上次没写完/.test((await texts('.ed-intro'))[0]), (await texts('.ed-intro'))[0]);

await page.click('.ed-field[data-field="aliases"] .ed-head');
await page.fill('.ed-field[data-field="aliases"] textarea', '阿一\n守灯的\n小潮');
await page.click('.ed-field[data-field="profile_facets.小档案.口头禅"] .ed-head');
await page.fill('.ed-field[data-field="profile_facets.小档案.口头禅"] textarea, .ed-field[data-field="profile_facets.小档案.口头禅"] input', '再等一会儿');
await page.fill('.ed-note textarea', '核对一下旧伤在哪只手');
network = 'offline';
await page.click('.editor button[type=submit]');
await until(() => document.querySelector('.ed-err'));
check('断网没存上：说清楚，面板和字都还在', /网络断了.*草稿/.test((await texts('.ed-err'))[0]) && /右手/.test(await page.inputValue(area)), (await texts('.ed-err'))[0]);
await shot('m4-3-offline');
network = 'online';
fail.reply = 'lost';
await page.click('.editor button[type=submit]');
await until(() => !document.querySelector('.editor button[type=submit]')?.disabled);
await page.click('.editor button[type=submit]');
check('连上网再点就存好了', await toast(/存好了/));
await shot('m4-4-saved');
await until(() => !document.querySelector('dialog.editor[open]'));
check('回信丢了再点一次，云端也只有一份', DB.change_sets.length === 1, DB.change_sets.length);
const sent = bodies.filter(([n]) => n === 'submit_card_edit_v2').pop()[1];
check('只带改过的栏，附上改前的原值', Object.keys(sent.p_proposed_patch).sort().join() === 'aliases,base_profile,profile_facets' && sent.p_before_snapshot.base_profile === BASE && sent.p_proposed_patch.aliases.length === 3 && sent.p_proposed_patch.profile_facets.小档案.口头禅 === '再等一会儿', JSON.stringify(sent).slice(0, 400));
check('总库里的原文没被动过', DB.characters[0].base_profile === BASE);
check('存好以后草稿清掉', await page.evaluate((k) => localStorage.getItem(k) === null, draftKey));
check('人物卡上写着“还在等核对”', /提过 1 份修改/.test((await texts('.waiting-note'))[0] || ''), (await texts('.waiting-note'))[0]);
await page.click('dialog.record[open] dt:has-text("外貌") .pencil');
await page.waitForSelector('dialog.editor[open]');
await settle(100);
check('栏目旁的铅笔直接打开那一栏', (await page.getAttribute('.ed-field.open', 'data-field')) === 'appearance', await page.getAttribute('.ed-field.open', 'data-field'));
await page.click('.ed-field[data-field="base_profile"] .ed-head');
check('提过还没核对的那一栏会提醒，可以接着那版写', /等核对/.test((await texts('.ed-field[data-field="base_profile"]'))[0]) && !!(await page.$('.ed-wait .textbtn')));
await page.click('.ed-wait .textbtn');
check('接着那版写：把上次提的内容带进来', /右手/.test(await page.inputValue(area)));
await page.click('.ed-diff-top .textbtn');
check('还原这一栏', (await page.inputValue(area)) === BASE);
await back();
await until(() => !document.querySelector('dialog.editor[open]'));

/* 撤回 */
await page.click('.waiting-note');
await until(() => document.querySelector('.page.active .review-card'));
await settle(500);
check('点提示去到待核对修改', (await dialogs()) === 0 && (await texts('.page.active .review-card')).length === 1);
check('核对时只列改了的那几项', (await texts('.review-card .diff-leaf h5')).join() === '小档案 · 口头禅', (await texts('.review-card .diff-leaf h5')).join());
await page.click('.review-card button:has-text("撤回")');
await shot('m4-5-withdraw');
await page.click('.review-card .ask .danger');
check('撤回后不再等核对', (await toast(/撤回了/)) && (await until(() => !document.querySelector('.page.active .review-card'))) && DB.change_sets[0].status === '已撤回' && DB.change_items[0].status === '已撤回', JSON.stringify(DB.change_sets[0]));

},

/* ---------- 2 长按拖动 ---------- */
async sort() {
await page.click('.bottom .nav[data-go="peoplePage"]');
await until(() => document.querySelectorAll('.page.active .identity-card').length === 22);
await page.selectOption('.page.active select', 'p1');
await settle(500);
const IDS = () => order('.page.active .identity-card', 'char');
const before = await IDS();
const a1 = await center('.page.active [data-char="c01"]'), a4 = await center('.page.active [data-char="c04"]');
await drag(a1, { x: a4.x + 20, y: a4.y + 30 }, { drop: false });
await shot('m4-6-dragging');
check('长按后卡片浮起来，原位留出空格', (await page.$$('.sort-ghost')).length === 1 && (await page.$$('.sort-hole')).length === 1);
await touch('touchEnd');
await settle(400);
const after = await IDS();
check('拖到后面，其余的往前让', after.slice(0, 4).join() === 'c02,c03,c04,c01' && after.length === before.length, after.slice(0, 6).join());
const sortCall = bodies.filter(([n]) => n === 'save_ui_sort_preferences').pop()?.[1];
check('存的是完整顺序', sortCall?.p_scope_type === 'characters' && sortCall.p_scope_key === 'p1' && sortCall.p_item_ids.length === 16 && sortCall.p_item_ids.slice(0, 4).join() === 'c02,c03,c04,c01', JSON.stringify(sortCall));
check('松手不会误点开卡片，替身也收走了', (await dialogs()) === 0 && !(await page.$('.sort-ghost')) && !(await page.$('.sort-hole')));

// 快速滑动仍然是翻页，不是拖卡片
const top0 = await page.evaluate(() => document.querySelector('.page.active').scrollTop);
await drag({ x: 190, y: 640 }, { x: 190, y: 300 }, { hold: 20, steps: 10 });
await settle(500);
check('按下就滑是翻页，不会拖动卡片', (await page.evaluate(() => document.querySelector('.page.active').scrollTop)) > top0 + 100 && (await IDS()).join() === after.join());
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; });
await settle(200);

// 拖到底边自动往下滚
const b2 = await center('.page.active [data-char="c02"]');
await drag(b2, { x: b2.x, y: 800 }, { stay: 900 });
const far = (await IDS()).indexOf('c02');
check('拖到底边会自动往下滚，能放到更后面', far >= 5, far);

// 存失败：放回原样
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; });
await settle(200);
const kept = await IDS();
fail.rpcOnce = 'busy';
await drag(await center(`.page.active [data-char="${kept[0]}"]`), await center(`.page.active [data-char="${kept[2]}"]`).then((c) => ({ x: c.x + 30, y: c.y + 40 })));
check('没存上就放回原样并说一声', (await toast(/顺序没存上/)) && (await until((s) => [...document.querySelectorAll('.page.active .identity-card')].map((e) => e.dataset.char).join() === s, kept.join())), (await IDS()).join());

// 点一下照样打开
await page.click(`.page.active [data-char="${kept[0]}"]`);
check('轻点还是打开人物卡', await until(() => document.querySelector('dialog.record[open]')));
await back();
await until(() => !document.querySelector('dialog[open]'));

/* 整理面板 */
await page.click('.page.active .sort-open');
await page.waitForSelector('dialog.sort-sheet[open] .sort-row');
await settle(450);
await shot('m4-7-sheet');
const SID = () => order('.sort-sheet .sort-row', 'id');
const s0 = await SID();
const h = await center(`.sort-row[data-id="${s0[0]}"] .sort-handle`), h3 = await center(`.sort-row[data-id="${s0[2]}"]`);
await drag(h, { x: h.x, y: h3.y + 14 }, { hold: 0 });
check('整理面板：按住 ☰ 直接拖', (await SID()).slice(0, 3).join() === [s0[1], s0[2], s0[0]].join(), (await SID()).slice(0, 4).join());
await page.click(`.sort-row[data-id="${s0[5]}"] .textbtn`);
check('整理面板：置顶', await until((id) => document.querySelector('.sort-row')?.dataset.id === id, s0[5]));
await page.click('.sheet-foot button:has-text("恢复默认顺序")');
check('恢复默认顺序：云端那份也清掉', (await until(() => document.querySelector('.sort-row')?.dataset.id === 'c01')) && (await until(() => document.querySelector('.sheet-foot button')?.disabled)) && !DB.ui_sort_preferences.some((x) => x.scope_type === 'characters'));
await page.click('.sheet-foot .primary');
await until(() => !document.querySelector('dialog[open]'));
check('外面的人物墙也跟着恢复', (await IDS())[0] === 'c01', (await IDS()).slice(0, 3).join());
await page.fill('.page.active .filters input', '角色0');
await settle(200);
check('筛选的时候不让排（不然排的是哪份说不清）', !(await page.$('.page.active .sort-open')) && !(await page.$('.page.active .identity-grid.sortable')));
await page.fill('.page.active .filters input', '');

// 书房的项目卡、时间线
await page.click('.bottom .nav[data-go="homePage"]');
await until(() => document.querySelector('.page.active')?.id === 'homePage');
await page.evaluate(() => document.querySelector('.page.active .project-card').scrollIntoView({ block: 'center' }));
await settle(900);
const cards = await page.evaluate(() => [...document.querySelectorAll('.page.active .project-card')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, n: e.querySelector('.title').textContent }; }));
await drag(cards[0], { x: cards[1].x + 20, y: cards[1].y + 6 });
const names = await texts('.page.active .project-card .title');
check('书房的项目卡也能拖', names[0] === cards[1].n && names[1] === cards[0].n && DB.ui_sort_preferences.filter((x) => x.scope_type === 'projects' && x.scope_key === 'home').length === 3, names.join());
await page.click('.bottom .nav[data-go="timelinePage"]');
await until(() => document.querySelectorAll('.page.active .event-card').length === 5);
await page.evaluate(() => document.querySelector('.page.active .lane').scrollIntoView({ block: 'start' }));
await page.evaluate(() => { document.querySelector('.page.active').scrollTop -= 90; });
await settle(500);
const e1 = await center('.page.active [data-event="e1"]'), e2 = await center('.page.active [data-event="e2"]');
await drag(e1, { x: e2.x, y: e2.y + 20 });
check('时间线节点能拖，剧情顺序号不动', (await order('.page.active .event-card', 'event')).slice(0, 2).join() === 'e2,e1' && DB.timeline_events[0].story_order === 1, (await order('.page.active .event-card', 'event')).join());
await shot('m4-8-lane');

},

/* ---------- 3 看全部人物：分段、整个项目一起挪、多选、小卡牌 ---------- */
async group() {
await page.click('.bottom .nav[data-go="peoplePage"]');
await until(() => document.querySelectorAll('.page.active .identity-card').length === 22);
await settle(400);
const GROUPS = () => order('.page.active .pgroup', 'group');
const IN = (g) => order(`.page.active [data-group="${g}"] .identity-card`, 'char');
const lastOrder = () => bodies.filter(([n]) => n === 'save_ui_sort_preferences').pop()?.[1] || {};
const g1 = await GROUPS();
check('全部人物按项目分段', g1.length === 2, g1.join());
const wide = await page.evaluate(() => { const c = document.querySelector('[data-char="d1"]'), h = c.querySelector('h3'); return { over: c.scrollWidth - c.clientWidth, name: h.textContent, also: c.querySelector('.ic-also')?.textContent, h: c.offsetHeight }; });
check('中英文长名字分两行，不撑破卡片', wide.over <= 0 && wide.name === '艾伦·阮' && wide.also === 'Alan Nguyen Something' && wide.h <= 112, JSON.stringify(wide));
await page.evaluate(() => { const p = document.querySelector('.page.active'); p.scrollTop += document.querySelector('[data-group="p1"]').getBoundingClientRect().top - 150; });
await settle(250);
await drag(await center('.page.active [data-char="c01"]'), await center('.page.active [data-char="c03"]').then((c) => ({ x: c.x, y: c.y + 20 })), { drop: false });
check('在全部里长按：浮起来，不会选中文字', (await page.$$('.sort-ghost')).length === 1 && (await page.evaluate(() => getSelection().toString())) === '');
await touch('touchEnd');
await settle(400);
check('在全部里拖，存的是那个项目自己的顺序', (await IN('p1')).slice(0, 3).join() === 'c02,c03,c01' && lastOrder().p_scope_key === 'p1' && lastOrder().p_scope_type === 'characters' && lastOrder().p_item_ids.length === 16, JSON.stringify(lastOrder()));
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; });
await page.click('.page.active .sortbar .sort-open');
await page.waitForSelector('dialog.sort-sheet[open] .sort-row');
await settle(420);
await page.click(`.sort-row[data-id="${g1[1]}"] .textbtn`);
await until((id) => document.querySelector('.sort-row')?.dataset.id === id, g1[1]);
await page.click('.sheet-foot .primary');
await until(() => !document.querySelector('dialog[open]'));
check('整个项目的人一次挪到最前面，不动书房', (await GROUPS()).join() === [g1[1], g1[0]].join() && DB.ui_sort_preferences.filter((x) => x.scope_type === 'projects').every((x) => x.scope_key === 'people'), (await GROUPS()).join());
/* 多选：一键选中一伙、拖一个带一串 */
await page.click('.page.active [data-group="p2"] .sort-open');
await page.waitForSelector('dialog.sort-sheet[open] .bunches');
await settle(420);
const ROWS = () => order('.sort-sheet[open] .sort-row', 'id');
await page.click('.bunches .chip:has-text("港口巡逻队")');
check('一键选中一伙人', (await order('.sort-sheet[open] .sort-row.picked', 'id')).sort().join() === 'd2,d4,d6', (await texts('.bunches')).join());
await settle(350);
await shot('m5-1-picked');
await page.click('.sheet-foot .primary');
check('一起排到最前，各自先后不变', await until(() => [...document.querySelectorAll('.sort-sheet[open] .sort-row')].slice(0, 3).map((e) => e.dataset.id).join() === 'd2,d4,d6'), (await ROWS()).join());
await settle(400);
const r0 = await ROWS();
for (const i of [0, 2]) await page.click(`.sort-row[data-id="${r0[i]}"] .sort-name`);
const g0 = await center(`.sort-row[data-id="${r0[0]}"] .sort-handle`), g4 = await center(`.sort-row[data-id="${r0[4]}"]`);
await drag(g0, { x: g0.x, y: g4.y + 12 }, { hold: 0, drop: false });
check('拖着选中的一个，角上写着共几个', (await page.evaluate(() => document.querySelector('.sort-ghost')?.dataset.badge)) === '共 2 个');
await touch('touchEnd');
await settle(500);
check('放下以后，选中的都跟过来', (await ROWS()).join() === [r0[1], r0[3], r0[4], r0[0], r0[2], r0[5]].join(), (await ROWS()).join());
await page.click('.sheet-foot .foot-clear');
await page.click('.sheet-foot .primary');
await until(() => !document.querySelector('dialog[open]'));
/* 收起一段、换小卡牌，下次打开还记得 */
await page.click('.page.active [data-group="p2"] .pgroup-fold');
check('点项目名收起这一段', (await IN('p2')).length === 0 && (await IN('p1')).length > 0);
await page.click('[data-view="tile"]');
await settle(350);
const tile = await page.evaluate(() => { const [a, , c] = document.querySelectorAll('.page.active .identity-card.tile'); return { row: a.offsetTop === c.offsetTop, w: a.offsetWidth }; });
check('小卡牌一排三张', tile.row && tile.w < 135, JSON.stringify(tile));
await shot('m5-2-tile');
await page.reload();
await page.waitForSelector('.bottom .nav[data-go="peoplePage"]');
await page.click('.bottom .nav[data-go="peoplePage"]');
await until(() => document.querySelectorAll('.page.active .identity-card.tile').length === 16);
check('重新打开还是小卡牌、那一段还收着', (await IN('p2')).length === 0 && (await IN('p1')).length === 16);
await settle(500);
const was0 = await IN('p1'), t0 = await center(`.page.active [data-char="${was0[0]}"]`), t4 = await center(`.page.active [data-char="${was0[4]}"]`);
await drag(t0, { x: t4.x + 10, y: t4.y + 10 });
check('小卡牌也能长按拖', (await IN('p1'))[4] === was0[0], (await IN('p1')).slice(0, 6).join());

},

/* ---------- 4 参考图 ---------- */
async photo() {
const jpg = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const g = c.getContext('2d'); const d = g.createLinearGradient(0, 0, 900, 1200); d.addColorStop(0, '#6a5acd'); d.addColorStop(1, '#f0c27b'); g.fillStyle = d; g.fillRect(0, 0, 900, 1200); g.fillStyle = '#fff8'; g.beginPath(); g.arc(450, 480, 190, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.8).split(',')[1]; });
const JPG = Buffer.from(jpg, 'base64');
const file = (name, buffer = JPG, mimeType = 'image/jpeg') => ({ name, mimeType, buffer });
await page.click('.bottom .nav[data-go="peoplePage"]');
await until(() => document.querySelector('.page.active [data-char="c01"]'));
await page.click('.page.active [data-char="c01"]');
await page.waitForSelector('dialog.record[open] .album-add');
await until(() => /还没有参考图/.test(document.querySelector('.album-status')?.textContent || ''));

// 系统选图框点取消：不能把人物卡关掉
await page.evaluate(() => document.querySelector('[data-up-first]').dispatchEvent(new Event('cancel', { bubbles: true })));
await settle(250);
check('选图时点取消，人物卡不会跟着关掉', (await dialogs()) === 1);

await page.setInputFiles('[data-up-first]', [file('正面.jpg'), file('侧面.jpg', Buffer.concat([JPG, Buffer.from([0])])), file('假图.jpg', Buffer.from('hello')), file('苹果.heic', Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1'), 'image/heic')]);
await page.waitForSelector('dialog.photo-upload[open]');
await until(() => document.querySelectorAll('.up-tile.ready').length === 2 && document.querySelectorAll('.up-tile.bad').length === 2);
check('格式不对的当场说清楚', /只收 JPG/.test((await texts('.up-err')).join()) && /HEIC/.test((await texts('.up-err')).join()), (await texts('.up-err')).join());
await page.click('.photo-form .chip:has-text("正脸")');
await page.fill('.photo-form textarea', '瞳色偏灰');
await settle(300);
await shot('m4-9-upload');
slowUpload = 500;
fail.upload = 1;
await page.click('.photo-upload .ed-foot .primary');
await until(() => document.querySelector('.up-ring'));
await shot('m4-10-uploading');
await until(() => document.querySelectorAll('.up-tile.done').length === 1 && document.querySelectorAll('.up-tile.fail').length === 1);
check('一张失败不影响另一张，失败的留着能重传', /1 张没传上/.test((await texts('.photo-upload .ed-foot .small'))[0]) && DB.character_reference_images.length === 1, (await texts('.photo-upload .ed-foot .small'))[0]);
slowUpload = 0;
await page.click('.photo-upload .ed-foot .primary');
check('接着传，全部收好', (await toast(/收好了 2 张/)) && (await until(() => !document.querySelector('dialog.photo-upload[open]'))) && DB.character_reference_images.length === 2 && objects.size === 2, objects.size);
const img = DB.character_reference_images[0];
check('存放位置和登记的资料都对', [...objects.keys()].every((k) => new RegExp(`^character-references/${USER.id}/c01/[0-9a-f-]{36}\\.jpg$`).test(k)) && img.angle === '正脸' && img.note === '瞳色偏灰' && img.world_id === null && img.mime_type === 'image/jpeg' && img.size_bytes > 1000 && img.owner_id === USER.id, JSON.stringify(img));
check('缩略图也存了', DB.character_reference_previews.length === 2 && DB.character_reference_previews.every((x) => /^data:image\/jpeg/.test(x.preview_data_uri) && x.preview_data_uri.length <= 240000));
check('相册马上看得到', await until(() => document.querySelectorAll('.photo-tile .photo-frame img.ready').length === 2));
await until(() => /已存 2 张/.test(document.querySelector('.album-head')?.textContent || ''));
check('张数跟着变', /已存 2 张/.test((await texts('.album-head'))[0]), (await texts('.album-head'))[0]);
await page.evaluate(() => document.querySelector('.album').scrollIntoView({ block: 'start' }));
await settle(400);
await shot('m4-11-album');
check('版本号自己接上了', await until(() => /数据 12/.test(document.querySelector('.top .sub')?.textContent || '')), (await texts('.top .sub'))[0]);
await settle(2200); // 等它存进本机
calls = [];
await page.reload();
await until(() => /已是最新 · 数据 12|完整同步/.test(document.querySelector('.top .sub')?.textContent || ''));
await settle(300);
check('自己传完图，重开也不用整份重新下载', new Set(calls).size === 3 && calls.includes('GET app_meta'), calls.join());
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.click('.page.active [data-char="c01"]');
check('重开后图还在（本机目录也更新了）', await until(() => document.querySelectorAll('.photo-tile .photo-frame img.ready').length === 2));

// 登记失败：传上去的原图清掉，不留没人认领的
await page.setInputFiles('[data-up-first]', [file('会失败.jpg', Buffer.concat([JPG, Buffer.from([1, 2])]))]);
await until(() => document.querySelectorAll('.up-tile.ready').length === 1);
check('只选一张时可以写标题', !!(await page.$('.photo-upload input[placeholder^="比如"]')));
fail.insert = 1;
await page.click('.photo-upload .ed-foot .primary');
await until(() => document.querySelector('.up-tile.fail'));
check('登记失败时原图还留着等重试', objects.size === 3);
await back();
await until(() => !document.querySelector('dialog.photo-upload[open]'));
await settle(300);
check('不要了就把没登记的原图清掉', objects.size === 2 && DB.character_reference_images.length === 2, objects.size);

// 传到一半想走：先问一句
slowUpload = 700;
await page.setInputFiles('[data-up-first]', [file('半路.jpg', Buffer.concat([JPG, Buffer.from([3])]))]);
await until(() => document.querySelectorAll('.up-tile.ready').length === 1);
await page.click('.photo-upload .ed-foot .primary');
await until(() => document.querySelector('.up-ring'));
await back();
check('正在传时按返回会先问', await until(() => /要停下吗/.test(document.querySelector('.photo-upload .ed-foot')?.textContent || '')));
await page.click('.photo-upload .ed-foot .danger');
await until(() => !document.querySelector('dialog.photo-upload[open]'));
await settle(1100);
slowUpload = 0;
check('停下后没有多出图来', DB.character_reference_images.length === 2 && (await dialogs()) === 1, DB.character_reference_images.length);

// 大图里：改说明、设重点、换图、移出、放回来
await page.click('.photo-tile .photo-frame');
await page.waitForSelector('.lightbox-tools');
await settle(400);
await shot('m4-12-lightbox');
await page.click('.lightbox-tools .toggle');
check('设为重点', (await toast(/设成重点/)) && DB.character_reference_images.filter((x) => x.is_primary).length === 1);
await page.click('.lightbox-tools button:has-text("改说明")');
await page.waitForSelector('dialog.photo-edit[open]');
await page.fill('.photo-edit input[placeholder^="比如"]', '初登场');
await page.click('.photo-edit .chip:has-text("全身")');
await settle(350);
await shot('m4-13-edit');
await page.click('.photo-edit button[type=submit]');
check('改说明', (await toast(/说明改好了/)) && DB.character_reference_images.some((x) => x.title === '初登场' && x.angle === '全身'));
await until(() => !document.querySelector('dialog.photo-edit[open]'));
await page.click('.lightbox-tools button:has-text("改说明")');
await page.waitForSelector('dialog.photo-edit[open]');
check('再打开看到的是新说明', (await page.inputValue('.photo-edit input[placeholder^="比如"]')) === '初登场');
await page.setInputFiles('[data-up-swap]', file('新图.jpg', Buffer.concat([JPG, Buffer.from([9])])));
await until(() => /用新图/.test(document.querySelector('.photo-edit')?.textContent || ''));
await page.click('.photo-edit button[type=submit]');
check('换图：新图带着原来的说明，旧图只是收起来', (await toast(/换好了/)) && DB.character_reference_images.length === 3 && DB.character_reference_images[2].title === '初登场' && DB.character_reference_images[2].is_primary && DB.character_reference_images.filter((x) => x.archived).length === 1 && objects.size === 3, JSON.stringify(DB.character_reference_images.map((x) => [x.title, x.archived])));
await until(() => !document.querySelector('dialog.photo-edit[open]'));
await page.click('.lightbox-tools .danger');
check('移出相册：图收起来，给一次放回来的机会', (await until(() => document.querySelectorAll('.photo-tile').length === 1 && document.querySelector('.undo-bar') && document.querySelectorAll('dialog[open]').length === 1)) && DB.character_reference_images.filter((x) => x.archived).length === 2);
await page.evaluate(() => document.querySelector('.album').scrollIntoView({ block: 'start' }));
await shot('m4-14-undo');
await page.click('.undo-bar .textbtn');
check('放回来', (await until(() => document.querySelectorAll('.photo-tile').length === 2)) && !(await page.$('.undo-bar')) && objects.size === 3);
await page.click('.photo-tile:nth-child(2) .photo-frame');
await page.waitForSelector('.lightbox-tools');
const pick = page.locator('.lightbox-tools button', { hasText: /当卡面|卡面是它/ });
if (await pick.isDisabled()) await page.click('.lightbox-nav button:last-child');
await pick.click();
check('挑一张当卡面，人物卡头像马上换', (await toast(/人物卡上就用这张/)) && (await pick.isDisabled()) && (await page.evaluate(() => !!document.querySelector('[data-char="c01"] .face img'))));

},
};

try { await PARTS[PART](); } catch (e) { check('跑完整段', false, String(e.message).split('\n').slice(0, 4).join(' ')); await shot('m4-crash-' + PART); }
check('页面没有报错', errors.length === 0, errors.slice(0, 4).join(' | '));
await browser.close();
for (const [s, n, x] of results) console.log(s === 'PASS' ? '  ✓' : '  ✗', n, x ? '→ ' + x : '');
const bad = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${{ edit: '提修改', sort: '排顺序', group: '分段和多选', photo: '参考图' }[PART]}：${results.length - bad}/${results.length} 通过\n`);
process.exit(bad ? 1 : 0);
