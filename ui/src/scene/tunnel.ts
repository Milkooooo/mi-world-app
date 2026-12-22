// 时间线 → 时光隧道：一条世界线是一条往深处盘旋的光带，每段剧情是带子上的一张票根，旁边有一圈光门。
// 往上推就往前飞，甩一下能连飞好几段；别的世界线是旁边并行的光带，从上面那排名字换过去。
import type { Archive, TimelineEvent, World } from '../data/types';
import { projectRank, withUserOrder } from '../lib/derive';
import { cardText } from '../lib/format';
import { rowsOf, storyOrder } from '../lib/lookup';
import { clamp } from '../motion/spring';
import { buzz } from '../motion/haptic';
import { motionLevel } from '../motion/level';
import { orderLabel } from '../views/details';
import { add, dotCloud, frame4, hsl, makeCard, makeTex, mixV, mulS, norm, putPrint, sub, type V3 } from './gl';
import { board, TICKET, ticket } from './paint';
import { lookOf } from './planets';
import { printer } from './press';
import { ease, easeV, type Host, type Scene, type Stage } from './stage';

const RX = 0.82, RY = 1.5, TURN = 0.86, GAP = 1.55, SLOTS = 14, IN: V3 = [0, 0, -1];
/** 这个项目里有剧情的世界线，按时间线页排的先后 */
export function threads(a: Archive, pid: string): { w: World; rows: TimelineEvent[] }[] {
  const rank = projectRank(a), by = new Map<string, TimelineEvent[]>();
  for (const e of rowsOf<TimelineEvent>(a, 'timeline_events')) if (e.project_id === pid) { const k = String(e.world_id || ''); (by.get(k) || by.set(k, []).get(k)!).push(e); }
  const ws = withUserOrder(rowsOf<World>(a, 'worlds').filter((w) => by.has(w.id)), a.sortPrefs, 'worlds', 'timeline-' + pid, (w) => rank(w.project_id) + w.name);
  const known = new Set(ws.map((w) => w.id)), loose = [...by].filter(([k]) => !known.has(k)).flatMap(([, v]) => v);
  return [...ws, ...(loose.length ? [{ id: 'unassigned', name: '世界尚未确定', project_id: pid } as World] : [])]
    .map((w) => ({ w, rows: withUserOrder(w.id === 'unassigned' ? loose : by.get(w.id)!, a.sortPrefs, 'timeline_events', w.id, (e) => storyOrder(e)) }));
}
/** 一开始看哪条：剧情最多的 */
export const mainThread = (xs: { w: World; rows: TimelineEvent[] }[], id?: string) => xs.find((x) => x.w.id === id || x.rows.some((e) => e.id === id)) || [...xs].sort((x, y) => y.rows.length - x.rows.length)[0];

