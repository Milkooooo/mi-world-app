// 大招的备料单：每一套、每一档细法，从头演到尾要用到哪些颜料和素材。App 照着这张单子提前备好，点下去就能演，不用先空演一遍。
// 画法改了要重记：node scripts/film-needs.mjs。加 --check 只对账：少一样就算不过。
// 只记名字、不用真的画出来，所以给它一块假显卡，十来秒就完。
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-needs-')), entry = '\0film-needs-entry', list = path.join(root, 'src/fx/gl/film/needs.json'), check = process.argv.includes('--check');
const src = (f) => JSON.stringify(path.join(root, 'src', f));
const bundle = await rolldown({ input: entry, moduleTypes: { '.webp': 'dataurl' }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `import { Lab } from ${src('fx/gl/lab.ts')}; import { Scene } from ${src('fx/gl/scene.ts')}; import { castScene } from ${src('fx/gl/direct.ts')}; import { claim, spare } from ${src('fx/gl/film/brew.ts')}; import { blankPics, blankPlan } from ${src('fx/gl/page.ts')}; import { SIGS, WHO } from ${src('fx/sig.ts')}; self.fx = { Lab, Scene, castScene, claim, spare, blankPics, blankPlan, SIGS, WHO };` : null) }] });
const file = path.join(tmp, 'fx.js');
await bundle.write({ file, format: 'iife' });
const browser = await chromium.launch(), code = fs.readFileSync(file, 'utf8');
/** 假显卡：问什么都说好，画什么都当画完了 */
const sham = () => {
  const real = WebGL2RenderingContext.prototype, C = {};
  for (const k in real) { const d = Object.getOwnPropertyDescriptor(real, k); if (d && 'value' in d && typeof d.value === 'number') C[k] = d.value; }
  const mk = (cv) => new Proxy({}, { get: (_, k) => (k in C ? C[k] : k === 'canvas' ? cv : k === 'drawingBufferWidth' ? cv.width : k === 'drawingBufferHeight' ? cv.height : (...a) => (/^create|^fenceSync|^getUniformLocation/.test(k) ? {} : k === 'getExtension' ? {} : k === 'getParameter' ? 4096 : k === 'getProgramParameter' || k === 'getShaderParameter' ? true : k === 'clientWaitSync' ? C.ALREADY_SIGNALED : k === 'checkFramebufferStatus' ? C.FRAMEBUFFER_COMPLETE : k === 'isContextLost' ? false : undefined)) });
  const get = OffscreenCanvas.prototype.getContext;
  OffscreenCanvas.prototype.getContext = function (t, o) { return t === 'webgl2' ? (this.__gl ||= mk(this)) : get.call(this, t, o); };
};
const run = async ({ sigs, step, from }) => {
  const { Lab, Scene, castScene, claim, spare, blankPics, blankPlan, SIGS, WHO } = self.fx, out = {};
  for (const id of sigs) {
    const lab = new Lab(new OffscreenCanvas(8, 8), false), s = new Scene(), W = 412, H = 915, plan = blankPlan(W, H), pics = blankPics(plan), [main, weapon] = Object.entries(WHO).find(([, v]) => v === id)[0].split('/'), who = { main, weapon, sub: [], skills: [], hue: 0, arm: { kind: weapon } }, ms = SIGS[id].ms, D = ms / 1000;
    claim(lab.gl); lab.givePage(pics.pic, pics.map); for (const a of ['blaze', 'boom', 'fire', 'muzzle', 'slam', 'crown', 'carve', 'grain', 'studio', 'sky', 'swell', 'shop', 'leaf', 'rime']) lab.art(a); await lab.settle();
    const by = [];
    for (const tier of [0, 1, 2]) {
      const L = new Set(), prog = lab.prog, art = lab.art, mesh = lab.mesh; spare(tier);
      lab.prog = function (k) { L.add(k); return prog.call(this, k); }; lab.art = function (k) { L.add('art:' + k); return art.call(this, k); }; lab.mesh = function (k) { L.add('mesh:' + k); return mesh.call(this, k); };
      for (let t = from; t < D; t += tier ? step * 3 : step) {
        s.begin(W, H, 5, 0.37); s.day = false; s.at(W / 2, H * 0.4, Math.min(W * 0.4, H * 0.27)); s.dense = 1; s.plan = plan; s.fake = true; s.combo = id === 'rift' && tier === 1 ? 3 : 0; const hand = Math.round(t / step) % 4; s.touch = hand === 1 ? [0, 0.1, 0.3].map((e) => ({ x: e, y: 0, s: e })) : []; s.knock = hand === 1 ? [0.03, 0.2, 0.6, 1].map((e, i) => ({ x: 0, y: 0, s: e, i })) : []; // 手指也点一点、划一划
        castScene(s, who, main, t / D, { ms }); for (const k of s.need) L.add(k); lab.cast(s, 0.3, undefined, 0.5);
      }
      delete lab.prog; delete lab.art; delete lab.mesh; by.push([...L].sort());
    }
    const all = by[0].filter((k) => by.every((b) => b.includes(k)));
    out[id] = { all, by: by.map((b) => b.filter((k) => !all.includes(k))) };
  }
  return out;
};
const groups = [['circuit', 'forge', 'overgrow'], ['tide', 'stomp', 'vacuum', 'gaze'], ['lattice', 'chainfire', 'rift']], bad = [];
const parts = await Promise.all(groups.map(async (sigs) => { const p = await browser.newPage(); p.on('pageerror', (e) => bad.push(String(e))); await p.addInitScript(sham); await p.goto('about:blank'); await p.evaluate(sham); await p.addScriptTag({ content: code }); return p.evaluate(run, { sigs, step: check ? 0.11 : 0.05, from: check ? 0.03 : 0.01 }); }));
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
const now = Object.assign({}, ...parts);
if (check) {
  const was = JSON.parse(fs.readFileSync(list, 'utf8'));
  for (const [id, n] of Object.entries(now)) n.by.forEach((b, i) => { const have = new Set([...(was[id]?.all || []), ...(was[id]?.by[i] || [])]), miss = [...n.all, ...b].filter((k) => !have.has(k)); if (miss.length) bad.push(`${id} 第 ${i} 档漏记：${miss.join('、')}`); });
  console.log(bad.length ? '  ✗ 大招的备料单对不上（重记一遍：node scripts/film-needs.mjs）\n    ' + bad.join('\n    ') : `  ✓ 大招的备料单对得上（${Object.keys(now).length} 套、三档）`);
} else if (!bad.length) { fs.writeFileSync(list, '{\n' + Object.entries(now).sort().map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); console.log('记好了：', Object.entries(now).map(([k, v]) => `${k} ${v.all.length}+${v.by[0].length}`).join('，')); } else console.log(bad.join('\n'));
process.exit(bad.length ? 1 : 0);
