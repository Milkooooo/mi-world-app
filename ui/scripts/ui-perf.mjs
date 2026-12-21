// 测速：用大号假档案（fixture-big.mjs）在“降速 4 倍的手机尺寸浏览器”里走一遍常用操作，量掉帧和卡顿。
// 用法：npm run build && node scripts/ui-perf.mjs   （CPU=6 换降速倍数，JSON=1 输出机器可读结果）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { bigFixture } from './fixture-big.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(new URL(import.meta.url).pathname);
const www = path.resolve(here, '..', '..', 'www');
const bundlePath = path.resolve(here, '..', 'dist', 'bundle.json');
const SB = 'https://wkcdgzdqidzsnudvqcdu.supabase.co';
const CPU = Number(process.env.CPU || 4);
const SHOT = process.env.SHOT_DIR;
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'tester@example.com', user_metadata: { display_name: '测试员' } };
const DATA = bigFixture();
DATA.app_meta = [{ id: 1, current_revision: 9465 }];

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
  if (u.origin !== SB) return r.abort();
  if (u.pathname.startsWith('/functions/v1/')) return json(r, 404, {});
  if (u.pathname === '/auth/v1/token') return json(r, 200, { access_token: 'test-access', refresh_token: 'test-refresh', user: USER });
  if (u.pathname.startsWith('/storage/v1/')) return r.fulfill({ status: 404, body: '' });
  if (!u.pathname.startsWith('/rest/v1/')) return json(r, 404, {});
  const table = u.pathname.slice('/rest/v1/'.length);
  let rows = DATA[table === 'character_reference_images' ? 'v_character_reference_index' : table] || [];
  for (const [k, v] of u.searchParams) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    if (v.startsWith('eq.')) rows = rows.filter((x) => String(x[k]) === v.slice(3));
    else if (v.startsWith('in.(')) { const set = new Set(v.slice(4, -1).split(',')); rows = rows.filter((x) => set.has(String(x[k]))); }
    else if (v.startsWith('ilike.')) { const needle = v.slice(6).replace(/^%|%$/g, '').replace(/\\(.)/g, '$1').toLowerCase(); rows = rows.filter((x) => String(x[k] ?? '').toLowerCase().includes(needle)); }
  }
  const sel = u.searchParams.get('select');
  if (sel && sel !== '*') { const cols = sel.split(','); rows = rows.map((x) => Object.fromEntries(cols.map((c) => [c, x[c]]))); }
  const offset = Number(u.searchParams.get('offset') || 0);
  const limit = Number(u.searchParams.get('limit') || 1000);
  return json(r, 200, rows.slice(offset, offset + limit));
});
if (process.env.EXTRA_CSS) await ctx.addInitScript((css) => { addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = css; document.head.append(st); }); }, process.env.EXTRA_CSS);
await ctx.addInitScript(() => {
  window.Capacitor = { isNativePlatform: () => false, Plugins: { MiShell: { setBarsColor: () => Promise.resolve(), getAppInfo: () => Promise.resolve({ versionCode: 100, versionName: '0.14.1', canInstall: true, sdk: 36 }), addListener: () => ({ remove() {} }) } } };
  // 掉帧记录：每一帧的间隔；长任务（>50ms 的主线程阻塞）
  window.__perf = { frames: [], long: [], on: false };
  const tick = (t) => { const p = window.__perf; if (p.on) { if (p.last) p.frames.push(t - p.last); p.last = t; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (window.__perf.on) window.__perf.long.push(e.duration); }).observe({ type: 'longtask', buffered: false }); } catch { /* ignore */ }
});

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const waitPage = (id, ms = 15000) => page.waitForFunction((x) => document.querySelector('.page.active')?.id === x, id, { timeout: ms }).then(() => true, () => false);
await page.goto('http://app.local/index.html');
await waitPage('authPage');
await page.fill('#authPage input[type=email]', USER.email);
await page.fill('#authPage input[type=password]', 'x');
await page.click('#authPage button[type=submit]');
await waitPage('homePage');
await page.waitForFunction(() => /已是最新|完整同步/.test(document.querySelector('.top .sub')?.textContent || ''), null, { timeout: 60000 });
await page.evaluate(() => { document.documentElement.dataset.miTheme !== 'night' && document.querySelector('#miThemeBtn')?.click(); });
await page.waitForTimeout(1500);

