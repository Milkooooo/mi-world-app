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
const bundle = await rolldown({ input: entry, moduleTypes: { '.webp': 'dataurl' }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `import { Press, liftBy } from ${src('fx/leaf/press.ts')}; import { shutPose } from ${src('fx/leaf/moves.ts')}; import { Lab } from ${src('fx/gl/lab.ts')}; import { Scene } from ${src('fx/gl/scene.ts')}; import { castScene, idleScene } from ${src('fx/gl/direct.ts')}; import { castMs, CATALOG } from ${src('fx/catalog.ts')}; import { matte } from ${src('fx/gl/relight.ts')}; import { blankPics, blankPlan } from ${src('fx/gl/page.ts')}; import { SIGS, sigFor } from ${src('fx/sig.ts')}; import { World } from ${src('fx/gl/stay.ts')}; import { toyFor } from ${src('fx/gl/toys.ts')}; window.fx = { Press, liftBy, shutPose, World, toyFor, SIGS, sigFor, blankPics, blankPlan, matte, Lab, Scene, castScene, idleScene, castMs, CATALOG };` : null) }] });
const file = path.join(tmp, 'fx.js');
await bundle.write({ file, format: 'iife' });

const results = [], check = (name, ok, note = '') => { results.push(!!ok); console.log(ok ? '  ✓' : '  ✗', name, ok || !note ? '' : '→ ' + note); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

/** 把着色器里的算术全换成“算错就坏给你看”的版本 */
const strict = (mode) => {
  const each = (t, n, two) => { const c = [...'xyzw'].slice(0, +t[3]); return `${t} ${n}(${t} x${two ? `,${t} y` : ''}){return ${t}(${c.map((k) => `${n}(x.${k}${two ? ',y.' + k : ''})`).join()});}`; };
  const V = ['vec2', 'vec3', 'vec4'];
  const head = `bool zHit=false;float zBad(){zHit=true;return uintBitsToFloat(0x7fc00000u);}
float zPow(float x,float y){return x<0.||(x==0.&&y<=0.)?zBad():pow(x,y);}${V.map((t) => each(t, 'zPow', true)).join('')}
float zSqrt(float x){return x<0.?zBad():sqrt(x);}${V.map((t) => each(t, 'zSqrt')).join('')}
float zAsin(float x){return abs(x)>1.?zBad():asin(x);}float zAcos(float x){return abs(x)>1.?zBad():acos(x);}float zLog(float x){return x<=0.?zBad():log(x);}
float zAtan(float y,float x){return y==0.&&x==0.?zBad():atan(y,x);}float zAtan(float x){return atan(x);}
vec2 zNormalize(vec2 v){return dot(v,v)==0.?vec2(zBad()):normalize(v);}vec3 zNormalize(vec3 v){return dot(v,v)==0.?vec3(zBad()):normalize(v);}
float zSmoothstep(float a,float b,float x){return a==b?zBad():smoothstep(a,b,x);}
`;
  const set = WebGL2RenderingContext.prototype.shaderSource, at = 'precision highp int;\n';
  WebGL2RenderingContext.prototype.shaderSource = function (s, code) {
    // 负数开方在正式的写法里会被悄悄当成 0：不坏，但画面是错的（整张卡被当成边框打光就是这么来的），也算坏点
    code = code.replace('float pow_(float x,float y){return ', 'float pow_(float x,float y){return x<-1e-4?zBad():').replace(/vec([23]) pow_\(vec\d x,vec\d y\)\{return /g, (m, n) => `${m}any(lessThan(x,vec${n}(-1e-4)))?vec${n}(zBad()):`);
    code = code.replace(/\b(pow|sqrt|asin|acos|log|atan|normalize|smoothstep)\(/g, (_, n) => 'z' + n[0].toUpperCase() + n.slice(1) + '(');
    // 平时把最后兜底的那一层拿掉，看算式本身干不干净；broken：故意算坏，看兜底接不接得住
    // last：只查合成的最后一道（贴到卡上、铺满整屏），坏点涂成洋红好数；中途算坏、后来又被盖过去的也算
    if (mode === 'last') code = /uShade|uFl;|uFlC/.test(code) ? code.replace('if(bad_(o))o=vec4(0.);', 'if(zHit||bad_(o))o=vec4(1.,0.,1.,1.);') : code;
    // 改页面的那些写到八位的图上，坏点存不住：一样涂成洋红
    else if (mode === 'strict' && (/uniform sampler2D[^;]*\buTc\b/.test(code) || /\buCurl;/.test(code))) code = code.replace('if(bad_(o))o=vec4(0.);', 'if(zHit||bad_(o))o=vec4(1.,0.,1.,1.);');
    else code = mode === 'broken' ? code.replace('main_();', 'main_();o=vec4(zBad());') : code.replace('if(bad_(o))o=vec4(0.);o=clamp(o,0.,64.);', '');
    const k = code.indexOf(at) + at.length;
    return set.call(this, s, code.slice(0, k) + head + code.slice(k));
  };
};
const draw = async ({ from, step, few, pairs = [], RUB = 0 }) => {
  const { World, toyFor, Lab, Scene, castScene, idleScene, castMs, CATALOG, SIGS, sigFor, blankPics, blankPlan } = window.fx, lab = new Lab(new OffscreenCanvas(8, 8), false), { gl } = lab, s = new Scene(), bad = new Map();
  for (const id of ['blaze', 'boom', 'fire', 'muzzle', 'slam', 'crown', 'carve', 'grain', 'studio', 'sky', 'swell', 'shop', 'leaf', 'rime']) lab.art(id); await lab.settle(); // 素材齐了再画
  const H = lab.buf('main', 60, 132), a = new Float32Array(H.w * H.h * 4);
  let layers = 0, lit = 0; const pages = new Set();
  const read = (B, tag, was) => { gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.readPixels(0, 0, H.w, H.h, gl.RGBA, gl.FLOAT, a); let n = 0; for (let i = 0; i < a.length; i++) { if (!(Math.abs(a[i]) < 1e4)) n++; else if (a[i] > 0.01) lit++; } layers++; if (n) { const k = `${tag}（${was}）`; bad.set(k, Math.max(bad.get(k) || 0, n)); } };
  const u8 = new Uint8Array(H.w * H.h * 4);
  const run = (tag) => {
    // 底下那一页：改成什么样了
    if (s.paper) { const id = s.paper.id, G = lab.sheetOf(s, H.w, H.h); if (G) { pages.add(id); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.readPixels(0, 0, H.w, H.h, gl.RGBA, gl.UNSIGNED_BYTE, u8); let n = 0; for (let i = 0; i < u8.length; i += 4) if (u8[i] === 255 && !u8[i + 1] && u8[i + 2] === 255) n++; layers++; if (n) { const k = `${tag}（p:${id}）`; bad.set(k, Math.max(bad.get(k) || 0, n)); } } }
    // 水：先看有多厚，再隔着水看
    if (s.wet.length || s.sea[0] > 0.5) { for (const d of s.wet) { lab.into(H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); d(lab, H.w / s.w, H); read(H, tag, '水有多厚'); } gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const all = [s.soft, s.back, s.main, s.over, s.dry]; [s.soft, s.back, s.main, s.over, s.dry] = [[], [], [], [], []]; lab.water(s, lab.buf('t-dip', H.w, H.h), H, H.w / s.w, false); [s.soft, s.back, s.main, s.over, s.dry] = all; read(H, tag, '隔着水看'); }
    for (const L of [s.soft, s.back, s.main, s.over, s.dry]) for (const d of L) {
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
  // 专属大招：冲着页面来的。给它一张空框的页面去折腾，手指再划一道；平时的样子也过一遍
  [...pairs, ['void', 'sword']].filter((_, i) => !few && i % step === from).forEach(([id, weapon]) => {
    const who = { main: id, sub: [], skills: [], hue: 0, weapon, arm: { kind: weapon }, leaf: 30 }, sig = sigFor(who), plan = blankPlan(412, 915);
    if (sig) {
      const b = blankPics(plan); lab.givePage(b.pic, b.map); lab.giveRub(new Uint8Array(RUB).fill(120));
      for (const combo of [1, 3]) for (let p = 0.03; p < 1; p += combo > 1 ? 0.12 : 0.055) {
        s.begin(412, 915, 5 + p * 4, 0.37); s.plan = plan; s.fake = false; s.combo = combo; s.beat = [0, 0.3, 0.5, 1]; s.knock = combo > 1 ? [{ x: -0.3, y: 0.7, s: 0.05, i: 1 }, { x: 0.4, y: -0.8, s: 0.3, i: 2 }, { x: 0, y: 0, s: 0.8, i: 3 }] : []; s.touch = [{ x: 0.2, y: -0.3, s: 0.1 }, { x: 0.3, y: -0.35, s: 0.4 }];
        castScene(s, who, id, p, { ms: SIGS[sig].ms }); run(SIGS[sig].title + '·放招');
      }
      lab.givePage(null); s.plan = null;
    }
    // 招放完留下来的小玩意儿：划几下、点几下，日夜各看一遍
    { const b = blankPics(plan), toy = toyFor(who), w = new World(96, 208); lab.givePage(b.pic, b.map); w.w = 412; w.h = 915; w.plan = plan; w.seed = 0.37; w.opened = 9; w.salt(0.4); toy.fresh(w);
      for (let i = 0; i < 90; i++) { const H = w.hand; w.dt = 1 / 24; w.t += w.dt; w.age += w.dt; w.quiet += w.dt; w.day = i > 45; H.on = i > 40 && i < 76; if (i === 30) w.taps.push([120, 420]); if (i === 78) w.taps.push([260, 300]); if (H.on) { const x = 60 + (i - 41) * 8, y = 300 + 60 * Math.sin(i * 0.3); w.segs.push([H.x || x, H.y || y, x, y]); H.vx = 190; H.x = x; H.y = y; H.held += w.dt; H.far += 8; w.quiet = 0; } toy.step(w); w.segs = []; w.taps = []; w.acts = [];
        if (i % 11 === 5) { s.begin(412, 915, 14 + w.t, 0.37); s.day = false; s.onPaper = w.day; s.at(206, 402, 165); s.plan = plan; s.fake = false; s.sheet('plain'); lab.giveRub(w.mark); toy.draw(s, w); run((sig ? SIGS[sig].title : '剑') + '·余韵'); } }
      s.onPaper = false; lab.givePage(null); s.plan = null; }
    // 拿在手里的大卡面：卡后头一层、卡面上一层，歪着、拎着、晃着
    for (const face of [false, true]) for (const [n, sway] of [[0, { a: 0, up: 0, fall: -1 }], [1, { a: 0.4, up: 60, fall: -1 }], [2, { a: -0.2, up: 0, fall: 0.2 }], [3, { a: 0, up: 0, fall: 1.1 }]]) { const [w, h] = face ? [268, 394] : [390, 560]; s.begin(w, h, 9.3 + n * 2.1, 0.37); if (!face) s.at(195, 300, 190); else s.at(134, 197, 190); s.touch = face ? [{ x: 0.1, y: 0.2, s: 0.15 }, { x: -0.3, y: -0.4, s: 0.5 }] : []; idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: -1, card: face ? [134, 197, 268, 394] : [195, 280, 268, 394], face, sway }); run((sig ? SIGS[sig].title : '剑') + (face ? '·卡面' : '·卡外')); }
    for (const [w, h] of [[412, 260], [180, 260], [390, 118]]) for (const t of [3.1, 5.6, 6.9, 31.7]) { s.begin(w, h, t, 0.37); s.day = t > 6; s.touch = t > 5 ? [{ x: 0, y: 0, s: 0.2 }] : []; idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: t > 6 ? 0.4 : -1 }); run((sig ? SIGS[sig].title : '剑') + '·平时'); }
  });
  // 拿真兵器的那几招：一把护手上带星芒的剑（切开屏幕）、一条鞭子
  if (from === 0 && !few) {
    const c = new OffscreenCanvas(220, 560).getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 220, 560); c.fillStyle = '#786896';
    for (const [x, y] of [[20, 350], [200, 350], [200, 470], [20, 470]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(106, 414); c.lineTo(114, 406); c.fill(); }
    c.fillStyle = '#28243a'; c.strokeStyle = '#0c0a12'; c.lineWidth = 4; for (const r of [[100, 20, 20, 384], [72, 400, 76, 20], [103, 420, 14, 100]]) { c.fillRect(...r); c.strokeRect(...r); }
    const got = lab.giveArm('cross', c.getImageData(0, 0, 220, 560), 'sword'); if (!got || !lab.thing('arm:cross')?.glint) bad.set('剑没抠出来，或者星芒没认出来', 1);
    for (const [id, kind, arm] of [['void', 'sword', { id: 'cross', kind: 'sword' }], ['bolt', 'whip', { kind: 'whip' }]]) {
      const who = { main: id, sub: [], skills: [], hue: 0, weapon: kind, arm };
      for (const p of [0.04, 0.12, 0.22, 0.3, 0.335, 0.355, 0.37, 0.4, 0.5, 0.7, 0.86, 0.95]) { s.begin(412, 915, 5, 0.37); castScene(s, who, id, p); run(kind + '·放招'); }
      for (const q of [-1, 0.1, 0.3, 0.6]) { s.begin(412, 260, 31.7, 0.37); idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: Math.max(0, q), poke: q }); run(kind + '·平时'); }
    }
  }
  // 涟漪是一步接一步算下去的：滴十秒水再晾半分钟，得越来越平。式子稍微一过线，最碎的那种抖动就会越滚越大，炸成满屏雪花
  if (from === 0 && !few) {
    const o = { id: 'long', t: 0, box: [-1.7, -1.4, 3.4, 2.8], stir: (t, dt) => (t < 10 && Math.floor(t * 2) !== Math.floor((t - dt) * 2) ? [[Math.sin(t * 7), Math.cos(t * 5), 0.16, 1.2]] : []) }, top = () => { const k = lab.tanks.values().next().value.a, f = new Float32Array(k.w * k.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, k.fb); gl.readPixels(0, 0, k.w, k.h, gl.RGBA, gl.FLOAT, f); let m = 0, rough = 0; for (let i = 0; i < f.length; i += 4) { m = Math.max(m, Math.abs(f[i])); if (i % (k.w * 4) && i >= k.w * 4) rough = Math.max(rough, Math.abs(f[i] - f[i - 4] - f[i - k.w * 4] + f[i - k.w * 4 - 4])); } return [m, rough]; };
    lab.tanks.clear(); const seen = []; for (let t = 0; t < 40; t += 0.5) { o.t = t; lab.ripple(o); if (t === 9.5 || t === 39.5) seen.push(top()); }
    const [wet, calm] = seen; if (!(wet[0] > 0.02 && wet[0] < 1.9 && wet[1] < 0.5)) bad.set(`涟漪滴着水的时候不对（最高 ${wet[0].toFixed(3)}，毛刺 ${wet[1].toFixed(3)}）`, 1); if (!(calm[0] < 0.05)) bad.set(`涟漪晾了半分钟还没平（最高 ${calm[0].toFixed(3)}）`, 1);
  }
  return { pages: [...pages], layers, lit, bad: [...bad].map(([k, n]) => `${k} ${n} 个`), moves: Object.keys(CATALOG).length };
};
/** 最后那一道：特效叠到卡面上、铺到整屏上，带封面图、带卡边、带挖空，每种让字的方式都来一遍 */
const last = async ({ pairs }) => {
  const { SIGS, sigFor, blankPics, blankPlan, Lab, Scene, castScene, idleScene, castMs, matte } = window.fx, cv = new OffscreenCanvas(420, 420), lab = new Lab(cv, false), { gl } = lab, s = new Scene(), bad = []; for (const id of ['blaze', 'boom', 'fire', 'muzzle', 'slam', 'crown', 'carve', 'grain', 'studio', 'sky', 'swell', 'shop', 'leaf', 'rime']) lab.art(id); await lab.settle();
  const g = new OffscreenCanvas(112, 160).getContext('2d'); g.fillStyle = '#7a86c8'; g.fillRect(0, 0, 112, 160); g.fillStyle = '#e8c9b0'; g.beginPath(); g.arc(56, 60, 26, 0, 7); g.fill(); g.fillStyle = '#33304a'; g.fillRect(20, 96, 72, 64);
  lab.givePic('p', matte(g.getImageData(0, 0, 112, 160)));
  let shots = 0, lit = 0;
  const count = (tag, w, h) => { const a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, cv.height - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); let n = 0; for (let i = 0; i < a.length; i += 4) { if (a[i] === 255 && !a[i + 1] && a[i + 2] === 255 && a[i + 3] === 255) n++; else if (a[i + 3] > 9) lit++; } shots++; if (n) bad.push(`${tag} ${n} 个`); };
  // 切开屏幕的那一招：起手、落刀、张开、合上；带镜头推拉的扑克牌
  for (const [id, more] of [['void', { weapon: 'sword', arm: { kind: 'sword' } }], ['sword', {}], ['magic', {}]]) for (const p of [0.1, 0.3, 0.356, 0.372, 0.45, 0.6, 0.79, 0.86, 0.95]) {
    s.begin(206, 420, 5, 0.4); castScene(s, { main: id, sub: [], skills: [], hue: 0, ...more }, id, p); lab.cast(s, 1, undefined, 0); count(`${id}·整屏${p}`, 206, 420);
  }
  // 专属大招铺满整屏：页面垫在底下一起画
  const plan = blankPlan(206, 420), b = blankPics(plan);
  for (const [id, weapon] of pairs) {
    const who = { main: id, sub: [], skills: [], hue: 0, weapon, arm: { kind: weapon } };
    lab.givePage(b.pic, b.map);
    for (const p of [0.08, 0.3, 0.5, 0.66, 0.8, 0.95]) for (const pic of p === 0.5 ? [undefined, { id: 'p', map: [1 / 200, 1 / 285, 0, 0] }] : [undefined]) { s.begin(206, 420, 5 + p * 4, 0.4); s.plan = plan; castScene(s, who, id, p, { ms: SIGS[sigFor(who)].ms }); lab.cast(s, 1, pic, 0.5); count(`${id}·专属${p}${pic ? '带图' : ''}`, 206, 420); }
    lab.givePage(null); s.plan = null;
    for (const [w, h] of [[180, 260], [390, 120]]) for (const dark of [true, false]) { lab.sheet(w, h); s.begin(w, h, 21, 0.4); s.day = !dark; idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: 0.3 }); lab.cell(s, 1, 0, 0, { dark, shade: 1, loud: 0.5, cut: true, edge: 18, tone: [0.1, 0.09, 0.16, 0.4], pic: { id: 'p', map: [1 / w, 1 / h, 0, 0] } }); count(`${id}·专属卡片${dark ? '夜' : '日'}`, w, h); }
  }
  for (const id of ['bolt', 'fire', 'light']) {
    const who = { main: id, sub: [], skills: [], hue: 0 };
    for (const [w, h] of [[180, 260], [390, 120]]) for (let shade = 0; shade < 8; shade++) for (const dark of [true, false]) for (const extra of [0, 1]) {
      lab.sheet(w, h); s.begin(w, h, 21 + shade, 0.4);
      idleScene(s, who, { k: 1, figure: true, grown: 1, side: null, charge: 0, poke: extra ? 0.3 : -1 });
      lab.cell(s, 1, 0, 0, { dark, shade, loud: extra * 0.7, hole: extra || shade === 7 ? [w / 2, h / 2, w * 0.5, h * 0.5, 14] : undefined, cut: true, edge: extra ? 18 : 0, tone: [0.1, 0.09, 0.16, 0.4], pic: extra ? { id: 'p', map: [1 / w, 1 / h, 0, 0], foot: shade === 4 ? [80, 120] : undefined } : undefined });
      count(`${id}·卡片${shade}${dark ? '夜' : '日'}${extra}`, w, h);
    }
    for (const p of [0.2, 0.36, 0.6]) for (const pic of [undefined, { id: 'p', map: [1 / 200, 1 / 285, 0, 0] }]) { s.begin(206, 420, (p * castMs(id)) / 1000 + 5, 0.4); castScene(s, who, id, p); lab.cast(s, 1, pic, pic ? 0.8 : 0); count(`${id}·整屏${p}${pic ? '带图' : ''}`, 206, 420); }
  }
  return { bad, shots, lit };
};
/** 会弯的那张纸：十种材质，翻页、关页，左右、日夜，一路走到头 */
const leaves = async () => {
  const { Press, liftBy, shutPose } = window.fx, W = 206, H = 420, R = [6, 40, 194, 380], cv = new OffscreenCanvas(W, H), P = new Press(cv), { gl } = P, bad = [], px = new Uint8Array(W * H * 4), pic = new OffscreenCanvas(194, 380), g = pic.getContext('2d'); let shots = 0; const dull = [];
  g.fillStyle = '#e8e2f4'; g.fillRect(0, 0, 194, 380); for (let i = 0; i < 40; i++) { g.fillStyle = `hsl(${i * 9} 50% ${20 + i}%)`; g.fillRect(10 + (i % 3) * 8, i * 9, 60 + (i * 37) % 100, 5); }
  const look = (tag) => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0, lit = 0; for (let i = 0; i < px.length; i += 4) { if (px[i] > 250 && px[i + 1] < 5 && px[i + 2] > 250 && px[i + 3] > 250) n++; else if (px[i + 3] > 9) lit++; } shots++; if (n) bad.push(`${tag} ${n} 个`); return lit; };
  for (const day of [true, false]) for (const mat of ['paper', 'bolt', 'light', 'water', 'ice', 'fire', 'metal', 'earth', 'wind', 'grass', 'void']) {
    P.load('a', pic, { w: W, h: H, top: 1, R, day, tint: [0.5, 0.7, 0.9], paper: day ? [1, 0.98, 0.97] : [0.13, 0.12, 0.17] }); P.use('a'); P.size(W, H, 1); P.under(1, pic); P.under(-1, null);
    const run = (shut, dir) => { const from = shut ? shutPose(mat, R[2], R[3]) : { ...liftBy(70, dir, 60, R[2], R[3], true), v: -400, at: [dir * 70, 60] }, r = { mat, shut, w: R[2], h: R[3], from, seed: 0.37 }, m = P.plan(r); let lit = 0; for (const t of [0, 0.01, 0.12, 0.25, 0.4, 0.6, 0.8, 0.97, 1]) lit = Math.max(lit, look(`${mat}·${shut ? '关' : '翻'}${dir}·${t}`, P.play(m, r, t * m.T, shut ? 0 : dir, t))); if (lit < W * H * 0.2) dull.push(mat + (shut ? '关' : '翻')); };
    run(false, 1); run(true, 1); if (day) run(false, -1);
    if (mat === 'paper') for (const [k, y, real] of [[0, 0, true], [40, 190, true], [160, -190, true], [90, 0, false]]) look(`掀着${k}`, P.lift({ ...liftBy(k, 1, y, R[2], R[3], real), v: 0, at: [0, 0] }, 1, k > 64 ? 1 : 0));
  }
  return { bad, shots, dull };
};
const PAIRS = [['bolt', 'whip'], ['light', 'mace'], ['water', 'trident'], ['ice', 'kunai'], ['fire', 'guns'], ['metal', 'claw'], ['earth', 'disc'], ['wind', 'bow'], ['grass', 'scythe']];
const RUB = 96 * 208, errors = [];
const go = async (mode, arg, fn = draw) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/少画/.test(m.text())) errors.push(m.text()); });
  await page.goto('about:blank'); await page.evaluate(strict, mode); await page.addScriptTag({ content: fs.readFileSync(file, 'utf8') });
  const r = await page.evaluate(fn, arg);
  await page.close();
  return r;
};
const [leaf, end, ...parts] = await Promise.all([go('strict', null, leaves), go('last', { pairs: PAIRS }, last), ...[0, 1, 2, 3].map((from) => go('strict', { from, step: 4, pairs: PAIRS, RUB }))]);
const bad = parts.flatMap((p) => p.bad), layers = parts.reduce((n, p) => n + p.layers, 0);
check('每一种特效都画得出东西', parts.every((p) => p.lit > 1e5) && layers > parts[0].moves * 20, `${layers} 层`);
check('照最较真的显卡来算，一个坏点也没有', !bad.length, [...new Set(bad.map((b) => b.replace(/^.*（(.*)）.*$/, '$1')))].join('、') + '：' + bad.slice(0, 12).join('；'));
{ const seen = new Set(parts.flatMap((p) => p.pages)), all = ['burn', 'rend', 'frost', 'quake', 'whirl', 'power', 'gaze', 'tide', 'forge', 'stomp', 'grow', 'mist', 'code', 'rime', 'lamp', 'singe'], miss = all.filter((k) => !seen.has(k)); check('页面的每一种变法都查到了', !miss.length, miss.join('、')); }
check('叠到卡面、铺到整屏的最后一道，也没有坏点', !end.bad.length && end.shots > 150 && end.lit > 1e5, `${end.shots} 张 ${end.lit} ` + end.bad.slice(0, 12).join('；'));
check('会弯的那张纸：每种材质都画得出来，也没有坏点', !leaf.bad.length && !leaf.dull.length && leaf.shots > 500, `${leaf.shots} 张 ${leaf.dull.join('、')} ` + leaf.bad.slice(0, 16).join('；'));
const broken = await go('broken', { from: 0, step: 12, few: 6 });
check('万一还是算坏了：当它没亮过，不会糊掉一大片', !broken.bad.length && !broken.lit, broken.bad.slice(0, 6).join('；'));
check('着色器都编译得过', !errors.length, errors.slice(0, 3).join('；').slice(0, 900));
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n特效坏点：${results.filter(Boolean).length}/${results.length} 通过（${layers} 层）\n`);
process.exit(results.every(Boolean) ? 0 : 1);
