// 光的余韵：一颗米粒大的冷白的星歇在框沿上，一明一暗像在喘气。拎起来就是一盏灯：页面暗下去，走到哪儿照亮哪儿，字拖着长影子。
// 几片羽毛落在框上，手一扫就飘起来，晃晃悠悠再落回去。
import { hump, io, out } from '../kit';
import { plume } from './plumage';
import { clamp, type Scene, type Solid, type V3 } from './scene';
import { len, props, spring, type Hot, type Prop, type Toy, type World } from './stay';
import { shafts } from './stage';

/* ---------- 羽毛：歇着、被吹起来、飘回去。风那边也用这一份 ---------- */
type Down = { id: number; x: number; y: number; vx: number; vy: number; an: number; av: number; z: number; /** 落在哪块框上（-1 在飘，-2 落在页面底下） */ on: number; lie: number; ph: number; wait: number };
export class Downs {
  D: Down[] = []; private L: Prop[] = [];
  fresh(w: World, n: number, z: [number, number]) {
    this.L = props(w, 70, 30, 14); this.D = Array.from({ length: n }, (_, i): Down => ({ id: 60 + i, x: w.rnd(20, w.w - 20), y: -w.rnd(20, 170), vx: 0, vy: 40, an: w.rnd(-1, 1), av: 0, z: w.rnd(z[0], z[1]), on: -1, lie: w.rnd() < 0.5 ? 1 : -1, ph: w.rnd(6.3), wait: w.rnd(1.4) }));
  }
  /** 吹：手指、页面滑动、一阵风 */
  step(w: World, wind = 0, heavy = 1) {
    const { dt } = w; let up = 0;
    for (const d of this.D) {
      if (d.wait > 0) { d.wait -= dt; continue; }
      const k = w.segs.length ? w.near(d.x, d.y - 6, 48) : 0, gust = Math.abs(w.gust) > 900 || Math.abs(wind) > 0.55;
      if (k > 0.05) { d.vx += clamp(w.hand.vx * 0.11, -260, 260) * k; d.vy += clamp(w.hand.vy * 0.07 - 70, -260, 60) * k; d.av += clamp(w.hand.vx * 0.006, -5, 5) * k; if (d.on !== -1) up++; d.on = -1; } else if (d.on !== -1 && gust && w.rnd() < dt * 5) { d.vy = -w.rnd(60, 150); d.vx = wind * 160 + w.rnd(-60, 60); d.on = -1; up++; }
      if (d.on !== -1) { [d.an, d.av] = spring(d.an, d.av, d.lie * (Math.PI / 2 - 0.1), 40, 5, dt); if (d.on >= 0 && Math.abs(w.rolled) > 0) d.av += clamp(w.gust * 0.0016, -1.5, 1.5) * dt * 20; continue; }
      const y0 = d.y; d.vy += (235 * heavy - d.vy * 2.9) * dt; d.vx += (wind * 210 + Math.sin(w.t * 1.9 + d.ph) * 95 - d.vx * 1.7) * dt; d.x += d.vx * dt; d.y += d.vy * dt; [d.an, d.av] = spring(d.an, d.av, clamp(d.vx * 0.012, -1.3, 1.3) + 0.5 * Math.sin(w.t * 1.9 + d.ph + 0.9), 9, 1.6, dt);
      if (d.vy > 0) for (const { i, q } of this.L) if (y0 <= q[1] && d.y >= q[1] && d.x > q[0] + 8 && d.x < q[0] + q[2] - 8 && w.clear(d.x, d.y - 4, 3)) { d.on = i; d.y = q[1]; d.vx = d.vy = 0; d.lie = d.an > 0 ? 1 : -1; break; }
      if (d.on === -1 && d.y > w.h - 5) { d.on = -2; d.y = w.h - 5; d.vx = d.vy = 0; } if (d.x < -40 || d.x > w.w + 40) { d.x = w.rnd(30, w.w - 30); d.y = -30; d.vx = d.vy = 0; d.wait = w.rnd(0.6, 2.4); }
    }
    if (up) w.buzz('tick');
  }
  /** 手指落在羽毛上横着扫，是在扫羽毛 */
  soft(): [number, number, number][] { return this.D.filter((d) => d.wait <= 0).map((d) => [d.x, d.y - 6, 34]); }
  get busy() { return this.D.some((d) => d.on === -1 && d.wait <= 0) || this.D.some((d) => Math.abs(d.av) > 0.15); }
  draw(b: Scene, who: 'light' | 'wind', tone = 1): Solid[] { return this.D.filter((d) => d.wait <= 0).map((d) => ({ id: 'feather' as const, at: b.on(d.x, d.y - (d.on === -1 ? 0 : d.z * 0.12), 0.05), size: len(b, d.z), rot: [0.3 * Math.sin(b.t * 1.3 + d.ph) * +(d.on === -1), 0.35 + 0.35 * Math.sin(b.t * 1.7 + d.ph) * +(d.on === -1), d.an] as V3, ...plume(who, d.id, tone), seed: d.ph, flip: d.lie < 0 })); }
}

