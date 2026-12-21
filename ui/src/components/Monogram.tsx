import { monogram } from '../lib/derive';

/** 名字首字做成的小徽章；颜色由编号算出来，同一个人永远同一个颜色 */
export function hueOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

export function Monogram({ text, seed, size = 'm' }: { text: string; seed?: string; size?: 's' | 'm' | 'l' }) {
  return <span className={'mono mono-' + size} style={{ ['--hue' as string]: hueOf(seed || text) }} aria-hidden="true">{monogram(text)}</span>;
}
