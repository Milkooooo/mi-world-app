// 星球表面：一共就六种纹理，第一次要用时在空闲时间里算好，之后所有星球共用，颜色由卡片自己上。
// 纹理左右是接得上的（在圆柱面上取噪声），所以星球可以一直转下去。
import { useSyncExternalStore } from 'react';
import { isBusy } from '../motion/busy';

export type Skin = 'sun' | 'rock' | 'land' | 'gas' | 'ice' | 'dust';
const W = 192, H = 96;

/** 三维值噪声：给定一点，返回 0…1 的平滑随机数 */
function noise3(seed: number) {
  const h = (x: number, y: number, z: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const s = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const at = (x: number, y: number, z: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), w = s(z - Z);
    return mix(mix(mix(h(X, Y, Z), h(X + 1, Y, Z), u), mix(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), mix(mix(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), mix(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
  };
  return (x: number, y: number, z: number, oct = 4) => { let v = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < oct; i++) { v += at(x * f, y * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; } return v / t; };
}
const cut = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** 每一种：给出这一点该多亮（1 白、0 黑、0.5 不动）；最后按“离 0.5 多远”变成半透明的白或黑，叠在底色上 */
const SKINS: Record<Skin, (n: ReturnType<typeof noise3>, x: number, y: number, z: number, lat: number) => number> = {
  sun: (n, x, y, z) => { const a = n(x * 1.7, y * 1.7, z * 1.7, 3) * 3.4, b = n(x * 2.3 + a, y * 2.3 + a, z * 2.3 - a, 4), c = 1 - Math.abs(n(x * 3 - a, y * 3 + a, z * 3 + a, 3) - 0.5) * 7; return 0.4 + cut(b, 0.34, 0.68) * 0.3 + Math.max(0, c) * 0.22; },
  rock: (n, x, y, z) => { const a = n(x * 2.4, y * 2.4, z * 2.4, 5), c = Math.abs(n(x * 4.5 + 9, y * 4.5, z * 4.5, 2) - 0.5); return 0.2 + a * 0.62 - (c < 0.035 ? 0.24 : 0); },
  land: (n, x, y, z, lat) => { const a = n(x * 1.9, y * 1.9, z * 1.9, 5), sea = cut(a, 0.5, 0.54), cloud = cut(n(x * 2.6 + 20, y * 5, z * 2.6, 4), 0.58, 0.72); return Math.max(0.36 + sea * 0.26 + (a - 0.5) * 0.3, cloud * 0.95, Math.abs(lat) > 0.82 ? 0.9 : 0); },
  gas: (n, x, y, z, lat) => { const warp = n(x * 1.6, y * 2.2, z * 1.6, 4) - 0.5, b = Math.sin((lat * 6.2 + warp * 2.4) * Math.PI); return 0.5 + b * 0.24 + (n(x * 5, y * 14, z * 5, 3) - 0.5) * 0.3; },
  ice: (n, x, y, z) => { const a = Math.abs(n(x * 2.6, y * 2.6, z * 2.6, 4) - 0.5), b = Math.abs(n(x * 5.5 + 5, y * 5.5, z * 5.5, 3) - 0.5); return 0.56 + (n(x * 2, y * 2, z * 2, 3) - 0.5) * 0.4 + (a < 0.03 ? 0.34 : b < 0.018 ? 0.2 : 0); },
  dust: (n, x, y, z) => 0.24 + n(x * 2.2, y * 3.4, z * 2.2, 5) * 0.5,
};

/** 一行一行地算，这一段空闲时间用完就先停下；算完返回图片 */
function* paint(skin: Skin): Generator<void, string> {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, im = c.createImageData(W, H), n = noise3(skin.length * 97 + skin.charCodeAt(0)), f = SKINS[skin];
  for (let j = 0, k = 0; j < H; j++) {
    const lat = (j + 0.5) / H * 2 - 1, r = Math.sqrt(1 - lat * lat * 0.72);
    for (let i = 0; i < W; i++, k += 4) {
      const a = (i / W) * Math.PI * 2, v = f(n, Math.cos(a) * r, lat, Math.sin(a) * r, lat), d = Math.max(-0.5, Math.min(0.5, v - 0.5));
      const w = d > 0 ? 255 : 0;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = w;
      im.data[k + 3] = Math.abs(d) * 2 * (d > 0 ? 215 : 190);
    }
    yield;
  }
  c.putImageData(im, 0, 0);
  return cv.toDataURL('image/png');
}

const made = new Map<Skin, string>(), want = new Set<Skin>(), subs = new Set<() => void>();
let busy = false;
let sheet: HTMLStyleElement | null = null;
let job: { skin: Skin; run: Generator<void, string> } | null = null;
const later = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => f(), { timeout: 300 }) : setTimeout(f, 24));
function next() {
  const skin = job?.skin || [...want][0];
  if (!skin) { busy = false; return; }
  if (isBusy()) { setTimeout(next, 120); return; } // 正在切页、滚动：让一让
  want.delete(skin);
  let url: string | undefined;
  try {
    job ||= { skin, run: paint(skin) };
    const t = performance.now();
    while (url === undefined && performance.now() - t < 7) { const r = job.run.next(); if (r.done) url = r.value; }
  } catch { url = ''; }
  if (url !== undefined) {
    job = null;
    made.set(skin, url);
    // 写成一条样式规则，只有星球会受影响；要是挂在最外层当变量，整页都得重算一遍样式
    if (url) { if (!sheet) { sheet = document.createElement('style'); sheet.dataset.skins = ''; document.head.append(sheet); } sheet.sheet?.insertRule(`.planet.${skin} .pl-strip { background-image: url(${url}); }`); sheet.dataset.skins += skin + ' '; }
    for (const f of subs) f();
  }
  later(next);
}
/** 打开 App 后闲下来就先把六种都备好，第一次进世界页时不用现算 */
export function warmSkins() {
  for (const k of Object.keys(SKINS) as Skin[]) if (!made.has(k)) want.add(k);
  if (!busy) { busy = true; later(next); }
}
/** 要用这种纹理：没算过就排队；算好之前先显示纯色球 */
export function useSkin(skin: Skin): boolean {
  const ok = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => made.has(skin));
  if (!ok && !want.has(skin)) { want.add(skin); if (!busy) { busy = true; later(next); } }
  return ok;
}
