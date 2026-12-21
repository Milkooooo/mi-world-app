// 打包前体检：外壳语法、自带界面完整、钥匙文件绝不进仓库。
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const fail = m => { console.error('✗ ' + m); process.exitCode = 1; };
const ok = m => console.log('✓ ' + m);
try { execSync('node --check www/shell.js', { stdio: 'pipe' }); ok('外壳脚本语法正常'); } catch (e) { fail('外壳脚本语法错误\n' + e.stderr); }
try {
  const b = JSON.parse(fs.readFileSync('www/builtin/bundle.json', 'utf8'));
  for (const k of ['version', 'html', 'css', 'js']) if (typeof b[k] !== 'string' || b[k].length < 10) throw new Error('缺少 ' + k);
  ok('自带界面完整：' + b.version);
} catch (e) { fail('自带界面有问题：' + e.message); }
const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
cfg.webDir === 'www' ? ok('Capacitor 配置正常：' + cfg.appId) : fail('webDir 应该是 www');
let tracked = '';
try { tracked = execSync('git ls-files', { encoding: 'utf8' }); } catch { /* 不在 git 里就跳过 */ }
const keys = tracked.split('\n').filter(f => /\.(jks|keystore|p12|pem)$/i.test(f) || /keystore-backup|签名钥匙/i.test(f));
keys.length ? fail('仓库里出现了签名钥匙文件，必须删掉：' + keys.join(', ')) : ok('仓库里没有钥匙文件');
