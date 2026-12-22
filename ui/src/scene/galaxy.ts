// 世界 → 星系：正史是中间的太阳，别的世界线按类别一圈圈绕着它转；从谁那里分出来的，就绕着谁转。
// 剧情越多星球越大，旁边的小光点（卫星）也越多。
import type { Archive, World } from '../data/types';
import { splitName } from '../lib/format';
import { projectHue } from '../lib/derive';
import { cardIndex } from '../lib/indexes';
import { isMainWorld, rowBy, rowsOf, WORLD_GROUPS, worldGroupKey } from '../lib/lookup';
import { moonsOf } from '../components/Planet';
import { add, dotCloud, frame4, hsl, mixV, mulS, seedOf, rng, type V3 } from './gl';
import { fitDist, Orbit } from './orbit';
import { lookOf, makePlanets, type Look } from './planets';
import { ease, type Host, type Label, type Scene, type Stage } from './stage';

type Body = { w: World; look: Look; r: number; n: number; moons: number; name: string; parent: Body | null; from: Body | null; orbit: number; speed: number; phase: number; X: V3; Y: V3; pos: V3; k: number; depth: number; v: number };

export function galaxy(st: Stage, host: Host, a: Archive, pid: string, id?: string): Scene {
  const gl = st.gl, idx = cardIndex(a), pl = makePlanets(st);
  const worlds = rowsOf<World>(a, 'worlds').filter((w) => w.project_id === pid);
  const kind = (w: World) => WORLD_GROUPS.indexOf(worldGroupKey(w));
  const sorted = [...worlds].sort((x, y) => kind(x) - kind(y) || (idx.eventsPerWorld.get(y.id) || 0) - (idx.eventsPerWorld.get(x.id) || 0));
  const body = (w: World): Body => {
    const n = idx.eventsPerWorld.get(w.id) || 0, main = isMainWorld(w);
    return { w, look: lookOf(w), n, r: main ? 0.62 : 0.2 + Math.min(1, Math.log2(1 + n) / 6.8) * 0.22, moons: moonsOf(n), name: splitName(w.name)[0], parent: null, from: null, orbit: 0, speed: 0, phase: 0, X: [1, 0, 0], Y: [0, 0, 1], pos: [0, 0, 0], k: 1, depth: 0, v: 1 };
  };
  const all = sorted.map(body), by = new Map(all.map((b) => [b.w.id, b])), sun = all.find((b) => isMainWorld(b.w)) || null;
  for (const b of all) b.from = (b.w.parent_world_id && by.get(b.w.parent_world_id)) || null;

  // 谁绕着谁：爸爸不是太阳的，就绕着爸爸转（最多两层，防止绕成一团）
  const kids = new Map<Body, Body[]>();
  for (const b of all) if (b !== sun && b.from && b.from !== sun && b.from !== b && b.from.from !== b && !kids.has(b)) { let top = b.from; while (top.parent) top = top.parent; if (top !== b) { b.parent = top; (kids.get(top) || kids.set(top, []).get(top)!).push(b); } }
  kids.forEach((xs, p) => xs.forEach((b, i) => { b.r *= 0.72; b.orbit = p.r * (p.look.ring ? 2.3 : 1.25) + 0.24 + i * 0.24; b.speed = 0.5 / Math.sqrt(1 + i); b.phase = i * 2.4; b.depth = 1; b.X = [1, 0.18, 0]; b.Y = [0, 0.25, 1]; }));
  const reach = (b: Body) => { const k = kids.get(b); return k ? Math.max(...k.map((x) => x.orbit + x.r)) : b.r * (b.look.ring ? 2 : 1.1); };
  const outer = all.filter((b) => b !== sun && !b.parent);
  if (sun) sun.r += Math.min(0.55, outer.length * 0.045); // 行星多，太阳也得压得住
  let q = sun ? sun.r * 2 : 0.55, i = 0, ring = 0;
  while (i < outer.length) {
    const row: Body[] = []; let need = 0;
    // 一圈能坐几颗，看这一圈有多长
    while (i < outer.length && row.length < 3 + ring * 2) { const m = reach(outer[i]); if (row.length && need + m > 2.7 * (q + 0.4)) break; row.push(outer[i++]); need += m; }
    const pad = Math.max(...row.map(reach)); q += pad + 0.16;
    const tilt = Math.sin(ring * 2.1) * 0.13, side = Math.cos(ring * 1.7) * 0.1;
    row.forEach((b, k) => { b.orbit = q; b.speed = 0.17 / Math.pow(q, 0.9) + 0.012; b.phase = ring * 2.1 + (k / row.length) * Math.PI * 2; b.X = [1, tilt, 0]; b.Y = [0, side, 1]; });
    q += pad + 0.1; ring++;
  }
  const far = Math.max(1.6, q), hue = projectHue(rowBy(a, 'projects', pid) as never || { id: pid, code: null } as never);
  const cam = new Orbit({ yaw: 0.5, pitch: 0.62, dist: fitDist(st, far) * 0.8, from: 2.1 }, { near: 0.7, far: fitDist(st, far) * 1.5, low: 0.05, high: 1.45 });
  cam.roll = st.w < st.h ? 0.92 : 0;
  const home = cam.toDist;
  const dust = dotCloud(gl, 900, seedOf(pid), (r) => { const g = r() * Math.PI * 2, d = 0.9 + Math.pow(r(), 0.8) * far * 1.15, k = r(); return { p: [Math.cos(g) * d, (r() - 0.5) * 0.22 * (1 + d * 0.14), Math.sin(g) * d], s: 0.006 + Math.pow(r(), 6) * 0.03, c: k > 0.6 ? hsl(hue, 0.7, 0.72) : k > 0.3 ? [1, 0.92, 0.8] : hsl((hue + 40) % 360, 0.5, 0.7) }; });
  // 小行星带：夹在两圈轨道中间的碎石头，慢慢跟着转
  const rows = [...new Set(outer.map((b) => b.orbit))], belt = rows.length > 1 ? (rows[rows.length - 1] + rows[rows.length - 2]) / 2 : q + 0.25, wide = rows.length > 1 ? (rows[rows.length - 1] - rows[rows.length - 2]) * 0.2 : 0.14;
  const rocks = dotCloud(gl, 1100, seedOf(pid) + 7, (r) => { const g = r() * Math.PI * 2, d = belt + (r() + r() - 1) * wide, k = r(); return { p: [Math.cos(g) * d, (r() - 0.5) * 0.05, Math.sin(g) * d], s: 0.012 + Math.pow(r(), 5) * 0.035, c: mulS(k > 0.75 ? hsl(hue, 0.5, 0.75) : k > 0.35 ? [0.9, 0.78, 0.62] : [0.62, 0.62, 0.72], 0.75) }; });
  let seen = 0;
  let on: Body | null = null, clock = rng(seedOf(pid))() * 60;
  const sunC = sun ? hsl(sun.look.h, 0.95, 0.62) : hsl(hue, 0.7, 0.6);

  const put = (b: Body) => { if (b === sun) return; const g = b.phase + clock * b.speed, o: V3 = b.parent ? b.parent.pos : [0, 0, 0]; b.pos = add(o, add(mulS(b.X, Math.cos(g) * b.orbit), mulS(b.Y, Math.sin(g) * b.orbit))); };
  const settle = () => { for (const b of all) if (!b.parent) put(b); for (const b of all) if (b.parent) put(b); };
  settle();

  const scene: Scene = {
    mood: { c1: hsl(hue, 0.6, 0.34), c2: hsl((hue + 50) % 360, 0.6, 0.28), base: [0.018, 0.015, 0.046], k: 0.85 },
    draw(t, dt) {
      clock += dt * (on ? 0.12 : 1);
      settle();
      if (on) cam.toAt = cam.at = mixV(cam.at, on.pos, 1 - Math.exp(-dt * 5));
      cam.step(dt); cam.aim(st);
      st.sky(1);
      gl.disable(gl.DEPTH_TEST);
      st.dots(dust, { a: 0.75, spin: clock * 0.012 });
      st.dots(rocks, { a: 0.8 * (on ? 0.5 : 1), spin: clock * 0.05 });
      // 轨道和拖尾
      for (const b of all) {
        b.k = ease(b.k, on && on !== b && b.from !== on && on.from !== b ? 0.35 : 1, dt, 4);
        if (b === sun || !b.orbit) continue;
        const c = hsl(b.look.h, Math.max(0.35, b.look.s), 0.66), o: V3 = b.parent ? b.parent.pos : [0, 0, 0], g = (((b.phase + clock * b.speed) / (Math.PI * 2)) % 1 + 1) % 1;
        st.circle(o, b.orbit, b.X, b.Y, { c, a: (b === on ? 0.95 : 0.5) * b.k, w: b === on ? 1.5 : 1, tail: 3.2, head: g });
      }
      // 从哪条线分出来的：选中时连一道光
      if (on?.from) st.arc(on.from.pos, add(mulS(add(on.from.pos, on.pos), 0.5), [0, 0.5 + on.orbit * 0.16, 0]), on.pos, { c: hsl(on.look.h, 0.8, 0.74), a: 0.9, w: 1.5, flow: 3, speed: 0.5, ends: 0.08 });
      if (on) for (const b of all) if (b.from === on) st.arc(on.pos, add(mulS(add(on.pos, b.pos), 0.5), [0, 0.35, 0]), b.pos, { c: hsl(b.look.h, 0.7, 0.7), a: 0.55, flow: 3, speed: 0.5, ends: 0.08 });
      if (sun) {
        const near = on === sun ? 0.55 : 1;
        st.glow(sun.pos, 3.4, sunC, 0.34 * sun.k * near, 2.6); st.corona(sun.pos, sun.r, sunC, hsl(sun.look.h - 8, 1, 0.7), sun.k * near, 2.9);
      } else st.glow([0, 0, 0], 1.5, sunC, 0.5, 2.4);
      gl.enable(gl.DEPTH_TEST);
      const sorted = all.map((b) => ({ b, z: st.project(b.pos).z })).filter((x) => x.z > 0.12).sort((x, y) => y.z - x.z), O: V3 = [0, 0.05, 0];
      const mark = on ? st.project(on.pos).z : 0;
      for (const { b, z } of sorted) {
        // 挡在选中那颗前面的，让开
        b.v = ease(b.v, on && b !== on && z < mark - on.r * 0.5 ? 0 : 1, dt, 5);
        if (b.v < 0.02) continue;
        gl.depthMask(b.v > 0.9);
        const dim = (0.35 + 0.65 * b.k) * b.v;
        if (b !== sun) { gl.depthMask(false); st.glow(b.pos, b.r * 1.7, hsl(b.look.h, Math.max(0.3, b.look.s), 0.6), 0.34 * dim, 2.6); gl.depthMask(b.v > 0.9); }
        pl.ball(b.pos, b.r, b.look, b === sun ? add(b.pos, [0, 0, 1]) : O, b.v, t * (b === sun ? 0.03 : 0.1));
        gl.depthMask(false);
        if (b.look.ring) pl.ring(b.pos, b.r, b.look, dim);
        for (let m = 0; m < b.moons && b !== sun; m++) { const g = t * (0.8 - m * 0.18) + m * 2.2 + b.look.seed, d = b.r * (1.5 + m * 0.34); st.glow(add(b.pos, [Math.cos(g) * d, Math.sin(g) * d * 0.35, Math.sin(g) * d]), 0.045, [1, 0.96, 0.9], 0.9 * dim, 2.4); }
        gl.depthMask(true);
      }
      gl.disable(gl.DEPTH_TEST);
      if (sun) st.flare(sun.pos, sun.r * 3.4, sunC, 0.3 * sun.k * (0.9 + 0.1 * Math.sin(t * 1.3)) * (on === sun ? 0.4 : 1), 0.12);
      // 选中的那颗：迎面一圈星盘把它框住
      seen = ease(seen, on ? 1 : 0, dt, on ? 2.4 : 6);
      if (on && seen > 0.02) { const r = on.r * (on.look.ring ? 2.75 : on === sun ? 1.62 : 1.75) * (1.12 - 0.12 * seen); st.sigil(frame4(mulS(st.R, r), mulS(st.U, r), mulS(st.F, -1), on.pos), hsl(on.look.h, Math.max(0.4, on.look.s), 0.76), 0.5 * seen, { spin: t * 0.1, grow: seen * 1.15, star: 0, hole: 0.7 }); }
      for (let j = 0; j < all.length; j++) { const l = labels[j], b = all[j]; l.pos = b.pos; l.dy = (b.r * (b.look.ring ? 1.3 : 1.05)) / st.perPx(Math.max(0.2, st.project(b.pos).z)) + 5; }
    },
    pan: (dx, dy) => cam.pan(dx, dy), fling: (x, y) => cam.fling(x, y), down: () => cam.down(), up: () => cam.up(),
    pinch(k) { if (cam.pinch(k) < 0 && !on) host.enter('home', pid, pid); },
    tap(x, y) {
      let best: Body | null = null, near = Infinity;
      for (const b of all) { const p = st.project(b.pos); if (p.z < 0.1) continue; const d = Math.hypot(p.x - x, p.y - y), r = Math.max(26, (b.r * 1.15) / st.perPx(p.z)); if (d < r && d / r < near) { near = d / r; best = b; } }
      if (!best && !on) return st.meteor(x, y);
      host.pick(best ? { table: 'worlds', id: best.w.id } : null);
    },
    held(i) { if (!on || on.w.id !== i) return null; const q = st.project(on.pos), r = (on.r * 2) / st.perPx(Math.max(0.2, q.z)); return q.z > 0.2 && q.x > 0 && q.x < st.w ? { x: q.x, y: q.y, w: r, h: r, hue: on.look.h } : null; },
    lend(v) { if (!v && on && seen > 0.9) { seen = 0.4; st.burst(on.pos, hsl(on.look.h, Math.max(0.5, on.look.s), 0.72), on.r * 2.2); } },
    near(i) { const k = all.findIndex((b) => b.w.id === i); return k < 0 ? null : { prev: all[k - 1]?.w.id, next: all[k + 1]?.w.id, at: k, total: all.length }; },
    focus(i) {
      const was = on;
      on = (i && by.get(i)) || null; if (on !== was) seen = 0;
      if (on && on !== was && st.frames) st.burst(on.pos, hsl(on.look.h, Math.max(0.5, on.look.s), 0.72), on.r * 2.6);
      cam.toAt = on ? on.pos : [0, 0, 0]; cam.toDist = on ? Math.max(on.r * (on.look.ring ? 6.4 : 4.6), 0.8) : home; cam.toShift = on ? 0.36 : 0;
      // 绕到被太阳照亮的那一面
      cam.toYaw = on && on !== sun ? Math.atan2(-on.pos[0], -on.pos[2]) + 1.05 : null; cam.toPitch = on ? 0.3 : 0.62;
      labels = all.map((b) => ({ id: b.w.id, text: b.name, sub: b.n ? b.n + ' 个节点' : undefined, pos: b.pos, rank: b === sun ? 999 : b.n + (b.depth ? 0 : 200), hue: b.look.h, hide: !!on, big: b === sun }));
      scene.labels = labels;
    },
    step(d) { const i = on ? all.indexOf(on) : -1, b = all[(i + d + all.length) % all.length]; if (b) host.pick({ table: 'worlds', id: b.w.id }); },
    drop() { pl.drop(); dust.drop(); rocks.drop(); },
    probe: () => ({ kind: 'worlds', count: all.length, on: on?.w.id || null, spots: all.map((b) => ({ id: b.w.id, ...st.project(b.pos) })) }),
  };
  let labels: Label[] = [];
  scene.focus(id && by.has(id) ? id : null);
  return scene;
}
