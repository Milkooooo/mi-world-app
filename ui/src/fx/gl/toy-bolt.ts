// 电的余韵：每块框都是一盏灯。手指走到哪儿，电丝就从指尖搭到旁边的框角上；从框上划过去，框就亮着不灭。
// 有一盏接触不良，一直在闪，点一下才好。全点亮了，整张页面通电，一圈电流跑到底——然后跳闸，一盏一盏灭掉，从头再来。
import { hump, io, out, seg } from '../kit';
import { creep, flash, path, snaps } from './arcs';
import { clamp, type Line, type V3 } from './scene';
import { len, props, type Prop, type Toy } from './stay';

type Lamp = Prop & { /** 亮着没有 */ on: boolean; k: number; /** 刚被点亮多久 */ t: number; bad: boolean; off: number };
export function boltToy(): Toy {
  let L: Lamp[] = [], full = -1, trip = -1, zap = 0, idle = 0, spark: { a: [number, number]; z: [number, number]; t: number; id: number }[] = [], n = 1;
  const corners = (q: Prop['q']): [number, number][] => [[q[0], q[1]], [q[0] + q[2], q[1]], [q[0] + q[2], q[1] + q[3]], [q[0], q[1] + q[3]]], near = (q: Prop['q'], x: number, y: number) => Math.hypot(Math.max(q[0] - x, 0, x - q[0] - q[2]), Math.max(q[1] - y, 0, y - q[1] - q[3]));
  return {
    fresh(w) { L = props(w, 34, 20, w.strong ? 18 : 14).map((p) => ({ ...p, on: false, k: 0, t: 9, bad: false, off: 0 })); const c = L.filter((l) => l.q[2] > 80); const b = w.pick(c.length ? c : L); if (b) b.bad = true; full = trip = -1; spark = []; idle = 0.4; if (w.strong) L.forEach((l, i) => { if (i % 3 === 0 && !l.bad) { l.on = true; l.k = 1; } }); },
    step(w) {
      const { dt, hand: H } = w; zap = Math.max(0, zap - dt); const live = full < 0 && trip < 0;
      if (live) for (const l of L) { if (l.on || l.bad) continue; if (w.segs.some(([ax, ay, bx, by]) => near(l.q, bx, by) <= 0 || near(l.q, (ax + bx) / 2, (ay + by) / 2) <= 0)) { l.on = true; l.t = 0; w.buzz('tick'); } }
      if (live) for (const [x, y] of w.taps) { const l = L.filter((q) => near(q.q, x, y) < 6).sort((a, c) => a.q[2] * a.q[3] - c.q[2] * c.q[3])[0]; if (l) { if (l.bad) { l.bad = false; l.on = true; l.t = 0; w.buzz('thud'); w.act({ i: l.i, how: 'hop', v: 0.6 }); } else { l.on = !l.on; l.t = 0; w.buzz('tap'); } const o = L.filter((q) => q !== l).sort((a, c) => near(a.q, x, y) - near(c.q, x, y)).slice(0, 3); for (const q of o) { const c = corners(q.q).sort((a, d) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(d[0] - x, d[1] - y))[0]; spark.push({ a: [x, y], z: c, t: 0, id: n++ }); } } }
      for (const l of L) { l.t += dt; const want = l.on ? 1 : l.bad ? (Math.sin(w.t * 31) + Math.sin(w.t * 17.3) > 0.7 ? 0.75 : 0.05) : 0; l.k += (want - l.k) * Math.min(1, dt * (l.bad ? 40 : 9)); }
      if (live && L.length > 2 && L.every((l) => l.on)) { full = 0; w.buzz('done'); } if (full >= 0) { full += dt; if (full > 1.9) { full = -1; trip = 0; L.forEach((l, i) => (l.off = 0.12 * i + w.rnd(0.1))); w.buzz('thud'); } }
      if (trip >= 0) { trip += dt; for (const l of L) if (l.on && trip > l.off) { l.on = false; w.buzz('tick'); } if (L.every((l) => !l.on) && trip > 0.5) { trip = -1; const b = w.pick(L.filter((l) => l.q[2] > 80)) || L[0]; if (b) b.bad = true; } }
      // 闲着的时候，静电自己在两个框角之间跳一下
      if ((idle -= dt) < 0 && L.length > 1) { idle = w.rnd(0.5, 2.2) * (w.strong ? 0.6 : 1); const a = w.pick(L)!, c = L.filter((q) => q !== a).map((q) => { let d = 1e9, e: [[number, number], [number, number]] = [[0, 0], [0, 0]]; for (const s of corners(a.q)) for (const z of corners(q.q)) { const f = Math.hypot(s[0] - z[0], s[1] - z[1]); if (f < d && f > 5) { d = f; e = [s, z]; } } return { d, e }; }).sort((s, z) => s.d - z.d)[0]; if (c && c.d < 170) spark.push({ a: c.e[0], z: c.e[1], t: 0, id: n++ }); }
      for (const s of spark) s.t += dt; spark = spark.filter((s) => s.t < 0.45); if (H.on) zap = 0.3;
    },
    draw(b, w) {
      b.key = [1, 0.96, 1.1]; const on = seg(w.age, 0, 0.7), W: Line[] = [], T = (p: [number, number], z = 0): V3 => b.on(p[0], p[1], z), H = w.hand, surge = full >= 0 ? full / 1.9 : -1;
      for (const l of L) {
        const q = l.q, hit = Math.exp(-l.t * 5) * +(l.t < 1.4), fl = l.on ? 0.92 + 0.08 * Math.sin(b.t * 23 + l.i) : 1, k = l.k * fl * on; const sw = surge >= 0 ? Math.exp(-(((q[1] + q[3] / 2) / w.h - surge * 1.5 + 0.2) ** 2) * 40) * 2.4 : 0;
        for (const p of b.rim(q, null, 1, 0.5)) { W.push({ p, k: 0.06 * on + 0.30 * k + 0.9 * hit + 0.7 * sw, w: len(b, 1.5 + 1.1 * hit + 0.7 * sw) }); if (k > 0.3 || sw > 0.2) { /* 一小截特别亮的绕着框跑 */ const m = p.length, a = ((b.t * (0.16 + 60 / (q[2] + q[3])) + l.i * 0.37) % 1) * m, g: V3[] = Array.from({ length: Math.min(6, m) }, (_, j) => p[(Math.floor(a) + j) % m]); W.push({ p: g, k: 1.2 * k + 0.7 * sw, w: len(b, 2.7), fade: (f) => f * (1 - f) * 4 }); } }
        if (k > 0.05) { const c = T([q[0] + q[2] / 2, q[1] + q[3] / 2]); b.bits({ n: 1, fixed: true, way: 'orbit', at: c, r: [0, 0], size: [len(b, Math.min(170, q[2] * 0.62)), len(b, Math.min(170, q[2] * 0.62))], br: (0.055 + 0.16 * hit) * k, c: [b.A, b.A, b.A] }); }
      }
      // 指尖搭出去的电丝
      if (H.on && w.grab < 0) { const N = L.flatMap((l) => corners(l.q).map((c) => ({ c, d: Math.hypot(c[0] - H.x, c[1] - H.y) }))).filter((s) => s.d > 12 && s.d < 190).sort((s, z) => s.d - z.d).slice(0, 5), a = T([H.x, H.y], 0.05); if (N.length) W.push(...creep(b, N.slice(0, 3).map((s): [V3, V3] => [a, T(s.c)]), { k: 1.1, amp: 0.16, w: len(b, 4), seed: 3 }), ...snaps(b, 2, 0.24, (id) => { const s = N[Math.floor(b.r(id, 91) * N.length)]; return [a, T(s.c)]; }, { k: 1.5, fork: 2, amp: 0.2, w: len(b, 5), seed: 8 })); b.glow(a[0], a[1], len(b, 46), 0.55, b.A).star(a[0], a[1], len(b, 26), 0.8 + 0.4 * Math.sin(b.t * 40)); }
      for (const s of spark) { const f = flash(s.t, s.id), a = T(s.a, 0.03), z = T(s.z, 0.03); if (f > 0.02) { W.push({ p: path(b, a, z, s.id, 0.22), k: 1.7 * f, w: len(b, 4) }); b.star(z[0], z[1], len(b, 22), 1.3 * f).star(a[0], a[1], len(b, 16), f); } }
      if (surge >= 0) { b.post.flash = Math.max(b.post.flash, 0.10 * hump(surge, 0, 0.05, 0.3)); const y = (surge * 1.5 - 0.2) * w.h; if (y < w.h * 1.1) W.push({ p: path(b, T([-10, y]), T([w.w + 10, y]), 77 + Math.floor(b.t * 22), 0.05), k: 1.3, w: len(b, 5) }); }
      b.web(W, { over: true }); b.bits({ n: 20, way: 'orbit', at: [0, 0, 0], r: [0.4, 2.2], size: [0.003, 0.009], br: 0.7 * io(on), tw: 1 }); void out; void clamp;
    },
    pace: (w) => (w.hand.on || zap > 0 || spark.length || full >= 0 || trip >= 0 || L.some((l) => l.t < 0.6) || w.age < 1 ? 2 : w.quiet < 16 ? 1 : 0),
  };
}
