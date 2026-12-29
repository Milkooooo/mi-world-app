// 电的余韵：每块框都是一盏灯。点一下就亮，电还会自己顺着框往旁边跳，带亮离得最近的两盏；捏住那团静电拖着走，路过哪块哪块亮。
// 亮了的不会被点灭。有一盏接触不良，一直在闪，拍它一下就好；只剩它一盏的时候它自己也会好。
// 全亮了，整张页面通电，一圈电流跑到底，亮堂堂地待上一会儿——然后跳闸，一盏一盏灭掉，从头再来。
// 彩蛋：手指别抬，一笔划过五个框，剩下的一口气全亮——劲儿太大，当场跳闸；那团静电连着戳五下，它急了，啪地电你一下。
import { hump, io, out, seg } from '../kit';
import { creep, flash, path, snaps } from './arcs';
import { clamp, type Line, type V3 } from './scene';
import { len, props, spring, type Hot, type Prop, type Toy, type World } from './stay';

type Lamp = Prop & { /** 亮着没有 */ on: boolean; k: number; /** 刚被点亮多久 */ t: number; bad: boolean; off: number; /** 电正往这儿跳，还有多久到（没有就是 -1） */ due: number };
const BALL = 1, SURGE = 1.9, GLOW = 8;
export function boltToy(): Toy {
  let L: Lamp[] = [], full = -1, trip = -1, zap = 0, idle = 0, spark: { a: [number, number]; z: [number, number]; t: number; id: number }[] = [], n = 1, lone = 0, last: Lamp[] = [], stroke = new Set<number>(), over = false, cool = 0, pokes: number[] = [], bang = 9;
  const Q = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, up: 0 };
  const corners = (q: Prop['q']): [number, number][] => [[q[0], q[1]], [q[0] + q[2], q[1]], [q[0] + q[2], q[1] + q[3]], [q[0], q[1] + q[3]]], near = (q: Prop['q'], x: number, y: number) => Math.hypot(Math.max(q[0] - x, 0, x - q[0] - q[2]), Math.max(q[1] - y, 0, y - q[1] - q[3]));
  const mid = (q: Prop['q']): [number, number] => [q[0] + q[2] / 2, q[1] + q[3] / 2], tie = (q: Prop['q'], x: number, y: number) => corners(q).sort((a, d) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(d[0] - x, d[1] - y))[0], seen = (w: World, l: Lamp) => l.q[1] + l.q[3] > w.roll + 12 && l.q[1] < w.roll + w.h - 12;
  /** 亮一盏；hand：是手点的（不是电自己跳过去的），那就再带两盏 */
  const light = (w: World, l: Lamp, x: number, y: number, hand: boolean) => {
    const was = l.on; if (l.bad) { l.bad = false; w.buzz('thud'); w.act({ i: l.i, how: 'hop', v: 0.6 }); } l.on = true; l.t = 0; l.due = -1; if (!hand) return;
    const rest = L.filter((q) => !q.on && q.due < 0 && seen(w, q)), good = rest.filter((q) => !q.bad); /* 只剩接触不良的那盏了，电也往它那儿跳 */ (good.length ? good : rest).sort((a, c) => near(a.q, x, y) - near(c.q, x, y)).slice(0, was ? 3 : 2).forEach((q, i) => { q.due = 0.10 + 0.11 * i; const c = tie(q.q, x, y); spark.push({ a: [x, y], z: c, t: -q.due + 0.05, id: n++ }); });
  };
  /** 那团静电歇在哪儿：离得最近的框沿上，不压着按钮 */
  const perch = (w: World, x: number, y: number) => { let d = 1e9; Q.px = clamp(x, 30, w.w - 30); Q.py = clamp(y, w.roll + 70, w.roll + w.h - 70); for (const { q } of L) { const cx = clamp(x, q[0] + 22, q[0] + q[2] - 22), cy = Math.abs(y - q[1]) < Math.abs(y - q[1] - q[3]) ? q[1] : q[1] + q[3], e = Math.hypot(cx - x, cy - y); if (cy > w.roll + 60 && cy < w.roll + w.h - 50 && cx > 26 && cx < w.w - 26 && e < d && w.clear(cx, cy, 14)) { d = e; Q.px = cx; Q.py = cy; } } };
  return {
    fresh(w) {
      const old = last.map((l) => ({ x: l.q[0], y: l.q[1] - w.slid, z: l.q[2] })); L = props(w, 34, 20, w.strong ? 18 : 14).map((p) => ({ ...p, on: false, k: 0, t: 9, bad: false, off: 0, due: -1 }));
      /* 同一份档案滑远了又回来：亮着的还亮着 */ if (!w.strong && old.length) for (const l of L) if (old.some((o) => Math.abs(o.x - l.q[0]) < 6 && Math.abs(o.y - l.q[1]) < 6 && Math.abs(o.z - l.q[2]) < 6)) { l.on = true; l.k = 1; }
      const c = L.filter((l) => l.q[2] > 80 && !l.on), b = w.pick(c.length ? c : L.filter((l) => !l.on)); if (b && L.length > 3) b.bad = true; full = trip = -1; spark = []; idle = 0.4; lone = 0; stroke.clear(); over = false; pokes = []; bang = 9; if (w.strong) L.forEach((l, i) => { if (i % 3 === 0 && !l.bad) { l.on = true; l.k = 1; } });
      const far = !Q.up; perch(w, w.w * 0.74, w.h * 0.52); if (far) { Q.x = w.w * 0.74; Q.y = w.h * 0.3; } else { Q.x = Q.px; Q.y = Q.py; } Q.vx = Q.vy = 0;
    },
    step(w) {
      const { dt, hand: H } = w, held = w.grab === BALL; zap = Math.max(0, zap - dt); const live = full < 0 && trip < 0; Q.up = Math.min(1, Q.up + dt * 1.4);
      if (held) { const ox = Q.x, oy = Q.y; Q.x += (H.x - Q.x) * Math.min(1, dt * 22); Q.y += (H.y - Q.y) * Math.min(1, dt * 22); Q.vx = (Q.x - ox) / dt; Q.vy = (Q.y - oy) / dt; } else { [Q.x, Q.vx] = spring(Q.x, Q.vx, Q.px, 34, 8, dt); [Q.y, Q.vy] = spring(Q.y, Q.vy, Q.py + 1.5 * Math.sin(w.t * 2.1), 34, 8, dt); } if (w.let === BALL) perch(w, Q.x, Q.y); cool = Math.max(0, cool - dt); bang += dt;
      // 戳它：一两下没事，五下它就急了
      if (w.let === BALL && H.far < 12) { pokes = [...pokes.filter((t) => w.t - t < 3.2), w.t]; for (let i = 0; i < pokes.length; i++) { const a = w.rnd(6.283), r = 26 + 14 * pokes.length; spark.push({ a: [Q.x, Q.y], z: [Q.x + Math.cos(a) * r, Q.y + Math.sin(a) * r], t: 0, id: n++ }); } if (pokes.length >= 5) { pokes = []; bang = 0; w.egg('two'); w.all(({ q }) => ({ how: 'hop', v: 1.5, wait: Math.hypot(q[0] + q[2] / 2 - Q.x, q[1] + q[3] / 2 - Q.y) / 2600 })); for (const l of L) { const c = tie(l.q, Q.x, Q.y); spark.push({ a: [Q.x, Q.y], z: c, t: -w.rnd(0.12), id: n++ }); if (live) l.due = 0.05 + w.rnd(0.2); } } else w.buzz('tap'); }
      // 一笔划过几个框了
      if (!H.on) stroke.clear(); else if (live && !cool) { for (const l of L) if (w.segs.some(([ax, ay, bx, by]) => near(l.q, bx, by) <= 12 || near(l.q, (ax + bx) / 2, (ay + by) / 2) <= 12)) stroke.add(l.i); if (stroke.size >= 5 && H.far > 150) { stroke.clear(); over = true; cool = 14; L.forEach((l) => { if (!l.on) { l.due = w.rnd(0.02, 0.34); l.bad = false; } }); } }
      // 手指（或者那团静电）路过的都亮；不用正好压在线上，擦着边也算
      if (live) for (const l of L) { if (l.on) continue; const r = held ? 20 : 10; if (w.segs.some(([ax, ay, bx, by]) => near(l.q, bx, by) <= r || near(l.q, (ax + bx) / 2, (ay + by) / 2) <= r)) { const bad = l.bad; light(w, l, H.x, H.y, false); if (!bad) w.buzz('tick'); } }
      // 点：点在哪盏上哪盏亮；点在空处，离得最近的那盏亮；点在已经亮了的上头，电就从这儿再跳出去三盏
      if (live) for (const [x, y] of w.taps) { const all = L.filter((q) => seen(w, q)), l = all.filter((q) => near(q.q, x, y) < 8).sort((a, c) => +a.on - +c.on || a.q[2] * a.q[3] - c.q[2] * c.q[3])[0] || all.sort((a, c) => near(a.q, x, y) - near(c.q, x, y))[0]; if (l) { if (!l.bad) w.buzz('tap'); light(w, l, x, y, true); } }
      if (full >= 0) for (const [x, y] of w.taps) for (const l of L) if (near(l.q, x, y) < 90) l.t = Math.min(l.t, 0.05);
      for (const l of L) { l.t += dt; if (l.due >= 0 && (l.due -= dt) < 0) { l.due = -1; if (live && !l.on) { light(w, l, 0, 0, false); w.buzz('tick'); } } const want = l.on ? 1 : l.bad ? (Math.sin(w.t * 31) + Math.sin(w.t * 17.3) > 0.7 ? 0.75 : 0.05) : 0; l.k += (want - l.k) * Math.min(1, dt * (l.bad ? 40 : 9)); }
      const all = L.filter((l) => seen(w, l)), left = all.filter((l) => !l.on); /* 就剩那盏接触不良的：闪两下，自己好了 */ lone = live && left.length === 1 && left[0].bad ? lone + dt : 0; if (lone > 1.1) { const [x, y] = mid(left[0].q); light(w, left[0], x, y, false); lone = 0; }
      if (live && all.length > 1 && !left.length && all.every((l) => l.t > 0.12)) { full = 0; w.buzz('done'); } if (full >= 0) { const o = full; full += dt; if (o < SURGE * 0.5 && full >= SURGE * 0.5) for (const l of all) w.act({ i: l.i, how: 'hop', v: 0.35, wait: 0.05 * w.rnd() }); if (full > SURGE + (over ? 0.5 : GLOW)) { if (over) { over = false; w.egg('one'); } full = -1; trip = 0; L.forEach((l, i) => (l.off = 0.12 * i + w.rnd(0.1))); w.buzz('thud'); } }
      if (trip >= 0) { trip += dt; for (const l of L) if (l.on && trip > l.off) { l.on = false; if (seen(w, l)) w.buzz('tick'); } if (L.every((l) => !l.on) && trip > 0.5) { trip = -1; const b = w.pick(all.filter((l) => l.q[2] > 80)); if (b && all.length > 3) b.bad = true; } }
      // 闲着的时候，静电自己在两个框角之间跳一下；全亮了就跳得勤
      if ((idle -= dt) < 0 && L.length > 1) { idle = w.rnd(0.5, 2.2) * (full >= 0 ? 0.22 : w.strong ? 0.6 : 1); const a = w.pick(L)!, c = L.filter((q) => q !== a).map((q) => { let d = 1e9, e: [[number, number], [number, number]] = [[0, 0], [0, 0]]; for (const s of corners(a.q)) for (const z of corners(q.q)) { const f = Math.hypot(s[0] - z[0], s[1] - z[1]); if (f < d && f > 5) { d = f; e = [s, z]; } } return { d, e }; }).sort((s, z) => s.d - z.d)[0]; if (c && c.d < 170) spark.push({ a: c.e[0], z: c.e[1], t: 0, id: n++ }); }
      for (const s of spark) s.t += dt; spark = spark.filter((s) => s.t < 0.45); if (H.on) zap = 0.3; last = L.filter((l) => l.on);
    },
    draw(b, w) {
      b.key = [1, 0.96, 1.1]; const on = seg(w.age, 0, 0.7), W: Line[] = [], T = (p: [number, number], z = 0): V3 => b.on(p[0], p[1], z), H = w.hand, surge = full >= 0 && full < SURGE ? full / SURGE : -1, bright = full >= SURGE ? 1 - seg(full, SURGE + GLOW - 0.6, SURGE + GLOW) : 0, wait_ = L.filter((l) => !l.on && seen(w, l)).length;
      for (const l of L) {
        const q = l.q, hit = Math.exp(-l.t * 5) * +(l.t < 1.4), fl = l.on ? 0.92 + 0.08 * Math.sin(b.t * 23 + l.i) : 1, k = Math.max(l.k * fl, /* 就剩两三盏了：没亮的一明一暗招呼你 */ !l.on && !l.bad && wait_ < 4 ? 0.12 + 0.12 * Math.sin(b.t * 4 + l.i) : 0) * on; const sw = bright * (0.35 + 0.25 * Math.sin(b.t * 2.6 - (q[1] / w.h) * 5)) + surge >= 0 ? Math.exp(-(((q[1] + q[3] / 2) / w.h - surge * 1.5 + 0.2) ** 2) * 40) * 2.4 : 0;
        for (const p of b.rim(q, null, 1, 0.5)) { W.push({ p, k: 0.06 * on + 0.30 * k + 0.9 * hit + 0.7 * sw, w: len(b, 1.5 + 1.1 * hit + 0.7 * sw) }); if (k > 0.3 || sw > 0.2) { /* 一小截特别亮的绕着框跑 */ const m = p.length, a = ((b.t * (0.16 + 60 / (q[2] + q[3])) + l.i * 0.37) % 1) * m, g: V3[] = Array.from({ length: Math.min(6, m) }, (_, j) => p[(Math.floor(a) + j) % m]); W.push({ p: g, k: 1.2 * k + 0.7 * sw, w: len(b, 2.7), fade: (f) => f * (1 - f) * 4 }); } }
        if (k > 0.05) { const c = T([q[0] + q[2] / 2, q[1] + q[3] / 2]); b.bits({ n: 1, fixed: true, way: 'orbit', at: c, r: [0, 0], size: [len(b, Math.min(170, q[2] * 0.62)), len(b, Math.min(170, q[2] * 0.62))], br: (0.055 + 0.16 * hit) * k, c: [b.A, b.A, b.A] }); }
      }
      // 指尖搭出去的电丝
      if (H.on) { const N = L.flatMap((l) => corners(l.q).map((c) => ({ c, d: Math.hypot(c[0] - H.x, c[1] - H.y) }))).filter((s) => s.d > 12 && s.d < 190).sort((s, z) => s.d - z.d).slice(0, 5), a = T([H.x, H.y], 0.05); if (N.length) W.push(...creep(b, N.slice(0, 3).map((s): [V3, V3] => [a, T(s.c)]), { k: 1.1, amp: 0.16, w: len(b, 4), seed: 3 }), ...snaps(b, 2, 0.24, (id) => { const s = N[Math.floor(b.r(id, 91) * N.length)]; return [a, T(s.c)]; }, { k: 1.5, fork: 2, amp: 0.2, w: len(b, 5), seed: 8 })); b.glow(a[0], a[1], len(b, 46), 0.55, b.A).star(a[0], a[1], len(b, 26), 0.8 + 0.4 * Math.sin(b.t * 40)); }
      for (const s of spark) { if (s.t < 0) continue; const f = flash(s.t, s.id), a = T(s.a, 0.03), z = T(s.z, 0.03); if (f > 0.02) { W.push({ p: path(b, a, z, s.id, 0.22), k: 1.7 * f, w: len(b, 4) }); b.star(z[0], z[1], len(b, 22), 1.3 * f).star(a[0], a[1], len(b, 16), f); } }
      // 那团静电：一小团白紫的，毛毛地往外冒细电丝，拽着附近的框角
      { const u = out(Q.up) * on, c = T([Q.x, Q.y], 0.06), held = w.grab === BALL, beat = 0.5 + 0.5 * Math.sin(b.t * 5.1); b.glow(c[0], c[1], len(b, 40 + 6 * beat), (0.42 + 0.2 * +held) * u, b.A).glow(c[0], c[1], len(b, 13), 1.5 * u, b.W).star(c[0], c[1], len(b, 20 + 6 * beat), (0.9 + 0.5 * beat) * u);
        W.push(...snaps(b, held ? 5 : 3, held ? 0.10 : 0.16, (id) => { const a = b.r(id, 93) * 6.283, r = len(b, 15 + 13 * b.r(id, 94)); return [c, [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]]]; }, { k: 1.25 * u, fork: 2, amp: 0.3, w: len(b, 3), seed: 21 })); if (!H.on && surge < 0) { const near_ = L.flatMap((l) => corners(l.q).map((p) => ({ p, d: Math.hypot(p[0] - Q.x, p[1] - Q.y) }))).filter((p) => p.d > 14 && p.d < 130).sort((s, z) => s.d - z.d).slice(0, 2); if (near_.length) W.push(...snaps(b, 1, 0.3, (id) => [c, T(near_[id % near_.length].p)], { k: 0.9 * u, fork: 1, amp: 0.2, w: len(b, 3.4), seed: 31 })); } }
      if (bang < 0.5) { const e = Math.exp(-bang * 9), c = T([Q.x, Q.y], 0.1); b.post.flash = Math.max(b.post.flash, 0.16 * e); b.star(c[0], c[1], len(b, 150), 2.6 * e).glow(c[0], c[1], len(b, 220), 0.9 * e, b.A).wave(bang / 0.5, 1.1, { at: [c[0], c[1]], w: 0.08, push: 0.03, k: 0.3 }); }
      if (surge >= 0) { b.post.flash = Math.max(b.post.flash, 0.10 * hump(surge, 0, 0.05, 0.3)); const y = (surge * 1.5 - 0.2) * w.h; if (y < w.h * 1.1) W.push({ p: path(b, T([-10, y]), T([w.w + 10, y]), 77 + Math.floor(b.t * 22), 0.05), k: 1.3, w: len(b, 5) }); }
      b.web(W, { over: true }); b.bits({ n: 20, way: 'orbit', at: [0, 0, 0], r: [0.4, 2.2], size: [0.003, 0.009], br: 0.7 * io(on), tw: 1 });
    },
    pace: (w) => (w.hand.on || zap > 0 || bang < 0.6 || spark.length || (full >= 0 && full < SURGE + 0.3) || trip >= 0 || L.some((l) => l.t < 0.6 || l.due >= 0) || Math.abs(Q.vx) + Math.abs(Q.vy) > 16 || w.age < 1 ? 2 : w.quiet < 16 || full >= 0 ? 1 : 0),
    hot: (): Hot[] => (Q.up > 0.4 ? [[BALL, Q.x, Q.y, 28]] : []),
  };
}