const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });

const start = () => page.evaluate(() => { const p = window.__perf; p.frames = []; p.long = []; p.last = 0; p.on = true; p.t0 = performance.now(); });
const stop = () => page.evaluate(() => { const p = window.__perf; p.on = false; return { frames: p.frames, long: p.long, ms: performance.now() - p.t0 }; });
const results = [];
function summarize(name, r, extra = {}) {
  const f = r.frames;
  const jank = f.filter((x) => x > 34).length; // 掉了一帧以上（60Hz 下 >2 帧时长）
  const worst = f.length ? Math.max(...f) : 0;
  const longSum = r.long.reduce((a, b) => a + b, 0);
  const fps = f.length ? 1000 / (f.reduce((a, b) => a + b, 0) / f.length) : 0;
  results.push({ name, fps: +fps.toFixed(1), jank, worst: Math.round(worst), longTasks: r.long.length, longMs: Math.round(longSum), ...extra });
}
const PROFILE = process.env.PROFILE; // 填操作名，就对这一步抓 CPU profile，打印最耗时的函数
async function measure(name, action, settleMs = 1200, extra) {
  const prof = PROFILE && name.includes(PROFILE);
  if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  await start();
  const t = Date.now();
  const ready = await action();
  const took = Date.now() - t;
  await page.waitForTimeout(settleMs);
  summarize(name, await stop(), { readyMs: ready === false ? -1 : took, ...(extra || {}) });
  if (prof) {
    const { profile } = await cdp.send('Profiler.stop');
    const self = new Map(); const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    const dt = profile.timeDeltas; const counts = new Map();
    profile.samples.forEach((id, i) => counts.set(id, (counts.get(id) || 0) + (dt[i] || 0)));
    for (const [id, us] of counts) { const n = byId.get(id); const k = `${n.callFrame.functionName || '(anon)'} @${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`; self.set(k, (self.get(k) || 0) + us); }
    console.log('— ' + name + ' 最耗时（自身时间 ms）');
    for (const [k, us] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String((us / 1000).toFixed(1)).padStart(8), k);
  }
}
const nav = (id) => async () => { await page.click(`.bottom .nav[data-go="${id}"]`); return waitPage(id); };
// 滚动“当前页”：新界面每页自己滚；旧版本（窗口滚动）也兼容，方便前后对比
const scroll = (px, ms) => page.evaluate(([px, ms]) => new Promise((res) => { const el = document.querySelector('.page.active'); const box = el && el.scrollHeight > el.clientHeight + 10 ? el : document.scrollingElement; const t0 = performance.now(); const y0 = box.scrollTop; const step = (t) => { const k = Math.min(1, (t - t0) / ms); box.scrollTop = y0 + px * k; k < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); }), [px, ms]);

