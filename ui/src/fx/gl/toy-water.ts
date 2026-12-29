// 水的余韵：一整面玻璃挂着水珠。大的自己往下淌、走走停停、碰上就并成一颗；手指一抹就干净，水被推着走，抬手的地方汇成一滴滑下去。
// 底下积着一汪水，水面永远是平的：手机歪了、页面滑快了，它就晃。擦干净的地方一直干净；想再来，戳一下水面，水会溅回玻璃上。
import { hump, out, seg } from '../kit';
import { clamp, type V3 } from './scene';
import { gapTo, len, spring, type Hot, type Toy, type World } from './stay';

type Drop = { id: number; x: number; y: number; r: number; vx: number; vy: number; /** 粘住了，还要歇多久 */ stick: number; /** 走了多远（隔一段留一颗小的在后头） */ run: number; gap: number; born: number; wob: number };
type Bead = { x: number; y: number; r: number; born: number; /** 正在被吸走 */ dry: number };
type Fly = { x: number; y: number; vx: number; vy: number; r: number; end: number; t: number };
const MOST = 34, BEADS = 190, vol = (r: number) => r * r * r, radius = (v: number) => Math.cbrt(v);

export function waterToy(): Toy {
  let D: Drop[] = [], B: Bead[] = [], F: Fly[] = [], n = 0, level = 0, lv = 0, want = 0, slope = 0, sv = 0, wave = 0, carry = 0, side = 1, rings: { x: number; y: number; t: number; k: number }[] = [], peak = 0, smile = -1, shy = 0, pokes: number[] = [], mad = -1, pet = 0;
  const add = (w: World, x: number, y: number, r: number, born = 0) => { if (D.length < MOST) D.push({ id: n++, x, y, r, vx: 0, vy: 0, stick: w.rnd(0.2, 2.6), run: 0, gap: w.rnd(12, 40), born: -born, wob: w.rnd(6.3) }); };
  const bead = (x: number, y: number, r: number, born = 0) => { if (B.length < BEADS) B.push({ x, y, r, born: -born, dry: 0 }); };
  /** 水面在 x 这儿有多高（离底几个像素） */
  const top = (w: World, x: number) => level + slope * (x / w.w - 0.5);
  /** 溅起来几滴，落在玻璃上就粘住 */
  const splash = (w: World, x: number, y: number, m: number, v: number) => { for (let i = 0; i < m && F.length < 40; i++) { const a = -Math.PI / 2 + w.rnd(-1, 1) * 0.95, s = v * w.rnd(0.45, 1); F.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: w.rnd(1.8, 6.2), end: w.rnd(0.25, 0.75), t: 0 }); } };
  return {
    fresh(w) {
      D = []; B = []; F = []; rings = []; carry = 0; peak = 0; smile = mad = -1; shy = 0; pokes = []; level = 0; lv = 0; wave = 1.3; slope = 0; sv = 90; want = w.strong ? 66 : 44;
      const big = Math.round((w.strong ? 26 : 19) * clamp((w.w * w.h) / 340000, 0.6, 1.4)), small = Math.min(BEADS - 30, big * 7);
      // 别全糊在字上：有字的地方少放
      const spot = (): [number, number] => { for (let i = 0; i < 6; i++) { const x = w.rnd(8, w.w - 8), y = w.h * w.rnd() ** 1.15 * 0.88 + 8; if (!w.inky(x, y, 3) || w.rnd() < 0.22) return [x, y]; } return [w.rnd() < 0.5 ? w.rnd(6, 20) : w.w - w.rnd(6, 20), w.rnd(w.h * 0.85)]; };
      for (let i = 0; i < big; i++) add(w, ...spot(), i < 4 ? w.rnd(8, 11.5) : w.rnd(4.4, 7.2), w.rnd(0.9)); for (let i = 0; i < small; i++) bead(...spot(), 1.3 + 3.1 * w.rnd() ** 1.7, w.rnd(1.1));
    },
    step(w) {
      const { dt } = w, [gx, gy] = w.tilt, R = 23;
      // 擦干净了：剩下的水珠自己凑成一张笑脸，待一会儿再淌下去
      const dry_ = w.h * 0.8, wet_ = D.reduce((m, d) => m + +(d.y < dry_) * 4, 0) + B.reduce((m, q) => m + +(q.y < dry_ && !q.dry), 0); peak = Math.max(peak, wet_); shy = Math.max(0, shy - dt); if (smile < 0 && !shy && w.age > 1.4 && peak > 60 && wet_ < peak * 0.45 && (w.hand.on || w.quiet < 1)) { smile = 0; shy = 25; w.egg('one'); const z = Math.min(w.w * 0.23, 96), cx = w.w / 2, cy = w.h * 0.42, P: [number, number, number][] = [[-0.55, -0.62, 13], [0.55, -0.62, 13], ...Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = Math.PI * (0.12 + (0.76 * i) / 8); return [Math.cos(a) * 1.05, Math.sin(a) * 0.92, i === 0 || i === 8 ? 8.5 : 7.4]; })]; D = D.filter((d) => Math.hypot(d.x - cx, d.y - cy) > z * 1.7); B = B.filter((q) => Math.hypot(q.x - cx, q.y - cy) > z * 1.7); for (const [x, y, r] of P) D.push({ id: n++, x: cx + x * z, y: cy + y * z, r, vx: 0, vy: 0, stick: 60, run: 0, gap: 40, born: -w.rnd(0.1, 0.7), wob: w.rnd(6.3) }); }
      if (smile >= 0) { smile += dt; if (smile > 4.2) { smile = -1; for (const d of D) if (d.stick > 20) d.stick = w.rnd(0.6); } }
      // 一直戳水面：戳到第七下，它不理你了——平得像镜子。顺着水面慢慢摸一摸才哄得好
      if (mad >= 0) { mad += dt; wave = Math.min(wave, 0.05); lv *= 0.8; slope *= Math.exp(-dt * 6); sv *= Math.exp(-dt * 9); for (const [ax, ay, bx, by] of w.segs) if (by > w.h - top(w, bx) - 34 && ay > w.h - top(w, ax) - 34) pet += Math.abs(bx - ax); if (pet > w.w * 0.9 || mad > 16) { const ok = pet > w.w * 0.9; mad = -1; wave = 1.6; if (ok) { w.egg('two', 1); for (const x of [0.2, 0.5, 0.8]) { splash(w, w.w * x, w.h - top(w, w.w * x) - 2, 12, 980); rings.push({ x: w.w * x, y: w.h - level, t: 0, k: 1 }); } } } }
      // 水面：往平里找，手机一歪、页面一滑就晃
      [level, lv] = spring(level, lv, want, 26, 5, dt); [slope, sv] = spring(slope, sv + clamp(w.gust, -2600, 2600) * dt * 0.42 * side, clamp(-gx * w.w * 0.9, -150, 150), 30, 2.1, dt); wave = Math.max(mad >= 0 ? 0.02 : 0.22, Math.min(2.6, wave * Math.exp(-dt * 0.9) + Math.abs(w.gust) * dt * 0.0011)); if (!w.gust && w.rnd() < dt) side = w.rnd() < 0.5 ? -1 : 1;
      // 手指抹过去：碰到的都推着走
      for (const [ax, ay, bx, by] of w.segs) {
        w.wipe(ax, ay, bx, by, 25); const before = carry; for (const d of D) if (gapTo(d.x, d.y, ax, ay, bx, by) < R + d.r * 0.6) { carry += vol(d.r); d.r = 0; } for (const q of B) if (!q.dry && gapTo(q.x, q.y, ax, ay, bx, by) < R) { carry += vol(q.r); q.dry = 0.001; }
        if (carry - before > 260) w.buzz('tick'); const l = Math.hypot(bx - ax, by - ay); if (carry > 40 && w.rnd() < l / 46) { const s = w.rnd() < 0.5 ? 1 : -1, r = Math.min(radius(carry * 0.05), 2.6); if (r > 0.9) { carry -= vol(r); bead(bx + ((by - ay) / (l || 1)) * s * (R + 1), by - ((bx - ax) / (l || 1)) * s * (R + 1), r); } }
        if (by > w.h - top(w, bx) - 6) { wave = Math.min(2.4, wave + l * 0.006); sv += (bx - ax) * 1.1; }
      }
      if (!w.hand.on && carry > 0) { const r = Math.min(13.5, radius(carry)); if (r > 2.6) { add(w, w.hand.x, w.hand.y + 20, r); const d = D.at(-1); if (d) d.stick = 0.12; } carry = 0; }
      for (const [x, y] of w.taps) {
        if (y > w.h - top(w, x) - 14 && mad >= 0) w.buzz('tick'); else if (y > w.h - top(w, x) - 14) { pokes = [...pokes.filter((t) => w.t - t < 9), w.t]; if (pokes.length >= 7) { pokes = []; mad = 0; pet = 0; F = []; rings = []; w.egg('two'); continue; } wave = Math.min(2.6, wave + 1.5); sv += (w.w / 2 - x) * 1.5; rings.push({ x, y: w.h - top(w, x), t: 0, k: 1 }); splash(w, x, w.h - top(w, x) - 2, 15, 900); want = Math.max(20, want - 5); w.buzz('tap'); }
        else { const d = D.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 13); if (d) { const m = Math.min(9, 3 + Math.round(d.r / 1.6)); for (let i = 0; i < m; i++) { const a = (i / m) * 6.28 + w.rnd(0.5), s = d.r + w.rnd(5, 17); bead(d.x + Math.cos(a) * s, d.y + Math.sin(a) * s, d.r * w.rnd(0.16, 0.34)); } d.r = 0; w.buzz('tick'); } else for (let i = 0; i < 5; i++) { const a = w.rnd(6.28), s = w.rnd(4, 20); bead(x + Math.cos(a) * s, y + Math.sin(a) * s, w.rnd(1, 2.7)); } }
      }
      // 抓着一颗大的拖：它跟着手指走，一路把小的都收进来
      const held = w.grab >= 0 ? D.find((d) => d.id === w.grab) : undefined; if (held) { held.x += (w.hand.x - held.x) * Math.min(1, dt * 16); held.y += (w.hand.y - 8 - held.y) * Math.min(1, dt * 16); }
      const lurch = clamp(w.gust * 0.0009, -1.2, 1.2);
      for (const d of D) {
        d.born += dt; if (d.born < 0 || d === held) continue; const heavy = Math.max(0, d.r - 6.4);
        if (d.stick > 0) { d.stick -= dt * (0.25 + heavy * 0.5 + Math.abs(lurch) * 3); d.vy *= Math.exp(-dt * 14); d.vx *= Math.exp(-dt * 14); if (d.stick <= 0 && heavy <= 0 && Math.abs(lurch) < 0.3) d.stick = w.rnd(1.5, 5); }
        else { const s = 20 + heavy * 46; d.vy += ((gy * s - lurch * 160) - d.vy) * Math.min(1, dt * 3.4); d.vx += ((gx * s + 7 * Math.sin(d.y * 0.045 + d.wob)) - d.vx) * Math.min(1, dt * 4); if (w.rnd() < dt * (0.75 / (1 + heavy))) d.stick = w.rnd(0.3, 1.7); }
        const mx = d.vx * dt, my = d.vy * dt; d.x += mx; d.y += my; d.run += Math.hypot(mx, my);
        if (d.run > d.gap) { d.run = 0; d.gap = 9 + 46 * w.rnd() ** 2; if (d.r > 4.6) { const r = d.r * (0.08 + 0.2 * w.rnd() ** 2); bead(d.x + w.rnd(-3.4, 3.4), d.y - d.r * 1.3, r); d.r = radius(Math.max(1, vol(d.r) - vol(r) * 1.3)); } }
      }
      // 碰上就并
      for (let i = 0; i < D.length; i++) { const a = D[i]; if (!a.r || a.born < 0) continue; for (let j = i + 1; j < D.length; j++) { const c = D[j]; if (c.r && c.born >= 0 && Math.hypot(a.x - c.x, a.y - c.y) < (a.r + c.r) * 0.92) { const [g, s] = a.r >= c.r ? [a, c] : [c, a]; g.x += (s.x - g.x) * 0.25; g.r = Math.min(15, radius(vol(a.r) + vol(c.r))); s.r = 0; g.stick = Math.min(g.stick, 0.15); g.wob = w.t; if (g === held) w.buzz('tick'); } } for (const q of B) if (!q.dry && q.born > 0 && Math.hypot(a.x - q.x, a.y - q.y) < a.r + q.r * 0.6) { q.dry = 0.001; a.r = Math.min(15, radius(vol(a.r) + vol(q.r))); } }
      for (const q of B) { q.born += dt; if (q.dry) q.dry += dt; }
      for (const f of F) { f.t += dt; f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.t > f.end && f.r) { if (f.x > 4 && f.x < w.w - 4 && f.y > 4) { if (f.r > 4.4) add(w, f.x, f.y, f.r); else bead(f.x, f.y, f.r); } f.r = 0; } }
      for (const r of rings) r.t += dt;
      // 淌到水里：水涨一点点，漾开一圈
      for (const d of D) if (d.r && d.y > w.h - top(w, d.x) + d.r * 0.3) { want = Math.min(w.h * 0.12, want + vol(d.r) / 900); wave = Math.min(2.2, wave + d.r * 0.045); rings.push({ x: d.x, y: w.h - top(w, d.x), t: 0, k: d.r / 14 }); if (d.r > 7) splash(w, d.x, w.h - top(w, d.x) - 2, 4, 300); d.r = 0; }
      D = D.filter((d) => d.r > 1.6 && d.y > -30 && d.x > -20 && d.x < w.w + 20); B = B.filter((q) => q.dry < 0.12 && q.y < w.h - top(w, q.x) + 3); F = F.filter((f) => f.r); rings = rings.filter((r) => r.t < 0.9);
    },
    draw(b, w) {
      b.A = [0.30, 0.72, 1]; b.B = [0.05, 0.20, 0.45]; b.W = [0.9, 0.98, 1]; b.pan = w.roll;
      const L: { at: V3; size: number; k?: number; long?: number; rot?: number }[] = [], put = (x: number, y: number, r: number, k = 1, long?: number, rot?: number) => { if (y > -20 && y < w.h + 20) L.push({ at: b.on(x, y), size: len(b, r) * 1.55, k, long, rot }); }, pop = (t: number) => out(seg(t, 0, 0.35));
      for (const q of B) if (q.born > 0) put(q.x, q.y, q.r, pop(q.born) * (1 - seg(q.dry, 0, 0.12)));
      for (const d of D) if (d.born > 0) { const v = Math.hypot(d.vx, d.vy), l = 1 + Math.min(0.55, v / 210) + 0.05 * Math.sin((w.t - d.wob) * 22) * Math.exp(-(w.t - d.wob) * 5) * +(w.t > d.wob); put(d.x, d.y, d.r * pop(d.born), 1, l, v > 8 ? Math.atan2(-d.vy, d.vx) - Math.PI / 2 : 0); if (v > 16 && d.r > 4) { put(d.x - (d.vx / v) * d.r * 1.25, d.y - (d.vy / v) * d.r * 1.25, d.r * 0.62, 0.8, 1.5); put(d.x - (d.vx / v) * d.r * 2.1, d.y - (d.vy / v) * d.r * 2.1, d.r * 0.36, 0.7, 1.9); } }
      for (const f of F) { const v = Math.hypot(f.vx, f.vy) || 1; put(f.x, f.y, f.r * 1.05, 1, 1 + Math.min(1.1, v / 520), Math.atan2(-f.vy, f.vx) - Math.PI / 2); }
      if (carry > 60 && w.hand.on) { const r = Math.min(12, radius(carry)), v = Math.hypot(w.hand.vx, w.hand.vy) || 1; put(w.hand.x + (w.hand.vx / v) * 17, w.hand.y + (w.hand.vy / v) * 17, r, 1, 1.5, Math.atan2(-w.hand.vy, w.hand.vx)); }
      b.drops(L); b.sheet('mist', [0.95 * seg(w.age, 0, 0.8), 27, Math.max(0, level), 0]);
      // 底下那一汪：真的一面水，斜着往下看得见水面。滴进去、戳一下、手指划过去，都荡开涟漪
      if (level > 1) {
        const c0 = b.on(w.w / 2, w.h - level), pool = b.basin(c0[1], 0.36, Math.atan2(slope, w.w)), u = (x: number) => b.on(x, 0)[0];
        b.pool(pool, { size: 3.2, z: [0, 60], swell: 0.05 + 0.16 * wave, amp: 0.22, fine: 0.5, soft: 0, far: 3, thick: 0.75, stir: (c, dt) => { const S: [number, number, number, number][] = [], ago = b.t - c; for (const r of rings) { const e = r.t - ago; if (e > 0 && e <= dt) S.push([u(r.x), -0.06, 0.05 + 0.07 * r.k, 0.6 + 1.2 * r.k]); } if (w.hand.on && w.hand.y > w.h - top(w, w.hand.x) - 8) { const h = b.on(w.hand.x, w.hand.y), q = pool.poke(h[0], h[1]); if (q) S.push([q[0], q[1], 0.09, 0.05 * Math.min(1, Math.hypot(w.hand.vx, w.hand.vy) / 400)]); } return S; } });
      }
      if (w.age < 2.4) b.bits({ n: 50, way: 'fall', at: [0, 0, 0], box: [b.ex, b.up, 0.2], dir: [0, -1, 0], v: [0.1, 0.4], size: [0.004, 0.012], br: 0.7 * hump(w.age, 0, 0.4, 2.4) });
    },
    hot: (w): Hot[] => D.filter((d) => d.r > 6 && d.born > 0.3 && d.y > 20 && w.clear(d.x, d.y, 4)).sort((a, c) => c.r - a.r).slice(0, 12).map((d) => [d.id, d.x, d.y, Math.max(17, d.r + 9)]),
    wet: () => D.filter((d) => d.r > 3.6 && d.born > 0).map((d) => [d.x, d.y, d.r + 24]),
    pace: (w) => (F.length || smile >= 0 || rings.length || wave > 0.6 || Math.abs(sv) > 14 || w.age < 1.6 || w.grab >= 0 ? 2 : D.some((d) => d.r > 6.4 || d.stick <= 0) ? 1 : w.quiet < 12 ? 1 : 0),
  };
}
