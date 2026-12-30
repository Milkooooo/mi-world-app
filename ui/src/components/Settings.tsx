// 设置：称呼、阅读主题、正文字号、版本与更新、退出登录。
import { CELESTIAL } from '../fx/license';
import { useShallow } from 'zustand/react/shallow';
import { useEffect, useState } from 'react';
import { APP_VERSION } from '../data/config';
import { displayNameOf } from '../data/session';
import { revisionOf } from '../data/sync';
import { lastCast, onGpu, setWish, wish } from '../fx/live';
import { READING_SIZES } from '../lib/theme';
import { canBuzz, loadBuzz, setBuzz } from '../motion/haptic';
import { MOTION_LEVELS } from '../motion/level';
import { useMi } from '../store';
import { Dialog } from './Dialog';
import { PackShelf } from './Pack';

type Shell = { version?: string; channel?: 'beta' | 'stable'; checkNow?: () => void; checkApk?: () => void; setChannel?: (ch: 'beta' | 'stable') => Promise<boolean> };
const shell = () => (window as unknown as { __MI_SHELL__?: Shell }).__MI_SHELL__;

export function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { fxLevel, setFxLevel, session, archive, theme, readingSize, motion, setTheme, setReadingSize, setMotion, setDisplayName, logout } = useMi(useShallow((s) => ({ fxLevel: s.fxLevel, setFxLevel: s.setFxLevel, session: s.session, archive: s.archive, theme: s.theme, readingSize: s.readingSize, motion: s.motion, setTheme: s.setTheme, setReadingSize: s.setReadingSize, setMotion: s.setMotion, setDisplayName: s.setDisplayName, logout: s.logout })));
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(loadBuzz);
  const [fine, setFine] = useState(wish), sharp = lastCast();
  const current = displayNameOf(session?.user);

  useEffect(() => { if (open) { setName(current); setNote(''); } }, [open, current]);

  async function saveName() {
    setBusy(true);
    setNote('正在保存……');
    try {
      await setDisplayName(name);
      setNote(name.trim() ? `好的，以后就叫你「${name.trim()}」。` : '已清空称呼。');
    } catch (e) {
      setNote('没保存上：' + ((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  }

  const s = shell();
  return (
    <Dialog open={open} onClose={onClose} title="设置">
      <div className="dsec">
        <h4>怎么称呼你</h4>
        <div className="row nowrap">
          <input value={name} maxLength={24} placeholder="比如：小米" onChange={(e) => setName(e.target.value)} aria-label="称呼" />
          <button className="primary" disabled={busy || name.trim() === current} onClick={saveName}>保存</button>
        </div>
        <p className="muted small">{note || '会显示在书房和登录页上，只存在你自己的账号里。'}</p>
      </div>
      <div className="dsec">
        <h4>阅读主题</h4>
        <div className="seg" role="radiogroup" aria-label="阅读主题">
          <button role="radio" aria-checked={theme === 'paper'} className={theme === 'paper' ? 'on' : ''} onClick={(e) => setTheme('paper', { x: e.clientX, y: e.clientY })}>云笺 · 浅色</button>
          <button role="radio" aria-checked={theme === 'night'} className={theme === 'night' ? 'on' : ''} onClick={(e) => setTheme('night', { x: e.clientX, y: e.clientY })}>星夜 · 深色</button>
        </div>
      </div>
      <div className="dsec">
        <h4>正文字号</h4>
        <div className="seg" role="radiogroup" aria-label="正文字号">
          {READING_SIZES.map((x) => (
            <button key={x.px} role="radio" aria-checked={readingSize === x.px} className={readingSize === x.px ? 'on' : ''} onClick={() => setReadingSize(x.px)}>{x.label}</button>
          ))}
        </div>
      </div>
      <div className="dsec" id="miMotion">
        <h4>动效</h4>
        <div className="seg" role="radiogroup" aria-label="动效强度">
          {MOTION_LEVELS.map((x) => (
            <button key={x.id} role="radio" aria-checked={motion === x.id} className={motion === x.id ? 'on' : ''} onClick={() => setMotion(x.id)}>{x.label}</button>
          ))}
        </div>
        <p className="muted small">{MOTION_LEVELS.find((x) => x.id === motion)?.note}</p>
      </div>
      <div className="dsec" id="miFx">
        <h4>招牌特效</h4>
        <div className="seg" role="radiogroup" aria-label="招牌特效">
          {([['full', '全开'], ['calm', '安静点'], ['off', '关']] as const).map(([v, t]) => <button key={v} role="radio" aria-checked={fxLevel === v} className={fxLevel === v ? 'on' : ''} onClick={() => setFxLevel(v)}>{t}</button>)}
        </div>
        <p className="muted small">{motion === 'off' && fxLevel !== 'off' ? '动效关着，特效也跟着歇了；想看就把上面的动效打开。' : { full: '翻开档案先亮一招，停下来不划的时候卡片轮流放小招；点一下档案顶上的海报，就放下一招。', calm: '特效都在，但不会自己放：手指碰到哪张，哪张才动。', off: '卡片都素着，只留按钮和翻页的动效。' }[fxLevel]}{fxLevel !== 'off' && ' 单独一张想换，去它的档案里点「换特效」。'}</p>
      </div>
      {onGpu() && fxLevel !== 'off' && motion !== 'off' && (
        <div className="dsec" id="miFine">
          <h4>放招画质</h4>
          <div className="seg" role="radiogroup" aria-label="放招画质">
            {([['hd', '高清'], ['swift', '流畅']] as const).map(([v, t]) => <button key={v} role="radio" aria-checked={fine === v} className={fine === v ? 'on' : ''} onClick={() => { setFine(v); setWish(v); }}>{t}</button>)}
          </div>
          <p className="muted small">{fine === 'hd' ? '先保清楚：字和刀口都按手机屏的细度画。真带不动，才一点点放粗。' : '先保顺滑：奔着每秒六十帧去，画面会软一点。'}{sharp && ` 上一招画了 ${Math.round(innerWidth * sharp[0])} × ${Math.round(innerHeight * sharp[0])} 个点，每秒 ${sharp[1]} 帧。`}</p>
        </div>
      )}
      {canBuzz() && (
        <div className="dsec" id="miHaptic">
          <h4>震动</h4>
          <div className="seg" role="radiogroup" aria-label="震动反馈">
            <button role="radio" aria-checked={shake} className={shake ? 'on' : ''} onClick={() => { setShake(true); setBuzz(true); }}>开</button>
            <button role="radio" aria-checked={!shake} className={shake ? '' : 'on'} onClick={() => { setShake(false); setBuzz(false); }}>关</button>
          </div>
          <p className="muted small">翻卡、拖动、换封面、同步完成时，手上轻轻一下。</p>
        </div>
      )}
      <PackShelf />
      <div className="dsec">
        <h4>版本</h4>
        <div className="facetgrid">
          <div className="facet"><b>界面</b><span>{APP_VERSION}</span></div>
          <div className="facet"><b>外壳</b><span>{s?.version || '浏览器'}</span></div>
          <div className="facet"><b>数据</b><span>{revisionOf(archive) ?? '—'}</span></div>
        </div>
        {s && (
          <div className="row">
            {s.checkNow && <button onClick={() => s.checkNow?.()}>检查界面更新</button>}
            {s.checkApk && <button onClick={() => s.checkApk?.()}>检查安装包更新</button>}
          </div>
        )}
      </div>
      {s?.setChannel && (
        <div className="dsec" id="miChannel">
          <h4>界面版本</h4>
          <p className="muted small">
            {s.channel === 'beta'
              ? '你在用新界面测试版。哪里不顺手，随时切回旧界面，资料和登录都不受影响。'
              : '你在用正式版界面。'}
          </p>
          <button onClick={() => s.setChannel?.(s.channel === 'beta' ? 'stable' : 'beta')}>{s.channel === 'beta' ? '切回旧界面' : '试用新界面测试版'}</button>
        </div>
      )}
      <div className="dsec">
        <details className="fold" id="miCredits">
          <summary><span>用到的开源作品</span></summary>
          <div className="fold-body small muted">
            <p>动效和画面用到了 React、Motion、anime.js、Konva、two.js、Zustand，都是 MIT 许可；骨架屏的流光参考了 affectUI（MIT）。水面和兵器照见的影棚、天空来自 Poly Haven（CC0）。</p>
            <p>藤蔓的真叶子取自 glTF 示例模型 ScatterPlant（© 2024 Darmstadt Graphics Group GmbH，作者 Eric Chadwick，CC BY 4.0，抠图、去色、改过叶形）和 Poly Haven 的 shrub_sorrel_01（CC0）。</p>
            <p>星座的亮星和连线整理自 d3-celestial（BSD-3-Clause），许可原文：</p>
            <p lang="en" className="license">{CELESTIAL}</p>
          </div>
        </details>
      </div>
      <div className="dsec">
        <h4>账号</h4>
        <p className="muted small">{session?.user.email || ''}</p>
        <button className="danger" onClick={() => { onClose(); logout(); }}>退出登录</button>
      </div>
    </Dialog>
  );
}