await measure('书房静置（星空背景）', async () => true, 3000);
await measure('书房滚动', async () => { await scroll(1600, 1500); return true; }, 300);
await page.evaluate(() => { scrollTo(0, 0); const el = document.querySelector('.page.active'); if (el) el.scrollTop = 0; });
await measure('去人物页', nav('peoplePage'));
await measure('人物页滚动', async () => { await scroll(3000, 2000); return true; }, 300);
await measure('打开人物档案', async () => { await page.evaluate(() => document.querySelector('[data-char]')?.click()); return page.waitForSelector('dialog.record[open]', { timeout: 8000 }).then(() => true, () => false); });
await measure('关闭人物档案', async () => { await page.click('dialog.record .close'); return page.waitForSelector('dialog.record[open]', { state: 'detached', timeout: 8000 }).then(() => true, () => page.waitForFunction(() => !document.querySelector('dialog.record[open]')).then(() => true, () => false)); });
await measure('去时间线', nav('timelinePage'));
await measure('时间线滚动', async () => { await scroll(3000, 2000); return true; }, 300);
await measure('去世界页', nav('worldPage'));
await measure('去档案馆', nav('archivePage'));
await measure('回书房', nav('homePage'));
await measure('进项目主页', async () => { await page.evaluate(() => document.querySelector('.project-card')?.click()); return waitPage('projectPage'); });
await measure('项目里打开星图', async () => { const b = await page.$('#projectPage [role=tab]:has-text("星图"), #projectPage button:has-text("星图")'); await b?.click(); return page.waitForSelector('.starmap canvas', { timeout: 8000 }).then(() => true, () => false); }, 2200);
await measure('返回书房', async () => { await page.evaluate(() => window.__MI_UI__.back()); return waitPage('homePage'); });
await measure('搜索（打字到出结果）', async () => {
  await page.evaluate(() => (document.querySelector('.top [aria-label="搜索全部档案"]'))?.click());
  await page.waitForSelector('.cmdk input', { timeout: 5000 });
  await page.type('.cmdk input', '星海', { delay: 60 });
  return page.waitForSelector('.cmdk .hit', { timeout: 8000 }).then(() => true, () => false);
});
await measure('搜索结果页', async () => {
  await page.press('.cmdk input', 'Enter');
  return page.waitForFunction(() => document.querySelector('.page.active')?.id === 'searchPage' && document.querySelectorAll('.page.active .result-card').length > 5, null, { timeout: 8000 }).then(() => true, () => false);
}, 1200);
await measure('搜索结果滚动', async () => { await scroll(3000, 1500); return true; }, 300);
await measure('去档案馆（总览）', nav('archivePage'));
await measure('打开“全部文字记载”', async () => { await page.click('.page.active .drawer[data-section="memories"]'); return page.waitForFunction(() => document.querySelectorAll('.page.active .archive-card').length >= 20, null, { timeout: 8000 }).then(() => true, () => false); }, 900);
await measure('分区里打字筛选', async () => { await page.type('.page.active .filterbar input', '记载', { delay: 80 }); return page.waitForTimeout(300).then(() => true); }, 400);
await measure('返回总览', async () => { await page.evaluate(() => window.__MI_UI__.back()); return page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆').then(() => true, () => false); });
await measure('打开“修改记录”', async () => { await page.click('.page.active .drawer[data-section="history"]'); return page.waitForFunction(() => document.querySelectorAll('.page.active .history-item').length >= 20, null, { timeout: 8000 }).then(() => true, () => false); }, 900);
await measure('修改记录滚动', async () => { await scroll(3000, 1500); return true; }, 300);
await measure('打开“待核对修改”', async () => { await page.evaluate(() => window.__MI_UI__.back()); await page.waitForFunction(() => document.querySelector('.page.active h1')?.textContent === '档案馆'); await page.click('.page.active .drawer[data-section="changes"]'); return page.waitForSelector('.page.active .review-card', { timeout: 8000 }).then(() => true, () => false); }, 900);
if (SHOT) await page.screenshot({ path: path.join(SHOT, 'perf-end.png') });

await browser.close();
if (process.env.JSON) console.log(JSON.stringify({ cpu: CPU, results, errors }));
else {
  console.log(`降速 ${CPU} 倍 · 大号假档案（${DATA.characters.length} 人物 / ${DATA.timeline_events.length} 节点 / ${DATA.memories.length} 记载）`);
  console.log('操作'.padEnd(16, '　'), '就绪ms', '帧率', '卡顿帧', '最长帧ms', '长任务', '长任务ms');
  for (const r of results) console.log(r.name.padEnd(16, '　'), String(r.readyMs).padStart(6), String(r.fps).padStart(5), String(r.jank).padStart(5), String(r.worst).padStart(7), String(r.longTasks).padStart(5), String(r.longMs).padStart(7));
  if (errors.length) console.log('页面报错：', errors);
}
