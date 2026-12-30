// 往云端写东西的那几样（提修改 / 撤回、长按拖动排序、参考图），和各种卡片的手感（翻面、鉴赏、转场）。手机尺寸 + 真触摸事件跑一遍。
// 云端是内存里的假数据，会像真的一样记住写进去的东西；不碰真实账号和档案。
// 用法：npm run build && node scripts/edit-smoke.mjs [edit|sort|group|photo|cards|things|touch|cover|leaf|pack|fx|big|shelf|space|unfold|gl|sig|egg|stay|fine|kin|ways]   （不写就一起跑；SHOT_DIR=目录 可以顺便存截图）
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { bundleText } from './textzoom.mjs';

// 几段互不相干，各开一个浏览器；最多四段同时跑，免得抢不到力气反而超时。
// 要画立体画面的两段（纵览）没有显卡时全靠处理器硬算，很吃力：排在最后，一段一段单独跑
const PART = process.argv[2];
const HEAVY = ['big', 'space', 'unfold', 'flip', 'gl', 'sig', 'egg', 'stay', 'fine', 'kin'], GPU = ['gl', 'sig', 'egg', 'stay', 'fine'].includes(PART);
const NEWER = ['ways', 'flip', 'touch', 'cover', 'leaf', 'pack', 'fx', 'unfold', 'gl', 'sig', 'egg', 'stay', 'fine', 'kin'].includes(PART); // 这几段共用一套假数据
if (!PART) {
  const runs = [];
  const run = (part) => new Promise((ok) => {
    let out = '';
    const c = spawn(process.execPath, [new URL(import.meta.url).pathname, part], { env: process.env });
    c.stdout.on('data', (x) => { out += x; });
    c.stderr.on('data', (x) => { out += x; });
    c.on('close', (code) => { process.stdout.write(out); ok({ code }); }); // 做完一段就报一段：半路停了也看得出停在哪儿
  });
  const all = (parts, n) => Promise.all(Array.from({ length: n }, async () => { while (parts.length) runs.push(await run(parts.shift())); }));
  // 打包机上拆成三台同时跑（SHARD=light / gpu / deck），本机不写就全跑
  const LIGHT = ['ways', 'shelf', 'cards', 'things', 'cover', 'leaf', 'pack', 'fx', 'touch', 'edit', 'photo', 'sort', 'group'], SHARDS = { light: [LIGHT, []], gpu: [[], ['gl', 'sig', 'egg', 'stay', 'fine']], deck: [[], ['big', 'space', 'unfold', 'flip', 'kin']] };
  if (process.env.SHARD && !SHARDS[process.env.SHARD]) throw new Error('没有这一组：' + process.env.SHARD);
  const [L, H] = SHARDS[process.env.SHARD] || [LIGHT, [...HEAVY]];
  await all([...L], 4);
  await all([...H], 1);
  process.exit(runs.some((r) => r.code) ? 1 : 0);
}

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(new URL(import.meta.url).pathname);
const www = path.resolve(here, '..', '..', 'www');
const bundlePath = process.env.BUNDLE || path.resolve(here, '..', 'dist', 'bundle.json');
const SB = 'https://wkcdgzdqidzsnudvqcdu.supabase.co';
const SHOT = process.env.SHOT_DIR;

/* ---------- 假云端 ---------- */
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'tester@example.com', user_metadata: { display_name: '测试员' } };
const chars = Array.from({ length: 16 }, (_, i) => ({
  id: 'c' + String(i + 1).padStart(2, '0'), project_id: 'p1', canonical_name: '角色' + String(i + 1).padStart(2, '0'), display_name: '角色' + String(i + 1).padStart(2, '0'), aliases: i ? [] : ['阿一', '守灯的'], role_label: '身份 ' + (i + 1),
  base_profile: i ? '测试资料。' : '在灯塔值夜的人，左手有一道旧伤，说话很轻。\n第二段：喜欢把旧信按潮汐排好。', personality_core: '安静', appearance: '灰眼睛', abilities: null, hard_rules: null, status: null, profile_facets: i ? {} : { 小档案: { 口头禅: '再等一下' } },
}));
// 另一个项目里的几个人：两拨，用来试“一键选中一伙”和“整个项目一起挪”
const others = ['北山学院·一年级', '港口巡逻队队长', '北山学院·二年级', '港口巡逻队·夜班', '北山学院·三年级', '港口巡逻队·见习'].map((role_label, i) => ({ ...chars[1], id: 'd' + (i + 1), project_id: 'p2', canonical_name: '客人' + (i + 1), display_name: i ? '客人' + (i + 1) : '奥托·白 / Otto Whitely Something', role_label }));
const DB = {
  projects: ['p1', 'p2', 'p3'].map((id, i) => ({ id, code: id, name: ['星海旅人', '雾港茶馆', '长夜列车'][i], short_name: null, description: '测试简介', current_checkpoint: null })),
  worlds: [1, 2, 3].map((i) => ({ id: 'w' + i, project_id: 'p1', name: '世界线 ' + i, world_kind: '独立IF', description: '说明 ' + i, status: 'active' })),
  timeline_events: [1, 2, 3, 4, 5].map((i) => ({ id: 'e' + i, project_id: 'p1', world_id: 'w1', title: '节点 ' + i, story_order: i, summary: '节点 ' + i + ' 的摘要' })),
  characters: [...chars, ...others],
  relationships: [1, 2, 3].map((i) => ({ id: 'r' + i, project_id: 'p1', world_id: 'w1', name: '关系 ' + i, relation_kind: 'cp', current_stage: '试探', member_names: [] })),
  character_reference_images: [], character_reference_previews: [], ui_sort_preferences: [], change_log: [], change_sets: [], change_items: [],
};
// 卡片背面、鉴赏、关系小舞台要用的：谁和谁有关系、谁在哪条世界线、经历过什么
if (PART === 'big') { // 字大、话又长：最容易撑破卡片
  DB.characters.forEach((c, i) => { if (i % 2 === 0) { c.role_label = '灯塔的守夜人；港口巡逻队总队长；北山学院第一届学生；谁也没见过的那个人'; c.base_profile = '在灯塔值夜的人，左手有一道旧伤，说话很轻，喜欢把旧信按潮汐排好，从不解释为什么。'; } });
  DB.timeline_events.forEach((e) => { e.objective_time_label = '只确认了这条分支里的先后；它在正史里的准确位置还没有定下来'; e.title = '很长很长的节点标题，要折成两行才放得下'; });
  DB.plot_threads = [{ id: 't1', project_id: 'p1', title: '对岸回应的人是谁', detail: '第一章结尾闪了三下的灯，还没有交代。', status: '前面已经铺好了，等着往下推进；这里的状态也可能写得很长很长', thread_type: '伏笔' }];
  DB.chapters = Array.from({ length: 24 }, (_, i) => ({ id: 'ch' + i, project_id: 'p1', world_id: 'w1', title: `第${i + 1}章 标题也很长很长，书脊上写不下就省掉`, chapter_type: '番外短篇', story_order: i, summary: '灯塔的灯闪了三下，有人在对岸回应。' }));
}
if (PART === 'cards' || PART === 'things' || NEWER) {
  const ties = [['c01', 'c02', 'cp'], ['c01', 'c03', '宿敌'], ['c04', 'c01', '搭档']];
  DB.relationships.forEach((x, i) => { x.relation_kind = ties[i][2]; });
  DB.relationship_members = ties.flatMap(([a, b], i) => [a, b].map((character_id, k) => ({ id: 'm' + i + k, relationship_id: 'r' + (i + 1), character_id })));
  DB.relationship_stage_history = ['初见', '试探', '说破'].map((stage_name, i) => ({ id: 'h' + i, relationship_id: 'r1', story_order: i + 1, stage_name, active: i === 1 }));
  DB.worlds[1].parent_world_id = 'w1';
  DB.character_world_presence = [{ id: 'p1', character_id: 'c01', world_id: 'w1', project_id: 'p1' }];
  DB.event_characters = [{ event_id: 'e1', character_id: 'c01' }, { event_id: 'e2', character_id: 'c01' }];
  DB.quotes = [{ id: 'q1', project_id: 'p1', speaker: '角色01', quote_text: '灯还亮着，我就还在。' }];
}
if (PART === 'kin') { // 同一个人在另外两个故事里也有卡：一张一模一样的名字，一张名字后面带着“（某某世界）”
  DB.characters.push({ ...DB.characters[0], id: 'k1', project_id: 'p2', role_label: '联动客人' }, { ...DB.characters[0], id: 'k2', project_id: 'p3', canonical_name: '角色01（长夜）', display_name: '角色01（长夜）', role_label: '另一个世界' });
}
const WAYIN = PART === 'ways' || PART === 'flip';
const WAYS = [['bolt', '雷系术士', '操控雷电。', '长鞭'], ['light', '光系术士', '操控光。', '光锏'], ['water', '水系术士', '操控水流。', '三叉戟'], ['ice', '冰系术士', '操控冰霜。', '飞刀·苦无'], ['fire', '火系术士', '操控火焰。', '双枪'], ['metal', '金系术士', '操控金属。', '合金爪'], ['earth', '土系术士', '操控大地。', '锁链刀盘'], ['wind', '风系术士', '操控风。', '长弓'], ['grass', '草系术士', '操控植物藤蔓。', '镰刀'], ['void', '暗系术士', '操控黑暗，切割空间，打开虫洞。', '黑色长剑']];
if (WAYIN) DB.character_world_presence = WAYS.map((_, i) => { const id = 'c' + String(i + 1).padStart(2, '0'); return { id: 'pr' + id, character_id: id, world_id: 'w1', project_id: 'p1', presence_status: '在场', state_summary: '守着灯塔，等对岸的回信。', current_location: '灯塔二楼' }; });
if (WAYIN) WAYS.forEach(([, role_label, abilities, 专属武器], i) => Object.assign(DB.characters[i], { role_label, abilities, personality_core: '安静，不爱说话，可是谁有事都会先去找 TA。', appearance: '灰眼睛，个子很高，总穿同一件深色外套。', base_profile: '在灯塔值夜的人，左手有一道旧伤，说话很轻。喜欢把旧信按潮汐排好，从不解释为什么。\n第二段：灯灭的那天晚上，对岸也有一盏灯灭了。', hard_rules: '不能离开灯塔太久。', profile_facets: { 专属武器, 小档案: { 口头禅: '再等一下', 喜欢: '旧信、潮汐表、热汤', 讨厌: '断电' }, 经历: { 第一年: '学会看潮汐', 第二年: '修好了楼梯', 第三年: '收到第一封回信' }, 习惯: '睡前会把窗户擦一遍，再写半页日记。' } }));
if (PART === 'fx' || GPU) { // 有本事的几个人：有星座的、会元素又会电脑的、什么都没写的
  Object.assign(DB.characters[0], { role_label: '天蝎座守门人', abilities: '绝技：赤潮一击（Red Tide）、霜环（Frost Ring）。用毒针刺中要害。' });
  if (PART === 'sig' || PART === 'egg') Object.assign(DB.characters[3], { role_label: '雷系术士', abilities: '操控雷电。绝招：落雷（Thunderfall）。', profile_facets: { ...DB.characters[3].profile_facets, 专属武器: '长鞭' } }); // 元素和兵器都对得上：有专属大招
  if (PART === 'stay') { // 余韵：STAY=元素 可以换一个人看（默认水）
    const [role_label, abilities, 专属武器] = { water: ['水系术士', '操控水流。', '三叉戟'], grass: ['草系术士', '操控植物藤蔓。', '镰刀'], metal: ['金系术士', '操控金属。', '合金爪'], ice: ['冰系术士', '操控冰霜。', '飞刀·苦无'], bolt: ['雷系术士', '操控雷电。', '长鞭'], light: ['光系术士', '操控光。', '光锏'], fire: ['火系术士', '操控火焰。', '双枪'], earth: ['土系术士', '操控大地。', '锁链刀盘'], wind: ['风系术士', '操控风。', '长弓'], void: ['暗系术士', '操控黑暗，切割空间，打开虫洞。', '黑色长剑'] }[process.env.STAY || 'water'];
    Object.assign(DB.characters[3], { role_label, abilities, personality_core: '安静，不爱说话，可是谁有事都会先去找 TA。', appearance: '灰眼睛，个子很高，总穿同一件深色外套。', base_profile: '在灯塔值夜的人，左手有一道旧伤，说话很轻。喜欢把旧信按潮汐排好，从不解释为什么。', hard_rules: '不能离开灯塔太久。', profile_facets: { 专属武器, 小档案: { 口头禅: '再等一下', 喜欢: '旧信、潮汐表、热汤', 讨厌: '断电' } } });
  }
  if (PART === 'fine') { const [, role_label, abilities, 专属武器] = WAYS.find((w) => w[0] === (process.env.WAY || 'bolt')); Object.assign(DB.characters[0], { role_label, abilities, profile_facets: { ...DB.characters[0].profile_facets, 专属武器 } }); } // 有封面的人放专属大招：WAY=元素 可以换一个人看
  Object.assign(DB.characters[1], { role_label: '金系元素使／黑客', abilities: '金元素：操控金属。擅长电脑技术、破解密码。' });
  DB.relationship_stage_history = ['初识', '第一次争吵', '和解', '心动', '告白'].map((stage_name, i) => ({ id: 'h' + i, relationship_id: 'r1', story_order: i + 1, stage_name, stage_detail: '这一步的经过 ' + (i + 1), emotional_change: '心情 ' + (i + 1), active: i === 2 }));
}
if (['shelf', 'space', 'unfold'].includes(PART)) { // 时间线胶片、资料柜、纵览：每样都多放一些
  DB.worlds[1].parent_world_id = 'w1'; DB.worlds[0].world_kind = '正史';
  DB.timeline_events = [...Array.from({ length: 40 }, (_, i) => ['w1', i + 1]), ...[1, 2, 3, 4].map((i) => ['w2', i])].map(([w, i]) => ({ id: (w === 'w1' ? 'e' : 'f') + i, project_id: 'p1', world_id: w, title: '节点 ' + i, story_order: i, summary: '节点 ' + i + ' 的摘要', location_name: '灯塔' }));
  DB.event_characters = [1, 2, 3, 4, 5, 6].map((i) => ({ event_id: 'e1', character_id: 'c0' + i }));
  DB.chapters = Array.from({ length: 36 }, (_, i) => ({ id: 'ch' + i, project_id: i < 34 ? 'p1' : 'p2', world_id: 'w1', title: `第${i + 1}章 潮声`, chapter_type: i % 3 ? '正史章节' : '番外', story_order: i, summary: '灯塔的灯闪了三下，有人在对岸回应。' }));
  DB.plot_threads = [{ id: 't1', project_id: 'p1', title: '对岸回应的人是谁', detail: '还没有交代。', thread_status: '未回收' }];
  DB.relationship_members = ['c01', 'c02', 'c01', 'c03'].map((character_id, i) => ({ id: 'm' + i, relationship_id: 'r' + (1 + (i >> 1)), character_id }));
}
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
let slowUpload = 0, slowRest = 0;
/** 原图放行几张（扩展包那一段用来卡住进度）；served：每张原图整个给出去几次 */
let tickets = Infinity;
const served = new Map();
const audit = (table, row, was) => { revision++; DB.change_log.unshift({ id: 'cl' + revision, revision, table_name: table, row_id: row.id, action_label: was ? '修改' : '新增', summary: table, created_at: new Date().toISOString() }); };

const results = [];
const T0 = Date.now(), check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, ok ? '' : String(extra)]); if (process.env.TIMES || process.env.CI) console.error(((Date.now() - T0) / 1000).toFixed(1), ok ? '✓' : '✗', name); }; // TIMES=1：边跑边报用了多久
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
const GL = HEAVY.includes(PART), PATIENCE = GL ? 4 : 2; // 打包机慢：多等一会儿，条件一满足就往下走，不耽误快的机器
const browser = await chromium.launch({ args: GL ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] : [] }); // 纵览要用显卡，没有显卡就让浏览器自己算
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR) || (SHOT || PART === 'fine' ? 2 : 1), isMobile: true, hasTouch: true, locale: 'zh-CN' });
await ctx.route('**/*', async (r) => {
  const req = r.request(), u = new URL(req.url()), method = req.method();
  if (u.hostname === 'app.local') {
    if (u.pathname === '/builtin/bundle.json') return r.fulfill({ body: bundleText(bundlePath, PART === 'big' || process.env.BIG_TEXT ? 1.4 : undefined), contentType: 'application/json' });
    const f = path.join(www, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  }
  if (u.origin !== SB) return r.abort();
  if (method === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: '' });
  if (u.pathname.startsWith('/functions/')) return json(r, 404, {});
  if (network === 'offline') return r.abort('internetdisconnected');
  if (u.pathname.startsWith('/auth/')) return json(r, 200, { access_token: 'test-access', refresh_token: 'test-refresh', user: USER });
  if (u.pathname.startsWith('/rest/v1/')) {
    if (slowRest) await new Promise((ok) => setTimeout(ok, slowRest));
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
    if (p.startsWith('sign/') && method === 'GET') {
      while (tickets <= 0) { if (dropped.has(req)) return; if (network === 'offline') return r.abort().catch(() => null); await new Promise((ok) => setTimeout(ok, 30)); }
      if (dropped.has(req)) return;
      tickets--; served.set(p, (served.get(p) || 0) + 1);
    }
    if (p.startsWith('sign/')) return method === 'POST' ? json(r, 200, { signedURL: u.pathname.slice('/storage/v1'.length) + '?token=t' }) : r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: objects.get(p.slice(5))?.type || 'image/png', body: objects.get(p.slice(5))?.body || PNG });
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
if (NEWER) await ctx.addInitScript(() => { // 当成装在手机里：外壳要会震，才有震动开关
  window.__buzz = [];
  const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 2800 && window.__slow ? 30000 : ms, ...a); // 慢机器上点完第二下，第一条提示还得在
  window.Capacitor = { isNativePlatform: () => true, Plugins: { MiShell: { setBarsColor: async () => {}, getAppInfo: async () => ({ versionCode: 1e9, versionName: '9.9.9', canInstall: true }), haptic: async ({ kind }) => { window.__buzz.push(kind); } } } };
});
else await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => false, Plugins: {} }; });

if (PART === 'pack') await ctx.addInitScript(() => { const net = Object.assign(new EventTarget(), { type: 'wifi' }); window.__net = net; Object.defineProperty(navigator, 'connection', { get: () => net }); });

if (PART === 'flip') await ctx.addInitScript(() => { localStorage.setItem('mi_leaf_gl', '2'); const post = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...rest) { if (m?.k === 'cv') window.__leaf = this; if (m?.k === 'bare' && window.__late) { const t0 = performance.now(), hold = () => { const t = performance.now() - t0; if (t < window.__late || (t < 4200 && !window.__enough())) return void setTimeout(hold, 60); post.call(this, m, ...rest); }; return hold(); } return post.call(this, m, ...rest); }; }); // 会弯的那张纸：没有显卡也硬画
if (GPU) await ctx.addInitScript(() => { // 强行走显卡那套，画质钉住；顺便记下界面跟后台说过什么
  localStorage.setItem('mi_fx_gl', '3');
  window.__go = 0; new MutationObserver(() => { const on = !!document.querySelector('.cast-all.go'); if (on !== !!window.__go) window.__go = on ? performance.now() : 0; }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.__said = []; const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (m, ...rest) { if (m && /^(arm|pic|put|poke|move|touch|cast|drag|knock|stay|leaf|prod|roll|rest|leave|sway)$/.test(m.k)) window.__said.push({ a: m.a, up: m.up, shake: m.shake, how: m.p?.how, g: m.p?.g, soft: m.soft, on2: m.on, page: m.page?.plan && { blocks: m.page.plan.blocks, hero: m.page.plan.hero, lines: m.page.plan.lines.length, ok: !!(m.page.pic?.width && m.page.map?.width) }, combo: m.show?.combo, k: m.k, id: m.id, kind: m.kind, pic: !!m.pic, on: m.look?.pic?.id, map: m.look?.pic?.map, hush: !!m.hush, x: m.x, y: m.y }); return post.call(this, m, ...rest); };
});
if (PART === 'fx') await ctx.addInitScript(() => { window.__launched = 0; new MutationObserver(() => { if (document.querySelector('.launch') && !window.__launched) window.__launched = 1; }).observe(document, { childList: true, subtree: true }); });
const page = await ctx.newPage();
page.setDefaultTimeout(6000 * PATIENCE);
const errors = [];
page.on('requestfailed', (q) => dropped.add(q));
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push('console: ' + m.text()); });
const settle = (ms) => page.waitForTimeout(ms);
const shot = (name) => (SHOT ? page.screenshot({ path: path.join(SHOT, name + '.png') }) : null);
const until = (f, arg, ms = 5000) => page.waitForFunction(f, arg, { timeout: ms * PATIENCE }).then(() => true, () => false);
const texts = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim()), sel);
const toast = (re) => until((s) => [...document.querySelectorAll('.toast .toast-in')].some((e) => new RegExp(s).test(e.textContent)), re.source);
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
/** 在卡片上横着划一下（dir：1 往左划，-1 往右划） */
async function swipe(sel, dir = 1, { far = 0.6, drop = true } = {}) {
  const b = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, w: r.width, y: r.top + r.height / 2 }; }, sel);
  const a = b.l + b.w * (dir > 0 ? 0.8 : 0.2), z = a - dir * b.w * far;
  await touch('touchStart', a, b.y);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', a + ((z - a) * i) / 8, b.y + i * 0.4); await settle(16); }
  if (drop) await touch('touchEnd');
}
/** 在纵览画面里点一样东西：不写编号就点离屏幕中间最近、正对着人的那个 */
const spotOf = (id) => page.evaluate((id) => {
    const all = window.__miScene.probe().spots || [], ok = all.filter((s) => s.x > 40 && s.x < innerWidth - 40 && s.y > 150 && s.y < innerHeight - 170 && (s.front === undefined || s.front > 0.8));
    return id ? all.find((s) => s.id === id) : ok.sort((a, b) => Math.hypot(a.x - innerWidth / 2, a.y - innerHeight / 2) - Math.hypot(b.x - innerWidth / 2, b.y - innerHeight / 2))[0];
  }, id);
/** 手指点一下：按下到松开就是 60 毫秒，时间写明在事件上，跟机器快慢无关；freeze：中间画面卡住多久 */
const quickTap = async (x, y, freeze = 0) => {
  const at = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp: at });
  if (freeze) await page.evaluate((ms) => { const t = performance.now(); while (performance.now() - t < ms); }, freeze);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: at + 0.06 });
};
const tapScene = async (id) => {
  const s = await spotOf(id);
  if (s) await quickTap(s.x, s.y); else check('画面里有东西可点', false, id || '');
};
const has = (sel, cls) => page.evaluate(([s, c]) => !!document.querySelector(s)?.classList.contains(c), [sel, cls]);
/** 都停稳了：没有还在动的卡、飞着的替身、没散的粒子 */
const calm = () => until(() => !document.querySelector('.feeling, .flight, .burst, .landing, .ink, .tossed'), null, 6000);
const order = (sel, key) => page.evaluate(([s, k]) => [...document.querySelectorAll(s)].map((e) => e.dataset[k]), [sel, key]);

