// 新界面冒烟测试：把 dist/bundle.json 当作外壳自带界面，在手机尺寸浏览器里跑一遍。
// 云端全部用假数据（下面的 FIXTURE），不碰真实账号和档案。
// 用法：npm run build && node scripts/ui-smoke.mjs   （SHOT_DIR=目录 可以顺便存截图）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { bundleText } from './textzoom.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(new URL(import.meta.url).pathname);
const www = path.resolve(here, '..', '..', 'www');
const bundlePath = path.resolve(here, '..', 'dist', 'bundle.json');
const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
const SB = 'https://wkcdgzdqidzsnudvqcdu.supabase.co';
const SHOT = process.env.SHOT_DIR;

/* ---------- 假数据 ---------- */
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'tester@example.com', user_metadata: { display_name: '测试员' } };
const PASSWORD = 'correct-horse';
const p = (id, code, name, short_name, description) => ({ id, code, name, short_name, description, project_status: 'active', current_checkpoint: null, owner_id: USER.id });
const FIXTURE = {
  projects: [p('p1', 'STAR', '星海旅人', null, '一段测试用的世界简介：灯塔、旧信和不肯靠岸的船。'), p('p2', 'TEA', '雾港茶馆', '茶馆', null)],
  worlds: [1, 2, 3].map((i) => ({ id: 'w' + i, project_id: i < 3 ? 'p1' : 'p2', code: 'W' + i, name: '世界线 ' + i, world_kind: i === 2 ? '独立IF' : '正史', parent_world_id: i === 2 ? 'w1' : null, canon_level: i === 2 ? '独立分支' : '最高', description: i === 1 ? '测试用的主世界说明。' : null, status: 'active' })),
  timeline_events: [1, 2, 3, 4].map((i) => ({ id: 'e' + i, project_id: 'p1', world_id: i < 4 ? 'w1' : 'w2', chapter_id: i === 1 ? 'ch1' : null, title: '节点 ' + i, story_order: i === 3 ? null : i, summary: '节点 ' + i + ' 的测试摘要', event_type: '剧情事件' })),
  characters: [1, 2, 3, 4, 5].map((i) => ({ id: 'c' + i, project_id: i < 4 ? 'p1' : 'p2', canonical_name: '角色' + i, display_name: null, aliases: i === 1 ? ['阿一'] : [], role_label: i === 1 ? '守灯人' : null, status: null, base_profile: '角色' + i + '的测试资料。', personality_core: '安静', hard_rules: null, profile_facets: i === 1 ? { 爱好: '收集旧信', 小档案: { 口头禅: '再等一下' } } : {} })),
  character_world_presence: [{ id: 'pr1', character_id: 'c1', world_id: 'w1', identity_in_world: '守灯人', current_state: '在灯塔值夜', active: true }],
  character_state_history: [{ id: 'sh1', character_id: 'c1', world_id: 'w1', event_id: 'e2', state_kind: '心境', state_before: '犹豫', state_after: '坚定', why_changed: '收到旧信', active_from_order: 2 }],
  relationship_members: [{ id: 'rm1', relationship_id: 'r1', character_id: 'c1' }, { id: 'rm2', relationship_id: 'r1', character_id: 'c2' }],
  relationship_stage_history: [{ id: 'rs1', relationship_id: 'r1', event_id: 'e1', stage_name: '初遇', stage_detail: '在雾里擦肩', story_order: 1, active: false }, { id: 'rs2', relationship_id: 'r1', event_id: 'e2', stage_name: '试探', stage_detail: '交换了一封信', story_order: 2, active: true }],
  chapters: [{ id: 'ch1', project_id: 'p1', world_id: 'w1', title: '第一章 灯塔', chapter_type: '正文', story_order: 1, summary: '第一章测试摘要' }],
  event_characters: [{ event_id: 'e1', character_id: 'c1', role_in_event: '主视角' }, { event_id: 'e2', character_id: 'c2', role_in_event: '来信人' }],
  event_relationships: [{ event_id: 'e2', relationship_id: 'r1', effect_note: '关系升温' }],
  world_links: [{ id: 'wl1', from_world_id: 'w1', to_world_id: 'w2', relation_label: '平行分支', relation_note: '从节点 2 分出去' }],
  plot_threads: [{ id: 'th1', project_id: 'p1', world_id: 'w1', title: '没寄出的信', thread_status: '未回收', detail: '测试伏笔' }],
  v_character_reference_index: [{ id: 'img1', character_id: 'c1', project_id: 'p1', world_id: null, title: '正脸参考', angle: '正脸', is_primary: true, storage_path: 'u/c1/img1.png' }, { id: 'img2', character_id: 'c1', project_id: 'p1', world_id: 'w1', title: '值夜服饰', angle: '服饰', is_primary: false, storage_path: 'u/c1/img2.png' }],
  relationships: [{ id: 'r1', project_id: 'p1', world_id: 'w1', name: '角色1×角色2', relation_kind: 'cp', current_stage: '试探' }, { id: 'r2', project_id: 'p2', world_id: 'w3', name: '角色4×角色5', relation_kind: 'cp', current_stage: '同盟' }],
  backfill_tasks: [{ id: 'b1', backfill_status: '待补' }, { id: 'b2', backfill_status: '已完成' }],
  v_pending_user_edits: [1, 2, 3, 4].map((i) => ({ change_set_id: 's' + i, change_item_id: 'ci' + i, created_at: `2026-12-0${i}T00:00:00Z`, summary: '修改提议 ' + i, action_label: '修改', reason: null, target_table: 'characters', target_id: 'c1',
    payload: i === 1 ? { before: { base_profile: '角色1的测试资料。' }, patch: { base_profile: '角色1的完整测试资料，守着灯塔。' }, user_note: '补一句身份', impact_checklist: ['人物档案', '世界内状态'] } : {} })),
  memories: [1, 2, 3].map((i) => ({ id: 'm' + i, project_id: 'p1', title: '记忆 ' + i, character_id: i === 1 ? 'c1' : null, source_id: i === 2 ? 's1' : null, summary: '记忆 ' + i + ' 的内容' + (i === 3 ? '，提到了雾中的钟声' : '') })),
  sources: [1, 2].map((i) => ({ id: 's' + i, project_id: 'p1', title: '资料 ' + i, source_type: '原稿' })),
  source_chunks: [
    { id: 'k1', source_id: 's1', chunk_order: 1, chunk_kind: '段落', source_locator: '资料 1 · 第 1 段', metadata: { format: 'word_blocks_v1' }, raw_text: JSON.stringify({ format: 'word_blocks_v1', blocks: [{ kind: 'paragraph', text: '灯塔下的第一段原文，写着潮汐表。' }, { kind: 'table', index: 1, rows: [['潮位', '时间'], ['高', '六点']] }] }) },
    { id: 'k2', source_id: 's1', chunk_order: 2, chunk_kind: '段落', source_locator: '资料 1 · 第 2 段', metadata: {}, raw_text: '较早迁移的一段纯文字原文。' },
  ],
  source_chunk_links: [{ id: 'l1', source_chunk_id: 'k1', target_type: 'memories', target_id: 'm1' }],
  quotes: [{ id: 'q1', project_id: 'p1', world_id: 'w1', character_id: 'c1', quote_text: '再等一下，船就回来了。', why_it_matters: '贯穿全篇的口头禅' }],
  writing_rules: [{ id: 'wr1', project_id: 'p1', rule_text: '对白不要解释情绪', rule_scope: '总体' }],
  archive_checks: [{ id: 'ac1', project_id: 'p1', title: '第一章归档核对', status: '通过' }],
  change_log: [1, 2, 3].map((i) => ({ id: 'cl' + i, revision: 40 - i, table_name: 'characters', row_id: 'c1', action_label: i === 1 ? '修改' : '新增', summary: '更新了角色1 · 第 ' + i + ' 次', created_at: `2026-12-${String(10 - i).padStart(2, '0')}T08:30:00Z`,
    old_data: i === 1 ? { id: 'c1', canonical_name: '角色1', base_profile: '角色1的旧资料。' } : null, new_data: { id: 'c1', canonical_name: '角色1', base_profile: '角色1的测试资料。' } })),
  search_terms: [{ id: 't1', term: '灯塔', priority: 5 }, { id: 't2', term: '旧信', priority: 3 }, { id: 't3', term: '雾港', priority: 1 }, { id: 't4', term: '守夜', synonyms: ['值夜'], points_to_label: '守灯人', priority: 2 }],
  ui_sort_preferences: [{ id: 'o1', scope_type: 'projects', scope_key: 'home', item_id: 'p2', position: 0 }, { id: 'o2', scope_type: 'projects', scope_key: 'home', item_id: 'p1', position: 1 }],
};
// 一张 2×2 的小图：缩略图和“原图”都用它
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
const PNG_URI = 'data:image/png;base64,' + PNG.toString('base64');
let signCalls = 0;
let revision = 41;
let network = 'online';
let restCalls = [];
const stray = [];

