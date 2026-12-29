// 一剑划开屏幕：静一拍、落刀、顿一下，画面才沿着刀口裂开，缝里是另一片空间，最后哐地合上。
import { openAt, type Cut } from '../cut';
import { back, inn, io, out } from '../kit';
import { clamp, hump, seg, turn, type Scene, type V3 } from './scene';
import { boxes, heft, lift } from './boxes';
import { ease, pose, point, norm, ring, run as walk, rush, sail, swish, upon, type Key, type Pose } from './move';
import { hero, jolt, mulM } from './stage';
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
/** 黑剑的姿势：手握在哪儿、尖朝哪儿、转多少、多大。先立着，再往后一收、剑尖转过来指着人，然后横过镜头劈出去 */
function swing(b: Scene, c: Cut, L: number) {
  // 每一格写“手在哪儿、剑尖在哪儿”：剑尖凑到镜头跟前，近的那头就大
  const from = c.at - 0.032, at = (l: number, o: number, z: number) => onLine(b, c, l * L, o, z), key = (t: number, g: V3, q: V3, roll: number, e?: Key[2]): Key => [t, [...g, ...q, roll], e], K: Key[] = [
    key(0.05, [0.04, -0.95, -0.5], [0.12, 1.15, 0.45], 0.9), key(0.17, [0.02, -0.98, -0.1], [0.04, 1.28, 0.35], 0, 'out'), key(0.21, [0.02, -0.98, -0.1], [0.0, 1.28, 0.38], -0.1), key(from - 0.034, [0.34, -0.78, -1.0], at(-0.17, 0.12, 0.92), 0.3), key(from, [0.40, -0.84, -1.12], at(-0.24, 0.08, 0.86), 0.4),
    key(c.at - 0.010, at(0.06, -0.55, -0.85), at(0.0, 0.02, 1.02), 0.1, 'in'), key(c.at + 0.012, at(0.16, -0.62, -0.1), at(0.86, -0.02, 0.45), -0.2, 'out'), key(c.at + 0.06, at(0.18, -0.64, -0.1), at(0.90, -0.05, 0.42), -0.25)];
  return (p: number): Pose => { const v = walk(p, K), q: V3 = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], z = Math.hypot(...q) / 1.72, e = norm(q); return { at: [v[0] + e[0] * 0.72 * z, v[1] + e[1] * 0.72 * z, v[2] + e[2] * 0.72 * z], d: e, roll: v[6], size: z, m: point(e, v[6]) }; };
}
/** 缝里头忽然往外一刺：剑尖停在镜头跟前，嗡嗡地抖，再抽回去 */
function thrust(b: Scene, c: Cut, a: V3, p: number, ms: number) {
  const t0 = c.at + 0.30, t1 = c.shut - 0.05, sec = ((p - t0 - 0.012) * ms) / 1000; if (p < t0 || p > t1 || t1 - t0 < 0.08) return;
  const d = norm([-0.30, -0.46, 0.84]), F = (q: number): Pose => { const e = ease('out', seg(q, t0, t0 + 0.022)) * (1 - inn(seg(q, t1 - 0.03, t1))), l = -2.6 + 2.35 * e, w = 0.018 * ring(((q - t0 - 0.018) * ms) / 1000, 16, 6); return { at: [a[0] + d[0] * l + w, a[1] + d[1] * l + w * 0.6, d[2] * l - 0.02], d, roll: 0.35, size: 1.55, m: point(d, 0.35) }; }, n = F(p), tip = b.see(upon(n, n.size));
  b.model([{ id: 'sword', m: n.m, at: n.at, size: n.size }], { layer: 'over', floor: true, ...swish(b, F, p, 0.004, 1), halo: 0.2, em: 1.5, key: [1.5, 1.4, 1.7], edge: [1.1, 0.7, 1.5], flash: sec > 0 ? 0.35 * Math.exp(-sec * 9) : 0.1, k: 1 });
  if (sec > 0) { jolt(b, sec, 1.2, 12); b.star(tip[0], tip[1], 0.38, 1.8 * Math.exp(-sec * 14), [1, 0.94, 1]).wave(seg(sec, 0, 0.4), 2.6, { at: [tip[0], tip[1]], w: 0.06, push: 0.08, k: 0.2 }).bits({ n: 320, way: 'burst', age: sec, life: 0.7, at: a, dir: [d[0], d[1], 1], cone: 0.5, v: [1, 6.5], drag: 2, size: [0.005, 0.02], long: 2, br: 2.2, seed: 91 }); }
  rush(b, 0.9 * hump(p, t0, t0 + 0.02, t0 + 0.07), { at: a, v: 14, c: [0.8, 0.5, 1], r: [0.2, 2.2], n: 50 });
}
export function slice(b: Scene, arm: Arm | undefined, c: Cut, p: number, ms: number) {
  const t = b.t, name = arm ? armName(arm) : 'arm/sword', P = b.post, L = Math.hypot(b.w, b.h) / b.R / 2, from = c.at - 0.032, run = seg(p, from, c.at), sec = ((p - c.at) * ms) / 1000, o = openAt(c, p), H = b.h / b.R, z0 = c.ang - Math.PI / 2, dark = c.gap > 0.05; if (dark) b.look({ wide: 1.7 }); const F = dark ? swing(b, c, L) : null;
  // 落刀以前页面都还看得见，只是暗一截；周围的光一点点被抽走
  P.dim = Math.min(P.dim, 0.5 + 0.22 * seg(p, 0.12, from) - 0.3 * seg(p, c.at, c.at + 0.05) + 0.3 * seg(p, c.shut, c.end) * (1 - seg(p, c.end, 0.97)) - 0.3 * seg(p, 0.9, 1)); P.rays *= 0.4;
  if (p < from) {
    const show = seg(p, 0.05, 0.17), lift = io(seg(p, 0.17, from - 0.035)), still = seg(p, from - 0.04, from - 0.01), a = onLine(b, c, -L * 0.72, 0, 0.5), G = F?.(p), at: V3 = G ? G.at : [a[0] * lift * 0.42, a[1] * lift * 0.3 + Math.sin(t * 1.6) * 0.03 * (1 - still), lift * 0.4], m = G ? G.m : turn(0.1 * lift, 0.5 * (1 - lift) + Math.sin(t) * 0.08 * (1 - still), (z0 + 1.35) * lift - 0.25 * (1 - lift));
    b.bits({ n: 2600, way: 'form', thing: name, age: (p / 0.17) * 1.35, life: 1.35, r: [1.4, 3.2], w: 2.4, drag: 3, turb: 0.4, size: [0.007, 0.02], long: 1.2, m, at, fit: [1.3, 1.3, 0, 0], br: 1.4 * (1 - seg(p, 0.15, 0.2)), warm: 0.4, seed: 5 });
    if (show > 0) { const w = { m, at, dis: 1 - show, sweep: -1.2 + seg(p, 0.2, from) * 2.6 }; if (dark) hero(b, null, 'sword', { ...w, size: G!.size, ...swish(b, F!, p, 0.005, 1), halo: 0.3 + lift * 0.5, em: 0.8 + 0.9 * lift }); else b.prop(name, { ...w, size: 1.3, halo: 0.5 + lift * 0.9, rim: 0.9 + lift, em: 0.25 }); }
    b.bits({ n: 700, way: 'gather', life: 1.2, r: [1.6, 4], w: 1.2, drag: 2.4, size: [0.006, 0.02], long: 1.8, br: 1.6 * show * (1 - still), at }).glow(at[0], at[1], 1.6, 0.4 * show * (1 - still));
    P.light *= 1 - 0.5 * still;
    return;
  }
  // 剑锋扫过去：人眼只来得及看见一道弧和几个残影
  const head = -L * 1.15 + L * 2.3 * io(run), away = seg(p, c.at, c.at + 0.05);
  if (p < c.at + (dark ? 0.055 : 0.05)) {
    const pos = (l: number): V3 => onLine(b, c, l, -0.55, 0.75), m = turn(0.25, 0.3, z0 + 0.35);
    const w = { m, at: pos(head), k: 1 - away, flash: 0.3, ghosts: Array.from({ length: 5 }, (_, i) => ({ m: turn(0.25, 0.3, z0 + 0.35 + (i + 1) * 0.1), at: pos(head - (i + 1) * 0.16), k: 0.2 * (1 - i / 5) * (1 - away) })) }; if (F) { const n = F(p), T0 = from + 0.004, p1 = Math.min(p, c.at + 0.012), gone = seg(p, c.at + 0.022, c.at + 0.05); hero(b, null, 'sword', { m: n.m, at: n.at, size: n.size, ...swish(b, F, p, 0.0035, 1), k: 1 - gone, dis: gone, halo: 0.5, em: 1.8, flash: 0.35 }); if (p1 > T0) sail(b, (q) => { const o = F(Math.max(T0, p1 - 0.022) + (p1 - Math.max(T0, p1 - 0.022)) * q); return [upon(o, -0.1), upon(o, o.size)]; }, { k: 0.8 * (1 - gone), n: 48, seed: 2 }); rush(b, 0.8 * hump(p, from + 0.008, c.at, c.at + 0.04), { v: 14, c: [0.8, 0.5, 1] }); }
    else b.prop(name, { ...w, size: 1.5, halo: 1.2, rim: 1.6, em: 0.5 });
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
    // 缝的那一头：里头还有一道更深的口子，把两边的光往里拽
    const a = onLine(b, c, 0), z = back(seg(p, c.at + 0.05, c.at + 0.2)) * (1 - inn(seg(p, c.shut - 0.02, c.end - 0.015)));
    if (z > 0.02) { b.field('tear', { k: 1, x: [1.25 * z, 0.24 * z, -c.ang + 0.5], at: [a[0], a[1]], g: 1.1, over: true }); P.waves.push([c.x, 1 - c.y, 0.17 * z, -0.035 * z]); }
    b.bits({ n: 1100 * pull, way: 'gather', at: a, life: 1.1, r: [1.4, 3.4], w: 2.8, drag: 2.2, size: [0.006, 0.024], long: 2.1, br: 1.8, fin: 0.2, fout: 0.1 });
    // 剑在缝里又闪了几下：看不见人，只看见刀光
    for (let i = 0; i < 4; i++) { const d = ((p - c.at - 0.13 - i * 0.055) * ms) / 1000; if (d < 0 || d > 0.4) continue; const e = out(clamp(d * 12)), an = c.ang + (i % 2 ? 1.1 : -0.8) + i * 0.3, w = 1.9, x = a[0] + (b.r(i, 7) - 0.5) * 1.2, y = a[1] + (b.r(i, 8) - 0.5) * 1.2; b.band([0, 0.25, 0.5, 0.75, 1].map((h): V3 => [x + Math.cos(an) * w * (h * e * 2 - 1), y + Math.sin(an) * w * (h * e * 2 - 1), 0.3]), { wide: (h) => 0.055 * Math.sin(Math.min(1, h + 0.02) * 3.1), mat: 0, k: 2 * Math.exp(-d * 8), over: true }); }
  }
  if (dark) thrust(b, c, onLine(b, c, 0), p, ms);
  if (dark && b.combo >= 3) wormhole(b, p);
  // 合上：两半撞在一起，整条刀口炸一下
  const sl = ((p - c.end) * ms) / 1000;
  if (sl > 0) { for (let i = 0; i < 14; i++) b.bits({ n: 90, way: 'burst', age: sl - b.r(i, 11) * 0.03, life: 0.8, at: onLine(b, c, ((i + b.r(i, 12)) / 14 - 0.5) * L * 2.1), v: [0.4, 5.4], drag: 2.8, size: [0.006, 0.022], long: 1.8, br: 2.2, seed: 20 + i }); const a = onLine(b, c, 0); b.wave(seg(sl, 0, 0.45), 3.6, { at: [a[0], a[1]], w: 0.18, push: 0.1 }).band([-1, -0.5, 0, 0.5, 1].map((h) => onLine(b, c, h * L * 1.2)), { wide: () => 0.03 + 0.12 * Math.exp(-sl * 9), mat: 0, k: 2.4 * Math.exp(-sl * 6), over: true }); }
}

