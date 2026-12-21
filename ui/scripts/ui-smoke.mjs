// 新界面冒烟测试：把 dist/bundle.json 当作外壳自带界面，在手机尺寸浏览器里跑一遍。
// 云端全部用假数据（下面的 FIXTURE），不碰真实账号和档案。
// 用法：npm run build && node scripts/ui-smoke.mjs   （SHOT_DIR=目录 可以顺便存截图）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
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
  v_pending_user_edits: [1, 2, 3, 4].map((i) => ({ change_set_id: 's' + i, change_item_id: 'ci' + i, created_at: `2026-12-0${i}T00:00:00Z`, summary: '修改提议 ' + i, action_label: '修改', reason: null, target_table: 'characters', target_id: 'c1', payload: {} })),
  memories: [1, 2, 3].map((i) => ({ id: 'm' + i, title: '记忆 ' + i, character_id: i === 1 ? 'c1' : null, summary: '记忆 ' + i + ' 的内容' })),
  sources: [1, 2].map((i) => ({ id: 's' + i, title: '资料 ' + i })),
  search_terms: [{ id: 't1', term: '灯塔', priority: 5 }, { id: 't2', term: '旧信', priority: 3 }, { id: 't3', term: '雾港', priority: 1 }],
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
    if (u.pathname === '/builtin/bundle.json') return r.fulfill({ path: bundlePath, contentType: 'application/json' });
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
    for (const [k, v] of u.searchParams) {
      if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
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
    return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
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
check('快捷词来自检索词库', home.chips.join('|') === '灯塔|旧信|雾港', home.chips.join('|'));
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

/* 5 主题切换：页面、theme-color、系统栏一起变 */
await page.click('#miThemeBtn');
await settle(300);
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
// 书房往下翻一点再进项目：进去从顶部开始，回来回到原来的位置
await page.evaluate(() => { window.scrollTo(0, 150); document.querySelector('.project-card').click(); });
await waitPage('projectPage');
check('进入新页面从顶部开始', await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 3000 }).then(() => true, () => false), String(await page.evaluate(() => window.scrollY)));
await page.click('.top-tools .icon[aria-label="搜索全部档案"]');
check('从项目页再去搜索页', await waitPage('searchPage'));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键先退回项目页（新外壳）', await waitPage('projectPage'), await activeId());
await page.evaluate(() => window.__MI_SHELL__.back());
check('再按一次回书房', await waitPage('homePage'), await activeId());
check('返回书房时回到离开时的位置', await page.waitForFunction(() => Math.abs(window.scrollY - 150) < 3, null, { timeout: 3000 }).then(() => true, () => false), String(await page.evaluate(() => window.scrollY)));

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
check('数据版本没变时只问一次版本号', restCalls.every((t) => t === 'app_meta') && restCalls.length >= 1, restCalls.join(','));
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
check('人物页列出全部人物', (await page.$$eval('.identity-card', (xs) => xs.length)) === 5);
await page.selectOption('#peoplePage select', 'p1');
check('按项目筛人物', (await page.$$eval('.identity-card', (xs) => xs.length)) === 3);
await page.fill('#peoplePage .filters input', '阿一');
check('按别名搜人物', (await text('.identity-card h3')).join('|') === '角色1', (await text('.identity-card h3')).join('|'));
const card = await page.evaluate(() => ({ state: document.querySelector('.identity-card .identity-state')?.textContent, tags: document.querySelector('.identity-card .tags')?.textContent }));
check('人物卡显示主世界状态和关系数', /世界线 1/.test(card.state || '') && /在灯塔值夜/.test(card.state || '') && /1 条关系/.test(card.tags || ''), JSON.stringify(card));
await page.click('.identity-card');
await page.waitForFunction(() => document.querySelectorAll('.photo-frame img.ready').length >= 2, null, { timeout: 6000 }).catch(() => {});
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
await settle(250);
check('最后关掉弹层，还在人物页', !(await dlg()) && (await activeId()) === 'peoplePage');

