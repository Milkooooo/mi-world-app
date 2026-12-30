// 画质的规矩：1 只认“一直慢”，偶尔顿一下不许变糊；真带不动才放粗，而且先省看不见的；有富余会自己提回来。
// 2 整页都画进来的大招，不许再给封面上的人让路（那样封面会被压成一片黑）。
// 3 大招刚接手的那一帧，颜色和清楚劲儿都得跟真页面一样。
// 用几台假手机、一块假显卡和几帧真画面跑，不到一分钟。
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-fine-')), entry = '\0fine-test-entry', src = (f) => JSON.stringify(path.join(root, 'src', f));
const results = [], check = (name, ok, note = '') => { results.push(!!ok); console.log(ok ? '  ✓' : '  ✗', name, ok || !note ? '' : '→ ' + note); };
const pack = async (code, file, format) => { const b = await rolldown({ input: entry, moduleTypes: { '.webp': 'dataurl' }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? code : null) }] }); await b.write({ file: path.join(tmp, file), format }); return path.join(tmp, file); };

/* ---------- 1 几台假手机 ---------- */
const { Pace, FINE, AIM, START } = await import(await pack(`export * from ${src('fx/gl/pace.ts')};`, 'pace.mjs', 'es'));
/** base + per × 点数：一帧要显卡多少毫秒；cpu：摆东西要多少毫秒 */
const phone = (base, per, cpu = 5) => (p) => [(base + per * p.fine ** 2) * [1, 0.78, 0.62][p.tier], cpu * [1, 0.85, 0.7][p.tier]];
const play = (cost, { hitch = 0, lv, wish = 'hd', trial = true, top = 3.5, frames = 300 } = {}) => {
  const p = new Pace(lv || START[wish], top, AIM[wish]); let turns = 0; if (trial) p.trial(...cost(p));
  for (let i = 0; i < frames; i++) { const [g, c] = cost(p); if (p.note(g + (hitch && i % hitch === 0 ? 180 : 0), c)) turns++; }
  return { fine: p.fine, tier: p.tier, turns, then: p.then, ms: Math.max(...cost(p)) };
};
const show = (r) => JSON.stringify(r);
{ const r = play(phone(3, 1.6)); check('带得动的手机：一直用最细的画', r.fine === 2.5 && r.tier === 0 && !r.turns, show(r)); }
{ const r = play(phone(3, 1.6), { hitch: 9 }); check('隔三差五顿一下：不许因此变糊', r.fine === 2.5 && !r.turns, show(r)); }
{ let lv; const L = []; for (let i = 0; i < 12; i++) { const r = play(phone(3, 1.6), { hitch: 11, lv, trial: !i }); lv = r.then; L.push(r.fine); } check('连着放十几回：不会越放越糊', L.every((v) => v === 2.5), show(L)); }
{ const r = play(phone(6, 5)); check('中等的手机：先省料，还是够清楚，一招里最多换两回', r.fine >= 1.9 && r.ms <= AIM.hd * 1.15 && r.turns <= 2, show(r)); }
{ const r = play(phone(10, 14)); check('吃力的手机：放粗也有个底', r.fine >= 1.45 && r.turns <= 2, show(r)); }
{ const r = play(phone(20, 40)); check('真带不动：宁可糊一点，也别一卡一卡', r.fine < 1.45 && r.ms < 60, show(r)); }
{ const r = play(phone(5, 2, 40)); check('慢在算、不在画：只少摆点东西，清晰度不动', r.fine === 2.5 && r.tier > 0, show(r)); }
{ let lv = [4, 2], r; for (let i = 0; i < 5; i++) { r = play(phone(3, 1.6), { lv, trial: false }); lv = r.then; } check('有富余：几回以后自己提回最细', show(lv) === '[0,0]', show(lv)); }
{ let lv, L = []; for (let i = 0; i < 10; i++) { const r = play(phone(6, 5), { lv, trial: !i }); lv = r.then; L.push(r.fine); } check('不会一回清楚一回糊地来回跳', new Set(L.slice(1)).size === 1, show(L)); }
{ const r = play(phone(3, 1.6), { top: 1 }); check('屏幕没那么密，就不白费力气', r.fine === 1, show(r)); }
{ const r = play(phone(6, 2.6), { wish: 'swift' }), h = play(phone(6, 2.6)); check('选“流畅”：比“高清”快', r.ms < h.ms && r.ms <= AIM.swift * 1.15, show([r, h])); }

