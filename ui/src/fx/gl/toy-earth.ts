// 土的余韵：有一块框被震歪了，点它一下，“咚”地拍正，扬起一圈灰。敲哪儿，哪儿的框就一圈一圈跟着跳，底下的石子也蹦起来。
// 页面最底下压着一条应力线，平时像心跳似的微微起伏，一敲就窜高。连着敲出个节奏，它会照着敲回来。
import { back, out, seg } from '../kit';
import { type Line, type Solid, type V3 } from './scene';
import { len, props, type Hot, type Prop, type Toy, type World } from './stay';

type Stone = { x: number; y: number; vx: number; vy: number; a: number; va: number; z: number; id: Solid['id']; g: number; hop: number };
type Hit = { x: number; y: number; t: number; k: number };
const DUST: V3 = [0.62, 0.50, 0.38];
export function earthToy(): Toy {
  let L: Prop[] = [], S: Stone[] = [], T: Hit[] = [], off: Prop | null = null, next = 0, beats: number[] = [], play: { L: number[]; t: number; i: number } | null = null, level = 0, fixes = 0, dance = -1, hard: number[] = [], mess = -1;
  /** 敲一下：近的先跳，远的后跳，劲儿也小 */
  const knock = (w: World, x: number, y: number, k: number, quiet = false) => { T.push({ x, y, t: 0, k }); level = Math.min(1.6, level + k); for (const { i, q } of L) { const d = Math.hypot(q[0] + q[2] / 2 - x, q[1] + q[3] / 2 - y); if (off?.i !== i && d < 520) w.act({ i, how: 'hop', v: k * (1.25 - d / 520), wait: d / 1500 }); } for (const s of S) { const d = Math.hypot(s.x - x, s.y - y); s.hop = Math.max(0.001, d / 1500); s.g = k * (1.2 - Math.min(0.9, d / 900)); } if (!quiet) w.buzz('thud'); };
  const crook = (w: World) => { const C = L.filter(({ i, q }) => i !== off?.i && q[1] > 60 && q[1] < w.h * 0.86 && q[2] < w.w * 0.8); off = w.pick(C.length ? C : L) || null; if (off) w.act({ i: off.i, how: 'crook', v: w.rnd(2.6, 4.4), dir: w.rnd() < 0.5 ? 1 : -1 }); };
  const fix = (w: World) => { if (!off) return; const q = off.q; w.act({ i: off.i, how: 'fix', v: 1 }); off = null; next = fixes >= 2 ? 9 : 2.4 + w.rnd(2); if (++fixes >= 3) { fixes = 0; dance = 0; w.egg('one'); } knock(w, q[0] + q[2] / 2, q[1] + q[3], 1.15, true); w.buzz('done'); T.push({ x: q[0] + q[2] * 0.12, y: q[1] + q[3], t: 0, k: 0.7 }, { x: q[0] + q[2] * 0.88, y: q[1] + q[3], t: 0, k: 0.7 }); };
  return {
    fresh(w) { L = props(w, 34, 24, 14); T = []; off = null; next = w.strong ? 0.3 : 0.8; beats = []; play = null; level = 0.5; fixes = 0; dance = mess = -1; hard = []; S = Array.from({ length: w.strong ? 15 : 9 }, (_, i): Stone => ({ x: w.rnd(12, w.w - 12), y: w.h - w.rnd(40, 260), vx: w.rnd(-30, 30), vy: 0, a: w.rnd(6), va: w.rnd(-4, 4), z: i < 3 ? w.rnd(10, 14) : w.rnd(4.5, 8.5), id: `rock${i % 4}` as Solid['id'], g: 0, hop: 0 })); },
    step(w) {
      const { dt } = w; level *= Math.exp(-dt * 2.2); if (!off && (next -= dt) < 0) crook(w);
      for (const [x, y] of w.taps) { const q = off?.q; if (q && x > q[0] - 6 && x < q[0] + q[2] + 6 && y > q[1] - 6 && y < q[1] + q[3] + 6) fix(w); else knock(w, x, y, 0.75); beats.push(w.t); if (beats.length > 8) beats.shift(); play = null; }
      // 拍正三回：全体跳一段。一拍一个八度，左边右边轮着蹦
      if (dance >= 0) { const o = Math.floor(dance / 0.23); dance += dt; const n = Math.floor(dance / 0.23); if (n !== o && n < 17) { const hit = [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15, 16].includes(n); if (hit) { const all = n === 8 || n === 16, y = w.h - 18; w.all((_, i) => (all || (i + n) % 2 ? { how: all ? 'hop' : 'sway', v: all ? 1.7 : 0.9, dir: n % 4 < 2 ? 1 : -1 } : { how: 'hop', v: 0.9 })); T.push({ x: w.w * (0.15 + 0.7 * ((n * 0.37) % 1)), y, t: 0, k: all ? 1.2 : 0.55 }); level = Math.min(1.6, level + 0.5); for (const s of S) { s.hop = 0.001 + w.rnd(0.05); s.g = all ? 1.3 : 0.75; } w.buzz(all ? 'thud' : 'tap'); } } if (dance > 4) dance = -1; }
      // 两秒里使劲敲六下：整页都给震歪了，再一块儿落回去
      if (w.taps.length) hard = [...hard.filter((t) => w.t - t < 2.1), ...w.taps.map(() => w.t)]; if (hard.length >= 6 && mess < 0 && dance < 0) { hard = []; beats = []; play = null; mess = 0; off = null; next = 7; w.egg('two'); w.all((_, i) => ({ how: 'crook', v: w.rnd(2, 5), dir: i % 2 ? 1 : -1, wait: w.rnd(0.12) })); for (let i = 0; i < 5; i++) T.push({ x: w.rnd(w.w), y: w.h * (0.2 + 0.18 * i), t: -0.05 * i, k: 1.2 }); for (const s of S) { s.hop = 0.001 + w.rnd(0.1); s.g = 2; } level = 1.6; }
      if (mess >= 0) { const o = mess; mess += dt; if (o < 1.9 && mess >= 1.9) { w.all(() => ({ how: 'fix', v: 1 })); w.buzz('thud'); for (const x of [0.15, 0.5, 0.85]) T.push({ x: w.w * x, y: w.h - 12, t: 0, k: 1.1 }); level = 1.6; } if (mess > 2.6) mess = -1; }
      // 停手一会儿：把刚才的节奏原样敲回来，再多送两下
      if (beats.length >= 3 && w.t - beats[beats.length - 1] > 1.05) { const b0 = beats[0], B = beats.map((v) => v - b0); if (B[B.length - 1] < 5 && mess < 0 && dance < 0) play = { L: [...B, B[B.length - 1] + 0.34, B[B.length - 1] + 0.52], t: -0.1, i: 0 }; beats = []; } if (beats.length && w.t - beats[beats.length - 1] > 1.6) beats = [];
      if (play) { play.t += dt; while (play && play.i < play.L.length && play.t >= play.L[play.i]) { knock(w, w.w * (0.2 + 0.6 * (play.i / Math.max(1, play.L.length - 1))), w.h - 18, 0.6); play.i++; if (play.i >= play.L.length) play = null; } }
      if (Math.abs(w.gust) > 1700 && level < 0.5) { level += 0.5; for (const s of S) { s.hop = 0.001 + w.rnd(0.1); s.g = 0.4; } }
      for (const s of S) {
        if (s.hop > 0 && (s.hop -= dt) <= 0) { s.vy = -260 * s.g * (0.7 + w.rnd(0.6)); s.vx += w.rnd(-60, 60) * s.g; s.va = w.rnd(-9, 9) * s.g; s.hop = 0; } const k = w.segs.length ? w.near(s.x, s.y, 26 + s.z) : 0; if (k) { s.vx += w.hand.vx * 0.13 * k; s.vy += Math.min(0, w.hand.vy * 0.12 * k) - 30 * k; s.va += w.hand.vx * 0.012 * k; }
        s.vy += 1250 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; const f = w.h - 7 - s.z * 0.62; if (s.y > f) { s.y = f; if (s.vy > 90) { s.vy *= -0.3; s.va *= 0.6; } else s.vy = 0; s.vx *= Math.exp(-dt * 7); s.va += (s.vx / Math.max(4, s.z) - s.va) * Math.min(1, dt * 9); } if (s.x < s.z) { s.x = s.z; s.vx = Math.abs(s.vx) * 0.5; } if (s.x > w.w - s.z) { s.x = w.w - s.z; s.vx = -Math.abs(s.vx) * 0.5; }
      }
      for (const h of T) h.t += dt; T = T.filter((h) => h.t < 1.3);
    },
    draw(b, w) {
      b.A = [1, 0.66, 0.28]; b.B = [0.72, 0.42, 0.16]; b.W = [1, 0.93, 0.76]; b.key = [1.12, 1.0, 0.85]; b.edge = [0.9, 0.66, 0.4]; b.sun = [-0.5, 0.9, 0.6]; const on = out(seg(w.age, 0.1, 1.2));
      // 应力线：一条主线两条影子线，心跳＋敲击的包
      const Y = w.h - 5, line = (j: number): V3[] => Array.from({ length: 90 }, (_, i) => { const x = (i / 89) * w.w; let a = 1.6 * Math.sin(x * 0.05 + b.t * 2.2 + j) + 5.5 * Math.exp(-(((x / w.w - ((b.t * 0.28) % 1.3) + 0.15) * 15) ** 2)) * Math.sin(x * 0.4); for (const h of T) { const r = Math.abs(x - h.x) - h.t * 620; a += h.k * 27 * Math.exp(-((r / 60) ** 2)) * Math.exp(-h.t * 2.4) * Math.sin(r * 0.16 + j * 0.8); } a += level * 5 * Math.sin(x * 0.21 + b.t * 14 + j * 2); return b.on(x, Y - 9 - (1 - j * 0.34) * a * on, 0.02); });
      const W: Line[] = [0, 1, 2].map((j) => ({ p: line(j), k: [0.55, 0.22, 0.12][j] * (0.55 + 0.5 * level) * on, w: len(b, [3, 2.4, 2][j]) })); b.web(W, { over: true });
      const R: Solid[] = S.map((s, i) => ({ id: s.id, at: b.on(s.x, s.y, 0.06), size: len(b, s.z), rot: [0.6 + i, i * 1.3, -s.a], mat: 'rock', c: [0.80, 0.66, 0.52], k: back(seg(w.age, 0.05 * i, 0.05 * i + 0.4)), seed: i })); b.solids(R, { shadow: [0.014, -0.02, 0.5] });
      for (const h of T) { if (h.t < 0) continue; const c = b.on(h.x, h.y, 0.12); if (h.t < 1.1) b.bits({ n: Math.round(22 + 16 * h.k), fixed: true, age: h.t, life: 1.1, at: c, dir: [0, 1, 0.2], cone: 3.14, v: [0.5, 2.7 * h.k], drag: 2.6, grav: -0.12, size: [len(b, 9), len(b, 27)], spr: 'smoke', br: 0.42, spin: 0.6, c: [[0.80, 0.66, 0.50], DUST, [0.48, 0.38, 0.30]], seed: h.x + 5 }); b.bits({ n: Math.round(26 * h.k), fixed: true, age: h.t, life: 0.9, at: c, dir: [0, 1, 0.3], cone: 1.3, v: [0.4, 2.2], drag: 1.2, grav: 4, size: [0.007, 0.02], spr: 'rock', solid: true, br: 1, c: [DUST, DUST, [0.4, 0.32, 0.25]], seed: h.x }); if (h.t < 0.4) b.wave(h.t / 0.4, 1.1 * h.k, { at: [c[0], c[1]], w: 0.07, push: 0.035, k: 0.14 }); }
    },
    hot: (): Hot[] => [],
    pace: (w) => (T.length || play || dance >= 0 || mess >= 0 || w.age < 1.5 || S.some((s) => s.hop > 0 || Math.abs(s.vy) > 30 || Math.abs(s.vx) > 12) ? 2 : w.quiet < 18 ? 1 : 0),
  };
}
