/*
 * 米の世界 · 安卓外壳（阶段 0）
 *
 * 职责只有四件：
 *  1. 启动：优先用已下载的云端界面，没有就用安装包自带的界面，保证断网也能打开。
 *  2. 热更新：后台查询云端启用版本（mi-world-release），下载、校验后存进本机，提示切换。
 *     界面分两个渠道：正式版（默认）和测试版（自己选了“试试看”才用，随时能切回来）。
 *     安装包本身（原生那层）有新版时，查 mi-world-apk，App 里一键下载并调起系统安装。
 *  3. 兜底：云端界面启动失败时，自动退回安装包自带版本，并暂时屏蔽那个坏版本。
 *  4. 原生手感：启动图、系统栏不压住界面且颜色跟随星夜/云笺主题、安卓返回键、震动反馈（界面说一声“哪种手感”，手机来震）。
 *
 * 界面本身（登录、同步、离线快照、编辑）全部由云端界面包负责，外壳不碰任何资料。
 */
'use strict';
(function () {
  const SHELL_VERSION = '0.15.0';
  const RELEASE_URL = 'https://wkcdgzdqidzsnudvqcdu.supabase.co/functions/v1/mi-world-release';
  const APK_URL = 'https://wkcdgzdqidzsnudvqcdu.supabase.co/functions/v1/mi-world-apk';
  const BUILTIN_URL = 'builtin/bundle.json';
  const IDB_NAME = 'mi-shell';
  const IDB_STORE = 'bundles';
  const IDB_KEY = 'current';
  const LS_BAD = 'mi_shell_bad_versions';
  const LS_LAST_CHECK = 'mi_shell_last_check';
  const LS_APK_CHECK = 'mi_shell_apk_check';
  const LS_CHANNEL = 'mi_shell_channel';            // 'beta' = 在用测试版界面；其它 = 正式版
  const LS_BETA_SNOOZE = 'mi_shell_beta_snooze';    // 点了 × 以后，这个时间之前不再提示测试版
  const LS_SNOOZE_RESET = 'mi_shell_snooze_reset';  // 每个外壳版本清一次“先不”，之前点过 × 的人升级后能重新看到提示
  const CHECK_EVERY_MS = 30 * 60 * 1000;
  const BAD_TTL_MS = 12 * 60 * 60 * 1000;
  const HEALTH_WAIT_MS = 6000;
  const FETCH_TIMEOUT_MS = 25000;

  const Cap = window.Capacitor;
  const Plugins = (Cap && Cap.Plugins) || {};
  const isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());

  const splash = document.getElementById('mi-shell-splash');
  const toastEl = document.getElementById('mi-shell-toast');
  let running = null; // { version, source: 'builtin' | 'cloud' }
  let checking = false;
  let apkState = 'idle'; // idle | offered | downloading | waiting-permission

  /* ---------- 视口：网页不许钻到系统栏底下 ----------
   * 界面包为浏览器 PWA 写死了 viewport-fit=cover（载入时和每次 pageshow 都会再设一遍）。
   * 在 App 里它会让 Capacitor 把网页铺到状态栏下面，而界面顶栏没留位置，时间和信号就压在标题上。
   * 外壳把 cover 摘掉，交给原生把网页让到状态栏和手势条之外（和在浏览器里的样子一致）。
   * MutationObserver 在同一轮微任务里改回，原生那边隔一个任务才检查，看不到 cover。 */
  function fixViewport() {
    document.querySelectorAll('meta[name="viewport"]').forEach(m => {
      const c = m.getAttribute('content') || '';
      if (!/viewport-fit\s*=\s*cover/i.test(c)) return;
      const next = c.replace(/,?\s*viewport-fit\s*=\s*cover\s*/ig, '').replace(/^\s*,\s*/, '');
      m.setAttribute('content', next || 'width=device-width,initial-scale=1');
    });
  }
  fixViewport();
  new MutationObserver(fixViewport).observe(document.head, { subtree: true, childList: true, attributes: true, attributeFilter: ['content', 'name'] });

  try {
    if (localStorage.getItem(LS_SNOOZE_RESET) !== SHELL_VERSION) {
      localStorage.removeItem(LS_BETA_SNOOZE);
      localStorage.setItem(LS_SNOOZE_RESET, SHELL_VERSION);
    }
  } catch (e) { /* 读不了本机存储也照常启动 */ }

  window.__MI_SHELL__ = {
    version: SHELL_VERSION,
    get running() { return running; },
    get channel() { return channel(); },
    checkNow: () => checkForUpdate(true),
    checkApk: () => checkApkUpdate(true),
    checkBeta: () => offerBeta(99),
    setChannel: ch => setChannel(ch),
  };

  /* ---------- 小工具 ---------- */
  function readJSON(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 存储满了也不影响启动 */ }
  }
  function withTimeout(promise, ms, label) {
    let t;
    return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(label + '超时')), ms); })])
      .finally(() => clearTimeout(t));
  }
  function channel() {
    try { return localStorage.getItem(LS_CHANNEL) === 'beta' ? 'beta' : 'stable'; } catch (e) { return 'stable'; }
  }
  function releaseUrl(ch, metaOnly) {
    const q = [];
    if (ch === 'beta') q.push('channel=beta');
    if (metaOnly) q.push('meta=1');
    return RELEASE_URL + (q.length ? '?' + q.join('&') : '');
  }
  function validBundle(b) {
    return !!b && typeof b.version === 'string' && b.version.length > 0 && b.version.length < 120 &&
      typeof b.html === 'string' && b.html.length > 100 &&
      typeof b.css === 'string' && b.css.length > 100 &&
      typeof b.js === 'string' && b.js.length > 1000;
  }

  /* ---------- 坏版本名单（12 小时后自动解除，防止误判卡死） ---------- */
  function badList() {
    const now = Date.now();
    return readJSON(LS_BAD, []).filter(x => x && x.version && now - (x.at || 0) < BAD_TTL_MS);
  }
  function isBad(version) { return badList().some(x => x.version === version); }
  function markBad(version, reason) {
    const list = badList().filter(x => x.version !== version);
    list.push({ version, reason: String(reason || '').slice(0, 200), at: Date.now() });
    writeJSON(LS_BAD, list);
  }

  /* ---------- 本机界面仓（IndexedDB） ---------- */
  function idb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbDo(mode, fn) {
    const db = await idb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, mode);
        const req = fn(tx.objectStore(IDB_STORE));
        tx.oncomplete = () => resolve(req && req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  }
  const storedGet = () => idbDo('readonly', s => s.get(IDB_KEY)).catch(() => null);
  const storedPut = b => idbDo('readwrite', s => s.put(b, IDB_KEY));
  const storedDrop = () => idbDo('readwrite', s => s.delete(IDB_KEY)).catch(() => null);

  /* ---------- 读取界面包 ---------- */
  async function loadBuiltin() {
    const r = await fetch(BUILTIN_URL, { cache: 'no-store' });
    if (!r.ok) throw new Error('安装包自带界面读取失败 ' + r.status);
    const b = await r.json();
    if (!validBundle(b)) throw new Error('安装包自带界面不完整');
    return b;
  }
  async function decodeRelease(row) {
    if (!row || typeof row.bundle_b64 !== 'string') throw new Error(row && row.error ? row.error : '云端没有返回界面包');
    const bin = Uint8Array.from(atob(row.bundle_b64), c => c.charCodeAt(0));
    let text;
    if (bin[0] === 0x1f && bin[1] === 0x8b) {
      const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
      text = await new Response(stream).text();
    } else {
      text = new TextDecoder().decode(bin);
    }
    const b = JSON.parse(text);
    if (!b.version) b.version = row.version;
    if (b.version !== row.version) throw new Error('界面包版本号对不上');
    if (!validBundle(b)) throw new Error('界面包不完整');
    return { version: b.version, html: b.html, css: b.css, js: b.js, notes: row.notes || '', updatedAt: row.updated_at || null, channel: row.channel === 'beta' ? 'beta' : 'stable', savedAt: Date.now() };
  }

  /* ---------- 启动界面 ---------- */
  function inject(b) {
    const style = document.createElement('style');
    style.id = 'mi-bundle-css';
    style.textContent = b.css;
    document.head.appendChild(style);

    const holder = document.createElement('div');
    holder.innerHTML = b.html;
    const frag = document.createDocumentFragment();
    while (holder.firstChild) frag.appendChild(holder.firstChild);
    document.body.insertBefore(frag, splash);

    let thrown = null;
    const onErr = e => { thrown = thrown || (e && (e.error || e.message)) || '未知错误'; };
    window.addEventListener('error', onErr);
    try {
      const s = document.createElement('script');
      s.textContent = b.js + '\n//# sourceURL=mi-ui-' + b.version.replace(/[^\w.-]/g, '_') + '.js';
      document.body.appendChild(s);
    } finally {
      window.removeEventListener('error', onErr);
    }
    if (thrown) throw (thrown instanceof Error ? thrown : new Error(String(thrown)));
  }

  function hideSplash() {
    splash.classList.add('out');
    setTimeout(() => splash.remove(), 400);
    if (Plugins.SplashScreen) Plugins.SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
  }

  function showFatal(message) {
    hideSplash();
    const box = document.createElement('div');
    box.id = 'mi-shell-fail';
    box.innerHTML = '<h2>米の世界没能打开</h2><p></p><button type="button">再试一次</button>';
    box.querySelector('p').textContent = message;
    box.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(box);
  }

  async function boot() {
    let bundle = null;
    let source = 'builtin';
    const stored = await storedGet();
    if (stored && validBundle(stored) && !isBad(stored.version)) { bundle = stored; source = 'cloud'; }
    if (!bundle) bundle = await loadBuiltin();

    try {
      inject(bundle);
    } catch (err) {
      if (source === 'cloud') {
        markBad(bundle.version, err && err.message);
        if (bundle.channel === 'beta') localStorage.setItem(LS_CHANNEL, 'stable'); // 测试版打不开就自动回正式版
        await storedDrop();
        location.reload();
        return;
      }
      throw err;
    }
    running = { version: bundle.version, source, channel: bundle.channel === 'beta' ? 'beta' : 'stable' };
    document.documentElement.dataset.miShell = SHELL_VERSION;
    hideSplash();
    watchTheme();

    // 健康检查：几秒内界面没有渲染出页面，就判定这个云端版本有问题，退回自带版本。
    setTimeout(async () => {
      const ok = !!document.querySelector('.page.active, #miApp, .app');
      if (!ok && source === 'cloud') {
        markBad(bundle.version, '启动后没有渲染出页面');
        if (bundle.channel === 'beta') localStorage.setItem(LS_CHANNEL, 'stable');
        await storedDrop();
        location.reload();
      }
    }, HEALTH_WAIT_MS);

    setTimeout(() => checkForUpdate(false), 2500);
    setTimeout(() => checkApkUpdate(false), 4000);
    setTimeout(() => offerBeta(0), 7000);
  }

  /* ---------- 热更新 ---------- */
  function toast(text, actionLabel, action, ms, onDismiss) {
    toastEl.textContent = text;
    if (actionLabel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = actionLabel;
      b.onclick = () => { toastEl.classList.remove('show'); action(); };
      toastEl.appendChild(b);
      if (!ms) {
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'x';
        x.setAttribute('aria-label', '先不');
        x.textContent = '×';
        x.onclick = () => { toastEl.classList.remove('show'); if (onDismiss) onDismiss(); };
        toastEl.appendChild(x);
      }
    }
    toastEl.classList.add('show');
    clearTimeout(toast.t);
    if (ms) toast.t = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  async function checkForUpdate(manual) {
    if (checking || !running) return;
    const last = Number(localStorage.getItem(LS_LAST_CHECK) || 0);
    if (!manual && Date.now() - last < 60 * 1000) return;
    checking = true;
    try {
      const r = await withTimeout(fetch(releaseUrl(channel()), { cache: 'no-store' }), FETCH_TIMEOUT_MS, '检查更新');
      const row = await r.json();
      if (!r.ok) throw new Error(row && row.error ? row.error : '检查更新失败 ' + r.status);
      localStorage.setItem(LS_LAST_CHECK, String(Date.now()));
      if (!row.version || row.version === running.version) {
        if (manual) toast('已经是最新界面 · ' + running.version, null, null, 2500);
        return;
      }
      if (isBad(row.version)) return;
      const stored = await storedGet();
      if (!(stored && stored.version === row.version)) {
        const b = await decodeRelease(row);
        await storedPut(b);
      }
      if (apkState === 'idle') toast('新界面 ' + row.version + ' 已下载好', '现在切换', () => location.reload());
    } catch (err) {
      if (manual) toast('这次没连上云端，先用手机里的版本', null, null, 3000);
    } finally {
      checking = false;
    }
  }

  /* ---------- 测试版界面：提示一次“试试看”，随时切回正式版 ---------- */
  async function offerBeta(tries) {
    if (!running || channel() === 'beta') return;
    const manual = tries >= 99;
    if (!manual && Date.now() < Number(localStorage.getItem(LS_BETA_SNOOZE) || 0)) return;
    // 别的提示（新安装包、新界面）正在显示时先等等，不抢
    if (!manual && (toastEl.classList.contains('show') || apkState === 'downloading' || apkState === 'waiting-permission')) {
      if (tries < 6) setTimeout(() => offerBeta(tries + 1), 5000);
      return;
    }
    try {
      const r = await withTimeout(fetch(releaseUrl('beta', true), { cache: 'no-store' }), FETCH_TIMEOUT_MS, '查询测试版');
      const row = await r.json();
      if (!r.ok || row.fallback || row.channel !== 'beta' || !row.version || row.version === running.version || isBad(row.version)) {
        if (manual) toast('现在没有可以试用的测试版', null, null, 2500);
        return;
      }
      toast('新界面测试版 ' + row.version + ' 可以试用了，随时能切回来', '试试看', () => setChannel('beta'), 0,
        () => localStorage.setItem(LS_BETA_SNOOZE, String(Date.now() + 24 * 60 * 60 * 1000)));
    } catch (err) {
      if (manual) toast('这次没连上云端，稍后再试', null, null, 3000);
    }
  }

  async function setChannel(ch) {
    const next = ch === 'beta' ? 'beta' : 'stable';
    const prev = channel();
    localStorage.setItem(LS_CHANNEL, next);
    localStorage.removeItem(LS_LAST_CHECK);
    if (next === 'stable') {
      // 回到安装包自带的正式版；启动后照常检查有没有更新的正式版
      const stored = await storedGet();
      if (stored && stored.channel === 'beta') await storedDrop();
      location.reload();
      return true;
    }
    toast('正在下载新界面测试版…');
    try {
      const r = await withTimeout(fetch(releaseUrl('beta'), { cache: 'no-store' }), FETCH_TIMEOUT_MS, '下载测试版');
      const row = await r.json();
      if (!r.ok) throw new Error(row && row.error ? row.error : '下载失败 ' + r.status);
      if (row.fallback || row.channel !== 'beta') throw new Error('现在没有测试版');
      if (isBad(row.version)) throw new Error('这个测试版刚才没能正常启动，先不切换');
      await storedPut(await decodeRelease(row));
      location.reload();
      return true;
    } catch (err) {
      localStorage.setItem(LS_CHANNEL, prev);
      toast('没切换成功：' + ((err && err.message) || err), null, null, 4000);
      return false;
    }
  }

  /* ---------- 安装包更新（只有原生那层变了才需要；平时的界面更新走上面的热更新） ---------- */
  async function fetchApkMeta() {
    const r = await withTimeout(fetch(APK_URL, { cache: 'no-store' }), FETCH_TIMEOUT_MS, '查询安装包');
    if (r.status === 404) return null;
    const m = await r.json();
    if (!r.ok) throw new Error((m && m.error) || '查询安装包失败 ' + r.status);
    return m;
  }

  async function checkApkUpdate(manual) {
    const P = Plugins.MiShell;
    if (!P || !P.getAppInfo || apkState === 'downloading') return;
    try {
      localStorage.setItem(LS_APK_CHECK, String(Date.now()));
      const [info, meta] = await Promise.all([P.getAppInfo(), fetchApkMeta()]);
      if (!meta || !meta.url || !(Number(meta.code) > Number(info.versionCode))) {
        if (manual) toast('安装包已是最新 · ' + String(info.versionName || '').split('+')[0], null, null, 2500);
        return;
      }
      apkState = 'offered';
      const size = meta.size ? '（' + (meta.size / 1048576).toFixed(1) + ' MB）' : '';
      toast('米の世界安装包 ' + String(meta.version).split('+')[0] + ' 可以更新了' + size, '下载安装', () => installApk());
    } catch (err) {
      if (manual) toast('这次没查到安装包更新，稍后再试', null, null, 3000);
    }
  }

  async function installApk() {
    const P = Plugins.MiShell;
    if (!P || !P.installApk || apkState === 'downloading') return;
    apkState = 'downloading';
    toast('正在下载新安装包…');
    let sub = null;
    try {
      sub = await P.addListener('apkProgress', d => {
        if (d && d.total > 0) toast('正在下载新安装包 ' + Math.min(100, Math.round(d.loaded * 100 / d.total)) + '%');
      });
      const meta = await fetchApkMeta(); // 每次现拿：下载地址 1 小时后失效
      if (!meta || !meta.url) throw new Error('云端没有安装包');
      const res = await P.installApk({ url: meta.url, sha256: meta.sha256 });
      if (res && res.status === 'need-permission') {
        apkState = 'waiting-permission';
        toast('请在刚打开的设置里允许「米の世界」安装应用，返回这里会自动继续', '我已允许', () => installApk());
      } else {
        apkState = 'idle';
        toast('在系统安装界面点「更新」就好，资料和登录都会保留', null, null, 8000);
      }
    } catch (err) {
      apkState = 'offered';
      toast('安装包没下好：' + ((err && err.message) || err), '重试', () => installApk());
    } finally {
      if (sub && sub.remove) Promise.resolve(sub.remove()).catch(() => {});
    }
  }

  /* ---------- 系统栏颜色跟随主题（状态栏 + 手势条背后那两条） ---------- */
  function hexToRgb(c) {
    const m = String(c || '').trim().match(/^#?([0-9a-f]{6})$/i);
    if (m) { const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    const r = String(c || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    return r ? [+r[1], +r[2], +r[3]] : null;
  }
  function syncBars(force) {
    const meta = document.querySelector('meta[name="theme-color"]');
    const color = (meta && meta.getAttribute('content')) || getComputedStyle(document.body).backgroundColor;
    const rgb = hexToRgb(color);
    if (!rgb) return;
    const hex = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    const light = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) > 150;
    if (!force && syncBars.last === hex) return;
    syncBars.last = hex;
    window.__MI_SHELL__.bars = { color: hex, light };
    if (Plugins.MiShell) Plugins.MiShell.setBarsColor({ color: hex, light }).catch(() => {});
  }
  /* 换日夜主题时网页里有一圈光漫开。这两条在网页外面，把圆心和大小告诉原生，让它画同一个圆接上。
   * x、y、r 按网页宽高的几分之几给；接下了就返回 true（没接：界面自己让颜色慢慢过渡）。 */
  function washBars(o) {
    const rgb = hexToRgb(o && o.color);
    if (!rgb || !Plugins.MiShell) return false;
    const hex = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    const light = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) > 150;
    syncBars.last = hex;
    window.__MI_SHELL__.bars = { color: hex, light };
    Plugins.MiShell.setBarsColor({ color: hex, light, wash: { x: +o.x || 0, y: +o.y || 0, r: +o.r || 2, ms: +o.ms || 620 } }).catch(() => {});
    return true;
  }
  function watchTheme() {
    syncBars(true);
    const mo = new MutationObserver(() => syncBars(false));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mi-theme', 'class'] });
    mo.observe(document.head, { subtree: true, childList: true, attributes: true, attributeFilter: ['content'] });
  }

  /* ---------- 安卓返回键：先关弹层，再回首页，最后退到后台 ---------- */
  function visible(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
  }
  function handleBack() {
    const open = [...document.querySelectorAll('dialog[open]')].pop();
    if (open) {
      const close = open.querySelector('.close');
      if (close) close.click(); else open.close();
      return;
    }
    const closers = [...document.querySelectorAll('#miCommandClose, [aria-label="关闭大图"], [aria-label="关闭搜索"], [aria-label="关闭"]')].filter(visible);
    if (closers.length) { closers[closers.length - 1].click(); return; }
    // 新界面（2.x）有自己的页面返回栈：先让它退一步，退到书房了才轮到下面的逻辑
    const ui = window.__MI_UI__;
    if (ui && typeof ui.back === 'function') {
      try { if (ui.back() === true) return; } catch (e) { /* 界面出错时按老办法处理 */ }
    }
    const active = document.querySelector('.page.active');
    if (active && active.id && active.id !== 'homePage' && active.id !== 'authPage') {
      const home = document.querySelector('[data-go="homePage"]');
      if (home) { home.click(); return; }
    }
    if (Plugins.App) Plugins.App.minimizeApp().catch(() => {});
  }

  // 震动反馈：界面调 __MI_SHELL__.haptic('tick' | 'tap' | 'thud' | 'done' | 'nope')。没有这个函数 = 这个外壳不会震，界面就不显示开关
  if (isNative && Plugins.MiShell) window.__MI_SHELL__.haptic = kind => { Promise.resolve(Plugins.MiShell.haptic({ kind })).catch(() => {}); };
  if (isNative && Plugins.MiShell) window.__MI_SHELL__.washBars = washBars;

  if (isNative && Plugins.App) {
    Plugins.App.addListener('backButton', handleBack);
    Plugins.App.addListener('resume', () => {
      syncBars(true);
      if (apkState === 'waiting-permission') installApk();
      else if (Date.now() - Number(localStorage.getItem(LS_APK_CHECK) || 0) > CHECK_EVERY_MS) checkApkUpdate(false);
      const last = Number(localStorage.getItem(LS_LAST_CHECK) || 0);
      if (Date.now() - last > CHECK_EVERY_MS) checkForUpdate(false);
    });
  }
  window.__MI_SHELL__.back = handleBack;

  /* ---------- 长按左上角「米の世界」：随时切换界面版本 ----------
   * 旧界面里没有“界面版本”设置；点过测试版提示的 × 以后，也能从这里马上切过去。新旧界面都有 .top .brand。 */
  function versionMenu() {
    if (!running) return;
    if (channel() === 'beta') toast('现在用的是新界面测试版 ' + running.version, '切回旧界面', () => setChannel('stable'), 0);
    else toast('现在用的是正式版界面 ' + running.version, '试用新界面测试版', () => setChannel('beta'), 0);
  }
  let press = null;
  const brandOf = t => (t && t.closest ? t.closest('.top .brand') : null);
  const endPress = () => { if (press) { clearTimeout(press.t); press = null; } };
  document.addEventListener('pointerdown', e => {
    if (!brandOf(e.target)) return;
    endPress();
    press = { x: e.clientX, y: e.clientY, t: setTimeout(() => {
      press = null;
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) { /* 没有震动也没关系 */ }
      versionMenu();
    }, 700) };
  }, true);
  document.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) endPress(); }, true);
  document.addEventListener('pointerup', endPress, true);
  document.addEventListener('pointercancel', endPress, true);
  // 长按时别弹出系统的“复制 / 全选”
  document.addEventListener('contextmenu', e => { if (brandOf(e.target)) e.preventDefault(); }, true);
  const noSelect = document.createElement('style');
  noSelect.textContent = '.top .brand{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';
  document.head.appendChild(noSelect);
  window.__MI_SHELL__.versionMenu = versionMenu;

  boot().catch(err => showFatal((err && err.message) || String(err)));
})();