if (NEWER) { // 换封面要有图可换：画几张假的人像，脸都在上面三分之一的地方
  const art = await page.evaluate(() => [[262, 1, 900, 1200], [205, -1, 900, 1200], [330, 1, 1200, 800], [35, -1, 800, 1200], [160, 1, 900, 1200]].map(([h, side, W, H]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), u = H / 1200, x = W * (0.5 + side * 0.06);
    const sky = g.createLinearGradient(0, 0, W * 0.3, H); sky.addColorStop(0, `hsl(${h} 46% 30%)`); sky.addColorStop(0.55, `hsl(${h + 24} 48% 56%)`); sky.addColorStop(1, `hsl(${h + 60} 60% 82%)`); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = 'hsl(45 90% 92% / .9)'; g.beginPath(); g.arc(W * (0.5 - side * 0.3), H * 0.16, 70 * u, 0, 7); g.fill();
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.3 + ((i * 37) % 60) / 100; g.fillRect((i * 211) % W, (i * 137) % (H * 0.6), 4 * u, 4 * u); } g.globalAlpha = 1;
    const e = (cx, cy, rx, ry, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x + cx * u, cy * u, rx * u, ry * u, r, 0, 7); g.fill(); };
    e(0, 520, 215, 330, `hsl(${h} 38% 22%)`); e(0, 1180, 330, 420, `hsl(${h} 34% 34%)`); e(0, 720, 62, 120, '#f0d3c4'); e(0, 470, 150, 185, '#f7e0d3'); e(0, 345, 172, 120, `hsl(${h} 40% 26%)`); e(-120 * side, 430, 46, 190, `hsl(${h} 40% 26%)`, 0.16 * side);
    e(-58, 490, 21, 27, `hsl(${h} 60% 34%)`); e(58, 490, 21, 27, `hsl(${h} 60% 34%)`); e(-52, 482, 7, 8, '#fff'); e(64, 482, 7, 8, '#fff'); e(0, 580, 24, 7, '#c9837d'); e(0, 860, 90, 26, 'hsl(45 70% 70%)');
    const s = document.createElement('canvas'); s.width = W / 4; s.height = H / 4; s.getContext('2d').drawImage(c, 0, 0, W / 4, H / 4);
    return { full: c.toDataURL('image/jpeg', 0.8), small: s.toDataURL('image/jpeg', 0.7), w: W, h: H };
  }));
  art.forEach((x, i) => {
    const who = i < 4 ? 'c01' : 'c02', id = 'im' + (i + 1), storage_path = `${USER.id}/${who}/${id}.jpg`;
    objects.set('character-references/' + storage_path, { type: 'image/jpeg', body: Buffer.from(x.full.split(',')[1], 'base64') });
    DB.character_reference_images.push({ id, character_id: who, owner_id: USER.id, storage_path, angle: ['正脸', '侧脸', '服装', '全身', '正脸'][i], title: ['初登场', '回头', '夜航礼服', '甲板上', '合照'][i], is_primary: i === 0, archived: false, world_id: null, created_at: `2026-01-0${i + 1}T00:00:00Z` });
    DB.character_reference_previews.push({ image_id: id, preview_data_uri: PART === 'pack' ? x.small : x.full });
  });
  if (PART === 'kin') { DB.character_reference_images.find((x) => x.id === 'im3').world_id = 'w1'; Object.assign(DB.character_reference_images.find((x) => x.id === 'im5'), { character_id: 'k2' }); } // 礼服那张只属于世界线 1；另一个世界的 TA 自己有一张
}
if (GPU) { // 一张假的武器图：白底上一把长柄剑
  const full = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 500; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 500, 900); g.fillStyle = '#6b4a2c'; g.fillRect(238, 260, 24, 600); g.fillStyle = '#8fa3b8'; g.beginPath(); g.moveTo(250, 40); g.lineTo(300, 230); g.lineTo(250, 290); g.lineTo(200, 230); g.fill(); g.fillStyle = '#b3282d'; g.fillRect(214, 286, 72, 30); return c.toDataURL('image/png'); });
  const storage_path = `${USER.id}/c02/arm.png`;
  objects.set('character-references/' + storage_path, { type: 'image/png', body: Buffer.from(full.split(',')[1], 'base64') });
  DB.character_reference_images.push({ id: 'arm1', character_id: 'c02', owner_id: USER.id, storage_path, angle: '其他', title: '随身武器·长剑', is_primary: false, archived: false, world_id: null, created_at: '2026-01-09T00:00:00Z' });
  DB.character_reference_previews.push({ image_id: 'arm1', preview_data_uri: full });
  // 再给 TA 一张封面：蓝天底上一个人
  const face = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 440; const g = c.getContext('2d'), o = g.createLinearGradient(0, 0, 0, 440); o.addColorStop(0, '#5a78c8'); o.addColorStop(1, '#b9a6d8'); g.fillStyle = o; g.fillRect(0, 0, 300, 440); g.fillStyle = '#3a2c4e'; g.beginPath(); g.ellipse(150, 150, 74, 92, 0, 0, 7); g.fill(); g.fillStyle = '#f3d9c8'; g.beginPath(); g.ellipse(150, 170, 50, 62, 0, 0, 7); g.fill(); g.fillStyle = '#4d3f86'; g.beginPath(); g.ellipse(150, 400, 118, 150, 0, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.9); });
  const at = `${USER.id}/c02/face.jpg`;
  objects.set('character-references/' + at, { type: 'image/jpeg', body: Buffer.from(face.split(',')[1], 'base64') });
  DB.character_reference_images.push({ id: 'face1', character_id: 'c02', owner_id: USER.id, storage_path: at, angle: '正脸', title: '初登场', is_primary: true, archived: false, world_id: null, created_at: '2026-01-08T00:00:00Z' });
  DB.character_reference_previews.push({ image_id: 'face1', preview_data_uri: face });
}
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
check('中英文长名字分两行，不撑破卡片', wide.over <= 0 && wide.name === '奥托·白' && wide.also === 'Otto Whitely Something' && wide.h <= 112, JSON.stringify(wide));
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
const pick = page.locator('.lightbox-tools button', { hasText: /当封面|调封面/ });
if (/调封面/.test(await pick.textContent())) await page.click('.lightbox-nav button:last-child');
await until(() => [...document.querySelectorAll('.lightbox-tools button')].some((b) => /当封面/.test(b.textContent)));
await pick.click();
await page.waitForSelector('dialog.cover-pick[open] .cv-stage img');
await page.click('.cv-foot .primary');
check('挑一张当封面，人物卡头像马上换', (await toast(/封面换好了/)) && (await until(() => !document.querySelector('dialog.cover-pick[open]') && [...document.querySelectorAll('.lightbox-tools button')].some((b) => /调封面/.test(b.textContent)))) && (await page.evaluate(() => !!document.querySelector('[data-char="c01"] .face img'))));

},

/* ---------- 5 人物卡牌：倾斜、翻面、鉴赏 ---------- */
async cards() {
await page.evaluate(() => localStorage.setItem('mi_flip_hint', '1'));
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('.page.active select', 'p1');
await until(() => document.querySelectorAll('.page.active .identity-card').length === 16);
await settle(500);
const A = '.page.active [data-char="c01"]', B = '.page.active [data-char="c02"]';
const p = await center(A);
await touch('touchStart', p.x + 120, p.y - 20); await settle(260);
const held = await page.evaluate((s) => { const e = document.querySelector(s); return { t: e.style.transform, on: Number(e.style.getPropertyValue('--on')), foil: getComputedStyle(e.querySelector('.foil')).display }; }, A);
await touch('touchMove', p.x + 120, p.y + 40); await settle(20); await touch('touchMove', p.x + 120, p.y + 80); await touch('touchEnd');
check('按住会歪过来、泛起镭射光', /rotateY\((?!0\.00)/.test(held.t) && held.on > 0.4 && held.foil === 'block', JSON.stringify(held));
check('松手回正，不留下任何痕迹', (await calm()) && (await page.evaluate((s) => { const e = document.querySelector(s); return !e.style.transform && !e.style.getPropertyValue('--on'); }, A)));
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; }); await settle(250);
await swipe(A); await calm();
const names = await texts(A + ' .card-back .cb-faces small');
check('横着划一下翻到背面，看得到身边的人', (await has(A, 'turned')) && names.sort().join() === '角色02,角色03,角色04', names.join());
check('背面写着经历过多少', (await texts(A + ' .cb-nums')).join() === '2段剧情1条世界线0份记载', (await texts(A + ' .cb-nums')).join());
await shot('m5-1-back');
await page.click(A + ' .cb-fav');
check('在背面点星星只是收藏，不会打开档案', (await until((s) => document.querySelector(s + ' .cb-fav.on'), A)) && (await dialogs()) === 0);
await swipe(B); await calm();
check('翻开另一张，前一张自己翻回来', (await has(B, 'turned')) && !(await has(A, 'turned')) && (await page.$$('.card-back')).length === 1);
await swipe(B, -1, { far: 0.12 }); await calm();
check('划得太少就弹回去', await has(B, 'turned'));
const bb = await center(B), cc = await center('.page.active [data-char="c04"]');
await drag(bb, { x: cc.x, y: cc.y + 20 }, { drop: false });
check('翻着的卡也能长按拖，浮起来时已经翻正', await page.evaluate((s) => !!document.querySelector('.sort-ghost') && !document.querySelector('.sort-ghost .card-back, .sort-ghost .turned') && !document.querySelector(s).classList.contains('turned'), B));
await touch('touchEnd'); await settle(500);
check('放下以后不留背面', !(await page.$('.card-back')) && !(await page.$('.sort-ghost')));
await swipe(A); await calm();
await page.click(A + ' .cb-nums');
check('点背面还是打开这个人的档案', await until(() => document.querySelector('dialog.record[open] .rhead')?.textContent.includes('角色01')));
check('头像飞进档案后，替身都收走了', (await calm()) && (await page.evaluate(() => getComputedStyle(document.querySelector('.rhead [data-land]')).visibility)) === 'visible');

/* 鉴赏 */
const who = () => page.evaluate(() => document.querySelector('.cs-hand .cs-card')?.dataset.who);
const angle = () => page.evaluate(() => { const m = document.querySelector('.cs-hand').style.transform.match(/rotateY\(([-\d.]+)deg/); return Math.round(Number(m?.[1] || 0)); });
await page.click('.rhead-face'); await page.waitForSelector('dialog.cardstage[open] .cs-card'); await settle(1500);
check('点档案上的头像，把这张卡拿在手里', (await who()) === 'c01' && /^1 \/ 16/.test((await texts('.cs-tip'))[0]), (await texts('.cs-tip'))[0]);
await shot('m5-2-stage');
const hand = await center('.cs-hand'), tap = async (x, y) => { await touch('touchStart', x, y); await settle(50); await touch('touchEnd'); };
await tap(hand.x, hand.t + 90); await until(() => /rotateY\((179|180|181)/.test(document.querySelector('.cs-hand').style.transform)); await settle(700);
check('点一下翻到背面', Math.abs((await angle()) - 180) < 3, await angle());
check('背面有说过的一句话', (await texts('.cs-hand blockquote')).join() === '灯还亮着，我就还在。');
await shot('m5-3-stage-back');
await page.click('.cs-tie[aria-label$="角色03"]'); await settle(700);
check('点背面的人，换成那个人的卡', (await who()) === 'c03');
const fling = async (dir) => { const y = hand.y, x = hand.x + dir * 90; await touch('touchStart', x, y); for (let i = 1; i <= 7; i++) { await touch('touchMove', x - dir * i * 26, y); await settle(16); } await touch('touchEnd'); };
await fling(1); await settle(700);
check('往左甩，换下一位', (await who()) === 'c04' && !(await page.$('.tossed')), await who());
await fling(-1); await settle(700);
check('往右甩，回到上一位', (await who()) === 'c03', await who());
await page.click('.cs-draw'); await until(() => document.querySelector('.cs-draw:not([disabled])'), null, 5000); await settle(200);
check('随机抽一张：换了人，正面朝上', (await who()) !== 'c03' && Math.abs(await angle()) < 12 && !(await page.$('.cs-hand.blind, .cs-table > .blankback')), [await who(), await angle()].join());
const drawn = await who();
await back(); await until(() => !document.querySelector('dialog.cardstage[open]'));
check('返回键只收起卡牌，档案还在', (await dialogs()) === 1);
await back(); await until(() => !document.querySelector('dialog[open]'));
await page.click('.deck-open'); await page.waitForSelector('dialog.cardstage[open] .cs-card'); await settle(500);
check('人物页也能直接拿起整副牌', /\/ 16/.test((await texts('.cs-tip'))[0]) && !!drawn);
const first = await who(); await fling(-1); await settle(700);
check('第一张再往右甩，弹回来', (await who()) === first);
await page.click('.cs-hand', { position: { x: 60, y: 80 } }); await settle(1200);
await page.click('.cs-open');
check('「翻开档案」收起卡牌、打开档案', (await until(() => document.querySelector('dialog.record[open]') && !document.querySelector('dialog.cardstage[open]'))));
await back(); await settle(400);

/* 动效关掉也要能用 */
await page.evaluate(() => { localStorage.setItem('mi_motion', 'off'); }); await page.reload(); await page.waitForSelector('.bottom .nav'); await settle(600);
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1'); await until(() => document.querySelectorAll('.page.active .identity-card').length === 16); await settle(300);
await swipe(A); await settle(120);
check('动效关闭：横划照样翻，一步到位', (await has(A, 'turned')) && !(await page.$('.feeling')) && !(await page.$('.burst')));
await page.click(A + ' .cb-nums'); await page.waitForSelector('dialog.record[open]');
check('动效关闭：没有飞来飞去的东西', !(await page.$('.flight, .burst, .landing')));
await page.click('.rhead-face'); await page.waitForSelector('dialog.cardstage[open] .cs-card'); await settle(200);
await page.click('.cs-foot [aria-label="下一位"]'); await settle(150);
check('动效关闭：鉴赏里换人正常', (await who()) !== 'c01' && !(await page.$('.tossed')), await who());
await page.evaluate(() => { // 一帧一帧记下角度：没有一帧停在半路，才叫“立刻”
  const seen = window.__turn = new Set(), look = () => { seen.add(Math.round(Number(document.querySelector('.cs-hand')?.style.transform.match(/rotateY\(([-\d.]+)deg/)?.[1] || 0))); requestAnimationFrame(look); };
  look();
});
await tap(hand.x, hand.t + 90); await until(() => [...window.__turn].some((d) => Math.abs(d - 180) < 3));
const turned = await page.evaluate(() => [...window.__turn]);
check('动效关闭：点一下立刻翻过去', turned.some((d) => Math.abs(d - 180) < 3) && !turned.some((d) => d > 3 && d < 177), turned.join(' '));
const same = await who(); await settle(300);
check('动效关闭：翻面那一下不会顺手点到背面的头像', Math.abs((await angle()) - 180) < 3 && (await who()) === same && same !== 'c01', (await angle()) + ' ' + (await who()));
const tie = await page.$('.cs-hand .cs-tie');
if (tie) { await tie.click(); await settle(200); }
check('动效关闭：再点背面的头像，才换成那个人', !!tie && (await who()) !== same, await who());
},

/* ---------- 6 世界线、时间线、关系、项目、参考图 ---------- */
async things() {
await page.evaluate(() => localStorage.setItem('mi_flip_hint', '1'));
/* 书房的统计能点 */
await page.click('.page.active .stat:has-text("世界线")');
check('点书房的统计数字，去到对应的页面', await until(() => document.querySelector('.page.active [data-world]')));
await settle(700);
check('星球的纹理算好了', await until(() => /^url\(/.test(getComputedStyle(document.querySelector('.page.active .pl-strip')).backgroundImage)));
const W = '.page.active [data-world="w2"]';
await swipe(W); await calm();
check('世界卡背面：从哪儿分出来的', (await has(W, 'turned')) && (await texts(W + ' .cb-branch .up')).join() === '世界线 1', (await texts(W + ' .cb-branch')).join());
await shot('m5-4-world');
await page.click('.page.active [data-world="w1"] .title');
await page.waitForSelector('dialog.record[open] .rhead-planet');
check('世界线像传送门一样打开', (await page.getAttribute('dialog.record[open]', 'data-enter')) === 'portal');
check('星球落到档案上，替身收走', (await calm()) && (await page.evaluate(() => getComputedStyle(document.querySelector('.rhead-planet')).visibility)) === 'visible');
await back(); await until(() => !document.querySelector('dialog[open]')); await settle(200);

/* 时间线 */
await page.click('.bottom .nav[data-go="timelinePage"]'); await page.waitForSelector('.page.active [data-event="e5"]'); await settle(700);
const lit = () => page.evaluate(() => ['e1', 'e5'].map((id) => Number(getComputedStyle(document.querySelector(`.page.active [data-event="${id}"] .event-dot`), '::after').opacity)));
const l0 = await lit();
await page.evaluate(() => { const s = document.querySelector('.page.active'); s.scrollTop = s.scrollHeight; }); await settle(400);
const l1 = await lit();
check('时间线滑到哪，亮到哪', (await page.evaluate(() => CSS.supports('animation-timeline: view()'))) ? l0[1] < 0.2 && l1[0] > 0.9 : true, JSON.stringify([l0, l1]));
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; }); await settle(300);
const E = '.page.active [data-event="e1"]';
await swipe(E); await calm();
check('剧情节点翻面：看得到谁在场，轨道上的圆点留在原处', (await has(E, 'turned')) && (await texts(E + ' .cb-faces small')).join() === '角色01' && (await page.evaluate((s) => { const e = document.querySelector(s); return !e.style.transform && /180deg/.test(e.querySelector('.turner').style.transform); }, E)));
await page.click('.page.active [data-event="e2"] h3'); await page.waitForSelector('dialog.record[open] .postmark');
check('剧情节点像信纸一样展开，盖着邮戳', (await page.getAttribute('dialog.record[open]', 'data-enter')) === 'unfold' && (await texts('.postmark b')).join() === '2');
await calm(); await back(); await until(() => !document.querySelector('dialog[open]'));

/* 项目 = 书 */
await page.click('.bottom .nav[data-go="homePage"]'); await settle(500);
await page.click('.page.active .project-card .title:has-text("星海旅人")');
const flew = await page.evaluate(() => !!document.querySelector('.book-flight'));
check('项目像书一样翻开', flew && (await until(() => document.querySelector('.page.active [data-project-tab]'))) && (await calm()));

/* 关系 */
await page.click('[data-project-tab="cp"]'); await page.waitForSelector('.page.active [data-rel="r1"]'); await settle(500);
await page.evaluate(() => document.querySelector('.page.active [data-rel="r1"]').scrollIntoView({ block: 'center' })); await settle(250);
const R = '.page.active [data-rel="r1"]';
await swipe(R); await calm();
check('关系卡背面：一路走来的阶段，现在在哪一步', (await texts(R + ' .cb-road li')).join() === '初见,试探,说破' && (await texts(R + ' .cb-road .now')).join() === '试探', (await texts(R + ' .cb-road li')).join());
await page.click('.page.active [data-rel="r2"] h3'); await page.waitForSelector('dialog.record[open] .ties-stage');
check('打开关系，两个人会碰到一起', await until(() => Number(document.querySelector('.ties-stage').dataset.met) >= 1));
await calm(); await settle(500);
const f = await center('.ts-one:nth-of-type(1) .face'), g = await center('.ts-one:nth-of-type(2) .face');
await touch('touchStart', f.x, f.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', f.x + ((g.x - f.x) * i) / 9, f.y); await settle(16); }
const pull = await page.evaluate(() => document.querySelector('.ts-one').style.transform);
await touch('touchEnd');
check('能把一个人拎过去，碰上又迸一次', !/translate3d\(0/.test(pull) && (await until(() => Number(document.querySelector('.ties-stage').dataset.met) >= 2)), pull);
await settle(1600);
const home = await center('.ts-one:nth-of-type(1) .face');
check('松手弹回原位', Math.abs(home.x - f.x) < 3 && Math.abs(home.y - f.y) < 3, JSON.stringify([f, home]));
await shot('m5-5-ties');
await back(); await until(() => !document.querySelector('dialog[open]')); await settle(200);

/* 参考图：放大看 */
const pic = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#7a8'; x.fillRect(0, 0, 300, 400); x.fillStyle = '#fff'; x.fillRect(100, 80, 100, 120); return c.toDataURL('image/jpeg', 0.7); });
for (const i of [1, 2]) { DB.character_reference_images.push({ id: 'g' + i, character_id: 'c01', project_id: 'p1', world_id: null, title: '图 ' + i, note: '', angle: '正脸', is_primary: i === 1, storage_path: 'x/g' + i, archived: false, created_at: '2026-01-0' + i }); DB.character_reference_previews.push({ image_id: 'g' + i, preview_data_uri: pic }); }
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1'); await until(() => document.querySelectorAll('.page.active .identity-card').length === 16); await settle(400);
await page.click('.page.active [data-char="c01"] h3'); await page.waitForSelector('.photo-tile img.ready'); await calm();
await page.evaluate(() => document.querySelector('.photo-tile').scrollIntoView({ block: 'center' })); await settle(200);
await page.click('.photo-tile .photo-frame >> nth=0'); await page.waitForSelector('.lightbox-stage img');
check('照片从小图飞成大图，替身收走', (await calm()) && (await page.evaluate(() => getComputedStyle(document.querySelector('.lightbox-stage')).visibility)) === 'visible');
await settle(400);
const st = await center('.lightbox-stage'), two = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: st.x - d, y: st.y, id: 1 }, { x: st.x + d, y: st.y, id: 2 }] });
const scale = () => page.evaluate(() => Number(document.querySelector('.lightbox-stage img').style.transform.match(/scale\(([\d.]+)/)?.[1] || 1));
const title = () => page.evaluate(() => document.querySelector('.lightbox-nav').textContent.match(/\d+ \/ \d+/)?.[0]);
await two('touchStart', 40); for (let i = 1; i <= 8; i++) { await two('touchMove', 40 + i * 9); await settle(16); } await two('touchEnd'); await settle(350);
const z = await scale(), t0 = await title();
check('双指能放大', z > 2 && (await has('.lightbox-stage', 'zoomed')), z);
await shot('m5-6-zoom');
const drag1 = async (dx) => { await touch('touchStart', st.x, st.y); for (let i = 1; i <= 6; i++) { await touch('touchMove', st.x + (dx * i) / 6, st.y); await settle(16); } await touch('touchEnd'); await settle(450); };
await drag1(-140);
check('放大时划是挪着看，不会换图', (await title()) === t0 && (await scale()) > 2);
for (let i = 0; i < 2; i++) { await touch('touchStart', st.x, st.y); await settle(30); await touch('touchEnd'); await settle(60); }
await settle(400);
check('双击缩回原样', (await scale()) === 1 && !(await has('.lightbox-stage', 'zoomed')), await scale());
await drag1(-150);
check('没放大时左右划换一张', (await title()) !== t0, await title());
},