const SMALL: Key[] = [[0, [0.10, -0.5, -3.0, -0.14, 0.2, 0.95, 5, 1.0]], [0.18, [0.46, -0.86, 0.10, -0.48, 0.72, 0.50, 0.2, 1.02], 'out'], [0.36, [0.44, -0.82, 0.10, -0.45, 0.74, 0.50, 0.0, 1.02]], [0.52, [0.66, -0.62, -0.10, 0.42, 0.90, -0.05, -0.5, 1.08]], [0.60, [0.40, -0.62, 0.0, -0.36, 0.52, 0.76, 0.2, 1.08], 'in'], [0.65, [-0.10, -0.66, 0.05, -0.88, -0.02, 0.40, 0.4, 1.08], 'out'], [1, [-0.12, -0.74, 0.05, -0.90, -0.08, 0.32, 0.4, 1.08]]];
/** 短的一版：剑尖从很深的地方直冲到镜头跟前停住，往回一收，横着划开一道口子 */
export function flick(b: Scene, p: number) {
  const D = 1.9, hit = 0.61, s = (p - hit) * D, s0 = (p - 0.15) * D, f = 1 - seg(p, 0.82, 0.96), F = (q: number) => pose(q, SMALL), n = F(p), tip = upon(n, n.size), c = b.see(tip); b.look({ wide: 1.75, yaw: 0.10 - 0.2 * io(seg(p, 0.2, 0.6)) });
  b.bits({ n: 700, way: 'gather', life: 0.8, r: [0.8, 2.6], w: 2.2, drag: 2.2, size: [0.004, 0.016], long: 2, br: 1.7 * hump(p, 0.0, 0.2, 0.55) }).glow(0, 0, 1.4, 0.3 * f * seg(p, 0.05, 0.2));
  hero(b, null, 'sword', { size: n.size, m: n.m, at: n.at, ...swish(b, F, p, 0.010, 1), k: f, dis: seg(p, 0.82, 0.96), halo: 0.35, em: 1.5, key: [1.35, 1.25, 1.55], edge: [1, 0.65, 1.4], sweep: -1.2 + 2.6 * seg(p, 0.2, 0.5) }); rush(b, 0.8 * hump(p, 0.01, 0.10, 0.24) + 0.6 * hump(p, 0.55, hit, hit + 0.1), { v: 13, c: [0.8, 0.5, 1], r: [0.3, 2.2] });
  if (s0 > 0 && s0 < 0.6) b.star(c[0], c[1], 0.5, 1.9 * Math.exp(-s0 * 9), [1, 0.94, 1]).wave(seg(s0, 0, 0.4), 2.2, { at: [c[0], c[1]], w: 0.06, push: 0.06, k: 0.16 });
  if (p > 0.555) { const h = Math.min(p, 0.65), k = 1 - seg(p, 0.65, 0.80); if (k > 0) sail(b, (u) => { const o = F(0.55 + (h - 0.55) * u); return [upon(o, 0.1), upon(o, o.size)]; }, { k: 0.8 * k, n: 48, seed: 2 }); }
  // 划过去的地方留一道缝，过一会儿自己合上
  if (s > 0) { jolt(b, s, 0.7, 12); const g = out(clamp(s * 6)) * (1 - inn(seg(s, 0.28, 0.5))), L: V3[] = Array.from({ length: 20 }, (_, i) => { const u = i / 19; return [1.35 - 2.7 * u, 0.42 - 0.84 * u, 0.2]; }); b.band(L, { wide: (u) => 0.16 * g * Math.sin(u * Math.PI) ** 0.7, mat: 0, k: 1.9 * g, over: true, a: [0.62, 0.22, 1] }).band(L, { wide: (u) => 0.05 * g * Math.sin(u * Math.PI), mat: 0, k: 2.4 * g, over: true, w: [1, 1, 1] }).bits({ n: 420, age: s, life: 0.8, at: [0, 0, 0.2], box: [1.2, 0.35, 0.1], dir: [-0.5, 0.2, 0.7], v: [0.4, 4], drag: 2.4, size: [0.004, 0.017], long: 2, br: 2.2, seed: 12 }); }
}
