// 星图用的小图片：光晕、星芒、星核、星云、文字。先画好一次存起来，之后每帧只是贴图，
// 不用每帧重算渐变和排字（手机上最费力的就是这两样）。
export type Sprite = { c: HTMLCanvasElement; w: number; h: number };

export const SANS = 'system-ui, -apple-system, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
export const SERIF = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif';

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!] as const;
};
const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;

const [, ruler] = typeof document === 'undefined' ? ([] as unknown as ReturnType<typeof canvas>) : canvas(4, 4);
const sizes = new Map<string, { w: number; h: number }>();
type TextStyle = { bold?: boolean; serif?: boolean };
const fontOf = (size: number, o: TextStyle) => `${o.bold ? 700 : 500} ${size}px ${o.serif ? SERIF : SANS}`;
/** 只量文字多大，不画；量过的记住 */
export function measure(t: string, size: number, o: TextStyle = {}) {
  const font = fontOf(size, o), key = font + t;
  let r = sizes.get(key);
  if (!r) { ruler.font = font; sizes.set(key, (r = { w: Math.ceil(ruler.measureText(t).width) + 6, h: Math.ceil(size * 1.4) + 4 })); }
  return r;
}

export function makeSprites(ratio: number) {
  const store = new Map<string, Sprite>();
  const once = (key: string, make: () => Sprite) => { let s = store.get(key); if (!s) store.set(key, (s = make())); return s; };

  /** 软光晕 */
  const glow = (h: number, s: number) => once(`g${h},${s}`, () => {
    const [c, x] = canvas(128, 128);
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, hsl(h, s, 78, 0.95)); g.addColorStop(0.16, hsl(h, s, 66, 0.5)); g.addColorStop(0.42, hsl(h, s, 58, 0.15)); g.addColorStop(1, hsl(h, s, 50, 0));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return { c, w: 128, h: 128 };
  });
  /** 十字星芒（只给关系最多的几颗和正史世界） */
  const spike = (h: number, s: number) => once(`s${h},${s}`, () => {
    const [c, x] = canvas(160, 160);
    x.translate(80, 80);
    for (const [turn, len, wide] of [[0, 78, 1.5], [Math.PI / 2, 78, 1.5], [Math.PI / 4, 34, 1], [-Math.PI / 4, 34, 1]]) {
      x.save(); x.rotate(turn);
      const g = x.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, hsl(h, s, 80, 0)); g.addColorStop(0.5, hsl(h, s, 94, 0.9)); g.addColorStop(1, hsl(h, s, 80, 0));
      x.fillStyle = g; x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -wide, len, 0); x.quadraticCurveTo(0, wide, -len, 0); x.fill();
      x.restore();
    }
    return { c, w: 160, h: 160 };
  });
  /** 星核：中间白、边缘带阵营颜色 */
  const core = (h: number, s: number) => once(`c${h},${s}`, () => {
    const [c, x] = canvas(64, 64);
    const g = x.createRadialGradient(28, 27, 0, 32, 32, 31);
    g.addColorStop(0, '#fff'); g.addColorStop(0.36, hsl(h, s, 92)); g.addColorStop(0.8, hsl(h, s, 72)); g.addColorStop(1, hsl(h, s, 62));
    x.fillStyle = g; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
    return { c, w: 64, h: 64 };
  });
  /** 一团星云：几坨错开的柔光叠在一起，每个阵营形状都不一样 */
  const nebula = (h: number, s: number, seed: number) => once(`n${h},${s},${seed}`, () => {
    const [c, x] = canvas(256, 256);
    let r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const t = rnd() * 6.28, d = i ? 18 + rnd() * 38 : 0, R = i ? 44 + rnd() * 44 : 118;
      const px = 128 + Math.cos(t) * d, py = 128 + Math.sin(t) * d, hue = h + (rnd() - 0.5) * 36;
      const rr = Math.min(R, 127 - d);
      const g = x.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, hsl(hue, s, 56, i ? 0.17 : 0.3)); g.addColorStop(0.55, hsl(hue, s, 48, i ? 0.07 : 0.15)); g.addColorStop(1, hsl(hue, s, 40, 0));
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    }
    return { c, w: 256, h: 256 };
  });
  /** 沿着线跑的光点；感情线跑的是小爱心 */
  const spark = (h: number, s: number, heart: boolean) => once(`p${h},${s},${heart}`, () => {
    const [c, x] = canvas(48, 48);
    const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, hsl(h, s, 80, heart ? 0.55 : 0.9)); g.addColorStop(0.3, hsl(h, s, 68, 0.35)); g.addColorStop(1, hsl(h, s, 60, 0));
    x.fillStyle = g; x.fillRect(0, 0, 48, 48);
    x.fillStyle = hsl(h, s, 92);
    x.beginPath();
    if (heart) { x.moveTo(24, 33); x.bezierCurveTo(9, 23, 14, 13, 20, 14.5); x.bezierCurveTo(22.4, 15, 24, 18.5, 24, 18.5); x.bezierCurveTo(24, 18.5, 25.6, 15, 28, 14.5); x.bezierCurveTo(34, 13, 39, 23, 24, 33); } else x.arc(24, 24, 4.6, 0, 7);
    x.fill();
    return { c, w: 48, h: 48 };
  });

  /** 文字：带一圈深色描边，压在线上也看得清 */
  const text = (t: string, size: number, color: string, o: TextStyle = {}) => once(`t${t}|${size}|${color}|${o.bold ? 1 : 0}${o.serif ? 1 : 0}`, () => {
    const font = fontOf(size, o), { w, h } = measure(t, size, o);
    const [c, x] = canvas(w * ratio, h * ratio);
    x.scale(ratio, ratio); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(17, 13, 30, .78)'; x.lineWidth = 3; x.strokeText(t, w / 2, h / 2);
    x.fillStyle = color; x.fillText(t, w / 2, h / 2);
    return { c, w, h };
  });
  /** 线中间的小标签：师徒 / 感情 ×3 */
  const pill = (t: string, h: number, s: number) => once(`l${t}|${h}`, () => {
    ruler.font = `600 10px ${SANS}`;
    const w = Math.ceil(ruler.measureText(t).width) + 13, hh = 17;
    const [c, x] = canvas(w * ratio, hh * ratio);
    x.scale(ratio, ratio); x.font = ruler.font; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.beginPath(); x.roundRect(0.5, 0.5, w - 1, hh - 1, 8);
    x.fillStyle = hsl(h, s * 0.55, 17, 0.94); x.fill(); x.strokeStyle = hsl(h, s, 66, 0.55); x.lineWidth = 1; x.stroke();
    x.fillStyle = hsl(h, s, 84); x.fillText(t, w / 2, hh / 2 + 0.5);
    return { c, w, h: hh };
  });
  return { glow, spike, core, nebula, spark, text, pill };
}
export type Sprites = ReturnType<typeof makeSprites>;
