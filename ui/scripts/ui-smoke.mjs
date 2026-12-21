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
  worlds: [1, 2, 3].map((i) => ({ id: 'w' + i, project_id: i < 3 ? 'p1' : 'p2', code: 'W' + i, name: '世界线 ' + i, world_kind: 'canon', parent_world_id: null, canon_level: 'main', description: null, status: 'active' })),
  timeline_events: [1, 2, 3, 4].map((i) => ({ id: 'e' + i, project_id: 'p1', world_id: 'w1', title: '节点 ' + i, story_order: i, summary: null })),
  characters: [1, 2, 3, 4, 5].map((i) => ({ id: 'c' + i, project_id: i < 4 ? 'p1' : 'p2', canonical_name: '角色' + i, display_name: null, aliases: [], role_label: null, status: null })),
  relationships: [{ id: 'r1', project_id: 'p1', world_id: 'w1', name: '角色1×角色2', relation_kind: 'cp', current_stage: '试探' }, { id: 'r2', project_id: 'p2', world_id: 'w3', name: '角色4×角色5', relation_kind: 'cp', current_stage: '同盟' }],
  backfill_tasks: [{ id: 'b1', backfill_status: '待补' }, { id: 'b2', backfill_status: '已完成' }],
  v_pending_user_edits: [1, 2, 3, 4].map((i) => ({ change_set_id: 's' + i, change_item_id: 'ci' + i, created_at: `2026-12-0${i}T00:00:00Z`, summary: '修改提议 ' + i, action_label: '修改', reason: null, target_table: 'characters', target_id: 'c1', payload: {} })),
  memories: [1, 2, 3].map((i) => ({ id: 'm' + i, title: '记忆 ' + i })),
  sources: [1, 2].map((i) => ({ id: 's' + i, title: '资料 ' + i })),
  search_terms: [{ id: 't1', term: '灯塔', priority: 5 }, { id: 't2', term: '旧信', priority: 3 }, { id: 't3', term: '雾港', priority: 1 }],
  ui_sort_preferences: [{ id: 'o1', scope_type: 'projects', scope_key: 'home', item_id: 'p2', position: 0 }, { id: 'o2', scope_type: 'projects', scope_key: 'home', item_id: 'p1', position: 1 }],
};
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
    const rows = table === 'app_meta' ? [{ id: 1, current_revision: revision }] : FIXTURE[table] || [];
    const offset = Number(u.searchParams.get('offset') || 0);
    const limit = Number(u.searchParams.get('limit') || 1000);
    return json(r, 200, rows.slice(offset, offset + limit));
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
const th = await page.evaluate(() => ({ t: document.documentElement.dataset.miTheme, c: document.querySelector('meta[name="theme-color"]')?.content, bars: window.__barsCalls.slice(-1)[0], bg: getComputedStyle(document.body).backgroundColor, saved: localStorage.getItem('mi_theme_v12') }));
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
await page.click('.project-card');
await waitPage('projectPage');
await page.click('.top-tools .icon[aria-label="搜索全部档案"]');
check('从项目页再去搜索页', await waitPage('searchPage'));
await page.evaluate(() => window.__MI_SHELL__.back());
check('返回键先退回项目页（新外壳）', await waitPage('projectPage'), await activeId());
await page.evaluate(() => window.__MI_SHELL__.back());
check('再按一次回书房', await waitPage('homePage'), await activeId());
check('回到页面时滚到顶部', (await page.evaluate(() => window.scrollY)) === 0);

/* 7 设置弹层：返回键先关弹层；改称呼 */
await page.click('#miSettingsBtn');
check('设置弹层打开', await page.evaluate(() => !!document.querySelector('dialog[open]')));
await page.evaluate(() => window.__MI_SHELL__.back());
await settle(200);
check('返回键先关弹层', await page.evaluate(() => !document.querySelector('dialog[open]') && document.querySelector('.page.active')?.id === 'homePage'));
await page.click('#miSettingsBtn');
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

/* 11 退出登录 */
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
