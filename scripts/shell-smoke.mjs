// 外壳冒烟测试：在手机尺寸的浏览器里模拟各种启动/更新/失败情形。
// 用法：node scripts/shell-smoke.mjs [--live]   （--live 额外测一次真实云端下载）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'www');
const RELEASE = 'https://wkcdgzdqidzsnudvqcdu.supabase.co/functions/v1/mi-world-release';
const APK = 'https://wkcdgzdqidzsnudvqcdu.supabase.co/functions/v1/mi-world-apk';
const APK_META = { version: '0.13.9+99', code: 200, size: 1572864, sha256: 'ab'.repeat(32), notes: '测试', url: 'https://example.invalid/mi-world.apk' };
const builtin = JSON.parse(fs.readFileSync(path.join(root, 'builtin/bundle.json'), 'utf8'));
const live = process.argv.includes('--live');
const pack = b => ({ version: b.version, bundle_b64: zlib.gzipSync(Buffer.from(JSON.stringify(b))).toString('base64'), updated_at: new Date().toISOString(), notes: 'test' });

const newer = { ...builtin, version: '9.9.9-test', html: builtin.html.replace('米の世界', '米の世界<i id="cloud-marker"></i>') };
const broken = { ...builtin, version: '6.6.6-broken', js: 'throw new Error("故意弄坏的界面");' + builtin.js };
const beta = { ...builtin, version: '2.0.0-beta-test', html: builtin.html.replace('米の世界', '米の世界<i id="beta-marker"></i>') };
const betaBroken = { ...builtin, version: '2.0.1-beta-broken', js: 'throw new Error("故意弄坏的测试版");' + builtin.js };
let betaMode = 'none';
let releaseHits = [];

let releaseMode = 'same';
let apkMode = 'none';
const results = [];
const check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); };