export function tunnel(st: Stage, host: Host, a: Archive, pid: string, id?: string): Scene {
  const gl = st.gl, all = threads(a, pid), me = mainThread(all, id), rows = me?.rows || [], n = rows.length;
  const hue = me ? lookOf(me.w).h : 262, C = hsl(hue, 0.75, 0.7), card = makeCard(gl);
  const at = (s: number, k = 1): V3 => { const g = s * TURN; return [Math.cos(g) * RX * k, Math.sin(g) * RY * k, -s * GAP]; };
  const others = all.filter((x) => x !== me).slice(0, 6).map((x, i) => ({ ...x, hue: lookOf(x.w).h, phase: 1.2 + i * 1.35, r: 2.5 + (i % 3) * 0.5, turn: 0.2 + (i % 2) * 0.06 }));
  const dust = dotCloud(gl, 700, 91, (r) => ({ p: [(r() - 0.5) * 9, (r() - 0.5) * 11, (r() - 0.5) * 18], s: 0.012 + Math.pow(r(), 6) * 0.05, c: r() > 0.5 ? hsl(hue, 0.6, 0.8) : [1, 0.94, 0.86] }));
  const [cv] = board(2, 2);
  const slots = Array.from({ length: SLOTS }, () => ({ i: -1, next: -1, tex: makeTex(gl, cv, { mip: true }) }));
  let pos = clamp(rows.findIndex((e) => e.id === id), 0, Math.max(0, n - 1)), to = pos, v = 0, held = false, cur = -1, told = 0, eye: V3 | null = null, look: V3 = [0, 0, 0];
  if (motionLevel() === 'full') pos -= 5;

  let ring = 0, rang = -1; // 走到一段：那扇光门亮一下
  const GOLD: V3 = [0.95, 0.76, 0.42], C1 = mixV(hsl(hue, 0.6, 0.4), hsl(258, 0.7, 0.42), 0.62), C2 = mixV(hsl((hue + 250) % 360, 0.65, 0.42), hsl(212, 0.75, 0.42), 0.6), ink = mixV(C, GOLD, 0.6);
  const put = (i: number): WebGLTexture | null => {
    const s = slots[i % SLOTS];
    if (s.i === i) return s.tex;
    return null;
  };
  let palm: { x: number; y: number; w: number } | null = null, lent = false;
  const stub = (i: number) => { const e = rows[i]; return { no: String(i + 1), title: e.title, tag: [orderLabel(e), e.objective_time_label].filter(Boolean).join(' · '), text: cardText(e.summary, 120), hue: (hue + (i * 7) % 24 - 16 + 360) % 360 }; };
  // 票根在后台印，从眼前这一段往远处印；飞过头了的，印好也不贴
  const ahead = () => { const c = cur < 0 ? clamp(Math.round(to), 0, Math.max(0, n - 1)) : cur; return [c, c + 1, c + 2, c - 1, c + 3, c + 4, c + 5, c + 6, c + 7, c + 8, c + 9, c + 10].filter((i) => i >= 0 && i < n); };
  const deck = printer<number>(4, () => { const i = ahead().find((x) => slots[x % SLOTS].i !== x && slots[x % SLOTS].next !== x); if (i === undefined) return null; slots[i % SLOTS].next = i; return { key: i, job: { kind: 'ticket', o: stub(i) } }; },
    (i, p) => { const s = slots[i % SLOTS]; if (s.next !== i) return; putPrint(gl, s.tex, p); s.i = i; s.next = -1; });
  const tell = (force = false) => {
    const i = clamp(Math.round(pos), 0, n - 1);
    if (!n || i === cur || (!force && Math.abs(v) > 6 && st.time - told < 0.12)) return;
    cur = i; told = st.time;
    host.tell({ at: i, total: n }); host.pick({ table: 'timeline_events', id: rows[i].id });
  };

  const scene: Scene = {
    prep() { deck.turn(8); return ahead().slice(0, 7).every((i) => put(i)); },
    mood: { c1: mixV(hsl(hue, 0.6, 0.34), hsl(258, 0.7, 0.36), 0.6), c2: hsl((hue + 250) % 360, 0.6, 0.3), base: [0.02, 0.014, 0.05], k: 0.75 },
    draw(t, dt) {
      if (!held) {
        if (Math.abs(v) > 0.4) { pos += v * dt; v *= Math.exp(-dt * 2.1); to = clamp(Math.round(pos + v * 0.3), 0, Math.max(0, n - 1)); if (pos < -0.4 || pos > n - 0.6) v *= Math.exp(-dt * 14); }
        else { v = 0; pos = ease(pos, to, dt, Math.abs(to - pos) > 8 ? 2.6 : 5); }
      }
      if (Math.abs(to - pos) < 6 || held) tell();
      // 镜头沿着带子内侧飞，正看着的那张停在画面上半部分
      const e: V3 = add(at(pos - 0.2, 0.3), [0, -0.25, GAP * 2.15]), c = at(pos), L = add(c, [0, -0.3 * GAP * 2.15 * Math.tan(0.475), 0]);
      eye = e; look = st.frames && held ? L : easeV(look[2] ? look : L, L, dt, 12);
      st.camera(e, look, 0.95);
      st.sky(0.7);
      gl.disable(gl.DEPTH_TEST);
      const speed = Math.min(1, Math.abs(held ? 0 : v) / 26 + Math.max(0, Math.abs(to - pos) - 3) / 26);
      st.rush = motionLevel() === 'full' ? speed * 0.8 : 0; st.rushC = C;
      const go = motionLevel() === 'full' ? clamp(Math.abs(v) / 14 + Math.abs(to - pos) / 9, 0, 1) : 0;
      st.wall(3.5, e[2] + 2, 34, C1, C2, 0.62, go);
      // 尽头那座大钟：翻一段走一小时，分针跟着转一整圈
      const turn = pos * Math.PI * 2;
      st.dial(frame4([7.4, 0, 0], [0, 7.4, 0], [0, 0, 1], [0, 0, e[2] - 25]), ink, GOLD, 0.4, (pos / 12) * Math.PI * 2 + 0.4, turn + 1.2 + Math.sin(t * 2) * 0.004);
      st.glow([0, 0, e[2] - 26], 9, C1, 0.5, 1.8);
      st.dots(dust, { wrap: [9, 11, 18], a: 0.9 });
      // 停到一段上：光门亮一下、溅几点火星
      const here = clamp(Math.round(pos), 0, Math.max(0, n - 1));
      if (n && !held && Math.abs(v) < 1 && Math.abs(pos - here) < 0.06 && here !== rang) { if (rang !== -1) { ring = 1; st.burst(add(at(here), [0, -0.5, 0.05]), C, 0.95); buzz('tick'); } rang = here; }
      if (rang >= 0 && Math.abs(pos - rang) > 0.5) rang = -2; // 走开了，再回来还会亮
      ring = ease(ring, 0, dt, 2.4);
      for (const o of others) {
        const z = Math.floor(pos) - 3, m = Math.max(n, 14);
        st.helix([0, 0, 0], [o.r, 0, 0], [0, o.r * 1.2, 0], IN, Math.max(-2, z), Math.min(m + 4, z + 24), o.turn, o.phase, GAP, { c: hsl(o.hue, 0.65, 0.66), a: 0.34, w: 1.4, ends: 0.2, flow: 3, speed: 0.12 });
        for (let j = 0; j < 9; j++) { const s = Math.ceil(pos - 1) + j * 2; if (s < 0) continue; const g = s * o.turn + o.phase; st.glow([Math.cos(g) * o.r, Math.sin(g) * o.r * 1.2, -s * GAP], 0.12, hsl(o.hue, 0.8, 0.75), 0.6 * (1 - j / 9), 2.2); }
      }
      const z0 = Math.max(-1.5, pos - 2.5), z1 = Math.min(n + 0.5, pos + 13);
      if (z1 > z0) {
        st.helix([0, -0.66, 0], [RX, 0, 0], [0, RY, 0], IN, z0, z1, TURN, 0, GAP, { c: mixV(C, GOLD, 0.3), a: 0.8, w: 2.2, ends: 0.12, flow: 5, speed: 0.4 });
        st.helix([0.06, -0.72, 0], [RX, 0, 0], [0, RY, 0], IN, z0, z1, TURN, 0.03, GAP, { c: hsl((hue + 36) % 360, 0.7, 0.7), a: 0.34, w: 1.2, ends: 0.12 });
        st.helix([-0.06, -0.6, 0], [RX, 0, 0], [0, RY, 0], IN, z0, z1, TURN, -0.03, GAP, { c: hsl((hue + 330) % 360, 0.7, 0.75), a: 0.34, w: 1.2, ends: 0.12 });
      }
      // 从远到近画：光门、票根
      deck.turn(2);
      for (let i = Math.min(n - 1, Math.ceil(pos + 11)); i >= Math.max(0, Math.floor(pos - 1.5)); i--) {
        const d = i - pos, near = clamp(1 - Math.abs(d), 0, 1), p = at(i), far = clamp(1 - (d - 5) / 6, 0, 1), gone = clamp((d + 0.92) / 0.6, 0, 1), k = far * gone;
        st.circle([0, 0, p[2]], 2.05, [1, 0, 0], [0, 1.28, 0], { c: hsl((hue + (i * 7) % 24 - 16 + 360) % 360, 0.7, 0.7), a: (0.14 + near * 0.4) * k, w: 1 + near, flow: 1, speed: 0.08 });
        if (near > 0.02 || d < 3) st.sigil(frame4([2.2, 0, 0], [0, 2.2 * 1.28, 0], [0, 0, 1], [0, 0, p[2]]), mixV(ink, [1, 1, 1], ring * near * 0.5), (0.05 + near * 0.17 + ring * near * 0.8) * k, { spin: t * 0.05 * (i % 2 ? 1 : -1) + i, star: 0, hole: 0.69 });
        const tex = put(i);
        if (k <= 0) continue;
        st.glow(add(p, [0, 0, -0.05]), 1.05, C, (0.12 + near * 0.3) * k, 2.4);
        if (!tex) continue;
        // 卡片朝着镜头，还没飞到的稍微侧着身
        const F = norm(sub(e, p)), sway = (1 - near) * 0.5 * Math.sin(i * TURN + 1.1), X = norm([F[2] * Math.cos(sway) + F[0] * Math.sin(sway), 0, -F[0] * Math.cos(sway) + F[2] * Math.sin(sway)]), Z = norm([F[0], F[1] * 0.5, F[2]]), Y: V3 = norm([Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]]);
        const w = 0.68 + near * 0.05, h = w * TICKET[1] / TICKET[0], bob = Math.sin(t * 0.9 + i) * 0.02;
        if (i === cur) { const q = st.project(add(p, [0, bob, 0])); palm = { x: q.x, y: q.y, w: (w * 2) / st.perPx(Math.max(0.2, q.z)) }; if (lent) continue; }
        card.draw(st.V, st.P, e, frame4(mulS(X, w), mulS(Y, h), Z, add(p, [0, bob, 0])), tex, { size: [w, h], c: mulS(ink, 0.5 + 0.35 * near), a: k * st.fade, rad: 0.05, edge: 0.0045 + near * 0.0015, foil: near * 0.5, time: t, lit: 0.62 + near * 0.38 });
      }
    },
    pan(dx, dy) { const d = Math.abs(dy) > Math.abs(dx) ? dy : dx; pos = clamp(pos - d * 0.0105, -0.6, n - 0.4); to = clamp(Math.round(pos), 0, Math.max(0, n - 1)); v = 0; },
    fling(vx, vy) { const f = Math.abs(vy) > Math.abs(vx) ? vy : vx; v = clamp(-f * 0.0105, -46, 46); if (Math.abs(v) < 5) { to = clamp(Math.round(pos) + (Math.abs(f) > 160 ? -Math.sign(f) : 0), 0, n - 1); v = 0; } },
    down() { held = true; v = 0; }, up() { held = false; },
    tap(x, y) {
      let hit = -1, near = Infinity;
      for (let i = Math.max(0, Math.ceil(pos - 0.6)); i < Math.min(n, pos + 9); i++) { const p = st.project(at(i)), w = 0.72 / st.perPx(Math.max(0.3, p.z)); if (p.z > 0.3 && Math.abs(p.x - x) < w && Math.abs(p.y - y) < w * 0.66 && p.z < near) { near = p.z; hit = i; } }
      if (hit >= 0) { if (hit === Math.round(pos)) host.open({ table: 'timeline_events', id: rows[hit].id }); else to = hit; return; }
    },
    // 时间线上总有一张是当前的，“选中”就是飞到那一张
    focus(i, now) { const k = rows.findIndex((e) => e.id === i); if (k < 0) return; if (now) { pos = to = k; v = 0; rang = k; cur = k; host.tell({ at: k, total: n }); } else if (k !== cur) to = k; },
    held(i) { return n && rows[cur]?.id === i && palm && Math.abs(pos - cur) < 0.4 ? { ...palm, h: (palm.w * TICKET[1]) / TICKET[0], round: palm.w * 0.035, hue, depth: st.h / 2 / st.tan, hinge: 'top', face: () => { const [c, g] = board(...TICKET); ticket(g, stub(cur)); return c; } } : null; },
    lend(on) { if (lent && !on && n) { ring = 1; st.burst(add(at(clamp(cur, 0, n - 1)), [0, -0.5, 0.05]), C, 0.8); } lent = on; },
    near(i) { const k = rows.findIndex((e) => e.id === i); return k < 0 ? null : { prev: rows[k - 1]?.id, next: rows[k + 1]?.id, at: k, total: n }; },
    step(d) { v = 0; to = clamp(Math.round(to) + d, 0, Math.max(0, n - 1)); },
    jump(k) { v = 0; to = clamp(k, 0, Math.max(0, n - 1)); if (motionLevel() === 'off') pos = to; tell(true); },
    drop() { deck.drop(); card.drop(); dust.drop(); slots.forEach((s) => gl.deleteTexture(s.tex)); },
    probe: () => ({ kind: 'timeline', count: n, at: cur, pos, world: me?.w.id, eye }),
  };
  return scene;
}