/* ---------- 浏览器与假云端 ---------- */
const results = [];
const check = (name, ok, extra = '') => results.push([ok ? 'PASS' : 'FAIL', name, ok ? '' : String(extra)]);
const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, isMobile: true, hasTouch: true, locale: 'zh-CN' });
await ctx.route('**/*', async (r) => {
  const req = r.request();
  const u = new URL(req.url());
  if (u.hostname === 'app.local') {
    if (u.pathname === '/builtin/bundle.json') return r.fulfill({ body: bundleText(bundlePath), contentType: 'application/json' });
    const f = path.join(www, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  }
  if (u.origin === SB && u.pathname.startsWith('/functions/v1/')) return json(r, 404, { error: '测试里没有云端更新' });
  if (u.origin === SB && u.pathname.startsWith('/auth/v1/')) {
    if (network === 'offline') return r.abort('internetdisconnected');
    if (u.pathname === '/auth/v1/token') {
      const body = req.postDataJSON() || {};
      if (u.searchParams.get('grant_type') === 'password' && (body.email !== USER.email || body.password !== PASSWORD)) return json(r, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
      return json(r, 200, { access_token: 'test-access-' + Date.now(), refresh_token: 'test-refresh', user: USER });
    }
    if (u.pathname === '/auth/v1/user' && req.method() === 'PUT') {
      USER.user_metadata = { ...USER.user_metadata, ...(req.postDataJSON()?.data || {}) };
      return json(r, 200, USER);
    }
    return json(r, 404, { msg: 'not mocked' });
  }
  if (u.origin === SB && u.pathname.startsWith('/rest/v1/')) {
    if (network === 'offline') return r.abort('internetdisconnected');
    if (!/^Bearer test-access-/.test(req.headers().authorization || '')) return json(r, 401, { message: 'JWT expired' });
    const table = u.pathname.slice('/rest/v1/'.length);
    restCalls.push(table);
    let rows = table === 'app_meta' ? [{ id: 1, current_revision: revision }] : table === 'character_reference_images' ? FIXTURE.v_character_reference_index.map((r) => ({ ...r, archived: false })) : table === 'character_reference_previews' ? [{ image_id: 'img1', preview_data_uri: PNG_URI }] : FIXTURE[table] || [];
    // 像真云端一样：没点名的列不返回（同步时原文块不带正文、修改记录不带前后全文）
    const sel = u.searchParams.get('select');
    if (sel && sel !== '*') { const cols = sel.split(','); rows = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => cols.includes(k)))); }
    for (const [k, v] of u.searchParams) {
      if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
      if (v.startsWith('ilike.')) { const needle = v.slice(6).replace(/^%|%$/g, '').replace(/\\(.)/g, '$1').toLowerCase(); rows = (FIXTURE[table] || []).filter((r) => String(r[k] || '').toLowerCase().includes(needle)).map((r) => (sel && sel !== '*' ? Object.fromEntries(Object.entries(r).filter(([c]) => sel.split(',').includes(c))) : r)); continue; }
      if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
      else if (v === 'is.null') rows = rows.filter((r) => r[k] == null);
      else if (v.startsWith('in.(')) { const set = new Set(v.slice(4, -1).split(',')); rows = rows.filter((r) => set.has(String(r[k]))); }
    }
    const offset = Number(u.searchParams.get('offset') || 0);
    const limit = Number(u.searchParams.get('limit') || 1000);
    return json(r, 200, rows.slice(offset, offset + limit));
  }
  if (u.origin === SB && u.pathname.startsWith('/storage/v1/object/sign/character-references/')) {
    if (network === 'offline') return r.abort('internetdisconnected');
    signCalls++;
    if (req.method() === 'POST') return json(r, 200, { signedURL: u.pathname.slice('/storage/v1'.length) + '?token=test' });
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: PNG });
  }
  stray.push(u.href);
  return r.abort();
});
await ctx.addInitScript(() => {
  window.__barsCalls = [];
  window.Capacitor = { isNativePlatform: () => false, Plugins: { MiShell: {
    setBarsColor: (o) => { window.__barsCalls.push(o); return Promise.resolve(); },
    getAppInfo: () => Promise.resolve({ versionCode: 100, versionName: '0.13.0+7', canInstall: true, sdk: 36 }),
    addListener: () => ({ remove() {} }),
    installApk: () => Promise.resolve({ status: 'installing' }),
  } } };
});

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
const settle = (ms) => page.waitForTimeout(ms);
const shot = (name) => (SHOT ? page.screenshot({ path: path.join(SHOT, name + '.png'), fullPage: false }) : null);
const activeId = () => page.evaluate(() => document.querySelector('.page.active')?.id);
const text = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim()), sel);
const waitPage = (id, ms = 6000) => page.waitForFunction((x) => document.querySelector('.page.active')?.id === x, id, { timeout: ms }).then(() => true, () => false);
const syncText = () => page.evaluate(() => document.querySelector('.top .sub')?.textContent || '');
const waitSynced = (ms = 8000) => page.waitForFunction(() => /已是最新|完整同步|同步未完成|同步没成功/.test(document.querySelector('.top .sub')?.textContent || ''), null, { timeout: ms }).then(() => true, () => false);

