// 火的余韵：火星像萤火虫似的在页面上飘。戳破一颗，旁边的跟着炸，一颗接一颗；手指划过去，后头就冒出一串新的。
// 几块框的角还没烧透，焦边红着，冒着小火苗。按住它捂一会儿，“嗤”地灭了，冒一缕烟；再点一下，又着了。
import { back, inn, out, seg, TAU } from '../kit';
import { clamp, type Puff, type V3 } from './scene';
import { len, props, type Toy, type World } from './stay';
import { cloud } from './stage';

type Fly = { x: number; y: number; vx: number; vy: number; z: number; ph: number; born: number; /** 引信：还有多久炸 */ fuse: number };
type Pop = { x: number; y: number; t: number; z: number; n: number };
type Coal = { /** 烧进去多深（像素） */ r: number; x: number; y: number; sx: number; sy: number; /** 多旺 */ k: number; on: boolean; /** 捂了多久 */ snuff: number; out: number; i: number; lit: number };
const RED: V3 = [1, 0.20, 0.06], ORG: V3 = [1, 0.52, 0.14], HOT: V3 = [1, 0.93, 0.74];
export function fireToy(): Toy {
  let F: Fly[] = [], P: Pop[] = [], C: Coal[] = [], chain = 0, spawn = 0, owe = 0, run = 0, since = 9, show = -1, fooled = -1, shy = 0; const SHELL: { x: number; y: number; at: number; h: number }[] = [];
  const add = (w: World, x: number, y: number, born = 0) => { if (F.length < 44) F.push({ x, y, vx: w.rnd(-20, 20), vy: w.rnd(-26, 4), z: w.rnd(4.4, 7.4), ph: w.rnd(TAU), born: -born, fuse: -1 }); };
  const light = (w: World, c: Coal) => { c.on = true; c.lit = 0; c.snuff = 0; w.buzz('tap'); };
  return {
    fresh(w) { F = []; P = []; run = 0; since = 9; show = fooled = -1; shy = 0; SHELL.length = 0; for (let i = 0; i < (w.strong ? 26 : 16); i++) add(w, w.rnd(18, w.w - 18), w.rnd(w.h * 0.16, w.h * 0.94), w.rnd(1.2)); const L = props(w, 60, 28, 14); C = []; /* 大的框先挑；小按钮、小标签烧掉一角就剩不下什么了 */ for (const { i, q } of L) { if (C.length >= (w.strong ? 6 : 4)) break; const at = (e: boolean) => (e ? q[0] + q[2] - 5 : q[0] + 5), good = (e: boolean) => w.clear(at(e), q[1] + 4, 8) && !w.inky(at(e), q[1] + 4, 10) && C.every((c) => Math.hypot(c.x - at(e), c.y - q[1]) > 130), r0 = w.rnd() < 0.5, r = good(r0) ? r0 : !r0, x = at(r); if (!good(r)) continue; C.push({ r: Math.min(31, q[3] * 0.4), x, y: q[1] + 5, sx: r ? 1 : -1, sy: -1, k: 0, on: true, snuff: 0, out: 9, i, lit: 0 }); } },
    step(w) {
      const { dt, hand: H } = w; chain = Math.max(0, chain - dt); since += dt; shy = Math.max(0, shy - dt); if (since > 0.55) run = 0;
      // 一颗带一颗响够十二下：放烟花
      if (run >= 12 && show < 0 && !shy) { show = 0; shy = 12; run = 0; w.egg('one'); SHELL.length = 0; for (let i = 0; i < 7; i++) SHELL.push({ x: w.w * (0.5 + 0.34 * (i % 2 ? 1 : -1) * w.rnd(0.35, 1) * +(i !== 6)), y: w.h * (i === 6 ? 0.36 : w.rnd(0.16, 0.56)), at: 0.35 + i * 0.36 + +(i === 6) * 0.35, h: i }); }
      if (show >= 0) { const o = show; show += dt; for (const s of SHELL) if (o < s.at && show >= s.at) { w.buzz('thud'); w.all(({ q }) => ({ how: 'hop', v: s.h === 6 ? 1.3 : 0.55, wait: Math.hypot(q[0] + q[2] / 2 - s.x, q[1] + q[3] / 2 - s.y) / 1800 })); } if (show > 4.6) show = -1; }
      // 框角全捂灭了？骗你的：憋一口气，一块儿又着起来
      if (fooled < 0 && C.length > 1 && !shy && C.every((c) => !c.on)) { fooled = 0; shy = 14; } if (fooled >= 0) { fooled += dt; if (fooled > 1.5) { fooled = -1; w.egg('two'); for (const c of C) { light(w, c); P.push({ x: c.x, y: c.y, t: 0, z: 9, n: P.length }); w.act({ i: c.i, how: 'hop', v: 1.3 }); for (let i = 0; i < 4; i++) add(w, c.x + w.rnd(-20, 20), c.y - w.rnd(4, 40)); } w.buzz('done'); } }
      for (const f of F) {
        f.born += dt; if (f.born < 0) continue; if (f.fuse >= 0) { f.fuse -= dt; continue; } const k = w.segs.length ? w.near(f.x, f.y, 70) : 0; if (k) { f.vx += H.vx * 0.05 * k; f.vy += H.vy * 0.05 * k; }
        f.vx += (Math.sin(w.t * 0.8 + f.ph) * 24 - f.vx) * dt * 1.4 + w.rnd(-1, 1) * 40 * dt; f.vy += (Math.cos(w.t * 0.63 + f.ph * 1.7) * 17 - 3 - f.vy) * dt * 1.4 + clamp(w.gust, -900, 900) * -0.05 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < 8) f.vx += 90 * dt; if (f.x > w.w - 8) f.vx -= 90 * dt; if (f.y < w.h * 0.08) f.vy += 80 * dt; if (f.y > w.h - 12) f.vy -= 90 * dt;
      }
      for (const [x, y] of w.taps) { const c = C.find((q) => Math.hypot(q.x - x, q.y - y) < 38); if (c && !c.on) { light(w, c); continue; } const f = F.filter((q) => q.born > 0 && Math.hypot(q.x - x, q.y - y) < 56).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (f) { f.fuse = 0; chain = 1; } else if (!c) for (let i = 0; i < 3; i++) add(w, x + w.rnd(-9, 9), y + w.rnd(-9, 9)); }
      // 一颗炸，旁边的跟着点着：离得越近越快
      for (const f of F) if (f.fuse <= 0 && f.fuse > -1) { const n = P.length; P.push({ x: f.x, y: f.y, t: 0, z: f.z, n }); f.z = 0; run++; since = 0; w.buzz(n > 3 ? 'thud' : 'tap'); for (const o of F) if (o.z && o.fuse < 0 && o.born > 0) { const d = Math.hypot(o.x - f.x, o.y - f.y); if (d < 98) o.fuse = 0.07 + d / 720; } for (const c of C) if (!c.on && Math.hypot(c.x - f.x, c.y - f.y) < 60) light(w, c); }
      F = F.filter((f) => f.z > 0); for (const p of P) p.t += dt; P = P.filter((p) => p.t < 1.1);
      for (const [ax, ay, bx, by] of w.segs) if ((spawn += Math.hypot(bx - ax, by - ay)) > 52) { spawn = 0; add(w, bx, by); } if (F.length < 9 && (owe += dt) > 0.7) { owe = 0; const c = w.pick(C.filter((q) => q.on)); add(w, c ? c.x : w.rnd(20, w.w - 20), c ? c.y - 8 : w.h - 8); }
      for (const c of C) { c.lit += dt; c.out += dt; const on = H.on && w.grab < 0 && Math.hypot(H.x - c.x, H.y - c.y) < 42 && H.far < 34; if (c.on && on) { c.snuff += dt; if (c.snuff > 0.55) { c.on = false; c.out = 0; w.buzz('thud'); } } else c.snuff = Math.max(0, c.snuff - dt * 2); const to = c.on ? 1 - 0.75 * clamp(c.snuff / 0.55) : 0; c.k += (to - c.k) * Math.min(1, dt * (to ? 3.2 : 9)); }
    },
    draw(b, w) {
      b.key = [1.15, 0.95, 0.8]; b.A = RED; b.B = ORG; b.W = HOT; const on = seg(w.age, 0, 0.6); b.post.heat = Math.max(b.post.heat || 0, 0);
      // 框角：焦黑一小片，边上一圈红线，几簇小火苗
      const fire: Puff[] = []; b.sheet('singe', C.slice(0, 4).flatMap((c) => [0.35 + 0.65 * c.k]), ...([0, 1, 2, 3].map((i) => (C[i] ? [C[i].x, C[i].y, out(seg(w.age, 0.1 + i * 0.1, 1.1 + i * 0.1)) * C[i].r * C[i].sx, C[i].k * (0.8 + 0.2 * Math.sin(b.t * 7 + i * 2))] : [0, 0, 0, 0])) as [number[], number[], number[], number[]]));
      for (const [j, c] of C.entries()) { const z = c.k * on; if (z > 0.05) for (let i = 0; i < 2; i++) { const s = c.r * (i ? 0.95 : 1.5) * (0.9 + 0.14 * Math.sin(b.t * 6 + i * 2 + j)) * z * (c.lit < 0.5 ? back(c.lit * 2) : 1), a = b.on(c.x - c.sx * (i ? 0.62 : 0.2) * c.r, c.y + c.r * (i ? 0.42 : 0.26) - s * 0.62, 0.08 + 0.01 * i); fire.push({ at: a, size: len(b, s), wide: 1.25, f: b.t * 25 + i * 17 + j * 31, k: i ? 0.85 : 1, seed: j * 4 + i, heat: 0.52, flip: (i + j) % 2 > 0 }); }
        const g = b.on(c.x, c.y, 0.02); if (z > 0.05) b.glow(g[0], g[1], len(b, 52), (0.26 + 0.05 * Math.sin(b.t * 9 + j)) * z, RED).bits({ n: 10, way: 'stream', at: g, dir: [0, 1, 0], cone: 0.35, box: [len(b, 16), len(b, 4), 0.05], v: [0.12, 0.5], life: 1.4, size: [0.004, 0.011], br: 1.4 * z, spr: 'ember', c: [HOT, ORG, RED], turb: 0.5, seed: j });
        if (c.out < 1.6) cloud(b, c.out, { at: b.on(c.x, c.y - 6, 0.1), n: 7, wide: len(b, 16), v: 0.55, size: len(b, 20), life: 1.5, up: 1, k: 0.6, ash: w.day ? [0.42, 0.40, 0.42] : [0.72, 0.70, 0.74], seed: j + 3 }); }
      if (fire.length) b.puffs('fire', fire, { a: RED, b: ORG, w: HOT });
      for (const f of F) { if (f.born < 0) continue; const e = out(seg(f.born, 0, 0.5)), tw = 0.62 + 0.38 * Math.sin(b.t * 2.6 + f.ph * 3), c = b.on(f.x, f.y, 0.06), hot = f.fuse >= 0 ? 2 : 1; b.glow(c[0], c[1], len(b, f.z * 3.2), 0.62 * tw * e * hot, ORG).glow(c[0], c[1], len(b, f.z * 0.95), 1.9 * tw * e * hot, HOT); }
      if (F.length) b.web(F.filter((f) => f.born > 0).map((f) => { const v = Math.hypot(f.vx, f.vy) || 1, l = Math.min(26, Math.max(0, v - 34) * 0.3); return { p: [b.on(f.x, f.y, 0.05), b.on(f.x - (f.vx / v) * l * 0.5, f.y - (f.vy / v) * l * 0.5, 0.05), b.on(f.x - (f.vx / v) * l, f.y - (f.vy / v) * l, 0.05)], k: 0.55, w: len(b, f.z * 0.42), fade: (u: number) => 1 - u }; }), { a: RED, b: ORG, w: HOT });
      if (show >= 0) for (const s of SHELL) { const f = show - s.at, c = b.on(s.x, s.y, 0.2), big = s.h === 6 ? 1.5 : 1, INK: V3[][] = [[HOT, ORG, RED], [[1, 0.95, 0.85], [1, 0.72, 0.34], [1, 0.36, 0.16]], [[1, 0.9, 0.95], [1, 0.42, 0.52], [0.9, 0.16, 0.32]]]; if (f < -0.35 || f > 2) continue; if (f < 0) { const u = 1 + f / 0.35, y = w.h + (s.y - w.h) * (1 - (1 - u) ** 2), a = b.on(s.x, y, 0.2); b.glow(a[0], a[1], len(b, 16), 1.6, HOT).bits({ n: 20, way: 'stream', at: a, dir: [0, -1, 0], cone: 0.2, box: [0.01, 0.01, 0.01], v: [0.3, 1.2], life: 0.35, size: [0.005, 0.012], br: 1.8, spr: 'ember', c: [HOT, ORG, RED], seed: s.h }); continue; }
        b.star(c[0], c[1], len(b, 110 * big), 2.6 * Math.exp(-f * 11), HOT).glow(c[0], c[1], len(b, 190 * big), 0.9 * Math.exp(-f * 5), ORG); b.post.flash = Math.max(b.post.flash, 0.05 * big * Math.exp(-f * 10)); for (const [j, v] of [2.5, 1.6].entries()) b.bits({ n: Math.round((j ? 80 : 150) * big), fixed: true, age: f, life: 1.9, at: c, dir: [0, 1, 0], cone: 3.14, v: [v * big * 0.92, v * big], drag: 2.3, grav: 0.55, size: [0.010, 0.022], long: 2.8, br: 3.1 * (0.75 + 0.25 * Math.sin(b.t * 31 + j)), spr: ['spark', 'ember'], c: INK[(s.h + j) % 3] as [V3, V3, V3], tw: 0.5, seed: s.h * 9 + j }); }
      const boom: Puff[] = []; for (const p of P) { const c = b.on(p.x, p.y, 0.14), z = 1 + 0.05 * p.z; if (p.t < 0.75) boom.push({ at: c, size: len(b, 27 * z) * (0.5 + 0.6 * out(p.t * 2)), f: 4 + p.t * 62, k: 1 - inn(seg(p.t, 0.45, 0.75)), seed: p.x, heat: 1.35, smoke: 0.35, rot: p.y }); b.star(c[0], c[1], len(b, 40), 1.7 * Math.exp(-p.t * 17), HOT).glow(c[0], c[1], len(b, 74), 0.8 * Math.exp(-p.t * 8), ORG).bits({ n: 26, fixed: true, age: p.t, life: 1, at: c, dir: [0, 1, 0.2], cone: 3.14, v: [0.3, 1.9], drag: 2.4, grav: 1.1, size: [0.005, 0.014], long: 1.7, br: 2.1, spr: ['spark', 'ember'], c: [HOT, ORG, RED], seed: p.x + p.y }); }
      if (boom.length) b.puffs('boom', boom, { a: RED, b: ORG, w: HOT, ash: [0.2, 0.17, 0.16], sun: [1.2, 0.8, 0.6] });
    },
    coals: () => C.map((c) => [c.x, c.y]),
    pace: (w) => (P.length || show >= 0 || fooled >= 0 || chain > 0 || w.age < 1.5 || w.hand.on || C.some((c) => c.out < 1.6 || c.lit < 0.8) ? 2 : w.quiet < 22 ? 1 : 0),
  };
}