const STAR = 1;
export function lightToy(): Toy {
  const F = new Downs(), S = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, k: 0, up: 0, wink: 9, dim: 0 }; let L: Prop[] = [], trail: [number, number][] = [];
  const perch = (w: World, x: number, y: number) => { let d = 1e9; S.px = clamp(x, 24, w.w - 24); S.py = clamp(y, 60, w.h - 60); for (const { q } of L) { const cx = clamp(x, q[0] + 16, q[0] + q[2] - 16), cy = q[1] - 9, e = Math.hypot(cx - x, cy - y); if (cy > 24 && cy < w.h - 30 && e < d && w.clear(cx, cy, 5)) { d = e; S.px = cx; S.py = cy; } } };
  return {
    fresh(w) { L = props(w, 70, 30, 14); F.fresh(w, w.strong ? 13 : 7, [13, 21]); Object.assign(S, { x: w.w / 2, y: w.h * 0.3, vx: 0, vy: 0, k: 0, up: 0, wink: 9, dim: 0 }); const q = L.filter((p) => p.q[1] > w.h * 0.35)[0]?.q; perch(w, q ? q[0] + q[2] * 0.76 : w.w * 0.75, q ? q[1] : w.h * 0.45); trail = []; },
    step(w) {
      const { dt } = w, held = w.grab === STAR, H = w.hand; S.up = Math.min(1, S.up + dt * 1.1); S.wink += dt; F.step(w);
      if (held) { const ox = S.x, oy = S.y; S.x += (H.x - S.x) * Math.min(1, dt * 18); S.y += (H.y - 38 - S.y) * Math.min(1, dt * 18); S.vx = (S.x - ox) / dt; S.vy = (S.y - oy) / dt; } else { [S.x, S.vx] = spring(S.x, S.vx, S.px, 26, 7.5, dt); [S.y, S.vy] = spring(S.y, S.vy, S.py + 1.6 * Math.sin(w.t * 1.5), 30, 8, dt); }
      const want = held && (H.far > 7 || H.held > 0.28) ? 1 : 0; S.dim += (want - S.dim) * Math.min(1, dt * (want ? 5.5 : 3.4)); if (S.dim < 0.004) S.dim = 0;
      if (w.let === STAR) { if (H.far < 12) { S.wink = 0; w.buzz('tap'); for (const d of F.D) if (Math.hypot(d.x - S.x, d.y - S.y) < 210) { d.on = -1; d.wait = 0; const a = Math.atan2(d.y - S.y - 20, d.x - S.x); d.vx += Math.cos(a) * 170; d.vy += Math.sin(a) * 150 - 90; } } else { perch(w, S.x, S.y); w.buzz('tick'); } }
      trail.unshift([S.x, S.y]); trail.length = Math.min(trail.length, 14);
    },
    draw(b) {
      b.A = [0.72, 0.86, 1]; b.B = [0.55, 0.74, 1]; b.W = [1, 1, 1]; b.key = [1.02, 1.05, 1.12]; b.edge = [0.7, 0.84, 1]; const c = b.on(S.x, S.y, 0.1), beat = 0.5 + 0.5 * Math.sin(b.t * 1.7), d = io(S.dim), u = out(S.up), wk = S.wink < 1.2 ? 1 - S.wink / 1.2 : 0;
      b.sheet('lamp', [S.x, S.y, Math.max(d, 0.001), 165 + 14 * beat], [120, 0, 0, 0]);
      b.solids(F.draw(b, 'light', 1 - 0.35 * d), { shadow: [0.012, -0.022, 0.4] });
      b.glow(c[0], c[1], len(b, 60 + 24 * beat + 34 * d), (0.34 + 0.16 * beat - 0.06 * d) * u, b.A).glow(c[0], c[1], len(b, 15), 1.3 * u, b.W).star(c[0], c[1], len(b, 24 + 9 * beat + 12 * d), (1.25 + 0.5 * beat) * u);
      if (trail.length > 3) b.band(trail.map((p) => b.on(p[0], p[1], 0.08)), { wide: (f) => len(b, 5) * (1 - f), mat: 0, k: clamp(Math.hypot(S.vx, S.vy) / 420) * 1.3, fade: (f) => (1 - f) ** 2, a: b.A, w: b.W });
      if (wk > 0) { b.wave(1 - wk, 1.5, { at: [c[0], c[1]], w: 0.09, push: 0.03, k: 0.22 }).star(c[0], c[1], len(b, 90), 2.4 * wk ** 3).bits({ n: 60, fixed: true, age: S.wink, life: 1.2, at: c, dir: [0, 1, 0], cone: 3.14, v: [0.3, 1.8], drag: 2.4, size: [0.005, 0.014], br: 1.7, c: [b.W, b.A, b.B] }); shafts(b, 0.5 * wk * hump(S.wink, 0, 0.12, 1.2), { n: 5, x: c[0], len: 2.4, wide: 0.5 }); }
      b.bits({ n: 26, way: 'orbit', at: c, r: [len(b, 10), len(b, 70 + 90 * d)], size: [0.003, 0.009], br: 0.9 * u, tw: 0.8 });
    },
    wet: () => F.soft(),
    hot: (): Hot[] => (S.up > 0.4 ? [[STAR, S.x, S.y, 28]] : []),
    pace: (w) => (w.grab >= 0 || S.dim > 0 || S.wink < 1.3 || F.busy || w.age < 1.2 || Math.abs(S.vx) + Math.abs(S.vy) > 16 ? 2 : w.quiet < 18 ? 1 : 0),
  };
}