/* 1 启动：外壳加载新界面，未登录显示登录页 */
await page.goto('http://app.local/index.html');
check('外壳跑的是新界面包', await page.waitForFunction((v) => window.__MI_SHELL__?.running?.version === v, bundle.version, { timeout: 6000 }).then(() => true, () => false));
check('未登录显示登录页', await waitPage('authPage'), await activeId());
const ui = await page.evaluate(() => ({ v: window.__MI_UI__?.version, back: typeof window.__MI_UI__?.back, nav: !!document.querySelector('.bottom'), h1: document.querySelector('#authPage h1')?.textContent }));
check('界面登记了 __MI_UI__', ui.v === bundle.version && ui.back === 'function', JSON.stringify(ui));
check('登录页不显示底部导航', !ui.nav);
check('从没登录过时用通用问候', ui.h1 === '欢迎回来。', ui.h1);
await page.waitForFunction(() => !document.getElementById('mi-shell-splash'), null, { timeout: 4000 }).catch(() => {});
await shot('ui-1-auth');

/* 2 密码错误有人话提示 */
await page.fill('#authPage input[type=email]', USER.email);
await page.fill('#authPage input[type=password]', 'wrong');
await page.click('#authPage button[type=submit]');
await page.waitForFunction(() => /邮箱或密码不对/.test(document.querySelector('#authPage .notice')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
check('密码错误提示“邮箱或密码不对”', /邮箱或密码不对/.test((await text('#authPage .notice'))[0] || ''), (await text('#authPage .notice'))[0]);

/* 3 登录 → 首次同步 → 书房 */
await page.fill('#authPage input[type=password]', PASSWORD);
await page.click('#authPage button[type=submit]');
check('登录后进入书房', await waitPage('homePage'), await activeId());
check('首次同步完成', await waitSynced(), await syncText());
// 数字是从 0 数上去的，等它们数完
check('统计数字会数到终点', await page.waitForFunction(() => { const xs = [...document.querySelectorAll('.stat .counter')]; return xs.length === 6 && xs.every((e) => e.textContent === e.dataset.value); }, null, { timeout: 5000 }).then(() => true, () => false));
const home = await page.evaluate(() => ({
  stats: Object.fromEntries([...document.querySelectorAll('.stat')].map((e) => [e.querySelector('.stat-label').textContent, e.querySelector('.num').textContent])),
  projects: [...document.querySelectorAll('.project-card .title')].map((e) => e.textContent),
  eyebrow: document.querySelector('.hero .eyebrow')?.textContent,
  chips: [...document.querySelectorAll('.hero .chip')].map((e) => e.textContent),
  pending: document.querySelectorAll('#homePage .stack .card').length,
  pendingNote: document.querySelector('#homePage .stack .muted')?.textContent,
  backfill: document.querySelector('.banner .textbtn')?.textContent,
  nav: [...document.querySelectorAll('.bottom .nav')].map((e) => e.dataset.go),
}));
check('统计数字对得上', home.stats['项目'] === '2' && home.stats['世界线'] === '3' && home.stats['时间节点'] === '4' && home.stats['人物'] === '5' && home.stats['关系线'] === '2' && home.stats['待核对修改'] === '4', JSON.stringify(home.stats));
check('项目按“我排的顺序”显示', home.projects.join('|') === '茶馆|星海旅人', home.projects.join('|'));
check('书房显示账号自己的称呼', home.eyebrow === '测试员的私人世界档案馆', home.eyebrow);
check('快捷词来自检索词库', home.chips.join('|') === '灯塔|旧信|守夜|雾港', home.chips.join('|'));
check('待核对修改只放 3 条并注明总数', home.pending === 3 && /共 4 条/.test(home.pendingNote || ''), JSON.stringify([home.pending, home.pendingNote]));
check('待补证只数没完成的', /^1 项待补证/.test(home.backfill || ''), home.backfill);
check('底部导航用旧页面 id', home.nav.join(',') === 'homePage,worldPage,timelinePage,peoplePage,archivePage', home.nav.join(','));
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('mi_session_v3') || 'null')?.user?.id);
check('登录状态存在本机', saved === USER.id);
await shot('ui-2-home-paper');

/* 4 项目卡筛选 */
await page.fill('.filter input', '星海');
check('筛选世界项目', (await text('.project-card .title')).join('|') === '星海旅人', (await text('.project-card .title')).join('|'));
await page.fill('.filter input', '');

/* 5 主题切换：页面、theme-color、系统栏一起变（上下那两条跟着光圈走，漫完才算到） */
await page.click('#miThemeBtn');
await page.waitForFunction(() => document.documentElement.dataset.miTheme === 'night' && !document.documentElement.classList.contains('theming')); await settle(80);
const th = await page.evaluate(() => ({ t: document.documentElement.dataset.miTheme, c: document.querySelector('meta[name="theme-color"]')?.content, bars: window.__barsCalls.slice(-1)[0], bg: getComputedStyle(document.documentElement).backgroundColor, saved: localStorage.getItem('mi_theme_v12') }));
check('切到星夜主题', th.t === 'night' && th.c === '#171621' && th.saved === 'night' && th.bg === 'rgb(23, 22, 33)', JSON.stringify(th));
check('系统栏颜色跟着变', th.bars?.color === '#171621' && th.bars?.light === false, JSON.stringify(th.bars));
await shot('ui-3-home-night');

