// 动效强度：完整（星空背景 + 全部动画）/ 柔和（只留轻微过渡，省电）/ 关闭。
// 存在本机；系统开了「减少动画」时默认柔和。
export type MotionLevel = 'full' | 'soft' | 'off';
const KEY = 'mi_motion';
export const MOTION_LEVELS: { id: MotionLevel; label: string; note: string }[] = [
  { id: 'full', label: '完整', note: '星空背景、星图和全部动画' },
  { id: 'soft', label: '柔和', note: '只留轻微过渡，更省电' },
  { id: 'off', label: '关闭', note: '完全静止' },
];

const prefersReduced = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

export function loadMotion(): MotionLevel {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'full' || v === 'soft' || v === 'off') return v;
  } catch { /* ignore */ }
  return prefersReduced() ? 'soft' : 'full';
}

export function applyMotion(level: MotionLevel, save = true) {
  const root = document.documentElement;
  root.dataset.miMotion = level;
  if (save) try { localStorage.setItem(KEY, level); } catch { /* ignore */ }
}

/** 当前强度（给非 React 的动画代码直接读） */
export const motionLevel = (): MotionLevel => (document.documentElement.dataset.miMotion as MotionLevel) || 'full';
export const moving = () => motionLevel() === 'full';
