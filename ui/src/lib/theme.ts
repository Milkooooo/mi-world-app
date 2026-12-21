// 阅读主题：云笺（浅）/ 星夜（深）。键名、颜色和旧界面一致，系统栏颜色由外壳根据 theme-color 自动跟随。
export type Theme = 'paper' | 'night';
const THEME_KEY = 'mi_theme_v12';
const SIZE_KEY = 'mi_reading_size';
export const THEME_COLOR: Record<Theme, string> = { paper: '#f5f2ed', night: '#171621' };
export const READING_SIZES = [
  { px: 16, label: '标准' },
  { px: 18, label: '舒展' },
  { px: 20, label: '大字' },
];

export function loadTheme(): Theme {
  try { return localStorage.getItem(THEME_KEY) === 'night' ? 'night' : 'paper'; } catch { return 'paper'; }
}
export function loadReadingSize(): number {
  try { const n = Number(localStorage.getItem(SIZE_KEY)); return READING_SIZES.some((s) => s.px === n) ? n : 16; } catch { return 16; }
}

export function applyTheme(theme: Theme, size: number) {
  const root = document.documentElement;
  root.dataset.miTheme = theme;
  root.style.setProperty('--reading-size', size + 'px');
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = THEME_COLOR[theme];
  try {
    localStorage.setItem(THEME_KEY, theme);
    localStorage.setItem(SIZE_KEY, String(size));
  } catch { /* ignore */ }
}