/* 6 导航与安卓返回键 */
await page.click('.bottom .nav[data-go="peoplePage"]');
check('底部导航去人物页', await waitPage('peoplePage'));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键（旧外壳逻辑）回书房', await waitPage('homePage'));
await page.click('.project-card');
check('点项目卡进入项目页', await waitPage('projectPage'));
const stepped = await page.evaluate(() => window.__MI_UI__.back());
check('界面自己的返回栈退一步', stepped === true && (await waitPage('homePage')));
check('在书房时界面不再拦返回', (await page.evaluate(() => window.__MI_UI__.back())) === false);
// 书房往下翻一点再进项目：进去从顶部开始，回来回到原来的位置（每页自己滚动，窗口本身不滚）
const pageTop = () => page.evaluate(() => document.querySelector('.page.active')?.scrollTop ?? -1);
await page.evaluate(() => { document.querySelector('.page.active').scrollTop = 150; document.querySelector('.project-card').click(); });
await waitPage('projectPage');
check('进入新页面从顶部开始', await page.waitForFunction(() => document.querySelector('.page.active')?.scrollTop === 0 && window.scrollY === 0, null, { timeout: 3000 }).then(() => true, () => false), String(await pageTop()));
check('上一页留在下面没卸载（返回不用重画）', await page.evaluate(() => document.querySelectorAll('main > .page').length >= 2 && !!document.querySelector('main > .page[data-page="home"]:not(.active)')));
await page.click('.top-tools .icon[aria-label="搜索全部档案"]');
check('顶栏放大镜打开快速搜索', await page.waitForSelector('dialog.cmdk[open] .cmdk-input input', { timeout: 3000 }).then(() => true, () => false));
await page.fill('dialog.cmdk[open] .cmdk-input input', '灯塔');
await page.press('dialog.cmdk[open] .cmdk-input input', 'Enter');
check('从项目页再去搜索页', await waitPage('searchPage'));
check('去搜索页时快速搜索收起来了', await page.waitForFunction(() => !document.querySelector('dialog.cmdk[open]'), null, { timeout: 3000 }).then(() => true, () => false));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键先退回项目页（新外壳）', await waitPage('projectPage'), await activeId());
await page.evaluate(() => window.__MI_SHELL__.back());
check('再按一次回书房', await waitPage('homePage'), await activeId());
check('返回书房时回到离开时的位置', await page.waitForFunction(() => Math.abs((document.querySelector('.page.active')?.scrollTop ?? 0) - 150) < 3, null, { timeout: 3000 }).then(() => true, () => false), String(await pageTop()));
check('切完页只剩一页显示着', await page.waitForFunction(() => [...document.querySelectorAll('main > .page')].filter((e) => getComputedStyle(e).display !== 'none').length === 1, null, { timeout: 3000 }).then(() => true, () => false));

/* 7 设置弹层：返回键先关弹层；改称呼 */
await page.click('#miSettingsBtn');
check('设置弹层打开', await page.evaluate(() => !!document.querySelector('dialog[open]')));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);
check('返回键先关弹层', await page.evaluate(() => !document.querySelector('dialog[open]') && document.querySelector('.page.active')?.id === 'homePage'));
await page.click('#miSettingsBtn');
check('设置里有“界面版本”可以切换渠道', /你在用正式版界面/.test((await text('#miChannel'))[0] || ''), (await text('#miChannel'))[0]);
check('星空背景在动（默认完整动效）', await page.evaluate(() => document.querySelector('canvas.ambient')?.dataset.ambient === 'live' && document.documentElement.dataset.miMotion === 'full'));
await page.click('#miMotion button:has-text("关闭")');
const still = await page.evaluate(() => ({ m: document.documentElement.dataset.miMotion, saved: localStorage.getItem('mi_motion'), bg: document.querySelector('canvas.ambient')?.dataset.ambient }));
check('动效可以关掉（存在本机，背景静止）', still.m === 'off' && still.saved === 'off' && still.bg === 'still', JSON.stringify(still));
await page.click('#miMotion button:has-text("完整")');
check('动效再打开', await page.evaluate(() => document.documentElement.dataset.miMotion === 'full' && document.querySelector('canvas.ambient')?.dataset.ambient === 'live'));
await page.fill('dialog[open] input[aria-label="称呼"]', '小测');
await page.click('dialog[open] .row .primary');
await page.waitForFunction(() => /以后就叫你/.test(document.querySelector('dialog[open]')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
await shot('ui-4-settings');
await page.click('dialog[open] .close');
await settle(200);
check('改称呼后书房跟着变', (await text('.hero .eyebrow'))[0] === '小测的私人世界档案馆', (await text('.hero .eyebrow'))[0]);

/* 8 重开 App：云端没变就不重新下载 */
restCalls = [];
await page.reload();
check('重开后直接进书房', await waitPage('homePage'));
await waitSynced();
await settle(200);
check('数据版本没变时不重下档案，只看版本号、待核对和排序', restCalls[0] === 'app_meta' && new Set(restCalls).size === 3 && restCalls.every((t) => ['app_meta', 'v_pending_user_edits', 'ui_sort_preferences'].includes(t)), restCalls.join(','));
check('提示本机档案已是最新', /已是最新/.test(await syncText()), await syncText());

/* 9 断网重开：用本机档案 */
network = 'offline';
await page.reload();
check('断网也能进书房', await waitPage('homePage'));
await waitSynced();
const off = await page.evaluate(() => [...document.querySelectorAll('.project-card .title')].map((e) => e.textContent).join('|'));
check('断网时显示本机档案', off === '茶馆|星海旅人', off);
check('断网时说明先用本机档案', /先用本机档案/.test(await syncText()), await syncText());
network = 'online';

/* 10 云端有新数据：后台更新 */
revision = 42;
FIXTURE.projects.push(p('p3', 'NEW', '新开的世界', null, null));
restCalls = [];
await page.click('.top-tools .icon[aria-label="同步档案"]');
await page.waitForFunction(() => /完整同步/.test(document.querySelector('.top .sub')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
check('同步后出现新项目', (await text('.project-card .title')).includes('新开的世界'), (await text('.project-card .title')).join('|'));
check('同步拉了全部资料表', new Set(restCalls).size >= 25, restCalls.length);

/* 11 人物页与人物档案 */
const dlg = () => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return d ? { title: d.querySelector('.dtitle')?.textContent, close: d.querySelector('.close')?.getAttribute('aria-label'), text: d.textContent, n: document.querySelectorAll('dialog[open]').length } : null; });
await page.click('.bottom .nav[data-go="peoplePage"]');
await waitPage('peoplePage');
check('人物页列出全部人物', (await page.$$eval('.page.active .identity-card', (xs) => xs.length)) === 5);
await page.selectOption('#peoplePage select', 'p1');
check('按项目筛人物', (await page.$$eval('.page.active .identity-card', (xs) => xs.length)) === 3);
await page.fill('#peoplePage .filters input', '阿一');
check('按别名搜人物', (await text('.identity-card h3')).join('|') === '角色1', (await text('.identity-card h3')).join('|'));
const card = await page.evaluate(() => { const c = document.querySelector('.identity-card'); return { marks: [...c.querySelectorAll('.ic-marks [aria-label]')].map((x) => x.getAttribute('aria-label')).join(), h: c.offsetHeight, w: c.offsetWidth, select: getComputedStyle(c).userSelect }; });
check('人物卡是横版：矮、铺满一行，标出关系和参考图数', card.h <= 112 && card.w > 330 && /1 条关系/.test(card.marks) && /2 张参考图/.test(card.marks), JSON.stringify(card));
check('长按卡片不会选中文字', card.select === 'none', card.select);
check('有参考图的人物，头像就是参考图', await page.waitForSelector('.identity-card .face img', { timeout: 4000 }).then(() => true, () => false));
await page.click('.identity-card');
await page.waitForFunction(() => document.querySelectorAll('.photo-frame img.ready').length >= 2, null, { timeout: 6000 }).catch(() => {});
await page.waitForFunction(() => document.querySelector('dialog[open] .rhead') && !document.querySelector('dialog[open] .rest-gap'), null, { timeout: 6000 }).catch(() => {}); // 靠下的几节等翻开以后才摆
let d = await dlg();
check('打开人物档案弹层', d?.title === '角色1' && d.close === '关闭', JSON.stringify(d && { title: d.title, close: d.close }));
check('人物档案含各世界状态、关系、剧情、记载', ['各世界的状态', 'CP 与人物关系 · 1', '有关剧情 · 2', '相关文字记载 · 1', '人物补充设定', '再等一下'].every((x) => d?.text.includes(x)), d?.text.slice(0, 300));
check('相册显示两张参考图（缩略图 + 签名地址）', (await page.$$eval('.photo-frame img.ready', (xs) => xs.length)) === 2 && signCalls >= 1, String(signCalls));
await shot('ui-5-character');
await page.selectOption('dialog[open] .album-filters select[aria-label="按参考角度筛选"]', '服饰');
await page.waitForFunction(() => document.querySelectorAll('.photo-tile').length === 1, null, { timeout: 4000 }).catch(() => {});
check('相册按角度筛选', (await text('.photo-caption b')).join('|') === '值夜服饰', (await text('.photo-caption b')).join('|'));
await page.selectOption('dialog[open] .album-filters select[aria-label="按参考角度筛选"]', 'all');
await page.waitForFunction(() => document.querySelectorAll('.photo-tile').length === 2, null, { timeout: 4000 }).catch(() => {});
await page.click('.photo-frame >> nth=0');
await page.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 2, null, { timeout: 3000 }).catch(() => {});
d = await dlg();
check('点图打开大图', d?.n === 2 && d.close === '关闭大图' && /1 \/ 2/.test(d.text), JSON.stringify(d && { n: d.n, close: d.close }));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(250);
d = await dlg();
check('返回键先关大图，人物档案还在', d?.n === 1 && d.title === '角色1', JSON.stringify(d && { n: d.n, title: d.title }));

/* 12 档案一层层点进去，返回键一层层退 */
await page.click('dialog[open] .rrow:has-text("角色1×角色2")');
await settle(200);
d = await dlg();
check('从人物点进关系', d?.title === '角色1×角色2' && d.close === '返回上一层', JSON.stringify(d && { title: d.title, close: d.close }));
check('关系档案含成员和历程', /关系历程 · 2/.test(d?.text || '') && /初遇/.test(d?.text || '') && (await page.$$eval('dialog[open] .rchip', (xs) => xs.length)) === 2);
await page.click('dialog[open] .rhead .fav');
await page.click('dialog[open] .rchip:has-text("角色2")');
await settle(200);
check('再点进成员', (await dlg())?.title === '角色2');
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(150);
check('返回一层回到关系', (await dlg())?.title === '角色1×角色2');
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(150);
check('再返回回到人物', (await dlg())?.title === '角色1');
await page.evaluate(() => window.__MI_SHELL__.back());
// 关上时各有各的收场，最长半秒：等它收完，拖太久就算坏
await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 1500 }).catch(() => {});
check('最后关掉弹层，还在人物页', !(await dlg()) && (await activeId()) === 'peoplePage');