/* ---------- 7 手机系统字号调大 1.4 倍：字不能冲出卡片、卡片不能冲出屏幕；切页收尾时旧页不能闪回来 ---------- */
async big() {
/** 页面还在滑进来就量，量到的是半路上的样子：等它真的停稳 */
const still = (id) => until((id) => (!id || document.querySelector('.page.active')?.id === id) && ![...document.querySelectorAll('.page')].some((p) => p.getAnimations().some((a) => a.pending || a.playState === 'running')), id, 8000);
const nav = async (id, ms = 700) => { await page.click(`.bottom .nav[data-go="${id}"]`); await settle(ms); await still(id); };
check('量出了字号放大的倍数', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tz').trim() === '1.4' && document.documentElement.hasAttribute('data-big-text')));
const burst = () => page.evaluate(() => {
  const out = [], root = document.querySelector('dialog[open]') || document.querySelector('.space') || document.querySelector('.page.active');
  const name = (e) => (e.className?.baseVal ?? e.className) + '「' + (e.textContent || '').trim().slice(0, 10) + '」';
  const inScroller = (e) => { for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true; return false; };
  for (const e of [...root.querySelectorAll('*'), ...document.querySelectorAll('.top *, .bottom *')]) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
    if ((r.right > innerWidth + 1 || r.left < -1) && !inScroller(e)) out.push('出屏 ' + name(e));
    if (e.closest('.sc-tags')) continue;
    if (!e.matches('.card, .event-card, .sc-card, .panel, .rrow, .shelf-card, .drawer, button:not(.icon):not(.cdrawer), .cd-plate')) continue;
    for (const k of e.querySelectorAll('h2, h3, b, p, span, small, .kind, .title, .desc')) {
      if (k.closest('.card-back, [aria-hidden="true"]') || !k.textContent.trim()) continue;
      const q = k.getBoundingClientRect();
      if (q.height && (q.bottom > r.bottom + 1 || q.top < r.top - 1 || q.right > r.right + 1)) { out.push('冲出 ' + name(e)); break; }
    }
  }
  return [...new Set(out)].slice(0, 5).join('；');
});
const whole = async (what) => { const x = await burst(); await shot('m7-' + results.length); check(what + '：没有东西冲出去', !x, x); };
await whole('书房');
await page.evaluate(() => { const p = document.querySelector('.page.active'); p.scrollTop = p.scrollHeight; }); await settle(300); await whole('书房最下面');
await nav('worldPage'); await whole('世界');
await nav('timelinePage'); await whole('时间线');
await nav('peoplePage', 1200); await whole('人物横版');
const row = await page.evaluate(() => { const c = document.querySelector('.page.active .identity-card.flat'), d = c.querySelector('.desc'); const r = c.getBoundingClientRect(), q = d.getBoundingClientRect(); return [r.height, q.bottom - r.bottom]; });
check('横版卡片长高了，两行说明都放得下', row[0] > 115 && row[0] < 150 && row[1] < 0, row);
await page.click('[data-view="tile"]'); await settle(500); await whole('小卡牌'); await page.click('[data-view="flat"]');
await nav('archivePage'); await whole('档案馆');
await nav('homePage'); await page.evaluate(() => [...document.querySelectorAll('.project-card')].find((e) => e.textContent.includes('星海旅人')).click()); await settle(900);
for (const [t, n] of [['timeline', '项目时间线'], ['people', '项目人物'], ['cp', '项目 CP'], ['worlds', '项目世界线'], ['archive', '资料柜']]) { await page.click(`[data-project-tab="${t}"]`); await settle(500); await whole(n); }
await nav('peoplePage'); await page.click('.page.active [data-char] >> nth=0'); await settle(900); await whole('人物档案'); await back(); await settle(400);
await page.click('.pgroup-head .sort-open'); await settle(500); await whole('整理面板'); await back(); await settle(400);

// 动画撤掉的那一瞬间，正在退场的旧页必须已经藏好；不然主线程一忙就会整页闪回来
await page.evaluate(() => {
  window.__flash = [];
  const cancel = Animation.prototype.cancel;
  Animation.prototype.cancel = function () { cancel.call(this); const el = this.effect?.target; if (el?.matches?.('.page.behind') && getComputedStyle(el).display !== 'none') window.__flash.push(el.dataset.page); };
});
for (const id of ['archivePage', 'peoplePage', 'worldPage', 'homePage']) await nav(id, 600);
await page.click('.page.active .project-card'); await settle(700); await back(); await settle(700);
check('切页收尾时旧页不会闪回来', (await page.evaluate(() => window.__flash.join())) === '', await page.evaluate(() => window.__flash.join()));
check('切完只剩一页看得见', (await page.evaluate(() => [...document.querySelectorAll('.page')].filter((e) => getComputedStyle(e).display !== 'none').length)) === 1);

// 纵览的五个场景：标题、按钮、信息卡都得在屏幕里
await page.click('.hero .lookaround');
for (const [id, n] of [[null, '宇宙'], ['worldPage', '星系'], ['timelinePage', '时光隧道'], ['peoplePage', '卡牌塔'], ['archivePage', '图书馆']]) {
  if (id) await page.click(`.bottom .nav[data-go="${id}"]`);
  await until(() => window.__miScene?.probe().fade === 1 && document.querySelector('.space')); await settle(500); await whole('纵览·' + n);
  if (id !== 'timelinePage') { await tapScene(); await until(() => document.querySelector('.sc-card')); await settle(400); await whole('纵览·' + n + '的信息卡'); }
}
await page.click('.sc-exit');
},

/* ---------- 8 档案模式的两件大家具：时间线胶片、资料柜 ---------- */
async shelf() {
const slide = (k, lane = '') => page.evaluate(([k, lane]) => { const i = document.querySelector(`.page.active ${lane} .scrub input`); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, k); i.dispatchEvent(new Event('input', { bubbles: true })); }, [k, lane]);
const W1 = '.lane[data-world="w1"]', reel = () => page.evaluate((s) => { const r = document.querySelector('.page.active ' + s + ' .reel'); return { left: r.scrollLeft, n: r.querySelectorAll('.turner').length, all: r.children.length, no: r.parentElement.querySelector('.scrub-no')?.textContent }; }, W1);
await page.click('.bottom .nav[data-go="timelinePage"]');
await until(() => document.querySelectorAll('.page.active .reel .turner').length > 8); await settle(700);
const r0 = await reel();
check('每条世界线一卷胶片，位置全占好，只画手边几格', (await page.evaluate(() => document.querySelectorAll('.page.active .lane').length)) === 2 && r0.n < 20 && r0.all === 40 && r0.no === '1 / 40', JSON.stringify(r0));
check('在场的人叠成一排小头像，放不下的写 +几', (await page.evaluate(() => [document.querySelectorAll('[data-event="e1"] .cast .face').length, document.querySelector('[data-event="e1"] .cast em')?.textContent].join())) === '4,+2');
await swipe('.page.active [data-event="e1"]'); await settle(900);
const r1 = await reel();
check('横着划是往后翻，不翻面', r1.left > 200 && !(await page.$('.page.active .turned')) && r1.no !== '1 / 40', JSON.stringify(r1));
await slide(30, W1); await settle(500);
const r2 = await reel(), x31 = await page.evaluate(() => document.querySelector('[data-event="e31"]')?.offsetLeft - document.querySelector('.page.active .lane[data-world="w1"] .reel').scrollLeft);
check('拨滑杆直接到第 31 格', r2.no === '31 / 40' && Math.abs(x31 - 15) < 3, JSON.stringify([r2, x31]));
await shot('m8-1-reel');
await page.evaluate(() => document.querySelector('.page.active').classList.add('stashed')); await settle(300); await page.evaluate(() => document.getElementById('timelinePage').classList.remove('stashed')); await settle(400); // 上面盖了别的页又退回来
const r3 = await reel(), seen = await page.evaluate(() => { const c = document.querySelector('[data-event="e31"]'); return !!c.querySelector('.turner') && Math.abs(c.getBoundingClientRect().left - 15) < 3; });
check('盖住再回来，还停在那一格', r3.no === '31 / 40' && seen, JSON.stringify(r3));
await slide(0, W1); await settle(500);
const a = await center('.page.active [data-event="e1"]'), b = await center('.page.active [data-event="e2"]');
await drag(a, { x: b.x, y: b.y }); await settle(200);
check('胶片里也能长按拖着排', (await order('.page.active ' + W1 + ' .event-card', 'event')).slice(0, 2).join() === 'e2,e1' && DB.timeline_events[0].story_order === 1, (await order('.page.active ' + W1 + ' .event-card', 'event')).slice(0, 3).join());
await slide(0, W1); await settle(900);
const c = await center('.page.active [data-event="e2"]');
await drag(c, { x: 384, y: c.y }, { stay: 900, drop: false });
check('拖到右边上，胶片自己往后滚', (await reel()).left > 150, JSON.stringify([c, await reel(), !!(await page.$('.sort-ghost'))]));
await touch('touchEnd'); await settle(400);

/* 只看一条线：竖着读 */
await page.click('.page.active ' + W1 + ' .lane-turn');
await until(() => document.querySelector('.page.active .lane.tall .lane-list')); await settle(500);
check('换成竖着读，只剩这一条', (await page.inputValue('.page.active select[aria-label="世界线"]')) === 'w1' && (await page.evaluate(() => document.querySelectorAll('.page.active .lane').length)) === 1);
await slide(33); await settle(600);
const at = await page.evaluate(() => { const bar = document.querySelector('.page.active .scrub').getBoundingClientRect(), card = document.querySelectorAll('.page.active .event-card')[33].getBoundingClientRect(); return { gap: card.top - bar.bottom, bar: bar.top, no: document.querySelector('.page.active .scrub-no').textContent }; });
check('竖着读也能一下跳到第 34 个，滑杆贴在顶上', at.gap > 0 && at.gap < 30 && at.bar > 40 && at.no === '34 / 40', JSON.stringify(at));
await shot('m8-2-tall');
await page.click('.page.active .lane-turn'); await until(() => document.querySelectorAll('.page.active .lane').length === 2);
check('再点一下回到全部世界线', (await page.inputValue('.page.active select[aria-label="世界线"]')) === 'all');

/* 资料柜 */
await page.click('.bottom .nav[data-go="homePage"]'); await settle(500);
await page.click('.page.active .project-card .title:has-text("星海旅人")'); await page.waitForSelector('.page.active [data-project-tab="archive"]'); await settle(900);
await page.click('[data-project-tab="archive"]'); await page.waitForSelector('.page.active .chest'); await settle(700);
const out = () => page.evaluate(() => [...document.querySelectorAll('.cdrawer.out')].map((e) => e.dataset.cab).join());
check('八个抽屉，先拉开第一个有东西的', (await page.evaluate(() => document.querySelectorAll('.cdrawer').length)) === 8 && (await out()) === 'threads' && (await texts('.cab-tray .title')).join() === '对岸回应的人是谁', await out());
await page.click('[data-cab="chapters"]'); await until(() => document.querySelectorAll('.cab-tray [data-table="chapters"]').length >= 30); await settle(500);
check('点哪个拉开哪个，只摆这个项目的', (await out()) === 'chapters' && (await texts('.cab-tray .count-line'))[0] === '34 份' && (await texts('[data-cab="chapters"] small'))[0] === '34', (await texts('.cab-tray .count-line'))[0]);
await shot('m8-3-cabinet');
await page.click('.sigtabs button:has-text("番外")'); await settle(300);
check('索引签按种类分', (await texts('.cab-tray .count-line'))[0] === '12 份', (await texts('.cab-tray .count-line'))[0]);
await page.fill('.cab-tray .filterbar input', '第4章'); await settle(400);
check('抽屉里能直接搜', (await texts('.cab-tray .title')).join() === '第4章 潮声', (await texts('.cab-tray .title')).join());
await page.click('.cab-tray .archive-card'); await page.waitForSelector('dialog.record[open]'); check('点卡片打开全文', true); await back(); await settle(300);
await page.click('[data-cab="quotes"]'); await settle(300);
check('空抽屉也说一声', /还没有档案/.test((await texts('.cab-tray .empty'))[0] || ''), (await texts('.cab-tray'))[0]);
},

/* ---------- 9 纵览模式：宇宙、星系、时光隧道、卡牌塔、图书馆 ---------- */
async space() {
const sc = () => page.evaluate(() => { const p = window.__miScene?.probe(); if (p) delete p.spots; return p; });
const ready = (kind) => until((k) => { const p = window.__miScene?.probe(); return p && p.kind === k && p.fade === 1 && !window.__miScene.stage.swap; }, kind, 8000);
const card = () => page.evaluate(() => document.querySelector('.sc-card h2')?.firstChild.textContent || null);
const active = () => page.evaluate(() => document.querySelector('.page.active')?.id);
const go = (id) => page.click(`.bottom .nav[data-go="${id}"]`);
await page.click('.hero .lookaround');
check('书房进来是宇宙：一个项目一团星系', (await ready('home')) && (await sc()).count === 3 && (await page.evaluate(() => document.querySelector('main').inert && document.documentElement.hasAttribute('data-overview') && document.querySelector('meta[name="theme-color"]')?.content === '#0b0915')), JSON.stringify(await sc()));
const f0 = (await sc()).frames;
check('画面在动', await until((f) => window.__miScene.probe().frames - f > 4, f0), (await sc()).frames - f0);
await settle(1200); await shot('m9-1-universe');
await page.evaluate(() => { window.__miScene.stage.nextFall = 1e9; window.__miScene.stage.falls = []; }); await page.touchscreen.tap(20, 130);
check('点空的地方：划过一颗流星，什么也没选中', (await until(() => window.__miScene.stage.falls.length > 0, null, 3000)) && !(await sc()).on);
await tapScene('p1'); await settle(900);
check('点一团星系，报上名字', (await card()) === '星海旅人', await card());
await page.click('.sc-main');
check('飞进去是星系：一条世界线一颗星球', (await ready('worlds')) && (await sc()).count === 3);
await settle(700); await shot('m9-2-galaxy');
await tapScene('w1'); await settle(900);
check('点一颗星球，报上名字和节点数', (await card()) === '世界线 1' && /40 个节点/.test((await texts('.sc-kind'))[0]), await card());
check('选中的星球身后也有特效', await until(() => document.querySelector('.space > .fx-held canvas.up'), null, 9000));
await page.click('.sc-side:has-text("进时间线")');
check('进时间线是时光隧道', (await ready('timeline')) && (await sc()).count === 40 && (await sc()).world === 'w1', JSON.stringify(await sc()));
await page.click('.ride .sc-turn[aria-label="下一段"]'); await until(() => { const p = window.__miScene.probe(); return p.at === 1 && Math.abs(p.pos - 1) < 0.1; });
check('往后走一段', (await sc()).at === 1 && /^2/.test((await texts('.ride-no'))[0]), JSON.stringify(await sc()));
await page.evaluate(() => { const i = document.querySelector('.ride input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 25); i.dispatchEvent(new Event('input', { bubbles: true })); });
await until(() => Math.abs(window.__miScene.probe().pos - 25) < 0.1, null, 6000);
check('拖刻度尺飞到第 26 段', (await sc()).at === 25 && Math.abs((await sc()).pos - 25) < 0.1, JSON.stringify(await sc()));
await shot('m9-3-tunnel');
await page.click('.ride .sc-main'); await page.waitForSelector('dialog.record[open]'); await settle(400);
const f1 = (await sc()).frames; await settle(400);
check('看全文时隧道停下来，不白耗电', /节点 26/.test((await texts('dialog.record[open]'))[0]) && (await sc()).frames - f1 <= 1, (await sc()).frames - f1);
await back(); await until(() => !document.querySelector('dialog[open]'));
check('返回键：先合上全文，还在隧道里', (await sc()).kind === 'timeline');
await back(); check('再返回：回到星系', await ready('worlds'));
for (let i = 0; i < 2 && (await sc())?.kind === 'worlds'; i++) { await back(); await settle(300); }
check('再返回：回到宇宙', await ready('home'), JSON.stringify(await sc()));
for (let i = 0; i < 2 && (await page.$('.space')); i++) { await back(); await settle(300); }
check('最后回到书房，页面能点了', !(await page.$('.space')) && (await active()) === 'homePage' && !(await page.evaluate(() => document.querySelector('main').inert || document.documentElement.hasAttribute('data-overview'))), await active());

/* 底部导航在纵览里是换场景 */
await page.click('.hero .lookaround'); await ready('home');
await go('peoplePage');
check('人物是卡牌塔', (await ready('people')) && (await sc()).count === 22, JSON.stringify(await sc()));
const plate = () => page.evaluate(() => document.querySelector('.plate-who b')?.textContent || null);
check('正前方是谁，下面写着谁', !!(await plate()) && /1 \/ 22/.test((await texts('.plate-who small'))[0]), (await texts('.plate-who'))[0]);
const rail = await page.evaluate(() => { const r = document.querySelector('.lift').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y, h: r.height }; }), n0 = await plate();
await page.mouse.move(rail.x, rail.y + 20); await page.mouse.down(); await page.mouse.move(rail.x, rail.y + rail.h * 0.6, { steps: 4 });
check('按住电梯：旁边报出是谁', !!(await page.$('.lift-say'))); await page.mouse.up();
check('电梯停到那一层', await until((n) => { const p = window.__miScene.probe(), i = Number(document.querySelector('.lift').getAttribute('aria-valuenow')); return i > 8 && document.querySelector('.plate-who b')?.textContent !== n && Math.abs(p.speed || 0) < 9; }, n0, 6000), await plate());
await page.click('.plate-luck');
check('抽一张：塔转起来，停下就飞出一张', (await until(() => window.__miScene.probe().rolling, null, 3000)) && (await until(() => window.__miScene.probe().on && !window.__miScene.probe().rolling, null, 9000)) && !!(await card()), JSON.stringify(await sc()));
await settle(600);
const drag = async (dx, dy) => { await page.mouse.move(206, 330); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(206 + (dx * i) / 6, 330 + (dy * i) / 6); await page.mouse.up(); };
const o1 = (await sc()).on; await drag(-130, 0); check('手里这张往左划：换下一张', await until((o) => { const p = window.__miScene.probe(); return p.on && p.on !== o; }, o1, 3000));
await drag(0, 150); check('往下一划：放回塔上', (await until(() => !window.__miScene.probe().on, null, 3000)) && !!(await until(() => document.querySelector('.plate'))));
await settle(700);
await tapScene(); await settle(900);
check('点一张卡，飞到眼前', !!(await sc()).on && /角色|客人|奥托/.test(await card()), await card());
check('手里这张身后亮起 TA 的特效', await until(() => document.querySelector('.space > .fx-held canvas.up'), null, 9000));
check('放大招要拓的画面，画布能当场再画一帧，也说得出手里那张卡在哪儿', await page.evaluate(() => { const c = document.querySelector('.space > canvas'), t = document.createElement('canvas'); t.width = t.height = 40; const g = t.getContext('2d'); c.mi.still(); g.drawImage(c, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data, h = c.mi.held(); let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i] + d[i + 1] + d[i + 2]); return m > 200 && h && h.w > 100 && h.h > h.w && h.x > 60 && h.x < innerWidth - 60; }));
await page.click('.sc-cast'); check('在纵览里也能放一招，放完还在原地', (await until(() => document.querySelector('.cast-all.go'))) && (await until(() => !document.querySelector('.cast-all'), null, 9000)) && !!(await sc()).on);
await shot('m9-4-tower');
await page.evaluate(() => window.__miScene.stage.scene.focus(null)); await page.evaluate(() => { const st = window.__miScene.stage.scene; st.jump(0); }); await settle(300);
for (let i = 0; i < 22 && !(await page.$('.kin button')); i++) { await page.evaluate(() => window.__miScene.stage.scene.step(1)); await settle(120); }
const k1 = await page.evaluate(() => document.querySelector('.kin button')?.dataset.kin); if (k1) await page.click('.kin button');
check('点“有关的人”：换成 TA 的卡，也飞过来', !!k1 && (await until((k) => window.__miScene.probe().on === k, k1, 3000)), k1);
await settle(700);
const on = (await sc()).on; await page.click('.sc-turn[aria-label="下一个"]'); await settle(700);
check('左右换一张', (await sc()).on !== on && !!(await sc()).on);
await page.click('.sc-side:has-text("拿起来看")'); check('能接着拿起来鉴赏', await until(() => document.querySelector('dialog.cardstage[open]'))); await settle(500); await back(); await until(() => !document.querySelector('dialog[open]'));
await page.selectOption('.sc-pick select', 'p2');
check('换个项目看', (await ready('people')) && (await until(() => window.__miScene.probe().count === 6)), JSON.stringify(await sc()));
await go('archivePage');
check('档案馆是图书馆', (await ready('archive')) && (await sc()).at === 0);
await page.selectOption('.sc-pick select', 'all'); await until(() => window.__miScene.probe().books === 36); await ready('archive'); await settle(900);
check('章节一排书架，一章一本', (await sc()).books === 36, JSON.stringify(await sc()));
await tapScene(); await until(() => window.__miScene.probe().k > 0.98); 
check('抽一本出来翻开', !!(await sc()).on && (await sc()).k > 0.98 && !!(await page.$('.sc-card.slim')), JSON.stringify(await sc()));
await shot('m9-5-library');
await page.click('.sc-main'); await page.waitForSelector('dialog.record[open]'); check('看全文', /潮声/.test((await texts('dialog.record[open]'))[0])); await back(); await until(() => !document.querySelector('dialog[open]'));
await back(); await until(() => window.__miScene.probe().k < 0.02); check('返回键把书放回去', !(await sc()).on && (await sc()).kind === 'archive');
const bk = await spotOf(); await quickTap(bk.x, bk.y, 900);
check('画面卡住的时候点一下，也算点到', await until(() => window.__miScene.probe().on), JSON.stringify(await sc()));
await back(); await until(() => window.__miScene.probe().k < 0.02);
await page.click('[data-case="threads"]'); await until(() => document.querySelector('[data-case="threads"].on')); await settle(900);
check('点铭牌走到那一排', (await sc()).books === 1, JSON.stringify(await sc()));
await page.click('.sc-exit'); await until(() => !document.querySelector('.space')); await settle(500);
check('回档案模式，停在刚才那一栏', (await active()) === 'archivePage', await active());

/* 动效关掉也能用；没有显卡就老实说 */
await page.evaluate(() => { document.documentElement.dataset.miMotion = 'off'; });
await page.click('.page.active .lookaround'); check('从档案馆直接进图书馆', await ready('archive')); await page.click('.sc-exit'); await until(() => !document.querySelector('.space'));
/* 手机不认某种光效：少画一种，别的照常；整个画不下去：退回档案模式，不留黑屏 */
await page.evaluate(() => { const P = WebGL2RenderingContext.prototype, src = P.shaderSource; window.__src = src; P.shaderSource = function (s, t) { return src.call(this, s, /uTurn|uHole/.test(t) ? t + '坏' : t); }; });
await page.click('.page.active .lookaround'); await ready('archive'); const f2 = (await sc()).frames;
check('手机不认的光效就不画，别的照常', await until((f) => window.__miScene.probe().frames - f > 3, f2));
const errs = errors.length;
await page.evaluate(() => { WebGL2RenderingContext.prototype.shaderSource = window.__src; window.__miScene.stage.scene.draw = () => { throw new Error('试一下半路出错'); }; });
check('半路画不下去：说一声，回档案模式', (await toast(/没画出来/)) && (await until(() => !document.querySelector('.space'))) && (await active()) === 'archivePage'); errors.length = errs;
await settle(500);
await page.evaluate(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...x) { return k === 'webgl2' ? null : get.call(this, k, ...x); }; });
await page.click('.page.active .lookaround');
check('手机画不了就留在档案模式，说一声', (await toast(/档案模式/)) && !(await page.$('.space')) && (await active()) === 'archivePage');
},
};