const proxy = live && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
const browser = await chromium.launch(proxy ? { proxy } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', ignoreHTTPSErrors: !!proxy });
await ctx.route('**/*', async r => {
  const u = new URL(r.request().url());
  if (u.hostname === 'app.local') {
    const f = path.join(root, decodeURIComponent(u.pathname.slice(1)) || 'index.html');
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
  }
  if (u.href.startsWith(APK)) {
    if (apkMode === 'none') return r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"云端还没有安装包"}' });
    const body = apkMode === 'same' ? { ...APK_META, code: 100 } : APK_META;
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  }
  if (u.href.startsWith(RELEASE)) {
    releaseHits.push(u.search);
    if (releaseMode === 'live') return r.continue();
    if (u.searchParams.get('channel') === 'beta' && betaMode !== 'none') {
      const b = betaMode === 'broken' ? betaBroken : beta;
      const row = { ...pack(b), channel: 'beta' };
      if (u.searchParams.get('meta') === '1') delete row.bundle_b64;
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(row) });
    }
    if (releaseMode === 'offline') return r.abort('internetdisconnected');
    const body = releaseMode === 'newer' ? pack(newer) : releaseMode === 'broken' ? pack(broken) : pack(builtin);
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  }
  return r.abort();
});
// 模拟原生外壳插件：记录外壳要求的系统栏颜色
await ctx.addInitScript(() => {
  window.__barsCalls = [];
  window.__buzz = [];
  window.__apk = { calls: [], mode: 'installing', listeners: [] };
  window.Capacitor = { isNativePlatform: () => localStorage.getItem('t_native') === '1', Plugins: { MiShell: {
    setBarsColor: o => { window.__barsCalls.push(o); return Promise.resolve(); },
    haptic: o => { window.__buzz.push(o.kind); return o.kind === 'tick' ? Promise.reject(new Error('震不了')) : Promise.resolve(); },
    getAppInfo: () => Promise.resolve({ versionCode: 100, versionName: '0.13.0+7', canInstall: true, sdk: 36 }),
    addListener: (ev, cb) => { window.__apk.listeners.push(cb); return { remove() { window.__apk.listeners = window.__apk.listeners.filter(f => f !== cb); } }; },
    installApk: o => { window.__apk.calls.push(o); window.__apk.listeners.forEach(cb => cb({ loaded: 50, total: 100 })); return new Promise(r => setTimeout(() => r({ status: window.__apk.mode }), 400)); },
  } } };
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const state = () => page.evaluate(() => ({ running: window.__MI_SHELL__ && window.__MI_SHELL__.running, page: document.querySelector('.page.active')?.id, splash: !!document.getElementById('mi-shell-splash'), toast: document.getElementById('mi-shell-toast')?.textContent, toastShown: document.getElementById('mi-shell-toast')?.classList.contains('show'), marker: !!document.getElementById('cloud-marker'), beta: !!document.getElementById('beta-marker'), channel: localStorage.getItem('mi_shell_channel'), bad: localStorage.getItem('mi_shell_bad_versions') }));
const settle = ms => page.waitForTimeout(ms);

// 1 首次启动：用安装包自带界面，云端版本相同不打扰
await page.goto('http://app.local/index.html'); await settle(4500);
let s = await state();
check('首次启动用自带界面', s.running?.source === 'builtin' && s.running?.version === builtin.version, JSON.stringify(s.running));
check('界面渲染出登录页', s.page === 'authPage', s.page);
check('启动图已收起', !s.splash);
check('云端同版本时不弹提示', !s.toastShown, s.toast);
await page.screenshot({ path: process.env.SHOT_DIR ? path.join(process.env.SHOT_DIR, 'shell-1-builtin.png') : '/dev/null' }).catch(() => {});

// 1b 视口：界面包会强行写 viewport-fit=cover，外壳要摘掉（否则 App 里状态栏会压住顶栏）
const vp = await page.evaluate(async () => {
  const all = () => [...document.querySelectorAll('meta[name="viewport"]')].map(m => m.content);
  const afterBoot = all();
  // 模拟界面包在 pageshow 时再写一次 cover，隔一个任务再看（原生那边就是隔任务检查的）
  document.querySelector('meta[name="viewport"]').setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  await new Promise(r => setTimeout(r, 0));
  return { afterBoot, afterReset: all() };
});
check('视口里没有 viewport-fit=cover', [...vp.afterBoot, ...vp.afterReset].every(c => !/cover/.test(c)) && vp.afterReset.every(c => /width=device-width/.test(c)), JSON.stringify(vp));

// 1c 系统栏颜色跟着主题走
const bars = async () => page.evaluate(() => window.__barsCalls.slice(-1)[0]);
const theme = () => page.evaluate(() => ({ t: document.documentElement.dataset.miTheme, c: document.querySelector('meta[name="theme-color"]')?.content }));
let th = await theme(), b1 = await bars();
check('系统栏颜色 = 当前主题色', b1 && th.c && b1.color.toLowerCase() === th.c.toLowerCase() && b1.light === (th.t === 'paper'), JSON.stringify({ th, b1 }));
await page.click('#miThemeBtn'); await settle(300);
th = await theme(); const b2 = await bars();
check('切换主题后系统栏跟着变', b2 && b2.color.toLowerCase() === (th.c || '').toLowerCase() && b2.light === (th.t === 'paper') && b2.color !== b1?.color, JSON.stringify({ th, b2 }));
await page.click('#miThemeBtn'); await settle(300);

// 2 云端出现新版本：后台下载 → 提示 → 切换
releaseMode = 'newer';
await page.evaluate(() => { localStorage.removeItem('mi_shell_last_check'); return window.__MI_SHELL__.checkNow(); }); await settle(1500);
s = await state();
check('发现新版本并提示', s.toastShown && /9\.9\.9-test/.test(s.toast || ''), s.toast);
await page.click('#mi-shell-toast button'); await settle(4500);
s = await state();
check('切换后运行云端新版本', s.running?.source === 'cloud' && s.running?.version === '9.9.9-test' && s.marker, JSON.stringify(s.running));

// 3 断网重启：直接用手机里存的云端版本
releaseMode = 'offline';
await page.reload(); await settle(4500);
s = await state();
check('断网也能打开（用本机存的版本）', s.running?.version === '9.9.9-test' && s.page === 'authPage', JSON.stringify(s.running));
check('断网不弹错误', !s.toastShown, s.toast);

// 4 云端发了个坏版本：自动退回自带版本并屏蔽
releaseMode = 'broken';
await page.evaluate(() => window.__MI_SHELL__.checkNow()); await settle(1500);
await page.evaluate(() => location.reload()); await settle(6000);
s = await state();
check('坏版本自动退回自带界面', s.running?.source === 'builtin' && s.page === 'authPage', JSON.stringify(s.running));
check('坏版本进了屏蔽名单', /6\.6\.6-broken/.test(s.bad || ''), s.bad);
await page.evaluate(() => { localStorage.removeItem('mi_shell_last_check'); return window.__MI_SHELL__.checkNow(); }); await settle(1500);
s = await state();
check('屏蔽期间不再提示坏版本', !s.toastShown, s.toast);

// 5 返回键：先关对话框
const backOk = await page.evaluate(() => { const d = document.getElementById('dlg'); if (!d) return 'no-dlg'; d.showModal(); window.__MI_SHELL__.back(); return d.open ? 'still-open' : 'closed'; });
check('返回键先关掉对话框', backOk === 'closed', backOk);

// 6 安装包更新（App 内一键更新）
apkMode = 'newer';
await page.evaluate(() => window.__MI_SHELL__.checkApk()); await settle(400);
s = await state();
check('发现新安装包并提示', s.toastShown && /安装包 0\.13\.9 可以更新了（1\.5 MB）/.test(s.toast || ''), s.toast);
await page.click('#mi-shell-toast button.x'); await settle(300);
s = await state();
check('提示可以点 × 先关掉', !s.toastShown, s.toast);
await page.evaluate(() => window.__MI_SHELL__.checkApk()); await settle(400);
await page.click('#mi-shell-toast button:not(.x)'); await settle(150);
s = await state();
check('下载时显示进度', /正在下载新安装包 50%/.test(s.toast || ''), s.toast);
await settle(700);
const apkCalls = await page.evaluate(() => window.__apk.calls);
s = await state();
check('交给原生下载安装（带地址和校验值）', apkCalls.length === 1 && apkCalls[0].url === APK_META.url && apkCalls[0].sha256 === APK_META.sha256, JSON.stringify(apkCalls));
check('提示去系统安装界面点更新', /系统安装界面/.test(s.toast || ''), s.toast);
await page.evaluate(() => { window.__apk.mode = 'need-permission'; window.__apk.calls = []; });
await page.evaluate(() => window.__MI_SHELL__.checkApk()); await settle(400);
await page.click('#mi-shell-toast button:not(.x)'); await settle(800);
s = await state();
check('第一次没有安装权限时引导去设置', /允许「米の世界」安装应用/.test(s.toast || ''), s.toast);
apkMode = 'same';
await page.evaluate(() => window.__MI_SHELL__.checkApk()); await settle(400);
s = await state();
check('安装包已是最新时手动查会说一声', /安装包已是最新 · 0\.13\.0$/.test(s.toast || ''), s.toast);

// 7 测试版渠道：提示试用 → × 一天内不再提示 → 试试看 → 检查更新走测试版 → 切回正式版 → 坏测试版自动回正式版
releaseMode = 'same'; betaMode = 'on'; releaseHits = [];
await page.evaluate(() => { localStorage.removeItem('mi_shell_beta_snooze'); return window.__MI_SHELL__.checkBeta(); }); await settle(600);
s = await state();
check('有测试版时提示试用', s.toastShown && /新界面测试版 2\.0\.0-beta-test 可以试用了/.test(s.toast || ''), s.toast);
check('提示前只查版本信息，不下载整个界面包', releaseHits.includes('?channel=beta&meta=1'), releaseHits.join(','));
await page.click('#mi-shell-toast button.x'); await settle(200);
const snooze = await page.evaluate(() => Number(localStorage.getItem('mi_shell_beta_snooze')) - Date.now());
check('点 × 后一天内不再提示', snooze > 23 * 3600e3, String(snooze));
await page.reload(); await settle(8500);
s = await state();
check('重开后没再弹测试版提示', !(s.toastShown && /测试版/.test(s.toast || '')), s.toast);
await page.evaluate(() => window.__MI_SHELL__.checkBeta()); await settle(600);
await page.click('#mi-shell-toast button:not(.x)'); await settle(4500);
s = await state();
check('点“试试看”切到测试版界面', s.running?.version === '2.0.0-beta-test' && s.running?.channel === 'beta' && s.beta && s.channel === 'beta', JSON.stringify({ r: s.running, ch: s.channel }));
releaseHits = [];
await page.evaluate(() => { localStorage.removeItem('mi_shell_last_check'); return window.__MI_SHELL__.checkNow(); }); await settle(800);
s = await state();
check('测试版渠道检查更新走测试版', releaseHits.includes('?channel=beta'), releaseHits.join(','));
check('测试版已是最新时手动查会说一声', /已经是最新界面 · 2\.0\.0-beta-test/.test(s.toast || ''), s.toast);
await page.evaluate(() => { window.__MI_SHELL__.setChannel('stable'); }); await settle(4500);
s = await state();
check('切回正式版', s.running?.source === 'builtin' && s.running?.channel === 'stable' && !s.beta && s.channel === 'stable', JSON.stringify({ r: s.running, ch: s.channel }));
betaMode = 'broken';
await page.evaluate(() => { window.__MI_SHELL__.setChannel('beta'); }); await settle(9000);
s = await state();
check('测试版打不开时自动回正式版', s.running?.source === 'builtin' && s.channel === 'stable' && /2\.0\.1-beta-broken/.test(s.bad || ''), JSON.stringify({ r: s.running, ch: s.channel }));
// 长按左上角「米の世界」：点过 × 也能马上切到测试版
betaMode = 'on';
await page.evaluate(() => localStorage.setItem('mi_shell_beta_snooze', String(Date.now() + 864e5)));
const brandBox = await page.evaluate(() => { const r = document.querySelector('.top .brand').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await page.mouse.move(brandBox.x, brandBox.y); await page.mouse.down(); await settle(400); await page.mouse.up(); await settle(500);
s = await state();
check('短按“米の世界”不弹版本菜单', !(s.toastShown && /正式版界面/.test(s.toast || '')), s.toast);
await page.mouse.move(brandBox.x, brandBox.y); await page.mouse.down(); await settle(900); await page.mouse.up(); await settle(300);
s = await state();
check('长按“米の世界”弹出界面版本', s.toastShown && /现在用的是正式版界面/.test(s.toast || '') && /试用新界面测试版/.test(s.toast || ''), s.toast);
await page.click('#mi-shell-toast button:not(.x)'); await settle(4500);
s = await state();
check('从长按菜单切到测试版（不受 × 影响）', s.running?.version === '2.0.0-beta-test' && s.channel === 'beta', JSON.stringify({ r: s.running, ch: s.channel }));
await page.evaluate(() => window.__MI_SHELL__.versionMenu()); await settle(300);
s = await state();
check('测试版里长按菜单是“切回旧界面”', /现在用的是新界面测试版 2\.0\.0-beta-test/.test(s.toast || '') && /切回旧界面/.test(s.toast || ''), s.toast);
await page.click('#mi-shell-toast button:not(.x)'); await settle(4500);
s = await state();
check('从长按菜单切回旧界面', s.running?.source === 'builtin' && s.channel === 'stable', JSON.stringify({ r: s.running, ch: s.channel }));
// 升级外壳后清一次“先不”
await page.evaluate(() => { localStorage.setItem('mi_shell_beta_snooze', String(Date.now() + 864e5)); localStorage.setItem('mi_shell_snooze_reset', '0.14.0'); });
await page.reload(); await settle(1500);
check('升级外壳后之前点的 × 失效一次', await page.evaluate(() => !localStorage.getItem('mi_shell_beta_snooze') && localStorage.getItem('mi_shell_snooze_reset') === window.__MI_SHELL__.version));
await page.reload(); await settle(1500);
await page.evaluate(() => localStorage.setItem('mi_shell_beta_snooze', String(Date.now() + 864e5)));
await page.reload(); await settle(1500);
check('同一个外壳版本里 × 照常管用', await page.evaluate(() => Number(localStorage.getItem('mi_shell_beta_snooze')) > Date.now()));
betaMode = 'none';
await page.evaluate(() => window.__MI_SHELL__.checkBeta()); await settle(600);
s = await state();
check('没有测试版时手动查会说一声', /现在没有可以试用的测试版/.test(s.toast || ''), s.toast);

// 8 真实云端（可选）
if (live) {
  releaseMode = 'live';
  await page.evaluate(() => { localStorage.clear(); return new Promise(r => { const q = indexedDB.deleteDatabase('mi-shell'); q.onsuccess = q.onerror = q.onblocked = () => r(); }); });
  await page.reload(); await settle(4000);
  // 把自带版本伪装成旧版，迫使它去真实云端下载
  await page.evaluate(() => { window.__MI_SHELL__.running.version = '0.0.0-old'; localStorage.removeItem('mi_shell_last_check'); return window.__MI_SHELL__.checkNow(); }); await settle(12000);
  s = await state();
  check('真实云端：下载并解码启用版本', s.toastShown && /已下载好/.test(s.toast || ''), s.toast);
}

// 震动：装在手机里才有这个开关；界面说一声哪种手感就转给原生，震不了也不报错
check('在浏览器里打开时没有震动', await page.evaluate(() => typeof window.__MI_SHELL__.haptic === 'undefined'));
await page.evaluate(() => localStorage.setItem('t_native', '1'));
await page.reload(); await settle(1500);
check('装在手机里能震，震不了也不出错', await page.evaluate(async () => { window.__MI_SHELL__.haptic('done'); window.__MI_SHELL__.haptic('tick'); await new Promise(r => setTimeout(r, 100)); return window.__buzz.join() === 'done,tick'; }));

// 换日夜主题的光圈：网页外面那两条由原生画同一个圆，之后再来的“颜色变了”不许把它打断
check('在手机里：系统栏跟着光圈一起漫开', await page.evaluate(async () => {
  const n = window.__barsCalls.length, m = document.querySelector('meta[name="theme-color"]');
  const ok = window.__MI_SHELL__.washBars({ color: '#171621', x: 0.9, y: 0.05, r: 2.4, ms: 620 });
  m.content = '#171621'; await new Promise(r => setTimeout(r, 100));
  const got = window.__barsCalls.slice(n);
  return ok === true && got.length === 1 && got[0].color === '#171621' && got[0].light === false && got[0].wash.x === 0.9 && got[0].wash.r === 2.4 && got[0].wash.ms === 620;
}));

const unexpected = errors.filter(e => !/故意弄坏的(界面|测试版)/.test(e));
check('没有意外脚本错误', unexpected.length === 0, unexpected.slice(0, 3).join(' | '));
await browser.close();
for (const [st, n, x] of results) console.log(st, n, x ? '· ' + x.slice(0, 160) : '');
const failed = results.filter(r => r[0] === 'FAIL').length;
console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
