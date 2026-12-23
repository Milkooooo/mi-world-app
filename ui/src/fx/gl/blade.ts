// 一剑划开屏幕：静一拍、落刀、顿一下，画面才沿着刀口裂开，缝里是另一片空间，最后哐地合上。
import { openAt, type Cut } from '../cut';
import { back, inn, io, out } from '../kit';
import { clamp, hump, seg, turn, type Scene, type V3 } from './scene';
import { boxes, heft, lift } from './boxes';
import { hero, mulM } from './stage';
import { armName, type Arm } from './wield';

/** 沿着刀口走 l（以半径为 1）、离开刀口 d，在台上是哪儿 */
const onLine = (b: Scene, c: Cut, l: number, d = 0, z = 0): V3 => { const X = (c.x * b.w - b.cx) / b.R, Y = (b.cy - c.y * b.h) / b.R, u = Math.cos(c.ang), v = Math.sin(c.ang); return [X + u * l - v * d, Y + v * l + u * d, z]; };
/** 刀口边上的小框站不稳，一块块滑进缝里，越掉越小；合上之前又被缝吐出来，落回原处。页面这时候是切成两半错开的，框也跟着各自那一半走 */
function torn(b: Scene, c: Cut, p: number, o: number) {
  const u = [Math.cos(c.ang), -Math.sin(c.ang)], n = [u[1], -u[0]], X = c.x * b.w, Y = c.y * b.h, R = b.R, off = (q: number[]) => { const m = [q[0] + q[2] / 2 - X, q[1] + q[3] / 2 - Y]; return m[0] * n[0] + m[1] * n[1]; };
  b.loose(lift(b, boxes(b, 20, 26, 12).filter((q) => heft(b, q) < 0.7 && Math.abs(off(q)) < b.h * 0.3), (q, i, m) => {
    const d = off(q), sd = d > 0 ? 1 : -1, r = (j: number) => b.r(i, 400 + j), t0 = c.at + 0.05 + 0.3 * (Math.abs(d) / b.h) + 0.03 * r(0), t1 = c.shut - 0.17 + 0.05 * r(1), z = inn(seg(p, t0, t0 + 0.13)) * (1 - out(seg(p, t1, t1 + 0.11))); if (p < t0 || p > t1 + 0.12 || z <= 0) return null;
    const g = c.gap * o * b.h, s = c.slide * o * b.h, sh: V3 = [(sd * (n[0] * g + u[0] * s)) / R, (-sd * (n[1] * g + u[1] * s)) / R, 0], a = (m[0] - X) * u[0] + (m[1] - Y) * u[1], to = [X + u[0] * a * 0.45 - m[0], Y + u[1] * a * 0.45 - m[1]], pop = 0.25 * hump(p, t1, t1 + 0.05, t1 + 0.12);
    return { e: 1, up: 0, base: sh, at: [sh[0] * (1 - z) + (to[0] / R) * z, sh[1] * (1 - z) - (to[1] / R) * z, -0.9 * z + pop], pit: clamp(z * 9), shade: 0, size: 1 - 0.86 * z, k: 1 - seg(z, 0.93, 1), rx: 1.6 * z * (r(2) - 0.5), ry: 1.6 * z * (r(3) - 0.5), rz: 2.6 * z * -sd, lit: 0.85 + 0.4 * z };
  }));
}
/** 彩蛋：页面另一头忽然开了个小虫洞，剑从那儿又捅出来两下 */
function wormhole(b: Scene, p: number) {
  const z = back(seg(p, 0.46, 0.53)) * (1 - inn(seg(p, 0.735, 0.785))), at = b.on(b.w * 0.74, b.h * 0.79); if (z <= 0.02) return; const e = Math.max(out(seg(p, 0.545, 0.565)) * (1 - io(seg(p, 0.605, 0.64))), out(seg(p, 0.655, 0.67)) * (1 - io(seg(p, 0.7, 0.735)))), jab = p > 0.65 ? 1 : 0;
  b.field('hole', { k: 1, x: [0.36 * z, -0.5, 0.27], at: [at[0], at[1]], g: 1.2, over: true }); b.post.waves.push([(b.cx + at[0] * b.R) / b.w, 1 - (b.cy - at[1] * b.R) / b.h, 0.1 * z, -0.03 * z]);
  b.bits({ n: 420, way: 'gather', at, life: 0.8, r: [0.3, 1.1], w: 2.4, drag: 2, size: [0.005, 0.018], long: 1.8, br: 1.6 * z, fin: 0.2, fout: 0.1, seed: 60 });
  if (e > 0.01) { const m = turn(0.62, 0, 0), Z = turn(0, 0, jab ? 0.95 : 0.4), M = mulM(Z, m), S = 1.15 * (0.08 + 0.92 * e), a: V3 = [at[0] + M[3] * S * 0.86, at[1] + M[4] * S * 0.86, M[5] * S * 0.86]; hero(b, null, 'sword', { size: S, m: M, at: a, halo: 0.35, em: 1.5, flash: 0.3 * (1 - e), ghosts: [1, 2, 3].map((i) => ({ m: mulM(turn(0, 0, -0.05 * i), M), at: a, k: 0.18 * (1 - i / 4) })) }); }
  for (const t0 of [0.55, 0.66]) { const s = (p - t0) * 3.6; if (s > 0) { b.wave(seg(s, 0, 0.4), 1.3, { at: [at[0], at[1]], w: 0.06, push: 0.04, k: 0.3 }).bits({ n: 260, way: 'burst', age: s, life: 0.7, at, dir: [-0.5, 0.8, 0.5], cone: 0.7, v: [0.6, 5], drag: 2.6, size: [0.005, 0.02], long: 1.8, br: 2.2, seed: t0 * 90 }); b.cx += Math.sin(s * 60) * Math.exp(-s * 11) * 0.03 * b.R; } }
}
export function slice(b: Scene, arm: Arm | undefined, c: Cut, p: number, ms: number) {
  const t = b.t, name = arm ? armName(arm) : 'arm/sword', P = b.post, L = Math.hypot(b.w, b.h) / b.R / 2, from = c.at - 0.032, run = seg(p, from, c.at), sec = ((p - c.at) * ms) / 1000, o = openAt(c, p), H = b.h / b.R, z0 = c.ang - Math.PI / 2, dark = c.gap > 0.05;
  // 落刀以前页面都还看得见，只是暗一截；周围的光一点点被抽走
  P.dim = Math.min(P.dim, 0.5 + 0.22 * seg(p, 0.12, from) - 0.3 * seg(p, c.at, c.at + 0.05) + 0.3 * seg(p, c.shut, c.end) * (1 - seg(p, c.end, 0.97)) - 0.3 * seg(p, 0.9, 1)); P.rays *= 0.4;
  if (p < from) {
    const show = seg(p, 0.05, 0.17), lift = io(seg(p, 0.17, from - 0.035)), still = seg(p, from - 0.04, from - 0.01), a = onLine(b, c, -L * 0.72, 0, 0.5), at: V3 = [a[0] * lift * 0.42, a[1] * lift * 0.3 + Math.sin(t * 1.6) * 0.03 * (1 - still), lift * 0.4], m = turn(0.1 * lift, 0.5 * (1 - lift) + Math.sin(t) * 0.08 * (1 - still), (z0 + 1.35) * lift - 0.25 * (1 - lift));
    b.bits({ n: 2600, way: 'form', thing: name, age: (p / 0.17) * 1.35, life: 1.35, r: [1.4, 3.2], w: 2.4, drag: 3, turb: 0.4, size: [0.007, 0.02], long: 1.2, m, at, fit: [1.3, 1.3, 0, 0], br: 1.4 * (1 - seg(p, 0.15, 0.2)), warm: 0.4, seed: 5 });
    if (show > 0) { const w = { m, at, dis: 1 - show, sweep: -1.2 + seg(p, 0.2, from) * 2.6 }; if (dark) hero(b, null, 'sword', { ...w, size: 1.5, halo: 0.3 + lift * 0.5, em: 0.8 + 0.9 * lift }); else b.prop(name, { ...w, size: 1.3, halo: 0.5 + lift * 0.9, rim: 0.9 + lift, em: 0.25 }); }
    b.bits({ n: 700, way: 'gather', life: 1.2, r: [1.6, 4], w: 1.2, drag: 2.4, size: [0.006, 0.02], long: 1.8, br: 1.6 * show * (1 - still), at }).glow(at[0], at[1], 1.6, 0.4 * show * (1 - still));
    P.light *= 1 - 0.5 * still;
    return;
  }
  // 剑锋扫过去：人眼只来得及看见一道弧和几个残影
  const head = -L * 1.15 + L * 2.3 * io(run), away = seg(p, c.at, c.at + 0.05);
  if (p < c.at + 0.05) {
    const pos = (l: number): V3 => onLine(b, c, l, -0.55, 0.75), m = turn(0.25, 0.3, z0 + 0.35);
    const w = { m, at: pos(head), k: 1 - away, flash: 0.3, ghosts: Array.from({ length: 5 }, (_, i) => ({ m: turn(0.25, 0.3, z0 + 0.35 + (i + 1) * 0.1), at: pos(head - (i + 1) * 0.16), k: 0.2 * (1 - i / 5) * (1 - away) })) }; if (dark) hero(b, null, 'sword', { ...w, size: 1.7, halo: 0.6, em: 1.8 }); else b.prop(name, { ...w, size: 1.5, halo: 1.2, rim: 1.6, em: 0.5 });
  }
  const line: V3[] = Array.from({ length: 24 }, (_, i) => onLine(b, c, -L * 1.2 + (head + L * 1.2) * (i / 23))), thin = Math.exp(-Math.max(0, sec) * 7);
  if (thin > 0.03 && head > -L) b.band(line, { wide: (f) => 0.02 + 0.2 * f * f * (0.25 + thin), mat: 0, k: 2.2 * thin, fade: (f) => 0.2 + f, over: true });
  b.cut = { x: c.x, y: c.y, ang: c.ang, gap: c.gap * o, slide: c.slide * o, run: (head * b.R) / b.h, hot: sec < 0 ? 0.5 : (0.55 + 0.9 * Math.exp(-sec * 5) + 0.5 * seg(p, c.shut, c.end)) * (1 - seg(p, c.end, c.end + 0.07)) };
  P.chroma += 0.01 * hump(p, from, c.at, c.at + 0.09);
  if (sec < 0) return;
  if (dark && b.plan) torn(b, c, p, o);
  const g = c.gap * o * H, f = 1 - seg(p, c.shut, c.end), pull = o * f;
  // 裂开的一瞬：碎屑从刀口两边崩出来，再慢慢被吸回缝里
  for (let i = 0; i < 16; i++) { const a = onLine(b, c, ((i + b.r(i, 9)) / 16 - 0.5) * L * 2.1, 0, 0.1), s = sec - 0.06 - b.r(i, 10) * 0.05; b.bits({ n: 46, way: 'burst', age: s, life: 0.8, at: a, dir: [-Math.sin(c.ang) * (i % 2 ? 1 : -1), Math.cos(c.ang) * (i % 2 ? 1 : -1), 0.2], cone: 0.75, v: [0.5, 5.2], drag: 3, size: [0.006, 0.02], long: 1.7, br: 2.1, seed: i }).bits({ n: 5, way: 'burst', age: s, life: 1.5, at: a, dir: [0, 0, 1], cone: 1, v: [0.4, 2.4], drag: 1.4, spr: 'shard', solid: true, size: [0.03, 0.1], spin: 6, flip: 5, br: 1.1, seed: i + 40 }); }
  for (let i = 0; i < 12; i++) { const e = (sec * (0.5 + b.r(i, 1) * 0.5) + b.r(i, 2)) % 1, m = i % 2 ? 1 : -1, a = onLine(b, c, (b.r(i, 3) - 0.5) * L * 1.9 + e * 0.25, m * (g + (1 - e) ** 1.5 * (0.5 + b.r(i, 4) * 1.2)), 0.4 * (1 - e)), k = hump(e, 0, 0.25, 1) * pull; if (k > 0.03) b.cube(a, (0.03 + b.r(i, 5) * 0.055) * (1 - e * 0.6), turn(t * 1.6 + i, t * 1.2 + i * 2, 0), { k, rim: 1.2, em: 0.1, tone: [0.5, 0.45, 0.7] }); }
  if (dark) {
    // 缝的那一头：一个小黑洞在转，把两边的光往里拽
    const a = onLine(b, c, 0), z = back(seg(p, c.at + 0.05, c.at + 0.2)) * (1 - inn(seg(p, c.shut - 0.02, c.end - 0.015)));
    if (z > 0.02) { b.field('hole', { k: 1, x: [0.62 * z, c.ang * 0.7 - 0.2, 0.27], at: [a[0], a[1]], g: 1.1, over: true }); P.waves.push([c.x, 1 - c.y, 0.17 * z, -0.035 * z]); }
    b.bits({ n: 1100 * pull, way: 'gather', at: a, life: 1.1, r: [1.4, 3.4], w: 2.8, drag: 2.2, size: [0.006, 0.024], long: 2.1, br: 1.8, fin: 0.2, fout: 0.1 });
    // 剑在缝里又闪了几下：看不见人，只看见刀光
    for (let i = 0; i < 4; i++) { const d = ((p - c.at - 0.13 - i * 0.055) * ms) / 1000; if (d < 0 || d > 0.4) continue; const e = out(clamp(d * 12)), an = c.ang + (i % 2 ? 1.1 : -0.8) + i * 0.3, w = 1.9, x = a[0] + (b.r(i, 7) - 0.5) * 1.2, y = a[1] + (b.r(i, 8) - 0.5) * 1.2; b.band([0, 0.25, 0.5, 0.75, 1].map((h): V3 => [x + Math.cos(an) * w * (h * e * 2 - 1), y + Math.sin(an) * w * (h * e * 2 - 1), 0.3]), { wide: (h) => 0.055 * Math.sin(Math.min(1, h + 0.02) * 3.1), mat: 0, k: 2 * Math.exp(-d * 8), over: true }); }
  }
  if (dark && b.combo >= 3) wormhole(b, p);
  // 合上：两半撞在一起，整条刀口炸一下
  const sl = ((p - c.end) * ms) / 1000;
  if (sl > 0) { for (let i = 0; i < 14; i++) b.bits({ n: 90, way: 'burst', age: sl - b.r(i, 11) * 0.03, life: 0.8, at: onLine(b, c, ((i + b.r(i, 12)) / 14 - 0.5) * L * 2.1), v: [0.4, 5.4], drag: 2.8, size: [0.006, 0.022], long: 1.8, br: 2.2, seed: 20 + i }); const a = onLine(b, c, 0); b.wave(seg(sl, 0, 0.45), 3.6, { at: [a[0], a[1]], w: 0.18, push: 0.1 }).band([-1, -0.5, 0, 0.5, 1].map((h) => onLine(b, c, h * L * 1.2)), { wide: () => 0.03 + 0.12 * Math.exp(-sl * 9), mat: 0, k: 2.4 * Math.exp(-sl * 6), over: true }); }
}