/* ---------- 10 换封面，和散在各处的小反馈 ---------- */
PARTS.touch = async () => {
const A = '.page.active [data-char="c01"]';
const buzzed = () => page.evaluate(() => window.__buzz.splice(0));
await page.evaluate(() => localStorage.setItem('mi_flip_hint', '1'));

/* 下拉同步 */
check('同步好了，按钮打个勾再变回去', (await until(() => !document.querySelector('.icon.mark-ok'))) && (await page.isEnabled('[aria-label="同步档案"]')));
const pull = async (from, far, steps = 12) => { await touch('touchStart', 200, from); for (let i = 1; i <= steps; i++) { await touch('touchMove', 200, from + (far * i) / steps); await settle(16); } };
await buzzed();
await pull(300, 50); await touch('touchEnd'); await settle(700);
check('拉得不够就弹回去，不同步', (await page.getAttribute('.pull', 'data-step')) === 'pull' && !(await page.evaluate(() => document.querySelector('.page.active').style.transform)) && !(await has('.pull', 'show')));
await pull(300, 180);
check('拉够了会提示松手', (await page.getAttribute('.pull', 'data-step')) === 'ready' && /松手/.test((await texts('.pull small'))[0]) && (await page.evaluate(() => document.querySelector('.page.active').scrollTop)) === 0);
await shot('m10-1-pull');
calls = [];
await touch('touchEnd');
check('松手就去云端看一眼', (await until(() => document.querySelector('.pull').dataset.step === 'done')) && /最新/.test((await texts('.pull small'))[0]) && calls.includes('GET app_meta'), calls.join());
await shot('m10-2-pulled');
check('看完页面自己回去', await until(() => !document.querySelector('.pull.show') && !document.querySelector('.page.active').style.transform));
check('拉到位、办成了，手上都有反应', ((b) => b.includes('tick') && b.includes('done'))(await buzzed()));
await touch('touchStart', 200, 640); for (let i = 1; i <= 10; i++) { await touch('touchMove', 200, 640 - i * 30); await settle(16); } await touch('touchEnd');
check('往上翻还是照常翻页', await until(() => document.querySelector('.page.active').scrollTop > 120));
await settle(700);
const was = await page.evaluate(() => document.querySelector('.page.active').scrollTop);
await pull(300, 60);
check('不在最顶上时往下划，是翻页不是同步', await until((y) => document.querySelector('.page.active').scrollTop < y - 20, was) && !(await has('.pull', 'show')));
await touch('touchEnd'); await settle(500);
await page.click('.bottom .nav[data-go="homePage"]');
check('在这一页再点一下底栏，回到最顶上', await until(() => document.querySelector('.page.active').scrollTop === 0));
await settle(300);
network = 'offline';
await pull(300, 180); await touch('touchEnd');
check('没网就老实说没连上', await until(() => document.querySelector('.pull').dataset.step === 'bad' && document.querySelector('.icon.mark-bad')));
network = 'online';
await until(() => !document.querySelector('.pull.show'));

/* 小饭团 */
await page.evaluate(() => document.querySelector('.rice').scrollIntoView({ block: 'center' })); await settle(300);
await page.click('.page.active .rice[data-rice="clear"]');
check('空的地方有小饭团，戳一下会搭话', !!(await texts('.rice-say'))[0]);
await shot('m10-3-rice');

await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('.page.active select', 'p1');
await until((s) => document.querySelector(s), A);

/* 提示叠放、划走 */
await until(() => !document.querySelector('.toast-in'));
await page.evaluate(() => { window.__slow = true; });
await page.click(A); await page.waitForSelector('dialog.record[open] .album .photo-tile'); await settle(500);
for (const n of [1, 2]) { await page.click(`.photo-tile:nth-child(${n}) .photo-frame`); await page.waitForSelector('.lightbox-tools'); await page.click('.lightbox-tools .toggle'); await toast(n === 1 ? /不再是重点/ : /设成重点/); await back(); await until(() => document.querySelectorAll('dialog[open]').length === 1); }
const stack = await page.$$('.toast-in');
check('几条提示会叠起来', stack.length === 2, stack.length);
await shot('m10-8-toasts');
check('弹层开着时提示在顶上，不压住按钮', await page.evaluate(() => { const b = document.querySelector('.toast').getBoundingClientRect(), d = document.querySelector('dialog.record').getBoundingClientRect(); return b.top >= 0 && b.top < d.top; }));
check('弹层开着，提示也摸得到', await until(() => { const b = document.querySelector('.toast-in:last-child').getBoundingClientRect(); return !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.toast-in'); }));
const last = await center('.toast-in:last-child');
await touch('touchStart', last.x, last.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', last.x + i * 16, last.y); await settle(16); } await touch('touchEnd');
check('划一下就走，另一条还在', await until(() => { const l = document.querySelectorAll('.toast-in'); return l.length === 1 && /不再是重点/.test(l[0].textContent); }));
await page.click('.toast-in');
check('点一下也走', await until(() => !document.querySelector('.toast-in')));
await page.click('.photo-tile:nth-child(1) .photo-frame'); await page.waitForSelector('.lightbox-tools'); await page.click('.lightbox-tools .toggle'); await toast(/设成重点/);
await back(); await until(() => document.querySelectorAll('dialog[open]').length === 1); await back(); await until(() => !document.querySelector('dialog[open]'));
check('弹层收了，提示不会跟着一起没', await page.evaluate(() => { const b = document.querySelector('.toast-in')?.getBoundingClientRect(); return !!b && b.width > 60 && document.querySelector('.toast').parentNode === document.body; }));
await page.click('.toast-in'); await page.evaluate(() => { window.__slow = false; });

/* 日夜切换、震动开关 */
// 漫开那一下：圈里从第一帧起就是新颜色（不是半路上的灰），网页外面那两条由外壳接着画同一个圆
await page.evaluate(() => { window.__wash = []; window.__MI_SHELL__ = { ...window.__MI_SHELL__, washBars: (o) => { window.__wash.push(o); return true; } }; const A = Element.prototype.animate; Element.prototype.animate = function (k, o) { const a = A.call(this, k, o); if (o?.pseudoElement) { const css = getComputedStyle(document.documentElement); window.__mid = { bg: css.backgroundColor, theming: document.documentElement.classList.contains('theming') }; } return a; }; });
await page.click('#miThemeBtn');
check('切到星夜，颜色从按钮那里漫开', (await until(() => document.documentElement.dataset.miTheme === 'night')) && (await until(() => !document.documentElement.classList.contains('theming'))));
check('光圈里一开始就是夜色，上下那两条也接上了', await page.evaluate(() => { const w = window.__wash[0]; return window.__mid?.theming && window.__mid.bg === 'rgb(23, 22, 33)' && window.__wash.length === 1 && w.color === '#171621' && w.x > 0 && w.x < 1 && w.r * innerWidth > innerHeight && document.querySelector('meta[name="theme-color"]').content === '#171621'; }), JSON.stringify(await page.evaluate(() => [window.__mid, window.__wash])));
await page.click('#miSettingsBtn'); await page.waitForSelector('#miHaptic'); await settle(400);
await page.click('#miHaptic button:last-child'); await settle(80); await buzzed();
await page.click('#miMotion button:nth-child(2)'); await settle(120);
check('设置里关掉震动就不震了', (await buzzed()).length === 0);
await page.click('#miHaptic button:first-child');
check('打开时当场震一下', (await until(() => window.__buzz.includes('tap'))));
await page.click('#miMotion button:nth-child(3)');
await page.click('[role=radio]:has-text("云笺")');
check('动效关掉时，颜色直接换', await page.evaluate(() => document.documentElement.dataset.miTheme === 'paper' && !document.documentElement.classList.contains('theming')));
await back(); await until(() => !document.querySelector('dialog[open]'));
await page.click('.bottom .nav[data-go="homePage"]'); await page.evaluate(() => document.querySelector('.page.active').scrollTo(0, 0)); await settle(150);
await pull(300, 180); await touch('touchEnd');
check('动效关掉也能下拉同步', (await until(() => document.querySelector('.pull').dataset.step === 'done')) && (await until(() => !document.querySelector('.pull.show'))));
};

PARTS.cover = async () => {
const A = '.page.active [data-char="c01"]';
const buzzed = () => page.evaluate(() => window.__buzz.splice(0));
const pick = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}').c01, 'mi12_' + USER.id + '_covers');
/** 图在框里露出来的那一块（按图上的比例）：眼睛那一点（0.5, 0.41 上下）还在不在里面 */
const eyes = (sel) => page.evaluate((s) => { const im = document.querySelector(s), b = im.parentElement.getBoundingClientRect(), r = im.getBoundingClientRect(), a = im.naturalWidth / im.naturalHeight, w = Math.max(r.width, r.height * a), h = w / a, [px, py] = getComputedStyle(im).objectPosition.split(' ').map((v) => parseFloat(v) / 100), x = r.left + (r.width - w) * px + w * 0.5, y = r.top + (r.height - h) * py + h * 0.41; return x > b.left && x < b.right && y > b.top && y < b.bottom; }, sel);
await page.evaluate(() => localStorage.setItem('mi_flip_hint', '1'));

/* 档案海报、换封面 */
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('.page.active select', 'p1');
await until((s) => document.querySelector(s + ' .face img'), A);
await page.click(A);
await page.waitForSelector('dialog.record[open] .poster img');
await calm(); await settle(500);
check('档案顶上是他的封面海报', await page.evaluate(() => { const p = document.querySelector('.poster').getBoundingClientRect(), d = document.querySelector('dialog.record').getBoundingClientRect(); return p.height > 200 && Math.abs(p.top - d.top) < 3 && Math.abs(p.width - d.width) < 4; }));
check('相册里标出哪张是封面', (await page.$$('.photo-cover')).length === 1);
await shot('m10-4-poster');
await page.click('.poster-swap');
await page.waitForSelector('dialog.cover-pick[open] .cv-stage img');
check('没指定过时，先是“自动挑”', (await has('.cv-thumb.auto', 'on')) && (await page.$$('.cv-thumb[data-image]')).length === 4 && (await pick()) === undefined);
await page.click('.cv-thumb[data-image="im3"]');
await until(() => document.querySelector('.cv-stage img')?.naturalWidth === 1200);
await settle(400);
const st = await center('.cv-stage'), look = () => page.evaluate(() => document.querySelector('.cv-stage img').style.objectPosition);
await touch('touchStart', st.x, st.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', st.x + i * 5, st.y); await settle(16); }
check('按着拖能挪图，出来三等分的线', !!(await look()) && (await has('.cv-stage', 'held')), await look());
await touch('touchEnd');
const at0 = await look();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: st.x - 30, y: st.y - 40, id: 0 }, { x: st.x + 30, y: st.y - 40, id: 1 }] });
for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: st.x - 30 - i * 3, y: st.y - 40, id: 0 }, { x: st.x + 30 + i * 3, y: st.y - 40, id: 1 }] }); await settle(16); }
await touch('touchEnd');
const zoom = await page.evaluate(() => Number(document.querySelector('.cv-zoom input').value));
check('双指放大，滑杆跟着走', zoom > 1.4 && zoom < 2.2, zoom);
await page.click('.cv-zoom .textbtn');
check('“摆回去”恢复原样', !(await look()) && (await page.isDisabled('.cv-zoom .textbtn')) && !!at0);
await page.click('.cv-thumb[data-image="im4"]'); await until(() => document.querySelector('.cv-stage img')?.naturalWidth === 800); await settle(300);
await page.fill('.cv-zoom input', '1.9'); await settle(100);
check('放大以后，大卡、人物卡、小头像里都看得到脸', (await eyes('.cv-stage img')) && (await eyes('.cv-side .face-l img')) && (await eyes('.cv-round img')));
await settle(500); await shot('m10-5-cover');
await buzzed();
await page.click('.cv-foot .primary');
check('就用这张：海报、头像、相册的标记一起换', (await toast(/封面换好了/)) && (await until(() => !document.querySelector('dialog.cover-pick[open]') && document.querySelector('.photo-tile:nth-child(2) .photo-cover, .photo-tile:nth-child(3) .photo-cover, .photo-tile:nth-child(4) .photo-cover'))) && (await pick()).id === 'im4' && (await pick()).z === 1.9 && (await eyes('.poster img')) && (await eyes('.rhead-face .face img')), JSON.stringify(await pick()));
check('换好了手上有反应', (await buzzed()).includes('done'));
await calm(); await settle(500); await shot('m10-6-changed');
await page.evaluate(() => { document.querySelector('dialog.record').scrollTop = 160; }); await settle(200);
check('往下翻，海报走得慢一点还会淡出', await page.evaluate(() => { const e = getComputedStyle(document.querySelector('.poster-in')); return Number(e.opacity) < 0.8 && e.transform !== 'none'; }));
check('顶上的细线告诉你读到哪了', await page.evaluate(() => { const g = document.querySelector('dialog.record .grab'), c = getComputedStyle(g, '::after'), k = Number(/matrix\(([\d.]+)/.exec(c.transform)?.[1]); return k > 0.02 && k < 1 && g.getBoundingClientRect().top + parseFloat(c.top) >= document.querySelector('dialog.record').getBoundingClientRect().top - 0.5; }));
await page.evaluate(() => { document.querySelector('dialog.record').scrollTop = 0; });
await page.click('.rhead-face'); await page.waitForSelector('dialog.cardstage[open] .cs-cover'); await settle(400);
check('拿起来看的那张卡，取景也一样', await eyes('.cs-art img'));
await page.click('.cs-cover'); await page.waitForSelector('dialog.cover-pick[open]'); await settle(400);
check('从卡牌里也能换，打开就是现在这张', await has('.cv-thumb[data-image="im4"]', 'on') && (await page.inputValue('.cv-zoom input')) === '1.9');
await page.click('.cv-thumb.auto'); await page.click('.cv-foot .primary');
check('交还给自动挑', (await toast(/自动挑/)) && (await until(() => !document.querySelector('dialog.cover-pick[open]'))) && (await pick()) === undefined);
await back(); await until(() => !document.querySelector('dialog.cardstage[open]'));
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 没有参考图的人：没有海报，但入口还在 */
await page.click('.page.active [data-char="c03"]'); await page.waitForSelector('dialog.record[open] .poster-swap'); await calm(); await settle(500);
check('没有图的人，顶上是他自己的颜色', !!(await page.$('.poster .poster-glow')) && !(await page.$('.poster img')));
await shot('m10-7-noimage');
await page.click('.poster-swap'); await page.waitForSelector('dialog.cover-pick[open]'); await settle(300);
check('没有图时提醒先加一张', /先加一张/.test((await texts('.cv-tip'))[0]) && (await page.isDisabled('.cv-foot .primary')) && !!(await page.$('.cv-thumb.add')));
await back(); await until(() => !document.querySelector('dialog.cover-pick[open]')); await back(); await until(() => !document.querySelector('dialog[open]'));

};

/* ---------- 11 翻开档案、翻页、合上 ---------- */
const nameNow = () => page.evaluate(() => document.querySelector('dialog.record[open] .dtitle')?.textContent.trim());
const turned = (n) => until((n) => document.querySelector('dialog.record[open] .dtitle')?.textContent.trim() !== n, n, 3000);
/** 翻完了：替身都收走，面板上没有剩下的动作 */
const flat = () => until(() => !document.querySelector('.flight') && !document.querySelector('dialog.record[open]')?.getAnimations().length, null, 6000);
/** 在档案面板上横着划。up=false：先不松手 */
const flick = async (dx, { dy = 0, y = 520, up = true, steps = 10, gap = 16 } = {}) => {
  const x = dx < 0 ? 320 : 70;
  await touch('touchStart', x, y);
  for (let i = 1; i <= steps; i++) { await touch('touchMove', x + (dx * i) / steps, y + (dy * i) / steps); await settle(gap); }
  if (up) await touch('touchEnd');
};
const pager = () => page.evaluate(() => { const n = document.querySelector('dialog.record .turns'); return n && { at: n.querySelector('span')?.textContent.replace(/\s/g, ''), off: [...n.querySelectorAll('button')].map((b) => b.disabled) }; });

PARTS.leaf = async () => {
await page.evaluate(() => localStorage.setItem('mi_turn_tip', '9'));
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('.page.active select', 'p1'); await until(() => document.querySelector('.page.active [data-char="c01"]'));
const ids = await order('.page.active [data-char]', 'char');
await page.click(`.page.active [data-char="${ids[0]}"]`); await page.waitForSelector('dialog.record[open] .turns'); await flat();
const n0 = await nameNow(), p0 = await pager();
check('档案最下面写着这是第几份', /^1\/\d+$/.test(p0.at) && p0.off.join() === 'true,false', JSON.stringify(p0));
await flick(-150, { up: false });
check('往左划，整页跟着手指掀起来，旁边写着下一份是谁', await page.evaluate(() => /matrix3d/.test(getComputedStyle(document.querySelector('dialog.record')).transform) && !!document.querySelector('.turn-hint.next.lit b')?.textContent), (await texts('.turn-hint')).join());
await shot('m11-1-turning');
await touch('touchEnd');
check('松手就翻到下一份', (await turned(n0)) && (await pager()).at.startsWith('2/'), await nameNow());
check('翻完收拾干净，停在最上面', (await flat()) && (await page.evaluate(() => document.querySelector('dialog.record').scrollTop)) === 0);
const n1 = await nameNow();
await flick(-34, { steps: 8, gap: 40 }); await settle(500);
check('划一点点就松手：页面落回去，还是这一份', (await flat()) && (await nameNow()) === n1);
await flick(40, { dy: -260 }); await settle(500);
check('往上翻看内容，不会误翻页', (await nameNow()) === n1 && (await page.evaluate(() => document.querySelector('dialog.record').scrollTop)) > 40);
await flick(150);
check('往右划翻回上一份', (await turned(n1)) && (await nameNow()) === n0); await flat();
await flick(150, { up: false });
check('翻到头了会说一声', await until(() => [...document.querySelectorAll('.turn-hint')].some((x) => /到头了/.test(x.textContent))), (await texts('.turn-hint'))[0]);
await touch('touchEnd'); await settle(400);
check('到头了就翻不动', (await flat()) && (await nameNow()) === n0);
await page.evaluate(() => { const b = document.querySelectorAll('dialog.record .turns button')[1]; b.scrollIntoView(); b.click(); });
check('最下面的按钮也能翻', (await turned(n0)) && (await nameNow()) === n1); await flat();
for (let i = 2; i < Math.min(ids.length, 9); i++) { const n = await nameNow(); await flick(-150); await turned(n); await flat(); }
const at = Number((await pager()).at.split('/')[0]), who = await nameNow();
await back(); await until(() => !document.querySelector('dialog[open]')); await settle(200);
check('合上以后，列表也走到了刚才那位跟前', await until((id) => { const r = document.querySelector(`.page.active [data-char="${id}"]`)?.getBoundingClientRect(); return !!r && r.top > 0 && r.bottom < innerHeight; }, ids[at - 1]), at + ' ' + who);

/* 叠在上面看大图时，左右划是换图，底下那份档案不能跟着翻 */
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; });
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .photo-tile .photo-frame'); await flat(); const n9 = await nameNow();
await page.click('.photo-tile:nth-child(1) .photo-frame'); await page.waitForSelector('.lightbox-stage img'); await settle(400);
await flick(-150, { y: 400 }); await settle(400);
check('看大图时左右划，底下的档案不跟着翻', (await nameNow()) === n9 && !(await page.$('.flight.turning')) && /2 \/ /.test((await texts('.lightbox-nav'))[0] || ''), (await texts('.lightbox-nav'))[0]);
await back(); await until(() => document.querySelectorAll('dialog[open]').length === 1); await back(); await until(() => !document.querySelector('dialog[open]'));

/* 往里走了一层再翻页：退回来还是原来那份 */
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 0; });
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .turns'); await flat();
const c1 = await nameNow();
const link = await page.evaluate(() => { const b = [...document.querySelectorAll('dialog.record [data-table="timeline_events"], dialog.record .record-body button')].find((x) => /节点/.test(x.textContent)); b?.scrollIntoView({ block: 'center' }); b?.click(); return !!b; });
if (link) {
  await page.waitForSelector('dialog.record.deep'); await flat();
  const e1 = await nameNow(), pg = await pager(), dir = pg?.off[1] ? 150 : -150;
  await flick(dir); check('剧情也能一段一段翻', await turned(e1), JSON.stringify(pg)); await flat();
  await back(); check('翻过页再返回，还是原来那个人', await until((n) => document.querySelector('dialog.record[open] .dtitle')?.textContent.trim() === n, c1), await nameNow());
} else check('剧情也能一段一段翻', false, '没找到剧情入口');
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 按住小横条往下拽：松手接着手指的快慢往下沉，后面那层暗跟着亮回来 */
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .turns'); await flat(); await settle(300);
await page.evaluate(() => { const d = document.querySelector('dialog.record'); window.__sink = null; const way = []; addEventListener('pointermove', (e) => way.push([e.timeStamp, e.clientY]), true); const hand = () => { const z = way.at(-1), a = way.filter((q) => z[0] - q[0] <= 110)[0]; return z[0] > a[0] ? Math.round(((z[1] - a[1]) / (z[0] - a[0])) * 1000) : 0; }; new MutationObserver(() => { if (d.dataset.sink === undefined || window.__sink) return; const a = d.getAnimations().find((x) => x.effect.getKeyframes().length === 2 && /translateY/.test(x.effect.getKeyframes()[1].transform || '')); if (!a) return; const [k0, k1] = a.effect.getKeyframes().map((k) => parseFloat(/translateY\(([-\d.]+)/.exec(k.transform)[1])), t = a.effect.getTiming(), [x, y] = /\(([^)]+)/.exec(t.easing)[1].split(',').map(Number); window.__sink = { hand: hand(), from: k0, to: k1, speed: Math.round(((y / x) * (k1 - k0)) / (t.duration / 1000)), dim: getComputedStyle(d, '::backdrop').animationName }; }).observe(d, { attributes: true, attributeFilter: ['data-sink'] }); });
{ const g = await center('dialog.record .grab'); await touch('touchStart', g.x, g.y); for (let i = 1; i <= 10; i++) { await touch('touchMove', g.x, g.y + i * 26); await settle(16); } await touch('touchEnd'); const gone = await until(() => !document.querySelector('dialog[open]')), k = await page.evaluate(() => window.__sink);
check('拽下去关：不顿一下，接着手指往下沉，暗的那层一起亮回来', gone && !!k && k.from > 60 && k.to > 600 && k.hand > 0 && k.speed > k.hand * 0.4 && k.speed < k.hand * 1.3 && k.dim === 'mi-fade-out' && (await page.evaluate(() => { const d = document.querySelector('dialog.record'); return !d || (d.dataset.sink === undefined && !d.getAnimations().length); })), JSON.stringify(k)); }
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .turns'); check('拽下去关掉以后再打开，好好的在原位', (await flat()) !== false && (await page.evaluate(() => { const r = document.querySelector('dialog.record').getBoundingClientRect(); return Math.abs(r.bottom - innerHeight) < 3; }))); await back(); await until(() => !document.querySelector('dialog[open]'));

/* 动效调小、关掉：没有花样，照样翻得动 */
check('关上时飘出来的东西，自己收干净', await until(() => !document.querySelector('.flight'), null, 2500), await page.evaluate(() => [...document.querySelectorAll('.flight')].map((x) => x.className).join()));
for (const lv of ['soft', 'off']) {
  await page.evaluate((v) => { document.documentElement.dataset.miMotion = v; }, lv);
  await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .turns');
  await page.evaluate(() => document.querySelectorAll('dialog.record .turns button')[1].click());
  check((lv === 'soft' ? '动效调小' : '动效关掉') + '也能翻页', (await turned(c1)) && !(await page.$('.flight')), await nameNow());
  await back(); await until(() => !document.querySelector('dialog[open]'));
}
await page.evaluate(() => { document.documentElement.dataset.miMotion = 'full'; });
/* 头两回会自己掀一下角 */
await page.evaluate(() => localStorage.removeItem('mi_turn_tip'));
await page.click('.page.active [data-char="c01"]');
check('第一次打开，页角自己掀一下提示能翻', await until(() => /往左划/.test(document.querySelector('.turn-hint.show')?.textContent || '')));
await flick(-150); check('手一碰提示就让开，照样翻过去', (await turned(c1)) && (await page.evaluate(() => localStorage.getItem('mi_turn_tip'))) === '9'); await flat();
await back(); await until(() => !document.querySelector('dialog[open]'));
};