/* 13 世界、时间线 */
await page.click('.bottom .nav[data-go="worldPage"]');
await waitPage('worldPage');
// 长列表先画第一屏、再补齐：等它补完
await page.waitForFunction(() => document.querySelectorAll('.page.active .worldgroup').length >= 2, null, { timeout: 3000 }).catch(() => {});
const groups = await page.$$eval('.page.active .worldgroup', (xs) => xs.map((g) => g.querySelector('h3').textContent + ':' + g.querySelectorAll('.world-card').length));
check('世界线按正史 / IF 分组', groups.join('|') === '正史主干 · 2:2|IF与成人IF · 1:1', groups.join('|'));
await page.click('.world-card[data-world="w1"]');
await page.waitForFunction(() => document.querySelector('dialog[open] .rhead') && !document.querySelector('dialog[open] .rest-gap'), null, { timeout: 6000 }).catch(() => {}); // 靠下的几节等翻开以后才摆
d = await dlg();
check('世界档案含分支和人物', /分出去的世界/.test(d?.text || '') && /平行分支/.test(d?.text || '') && /角色1/.test(d?.text || ''), d?.text.slice(0, 200));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);
await page.click('.bottom .nav[data-go="timelinePage"]');
await waitPage('timelinePage');
await page.selectOption('#timelinePage select[aria-label="世界项目"]', 'p1');
await page.waitForFunction(() => { const l = [...document.querySelectorAll('.page.active .lane')]; return l.length === 2 && l.every((x) => x.querySelector('.event-card h3')); }, null, { timeout: 8000 }).catch(() => {});
const lanes = await page.$$eval('.page.active .lane', (xs) => xs.map((l) => l.querySelector('h2').textContent + ':' + [...l.querySelectorAll('.event-card h3')].map((h) => h.textContent).join(',')));
check('时间线按世界分栏、按顺序排、待定排最后', lanes.join('|') === '世界线 1:节点 1,节点 2,节点 3|世界线 2:节点 4', lanes.join('|'));
check('顺序为空写“顺序待定”', /顺序待定/.test((await text('.event-card[data-event="e3"] .kind'))[0] || ''));
await shot('ui-6-timeline');
await page.click('.event-card[data-event="e2"]');
await settle(200);
d = await dlg();
check('剧情节点含出场人物、人物变化、关系推进', /出场人物 · 2/.test(d?.text || '') && /人物变化 · 1/.test(d?.text || '') && /关系推进 · 1/.test(d?.text || ''), d?.text.slice(0, 200));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);

/* 13b 连着快速切页：最后只剩一页显示，而且不透明（中途被打断的动画要收干净） */
for (const id of ['peoplePage', 'archivePage', 'worldPage', 'homePage']) await page.click(`.bottom .nav[data-go="${id}"]`);
await page.evaluate(() => document.querySelector('.page.active .project-card')?.click());
await settle(80);
await page.evaluate(() => window.__MI_UI__.back());
await settle(900);
const layers = await page.evaluate(() => [...document.querySelectorAll('main > .page')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => ({ id: e.id, op: getComputedStyle(e).opacity, anims: e.getAnimations().length })));
check('快速连切后只剩书房一页、完全不透明', layers.length === 1 && layers[0].id === 'homePage' && layers[0].op === '1' && layers[0].anims === 0, JSON.stringify(layers));
const hidden = await page.evaluate(() => [...document.querySelectorAll('main > .page')].flatMap((e) => e.getAnimations()).length);
check('被藏起来的页面上没有残留动画', hidden === 0, String(hidden));

