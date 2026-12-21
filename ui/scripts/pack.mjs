// 把 vite 打出来的 mi-ui.js / mi-ui.css 装进外壳认识的界面包 dist/bundle.json：{version, html, css, js}
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const dist = new URL('../dist/', import.meta.url);
const js = readFileSync(new URL('mi-ui.js', dist), 'utf8');
const css = readFileSync(new URL('mi-ui.css', dist), 'utf8');
const html = `<!-- mi-world-ui ${pkg.version} · React interface; everything renders into #miApp below. -->\n<div id="miApp" class="app" data-mi-ui="${pkg.version}"></div>\n<noscript>米の世界需要开启 JavaScript 才能打开。</noscript>\n`;

const version = process.env.MI_UI_VERSION || pkg.version;
if (!/^\d[\w.+-]{0,59}$/.test(version)) throw new Error('版本号格式不对：' + version);
const bundle = { version, html, css, js };
// 和外壳 validBundle 一样的检查，免得打出外壳不认的包
if (!(bundle.version.length < 120 && html.length > 100 && css.length > 100 && js.length > 1000)) throw new Error('界面包不完整');

const text = JSON.stringify(bundle);
writeFileSync(new URL('bundle.json', dist), text);
const gz = gzipSync(Buffer.from(text), { level: 9 });
const sha = createHash('sha256').update(text).digest('hex');
console.log(`界面包 ${version}：js ${(js.length / 1024).toFixed(1)} KB · css ${(css.length / 1024).toFixed(1)} KB · 压缩后 ${(gz.length / 1024).toFixed(1)} KB · sha256 ${sha.slice(0, 12)}`);