PARTS.unfold = async () => {
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); localStorage.setItem('mi_flip_hint', '1'); });
const sc = () => page.evaluate(() => { const p = window.__miScene?.probe(); if (p) delete p.spots; return p; });
const ready = (kind) => until((k) => { const p = window.__miScene?.probe(); return p && p.kind === k && p.fade === 1 && !window.__miScene.stage.swap; }, kind, 8000);
const go = (id) => page.click(`.bottom .nav[data-go="${id}"]`);
/** 盯着看：翻开时有没有封面，合上时有没有往回收（动作很快，边发生边记） */
await page.evaluate(() => {
  window.__saw = new Set();
  new MutationObserver(() => { const f = document.querySelector('.flight.folder:not(.turning)'), d = document.querySelector('dialog.record'); if (f) window.__saw.add(f.querySelector('.fo-face') ? 'cover' : 'orb'); if (d?.dataset.enter === 'leaf') window.__saw.add('leaf'); if (d?.classList.contains('folding')) window.__saw.add('folding'); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-enter'] });
});
const saw = () => page.evaluate(() => { const s = [...window.__saw]; window.__saw.clear(); return s; });
const opens = async (label, kind) => {
  await page.waitForSelector('dialog.record[open]'); const ok = await flat(), s = await saw();
  check(label, ok && s.includes(kind) && s.includes('leaf'), s.join());
};
const closes = async (label) => {
  await until(() => !document.querySelector('dialog[open]')); const ok = await until(() => !document.querySelector('.flight'), null, 6000), s = await saw(), f = (await sc()).frames;
  check(label, ok && s.includes('folding') && ((await sc()).kind === 'timeline' || !!(await sc()).on) && (await until((f) => window.__miScene.probe().frames - f > 2, f)), s.join() + ' ' + JSON.stringify(await sc()));
};
await page.click('.hero .lookaround'); await ready('home');
await go('peoplePage'); await ready('people');
await page.click('.plate-who'); await until(() => window.__miScene.probe().on); await settle(900); await saw();
await page.click('.sc-main'); await opens('卡牌塔：手里的卡当场翻开成档案', 'cover');
const a = (await sc()).on, n = await nameNow();
await flick(-150); check('在档案里翻到下一位', await turned(n)); await flat(); const n2 = await nameNow(); await saw();
await back(); await closes('合上：缩回手里，封面盖上');
check('手里换成了刚才翻到的那位', (await sc()).on !== a && (await page.evaluate(() => document.querySelector('.sc-card h2')?.firstChild.textContent)) === n2, n2);

/* 往上拎 */
await settle(700);
await touch('touchStart', 200, 400); for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 400 - i * 15); await settle(24); }
check('往上拎够了，按钮变成“松手翻开”', await until(() => document.querySelector('.space').hasAttribute('data-armed')));
await shot('m11-2-lift');
for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 280 + i * 15); await settle(24); } check('放低一点就算了', await until(() => !document.querySelector('.space').hasAttribute('data-armed'))); await touch('touchEnd'); await settle(500);
check('放回去不会翻开', !(await dialogs()) && !!(await sc()).on);
await saw();
await touch('touchStart', 200, 400); for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 400 - i * 16); await settle(24); } await touch('touchEnd');
await opens('松手，档案就翻开', 'cover');
/* 拽下去合上 */
const g = await center('dialog.record .grab');
await touch('touchStart', g.x, g.y); for (let i = 1; i <= 10; i++) { await touch('touchMove', g.x, g.y + i * 34); await settle(16); } await touch('touchEnd');
check('把面板拽下去：卡弹回手里', (await until(() => !document.querySelector('dialog[open]') && !document.querySelector('.flight'), null, 6000)) && (await saw()).includes('cover') && !!(await sc()).on);
/* 手快：刚翻开就返回、连点两下 */
await settle(500); await page.evaluate(() => { const b = document.querySelector('.sc-main'); b.click(); b.click(); }); await page.waitForSelector('dialog.record[open]'); await back();
check('刚翻开就返回，也收得回来', (await until(() => !document.querySelector('dialog[open]') && !document.querySelector('.flight'), null, 6000)) && !!(await sc()).on && (await page.evaluate(() => !document.querySelector('dialog.record').style.transformOrigin)));
/* 拿起来看，再从手里翻开 */
await page.click('.sc-side:has-text("拿起来看")'); await page.waitForSelector('dialog.cardstage[open] .cs-card'); await settle(900);
await page.touchscreen.tap(195, 380); await until(() => { const b = document.querySelector('.cs-open')?.getBoundingClientRect(); return !!b && !!document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.cs-open'); }); await settle(500); await saw();
await page.click('.cs-open'); await opens('卡牌鉴赏里的卡，也是当场翻开', 'cover'); await back(); await until(() => !document.querySelector('dialog[open]')); await until(() => !document.querySelector('.flight'));

await go('worldPage'); await ready('worlds'); await settle(900);
await page.evaluate(() => window.__miScene.stage.scene.step(1)); await until(() => window.__miScene.probe().on); await settle(1200); await saw();
await page.click('.sc-main'); await opens('星球：光从球心漫开，档案在光里', 'orb'); await back(); await closes('合上：缩回球里');

await go('archivePage'); await ready('archive'); await settle(700);
await page.evaluate(() => window.__miScene.stage.scene.step(1)); await until(() => window.__miScene.probe().k > 0.98); await saw();
await page.click('.sc-main'); await opens('图书馆：书页翻开成全文', 'cover');
const b0 = await nameNow(), pb = await pager(); if (pb && !pb.off[1]) { await flick(-150); check('翻到下一本', await turned(b0)); await flat(); await saw(); } else check('翻到下一本', false, JSON.stringify(pb));
await back(); await closes('合上：回到手里那本');

await go('timelinePage'); await ready('timeline'); await settle(900); await until(() => document.querySelector('.space > canvas')?.mi?.held(), null, 8000); await saw(); // 票根飞到手里了才翻得开
await page.click('.ride .sc-main'); await opens('时光隧道：票根往上掀开', 'cover');
const t0 = (await sc()).at, e0 = await nameNow(); await flick(-150); check('翻到下一段剧情', await turned(e0)); await flat(); await saw();
await back(); await closes('合上：票根盖回去'); check('隧道也跟着走到了那一段', await until((t) => window.__miScene.probe().at === t + 1, t0), JSON.stringify(await sc()));
check('震动跟得上：翻开、翻页、合上都有', ((b) => ['tap', 'thud', 'tick'].every((k) => b.includes(k)))(await page.evaluate(() => window.__buzz)));
};

/* ---------- 扩展包：图片整个装进手机 ---------- */
PARTS.pack = async () => {
DB.character_reference_images.forEach((x) => { x.size_bytes = objects.get('character-references/' + x.storage_path).body.length; });
const now = () => page.evaluate(() => window.__miPack.now());
const run = (r) => until((r) => window.__miPack.now().run === r, r);
const kept = (db, store) => page.evaluate(([db, store]) => new Promise((ok) => { const q = indexedDB.open(db); q.onsuccess = () => { const d = q.result; if (!d.objectStoreNames.contains(store)) { d.close(); ok(0); return; } const c = d.transaction(store).objectStore(store).count(); c.onsuccess = () => { d.close(); ok(c.result); }; }; }), [db, store]);
const net = (type) => page.evaluate((t) => { window.__net.type = t; window.__net.dispatchEvent(new Event('change')); }, type);
await page.reload(); await until(() => /完整同步|已是最新/.test(document.querySelector('.top .sub')?.textContent || ''), null, 9000);
await page.click('.top [aria-label*="同步"]').catch(() => null);
await until(() => window.__miPack.now().ready && window.__miPack.now().small === 5);
check('小图不用点，自己在后台存进手机', (await now()).small === 5 && (await kept('mi_covers_v1', 'previews')) === 5, JSON.stringify(await now()));
check('书房里提一句：有个原图扩展包，多少张、多大', await until(() => /原图扩展包5 张 · [\d.]+\s(MB|KB)/.test(document.querySelector('.pack-card')?.textContent || '')), (await texts('.pack-card'))[0]);
check('没点之前一张原图都不下', served.size === 0 && (await now()).run === 'off');
await page.evaluate(() => document.querySelector('.pack-card').scrollIntoView({ block: 'center' })); await settle(300);
await shot('m12-1-offer');

tickets = 2;
await page.click('.pack-card .pk-go');
check('点了就开始装，看得见走到哪儿', (await run('going')) && (await until(() => window.__miPack.now().have === 2)) && /正在装 2 \/ 5 张 · 还剩/.test((await texts('.pack-card'))[0]), (await texts('.pack-card'))[0]);
await settle(300); await shot('m12-2-going');
await page.click('.top [aria-label*="同步"]'); await toast(/最新|同步/); await settle(600); // 下到一半又清点了一遍：这之后按暂停也得真停
await page.click('.pack-card .pk-go');
check('能暂停', (await run('paused')) && (await until(() => /停在 2 \/ 5 张/.test(document.querySelector('.pack-card')?.textContent || ''))), (await texts('.pack-card'))[0]);
tickets = 0;
await page.click('.pack-card .pk-go'); await run('going');
await net('cellular');
check('半路换成流量就先停下，不偷跑流量', (await run('cell')) && (await until(() => /现在用的是流量/.test(document.querySelector('.pack-card')?.textContent || ''))), JSON.stringify(await now()));
await page.click('.pack-card .pk-go');
check('说了用流量也行，才接着下', await run('going'));
await net('wifi');
network = 'offline'; await ctx.setOffline(true);
check('断网：停在那儿等着', await run('wait'), JSON.stringify(await now()));
network = 'online'; tickets = Infinity; await ctx.setOffline(false);
check('网一回来自己接着下，装好说一声', (await until(() => { const p = window.__miPack.now(); return p.have === 5 && p.run === 'off'; })) && (await toast(/原图包装好了，5 张/)), JSON.stringify(await now()));
check('下过的不重复下', [...served.values()].every((n) => n === 1) && served.size === 5, JSON.stringify([...served]));
await shot('m12-3-done');
check('装好了，书房里那张卡自己收走', await until(() => !document.querySelector('.pack-card'), null, 6000));

await page.click('.top [aria-label*="设置"]'); await page.waitForSelector('#miPack');
await page.evaluate(() => document.querySelector('#miPack').scrollIntoView({ block: 'center' })); await settle(500);
check('设置里三个包都写着已装', (await texts('#miPack .pk em')).join() === '已装,已装,已装', (await texts('#miPack')).join());
await shot('m12-4-shelf');
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 全靠手机里的：断网看图 */
await page.reload(); await until(() => window.__miPack?.now().ready);
check('重开还在', (await now()).have === 5 && (await now()).want);
await ctx.setOffline(true); network = 'offline';
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1');
await until(() => document.querySelector('.page.active [data-char="c01"] .face img'));
await page.click('.page.active [data-char="c01"]');
check('断着网，相册照样摆满', await until(() => document.querySelectorAll('.photo-tile img.ready').length === 4));
await settle(700);
await page.click('.photo-tile:nth-child(1) .photo-frame');
check('断着网，大图也是清楚的原图', await until(() => { const m = document.querySelector('.lightbox-stage img'); return m?.src.startsWith('blob:') && m.naturalWidth === 900; }));
await settle(500); await shot('m12-5-offline');
await page.click('.lightbox-nav button:last-child');
check('划到下一张也一样', await until(() => { const m = document.querySelector('.lightbox-stage img'); return m?.src.startsWith('blob:') && /2 \/ 4/.test(document.querySelector('.lightbox-nav').textContent); }));
await back(); await until(() => document.querySelectorAll('dialog[open]').length === 1); await back(); await until(() => !document.querySelector('dialog[open]'));
network = 'online'; await ctx.setOffline(false);

/* 云端很慢：相册也不等它 */
slowRest = 4000;
await page.click('.page.active [data-char="c02"]');
check('云端再慢，相册也是一打开就有图', await page.waitForFunction(() => document.querySelector('.photo-tile img.ready'), null, { timeout: 3000 }).then(() => true, () => false));
slowRest = 0;
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 别的设备加了一张：这里跟上，原图也自己补 */
const old = DB.character_reference_images[1], path6 = `${USER.id}/c02/im6.jpg`;
objects.set('character-references/' + path6, objects.get('character-references/' + old.storage_path));
DB.character_reference_images.push({ ...old, id: 'im6', character_id: 'c02', storage_path: path6, title: '新来的' }); revision++;
DB.character_reference_previews.push({ image_id: 'im6', preview_data_uri: DB.character_reference_previews[1].preview_data_uri });
await page.click('.page.active [data-char="c02"]'); await page.waitForSelector('.album-filters');
await page.click('.album-filters [aria-label="刷新参考图"]');
check('别处新加的图，点刷新就跟上', await until(() => document.querySelectorAll('.photo-tile img.ready').length === 2), (await texts('.album-status'))[0]);
check('原图也自己跟着装', await until(() => window.__miPack.now().have === 6), JSON.stringify(await now()));
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 清掉 */
await page.click('.top [aria-label*="设置"]'); await page.waitForSelector('#miPack .pk-clear');
await page.click('#miPack .pk-clear'); await page.click('#miPack .undo-bar .textbtn');
check('能清掉腾地方，云端的不动', (await until(() => window.__miPack.now().have === 0)) && (await kept('mi_pack_v1', 'originals')) === 0 && objects.size === 6, JSON.stringify(await now()));
check('清掉以后可以再装', await until(() => /装进手机/.test(document.querySelector('#miPack .pk-go')?.textContent || '')));
await page.evaluate(() => document.querySelector('#miPack').scrollIntoView({ block: 'center' })); await settle(300);
await shot('m12-6-cleared');
};

/* ---------- 同一个人在别的世界的卡：通用的人设图一起用 ---------- */
PARTS.kin = async () => {
const card = (id) => `.page.active [data-char="${id}"]`, face = (id) => page.evaluate((s) => document.querySelector(s + ' .face img')?.getAttribute('src')?.slice(-400), card(id));
const store = (k) => page.evaluate((k) => localStorage.getItem(k), `mi12_${USER.id}_${k}`);
const show = async (p) => { await page.selectOption('.page.active select', p); await settle(200); };
const open = async (id) => { await page.click(card(id)); await page.waitForSelector('dialog.record[open] .photo-grid, dialog.record[open] .album'); await calm(); await settle(400); };
const shut = async () => { await back(); await until(() => !document.querySelector('dialog[open]')); await calm(); };
const lent = () => page.$$eval('dialog.record .lent .photo-tile', (x) => x.map((e) => e.dataset.photo));
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); localStorage.setItem('mi_flip_hint', '1'); });

await page.click('.bottom .nav[data-go="peoplePage"]');
await show('p1'); await until((s) => document.querySelector(s + ' .face img'), card('c01')); const home = await face('c01');
await show('p2');
check('联动卡自己没有图，也有脸了，和本尊同一张', (await until((s) => document.querySelector(s + ' .face img'), card('k1'))) && (await face('k1')) === home);
check('名字不一样的人不会被认成一个', !(await page.$(card('d2') + ' .face img')));
await shot('m15-1-people');
await open('k1');
check('海报也用上了', !!(await page.$('dialog.record .poster img')));
check('相册里分开写着是共用的，来自两个世界', /和别的世界的 TA 共用/.test((await texts('.lent-head'))[0] || '') && /4 张/.test((await texts('.lent-head'))[0]), (await texts('.lent-head')).join());
check('只共用“通用外观”，写明了属于某个世界的不拿过来', (await lent()).sort().join() === 'im1,im2,im4,im5', (await lent()).join());
await shot('m15-2-album');

/* 点开借来的图 */
await page.click('.lent [data-photo="im1"] .photo-frame'); await page.waitForSelector('dialog[open] .lightbox'); await settle(300);
const light = (await texts('.lightbox'))[0];
check('借来的图不能在这里改，能当封面、能去看原来那张卡', /来自《星海旅人》/.test(light) && /封面/.test(light) && /去看那张卡/.test(light) && !/移出相册|改说明/.test(light), light.slice(0, 160));
await page.click('dialog[open]:has(.lightbox) button:has-text("下一张")'); await settle(250);
await page.click('dialog[open]:has(.lightbox) button:has-text("当封面")'); await page.waitForSelector('dialog.cover-pick[open]'); await settle(400);
await page.click('.cv-foot .primary'); await toast(/封面换好了/);
check('给联动卡单独挑封面，不会动到本尊', await until((k) => { const v = JSON.parse(localStorage.getItem(k) || '{}'); return v.k1?.id && v.k1.id !== 'im1' && !v.c01; }, `mi12_${USER.id}_covers`), await store('covers'));
await until(() => !document.querySelector('dialog.cover-pick[open]')); while ((await dialogs()) > 1) { await back(); await settle(250); }

/* 不想共用 */
await page.click('.lent-head button');
check('点“不共用”就都收走，只记在手机里', (await until(() => !document.querySelector('dialog.record .lent') && !document.querySelector('dialog.record .poster img'))) && (await store('alone')) === '["k1"]', await store('alone'));
await shot('m15-3-alone');
await page.click('.lent-on'); await settle(300); check('随时能再打开', (await until(() => document.querySelectorAll('dialog.record .lent .photo-tile').length === 4)) && (await store('alone')) === '[]');
await page.click('.lent [data-photo="im1"] .photo-frame'); await page.waitForSelector('dialog[open] .lightbox'); await page.click('dialog[open]:has(.lightbox) button:has-text("去看那张卡")');
check('去看原来那张卡', await until(() => { const d = [...document.querySelectorAll('dialog.record[open]')].at(-1); return d && !document.querySelector('dialog[open] .lightbox') && d.querySelectorAll('.photo-tile').length >= 4; }));
while (await dialogs()) { await back(); await settle(300); }
await calm();

/* 自己有图的那张：先用自己的，别人的排后面 */
await show('p3'); await until((s) => document.querySelector(s + ' .face img'), card('k2'));
check('自己有图就先用自己的', (await face('k2')) !== home);
await open('k2');
check('带着“（某某世界）”尾巴的名字也认得，别人的图排在自己的后面', (await lent()).sort().join() === 'im1,im2,im4' && (await page.evaluate(() => { const all = [...document.querySelectorAll('dialog.record .photo-tile')].map((e) => e.dataset.photo); return all[0]; })) === 'im5', (await lent()).join());
await page.click('.poster-swap'); await page.waitForSelector('dialog.cover-pick[open]'); await settle(300);
check('换封面时，共用的图也能挑', (await page.$$('.cv-thumb[data-image]')).length === 4);
await back(); await until(() => !document.querySelector('dialog.cover-pick[open]')); await shut();

/* 卡牌塔：好几张卡用同一张封面，谁也不能少 */
await page.evaluate(() => { const s = document.querySelector('.page.active select'); s.value = s.options[0].value; s.dispatchEvent(new Event('change', { bubbles: true })); }); await page.click('.page.active .lookaround');
check('卡牌塔里，本尊和联动卡都有封面', await until(() => { const p = window.__miScene?.probe(); const has = (id) => p?.spots?.find((x) => x.id === id)?.pic; return p?.kind === 'people' && has('c01') && has('k1') && has('k2'); }, null, 15000), JSON.stringify(await page.evaluate(() => window.__miScene?.probe()?.spots?.filter((x) => /^(c01|k1|k2)$/.test(x.id)).map((x) => [x.id, x.pic]))));
await shot('m15-6-tower');
check('云端一个字也没改', !calls.some((c) => /^(PATCH|DELETE|POST) character/.test(c)) && !bodies.length, calls.filter((c) => !/^GET/.test(c)).slice(0, 4).join());
};


/* ---------- 招牌特效 ---------- */
PARTS.fx = async () => {
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); localStorage.setItem('mi_flip_hint', '1'); });
const lit = (sel) => until((s) => document.querySelector(s + ' canvas.up'), sel, 9000);
const casting = () => page.evaluate(() => document.querySelector('.cast-all')?.dataset.cast || '');
const over = () => until(() => !document.querySelector('.cast-all'), null, 9000);
check('开屏的八芒星放完自己收走了', (await page.evaluate(() => window.__launched)) >= 1 && (await until(() => !document.querySelector('.launch'))));
await page.click('.bottom .nav[data-go="peoplePage"]');
await page.selectOption('#peoplePage select', 'p1');
check('人物卡上亮起自己的特效', (await lit('.page.active [data-char="c01"] .fx')) && (await lit('.page.active [data-char="c02"] .fx')));
const drawn = () => page.evaluate(() => [...document.querySelectorAll('.page.active [data-char]')].filter((e) => e.querySelector('.fx canvas')).map((e) => e.dataset.char).join());
check('只画看得见的那几张', (await until(() => { const on = [...document.querySelectorAll('.page.active [data-char]')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 8; }); return on.length > 2 && on.every((e) => e.querySelector('.fx canvas')); }, null, 9000)) && (await page.$$eval('.page.active .fx canvas', (x) => x.length)) <= 18 && !(await page.$('.page.active [data-char="c16"] .fx canvas')), await drawn());
check('特效不挡手，也不出卡片', await page.evaluate(() => { const c = document.querySelector('[data-char="c01"]'), f = c.querySelector('.fx'), a = c.getBoundingClientRect(), b = f.getBoundingClientRect(); return getComputedStyle(f).pointerEvents === 'none' && b.left >= a.left - 1 && b.right <= a.right + 1 && b.bottom <= a.bottom + 1; }));
await shot('m13-1-people');

/* 档案里：招式 */
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .skill');
const names = await texts('dialog.record .skill');
check('档案里列出TA的招式，名字用设定里写的', names.some((x) => x.includes('赤潮一击')) && names.some((x) => x.includes('霜环')), names.join('、'));
check('海报上也有特效', await lit('dialog.record .fx-poster'));
await shot('m13-2-record');
await page.click('dialog.record .skill >> nth=0'); await until(() => document.querySelector('.cast-all.go'));
check('点一招就放出来，写着招式名', !!(await casting()) && (await texts('.cast-say strong'))[0].length >= 2, (await texts('.cast-say'))[0]);
await settle(500); await shot('m13-3-cast');
check('放完自己收场，档案还开着', (await over()) && (await dialogs()) === 1);
await page.click('dialog.record .skill >> nth=1'); await until(() => document.querySelector('.cast-all.go')); await settle(320);
await back();
check('放到一半按返回：只收掉这一招', (await until(() => !document.querySelector('.cast-all'), null, 1500)) && (await dialogs()) === 1);
const poster = () => page.evaluate(() => { const d = document.querySelector('dialog.record[open]').getBoundingClientRect(); return [d.left + d.width * 0.55, d.top + 40]; });
const castAt = async () => { const [x, y] = await poster(); await page.touchscreen.tap(x, y); await until(() => document.querySelector('.cast-all.go')); const m = (await texts('.cast-say strong'))[0]; await settle(320); await back(); await over(); return m; };
const one = await castAt(), two = await castAt();
check('点一下海报就放招，再点换下一招', !!one && !!two && one !== two, one + ' → ' + two);

/* 有好几招的人：自己挑哪一招当封面 */
const chips = () => texts('dialog.record .skill'), picked = () => page.evaluate(() => { const k = Object.keys(localStorage).find((k) => /_fx$/.test(k) && k.startsWith('mi12_')); return k ? JSON.parse(localStorage[k]).c01 : undefined; });
const were = await chips(), nd = were[1];
check('现在哪一招是封面，写在上面', /封面/.test(were[0]) && !were.slice(1).some((x) => /封面/.test(x)), were.join('、'));
await page.click('dialog.record .skill >> nth=1'); await until(() => document.querySelector('.cast-all.go')); await settle(320); await back(); await over();
check('放完问要不要设成封面特效', await until((n) => document.querySelector('.skill-ask[data-on] button')?.textContent.includes(n), nd), (await texts('.skill-ask')).join());
await shot('m15-4-ask');
await page.click('.skill-ask button');
check('点一下，它就排到最前面当封面', (await toast(/封面特效/)) && (await until((n) => { const x = document.querySelector('dialog.record .skill')?.textContent || ''; return x.includes(n) && x.includes('封面'); }, nd)) && String(await picked()).includes(nd), (await chips()).join('、') + ' ' + (await picked()));
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .dress-slots');
check('面板里先摆TA自己的招，封面和角上那个小的分开选', (await page.$$('.dress-slots button')).length === 2 && (await texts('.dress'))[0].includes('TA 自己的招') && (await texts('.dress-slots button'))[0].includes(nd), (await texts('.dress-slots')).join());
await page.click('.dress-slots button >> nth=1'); await page.click('.dress .dress-row >> nth=1');
check('角上那个小的可以不要，封面不受影响', (await until(() => /不要|没有/.test(document.querySelectorAll('.dress-slots button')[1].textContent))) && /\+none$/.test(await picked()) && String(await picked()).includes(nd), String(await picked()));
await shot('m15-5-slots');
await page.click('.dress .dress-row >> nth=0'); await page.click('.dress-slots button >> nth=0'); await page.click('.dress .dress-row >> nth=0');
check('都点“照着设定来”，就跟没换过一样', (await until(() => true)) && (await picked()) === undefined, String(await picked()));
await back(); await until(() => !document.querySelector('dialog.dress[open]'));

/* 换特效 */
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .fxcell[data-move="sea"]');
check('能挑的特效很多，每个都在动', (await page.$$eval('.dress .fxcell', (x) => x.length)) >= 80 && (await lit('.dress .fxcell')));
await page.click('.dress .fxcell[data-move="sea"]');
check('点一个就换上，记在手机里', (await until(() => document.querySelector('.fxcell[data-move="sea"]').classList.contains('on'))) && (await page.evaluate(() => Object.keys(localStorage).some((k) => /_fx$/.test(k) && JSON.parse(localStorage[k]).c01 === 'sea'))));
await shot('m13-4-dress');
await page.click('.dress .dress-foot .primary'); await until(() => document.querySelector('.cast-all.go'));
check('换上之前能先放一招看看', (await casting()) === 'sea', await casting()); await settle(320); await page.mouse.click(200, 300); await settle(250);
check('随手点一下不会把招点没', await page.evaluate(() => !!document.querySelector('.cast-all'))); await page.click('.cast-skip');
check('点「跳过」就收', await until(() => !document.querySelector('.cast-all'), null, 1500)); await settle(420);
await page.click('.dress .dress-row >> nth=1');
await back(); await until(() => !document.querySelector('dialog.dress[open]'));
check('选了不要特效，这张就素着', (await until(() => !document.querySelector('dialog.record .fx-poster canvas') && document.querySelectorAll('dialog.record .skill').length === 0)) && /加/.test((await texts('dialog.record .skill-swap'))[0]), (await texts('dialog.record .skill-swap')).join());
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .dress-row'); await page.click('.dress .dress-row >> nth=0'); await back(); await until(() => !document.querySelector('dialog.dress[open]'));
check('点“照着设定来”就回来了', await until(() => document.querySelectorAll('dialog.record .skill').length >= 2));

