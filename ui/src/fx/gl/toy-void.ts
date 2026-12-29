// 暗的余韵：页面上还开着两个没合严的小洞，是通着的。点一个，剑尖就从另一个里捅出来；洞能拖着走，两个凑到一块儿会“啵”地换个地方。
// 有块框的角被切歪了，一小块飘在旁边：捏着推回去，或者点一下，它就严丝合缝地接上。过一会儿，别处又被切下来一块。
import { back, hump, io, out, seg } from '../kit';
import { clamp, turn, type Slab, type V3 } from './scene';
import type { Box } from './page';
import { len, props, spring, type Hot, type Toy, type World } from './stay';
import { hero, mulM } from './stage';

type Hole = { id: number; x: number; y: number; vx: number; vy: number; px: number; py: number; k: number; hit: number };
type Chunk = { q: Box; i: number; x: number; y: number; vx: number; vy: number; tx: number; ty: number; a: number; ta: number; t: number; done: number };
export function voidToy(): Toy {
  let H: Hole[] = [], jab: { from: number; t: number; an: number; hit: boolean } | null = null, B: Chunk | null = null, next = 0, joins = 0, used = 0, snaps = 0, lie = -1, drags = -9, was: Chunk | null = null;
  const CHUNK = 9;
  const place = (w: World, side: number, y0: number, y1: number): [number, number] => { for (let i = 0; i < 26; i++) { const x = side > 0 ? w.rnd(w.w * 0.62, w.w - 30) : w.rnd(30, w.w * 0.38), y = w.rnd(y0, y1); if (!w.inky(x, y, 24) && w.clear(x, y, 20)) return [x, y]; } return [side > 0 ? w.w - 24 : 24, w.rnd(y0, y1)]; };
  const slash = (w: World) => { const L = props(w, 80, 46, 10); for (let j = 0; j < 40 && L.length; j++) { const { i, q } = L[Math.floor(w.rnd(L.length))], r = w.rnd() < 0.5, d = w.rnd() < 0.5, z = Math.min(40, q[3] * 0.42), u = Math.min(46, q[2] * 0.3), c: Box = [r ? q[0] + q[2] - u : q[0], d ? q[1] + q[3] - z : q[1], u, z, 2], mx = c[0] + u / 2, my = c[1] + z / 2; if (w.inky(mx, my, Math.min(u, z) * 0.42) || !w.clear(mx, my, 2) || c[1] < 60 || c[1] > w.h - 70) continue; const ox = (r ? 1 : -1) * Math.min(17, r ? w.w - c[0] - u - 3 : c[0] - 3); B = { q: c, i, x: 0, y: 0, vx: 0, vy: 0, tx: ox, ty: (d ? 1 : -1) * w.rnd(9, 15), a: 0, ta: (r === d ? 1 : -1) * w.rnd(0.14, 0.26), t: 0, done: -1 }; used++; w.buzz('tap'); return; } };
  const other = (id: number) => H.find((h) => h.id !== id)!;
  const stab = (w: World, id: number) => { if (jab && jab.t < 0.5) return; const o = other(id); jab = { from: o.id, t: 0, an: Math.atan2(w.h * 0.5 - o.y, w.w * 0.5 - o.x) + w.rnd(-0.4, 0.4), hit: false }; H.find((h) => h.id === id)!.hit = 1; w.buzz('tick'); };
  return {
    fresh(w) { const s = w.rnd() < 0.5 ? 1 : -1, a = place(w, s, w.h * 0.28, w.h * 0.48), c = place(w, -s, w.h * 0.6, w.h * 0.84); H = [a, c].map(([x, y], i) => ({ id: i + 1, x, y, px: x, py: y, vx: 0, vy: 0, k: 0, hit: 0 })); jab = null; B = null; next = w.strong ? 0.5 : 1.1; joins = 0; snaps = 0; lie = -1; was = null; },
    step(w) {
      const { dt } = w; if ((w.grab === 1 || w.grab === 2) && w.hand.far > 30) drags = w.t; for (const h of H) { h.hit = Math.max(0, h.hit - dt * 2.2); if (w.age > 0.25 * h.id) h.k = Math.min(1, h.k + dt * 1.5); if (w.grab === h.id) { h.x += (w.hand.x - h.x) * Math.min(1, dt * 14); h.y += (w.hand.y - 30 - h.y) * Math.min(1, dt * 14); h.px = clamp(h.x, 22, w.w - 22); h.py = clamp(h.y, 40, w.h - 30); h.vx = h.vy = 0; } else { [h.x, h.vx] = spring(h.x, h.vx, h.px + 3 * Math.sin(w.t * 0.9 + h.id), 40, 7, dt); [h.y, h.vy] = spring(h.y, h.vy, h.py + 4 * Math.sin(w.t * 1.2 + h.id * 2), 40, 7, dt); } if (w.let === h.id && w.hand.far < 12) stab(w, h.id); }
      if (Math.hypot(H[0].x - H[1].x, H[0].y - H[1].y) < 46 && w.age - joins > 1) { joins = w.age; w.buzz('thud'); if (w.t - drags < 0.6) w.egg('two'); const h = H.find((q) => q.id !== w.grab) || H[0], [x, y] = place(w, h.x > w.w / 2 ? -1 : 1, 120, w.h - 120); Object.assign(h, { x, y, px: x, py: y, k: 0, hit: 1 }); }
      // 拼好第三回：装得跟真的似的，过一会儿啪嗒又掉下来，还多转了半圈
      if (lie > 0 && !B && was && (lie -= dt) <= 0) { lie = -1; B = { ...was, x: 0, y: 0, vx: 0, vy: 0, tx: was.tx * 1.25, ty: Math.abs(was.ty) * 1.9 + 6, a: 0, ta: was.ta * 2.6, t: 0, done: -1 }; w.act({ i: was.i, how: 'hop', v: 1.2 }); w.egg('one'); }
      if (jab) { jab.t += dt; if (!jab.hit && jab.t > 0.27) { jab.hit = true; w.buzz('thud'); const o = H.find((h) => h.id === jab!.from)!, tx = o.x + Math.cos(jab.an) * 120, ty = o.y + Math.sin(jab.an) * 120; o.hit = 1; props(w, 60, 30, 14).forEach(({ i, q }) => { if (tx > q[0] - 20 && tx < q[0] + q[2] + 20 && ty > q[1] - 20 && ty < q[1] + q[3] + 20) w.act({ i, how: 'hop', v: 0.9 }); }); } if (jab.t > 1.15) jab = null; }
      if (B) {
        B.t += dt; const held = w.grab === CHUNK; if (B.done >= 0) { B.done += dt; [B.x, B.vx] = spring(B.x, B.vx, 0, 420, 32, dt); [B.y, B.vy] = spring(B.y, B.vy, 0, 420, 32, dt); B.a *= Math.exp(-dt * 20); if (B.done > 0.7) { was = B; B = null; next = snaps < 2 ? 2.6 + w.rnd(2) : 5 + w.rnd(5); if (++snaps >= 3) { snaps = 0; lie = 1.3; next = 9; } } }
        else if (held) { B.x += w.segs.reduce((m, s) => m + s[2] - s[0], 0); B.y += w.segs.reduce((m, s) => m + s[3] - s[1], 0); B.a += (0 - B.a) * Math.min(1, dt * 4); if (Math.hypot(B.x, B.y) < 7 && B.t > 0.7) snap(w); }
        else if (B.t > 0.16) { [B.x, B.vx] = spring(B.x, B.vx, B.tx + 1.2 * Math.sin(w.t * 1.3), 60, 6, dt); [B.y, B.vy] = spring(B.y, B.vy, B.ty + 1.8 * Math.sin(w.t * 1.7), 60, 6, dt); B.a += (B.ta - B.a) * Math.min(1, dt * 5); }
        if (B && B.done < 0 && w.let === CHUNK && w.hand.far < 12) snap(w);
      } else if ((next -= dt) < 0 && w.age > 0.5) { slash(w); if (!B) next = 6; }
    },
    draw(b, w) {
      b.A = [0.56, 0.32, 1]; b.B = [0.30, 0.12, 0.86]; b.W = [0.92, 0.84, 1]; b.key = [0.95, 0.9, 1.08]; b.edge = [0.62, 0.36, 1];
      if (B) { const q = B.q, s: Slab = { box: q, at: [len(b, B.x), -len(b, B.y), 0.03 + 0.05 * +(w.grab === CHUNK)], m: turn(0, 0, B.a), thick: 4, em: B.done >= 0 ? Math.exp(-B.done * 6) * 1.2 : 0.5 + 0.2 * Math.sin(b.t * 3), lit: 1.04 }; b.slabs([s]); const f = B.t < 0.5 ? Math.exp(-B.t * 9) : B.done >= 0 ? Math.exp(-B.done * 7) : 0; if (f > 0.02) { const y = B.ty < 0 ? q[1] + q[3] : q[1], x = B.tx < 0 ? q[0] + q[2] : q[0], g = out(seg(B.t, 0, 0.12)); for (const [a0, c0, a1, c1] of [[q[0] - 30, y, q[0] - 30 + (q[2] + 60) * g, y], [x, q[1] - 30, x, q[1] - 30 + (q[3] + 60) * g]]) b.band(Array.from({ length: 9 }, (_, i) => b.on(a0 + ((a1 - a0) * i) / 8, c0 + ((c1 - c0) * i) / 8, 0.1)), { wide: (u) => len(b, 5) * Math.sin(u * 3.14), mat: 0, k: 2.2 * f, a: b.A, w: b.W, over: true }); } }
      for (const h of H) { const z = back(h.k) * (1 + 0.35 * hump(1 - h.hit, 0, 0.25, 1) * +(h.hit > 0)), c = b.on(h.x, h.y); if (z < 0.03) continue; b.field('tear', { k: 1, x: [len(b, 46) * z, len(b, 13) * z * (1 + 0.12 * Math.sin(w.t * 1.4 + h.id)), h.id === 1 ? 1.25 : 1.95], at: [c[0], c[1]], g: 1 + 0.7 * h.hit, over: true, seed: h.id * 0.37 }); b.post.waves.push([h.x / b.w, 1 - h.y / b.h, (30 * z) / b.h, -(0.007 + 0.012 * h.hit) * z]); b.bits({ n: 50, way: 'gather', at: c, life: 1.1, r: [len(b, 22), len(b, 74)], w: 2.2, drag: 2, size: [0.004, 0.013], long: 1.7, br: 1.3 * z, fin: 0.25, fout: 0.1, seed: h.id * 7 }); }
      if (jab) { const o = H.find((h) => h.id === jab!.from)!, e = out(seg(jab.t, 0.18, 0.3)) * (1 - io(seg(jab.t, 0.62, 0.92))), c = b.on(o.x, o.y, 0.1), d: V3 = [Math.cos(jab.an), -Math.sin(jab.an), 0.22], S = len(b, 92), f = 0.72 * e; if (e > 0.02) { const m = mulM(turn(0, 0, Math.atan2(d[1], d[0]) - Math.PI / 2), turn(0.25, 0.5, 0)), u = 2 * S * f - S; hero(b, null, 'sword', { size: S, m, at: [c[0] + d[0] * u, c[1] + d[1] * u, 0.1 + 0.12 * e], out: f, em: 1.5, halo: 0.3, key: b.key, shadow: [0.05, -0.08, 0.5] }); } const s = jab.t - 0.24; if (s > 0) b.bits({ n: 110, way: 'burst', age: s, life: 0.7, at: c, dir: d, cone: 0.6, v: [0.4, 3], drag: 2.8, size: [0.004, 0.014], long: 1.8, br: 2.2, seed: jab.an }).wave(seg(s, 0, 0.35), 0.7, { at: [c[0], c[1]], w: 0.05, push: 0.03, k: 0.35 }); }
    },
    hot: (): Hot[] => [...(B && B.done < 0 && B.t > 0.5 ? [[CHUNK, B.q[0] + B.q[2] / 2 + B.x, B.q[1] + B.q[3] / 2 + B.y, 25] as Hot] : []), ...H.filter((h) => h.k > 0.6).map((h): Hot => [h.id, h.x, h.y, 26])],
    pace: (w) => (w.grab >= 0 || jab || w.age < 1.5 || (B && (B.t < 1.2 || B.done >= 0)) || H.some((h) => h.hit > 0 || h.k < 1) ? 2 : w.quiet < 20 ? 1 : 0),
  };
  function snap(w: World) { if (!B || B.done >= 0) return; B.done = 0; w.buzz('done'); w.act({ i: B.i, how: 'hop', v: 0.5 }); }
}