/* 14 项目主页 */
await page.click('.bottom .nav[data-go="homePage"]');
await waitPage('homePage');
const shelf = await page.evaluate(() => ({ fav: [...document.querySelectorAll('[data-shelf="favorites"] b')].map((e) => e.textContent), recent: [...document.querySelectorAll('[data-shelf="recent"] b')].map((e) => e.textContent) }));
check('书房出现收藏和最近翻阅', shelf.fav.join('|') === '角色1×角色2' && shelf.recent[0] === '节点 2' && shelf.recent.includes('角色1'), JSON.stringify(shelf));
await page.click('.project-card:has-text("星海旅人")');
await waitPage('projectPage');
check('项目主页总览', /3\s*人物/.test(await page.evaluate(() => document.querySelector('.project-hero')?.textContent || '')) && (await text('#projectPage .rrow b')).includes('第一章 灯塔'));
await shot('ui-7-project');
await page.click('[data-project-tab="people"]');
check('项目里的人物', (await page.$$eval('#projectPage .identity-card', (xs) => xs.length)) === 3);
await page.click('[data-project-tab="cp"]');
check('项目里的 CP', (await text('#projectPage .cp-card h3')).join('|') === '角色1×角色2');
await page.click('[data-project-tab="archive"]');
check('资料柜默认拉开有东西的那格，摆着伏笔', (await text('#projectPage .cdrawer')).length === 8 && (await text('#projectPage .cab-tray .archive-card .title')).join('|') === '没寄出的信', (await text('#projectPage .cab-tray .archive-card .title')).join('|'));
await page.click('[data-project-tab="map"]');
check('星图画出来了（人物关系）', await page.waitForFunction(() => document.querySelectorAll('#projectPage .starmap-canvas canvas').length > 0, null, { timeout: 4000 }).then(() => true, () => false));
const stars = await page.evaluate(() => ({ list: [...document.querySelectorAll('#projectPage [data-star]')].map((e) => e.textContent), label: document.querySelector('.starmap-canvas')?.getAttribute('aria-label') }));
check('星图里是这个项目的 3 个人物、1 条关系线', stars.list.length === 3 && stars.list.includes('角色1') && /3 颗星，1 条连线/.test(stars.label || ''), JSON.stringify(stars));
await settle(1200);
await shot('ui-8-starmap');
// 双指缩放：模拟真手机——第一根手指先落下、已经滑了一点（开始拖了），第二根才放上来，两指张开
const touch = await ctx.newCDPSession(page);
const tp = (list) => list.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 }));
const sendTouch = (type, list) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: tp(list) });
const mapState = () => page.evaluate(() => {
  const el = document.querySelector('#projectPage .starmap-canvas'), q = el.__map.probe(), r = el.getBoundingClientRect();
  const at = (o) => ({ ...o, x: r.left + o.x, y: r.top + o.y });
  return { ...q, left: r.left, top: r.top, w: r.width, h: r.height, stars: Object.fromEntries(q.stars.map((s) => [s.label, at(s)])), lines: q.lines.map(at), regions: q.regions.map(at) };
});
const mapStill = () => page.waitForFunction(() => document.querySelector('#projectPage .starmap-canvas')?.__map?.probe().settled, null, { timeout: 5000 }).then(() => settle(120));
const picked = async () => (await text('#projectPage .starmap-card .title')).join('');
await mapStill();
let ms = await mapState();
const mcx = ms.left + ms.w / 2, mcy = ms.top + ms.h / 2 + 40;
const spread0 = ms.k;
await sendTouch('touchStart', [[mcx - 20, mcy]]);
for (let i = 1; i <= 4; i++) { await sendTouch('touchMove', [[mcx - 20 + i * 6, mcy + i * 2]]); await settle(20); }
await sendTouch('touchStart', [[mcx + 4, mcy + 8], [mcx + 30, mcy + 8]]);
for (let i = 1; i <= 10; i++) { await sendTouch('touchMove', [[mcx + 4 - i * 9, mcy + 8], [mcx + 30 + i * 9, mcy + 8]]); await settle(20); }
await sendTouch('touchEnd', []);
await settle(150);
ms = await mapState();
check('双指张开能放大（先落下的手指已经拖起来了也一样）', ms.k > spread0 * 2, `${spread0.toFixed(2)} → ${ms.k.toFixed(2)}`);
const spread1 = ms.k;
await sendTouch('touchStart', [[mcx - 100, mcy], [mcx + 100, mcy]]);
for (let i = 1; i <= 8; i++) { await sendTouch('touchMove', [[mcx - 100 + i * 10, mcy], [mcx + 100 - i * 10, mcy]]); await settle(20); }
await sendTouch('touchEnd', []);
await settle(150);
ms = await mapState();
check('双指捏拢能缩小', ms.k < spread1 * 0.7, `${spread1.toFixed(2)} → ${ms.k.toFixed(2)}`);
await page.click('.starmap-tools [aria-label="放大星图"]');
await settle(450);
const spread2 = (await mapState()).k;
check('右上角 + 按钮也能放大', spread2 > ms.k * 1.4, `${ms.k.toFixed(2)} → ${spread2.toFixed(2)}`);
await page.click('.starmap-tools [aria-label="星图复位"]');
await mapStill();
check('复位回到全图', await mapState().then((x) => Math.abs(x.k - x.fitK) < 0.01));
await page.evaluate(() => document.querySelector('#projectPage .starmap-frame').scrollIntoView({ block: 'center' }));
await settle(700);
ms = await mapState();
const onCanvas = await page.evaluate((pts) => pts.every((p) => document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS'), [ms.stars['角色1'], ms.stars['角色2']]);
check('测试用的两颗星都露在画布上（没被导航栏挡住）', onCanvas);
const tapAt = async (p) => { await sendTouch('touchStart', [[p.x, p.y]]); await sendTouch('touchEnd', []); };
await tapAt(ms.stars['角色1']);
await settle(200);
check('单指点一下星星能选中，弹出信息卡', (await picked()) === '角色1' && (await text('#projectPage .starmap-card .sm-links b')).join('') === '角色2', await picked());
await mapStill();
ms = await mapState();
check('镜头飞过去后，它和连着的星都露在卡片上面', await page.evaluate((pts) => pts.every((p) => document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS'), [ms.stars['角色1'], ms.stars['角色2']]) && ms.k > ms.fitK);
const loner = Object.values(ms.stars).find((x) => !['角色1', '角色2'].includes(x.label));
check('没关系的星变暗', loner.a < 0.3 && ms.stars['角色2'].a > 0.9, JSON.stringify([loner.a, ms.stars['角色2'].a]));
await shot('ui-8b-starmap-pick');
// 从星星上开始拖：地图跟着手指走，不算点它
const c2 = ms.stars['角色2'];
await sendTouch('touchStart', [[c2.x, c2.y]]);
for (let i = 1; i <= 8; i++) { await sendTouch('touchMove', [[c2.x + i * 5, c2.y - i * 4]]); await settle(20); }
await settle(120); // 停一下再松手，不带惯性
const c2b = (await mapState()).stars['角色2'];
await sendTouch('touchEnd', []);
check('单指拖动平移星图；从星星上拖不算点它', Math.abs(c2b.x - c2.x - 40) < 4 && Math.abs(c2b.y - c2.y + 32) < 4 && (await picked()) === '角色1', JSON.stringify({ dx: c2b.x - c2.x, dy: c2b.y - c2.y }));
await page.click('#projectPage .starmap-card [aria-label="关闭"]');
await mapStill();
check('关掉信息卡，回到全图', (await page.$$('#projectPage .starmap-card')).length === 0 && await mapState().then((x) => Math.abs(x.k - x.fitK) < 0.01));
await tapAt((await mapState()).lines[0]);
await settle(250);
check('点一条线，列出两个人之间的关系', (await text('#projectPage .starmap-card.pair .sm-who')).sort().join('|') === '角色1|角色2' && (await text('#projectPage .starmap-card .sm-links b')).join('') === '角色1×角色2', (await text('#projectPage .starmap-card')).join(''));
await page.click('#projectPage .starmap-card .sm-links button');
await settle(300);
check('从连线打开关系档案', (await dlg())?.title === '角色1×角色2');
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => !document.querySelector('dialog[open]'));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);
check('返回键先收起信息卡，不退出页面', (await page.$$('#projectPage .starmap-card')).length === 0 && (await activeId()) === 'projectPage');
await page.click('.starmap-tools [aria-label="全屏看星图"]');
await settle(300);
check('全屏铺满屏幕', await page.evaluate(() => { const r = document.querySelector('.starmap.full').getBoundingClientRect(); return r.top === 0 && r.left === 0 && r.width === innerWidth && r.height === innerHeight; }));
await mapStill();
await shot('ui-8c-starmap-full');
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(300);
check('返回键退出全屏，还在星图', (await page.$$('.starmap.full')).length === 0 && (await activeId()) === 'projectPage' && await page.evaluate(() => document.querySelector('#projectPage .starmap-canvas canvas').getBoundingClientRect().width < innerWidth));
await touch.detach();
await page.evaluate(() => document.querySelector('#projectPage [data-star="c1"]').click());
await settle(400);
d = await dlg();
check('从星图打开人物档案', d?.title === '角色1', JSON.stringify(d?.title));
// 按住顶部小横条往下拖，面板收起
const grab = await page.evaluate(() => { const r = [...document.querySelectorAll('dialog[open] > .grab')].pop()?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
if (grab) {
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(grab.x, grab.y + i * 40, { steps: 2 });
  await page.mouse.up();
}
check('往下拖就能收起面板', !!grab && (await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).then(() => true, () => false)));
check('收起后还在项目页的星图', await page.evaluate(() => document.querySelector('.page.active')?.id === 'projectPage' && !!document.querySelector('.starmap')));
await page.click('.map-seg button:has-text("世界线")');
check('切到世界线星图', await page.waitForFunction(() => /2 颗星，1 条连线/.test(document.querySelector('.starmap-canvas')?.getAttribute('aria-label') || ''), null, { timeout: 4000 }).then(() => true, () => false),
  await page.evaluate(() => document.querySelector('.starmap-canvas')?.getAttribute('aria-label')));
await page.evaluate(() => window.__MI_SHELL__.back());
check('切分栏不占返回栈，返回直接回书房', await waitPage('homePage'), await activeId());

/* 14b 档案馆 16 个抽屉 */
const archiveCards = () => text('.page.active .archive-card .title');
await page.click('.bottom .nav[data-go="archivePage"]');
await waitPage('archivePage');
check('档案馆总览有 16 个抽屉', (await page.$$eval('.page.active .drawer', (xs) => xs.length)) === 16);
check('待核对修改抽屉提醒有 4 条', await page.waitForFunction(() => /4/.test(document.querySelector('.page.active .drawer[data-section="changes"].alert small')?.textContent || ''), null, { timeout: 3000 }).then(() => true, () => false));
if (SHOT) await settle(700);
await shot('ui-9-archive');
await page.click('.page.active .drawer[data-section="memories"]');
check('点抽屉进分区（新的一页）', await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '全部文字记载', null, { timeout: 3000 }).then(() => true, () => false));
await page.waitForFunction(() => document.querySelectorAll('.page.active .archive-card').length === 3, null, { timeout: 3000 }).catch(() => {});
check('分区列出全部 3 条记载', (await archiveCards()).length === 3, (await archiveCards()).join('|'));
await page.fill('.page.active .filterbar input', '钟声');
await page.waitForFunction(() => document.querySelectorAll('.page.active .archive-card').length === 1, null, { timeout: 3000 }).catch(() => {});
check('按文字筛（正文里的字也算），命中处标出来', (await archiveCards()).join('|') === '记忆 3' && (await text('.page.active .archive-card mark')).includes('钟声'), (await archiveCards()).join('|'));
await page.fill('.page.active .filterbar input', '');
await page.click('.page.active .filterbar .chip');
await page.selectOption('.page.active .filters select[aria-label="来源"]', 's1');
await page.waitForFunction(() => document.querySelectorAll('.page.active .archive-card').length === 2, null, { timeout: 3000 }).catch(() => {});
check('按来源筛：直接出自它的、原文块关联过来的都算', (await archiveCards()).sort().join('|') === '记忆 1|记忆 2', (await archiveCards()).join('|'));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键回到档案馆总览', await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆', null, { timeout: 3000 }).then(() => true, () => false));

await page.click('.page.active .drawer[data-section="changes"]');
await page.waitForSelector('.page.active .review-card', { timeout: 3000 }).catch(() => {});
const review = await page.evaluate(() => { const c = document.querySelector('.page.active .review-card'); return { n: document.querySelectorAll('.page.active .review-card').length, ins: [...(c?.querySelectorAll('ins') || [])].map((e) => e.textContent), note: c?.querySelector('.review-note')?.textContent, impact: c?.querySelector('.review-impact')?.textContent, open: !!c?.querySelector('.textbtn') }; });
check('待核对修改：4 张审阅卡', review.n === 4, String(review.n));
check('改前改后逐字标出加上的字', review.ins.join('').includes('完整') && review.ins.join('').includes('守着灯塔'), JSON.stringify(review.ins));
check('审阅卡带备注、联动核对范围和“打开当前卡片”', /补一句身份/.test(review.note || '') && /人物档案/.test(review.impact || '') && review.open, JSON.stringify(review));
if (SHOT) await settle(700);
await shot('ui-10-changes');
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆', null, { timeout: 3000 }).catch(() => {});

await page.click('.page.active .drawer[data-section="history"]');
await page.waitForSelector('.page.active .history-item', { timeout: 3000 }).catch(() => {});
check('修改记录按日期排成时间轴', (await page.$$eval('.page.active .history-item', (xs) => xs.length)) === 3 && (await page.$$eval('.page.active .history-day', (xs) => xs.length)) === 3);
restCalls = [];
await page.click('.page.active .history-item[data-history="cl1"]');
const hd = await page.waitForFunction(() => { const d = document.querySelector('dialog.history-dialog[open]'); return d && d.querySelector('.diff-inline') ? { del: [...d.querySelectorAll('del')].map((e) => e.textContent).join(''), ins: [...d.querySelectorAll('ins')].map((e) => e.textContent).join(''), fields: d.querySelectorAll('.review-field').length } : null; }, null, { timeout: 4000 }).then((h) => h.jsonValue(), () => null);
check('点开一次修改：从云端读完整前后记录，只列出变了的字段', !!hd && hd.fields === 1 && hd.del.includes('旧') && hd.ins.includes('测试'), JSON.stringify(hd));
check('完整记录是单独去云端读的', restCalls.includes('change_log'), restCalls.join(','));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键先关修改详情', await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).then(() => true, () => false));
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆', null, { timeout: 3000 }).catch(() => {});

await page.click('.page.active .drawer[data-section="sources"]');
await page.waitForSelector('.page.active .archive-card', { timeout: 3000 }).catch(() => {});
check('原始来源列出来，带原文块数', (await text('.page.active .archive-card .tags')).some((t) => /2 块原文/.test(t)), (await text('.page.active .archive-card .tags')).join('|'));
await page.click('.page.active .archive-card[data-id="s1"]');
await settle(400);
const src = await page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return { rows: [...(d?.querySelectorAll('.rrow b') || [])].map((e) => e.textContent), toggle: !!d?.querySelector('.textbtn') }; });
check('来源详情：默认只列完整重建的原文块，可切换看旧副本', src.rows.includes('资料 1 · 第 1 段') && !src.rows.includes('资料 1 · 第 2 段') && src.toggle, JSON.stringify(src));
await page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); [...d.querySelectorAll('.rrow')].find((e) => /第 1 段/.test(e.textContent)).click(); });
const raw = await page.waitForFunction(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const p = d?.querySelector('.source-paragraph'); return p ? { p: p.textContent, table: !!d.querySelector('.source-table') } : null; }, null, { timeout: 4000 }).then((h) => h.jsonValue(), () => null);
check('点开原文块：从云端读正文，按段落和表格排好', !!raw && /潮汐表/.test(raw.p) && raw.table, JSON.stringify(raw));
await shot('ui-11-raw');
await page.evaluate(() => window.__MI_SHELL__.back());
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => {});
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆', null, { timeout: 3000 }).catch(() => {});
await page.click('.page.active .drawer[data-section="settings"]');
check('书房设置抽屉打开设置面板', await page.waitForFunction(() => !!document.querySelector('dialog[open] #miChannel'), null, { timeout: 3000 }).then(() => true, () => false));
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => {});