/* 鉴赏：按住蓄力 */
await page.click('dialog.record .rhead-face'); await page.waitForSelector('dialog.cardstage[open]');
check('鉴赏里卡背后、卡面上都有特效', (await lit('.cardstage .fx-deck')) && (await lit('.cardstage .fx-face')));
await calm(); const mid = await center('.cs-slot'), pow = () => page.evaluate(() => Number(document.querySelector('.cs-table').style.getPropertyValue('--pow') || 0));
await touch('touchStart', mid.x, mid.y);
check('按住不动会蓄力，攒满了提示松手', await until(() => document.querySelector('.cs-table').hasAttribute('data-full')));
await shot('m13-5-charge');
await touch('touchEnd'); await until(() => document.querySelector('.cast-all.go'));
check('松手就放招，卡不会跟着翻过去', !!(await casting()) && Math.abs(await page.evaluate(() => parseFloat(/rotateY\((-?[\d.]+)/.exec(document.querySelector('.cs-hand').style.transform)?.[1] || 0))) < 40, await page.evaluate(() => document.querySelector('.cs-hand').style.transform));
await settle(320); await back(); await over();
await touch('touchStart', mid.x, mid.y); await until(() => Number(document.querySelector('.cs-table').style.getPropertyValue('--pow')) > 0.15);
for (let i = 1; i <= 6; i++) { await touch('touchMove', mid.x + i * 6, mid.y); await settle(16); }
check('手一挪就不放了', (await pow()) === 0);
await touch('touchMove', mid.x, mid.y); await settle(60); await touch('touchEnd'); await settle(300);
check('没放出来', !(await casting()));
await page.click('.cs-cast'); await until(() => document.querySelector('.cast-all.go'));
check('不想按住，点“放招”也行', !!(await casting())); await settle(320); await back(); await over();
await back(); await until(() => !document.querySelector('dialog.cardstage[open]')); await back(); await until(() => !document.querySelector('dialog[open]'));

/* 关系一路走来 */
await page.click('.bottom .nav[data-go="worldPage"]'); await settle(500);
check('世界卡也有特效', await lit('.page.active .world-card .fx'));
await page.click('.bottom .nav[data-go="homePage"]'); await settle(400); await page.click('.page.active .project-card .title:has-text("星海旅人")'); await page.click('[data-project-tab="cp"]'); await calm(); await page.click('.page.active [data-rel="r1"] h3'); await page.waitForSelector('dialog.record[open] .tie-road');
const step = async () => (await texts('.tr-say b'))[0], gap = () => page.evaluate(() => { const [a, b] = [...document.querySelectorAll('.ties-stage .face')].map((e) => e.getBoundingClientRect()); return Math.round(b.left - a.left); });
/** 两个人站稳了 */
const stood = () => page.evaluate(() => new Promise((ok) => { let was = '', n = 0; const t = setInterval(() => { const now = [...document.querySelectorAll('.ts-one')].map((e) => Math.round(e.getBoundingClientRect().left)).join(); n = now === was ? n + 1 : 0; was = now; if (n >= 4) { clearInterval(t); ok(); } }, 120); }));
const slide = (v) => page.evaluate((v) => { const e = document.querySelector('.tr-bar input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
check('关系停在现在这一步', (await step()) === '和解', await step());
await until(() => document.querySelector('.ties-stage').classList.contains('ready')); await settle(900); await stood();
await slide(1); await settle(300); await stood(); const far = await gap();
check('拖到争吵那一步：线断断续续', (await step()) === '第一次争吵' && (await has('.ties-stage', 'rift')));
await shot('m13-6-rift');
await slide(4); await settle(300); await stood(); const close = await gap();
check('越亲站得越近', (await step()) === '告白' && close < far - 20 && !(await has('.ties-stage', 'rift')), `${far} → ${close}`);
await shot('m13-7-close');
const bar = await center('.tr-bar'); await touch('touchStart', 330, bar.y); await touch('touchMove', 200, bar.y); await touch('touchMove', 90, bar.y); await touch('touchEnd');
check('手指能直接拖，不会把档案翻走', (await until(() => ['初识', '第一次争吵'].includes(document.querySelector('.tr-say b')?.textContent))) && (await page.$$eval('.tie-road', (x) => x.length)) === 1, await step());
await page.click('.tr-play');
check('能从头放一遍', (await until(() => document.querySelector('.tr-say b').textContent === '告白', null, 9000)) && (await until(() => document.querySelector('.tr-play').getAttribute('aria-label') === '从头放一遍')));
await page.click('.tr-say'); check('点一下翻到那一步的完整记录', await until(() => document.querySelector('[data-step="h4"] details')?.open));
await back(); await until(() => !document.querySelector('dialog[open]'));

/* 总开关 + 柔和 */
await page.click('.top [aria-label*="设置"]'); await page.waitForSelector('#miFx'); await page.click('#miFx button >> nth=1');
check('能选“安静点”：特效留着，只是不自己放招', await until(() => localStorage.getItem('mi_fx') === 'calm'));
await page.click('#miFx button >> nth=2');
check('设置里能整个关掉', await until(() => !document.querySelector('.fx canvas') && localStorage.getItem('mi_fx') === 'off'));
await page.click('#miFx button >> nth=0'); await page.click('dialog[open] [role=radio]:text-is("柔和")'); await back(); await until(() => !document.querySelector('dialog[open]'));
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.click('.page.active [data-char="c02"]'); await page.waitForSelector('dialog.record[open] .skill');
check('一个人有好几样本事，都列出来', await page.evaluate(() => { const m = [...document.querySelectorAll('dialog.record .skill')].map((e) => e.dataset.skill); return m.includes('metal') && m.includes('code'); }), await page.evaluate(() => [...document.querySelectorAll('dialog.record .skill')].map((e) => e.dataset.skill + e.textContent).join()));
await page.click('dialog.record .skill >> nth=0'); await until(() => document.querySelector('.cast-all.go')); await settle(300); await shot('m13-8-soft');
check('柔和档：定格一张，自己收', (await over()) && (await dialogs()) === 1);
};

/* 显卡那套特效：没有显卡的机器上让浏览器硬算，慢，但画的是同一套东西 */
PARTS.gl = async () => {
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); localStorage.setItem('mi_flip_hint', '1'); });
const lit = (sel, ms = 15000) => until((s) => document.querySelector(s + ' canvas.up'), sel, ms);
const said = (k) => page.evaluate((k) => window.__said.filter((m) => m.k === k), k);
/** 这块地方现在长什么样：有多花、和上一次差多少 */
let last = null;
const glance = async (sel) => {
  const b = await page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel);
  if (!b) return { vivid: 0, gap: 0 };
  const shot = (await page.screenshot({ clip: { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, 300) } })).toString('base64');
  const px = await page.evaluate(async (d) => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = 60; c.height = 40; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 60, 40); return [...g.getImageData(0, 0, 60, 40).data]; }, shot);
  let gap = 0, vivid = 0; for (let i = 0; i < px.length; i += 4) { vivid += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) > 60 ? 1 : 0; if (last) gap += Math.abs(px[i] - last[i]) + Math.abs(px[i + 1] - last[i + 1]) + Math.abs(px[i + 2] - last[i + 2]) > 24 ? 1 : 0; }
  last = px; return { vivid, gap };
};
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('#peoplePage select', 'p1');
check('走的是显卡那套', await until(() => document.documentElement.dataset.miFx === 'gl', null, 15000));
check('人物卡亮起来了', (await lit('.page.active [data-char="c01"] .fx')) && (await lit('.page.active [data-char="c02"] .fx')));
await settle(1200); const a = await glance('.page.active [data-char="c01"]'); let b = a; for (let i = 0; i < 12 && !(b.gap > 12); i++) { await settle(700); b = await glance('.page.active [data-char="c01"]'); }
check('真的画出东西了，而且在动', a.vivid > 40 && b.gap > 12, JSON.stringify([a, b]));
check('武器用的是相册里那张图，认得出是剑', await until(() => window.__said.some((m) => m.k === 'arm' && m.id === 'arm1' && m.kind === 'sword' && m.pic), null, 9000), JSON.stringify(await said('arm')));
const turns = await until(() => new Set(window.__said.filter((m) => m.k === 'poke' && m.hush).map((m) => m.id)).size >= 2, null, 9000);
check('停着不动，卡片会一张接一张自己放小招', turns, (await said('poke')).length);
await shot('m14-1-people');

/* 长按拎起来：身边冒光，拖到哪儿跟到哪儿 */
const c2 = await center('.page.active [data-char="c02"]');
await touch('touchStart', c2.x, c2.y); await page.waitForSelector('.sort-ghost');
check('拎起来的卡身边有光', await lit('.sort-ghost .fx-lift'));
for (let i = 1; i <= 8; i++) { await touch('touchMove', c2.x, c2.y + i * 12); await settle(30); }
check('光跟着手走', await until(() => window.__said.filter((m) => m.k === 'move').length > 2), (await said('move')).length);
await shot('m14-2-lift');
await touch('touchMove', c2.x, c2.y); await settle(120); await touch('touchEnd'); await until(() => !document.querySelector('.sort-ghost'));
check('放下就收，也不会误点开', (await dialogs()) === 0 && !(await page.$('.fx-lift')));
await until(() => !document.querySelector('.undo-bar, .sort-hole'), null, 3000);

/* 打开档案：光冲出来，再让开 */
await page.click('.page.active [data-char="c02"]'); await page.waitForSelector('dialog.record[open] .skill');
check('翻开档案会自己放一下', await until(() => document.querySelector('dialog.record .entrance')?.hasAttribute('data-on'), null, 15000));
await shot('m14-3-entrance');
check('放完把档案让出来', await until(() => { const e = document.querySelector('dialog.record .entrance'); return e && !e.hasAttribute('data-on') && !e.firstChild; }, null, 9000));
check('海报上有封面图：图送到后台了，特效知道人在哪儿', await until(() => { const p = window.__said.filter((m) => m.k === 'put' && m.on).at(-1); return p && p.map.every(Number.isFinite) && p.map[0] > 0 && window.__said.some((m) => m.k === 'pic' && m.id === p.on && m.pic); }, null, 9000), JSON.stringify((await said('put')).map((m) => m.on)));
const casting = () => page.evaluate(() => !!document.querySelector('.cast-all'));
const tap = async () => { const [x, y] = await page.evaluate(() => { const d = document.querySelector('dialog.record[open]').getBoundingClientRect(); return [d.left + d.width * 0.55, d.top + 40]; }); await page.touchscreen.tap(x, y); };
let went = false; for (let i = 0; i < 4 && !went; i++) { await tap(); went = await until(() => document.querySelector('.cast-all.go'), null, 5000); }
check('点一下海报就放大招', went); last = null;
// 慢机器上一招放完也截不了几张：不够就再点一下海报
const best = { vivid: 0, gap: 0 }, fine = () => best.vivid > 60 && best.gap > 200;
for (let i = 0; i < 24 && !fine(); i++) {
  if (!(await casting())) { last = null; await tap(); await until(() => document.querySelector('.cast-all.go'), null, 4000); }
  const x = await glance('.cast-all'); best.vivid = Math.max(best.vivid, x.vivid); best.gap = Math.max(best.gap, x.gap);
}
check('大招铺满整屏，一直在变', fine(), JSON.stringify(best));
await shot('m14-4-cast');
check('放完自己收场', (await until(() => !document.querySelector('.cast-all'), null, 9000)) && (await dialogs()) === 1);
/* 带刃的招式：页面真的裂成两半，各往一边挪，再合回去 */
// 机器一慢，裂开只有一眨眼：别去瞄那一眼，两半是怎么挪的，一动起来就记下来
await page.evaluate(() => { window.__cut = {}; const go = Element.prototype.animate; Element.prototype.animate = function (f, o) { const k = /^::view-transition-(old|new)\(root\)$/.exec(o?.pseudoElement || '')?.[1]; if (k && document.documentElement.classList.contains('sliced') && f.some?.((x) => /polygon/.test(x.clipPath) && !/^translate\(0px(, 0px)?\)$/.test(x.transform))) window.__cut[k] = (window.__cut[k] ?? 0) + 1; return go.call(this, f, o); }; const vt = document.startViewTransition; document.startViewTransition = function (...x) { const t = vt.apply(document, x); t.ready.catch((e) => { window.__cut.why = `${e.name}: ${e.message}`; }); return t; }; });
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .fxcell[data-move="sword"]'); await page.click('.fxcell[data-move="sword"]');
// 真慢的机器有两种裂不成：后台过了“招长再加 2.6 秒”还没开演，界面自己收场（不把人关在里头）；或者浏览器给页面拍照拍过了头，这一刀已经收了。都不算数，等它收干净再放一次；每次都不成才算坏
for (let i = 0; i < 8; i++) {
  await page.evaluate(() => { delete window.__cut.why; }); await page.click('.dress .dress-foot .primary');
  await until(() => (window.__cut.old && window.__cut.new) || window.__cut.why || !document.querySelector('.cast-all'), null, 5000);
  if (await page.evaluate(() => !!(window.__cut.old && window.__cut.new))) break;
  await until(() => !document.querySelector('.cast-all'), null, 5000);
}
check('剑一落，页面裂成两半', await page.evaluate(() => !!(window.__cut.old && window.__cut.new)), JSON.stringify(await page.evaluate(() => window.__cut)));
await shot('m14-5-slit');
check('裂开又合上，什么都没留下', (await until(() => !document.querySelector('.cast-all') && !document.documentElement.classList.contains('sliced'), null, 9000)) && !(await page.evaluate(() => document.getAnimations().some((a) => /view-transition/.test(a.effect?.pseudoElement || '')))) && (await dialogs()) === 2);
// 同上：得真的裂着的时候按返回才算
for (let i = 0; i < 8; i++) { await page.click('.dress .dress-foot .primary'); await until(() => document.documentElement.classList.contains('sliced') || !document.querySelector('.cast-all'), null, 5000); if (await page.evaluate(() => document.documentElement.classList.contains('sliced'))) break; }
await back();
check('裂到一半按返回：马上合好，档案还在', (await until(() => !document.querySelector('.cast-all') && !document.documentElement.classList.contains('sliced'), null, 1500)) && (await dialogs()) === 2);
await back(); await until(() => document.querySelectorAll('dialog[open]').length === 1);
await back(); await until(() => !document.querySelector('dialog[open]')); await calm();
for (const n of ['马上再点开', '第三次点开']) {
  await page.click('.page.active [data-char="c02"]'); await page.waitForSelector('dialog.record[open] .entrance');
  check(n + '，开场招式照样放', await until(() => document.querySelector('dialog.record .entrance')?.hasAttribute('data-on'), null, 15000));
  await back(); await until(() => !document.querySelector('dialog[open]')); await calm();
}

