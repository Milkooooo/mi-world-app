// 后台的印刷间：图片在这儿解开、画好，前台只管贴上去，画面就不会顿。
import { imprint, openPic, type Job } from './imprint';
import type { C2 } from './paint';

const me = self as unknown as { onmessage: (e: MessageEvent<{ id: number; job: Job }>) => void; postMessage(m: unknown, t?: Transferable[]): void };
const make = (w: number, h: number) => new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }) as unknown as C2;
let line: Promise<unknown> = Promise.resolve();
me.onmessage = ({ data: { id, job } }) => {
  const pic = openPic(job.pic); // 解图可以几张一起，画要一张一张来
  line = line.then(async () => {
    try { const p = imprint(job, await pic, make); me.postMessage({ id, p }, p.levels.map((x) => x.buffer)); }
    catch (e) { me.postMessage({ id, err: String(e) }); }
  });
};
