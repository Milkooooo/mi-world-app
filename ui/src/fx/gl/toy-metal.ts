// 金的余韵：页面露出底下的源码。空的地方下着代码雨，框边上跑着数据；手指抹过的字变回源码，过一会儿自己编译回来。
// 总有一块框没编译完：点它，或者把那滴液态金属拖过去——它会变成钥匙把框打开——就从上往下编译好；写不完的，过一会儿又冒出下一块。
// 液态金属点一下变一样：齿轮、钥匙、棒棒糖。框角上的螺丝点了会转。
import { back, hump, io, out, seg } from '../kit';
import { clamp, turn, type Line, type V3 } from './scene';
import type { Part } from './lab';
import type { Box } from './page';
import { border } from './toy-grass';
import { gapTo, len, props, spring, type Hot, type Prop, type Toy, type World } from './stay';

type Pt = [number, number];
type Wire = { P: Pt[]; L: number; /** 亮一下 */ hot: number };
type Pack = { w: number; s: number; v: number; z: number };
type Screw = { id: number; i: number; x: number; y: number; a: number; to: number; /** 冒出来多少 */ up: number };
const FORMS = ['hg-drop', 'hg-gear', 'hg-key', 'hg-lolly'] as const, BLOB = 1;
const total = (P: Pt[]) => P.reduce((m, p, i) => (i ? m + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
const upto = (P: Pt[], s: number): Pt => { for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (s <= l || i === P.length - 1) { const k = clamp(l ? s / l : 0); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } s -= l; } return P[0]; };
const part = (P: Pt[], a: number, b: number): Pt[] => Array.from({ length: 7 }, (_, i) => upto(P, a + ((b - a) * i) / 6));

export function metalToy(): Toy {
  let W: Wire[] = [], K: Pack[] = [], N: Screw[] = [], L: Prop[] = [], raw: Prop | null = null, rawAt = 0, scan = -1, next = 0, seen: number[] = [], pops: { x: number; y: number; t: number; k: number }[] = [];
  const B = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, form: 0, was: 0, m: 1, sq: 0, sv: 0, spin: 0, sp: 0, idle: 0, up: 0 }; let tail: Pt[] = [], candy = -1, shy = 0, loose = -1, dropped = -1; const done = new Set<number>();
  const morph = (w: World, f: number) => { if (B.m < 0.5 || f === B.form) return; B.was = B.form; B.form = f; B.m = 0; B.sv += 9; w.buzz('tap'); };
  /** 给它找个待着的地方：哪块框的上沿 */
  const perch = (w: World, x: number, y: number) => { let d = 1e9; B.px = w.w - 34; B.py = w.h * 0.62; for (const { q } of L) { const cx = clamp(x, q[0] + 24, q[0] + q[2] - 24), cy = q[1] - 11, e = Math.hypot(cx - x, (cy - y) * 1.2); if (cy > 20 && cy < w.h - 40 && e < d && w.clear(cx, cy, 6)) { d = e; B.px = cx; B.py = cy; } } if (d > 190) { B.px = clamp(x, 24, w.w - 24); B.py = clamp(y, 40, w.h - 40); } };
  const choose = (w: World) => { const F = L.filter(({ q }) => w.clear(q[0] + q[2] / 2, q[1] + q[3] / 2)), C = F.filter((p) => !seen.includes(p.i)), q = w.pick(C.length ? C : F); if (!q) return; if (!C.length) seen = []; seen.push(q.i); raw = q; rawAt = 0; scan = -1; };
  const compile = (w: World) => { if (!raw || scan >= 0 || rawAt < 0.3) return; scan = 0; w.buzz('thud'); w.act({ i: raw.i, how: 'hop', v: 0.5 }); };
  return {
    fresh(w) {
      L = props(w, 84, 34, 9); W = []; K = []; N = []; pops = []; seen = []; raw = null; scan = -1; next = w.strong ? 0.7 : 1.3; tail = []; candy = loose = -1; done.clear();
      // 线路：从页面边上拐一个斜角接到框上，再绕框一圈
      L.slice(0, w.strong ? 7 : 5).forEach(({ q }, i) => {
        const right = q[0] + q[2] / 2 > w.w / 2, e = right ? 1 : -1, gx = right ? w.w - (q[0] + q[2]) : q[0], ax = right ? w.w + 4 : -4, bx = right ? q[0] + q[2] : q[0], y1 = q[1] + Math.min(26, q[3] * 0.5), y0 = y1 - 46 - w.rnd(40), c = Math.min(9, gx * 0.6), per = 2 * (q[2] + q[3]);
        const lead: Pt[] = [[ax, y0], [bx + e * c, y0], [bx + e * c, y1 - c], [bx, y1]], ring = border(q, right ? q[2] + 6 : per - Math.min(26, q[3] * 0.5) - q[4] * 1.8, right ? per : -per, 0.5, 13); W.push({ P: gx > 6 ? [...lead, ...ring] : ring, L: 0, hot: 0 }); W[i].L = total(W[i].P);
      });
      W.forEach((_, i) => { for (let j = 0; j < (w.strong ? 3 : 2); j++) K.push({ w: i, s: w.rnd(W[i].L), v: w.rnd(90, 210), z: w.rnd(18, 46) }); });
      // 螺丝：拧在大框的角上
      for (const { i, q } of L.filter((p) => p.q[3] > 60 && p.q[2] > 90).slice(0, 4)) for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = q[0] + (sx ? q[2] - 8 : 8), y = q[1] + (sy ? q[3] - 8 : 8); if (!w.inky(x, y, 5) && y < w.h - 8) N.push({ id: 100 + N.length, i, x, y, a: w.rnd(3), to: 0, up: 0 }); } for (const s of N) s.to = s.a;
      const at = L.find(({ q }) => q[1] > w.h * 0.3) || L[0]; Object.assign(B, { x: w.w * 0.7, y: w.h * 0.3, vx: 0, vy: 0, form: 0, was: 0, m: 1, sq: 0, sv: 0, up: 0, idle: 0 }); perch(w, at ? at.q[0] + at.q[2] * 0.66 : w.w * 0.7, at ? at.q[1] : w.h * 0.4); B.x = B.px; B.y = B.py - 90;
    },
    step(w) {
      const { dt } = w; for (const [ax, ay, bx, by] of w.segs) if (w.grab !== BLOB) w.wipe(ax, ay, bx, by, 27, 700); w.heal(w.hand.on ? 26 : 74);
      // 数据：沿着线跑；手指碰到哪条线，哪条线就挤出一串来
      for (const k of K) k.s += k.v * dt * (1 + W[k.w].hot * 2.4); K = K.filter((k) => k.s - k.z < W[k.w].L || (k.v < 260 && ((k.s = -w.rnd(80)), true)));
      W.forEach((q, i) => { q.hot = Math.max(0, q.hot - dt * 1.4); if (!w.hand.on || w.grab >= 0 || q.hot > 0.5) return; for (let j = 1; j < q.P.length; j++) { const [a, b] = [q.P[j - 1], q.P[j]]; if (gapTo(w.hand.x, w.hand.y, a[0], a[1], b[0], b[1]) < 13) { q.hot = 1; const s = total(q.P.slice(0, j + 1)); for (const o of [0, 26, 60]) if (K.length < 40) K.push({ w: i, s: s - o, v: 420, z: 22 }); w.buzz('tick'); break; } } });
      // 没编译的那块
      if (raw) { rawAt += dt; if (scan >= 0) { scan += dt / 1.05; if (scan >= 1) { const q = raw.q; pops.push({ x: q[0] + q[2] / 2, y: q[1] + q[3] / 2, t: 0, k: 1 }); w.act({ i: raw.i, how: 'hop', v: 0.8 }); w.buzz('done'); raw = null; scan = -1; next = 6 + w.rnd(5); } } } else if ((next -= dt) < 0 && w.age > 0.6) choose(w);
      /* 老没人理：自己慢慢编译好，别一直挡着字 */ if (raw && scan < 0 && rawAt > 11) { compile(w); w.hum = null; }
      if (raw && scan < 0) for (const [x, y] of w.taps) { const q = raw.q; if (x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3] && !N.some((s) => Math.hypot(s.x - x, s.y - y) < 18)) compile(w); }
      // 那滴金属
      const held = w.grab === BLOB, H = w.hand; B.up = Math.min(1, B.up + dt * 2.4); B.idle += dt; B.m = Math.min(1, B.m + dt / 0.55); B.sp += (B.form === 1 ? 1.4 : 0) * dt; [B.sq, B.sv] = spring(B.sq, B.sv, 0, 190, 9, dt);
      if (held) { const ox = B.x, oy = B.y; B.x += (H.x - B.x) * Math.min(1, dt * 20); B.y += (H.y - 26 - B.y) * Math.min(1, dt * 20); B.vx = (B.x - ox) / dt; B.vy = (B.y - oy) / dt; B.idle = 0; if (raw && scan < 0 && rawAt > 0.3) { const q = raw.q; if (B.x > q[0] - 14 && B.x < q[0] + q[2] + 14 && B.y > q[1] - 14 && B.y < q[1] + q[3] + 14) { if (B.form !== 2) morph(w, 2); else if (B.m > 0.85) { compile(w); B.spin = 1; } } } for (const s of N) if (Math.hypot(s.x - B.x, s.y - B.y) < 24 && Math.abs(s.to - s.a) < 0.3) { s.to = s.a + Math.PI * 4; if (B.form !== 1) morph(w, 1); w.buzz('tick'); } }
      else { [B.x, B.vx] = spring(B.x, B.vx, B.px, 90, 11, dt); [B.y, B.vy] = spring(B.y, B.vy, B.py, 120, 12, dt); if (Math.abs(w.rolled) > 0) B.sv += clamp(w.gust / 900, -2, 2) * dt * 20; }
      if (w.let === BLOB) { if (H.far < 12) { morph(w, (B.form + 1) % 4); if (B.form === 3 && !shy) { candy = 0; shy = 9; w.egg('one'); } } else { perch(w, B.x, B.y); B.sv += 7; w.buzz('tick'); } B.idle = 0; }
      if (B.idle > 7 && B.up >= 1) { B.idle = 0; morph(w, (B.form + 1 + Math.floor(w.rnd(2.99))) % 4); w.hum = null; } B.spin = Math.max(0, B.spin - dt * 1.1);
      if (!tail.length) tail = [[B.x, B.y], [B.x, B.y], [B.x, B.y]]; tail.forEach((q, i) => { const t = i ? tail[i - 1] : [B.x, B.y], k = Math.min(1, dt * (13 - i * 2.4)); q[0] += (t[0] - q[0]) * k; q[1] += (t[1] - q[1]) * k; });
      shy = Math.max(0, shy - dt); if (candy >= 0 && (candy += dt) > 2.6) candy = -1;
      // 同一块框上的螺丝全拧过一遍：框就剩一个角挂着，晃两下，自己又装回去
      if (loose < 0) { const i = [...new Set(N.map((s) => s.i))].find((q) => { const S = N.filter((s) => s.i === q); return S.length > 2 && S.every((s) => done.has(s.id)); }); if (i !== undefined) { loose = 0; dropped = i; done.clear(); w.egg('two'); w.act({ i, how: 'hang', v: 1 }); } } else if ((loose += dt) > 4.2) { for (const s of N) if (s.i === dropped) s.to = s.a - Math.PI * 4; w.buzz('thud'); loose = -1; }
      // 螺丝
      for (const [x, y] of w.taps) { const s = N.find((q) => Math.hypot(q.x - x, q.y - y) < 18); if (s) turnIt(w, s); }
      const s = N.find((q) => q.id === w.let); if (s && H.far < 12) turnIt(w, s); const g = N.find((q) => q.id === w.grab); if (g && w.segs.length) for (const [ax, ay, bx, by] of w.segs) { const d = Math.atan2(by - g.y, bx - g.x) - Math.atan2(ay - g.y, ax - g.x); g.to -= Math.atan2(Math.sin(d), Math.cos(d)); g.a = g.to; }
      for (const q of N) { const d = q.to - q.a; q.a += d * Math.min(1, dt * 7); q.up += ((Math.abs(d) > 0.05 ? 1 : 0) - q.up) * Math.min(1, dt * 8); if (Math.abs(d) > 0.02 && Math.abs(q.to - q.a) <= 0.02) w.buzz('tick'); }
      for (const q of pops) q.t += dt; pops = pops.filter((q) => q.t < 0.9);
    },
    draw(b, w) {
      b.A = [0.35, 0.62, 1]; b.B = [0.30, 0.72, 1]; b.W = [0.88, 0.97, 1]; b.key = [0.98, 0.99, 1.06]; b.edge = [0.56, 0.62, 0.9]; b.sun = [-0.55, 0.8, 0.7]; const on = seg(w.age, 0, 0.9), T = (p: Pt): V3 => b.on(p[0], p[1]);
      const q: Box = raw ? raw.q : [0, 0, 1, 1, 0], y = scan < 0 ? q[1] - 40 : q[1] - 20 + (q[3] + 40) * io(scan); b.sheet('code', [0.85 * on, 1, 1 + clamp(Math.abs(w.gust) / 700) * 2.5, 0], [q[0], q[1], q[2], q[3]], [raw ? out(seg(rawAt, 0, 0.45)) : 0, y, q[4], 0]);
      const web: Line[] = W.flatMap((k) => { const g = seg(w.age, 0.1, 1.1) * k.L; return [{ p: part2(k.P, g).map(T), k: 0.075 + 0.5 * k.hot, w: len(b, 1.3) }]; }), hot: Line[] = K.filter((k) => k.s > 0 && k.s < seg(w.age, 0.1, 1.1) * W[k.w].L + k.z).map((k) => ({ p: part(W[k.w].P, Math.max(0, k.s - k.z), Math.min(W[k.w].L, k.s)).map(T), k: 1.15 * on, w: len(b, 3.2), fade: (f: number) => f * f }));
      if (raw) { const f = seg(rawAt, 0, 0.5); for (const l of b.rim(q, scan < 0 ? null : [q[0] + q[2] / 2, q[1]], scan < 0 ? 1 : scan, 1)) web.push({ p: l, k: (scan < 0 ? 0.35 + 0.25 * Math.sin(b.t * 4) : 1.1) * f, w: len(b, 2.2) }); }
      b.web(web, { a: b.A, b: b.B, w: b.W, over: true }).web(hot, { a: b.B, b: b.W, w: [1, 1, 1], over: true });
      for (const k of K) if (k.s > 0 && k.s < W[k.w].L) { const [x, y0] = upto(W[k.w].P, k.s), c = b.on(x, y0, 0.02); b.glow(c[0], c[1], len(b, 9), 0.5 * on, b.B); }
      for (const p of pops) { const c = b.on(p.x, p.y, 0.1); b.bits({ n: 40, fixed: true, age: p.t, life: 0.9, at: c, dir: [0, 1, 0], cone: 3.14, v: [0.4, 1.9], drag: 3.4, size: [0.008, 0.02], br: 1.5 * p.k, spr: 'square', c: [[1, 1, 1], b.B, b.A], seed: p.x }); }
      // 螺丝和金属
      const S: Part[] = N.filter((s) => !(loose >= 0 && s.i === dropped && loose < 4)).map((s) => { const f = back(seg(w.age, 0.25 + (s.id % 7) * 0.06, 0.6 + (s.id % 7) * 0.06)); return { id: 'screw', at: b.on(s.x, s.y, 0.02 + 0.1 * s.up), size: len(b, 5.2 + 1.6 * s.up) * f, m: turn(-0.25 - 0.3 * s.up, 0.2 + 0.3 * s.up, s.a) }; }).filter((s) => s.size > 0.001); if (S.length) b.model(S, { shadow: [0.012, -0.02, 0.5] });
      const v = Math.hypot(B.vx, B.vy), a = Math.atan2(-B.vy, B.vx), st = Math.min(0.5, v / 1500), breathe = 1 + 0.03 * Math.sin(b.t * 2.6), R0 = len(b, 16) * back(B.up) * breathe, z = 0.16, at = b.on(B.x, B.y, z), M: Part[] = [], sq = clamp(B.sq, -0.45, 0.45);
      /* 往跑的方向拉长一点；站住的时候上下弹 */ const drop = (k: number, p: V3, s = st): Part => { const c = Math.cos(a), n = Math.sin(a), l = 1 + s + 0, d = 1 / Math.sqrt(l), sy = 1 + sq, sx = 1 / Math.sqrt(sy), m = new Float32Array([(c * c * l + n * n * d) * sx, c * n * (l - d) * sx, 0, c * n * (l - d) * sy, (n * n * l + c * c * d) * sy, 0, 0, 0, 1]); return { id: 'hg-drop', at: p, size: R0 * k, m }; };
      const shape = (f: number, k: number) => { if (k <= 0.01) return; if (f === 0) M.push(drop(0.92 * k, at)); else { const id = FORMS[f], sway = 0.45 * Math.sin(b.t * 1.1), m = f === 1 ? turn(-0.5, 0.45 + 0.3 * sway, B.sp) : f === 2 ? turn(0.1, 0.35 + sway + 6.3 * io(1 - B.spin) * +(B.spin > 0), -0.62) : turn(-0.1, 0.3 + sway, 0.36); M.push({ id, at, size: R0 * (f === 1 ? 1.2 : 1.75) * k * (f === 3 && candy >= 0 ? 1 + 1.3 * back(seg(candy, 0.3, 0.7)) * (1 - io(seg(candy, 1.9, 2.5))) : 1), m }); } };
      shape(B.was, B.m < 1 ? 1 - io(seg(B.m, 0, 0.38)) : 0); if (B.m < 1) M.push(drop(0.86 * hump(B.m, 0, 0.42, 0.92), at)); shape(B.form, B.m < 1 ? back(seg(B.m, 0.36, 1)) : 1);
      if (v > 40) tail.forEach((q, i) => { const d = Math.hypot(q[0] - B.x, q[1] - B.y); if (d > 6) M.push({ id: 'hg-drop', at: b.on(q[0], q[1], z - 0.02), size: R0 * [0.5, 0.34, 0.2][i] * clamp(d / 26) }); });
      b.model(M, { shadow: [0.03, -0.05, 0.55], spin: b.t * 0.12 + B.x * 0.004, halo: 0.12 }); if (candy > 0.3) { const f = candy - 0.3, PINK: V3 = [1, 0.42, 0.62], MINT: V3 = [0.42, 1, 0.82], LEM: V3 = [1, 0.86, 0.36]; b.star(at[0], at[1], len(b, 90), 1.7 * Math.exp(-f * 8)); for (const [j, c] of [PINK, MINT, LEM].entries()) b.bits({ n: 26, fixed: true, age: f, life: 2.2, at, dir: [0, 1, 0.2], cone: 2.4, v: [0.5, 2.6], drag: 1.6, grav: 1.9, size: [len(b, 4.4), len(b, 9)], spr: j === 1 ? 'square' : 'disc', solid: true, br: 1, spin: 6, c: [c, c, c], seed: 40 + j }); }
      if (B.form && B.m > 0.5) b.star(at[0] + R0 * 0.5, at[1] + R0 * 0.8, len(b, 13), 0.7 * hump((b.t * 0.45) % 1, 0, 0.08, 0.22));
    },
    hot: (w): Hot[] => [...(B.up > 0.5 ? [[BLOB, B.x, B.y, 23] as Hot] : []), ...N.filter((s) => w.clear(s.x, s.y, 2) && Math.hypot(s.x - B.x, s.y - B.y) > 32).slice(0, 10).map((s): Hot => [s.id, s.x, s.y, 14])],
    pace: (w) => (w.grab >= 0 || candy >= 0 || loose >= 0 || scan >= 0 || pops.length || B.m < 1 || w.age < 1.6 || Math.abs(B.vx) + Math.abs(B.vy) > 12 || (raw && rawAt < 0.6) || N.some((s) => s.up > 0.05) ? 2 : w.quiet < 18 ? 1 : 0),
  };
  function turnIt(w: World, s: Screw) { if (Math.abs(s.to - s.a) > 1 || loose >= 0) return; done.add(s.id); s.to = s.a + Math.PI * 4; w.buzz('tap'); w.act({ i: s.i, how: 'hop', v: 0.35 }); }
}
/** 线从头画到第 s 像素 */
function part2(P: Pt[], s: number): Pt[] { const O: Pt[] = [P[0]]; let d = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d + l >= s) { const k = l ? (s - d) / l : 0; O.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]); break; } d += l; O.push(P[i]); } return O; }