/* 安静点：特效还在，但不自己放 */
await page.click('.top [aria-label*="设置"]'); await page.waitForSelector('#miFx'); await page.click('#miFx button >> nth=1'); await back(); await until(() => !document.querySelector('dialog[open]'));
await settle(1400); await page.evaluate(() => { window.__said.length = 0; }); await settle(4500);
check('选了“安静点”就不自己放了', !(await said('poke')).length && (await lit('.page.active [data-char="c01"] .fx')), (await said('poke')).length);
};
/* ---------- 专属大招：冲着眼前这一页来的 ---------- */
const sigKit = async () => {
const said = (k) => page.evaluate((k) => window.__said.filter((m) => m.k === k), k);
const casting = () => page.evaluate(() => !!document.querySelector('.cast-all'));
const tap = async () => { const [x, y] = await page.evaluate(() => { const d = document.querySelector('dialog.record[open]').getBoundingClientRect(); return [d.left + d.width * 0.55, d.top + 40]; }); await page.touchscreen.tap(x, y); };
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('#peoplePage select', 'p1');
check('走的是显卡那套', await until(() => document.documentElement.dataset.miFx === 'gl', null, 15000));
await page.click('.page.active [data-char="c04"]'); await page.waitForSelector('dialog.record[open] .skill');
await until(() => { const e = document.querySelector('dialog.record .entrance'); return !e || (!e.hasAttribute('data-on') && !e.firstChild); }, null, 20000); await settle(500);
// 点一下换一招：轮到另一招时先让它过去，再点
// 慢机器上，等手指点下去，这一招可能已经自己放完了：快放完的就等它收场，别点到底下去
const skip = async () => { await until(() => document.querySelector('.cast-all.go .cast-skip'), null, 4000); const at = await page.evaluate(() => { const el = document.querySelector('.cast-skip'), r = el?.getBoundingClientRect(), late = !window.__go || performance.now() - window.__go > parseFloat(el.closest('.cast-all').style.getPropertyValue('--ms')) * 0.7; return r && !late && [r.left + r.width / 2, r.top + r.height / 2]; }); if (at) await page.touchscreen.tap(at[0], at[1]); const ok = await until(() => !document.querySelector('.cast-all'), null, at ? 1500 : 9000); await settle(420); return ok; };
const sigGo = async (press) => { for (let i = 0; i < 5; i++) { await press(); if (!(await until(() => document.querySelector('.cast-all.go'), null, 20000))) continue; if (await page.evaluate(() => document.querySelector('.cast-all')?.dataset.sig === 'circuit')) return true; await skip(); } return false; };
const sent = async () => (await said('cast')).at(-1);
return { said, casting, tap, skip, sigGo, sent };
};
PARTS.sig = async () => {
const { said, casting, tap, skip, sigGo, sent } = await sigKit();
check('专属大招有自己的招名', /长鞭·雷影/.test((await texts('dialog.record .skill')).join()) && /落雷/.test((await texts('dialog.record .skill')).join()), (await texts('dialog.record .skill')).join());
check('点海报，放的是专属大招', await sigGo(tap));
check('把眼前这一页拓下来交给显卡了：有框、有字、有海报', await until(() => { const p = window.__said.filter((m) => m.k === 'cast').at(-1)?.page; return p && p.ok && p.blocks.length >= 3 && p.lines > 5 && p.hero; }), JSON.stringify(await sent()).slice(0, 300));
const mark = await page.evaluate(() => { const m = document.querySelector('.cast-mark'), L = [...m.querySelectorAll('strong span')].map((e) => { return [e.offsetTop, e.offsetTop + e.offsetHeight, m.getBoundingClientRect().right]; }); return { say: m.querySelector('strong').textContent, L, ok: L.length === 2 && L[1][0] >= L[0][1] - 1 && L.every((r) => r[2] <= innerWidth) }; });
check('招名竖着写在边上，字不叠、不出屏', mark.say === '雷影' && mark.ok, JSON.stringify(mark));
await shot('m14-6-sig');
// 得趁招还在放的时候划：慢机器上拍张照、手指刚按下去，招可能就放完了，那就再放一回再划
for (let i = 0; i < 3; i++) {
  if (!(await casting())) await sigGo(tap);
  await touch('touchStart', 120, 500); for (let j = 1; j <= 8; j++) await touch('touchMove', 120 + j * 16, 500 + j * 6); const live = await casting(); await touch('touchEnd'); if (live) break;
}
check('手指划过去是搭把手，不会把招划没', (await until(() => window.__said.filter((m) => m.k === 'drag').length >= 3, null, 3000)) && !!(await page.evaluate(() => window.__said.filter((m) => m.k === 'cast').length)));
await until(() => !document.querySelector('.cast-all'), null, 15000); await calm();
check('放完，档案原样还在', (await dialogs()) === 1 && !(await casting()));
await page.click('dialog.record .rhead-face'); await page.waitForSelector('.cs-table .cs-card[data-who="c04"]'); await settle(900);
{ const c = await center('.cs-hand'), deck = () => page.evaluate(() => { const m = document.querySelector('.cs-table .fx-deck').style.transform.match(/translate[^(]*\(([-\d.]+)px, *([-\d.]+)px/); return m ? [Number(m[1]), Number(m[2])] : null; }), sway = () => page.evaluate(() => window.__said.filter((m) => m.k === 'sway')), n0 = (await sway()).length;
await touch('touchStart', c.x, 380); for (let i = 1; i <= 9; i++) { await touch('touchMove', c.x + i * 4, 380 - i * 9); await settle(24); } await settle(140);
const d = await deck(), S = (await sway()).slice(n0); check('拎起来，卡后头那层跟着卡走，也知道歪了多少、抬了多高', d && d[0] > 6 && d[1] < -20 && S.some((m) => m.up > 20) && S.some((m) => Math.abs(m.a) > 0.01), JSON.stringify([d, S.slice(-2)]));
{ let at = 36; for (const x of [60, -60, 60, -60, 60, -60, 0]) { for (let i = 1; i <= 2; i++) await touch('touchMove', c.x + at + ((x - at) * i) / 2, 330); at = x; await settle(20); } } await touch('touchMove', c.x, 380); await settle(60); await touch('touchEnd'); await settle(700);
check('捏着晃一晃，卡上的东西会掉下来；松手还是这个人', (await sway()).some((m) => m.shake) && await page.evaluate(() => document.querySelector('.cs-hand .cs-card')?.dataset.who === 'c04'), JSON.stringify((await sway()).slice(-2))); }
check('拿在手里鉴赏时放，折腾的是手里这张卡', (await sigGo(() => page.click('.cs-cast'))) && await page.evaluate(() => { const p = window.__said.filter((m) => m.k === 'cast').at(-1).page, r = document.querySelector('.cs-card[data-who="c04"] .cs-front').getBoundingClientRect(); return p?.ok && p.hero && Math.abs(p.hero[0] - r.left) < 12 && Math.abs(p.hero[2] - r.width) < 24; }), JSON.stringify(await sent()).slice(0, 300));
await shot('m14-7-deck'); await skip();
await back(); await settle(500); await back(); await until(() => !document.querySelector('dialog[open]')); await calm();
};
/* ---------- 点着玩、彩蛋、自己改招名 ---------- */
PARTS.egg = async () => {
const { said, casting, skip, sigGo } = await sigKit(), first = () => page.click('dialog.record .skill >> nth=0');
let spot; for (let i = 0; i < 3 && !spot; i++) { await sigGo(first); spot = await page.evaluate(() => { if (!document.querySelector('.cast-skip')) return null; const r = document.querySelector('.cast-skip').getBoundingClientRect(), p = document.querySelector('.cast-pips').getBoundingClientRect(); return { ok: r.width >= 44 && r.height >= 44 && r.right <= innerWidth && r.bottom <= innerHeight && p.right <= r.left && p.left >= 0, tip: document.querySelector('.cast-pips').textContent }; }); }
check('有单独的「跳过」，够大、不出屏；写明白了怎么看彩蛋', spot?.ok && /三下/.test(spot.tip), JSON.stringify(spot));
check('点「跳过」就收，底下的档案没被误碰', (await skip()) && (await dialogs()) === 1);
// 档案里头的空隙：左右两条边、段落之间。点了不该关，点在面板外头才关
const gaps = await page.evaluate(() => { const d = document.querySelector('dialog.record[open]'), r = d.getBoundingClientRect(), out = []; for (let y = r.top + 160; y < Math.min(r.bottom, innerHeight) - 30 && out.length < 3; y += 30) for (let x = r.left + 3; x < r.right; x += 6) if (document.elementFromPoint(x, y) === d) { out.push([x, y]); break; } return out; });
for (const at of gaps) { await page.touchscreen.tap(...at); await settle(120); } await settle(400);
check('点在档案的空隙上，不会把档案关掉', gaps.length > 0 && (await dialogs()) === 1, JSON.stringify(gaps));
// 按下去和抬起来之间页面挪了一点：浏览器会把这一下算到整个面板头上，也不能当成“点在外头”
{ const b = await page.locator('dialog.record .skill >> nth=0').boundingBox(), to = await page.evaluate(() => { const r = document.querySelector('dialog.record .dhead').getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; }); await page.mouse.move(b.x + 20, b.y + 10); await page.mouse.down(); await page.mouse.move(...to); await page.mouse.up(); await settle(700); }
check('按下和抬起不在同一处，也不会把档案关掉', (await dialogs()) === 1);
// 点完第一下，手机卡死两秒：后两下照样得算连着的（以前按轮到它的时间算，卡一下就断了）。
// 三下各是几点几分点的，写明在事件上：一下下等回音再点的话，机器一挤，测试自己就隔了两三秒才点第二下，那本来就不算连点
await page.evaluate(() => { window.__hit = []; window.addEventListener('click', (e) => { if (e.isTrusted) window.__hit.push([Math.round(e.timeStamp), !!document.querySelector('.cast-all.go:not([data-egg])')]); }, true); });
const finger = ([x, y], at) => Promise.all([cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp: at }), cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: at + 0.06 })]);
let hits = [];
for (let r = 0; r < 4; r++) {
  await until(() => !document.querySelector('.cast-all'), null, 30000); await sigGo(first); await page.evaluate(() => { window.__said.length = 0; window.__hit.length = 0; }); await settle(260);
  const T = Date.now() / 1000; await finger([200, 640], T); await until(() => window.__said.some((m) => m.k === 'knock'), null, 3000);
  const stuck = page.evaluate(() => { const t = performance.now(); while (performance.now() - t < 2000); }), gap = (ms) => new Promise((f) => setTimeout(f, ms)); await gap(180); const p = finger([120, 500], T + 0.3); await gap(180); await Promise.all([p, finger([280, 420], T + 0.6), stuck]);
  hits = await page.evaluate(() => window.__hit); if (hits.length >= 3 && hits.every((h) => h[1])) break; // 三下都落在招里头，这回就作数；有落在外头的，是机器慢到招都放完了，重来
}
check('点哪儿，哪儿有反应，招不会没', (await until(() => window.__said.some((m) => m.k === 'knock' && Math.abs(m.x - 200) < 3 && Math.abs(m.y - 640) < 3), null, 2000)) && (await casting()), JSON.stringify(await said('knock')).slice(0, 200));
check('连点三下，彩蛋接着上', !!(await until(() => document.querySelector('.cast-all[data-egg].go') && window.__said.filter((m) => m.k === 'cast').at(-1)?.combo === 3, null, 20000)), JSON.stringify([(await said('cast')).map((m) => m.combo), hits]));
{ const aside = await page.evaluate(() => { const e = document.querySelector('.cast-all[data-egg] .cast-aside'); if (!e) return null; const r = e.getBoundingClientRect(), k = document.querySelector('.cast-skip').getBoundingClientRect(); return { t: e.textContent, ok: r.left >= 0 && r.right <= innerWidth && r.bottom <= k.top + 1 && getComputedStyle(e).pointerEvents === 'none' }; }); check('彩蛋里插一句话，不出屏、不压着「跳过」', aside?.t && aside.ok, JSON.stringify(aside)); }
await shot('m15-1-egg'); check('彩蛋也能跳过', (await skip()) && (await dialogs()) === 1);
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .dress-egg'); await page.click('.dress .dress-foot .dress-egg');
check('选特效里能直接看彩蛋', !!(await until(() => document.querySelector('.cast-all[data-egg].go'), null, 20000))); await skip();
// 改名字
await page.click('.dress-bar button'); await page.locator('.dress .fxcell').first().click(); await page.waitForSelector('.dress-name input'); await shot('m15-2-name');
await page.fill('.dress-name input', '长鞭·惊蛰第一声'); await page.click('.dress-name .primary');
check('招名能自己改，面板上马上换', !!(await until(() => /惊蛰第一声/.test(document.querySelector('.dress-slots b').textContent) && /惊蛰第一声/.test(document.querySelector('.dress .fxcell b').textContent), null, 2000)), (await texts('.dress-slots b')).join());
await page.click('.dress .fxcell[data-move="sea"]'); await page.fill('.dress-name input', '滔天'); await page.keyboard.press('Enter');
check('特效库里的也能改，改名时不会误换特效', !!(await until(() => document.querySelector('.fxcell[data-move="sea"] b').textContent === '滔天', null, 2000)) && !(await page.evaluate(() => Object.keys(localStorage).some((k) => /_fx$/.test(k) && JSON.parse(localStorage[k]).c04))));
await page.click('.dress-bar button'); await back(); await until(() => !document.querySelector('dialog.dress[open]')); await calm();
check('档案里的招式按钮也跟着叫新名字', /长鞭·惊蛰第一声/.test((await texts('dialog.record .skill')).join()), (await texts('dialog.record .skill')).join());
await sigGo(first); const long = await page.evaluate(() => { const m = document.querySelector('.cast-mark strong'), r = m.getBoundingClientRect(); return { say: m.textContent, ok: r.top > 0 && r.bottom < innerHeight && r.right <= innerWidth }; });
check('放招时的大字写新名字，长了会缩小，不出屏；还是 TA 的专属大招', long.say === '惊蛰第一声' && long.ok, JSON.stringify(long)); await skip();
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open] .dress-bar'); await page.click('.dress-bar button'); await page.locator('.dress .fxcell').first().click(); await page.click('.dress-name .dress-egg >> nth=1');
check('随时能用回原来的', !!(await until(() => document.querySelector('.dress-slots b').textContent === '长鞭·雷影', null, 2000)), (await texts('.dress-slots b')).join());
await back(); await until(() => !document.querySelector('dialog.dress[open]')); await calm();
await until(() => !document.querySelector('.toast .toast-in'), null, 6000); await page.touchscreen.tap(180, await page.evaluate(() => document.querySelector('dialog.record[open]').getBoundingClientRect().top / 2));
check('点在档案外头，照样能关', await until(() => !document.querySelector('dialog[open]'))); await calm();
};
/* ---------- 余韵：招放完，留点东西在页面上给手指玩 ---------- */
PARTS.stay = async () => {
const who = process.env.STAY || 'water', said = (k) => page.evaluate((k) => window.__said.filter((m) => m.k === k), k), glass = who === 'water' || who === 'ice';
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('#peoplePage select', 'p1');
check('走的是显卡那套', await until(() => document.documentElement.dataset.miFx === 'gl', null, 15000));
await page.click('.page.active [data-char="c04"]'); await page.waitForSelector('dialog.record[open] .skill');
check('小招退下去以后，页面上留了一层', await until(() => document.querySelector('dialog.record .stay.up > canvas') && !document.querySelector('.entrance[data-on]'), null, 25000));
await settle(Number(process.env.STAY_MS || 1500)); await shot('m22-1-stay-' + who);
const seat = await page.evaluate(() => { const c = document.querySelector('.stay > canvas').getBoundingClientRect(), d = document.querySelector('dialog.record').getBoundingClientRect(); return [c.left - d.left, c.top - d.top, c.width - d.width, c.height - d.height].map((v) => Math.round(v)); });
check('刚好铺满眼前这一屏，不撑开档案', seat.every((v) => Math.abs(v) <= 3) && (await page.evaluate(() => { const d = document.querySelector('dialog.record'); return d.scrollWidth <= d.clientWidth + 1; })), JSON.stringify(seat));
const hots = () => page.evaluate(() => [...document.querySelectorAll('.stay > .hot:not([hidden])')].map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }));
const blocked = await page.evaluate(() => [...document.querySelectorAll('dialog.record button, dialog.record summary')].filter((b) => { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width && y > 0 && y < innerHeight && document.elementFromPoint(x, y)?.closest('.hot'); }).map((b) => b.textContent.slice(0, 12)));
check('按钮没被挡住', blocked.length === 0, blocked.join());
// 水珠会自己往下淌：机器慢的时候，看好了地方再按下去，它已经不在那儿了。按空了就重新找一颗，跟人一样
let at = null; for (let n = 0; n < 6 && !at; n++) { if (!(await until(() => document.querySelector('.stay > .hot:not([hidden])'), null, 6000))) break; const h = (await hots()).filter((h) => h[1] > 40 && h[1] < 860)[0]; if (!h) { await settle(400); continue; } await touch('touchStart', h[0], h[1]); if (await until(() => window.__said.filter((m) => m.k === 'prod' && m.how === 'down').at(-1)?.g !== undefined, null, 1200)) at = h; else { await touch('touchEnd'); await settle(250); } }
if (at) {
for (let i = 1; i <= 6; i++) { await touch('touchMove', at[0] + i * (at[0] > 200 ? -9 : 9), at[1] + i * 3); await settle(30); } await shot('m22-2-hold-' + who); await touch('touchEnd');
check('能抓着拖着玩，抓的是哪个后台知道', (await said('prod')).some((m) => m.how === 'down' && m.g !== undefined) && (await said('prod')).filter((m) => m.how === 'move').length >= 3 && (await said('prod')).at(-1).how === 'up', JSON.stringify((await said('prod')).slice(-3)));
check('拖着玩的时候档案没被拽跑、没翻页', (await dialogs()) === 1 && (await page.evaluate(() => document.querySelector('dialog.record').scrollTop)) === 0 && !(await page.evaluate(() => /matrix\(1, 0, 0, 1, (?!0, 0)/.test(getComputedStyle(document.querySelector('dialog.record')).transform))));
}
const name = () => page.evaluate(() => document.querySelector('dialog.record .rhead h2, dialog.record .rhead strong, dialog.record .rhead')?.textContent.slice(0, 40)), was = await name();
await touch('touchStart', 60, 640); await settle(300); for (let i = 1; i <= 8; i++) { await touch('touchMove', 60 + i * 30, 640 - i); await settle(24); } await shot('m22-3-wipe-' + who); await touch('touchEnd'); await settle(500);
check('先按住再横着抹：是在玩，不会翻页', (await name()) === was && (await dialogs()) === 1, await name());
const sel = () => page.evaluate(() => getComputedStyle(document.querySelector('dialog.record .drecord, dialog.record h2, dialog.record p')).userSelect);
check('正玩着的这几秒：按久了不会选中字', (await page.evaluate(() => { const d = document.querySelector('dialog.record'); return d.classList.contains('toying') || d.dataset.lock !== undefined; })) && (await sel()) === 'none', await sel());
const y1 = await page.evaluate(() => document.querySelector('dialog.record').scrollTop);
await touch('touchStart', 210, 660); await settle(320); for (let i = 1; i <= 9; i++) { await touch('touchMove', 210, 660 - i * 26); await settle(20); } await touch('touchEnd'); await settle(200);
check('先按住再竖着拖：也是在玩，页面不跟着滚', Math.abs((await page.evaluate(() => document.querySelector('dialog.record').scrollTop)) - y1) < 3 && (await dialogs()) === 1);
/* 玩起来就锁：手指只管玩，底下的按钮点不着，页面划不走、拽不下来 */
const locked = () => page.evaluate(() => document.querySelector('dialog.record')?.dataset.lock !== undefined), where = () => page.evaluate(() => { const d = document.querySelector('dialog.record'); return [d.scrollTop, d.getBoundingClientRect().top, new DOMMatrix(getComputedStyle(d).transform).e].map(Math.round).join(); });
const swipe = async (x0, y0, dx, dy) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 9; i++) { await touch('touchMove', x0 + (dx * i) / 9, y0 + (dy * i) / 9); await settle(12); } await touch('touchEnd'); await settle(260); };
check('抓着玩过以后，页面自己锁上了', (await locked()) && (await until(() => { const r = document.querySelector('.play-bar').getBoundingClientRect(), b = document.querySelector('.play-done').getBoundingClientRect(); return r.height > 40 && r.height < 70 && b.height >= 44 && b.bottom < innerHeight && b.right <= innerWidth && getComputedStyle(document.querySelector('.play-bar')).opacity === '1'; }, null, 2000)));
await page.evaluate(() => { window.__hit = []; document.addEventListener('click', (e) => { if (!e.target.closest('.play')) window.__hit.push(e.target.className || e.target.tagName); }, true); }); const spot0 = await where();
for (const q of ['.skill-swap', '.close', '.poster img']) { const c = await page.evaluate((q) => { const r = document.querySelector('dialog.record ' + q)?.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + Math.min(r.height / 2, 140)] : null; }, q); if (c) { await page.touchscreen.tap(c[0], c[1]); await settle(160); } }
check('锁着的时候：点在按钮、叉叉、封面上都没事', (await page.evaluate(() => window.__hit.length)) === 0 && (await dialogs()) === 1 && (await locked()), JSON.stringify(await page.evaluate(() => window.__hit)));
await swipe(350, 520, -300, 8); await swipe(60, 560, 300, 6); check('锁着的时候：横着使劲甩，不翻页', (await name()) === was && (await where()) === spot0, await where());
await swipe(210, 260, 6, 420); await swipe(210, 720, 4, -420); check('锁着的时候：往下拽关不掉，往上甩也不滚', (await dialogs()) === 1 && (await where()) === spot0, await where()); await shot('m22-3b-lock-' + who);
await back(); check('返回键先解锁，档案还开着', !(await locked()) && (await dialogs()) === 1 && !(await page.evaluate(() => document.querySelector('dialog.record').matches('.closing, .folding'))));
check('解开的那一刻就是一页普通的档案：能选字，横着划也不算在玩', !(await page.evaluate(() => document.querySelector('dialog.record').classList.contains('toying'))) && (await sel()) !== 'none', await sel());
check('歇一会儿就又能选字、能滚了', await until(() => !document.querySelector('dialog.record.toying') && document.querySelector('dialog.record').dataset.lock === undefined, null, 20000) && (await sel()) !== 'none', await sel());
const chip = await page.evaluate(() => { const c = document.querySelector('.play-chip').getBoundingClientRect(); return { w: c.width, h: c.height, over: [...document.querySelectorAll('dialog.record button, dialog.record summary')].filter((b) => { if (b.closest('.play')) return false; const r = b.getBoundingClientRect(); return r.width && r.top < c.bottom - 4 && r.bottom > c.top + 4 && r.left < c.right - 4 && r.right > c.left + 4 && r.width < 120; }).map((b) => b.textContent.slice(0, 10)) }; });
check('平时角上留一颗「玩一会儿」，够大好按', chip.h >= 44 && chip.w >= 44, JSON.stringify(chip)); await shot('m22-3c-chip-' + who);
await page.evaluate(() => { const c = document.querySelector('.play-chip').getBoundingClientRect(); window.__c = [c.left + 22, c.top + 22]; }); await page.touchscreen.tap(...(await page.evaluate(() => window.__c))); check('点一下它就锁上', await until(() => document.querySelector('dialog.record').dataset.lock !== undefined, null, 1500));
await page.evaluate(() => { const c = document.querySelector('.play-done').getBoundingClientRect(); window.__c = [c.left + c.width / 2, c.top + c.height / 2]; }); await page.touchscreen.tap(...(await page.evaluate(() => window.__c))); check('点「玩好了」就解开', await until(() => document.querySelector('dialog.record').dataset.lock === undefined && getComputedStyle(document.querySelector('.play-veil')).display === 'none', null, 1500)); await settle(300);
const y0 = await page.evaluate(() => document.querySelector('dialog.record').scrollTop);
// 直接一划：前几下得紧跟着按下去发。一下下等回音的话，机器一挤就成了“按住半秒再划”，那本来就算在玩
await Promise.all([touch('touchStart', 200, 640), touch('touchMove', 200, 618), touch('touchMove', 200, 596)]); for (let i = 3; i <= 10; i++) { await touch('touchMove', 200, 640 - i * 22); await settle(16); } await touch('touchEnd');
check('照样能滑页面', await until((y) => document.querySelector('dialog.record').scrollTop > y + 60, y0, 3000));
check('页面在滑，后台知道', (await said('roll')).length > 0); await settle(1500);
if (glass) check('停下来重新拓一张，挂在玻璃上的还在原地', (await until(() => window.__said.filter((m) => m.k === 'leaf').length >= 2, null, 5000)) && (await page.evaluate(() => { const c = document.querySelector('.stay > canvas').getBoundingClientRect(), d = document.querySelector('dialog.record').getBoundingClientRect(); return Math.abs(c.top - d.top) < 3; })), JSON.stringify((await said('leaf')).map((m) => m.soft)));
await shot('m22-4-rolled-' + who);
await page.evaluate(() => { document.querySelector('dialog.record').scrollTop = 0; }); await settle(900);
await page.click('dialog.record .skill-swap'); await page.waitForSelector('dialog.dress[open]');
check('上头又开了一层：歇着', await until(() => window.__said.filter((m) => m.k === 'rest').at(-1)?.on2 === true && document.querySelector('.stay.away'), null, 4000));
await back(); await until(() => !document.querySelector('dialog.dress[open]'));
check('那一层收了：接着玩', await until(() => window.__said.filter((m) => m.k === 'rest').at(-1)?.on2 === false && !document.querySelector('.stay.away'), null, 6000));
// 「空处」得真的空：飘着的小东西正好在手指底下的话，抓住它本来就是在玩
const bare = await page.evaluate(() => [760, 700, 640, 590, 800, 540].find((y) => { const e = document.elementFromPoint(330, y); return e && !e.closest('.hot, button, a, input, select, textarea') && [...document.querySelectorAll('.hot')].every((h) => { const r = h.getBoundingClientRect(); return !r.width || Math.hypot(r.x + r.width / 2 - 330, r.y + r.height / 2 - y) > r.width / 2 + 24; }); }) ?? 760);
await Promise.all([touch('touchStart', 330, bare), touch('touchMove', 310, bare), touch('touchMove', 290, bare)]); for (let i = 3; i <= 8; i++) { await touch('touchMove', 330 - i * 32, bare); await settle(12); } await touch('touchEnd');
if (!glass) check('空处直接一划，照样翻到下一份；这一层跟着换人', (await until((w) => document.querySelector('dialog.record .rhead')?.textContent.slice(0, 40) !== w, was, 4000)) && (await until(() => !document.querySelector('.stay'), null, 4000)));
await calm(); await settle(500); await back(); check('档案收起来，这一层也收干净', (await until(() => !document.querySelector('dialog[open]') && !document.querySelector('.stay'), null, 6000)) && (await said('leave')).length === 1 && await page.evaluate(() => [...document.querySelectorAll('dialog.record *')].every((e) => !e.style.transformOrigin)));
await calm();
};

