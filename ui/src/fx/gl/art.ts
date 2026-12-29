// 提前算好的素材：火球、火苗、枪口焰、水花是一帧帧真的流体，手臂、爪子、冰、石头、叶子是雕好的立体件。
// 装包时拆成灰图并排放着（很小），用到了才拼回来送进显卡。怎么做出来的见 tools/bake。
import MAP from '../art/map.json';
import blaze from '../art/blaze.webp';
import boom from '../art/boom.webp';
import carve from '../art/carve.webp';
import crown from '../art/crown.webp';
import fire from '../art/fire.webp';
import grain from '../art/grain.webp';
import leaf from '../art/leaf.webp';
import muzzle from '../art/muzzle.webp';
import rime from '../art/rime.webp';
import sky from '../art/sky.webp';
import shop from '../art/shop.webp';
import slam from '../art/slam.webp';
import studio from '../art/studio.webp';
import swell from '../art/swell.webp';

/** blaze 是一长条连着烧的火，左右接得上 */
export type Reel = 'blaze' | 'boom' | 'fire' | 'muzzle' | 'slam' | 'crown';
/** 环境的光（studio 摄影棚、shop 压暗了地板的那间棚，给金属用、sky 多云的海边）和能无缝平铺的波纹（swell），见 tools/bake/water.py */
export type ArtId = Reel | 'carve' | 'grain' | 'leaf' | 'studio' | 'shop' | 'sky' | 'swell' | /** 整屏的霜花：先后、厚薄、冰里的裂隙，见 tools/bake/rime.py */ 'rime';
/** 要能一直铺下去的 */ export const LOOPS = new Set<ArtId>(['studio', 'shop', 'sky', 'swell']);
type Sheet = { n: number; cols: number; w: number; h: number; p: number; e?: number };
const URLS: Record<ArtId, string> = { blaze, boom, carve, crown, fire, grain, leaf, muzzle, rime, slam, studio, shop, sky, swell };
export const reel = (id: Reel) => MAP[id] as Sheet;
export type Piece = keyof (typeof MAP)['carve']['at'];
/** 这一件在大图上的哪儿：左、上、宽、高 */
export const pieceAt = (id: Piece) => MAP.carve.at[id] as [number, number, number, number];
export const CARVE: [number, number] = [MAP.carve.w, MAP.carve.h];
export const GRAIN: [number, number] = [MAP.grain.w, MAP.grain.h];

export type Pixels = { w: number; h: number; /** 前四层；只有一层的就一个数 */ px: Uint8Array<ArrayBuffer>; one: boolean; /** 第五层 */ more?: Uint8Array<ArrayBuffer> };
/** 解开一张：几层灰图竖着接在一起的，拼成一张四通道的 */
export async function unpack(id: ArtId): Promise<Pixels> {
  const u = URLS[id], s = u.startsWith('data:') ? atob(u.slice(u.indexOf(',') + 1)) : '', bytes = s ? Uint8Array.from(s, (c) => c.charCodeAt(0)) : new Uint8Array(await (await fetch(u)).arrayBuffer());
  const pic = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const n = id === 'grain' ? 1 : (MAP[id] as { p: number }).p, w = pic.width, h = pic.height / n, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true })!, one = n === 1, px = new Uint8Array(w * h * (one ? 1 : 4)); let more: Pixels['more'];
  for (let i = 0; i < n; i++) {
    g.globalCompositeOperation = 'copy'; g.drawImage(pic, 0, -i * h);
    const d = g.getImageData(0, 0, w, h).data;
    if (one) for (let j = 0, k = w * h; j < k; j++) px[j] = d[j * 4]; else if (i < 4) for (let j = 0, k = w * h * 4; j < k; j += 4) px[j + i] = d[j]; else { more = new Uint8Array(w * h); for (let j = 0, k = w * h; j < k; j++) more[j] = d[j * 4]; }
  }
  pic.close();
  return { w, h, px, one, more };
}