/* 13 世界、时间线 */
await page.click('.bottom .nav[data-go="worldPage"]');
await waitPage('worldPage');
const groups = await page.$$eval('.worldgroup', (xs) => xs.map((g) => g.querySelector('h3').textContent + ':' + g.querySelectorAll('.world-card').length));
check('世界线按正史 / IF 分组', groups.join('|') === '正史主干 · 2:2|IF与成人IF · 1:1', groups.join('|'));
await page.click('.world-card[data-world="w1"]');
await settle(200);
d = await dlg();
check('世界档案含分支和人物', /分出去的世界/.test(d?.text || '') && /平行分支/.test(d?.text || '') && /角色1/.test(d?.text || ''), d?.text.slice(0, 200));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);
await page.click('.bottom .nav[data-go="timelinePage"]');
await waitPage('timelinePage');
await page.selectOption('#timelinePage select[aria-label="世界项目"]', 'p1');
const lanes = await page.$$eval('.lane', (xs) => xs.map((l) => l.querySelector('h2').textContent + ':' + [...l.querySelectorAll('.event-card h3')].map((h) => h.textContent).join(',')));
check('时间线按世界分栏、按顺序排、待定排最后', lanes.join('|') === '世界线 1:节点 1,节点 2,节点 3|世界线 2:节点 4', lanes.join('|'));
check('顺序为空写“顺序待定”', /顺序待定/.test((await text('.event-card[data-event="e3"] .kind'))[0] || ''));
await shot('ui-6-timeline');
await page.click('.event-card[data-event="e2"]');
await settle(200);
d = await dlg();
check('剧情节点含出场人物、人物变化、关系推进', /出场人物 · 2/.test(d?.text || '') && /人物变化 · 1/.test(d?.text || '') && /关系推进 · 1/.test(d?.text || ''), d?.text.slice(0, 200));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);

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
check('资料柜里的伏笔', (await text('#projectPage .rrow b')).join('|') === '没寄出的信');
await page.click('[data-project-tab="map"]');
check('星图画出来了（人物关系）', await page.waitForFunction(() => document.querySelectorAll('#projectPage .starmap-canvas canvas').length > 0, null, { timeout: 4000 }).then(() => true, () => false));
const stars = await page.evaluate(() => ({ list: [...document.querySelectorAll('#projectPage [data-star]')].map((e) => e.textContent), label: document.querySelector('.starmap-canvas')?.getAttribute('aria-label') }));
check('星图里是这个项目的 3 个人物、1 条关系线', stars.list.length === 3 && stars.list.includes('角色1') && /3 颗星，1 条连线/.test(stars.label || ''), JSON.stringify(stars));
await settle(1200);
await shot('ui-8-starmap');
await page.evaluate(() => document.querySelector('#projectPage [data-star="c1"]').click());
await settle(400);
d = await dlg();
check('从星图打开人物档案', d?.title === '角色1', JSON.stringify(d?.title));
// 按住顶部小横条往下拖，面板收起
const grab = await page.evaluate(() => { const r = [...document.querySelectorAll('dialog[open] .grab')].pop()?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
if (grab) {
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(grab.x, grab.y + i * 40, { steps: 2 });
  await page.mouse.up();
}
check('往下拖就能收起面板', !!grab && (await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 3000 }).then(() => true, () => false)));
check('收起后还在项目页的星图', await page.evaluate(() => document.querySelector('.page.active')?.id === 'projectPage' && !!document.querySelector('.starmap')));
await page.click('.map-seg button:has-text("世界线")');
check('切到世界线星图', await page.waitForFunction(() => /2 颗星，2 条连线/.test(document.querySelector('.starmap-canvas')?.getAttribute('aria-label') || ''), null, { timeout: 4000 }).then(() => true, () => false),
  await page.evaluate(() => document.querySelector('.starmap-canvas')?.getAttribute('aria-label')));
await page.evaluate(() => window.__MI_SHELL__.back());
check('切分栏不占返回栈，返回直接回书房', await waitPage('homePage'), await activeId());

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