/* ---------- 画质：放招时封面不能黑掉，字和框按手机屏的细度画 ---------- */
PARTS.fine = async () => {
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); localStorage.setItem('mi_fx_q', '[0.45,0.4]'); }); if (process.env.NIGHT) await page.evaluate(() => { document.documentElement.dataset.miTheme = 'night'; });
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('#peoplePage select', 'p1');
check('走的是显卡那套', await until(() => document.documentElement.dataset.miFx === 'gl', null, 15000));
await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .poster img');
await until(() => { const e = document.querySelector('dialog.record .entrance'); return !e || (!e.hasAttribute('data-on') && !e.firstChild); }, null, 20000); await settle(600);
/** 封面那一块有多亮、中间那张脸有多亮。整屏只拍一遍，量它、存它都用这一张：慢机器上拍一张要好几秒 */
const bright = async (name) => {
  const b = await page.evaluate(() => { const r = document.querySelector('dialog.record .poster').getBoundingClientRect(), k = devicePixelRatio, y = Math.max(0, r.y); return [r.x * k, y * k, r.width * k, Math.min(r.height, 320) * k]; });
  const png = await page.screenshot(SHOT ? { path: `${SHOT}/${name}.png` } : {});
  return page.evaluate(async ([d, b]) => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, ...b, 0, 0, 40, 40); const p = g.getImageData(0, 0, 40, 40).data; let s = 0, f = 0, n = 0; for (let i = 0; i < p.length; i += 4) { const v = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, x = (i / 4) % 40, y = (i / 160) | 0; s += v; if (x > 18 && x < 27 && y > 8 && y < 18) { f += v; n++; } } return [s / 1600, f / n]; }, [png.toString('base64'), b]);
};
const calmly = await bright('fine-0-page'), seen = [], on = () => page.evaluate(() => !!document.querySelector('.cast-all.go'));
const nth = await page.evaluate(() => [...document.querySelectorAll('dialog.record .skill')].findIndex((e) => /·/.test(e.textContent)));
/* 盯着大招那块画布量：每换一帧就把它叠在原来的页面上，看封面多亮。不靠拍屏，拍一张要好几秒，慢机器上一整招都拍不到几张 */
await page.evaluate(async (d) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode();
  const r = document.querySelector('dialog.record .poster').getBoundingClientRect(), B = [r.x, Math.max(0, r.y), r.width, Math.min(r.height, 320)], k = im.width / innerWidth, N = 40;
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); window.__cover = []; let was = '';
  window.__eye = setInterval(() => {
    const e = document.querySelector('.cast-all.go'), v = e?.querySelector('canvas'); if (!v || !v.width) return;
    const q = v.getBoundingClientRect(), sx = v.width / q.width, sy = v.height / q.height;
    g.globalAlpha = 1; g.drawImage(im, ...B.map((x) => x * k), 0, 0, N, N); g.globalAlpha = Number(getComputedStyle(v).opacity); g.drawImage(v, (B[0] - q.x) * sx, (B[1] - q.y) * sy, B[2] * sx, B[3] * sy, 0, 0, N, N);
    const p = g.getImageData(0, 0, N, N).data; let s = 0, f = 0, n = 0; for (let i = 0; i < p.length; i += 4) { const l = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, x = (i / 4) % N, y = (i / 4 / N) | 0; s += l; if (x > 18 && x < 27 && y > 8 && y < 18) { f += l; n++; } }
    const got = [s / N / N, f / n], key = got.map((x) => x.toFixed(2)).join(); if (key !== was) { was = key; window.__cover.push(got); }
  }, 90);
}, (await page.screenshot()).toString('base64'));
const cover = () => page.evaluate(() => window.__cover);
// 一招里换不了几帧（机器太慢）就说明不了什么：再放一招，凑够六帧不一样的
for (let r = 0; r < 6 && (await cover()).length < 6; r++) {
  if (r) { await until(() => !document.querySelector('.cast-all'), null, 30000); await calm(); await page.evaluate(() => { if (document.querySelector('dialog.record').dataset.lock !== undefined) document.querySelector('.play-done').click(); }); await until(() => document.querySelector('dialog.record').dataset.lock === undefined, null, 3000); }
  await page.click(`dialog.record .skill >> nth=${Math.max(0, nth)}`);
  const sig = await until(() => document.querySelector('.cast-all.go')?.dataset.sig, null, 40000); if (!r) check('放的是专属大招', sig, (await texts('dialog.record .skill')).join()); if (!sig) break;
  if (SHOT && !r) for (let i = 1; await on() && i < 14; i++) { await shot('fine-' + i); await settle(200); } // 截图只留第一招的：补放是为了量够，别跟画面抢力气
  await until(() => !document.querySelector('.cast-all.go'), null, 30000);
}
seen.push(...await cover()); await page.evaluate(() => clearInterval(window.__eye));
// 毛病是「周围亮着，单单封面黑一块」。电那招有一段是故意整页熄屏，周围也一起暗，那不算
check('放招时封面还在，不会被压成一片黑', seen.length >= 6 && !seen.some(([all, face]) => all > calmly[0] * 0.5 && face < 5), JSON.stringify([calmly, ...seen.filter((v, i) => i < 5 || v[1] < 5)].slice(0, 16).map((v) => v.map(Math.round))) + ' 共 ' + seen.length + ' 帧');
await until(() => !document.querySelector('.cast-all'), null, 30000); await calm();
await until(() => JSON.parse(localStorage.getItem('mi_fx_hd') || 'null')?.last, null, 12000); /* 没有显卡的机器一帧要画好几秒，台前收场了，后台那帧还没画完，记录会晚到一步 */ const last = await page.evaluate(() => JSON.parse(localStorage.getItem('mi_fx_hd') || 'null')?.last), dpr = await page.evaluate(() => devicePixelRatio);
check('按手机屏的细度画，不是糊的', last && last[0] >= Math.min(2.5, dpr) - 0.01, JSON.stringify([last, dpr]));
/* 大招一放完，满页都是能玩的：先锁上。自己点了「跳过」的是有正事，不锁 */
check('大招看完，页面自己锁上让人放心玩', await until(() => document.querySelector('dialog.record')?.dataset.lock !== undefined, null, 9000)); await settle(500); await shot('fine-90-lock');
await page.evaluate(() => document.querySelector('.play-again').click()); check('「再放一招」真的再放', await until(() => document.querySelector('.cast-all.go'), null, 40000));
await settle(300); await page.evaluate(() => { const r = document.querySelector('.cast-skip').getBoundingClientRect(); window.__c = [r.left + r.width / 2, r.top + r.height / 2]; }); await page.touchscreen.tap(...(await page.evaluate(() => window.__c))); await until(() => !document.querySelector('.cast-all'), null, 30000); await settle(1200);
check('点了「跳过」的，不锁', await page.evaluate(() => document.querySelector('dialog.record')?.dataset.lock === undefined));
// 彩蛋册里的「去找」：合上册子，页面锁好，直接能找
await until(() => { const e = document.querySelector('dialog.record .entrance'); return !e || (!e.hasAttribute('data-on') && !e.firstChild); }, null, 20000); await page.click('dialog.record .eggs-row'); await until(() => document.querySelector('.egg-seek')); await settle(400); await shot('fine-91-eggs');
check('彩蛋册里点「去找」：册子合上，页面锁好', await page.evaluate(() => { const b = document.querySelector('.egg-seek'); b?.click(); return !!b; }) && await until(() => document.querySelector('dialog.record')?.dataset.lock !== undefined && !document.querySelector('.egg-seek'), null, 6000));
await page.evaluate(() => document.querySelector('.play-done')?.click()); await until(() => document.querySelector('dialog.record')?.dataset.lock === undefined, null, 3000); await back(); await until(() => !document.querySelector('dialog[open]'), null, 6000); await settle(300);
await page.click('.top [aria-label*="设置"]'); await page.waitForSelector('#miFine'); await page.evaluate(() => document.querySelector('#miFine').scrollIntoView({ block: 'center' })); await settle(300); await shot('fine-92-settings');
check('设置里写着上一招画得多细、每秒几帧', /上一招画了 \d+ × \d+ 个点，每秒 \d+ 帧/.test((await texts('#miFine p'))[0]), (await texts('#miFine')).join());
check('这一栏没有字冲出去', await page.evaluate(() => [...document.querySelectorAll('#miFine, #miFine *')].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')));
await page.click('#miFine button >> nth=1'); check('改成「流畅」记得住', (await page.evaluate(() => document.querySelector('#miFine .on')?.textContent)) === '流畅' && /流畅|swift/.test(await page.evaluate(() => JSON.stringify(localStorage)))); await page.click('#miFine button >> nth=0'); await back();
check('老版本越记越糊的那条记录清掉了', await page.reload().then(() => page.waitForSelector('.bottom .nav')).then(() => until(() => localStorage.getItem('mi_fx_q') === null, null, 9000)));
};
/* ---------- 各人的脾气：按、展开、往下读、翻到头还往外拽、翻页、关上 ---------- */
PARTS.flip = async () => {
/* 会弯的那张纸：翻页、关页全在后台画，页面这边再忙也不许停；没有显卡也硬画（慢，但一步不少） */
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); }); if (process.env.NIGHT) await page.evaluate(() => { document.documentElement.dataset.miTheme = 'night'; });
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1'); await until(() => document.querySelector('.page.active [data-char="c01"]'));
const idOf = (w) => 'c' + String(WAYS.findIndex((x) => x[0] === w) + 1).padStart(2, '0'), leaf = (k) => page.evaluate((k) => document.querySelector('.leaf')?.dataset[k], k);
const open = async (id) => { await page.evaluate((id) => document.querySelector(`.page.active [data-char="${id}"]`).scrollIntoView({ block: 'center' }), id); await page.click(`.page.active [data-char="${id}"]`); await page.waitForSelector('dialog.record[open] .turns'); };
/** 眼前这一页拓好了，垫在底下的也备好了 */
const ripe = () => until(() => document.documentElement.dataset.miLeaf === 'gl' && document.querySelector('.leaf')?.dataset.ready === document.querySelector('dialog.record[open] .dtitle')?.textContent.trim().replace('角色', 'c') && !document.querySelector('.leaf:popover-open'), null, 9000);
const over = () => until(() => !document.querySelector('.leaf:popover-open') && !document.documentElement.dataset.miTurning, null, 9000);
await open('c03');
check('翻页的后台起得来', await until(() => document.documentElement.dataset.miLeaf === 'gl', null, 15000), await page.evaluate(() => document.documentElement.dataset.miLeaf)); await ripe();
if (process.env.WAY) { // 只看一种：把每一步都拍下来
  await back(); await over(); await settle(300); await open(idOf(process.env.WAY)); await ripe(); await settle(700);
  await flick(-150, { up: false }); await settle(300); await shot('flip-1-hold'); const n = await nameNow(); await touch('touchEnd'); for (let i = 0; i < 6; i++) { await settle(60); await shot('flip-2-go' + i); }
  await turned(n); await over(); await settle(600); await shot('flip-3-there'); await flick(150, { up: false }); await settle(300); await shot('flip-4-hold'); await touch('touchEnd'); await settle(200); await shot('flip-5-back'); await over(); await settle(900);
  await back(); for (let i = 0; i < 6; i++) { await settle(60); await shot('flip-6-shut' + i); } await over(); await settle(300); return shot('flip-7-list');
}
// 掀着不放：面板自己一动不动，动的是盖在上面的那张纸；小牌子还在纸的上面
const n0 = await nameNow();
await flick(-150, { up: false }); await settle(120);
const held = await page.evaluate(() => { const d = document.querySelector('dialog.record'), l = document.querySelector('.leaf:popover-open'), h = document.querySelector('.turn-hint.next.lit'); return { how: l?.dataset.how, still: getComputedStyle(d).transform, hint: h?.textContent, order: !!l && !!h && !!(l.compareDocumentPosition(h) & 4) }; });
check('往左划：纸跟着手指弯起来，底下的面板一动不动', held.how === 'hold' && held.still === 'none', JSON.stringify(held));
check('旁边写着下一份是谁，没被纸盖住', /角色04/.test(held.hint || '') && held.order, JSON.stringify(held));
// 掀着等一会儿：让它自己挑好这台机器带得动的粗细（换粗细的那一下不算数）
await page.evaluate(async () => { let was = localStorage.getItem('mi_leaf_lv'), at = performance.now(); const t0 = at; while (performance.now() - at < 900 && performance.now() - t0 < 9000) { await new Promise((f) => setTimeout(f, 60)); const v = localStorage.getItem('mi_leaf_lv'); if (v !== was) { was = v; at = performance.now(); } } });
// 松手的同时，让页面这边整整卡死一阵：纸照样一帧接一帧地走。卡多久看机器：六百毫秒，画得慢的机器按八帧算（不然一帧都轮不上，等于没查）
const when = () => page.evaluate(() => new Promise((ok) => { const f = ({ data: m }) => { if (m.k !== 'when') return; window.__leaf.removeEventListener('message', f); ok(m.at); }; window.__leaf.addEventListener('message', f); window.__leaf.postMessage({ k: 'when' }); }));
const steps = (L) => L.slice(1).map((t, i) => t - L[i]), lately = steps((await when()).slice(-13)), beat = lately.reduce((x, y) => x + y, 0) / (lately.length || 1) || 16, jam = Math.round(Math.min(2400, Math.max(600, 8 * beat)));
await page.evaluate((jam) => { addEventListener('pointerup', () => { const t = performance.now(); while (performance.now() - t < jam); window.__jam = [performance.timeOrigin + t, performance.timeOrigin + performance.now()]; }, { once: true }); }, jam);
await touch('touchEnd'); const went = await turned(n0);
check('松手就翻到下一份', went && (await nameNow()) === '角色04', await nameNow());
check('翻完收拾干净，停在最上面', (await over()) && (await page.evaluate(() => { const d = document.querySelector('dialog.record'); return d.scrollTop === 0 && getComputedStyle(d).opacity === '1' && !d.getAnimations().length && !document.querySelector('.flight'); })));
{ const [a, b] = await page.evaluate(() => window.__jam), all = await when(), during = all.filter((t) => t > a && t < b), stop = Math.max(...steps([a, ...during, b])), gap = Number(await leaf('gap')), ms = Number(await leaf('ms')), after = all.filter((t) => t >= b).slice(0, 12), said = `平时一帧 ${Math.round(beat)}，卡了 ${jam} 毫秒，这当中画了 ${during.length} 帧、最久停 ${Math.round(stop)}；整趟平均 ${ms}、最久停 ${gap}；松开以后每帧 ${steps([b, ...after]).map(Math.round).join('/')}`;
  console.log('（翻页的节奏：' + said + '）'); check('页面卡死的那一阵里，纸一直在走', during.length > 2 && stop < Math.max(300, jam / 2), said); check('整趟翻下来，没有哪一下停得离谱', gap > 0 && gap < Math.max(700, 5 * ms), said); }
// 拽一点点：弹回去
await ripe(); await flick(-34, { steps: 8, gap: 40 }); check('划一点点就松手：躺回去，还是这一份', (await over()) && (await nameNow()) === '角色04');
// 往下读到一半再翻：拓的是眼前这一截；翻回来又从头开始
await page.evaluate(() => document.querySelector('dialog.record').scrollTo(0, 240)); await ripe(); await flick(150); check('读到一半也能翻，翻过去从头看起', (await turned('角色04')) && (await over()) && (await page.evaluate(() => document.querySelector('dialog.record').scrollTop)) === 0 && (await nameNow()) === '角色03', await nameNow());
// 连着划两下：第一下还没翻完，第二下也算数
await ripe(); await flick(-150, { steps: 6, gap: 8 }); await flick(-150, { steps: 6, gap: 8 }); check('连着划两下，就翻两份', (await until(() => document.querySelector('dialog.record[open] .dtitle')?.textContent.trim() === '角色05', null, 6000)) && (await over()), await nameNow());
// 上一页还飘在上面，手指又掀起了下一页
await ripe(); await flick(-150); await turned('角色05'); await flick(-150, { up: false }); const mid = await page.evaluate(() => document.querySelector('.leaf:popover-open')?.dataset.how); await touch('touchEnd'); check('上一页还没走完，也能接着掀下一页', mid === 'hold' && (await until(() => document.querySelector('dialog.record[open] .dtitle')?.textContent.trim() === '角色07', null, 6000)) && (await over()), mid + ' ' + (await nameNow()));
// 按钮也走同一张纸
await ripe(); await page.evaluate(() => { window.__how = []; new MutationObserver(() => window.__how.push(document.querySelector('.leaf')?.dataset.how)).observe(document.querySelector('.leaf'), { attributes: true, attributeFilter: ['data-how'] }); const b = document.querySelectorAll('dialog.record .turns button')[0]; b.scrollIntoView(); }); await ripe(); await page.evaluate(() => document.querySelectorAll('dialog.record .turns button')[0].click());
check('最下面的按钮也走同一张纸', (await turned('角色07')) && (await over()) && (await nameNow()) === '角色06' && (await page.evaluate(() => window.__how.includes('turn'))), await nameNow());
// 关上：列表马上就能摸到，那一页自己在上面演完
// 盯着“面板关上”那一刻本身，不靠一帧一帧去撞：慢机器上两件事会落在同一帧里
await ripe(); await page.evaluate(() => { window.__shut = {}; const t0 = performance.now(), d = document.querySelector('dialog.record[open]'), leaf = () => !!document.querySelector('.leaf:popover-open');
  const eye = new MutationObserver(() => { if (window.__shut.free || (d.isConnected && d.open)) return; window.__shut = { free: performance.now() - t0, still: leaf() }; }); eye.observe(document.documentElement, { attributes: true, attributeFilter: ['open'], childList: true, subtree: true });
  const f = () => { if (window.__shut.free && !leaf()) { eye.disconnect(); window.__shut.all = performance.now() - t0; } else requestAnimationFrame(f); }; requestAnimationFrame(f); });
await back(); await until(() => window.__shut.all, null, 9000); const sh = await page.evaluate(() => window.__shut);
check('关上：面板先让开，那一页还在上面接着演', sh.still && sh.free < sh.all, JSON.stringify(sh)); await calm();
check('关完了什么也没剩下', await page.evaluate(() => { const d = document.querySelector('dialog.record'); return !document.querySelector('.leaf:popover-open') && !document.documentElement.dataset.miTurning && (!d || (!d.style.opacity && d.dataset.gone === undefined)); }));
// 正翻着的时候，垫在底下的一直是下一份，不许提前换成“下下份”（下下份 c03 刚才看过，它的样子早就留着了）
await open('c01'); await ripe(); await page.evaluate(() => { window.__late = 1200; window.__enough = () => window.__hue.filter((h) => h[0] === '角色02').length > 8; /* 慢机器一秒也采不到几下：采够了再让开 */ window.__hue = []; const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 1; const f = () => { const l = document.querySelector('.leaf:popover-open canvas'); if (l && document.querySelector('.leaf').dataset.how === 'turn') { const k = l.width / l.getBoundingClientRect().width; g.clearRect(0, 0, 1, 1); g.drawImage(l, 366 * k, 140 * k, 16 * k, 40 * k, 0, 0, 1, 1); const [R, G, B, A] = g.getImageData(0, 0, 1, 1).data; if (A > 200) window.__hue.push([document.querySelector('dialog.record .dtitle')?.textContent.trim(), Math.round((G - R) / (R + G + B + 1) * 300)]); } if (!window.__hueOff) requestAnimationFrame(f); }; f(); });
await flick(-150); await turned('角色01'); await over(); const hue = await page.evaluate(() => { window.__late = 0; window.__hueOff = 1; return window.__hue; }), all = hue.filter((h) => h[0] === '角色02').map((h) => h[1]), then = all.slice(all.findIndex((h) => h > 40)); // 角色02 的封面是青绿的（六十多），下下份淡（十上下）；上一页还没让开时是紫的（负的）
check('翻的时候垫在底下的一直是下一份，没闪过下下份', all.some((h) => h > 40) && then.length > 2 && then.every((h) => h > 40), [...new Set(all)].join()); await back(); await over(); await calm();
// 每种材质都翻一回、关一回：翻过去就是下一种，正好关它的
const bad = [], say = async (w, f) => { if (!(await f)) bad.push(w); };
for (const [i, [w]] of WAYS.entries()) {
  await open(idOf(w)); await say(w + '没备好', ripe()); const n = await nameNow(), next = WAYS[i + 1]?.[0] || 'paper'; await flick(-150); await say(w + '没翻过去', turned(n)); if ((await leaf('mat')) !== w) bad.push(w + '用成了' + (await leaf('mat')));
  await over(); await say(next + '没备好', ripe()); await back(); if (i < 9 && (await until((k) => document.querySelector('.leaf')?.dataset.how === 'shut' && document.querySelector('.leaf').dataset.mat === k, next, 1500)) !== true) bad.push(next + '关的时候没照自己的来'); await say(next + '没关好', until(() => !document.querySelector('dialog[open]'))); await over(); await calm();
}
await open('c01'); await ripe(); await back(); await say('bolt没关好', until(() => !document.querySelector('dialog[open]'))); await over(); await calm();
check('十种材质都翻得过去、关得上', !bad.length && (await page.evaluate(() => document.documentElement.dataset.miLeaf)) === 'gl', bad.join('；'));
// 切到后台太久，显卡把画布收走了：自己重新来，不许卡住
await open('c03'); await ripe(); await page.evaluate(() => window.__leaf.postMessage({ k: 'lose' })); await settle(200); await flick(-150); check('画布被收走了：这一下照老办法翻', await turned('角色03'), await nameNow());
await flat(); check('过一会儿自己又好了', (await ripe())); const k3 = await nameNow(); await flick(150); check('又能翻了', (await turned(k3)) && (await over()) && (await leaf('how')) === undefined, await nameNow());
};
PARTS.ways = async () => {
await page.evaluate(() => { localStorage.setItem('mi_turn_tip', '9'); }); if (process.env.NIGHT) await page.evaluate(() => { document.documentElement.dataset.miTheme = 'night'; });
await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1'); await until(() => document.querySelector('.page.active [data-char="c01"]'));
const only = (process.env.WAY || '').split(',').filter(Boolean), list = WAYS.map((w, i) => [...w, 'c' + String(i + 1).padStart(2, '0')]).filter((w) => !only.length || only.includes(w[0]));
const rec = (f, a) => page.evaluate(([f, a]) => new Function('d', 'a', 'return ' + f)(document.querySelector('dialog.record[open]'), a), [f, a]), panes = (k) => rec(`d.querySelectorAll('.mn.on-${k} > canvas').length`), gone = () => until(() => !document.querySelector('.mn > canvas'), null, 6000);
const open = async (id) => { await page.evaluate((id) => document.querySelector(`.page.active [data-char="${id}"]`).scrollIntoView({ block: 'center' }), id); await page.click(`.page.active [data-char="${id}"]`); await page.waitForSelector('dialog.record[open][data-manner]'); await until(() => !document.querySelector('.entrance[data-on]') && !document.querySelector('.flight'), null, 9000); await settle(250); };
const pullBy = async (far, hold = 0) => { const y0 = 640, s = -1; await touch('touchStart', 210, y0); for (let i = 1; i <= 14; i++) { await touch('touchMove', 210, y0 + (s * far * i) / 14); await settle(14); } await settle(hold); };
const got = () => page.evaluate(() => JSON.parse(localStorage.getItem('mi_eggs') || '{}')), wide = [], press = [], rails = [], fins = [], pulls = [], short = [], turns = [], closes = [], who = [];
for (const [flair, , , , id] of list) {
  await open(id); if ((await rec('d.dataset.manner')) !== flair) who.push(flair + '→' + (await rec('d.dataset.manner')));
  await until(() => document.querySelector('dialog.record .turns') && document.querySelector('dialog.record .fold'));
  // 往下读
  await rec('d.scrollTo(0, 0)'); await settle(120); const all = await rec('d.scrollHeight - d.clientHeight'); for (let i = 1; i <= 8; i++) { await rec(`d.scrollTo(0, ${Math.round((all * i) / 14)})`); await settle(24); }
  if (!(await until(() => document.querySelector('.mn.on-glass > canvas'), null, 1500))) rails.push(flair); await settle(140); await shot(`ways-${flair}-3-rail`);
  await rec('d.scrollTo(0, 1e6)'); if (!(await until(() => document.querySelectorAll('.mn.on-glass > canvas').length >= 2, null, 2000))) fins.push(flair); await settle(330); await shot(`ways-${flair}-4-bottom`); if (!(await gone())) fins.push(flair + ':没收');
  // 点一下：收着的那一栏真的开了，这一下也画了
  await rec("d.querySelector('.fold').scrollIntoView({ block: 'center' })"); if (await rec("d.querySelector('.fold').open")) { await page.click('dialog.record .fold > summary'); await until(() => !document.querySelector('dialog.record .fold').open); } await settle(420); await gone(); await page.click('dialog.record .fold > summary');
  if (!(await until(() => document.querySelector('.mn.on-page > canvas') && document.querySelector('.fold[data-mn-open][open]'), null, 1500))) press.push(flair + ':没反应'); await settle(170); await shot(`ways-${flair}-1-press`); if (!(await gone())) press.push(flair + ':没收');
  if (await rec('d.scrollWidth > d.clientWidth + 1')) wide.push(flair);
  // 翻到头还往外拽：拽一点点弹回去；拽够了露馅
  await rec('d.scrollTo(0, 1e6)'); await gone(); await settle(80); const was = JSON.stringify(await got());
  await pullBy(60); await shot(`ways-${flair}-5-tug`); await touch('touchEnd'); await settle(620); if (JSON.stringify(await got()) !== was || (await rec("getComputedStyle(d.querySelector('.record-page')).translate")) !== 'none') short.push(flair); await gone();
  if (flair === 'metal') { await pullBy(330, 60); await touch('touchEnd'); await gone(); } // 头一回只到 99%，得再拽一把
  await pullBy(330, flair === 'metal' || flair === 'bolt' ? 1100 : 60); await shot(`ways-${flair}-6-pull`); await touch('touchEnd'); await settle(260); await shot(`ways-${flair}-7-go`);
  if (!(await until(() => document.querySelector('.egg-say'), null, 5000)) || JSON.stringify(await got()) === was) pulls.push(flair + ':没露馅'); await settle(500); await shot(`ways-${flair}-8-say`);
  if (!(await until(() => !document.querySelector('.mn > canvas') && !document.querySelector('dialog.record[data-pulling]') && getComputedStyle(document.querySelector('dialog.record .record-page')).translate === 'none', null, 6000))) pulls.push(flair + ':没收');
  // 翻到下一份，再翻回来
  const n = await nameNow(); await rec("d.scrollTo(0, 0)"); await gone(); await flick(-190); await settle(150); await shot(`ways-${flair}-9-turn`); await settle(140); await shot(`ways-${flair}-9-turn2`); const went = await turned(n); await flat();
  const m = await nameNow(); await until(() => !document.querySelector('.entrance[data-on]'), null, 9000); await flick(190); const home = await turned(m); await flat(); if (!went || !home || (await nameNow()) !== n) turns.push(flair + ':' + [went, home, await nameNow()]);
  await until(() => !document.querySelector('.entrance[data-on]'), null, 9000); await settle(300);
  // 关上：前几步是点进来的卡，走它自己的收法；翻过页的就按 TA 的脾气走
  await back(); await settle(210); await shot(`ways-${flair}-10-close`); await settle(170); await shot(`ways-${flair}-10-close2`); if (!(await until(() => !document.querySelector('dialog[open]') && !document.querySelector('.mn'), null, 5000))) closes.push(flair); await calm();
}
check('十种元素各认各的脾气', !who.length, who.join()); check('点一下有反应，点的东西照样好使', !press.length, press.join()); check('往下读，右边那根跟着走', !rails.length, rails.join()); check('读到底有个小收尾，演完收走', !fins.length, fins.join()); check('哪一样都没把档案撑宽', !wide.length, wide.join());
check('拽一点点：弹回去，什么也不发生', !short.length, short.join()); check('拽够了：各露各的馅，记进彩蛋册', !pulls.length, pulls.join()); check('翻过去、翻回来都正常', !turns.length, turns.join()); check('关得干净', !closes.length, closes.join());
// 动效调轻：老老实实的一张纸，点了、滚了都不冒东西
await page.evaluate(() => { localStorage.setItem('mi_motion', 'soft'); }); await page.reload(); await page.waitForSelector('.bottom .nav'); await page.click('.bottom .nav[data-go="peoplePage"]'); await page.selectOption('.page.active select', 'p1'); await page.click('.page.active [data-char="c01"]'); await page.waitForSelector('dialog.record[open] .fold');
await page.evaluate(() => { window.__mn = 0; new MutationObserver((L) => { for (const m of L) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('.mn') || n.closest('.mn'))) window.__mn++; }).observe(document.body, { childList: true, subtree: true }); });
await page.click('dialog.record .fold > summary'); await rec('d.scrollTo(0, 1e6)'); await settle(300); await pullBy(330); await touch('touchEnd'); await settle(200); check('动效调轻以后，就是老老实实的一张纸', !(await page.evaluate(() => window.__mn)) && (await rec("getComputedStyle(d.querySelector('.record-page')).translate")) === 'none', String(await page.evaluate(() => window.__mn)));
};

try { await PARTS[PART](); } catch (e) { check('跑完整段', false, String(e.message).split('\n').slice(0, 14).join(' ') + ' ｜当时：' + await page.evaluate(async () => JSON.stringify({ 画面: await Promise.race([new Promise((ok) => requestAnimationFrame(() => ok('还在动'))), new Promise((ok) => setTimeout(() => ok('三秒没有新的一帧'), 3000))]), 后台: (window.__said || []).slice(-6).map((m) => m.k), 弹层: [...document.querySelectorAll('dialog')].map((d) => `${d.className}${d.open ? '开' : '关'}`), 页: document.querySelector('.page.active')?.id, 招: document.querySelector('.cast-all')?.className, 特效: document.documentElement.dataset.miFx, 提示: [...document.querySelectorAll('.toast .toast-in')].map((t) => t.textContent), 开了: Math.round(performance.now()) })).catch(() => '页面没了')); await Promise.resolve(shot('m4-crash-' + PART)).catch(() => console.log('（挂了以后连照片也没拍成）')); }
check('页面没有报错', errors.length === 0, errors.slice(0, 4).join(' | '));
await browser.close();
for (const [s, n, x] of results) console.log(s === 'PASS' ? '  ✓' : '  ✗', n, x ? '→ ' + x : '');
const bad = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${{ flip: '会弯的纸', gl: '显卡特效', sig: '专属大招', egg: '彩蛋和改招名', stay: '余韵', fine: '画质', edit: '提修改', sort: '排顺序', group: '分段和多选', photo: '参考图', cards: '人物卡牌', things: '各种卡片', touch: '小反馈', cover: '换封面', kin: '联动卡共用图', ways: '各人的手感', big: '系统字号调大', shelf: '时间线和资料柜', space: '纵览模式', leaf: '档案翻页', pack: '扩展包', fx: '招牌特效', unfold: '翻开和合上' }[PART]}：${results.length - bad}/${results.length} 通过\n`);
process.exit(bad ? 1 : 0);
