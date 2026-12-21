// 打包前把云端“当前启用”的界面版本下载下来，作为安装包自带的兜底界面。
// 云端连不上时保留仓库里已有的版本，不让打包失败。
import fs from 'node:fs';
import zlib from 'node:zlib';
const RELEASE = 'https://wkcdgzdqidzsnudvqcdu.supabase.co/functions/v1/mi-world-release';
const target = new URL('../www/builtin/bundle.json', import.meta.url);
try {
  const r = await fetch(RELEASE, { signal: AbortSignal.timeout(30000) });
  const row = await r.json();
  if (!r.ok || !row.bundle_b64) throw new Error(row.error || 'HTTP ' + r.status);
  let buf = Buffer.from(row.bundle_b64, 'base64');
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const b = JSON.parse(buf.toString('utf8'));
  for (const k of ['version', 'html', 'css', 'js']) if (typeof b[k] !== 'string' || !b[k]) throw new Error('界面包缺少 ' + k);
  if (b.version !== row.version) throw new Error('版本号对不上');
  const old = JSON.parse(fs.readFileSync(target, 'utf8'));
  fs.writeFileSync(target, JSON.stringify({ version: b.version, html: b.html, css: b.css, js: b.js }));
  console.log(old.version === b.version ? `自带界面已是最新：${b.version}` : `自带界面已更新：${old.version} → ${b.version}`);
} catch (e) {
  console.warn('没能从云端更新自带界面，沿用仓库里的版本：', e.message);
}
