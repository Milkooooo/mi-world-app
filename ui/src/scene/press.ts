// 找印刷间印东西。开两个后台线程轮着来；这台手机开不了后台的话，就在前台一张一张慢慢印。
import { imprint, openPic, type Job, type Print } from './imprint';
import type { C2 } from './paint';
import Press from './press.worker?worker&inline';

export type { Job, Print };
type Room = { w: Worker; busy: number };
let rooms: Room[] | null = null, seq = 0;
const wait = new Map<number, { ok: (p: Print) => void; bad: (e: Error) => void; room: Room; job: Job }>();
const make = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })! as C2; };
let line: Promise<unknown> = Promise.resolve();
const byHand = (job: Job): Promise<Print> => { const p = line.then(async () => { const img = await openPic(job.pic); await new Promise((ok) => setTimeout(ok, 0)); return imprint(job, img, make); }); line = p.catch(() => null); return p; };

function open(): Room[] {
  if (rooms) return rooms;
  rooms = [];
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return rooms;
  try {
    for (let i = 0; i < 2; i++) {
      const room: Room = { w: new Press(), busy: 0 };
      room.w.onmessage = ({ data }: MessageEvent<{ id: number; p?: Print; err?: string }>) => {
        const x = wait.get(data.id);
        if (!x) return;
        wait.delete(data.id); room.busy--;
        if (data.p) x.ok(data.p); else byHand(x.job).then(x.ok, x.bad);
      };
      // 后台开不起来：手上的活都拿回前台做，以后也不找它了
      room.w.onerror = () => { rooms = []; for (const [id, x] of wait) { wait.delete(id); byHand(x.job).then(x.ok, x.bad); } };
      rooms.push(room);
    }
  } catch { rooms = []; }
  return rooms;
}
/** 提前把印刷间开好：第一次进纵览就不用等它 */
export const warmPress = () => { open(); };
export function press(job: Job): Promise<Print> {
  const all = open();
  if (!all.length) return byHand(job);
  const room = all.reduce((x, y) => (y.busy < x.busy ? y : x)), id = ++seq;
  return new Promise((ok, bad) => { room.busy++; wait.set(id, { ok, bad, room, job }); room.w.postMessage({ id, job }); });
}
/** 印好的 → 一张普通画布 */
export function toCanvas(p: Print): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = p.w; c.height = p.h;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.levels[0].buffer as ArrayBuffer), p.w, p.h), 0, 0);
  return c;
}

/** 印刷的排队：手上最多压着 max 件；want 每次说“下一件印什么”，没有就给 null；印好了先放进篮子，每帧只贴一会儿 */
export function printer<K>(max: number, want: () => { key: K; job: Job } | null, paste: (key: K, p: Print) => void) {
  const basket: [K, Print][] = [];
  let out = 0, off = false;
  return {
    /** 每帧叫一次；ms：最多贴多久 */
    turn(ms: number) {
      for (let x = out < max && !off ? want() : null; x; x = out < max ? want() : null) { const { key, job } = x; out++; press(job).then((p) => { out--; if (!off) basket.push([key, p]); }, () => { out--; }); }
      for (const t0 = performance.now(); basket.length && performance.now() - t0 < ms;) paste(...basket.shift()!);
    },
    idle: () => !out && !basket.length,
    drop() { off = true; basket.length = 0; },
  };
}