/* ---------- 2 一块假显卡 ---------- */
const code = await pack(`import { Bench } from ${src('fx/gl/bench.ts')}; import { SIGS, WHO } from ${src('fx/sig.ts')}; self.fx = { Bench, SIGS, WHO };`, 'fx.js', 'iife');
const browser = await chromium.launch(), page = await browser.newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto('about:blank'); await page.addScriptTag({ content: fs.readFileSync(code, 'utf8') });
const got = await page.evaluate(async () => {
  const real = WebGL2RenderingContext.prototype, C = {}; for (const k in real) { const d = Object.getOwnPropertyDescriptor(real, k); if (d && typeof d.value === 'number') C[k] = d.value; }
  const mk = (cv) => new Proxy({}, { get: (_, k) => (k in C ? C[k] : k === 'canvas' ? cv : k === 'drawingBufferWidth' ? cv.width : k === 'drawingBufferHeight' ? cv.height : (...a) => (/^create|^fenceSync|^getUniformLocation|^getExtension/.test(k) ? {} : k === 'getParameter' ? 4096 : /^get(Program|Shader)Parameter$/.test(k) ? true : k === 'clientWaitSync' ? C.ALREADY_SIGNALED : k === 'checkFramebufferStatus' ? C.FRAMEBUFFER_COMPLETE : k === 'isContextLost' ? false : undefined)) });
  const get = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (t, o) { return t === 'webgl2' ? (this.__gl ||= mk(this)) : get.call(this, t, o); };
  const { Bench, SIGS, WHO } = self.fx, pic = { id: 'a', x: 0, y: 80, w: 390, h: 300 }, out = {}; let kept;
  for (const id of Object.keys(SIGS)) for (const how of ['big', 'encore', 'lite']) {
    const b = new Bench(new Map(), new Map(), (q, hd, last) => { kept = last; }), [main, weapon] = Object.entries(WHO).find(([, v]) => v === id)[0].split('/'), L = [];
    b.lab.cast = (s, z, pic, see, share, crisp) => { L.push([!!pic, z, crisp]); return 0; }; b.lab.ready = () => true; b.lab.cv.transferToImageBitmap = () => null;
    await new Promise((ok) => b.cast(new OffscreenCanvas(8, 8), { w: 390, h: 844, dpr: 3.5, seed: 0.3, move: main, aura: { main, weapon, sub: [], skills: [], hue: 0 }, arm: { kind: weapon }, pic, lite: how === 'lite', combo: how === 'encore' ? 3 : 1 }, false, 90, (m) => m === 'end' && ok(), (f) => setTimeout(f, 8)));
    out[id + ' ' + how] = { n: L.length, pic: L.some((q) => q[0]), z: Math.min(...L.map((q) => q[1])), crisp: Math.min(...L.map((q) => q[2])) };
  }
  return { out, kept };
});
/* ---------- 3 真画一帧：大招刚接手的那一下，画出来的得跟真页面一个样 ---------- */
const real = await pack(`export { Lab } from ${src('fx/gl/lab.ts')}; export { Scene } from ${src('fx/gl/scene.ts')}; export { castScene } from ${src('fx/gl/direct.ts')}; export { SIGS, WHO } from ${src('fx/sig.ts')}; export { blankPlan, blankPics } from ${src('fx/gl/page.ts')};`.replaceAll('export {', 'import {') + ' self.fx = { Lab, Scene, castScene, SIGS, WHO, blankPlan, blankPics };', 'real.js', 'iife');
const first = async (id, day) => {
  const p = await browser.newPage(); p.on('pageerror', (e) => errs.push(String(e))); await p.goto('about:blank'); await p.addScriptTag({ content: fs.readFileSync(real, 'utf8') });
  const r = await p.evaluate(async ({ id, day }) => {
    const { Lab, Scene, castScene, SIGS, WHO, blankPlan, blankPics } = self.fx, W = 390, H = 844, lab = new Lab(new OffscreenCanvas(8, 8), false), plan = blankPlan(W, H), pg = new OffscreenCanvas(W, H), g = pg.getContext('2d', { willReadFrequently: true });
    // 一张假页面：白天白底、夜里黑底，几块颜色，中间一排细条当字
    g.fillStyle = day ? '#fffcf8' : '#1d1a26'; g.fillRect(0, 0, W, H); const C = ['#96509c', '#705028', '#e0b090', '#c4be46', '#3c78b4', '#e15a46']; C.forEach((c, i) => { g.fillStyle = c; g.fillRect(30 + (i % 3) * 115, 480 + (i / 3 | 0) * 130, 100, 110); }); g.fillStyle = day ? '#2a2433' : '#efeaf4'; for (let x = 40; x < 350; x += 6) g.fillRect(x, 380, 3, 40);
    lab.givePage(pg, blankPics(plan).map); for (const a of ['blaze', 'boom', 'fire', 'muzzle', 'slam', 'crown', 'carve', 'grain', 'studio', 'sky', 'swell', 'shop', 'leaf', 'rime']) lab.art(a); await lab.settle();
    const s = new Scene(), [main, weapon] = Object.entries(WHO).find(([, v]) => v === id)[0].split('/'), ms = SIGS[id].ms; s.begin(W, H, 5, 0.37); /* app 里放招时不会告诉它现在是白天，得它自己看页面 */ s.at(W / 2, H * 0.4, Math.min(W * 0.4, H * 0.27)); s.dense = 1; s.plan = plan; s.fake = false; s.combo = 0; s.touch = []; s.knock = [];
    castScene(s, { main, weapon, sub: [], skills: [], arm: { kind: weapon } }, main, 0.02 / (ms / 1000), { ms }); lab.cast(s, 1, undefined, 0.5);
    const o = new OffscreenCanvas(W, H), q = o.getContext('2d', { willReadFrequently: true }); q.drawImage(pg, 0, 0); q.drawImage(lab.cv, 0, 0, W, H);
    const mean = (k, x, y, w, h) => { const d = k.getImageData(x, y, w, h).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j]; return m.map((v) => Math.round(v / (w * h))); }, line = (k) => { const d = k.getImageData(60, 396, 260, 1).data; let v = 0; for (let i = 4; i < d.length; i += 4) v += Math.abs(d[i + 1] - d[i - 3]); return v; };
    const spots = [[60, 440, 260, 24], ...C.map((_, i) => [50 + (i % 3) * 115, 505 + (i / 3 | 0) * 130, 60, 60])], off = Math.max(...spots.map((b) => { const a = mean(g, ...b), c = mean(q, ...b); return Math.max(...a.map((v, j) => Math.abs(v - c[j]))); }));
    return { off, crisp: +(line(q) / line(g)).toFixed(2), seen: spots.map((b) => mean(q, ...b).join(',')) };
  }, { id, day });
  await p.close(); return r;
};
const firsts = {}; for (const [id, day] of [['tide', true], ['forge', true], ['stomp', true], ['lattice', true], ['chainfire', true], ['tide', false]]) firsts[id + (day ? ' 白天' : ' 夜里')] = await first(id, day);
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
const all = Object.entries(got.out), bad = (f) => all.filter(f).map(([k, v]) => k + JSON.stringify(v)).join('；');
check('每一套大招都演到了', all.length >= 30 && !bad(([, v]) => v.n < 2) && !errs.length, bad(([, v]) => v.n < 2) + errs.join('；'));
check('整页画进来的大招：不给封面让路，封面不会黑掉', !bad(([k, v]) => k.endsWith('big') && v.pic), bad(([k, v]) => k.endsWith('big') && v.pic));
check('打开档案的短招：照旧从人身后亮起来', !bad(([k, v]) => k.endsWith('lite') && !v.pic), bad(([k, v]) => k.endsWith('lite') && !v.pic));
check('交出去的每一帧都够细', !bad(([, v]) => !(v.crisp >= 2.2)), bad(([, v]) => !(v.crisp >= 2.2)));
{ const F = Object.entries(firsts), say = (f) => F.filter(([, r]) => f(r)).map(([k, r]) => k + JSON.stringify(r)).join('；'); check('大招接手的那一下：颜色跟真页面对得上，白天不发灰、不发红', !say((r) => r.off > 22), say((r) => r.off > 22)); check('大招接手的那一下：页面上的细线没被抹糊', !say((r) => r.crisp < 0.75), say((r) => r.crisp < 0.75)); if (process.env.TIMES) console.log(JSON.stringify(firsts)); }
console.log(`\n画质：${results.filter(Boolean).length}/${results.length} 通过`);
process.exit(results.every(Boolean) ? 0 : 1);
