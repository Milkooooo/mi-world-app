// 风的余韵：页面自己带着风。手一划、页面一滑，框就跟着晃，晃得比风慢半拍；羽毛歇在框沿上，一吹就走。
// 风丝追着手指跑。手停下来，风也停了，过一会儿冒出四个点——“····”。
import { hump, out, seg } from '../kit';
import { clamp, type Line, type V3 } from './scene';
import { len, props, type Prop, type Toy } from './stay';
import { Downs } from './toy-light';

type Wisp = { P: [number, number][]; x: number; y: number; vx: number; vy: number; ph: number; k: number };
export function windToy(): Toy {
  const F = new Downs(); let L: Prop[] = [], W: Wisp[] = [], wind = 0, gusty = 0, calm = 0, dots = -1, at: [number, number] = [0, 0], blow = 0, flock = -1, touched = false, shy = 0;
  return {
    fresh(w) { L = props(w, 34, 22, 14); F.fresh(w, w.strong ? 16 : 9, [12, 20]); wind = w.strong ? 1.1 : 0.7; gusty = 1.5; calm = 0; dots = -1; flock = -1; touched = false; shy = 0; at = [w.w / 2, w.h * 0.6]; W = Array.from({ length: 7 }, (_, i): Wisp => { const x = w.rnd(-60, w.w), y = w.rnd(w.h * 0.1, w.h * 0.95); return { P: Array.from({ length: 22 }, (): [number, number] => [x, y]), x, y, vx: 160, vy: 0, ph: i * 1.7, k: 0 }; }); for (const { i } of L) w.act({ i, how: 'sway', v: wind, dir: 1, wait: w.rnd(0.2) }); },
    step(w) {
      const { dt, hand: H } = w, v = Math.hypot(H.vx, H.vy), moving = H.on && v > 60; blow = Math.max(0, blow - dt);
      // 手停多久：停下来，风就一点点没了
      if (moving || Math.abs(w.gust) > 60 || w.taps.length) { calm = 0; dots = -1; } else calm += dt; if (H.on || w.taps.length) at = [H.x, H.y];
      const lull = 1 - seg(calm, 2.4, 4.4), base = 0.22 * lull * (0.75 + 0.5 * Math.sin(w.t * 0.7)); gusty = Math.max(0, gusty - dt * 0.8); const push = moving ? clamp(H.vx / 900, -1.3, 1.3) : clamp(-w.gust / 2600, -0.8, 0.8); wind += (base + push - wind) * Math.min(1, dt * (push ? 7 : 1.2));
      if (Math.abs(push) > 0.3 && blow <= 0) { blow = 0.26; const s = Math.sign(push); for (const { i, q } of L) { const cx = q[0] + q[2] / 2, cy = q[1] + q[3] / 2, d = moving ? Math.hypot(cx - H.x, cy - H.y) : 120, f = Math.exp(-((d / 230) ** 2)); if (f > 0.12) w.act({ i, how: 'sway', v: Math.min(1.5, Math.abs(push) * 1.3) * f, dir: s, wait: d / 1400 }); } if (moving) w.buzz('tick'); }
      if (H.on || w.taps.length) touched = true; shy = Math.max(0, shy - dt);
      // 羽毛全被扫起来了：不散，排成一个人字，绕着页面飞一圈，再各自落回来
      if (flock < 0 && !shy && w.age > 1.5 && F.swept >= 0.62) { flock = 0; shy = 12; F.forget(); w.egg('two'); }
      if (flock >= 0) { flock += dt; if (flock > 5.2) flock = -1; else { const go = (t: number): [number, number] => { const a = -0.6 + t * 1.55; return [w.w * (0.5 + 0.34 * Math.cos(a)), w.h * (0.46 - 0.26 * Math.sin(a))]; }, h = go(flock), g = go(flock + 0.06), an = Math.atan2(g[1] - h[1], g[0] - h[0]), k = Math.min(1, dt * 9) * (1 - seg(flock, 4.6, 5.2)); F.D.forEach((d, i) => { const r = Math.ceil(i / 2), s = i % 2 ? 1 : -1, bx = -r * 24, by = s * r * 15, X = h[0] + Math.cos(an) * bx - Math.sin(an) * by, Y = h[1] + Math.sin(an) * bx + Math.cos(an) * by; d.on = -1; d.wait = 0; d.x += (X - d.x) * k * 0.7; d.y += (Y - d.y) * k * 0.7; d.vx = d.vy = 0; const to = an + Math.PI / 2, e = Math.atan2(Math.sin(to - d.an), Math.cos(to - d.an)); d.an += e * k; d.av = 0; }); } } else F.step(w, wind * 0.9, 0.8 + 0.4 * (1 - lull));
      for (const u of W) { const dx = at[0] - u.x, dy = at[1] - u.y, d = Math.hypot(dx, dy) || 1, near = moving ? Math.exp(-d / 240) : 0, a = u.ph + w.t * 1.6; const tx = moving ? H.vx * 0.55 + (dx / d) * 260 : (120 + 60 * Math.sin(u.ph)) * (wind > -0.1 ? 1 : -1) * lull, ty = moving ? H.vy * 0.55 + (dy / d) * 260 : 46 * Math.sin(a) * lull; const k = Math.min(1, dt * (moving ? 3.4 : 1.3)); u.vx += (tx - u.vx) * k + Math.cos(a * 2.4) * 420 * dt * (near + 0.2); u.vy += (ty - u.vy) * k + Math.sin(a * 2.4) * 420 * dt * (near + 0.2); u.x += u.vx * dt; u.y += u.vy * dt; u.k += (clamp(Math.hypot(u.vx, u.vy) / 260) - u.k) * Math.min(1, dt * 4); if (u.x > w.w + 90 || u.x < -90 || u.y < -70 || u.y > w.h + 70) { u.x = u.x > w.w ? -50 : u.x < 0 ? w.w + 50 : w.rnd(w.w); u.y = w.rnd(w.h * 0.1, w.h * 0.95); u.P = u.P.map(() => [u.x, u.y]); u.vx *= 0.6; u.vy = 0; } u.P.unshift([u.x, u.y]); u.P.length = 22; }
      if (calm > 4.8 && dots < 0) { dots = 0; } if (dots >= 0) { const o = dots; dots += dt; for (let i = 0; i < 4; i++) if (o < 0.25 + i * 0.42 && dots >= 0.25 + i * 0.42) w.buzz('tick'); if (o < 1.8 && dots >= 1.8 && touched) { touched = false; w.egg('one'); } }
    },
    draw(b, w) {
      b.A = [0.42, 0.92, 0.86]; b.B = [0.20, 0.62, 0.66]; b.W = [0.92, 1, 0.98]; b.key = [1, 1.08, 1.06]; b.edge = [0.5, 0.95, 0.9]; const on = seg(w.age, 0, 0.8);
      const T: Line[] = W.filter((u) => u.k > 0.03).flatMap((u) => { let q_ = u.P; for (let j = 0; j < 3; j++) q_ = q_.map((q, i) => { const a = q_[i - 1] || q, c = q_[i + 1] || q; return [(a[0] + q[0] * 2 + c[0]) / 4, (a[1] + q[1] * 2 + c[1]) / 4]; }); const p = q_.map((q) => b.on(q[0], q[1], 0.05)); return [{ p, k: 0.55 * u.k * on, w: len(b, 4.5), fade: (f: number) => (1 - f) ** 1.4 * Math.min(1, f * 9) }, { p: p.map((c, i): V3 => [c[0], c[1] - len(b, 7) * Math.sin(i * 0.3 + b.t * 3), c[2]]), k: 0.22 * u.k * on, w: len(b, 9), fade: (f: number) => (1 - f) ** 2 * Math.min(1, f * 6) }]; }); b.web(T, { over: true });
      b.solids(F.draw(b, 'wind'), { shadow: [0.012, -0.022, 0.42] });
      b.bits({ n: 26, way: 'fall', at: [0, 0, 0], box: [b.ex, b.up, 0.3], dir: [clamp(wind * 3, -1, 1), -0.25, 0], v: [0.2 + Math.abs(wind), 0.5 + 1.6 * Math.abs(wind)], size: [0.004, 0.011], long: 1.6, br: 0.5 + 0.6 * Math.abs(wind), turb: 0.4 });
      if (dots >= 0) { const X = clamp(at[0], 60, w.w - 60), Y = clamp(at[1] - 58, 90, w.h - 60); for (let i = 0; i < 4; i++) { const s = dots - 0.25 - i * 0.42; if (s < 0) continue; const e = out(seg(s, 0, 0.3)), c = b.on(X - 27 + i * 18, Y - 3 * hump(s, 0, 0.12, 0.35) + 1.2 * Math.sin(b.t * 1.6 + i), 0.2), fade = 1 - seg(dots, 6.4, 7.4); b.bits({ n: 1, fixed: true, way: 'orbit', at: c, r: [0, 0], size: [len(b, 4.6) * e, len(b, 4.6) * e], br: 1, k: fade, spr: 'disc', solid: true, c: [[0.45, 0.95, 0.88], [0.45, 0.95, 0.88], [0.45, 0.95, 0.88]] }).glow(c[0], c[1], len(b, 15) * e, 0.5 * fade, b.A); } }
    },
    wet: () => F.soft(),
    pace: (w) => (F.busy || flock >= 0 || Math.abs(wind) > 0.3 || w.hand.on || w.age < 1.5 || (dots >= 0 && dots < 2.2) ? 2 : w.quiet < 14 ? 1 : 0),
  };
}
