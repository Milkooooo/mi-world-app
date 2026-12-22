// 把一张卡面、票根、书脊、书页画出来，变成能直接塞给显卡的像素。这个文件不碰界面，后台线程和主线程都能用。
import { face, page, PAGE, spine, SPINE, ticket, TICKET, type C2 } from './paint';

export type Job =
  | { kind: 'face'; w: number; h: number; o: Omit<Parameters<typeof face>[3], 'img'>; pic?: string | Blob; mips?: boolean }
  | { kind: 'ticket'; o: Parameters<typeof ticket>[1]; pic?: undefined; mips?: boolean }
  | { kind: 'spine'; title: string; ink: string; pic?: undefined; mips?: boolean }
  | { kind: 'page'; o: Parameters<typeof page>[1]; pic?: undefined; mips?: boolean };
/** levels[0] 是原大小，后面一张比一张小一半（要了 mips 才有） */
export type Print = { w: number; h: number; levels: Uint8Array[] };

const toBlob = (uri: string) => { const [head, data] = uri.split(','), s = atob(data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Blob([b], { type: head.slice(5, head.indexOf(';')) }); };
/** 解开图片。原图太大：只解到用得上的宽度 */
export async function openPic(pic?: string | Blob): Promise<ImageBitmap | null> {
  if (!pic) return null;
  try { return typeof pic === 'string' ? await createImageBitmap(toBlob(pic)) : await createImageBitmap(pic, { resizeWidth: 1240, resizeQuality: 'high' }); } catch { return null; }
}
function half(s: Uint8Array, w: number, h: number): Uint8Array {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), d = new Uint8Array(W * H * 4), dx = w > 1 ? 4 : 0, dy = h > 1 ? w * 4 : 0;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0, i = (h > 1 ? y * 2 : 0) * w * 4; x < W; x++, i += w > 1 ? 8 : 4, o += 4) for (let k = 0; k < 4; k++) d[o + k] = (s[i + k] + s[i + dx + k] + s[i + dy + k] + s[i + dx + dy + k] + 2) >> 2;
  return d;
}
const boards = new Map<string, C2>();
export function imprint(job: Job, img: ImageBitmap | null, make: (w: number, h: number) => C2): Print {
  const [w, h] = job.kind === 'face' ? [job.w, job.h] : job.kind === 'ticket' ? TICKET : job.kind === 'spine' ? SPINE : PAGE, key = w + 'x' + h;
  const c = boards.get(key) || make(w, h);
  boards.set(key, c);
  if (job.kind === 'face') face(c, w, h, { ...job.o, img }); else if (job.kind === 'ticket') ticket(c, job.o); else if (job.kind === 'spine') spine(c, job.title, job.ink); else page(c, job.o);
  const px = new Uint8Array(c.getImageData(0, 0, w, h).data.buffer);
  // 书脊只有字，周围是透的：按显卡要的样子先乘好
  if (job.kind === 'spine') for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]; if (a < 255) { px[i] = (px[i] * a) / 255; px[i + 1] = (px[i + 1] * a) / 255; px[i + 2] = (px[i + 2] * a) / 255; } }
  const levels: Uint8Array[] = [px];
  if (job.mips) for (let W = w, H = h; levels.length < 7 && (W > 1 || H > 1);) { levels.push(half(levels[levels.length - 1], W, H)); W = Math.max(1, W >> 1); H = Math.max(1, H >> 1); }
  img?.close();
  return { w, h, levels };
}
