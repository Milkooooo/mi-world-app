// 冰的余韵：玻璃的边角上开着几朵窗花，手指一捂就化出个印子，松开慢慢长回来；按住空地方不动，指头底下会结出一朵新的。
// 一把苦无还钉在框沿上，冻着。捏住往外拔——冰咔地裂开掉一地；拔出来随手一甩，它就飞出去了。过一会儿，又一把“咚”地钉进来。
import { back, inn, io, out, seg } from '../kit';
import { cluster } from './act-ice';
import { clamp, turn, type V3 } from './scene';
import { len, props, type Hot, type Toy, type World } from './stay';
import { along, burst, cloud, hero, mulM } from './stage';

const KNIFE = 1;
type Mode = 'wait' | 'in' | 'stuck' | 'held' | 'fly';
export function iceToy(): Toy {
  let C: [number, number, number, number][] = [], g = 0, mode: Mode = 'wait', t = 0, x = 0, y = 0, an = 0, dx = 0, dy = 0, vx = 0, vy = 0, va = 0, ice = 0, crack: { x: number; y: number; t: number }[] = [], wob = 0, box = -1, side = 1, spot: { x: number; y: number; k: number } | null = null, tug = 0, seen = 0, gx = 0, gy = 0, thrown: number[] = [], volley = -1, nails: { x: number; y: number; an: number; at: number; i: number }[] = [], still = false;
  const aim = (w: World) => { const L = props(w, 90, 40, 10).filter(({ q }) => q[1] > 70 && q[1] < w.h * 0.86), P = L.length ? L[(seen++ + Math.floor(w.rnd(2))) % L.length] : null, q = P ? P.q : ([30, w.h * 0.5, w.w - 60, 80, 8] as const); box = P ? P.i : -1; side = w.rnd() < 0.5 ? -1 : 1; let u = side > 0 ? 0.8 : 0.2; for (const v of [0.8, 0.2, 0.5, 0.65, 0.35]) if (w.clear(q[0] + q[2] * v, q[1] - 10, 14)) { u = v; side = v >= 0.5 ? 1 : -1; break; } x = q[0] + q[2] * u; y = q[1] + 5; an = -side * w.rnd(0.35, 0.62); dx = dy = 0; mode = 'in'; t = 0; ice = 0; tug = 0; };
  return {
    fresh(w) { const m = Math.min(w.w, 440); C = [[w.rnd(-6, 14), w.h * w.rnd(0.02, 0.05), w.rnd(6), m * 0.44], [w.w - w.rnd(0, 12), w.h * w.rnd(0.93, 0.98), w.rnd(6), m * 0.5], w.rnd() < 0.5 ? [w.w + 6, w.h * w.rnd(0.26, 0.42), w.rnd(6), m * 0.27] : [-6, w.h * w.rnd(0.58, 0.74), w.rnd(6), m * 0.28]]; if (w.strong) C = C.map(([a, c, r, z]) => [a, c, r, z * 1.25]); g = 0; mode = 'wait'; t = w.strong ? 0.2 : 0.9; crack = []; spot = null; thrown = []; volley = -1; nails = []; still = false; seen = Math.floor(w.rnd(5)); },
    step(w) {
      const { dt } = w, H = w.hand; g = Math.min(1, g + dt / 2.1); wob = Math.max(0, wob - dt * 1.8);
      if (w.grab < 0) for (const [ax, ay, bx, by] of w.segs) w.wipe(ax, ay, bx, by, 26, 620); w.heal(w.hand.on ? 0 : 26);
      // 按住不动：指头底下结一朵
      if (H.on && w.grab < 0 && H.far < 14 && H.held > 0.55) { if (!spot || (spot.x !== H.x && spot.k <= 0)) { spot = { x: H.x, y: H.y, k: 0 }; w.buzz('tick'); } spot.k = Math.min(1, spot.k + dt * 0.8); } else if (spot && (spot.k -= dt * 0.12) <= 0) spot = null;
      // 一直按着不动：整页都停了
      if (H.on && w.grab < 0 && H.far < 14 && H.held > 2) { if (!still) { still = true; w.egg('one'); } } else if (!H.on) still = false;
      // 连着甩飞三把：三把一块儿回来，笃笃笃钉成一排
      if (volley >= 0) { const o = volley; volley += dt; for (const q of nails) if (o < q.at && volley >= q.at) { w.buzz('thud'); if (q.i >= 0) w.act({ i: q.i, how: 'hop', v: 1.2 }); } if (volley > 4) { for (const q of nails) crack.push({ x: q.x, y: q.y, t: 0 }); nails = []; volley = -1; w.buzz('tap'); } }
      t += mode === 'wait' ? -dt : dt; if (mode === 'wait' && t <= 0) aim(w);
      else if (mode === 'in' && t > 0.2) { mode = 'stuck'; t = 0; wob = 1; w.buzz('thud'); if (box >= 0) w.act({ i: box, how: 'hop', v: 1.1 }); }
      else if (mode === 'stuck') { ice = Math.min(1, ice + dt / 1.5); if (w.grab === KNIFE) { const ex = H.x - gx, ey = H.y - gy, l = Math.hypot(ex, ey); tug = Math.min(l, 60); wob = Math.max(wob, Math.min(0.5, l / 90)); dx = ex * 0.10; dy = ey * 0.10; if (l > 40) { mode = 'held'; t = 0; crack.push({ x, y, t: 0 }); ice = 0; w.buzz('thud'); if (box >= 0) w.act({ i: box, how: 'hop', v: 0.7 }); } else if (l > 16 && w.rnd() < dt * 9) w.buzz('tick'); } else { gx = w.hand.x; gy = w.hand.y; dx *= Math.exp(-dt * 14); dy *= Math.exp(-dt * 14); tug *= Math.exp(-dt * 14); } }
      else if (mode === 'held') { x += (H.x - x) * Math.min(1, dt * 20); y += (H.y + 6 - y) * Math.min(1, dt * 20); dx = dy = 0; const v = Math.hypot(H.vx, H.vy); if (v > 90) { let d = Math.atan2(H.vx, -H.vy) - Math.PI - an; d = Math.atan2(Math.sin(d), Math.cos(d)); an += d * Math.min(1, dt * 5); } if (w.grab !== KNIFE) { mode = 'fly'; t = 0; const q = v < 260 ? 0 : 1; if (q) { thrown = [...thrown.filter((s) => w.t - s < 22), w.t]; if (thrown.length >= 3 && volley < 0) { thrown = []; volley = 0; w.egg('two'); const L = props(w, 90, 40, 10).filter((p) => p.q[1] > 70 && p.q[1] < w.h * 0.8), s = w.rnd() < 0.5 ? -1 : 1; nails = [0, 1, 2].map((i) => { const X = w.w * (0.5 + s * (i - 1) * 0.27), Y = w.h * (0.34 + 0.13 * i), b = L.find((p) => X > p.q[0] && X < p.q[0] + p.q[2] && Math.abs(p.q[1] - Y) < 90); return { x: X, y: (b ? b.q[1] + 5 : Y) + w.roll, an: -0.34 + w.rnd(-0.05, 0.05), at: 0.75 + i * 0.17, i: b ? b.i : -1 }; }); } } vx = q ? H.vx * 1.5 : w.rnd(-40, 40); vy = q ? H.vy * 1.5 : -120; va = q ? 0 : w.rnd(-9, 9); w.buzz('tap'); } }
      else if (mode === 'fly') { vy += 1500 * dt; x += vx * dt; y += vy * dt; if (va) an += va * dt; else an = Math.atan2(vx, -vy) - Math.PI; if (x < -90 || x > w.w + 90 || y > w.h + 90 || t > 2.4) { mode = 'wait'; t = volley >= 0 ? 5 : thrown.length ? 0.9 : 2.6 + w.rnd(2.5); } }
      for (const [a, c] of w.taps) if (mode === 'stuck' && Math.hypot(a - x, c - y + 20) < 34) { wob = 1; w.buzz('tick'); } if (w.let === KNIFE && mode === 'stuck') wob = 1;
      for (const q of crack) q.t += dt; crack = crack.filter((q) => q.t < 1.5);
    },
    draw(b, w) {
      b.A = [0.55, 0.84, 1]; b.B = [0.24, 0.52, 0.98]; b.W = [0.92, 0.99, 1]; b.key = [1, 1.08, 1.16]; b.edge = [0.5, 0.8, 1]; b.sun = [-0.5, 0.9, 0.6]; b.pan = w.roll; const kn = mode === 'stuck', sp: [number, number, number, number] = spot && spot.k > 0.02 ? [spot.x, spot.y, spot.x, 84] : kn ? [x, y - w.roll, an + 1, 92] : [0, 0, 0, 0];
      b.sheet('rime', [out(g), 0.95, spot && spot.k > 0.02 ? out(clamp(spot.k * 1.4)) : ice, 0], C[0], C[1], C[2], sp);
      const Y = y - (mode === 'fly' || mode === 'held' ? 0 : w.roll), P = b.on(x + dx, Y + dy, 0.12), z = len(b, 62);
      if (mode !== 'wait' && Y > -140 && Y < w.h + 140) {
        const e = mode === 'in' ? inn(seg(t, 0, 0.2)) : 1, bz = Math.sin(b.t * 80) * 0.09 * wob * wob, m = mulM(turn(-0.5 + bz * 0.4, side * -0.4, 0), turn(0, 0, 0)), M = mulM(turn(0, 0, Math.PI - an + bz), m), free = mode === 'held' || mode === 'fly', H: V3 = free ? P : along(M, P, -z * 0.80), u = (1 - e) * 2.2;
        const at: V3 = [H[0] - M[3] * u, H[1] - M[4] * u, H[2] - M[5] * u + (1 - e) * 0.5]; hero(b, null, 'kunai', { size: z, m: M, at, k: Math.min(1, e * 4), key: b.key, blur: e < 1 ? 1.2 : 0, shadow: free ? [0.05, -0.09, 0.4] : [0.025, -0.04, 0.6], ghosts: mode === 'in' || (mode === 'fly' && !va) ? [1, 2, 3].map((i) => ({ m: M, at: along(M, at, -0.12 * i), k: 0.22 * (1 - i / 4) })) : undefined });
        if (kn && ice > 0.05) b.solids(cluster(b, P, back(ice) * (1 - 0.25 * seg(tug, 14, 40)), { n: 7, size: len(b, 17), seed: 5 + seen }), { spin: 0.4 * Math.sin(b.t * 0.4), shadow: [0.02, -0.03, 0.4] });
      }
      for (const [j, q] of nails.entries()) { const e = seg(volley, q.at - 0.16, q.at); if (e <= 0) continue; const f = volley - q.at, bz = f > 0 ? Math.sin(f * 80) * 0.10 * Math.exp(-f * 6) : 0, M = mulM(turn(0, 0, Math.PI - q.an + bz), turn(-0.5, 0.4, 0)), c = b.on(q.x, q.y - w.roll, 0.14), z2 = len(b, 66), H2 = along(M, c, -z2 * 0.8), u = (1 - inn(e)) * 2.6, at: V3 = [H2[0] - M[3] * u, H2[1] - M[4] * u, H2[2] - M[5] * u + (1 - e) * 0.5]; hero(b, null, 'kunai', { size: z2, m: M, at, k: Math.min(1, e * 4), key: b.key, blur: e < 1 ? 1.2 : 0, shadow: [0.025, -0.04, 0.6], ghosts: e < 1 ? [1, 2, 3].map((i) => ({ m: M, at: along(M, at, -0.12 * i), k: 0.22 * (1 - i / 4) })) : undefined }); if (f > 0) { b.solids(cluster(b, c, back(Math.min(1, f / 0.5)), { n: 5, size: len(b, 14), seed: 3 + j }), { spin: 0.4 * Math.sin(b.t * 0.4), shadow: [0.02, -0.03, 0.4] }); if (f < 0.8) b.bits({ n: 46, fixed: true, age: f, life: 0.8, at: c, dir: [0, 1, 0.3], cone: 1.1, v: [0.4, 2.3], drag: 2.4, grav: 1.5, size: [0.005, 0.014], br: 1.8, seed: q.y }).star(c[0], c[1], len(b, 70), 1.7 * Math.exp(-f * 12)); } }
      if (kn && t < 1) { cloud(b, t, { at: P, n: 5, v: 0.5, size: len(b, 26), life: 0.8, ring: true, k: 0.35, ash: [0.8, 0.92, 1], seed: seen }); b.bits({ n: 40, fixed: true, age: t, life: 0.8, at: P, dir: [0, 1, 0.3], cone: 1, v: [0.4, 2.1], drag: 2.4, grav: 1.5, size: [0.005, 0.014], br: 1.7, seed: seen }); }
      for (const q of crack) { const c = b.on(q.x, q.y - w.roll, 0.2); burst(b, ['ice0', 'ice1', 'ice2', 'ice3'], q.t, { n: 16, at: c, v: [0.5, 1.9], size: [len(b, 5), len(b, 14)], mat: 'ice', grav: 5.2, drag: 0.6, life: 1.4, dir: [0, 1, 0.3], cone: 1.1, spin: 6, seed: q.x }); b.bits({ n: 70, fixed: true, age: q.t, life: 0.9, at: c, dir: [0, 1, 0.3], cone: 1.4, v: [0.4, 2.4], drag: 2.2, grav: 2, size: [0.004, 0.014], br: 1.7 }).star(c[0], c[1], len(b, 60), 1.8 * Math.exp(-q.t * 14)); }
      b.bits({ n: 22, way: 'fall', at: [0, 0, 0], box: [b.ex, b.up, 0.3], dir: [0.1, -1, 0], v: [0.03, 0.12], size: [0.004, 0.011], br: 0.7 * io(g), spr: 'snow', tw: 0.6 });
    },
    shift(d) { y -= d; for (const q of nails) q.y -= d; for (const q of crack) q.y -= d; box = -1; },
    wet: (w) => C.filter((q) => w.at(q[0], q[1]) < 0.5).map((q) => [q[0], q[1], q[3] * 0.72]),
    hot: (w): Hot[] => { const Y = y - w.roll; return mode === 'stuck' && Y > 40 && Y < w.h - 20 ? [[KNIFE, x + Math.sin(an) * 56, Y - Math.cos(an) * 60, 32]] : []; },
    pace: (w) => (w.grab >= 0 || volley >= 0 || mode === 'in' || mode === 'held' || mode === 'fly' || crack.length || wob > 0 || g < 1 || (spot && w.hand.on) ? 2 : w.quiet < 14 || mode === 'wait' ? 1 : 0),
  };
}
