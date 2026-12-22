// 特效的“坏点”检查：照最较真的手机显卡来算——负数开方、0 除以 0、0 的 0 次方，一律当场变成坏点。
// 电脑上的显卡大多会悄悄糊弄过去，手机不会：一个坏点经过模糊，就是一大片空白，只剩几块碎方块。
// 做法：在浏览器里把每一种特效（平时、小招、整屏放招）一层层单独画出来，逐个像素数坏点。
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-shader-')), entry = '\0shader-test-entry';
const src = (f) => JSON.stringify(path.join(root, 'src', f));
const bundle = await rolldown({ input: entry, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `import { Lab } from ${src('fx/gl/lab.ts')}; import { Scene } from ${src('fx/gl/scene.ts')}; import { castScene, idleScene } from ${src('fx/gl/direct.ts')}; import { castMs, CATALOG } from ${src('fx/catalog.ts')}; window.fx = { Lab, Scene, castScene, idleScene, castMs, CATALOG };` : null) }] });
const file = path.join(tmp, 'fx.js');
await bundle.write({ file, format: 'iife' });

const results = [], check = (name, ok, note = '') => { results.push(!!ok); console.log(ok ? '  ✓' : '  ✗', name, ok || !note ? '' : '→ ' + note); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

/** 把着色器里的算术全换成“算错就坏给你看”的版本 */
const strict = (mode) => {
  const each = (t, n, two) => { const c = [...'xyzw'].slice(0, +t[3]); return `${t} ${n}(${t} x${two ? `,${t} y` : ''}){return ${t}(${c.map((k) => `${n}(x.${k}${two ? ',y.' + k : ''})`).join()});}`; };
  const V = ['vec2', 'vec3', 'vec4'];
  const head = `float zBad(){return uintBitsToFloat(0x7fc00000u);}
float zPow(float x,float y){return x<0.||(x==0.&&y<=0.)?zBad():pow(x,y);}${V.map((t) => each(t, 'zPow', true)).join('')}
float zSqrt(float x){return x<0.?zBad():sqrt(x);}${V.map((t) => each(t, 'zSqrt')).join('')}
float zAsin(float x){return abs(x)>1.?zBad():asin(x);}float zAcos(float x){return abs(x)>1.?zBad():acos(x);}float zLog(float x){return x<=0.?zBad():log(x);}
float zAtan(float y,float x){return y==0.&&x==0.?zBad():atan(y,x);}float zAtan(float x){return atan(x);}
vec2 zNormalize(vec2 v){return dot(v,v)==0.?vec2(zBad()):normalize(v);}vec3 zNormalize(vec3 v){return dot(v,v)==0.?vec3(zBad()):normalize(v);}
float zSmoothstep(float a,float b,float x){return a==b?zBad():smoothstep(a,b,x);}
`;
  const set = WebGL2RenderingContext.prototype.shaderSource, at = 'precision highp int;\n';
  WebGL2RenderingContext.prototype.shaderSource = function (s, code) {
    code = code.replace(/\b(pow|sqrt|asin|acos|log|atan|normalize|smoothstep)\(/g, (_, n) => 'z' + n[0].toUpperCase() + n.slice(1) + '(');
    // 平时把最后兜底的那一层拿掉，看算式本身干不干净；broken：故意算坏，看兜底接不接得住
    code = mode === 'broken' ? code.replace('main_();', 'main_();o=vec4(zBad());') : code.replace('if(bad_(o))o=vec4(0.);o=clamp(o,0.,64.);', '');
    const k = code.indexOf(at) + at.length;
    return set.call(this, s, code.slice(0, k) + head + code.slice(k));
  };
};
const draw = ({ from, step, few }) => {
  const { Lab, Scene, castScene, idleScene, castMs, CATALOG } = window.fx, lab = new Lab(new OffscreenCanvas(8, 8), false), { gl } = lab, s = new Scene(), bad = new Map();
  const H = lab.buf('main', 60, 132), a = new Float32Array(H.w * H.h * 4);
  let layers = 0, lit = 0;
  const run = (tag) => {
    for (const L of [s.soft, s.back, s.main, s.over]) for (const d of L) {
      const used = new Set(), prog = lab.prog;
      lab.prog = function (k) { used.add(k); return prog.call(lab, k); };
      lab.into(H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      d(lab, H.w / s.w, H);
      lab.prog = prog;
      gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.readPixels(0, 0, H.w, H.h, gl.RGBA, gl.FLOAT, a);
      let n = 0;
      for (let i = 0; i < a.length; i++) { if (!(Math.abs(a[i]) < 1e4)) n++; else if (a[i] > 0.01) lit++; }
      layers++;
      if (n) { const k = `${tag}（${[...used].join('+')}）`; bad.set(k, Math.max(bad.get(k) || 0, n)); }
    }
  };
  Object.keys(CATALOG).filter((_, i) => i % step === from).slice(0, few || 1e3).forEach((id) => {
    const who = { main: id, sub: [], skills: [], hue: 0 }, name = CATALOG[id].label;
    for (const p of [0.06, 0.22, 0.34, 0.5, 0.7, 0.9]) { s.begin(412, 915, (p * castMs(id)) / 1000 + 5, 0.37); castScene(s, who, id, p); run(name + '·放招'); }
    for (const q of [-1, 0.12, 0.45, 0.8]) { s.begin(412, 260, 31.7 + q, 0.37); idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: Math.max(0, q), poke: q }); run(name + '·平时'); }
  });
  return { layers, lit, bad: [...bad].map(([k, n]) => `${k} ${n} 个`), moves: Object.keys(CATALOG).length };
};
const errors = [];
const go = async (mode, arg) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/少画/.test(m.text())) errors.push(m.text()); });
  await page.goto('about:blank'); await page.evaluate(strict, mode); await page.addScriptTag({ content: fs.readFileSync(file, 'utf8') });
  const r = await page.evaluate(draw, arg);
  await page.close();
  return r;
};
const parts = await Promise.all([0, 1, 2, 3].map((from) => go('strict', { from, step: 4 })));
const bad = parts.flatMap((p) => p.bad), layers = parts.reduce((n, p) => n + p.layers, 0);
check('每一种特效都画得出东西', parts.every((p) => p.lit > 1e5) && layers > parts[0].moves * 20, `${layers} 层`);
check('照最较真的显卡来算，一个坏点也没有', !bad.length, bad.slice(0, 12).join('；'));
const broken = await go('broken', { from: 0, step: 12, few: 6 });
check('万一还是算坏了：当它没亮过，不会糊掉一大片', !broken.bad.length && !broken.lit, broken.bad.slice(0, 6).join('；'));
check('着色器都编译得过', !errors.length, errors.slice(0, 3).join('；').slice(0, 900));
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n特效坏点：${results.filter(Boolean).length}/${results.length} 通过（${layers} 层）\n`);
process.exit(results.every(Boolean) ? 0 : 1);