/* 14c 搜索：同义词、分类条、联网查原文 */
await page.click('.page.active .archive-search');
await page.waitForSelector('dialog.cmdk[open] .cmdk-input input', { timeout: 3000 }).catch(() => {});
await page.fill('dialog.cmdk[open] .cmdk-input input', '值夜');
await page.waitForSelector('dialog.cmdk[open] .hit', { timeout: 4000 }).catch(() => {});
check('快速搜索边打字边出结果；检索词同义词也算（值夜 → 守灯人 → 角色1）', (await text('dialog.cmdk[open] .hit b')).includes('角色1'), (await text('dialog.cmdk[open] .hit b')).join('|'));
await shot('ui-12-palette');
await page.press('dialog.cmdk[open] .cmdk-input input', 'Enter');
await waitPage('searchPage');
await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => {});
check('回车进搜索页，带着刚才的词', (await page.evaluate(() => document.querySelector('.page.active h1')?.textContent || '')).includes('值夜'));
await page.fill('.page.active form.search input', '潮汐');
await page.press('.page.active form.search input', 'Enter');
await page.waitForFunction(() => document.querySelector('.page.active .search-status')?.dataset.raw === 'done', null, { timeout: 4000 }).catch(() => {});
check('本机没有的字，去云端原文里找到了', (await text('.page.active .result-card .title')).join('|') === '资料 1 · 第 1 段' && (await text('.page.active .kind-strip .chip')).some((t) => /^原文 1/.test(t)), (await text('.page.active .result-card .title')).join('|') + ' / ' + (await text('.page.active .kind-strip .chip')).join('|'));
await page.fill('.page.active form.search input', '灯塔');
await page.press('.page.active form.search input', 'Enter');
await page.waitForFunction(() => document.querySelector('.page.active .search-status')?.dataset.raw === 'done' && document.querySelector('.page.active h1')?.textContent.includes('灯塔'), null, { timeout: 4000 }).catch(() => {});
const chips = await text('.page.active .kind-strip .chip');
check('结果按类分好，带数量', chips.some((t) => /^章节 1/.test(t)) && chips.some((t) => /^检索词 1/.test(t)) && chips.some((t) => /^原文 1/.test(t)), chips.join('|'));
if (SHOT) await settle(700);
await shot('ui-13-search');
await page.click('.page.active .kind-strip .chip[data-kind="章节"]', { timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => document.querySelectorAll('.page.active .result-card').length === 1, null, { timeout: 3000 }).catch(() => {});
check('点分类只看那一类', (await text('.page.active .result-card .title')).join('|') === '第一章 灯塔' && (await text('.page.active .result-card mark')).includes('灯塔'));
await page.click('.page.active .result-card', { timeout: 4000 }).catch(() => {});
await settle(350);
check('从搜索结果打开档案', (await dlg())?.title === '第一章 灯塔', JSON.stringify((await dlg())?.title));
await page.evaluate(() => window.__MI_SHELL__.back());
await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).catch(() => {});
await page.click('.bottom .nav[data-go="homePage"]');
await waitPage('homePage');

/* 15 退出登录 */
await page.click('#miSettingsBtn');
await page.click('dialog[open] .danger');
check('退出后回登录页', await waitPage('authPage'));
const after = await page.evaluate(() => ({ h1: document.querySelector('#authPage h1')?.textContent, email: document.querySelector('#authPage input[type=email]')?.value, session: localStorage.getItem('mi_session_v3') }));
check('登录页记得上次的称呼和邮箱', after.h1 === '回来啦，小测。' && after.email === USER.email, JSON.stringify(after));
check('退出后本机不留登录凭证', after.session === null);

check('没有页面错误', errors.length === 0, errors.join(' | '));
check('没有访问测试之外的网址', stray.length === 0, stray.join(' | '));

await browser.close();
for (const [s, n, e] of results) console.log(`${s}  ${n}${e ? '  → ' + e : ''}`);
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);
