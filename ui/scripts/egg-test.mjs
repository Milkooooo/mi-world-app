// 彩蛋触发检查：不开浏览器，拿假手指在一张空页面上照线索去玩，十套小玩意儿、一套两个，个个都得露馅；
// 再查一遍乱点乱滑的时候不会误报。只走逻辑，不画画，几秒钟就完。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-egg-')), entry = '\0egg-test-entry', src = (f) => JSON.stringify(path.join(root, 'src', f));
const bundle = await rolldown({ input: entry, moduleTypes: { '.webp': 'dataurl' }, plugins: [{ name: 'entry', resolveId: (id) => (id === entry ? id : null), load: (id) => (id === entry ? `export { toyFor } from ${src('fx/gl/toys.ts')}; export { World } from ${src('fx/gl/stay.ts')}; export { blankPlan } from ${src('fx/gl/page.ts')}; export { RUB_W, RUB_H } from ${src('fx/gl/lab.ts')}; export { eggsOf, SLOTS } from ${src('fx/eggs.ts')}; export { SIGS } from ${src('fx/sig.ts')};` : null) }] });
const file = path.join(tmp, 'eggs.mjs'); await bundle.write({ file, format: 'esm' });
const { toyFor, World, blankPlan, RUB_W, RUB_H, eggsOf, SLOTS, SIGS } = await import(pathToFileURL(file).href);

const results = [], check = (name, ok, note = '') => { results.push(!!ok); console.log(ok ? '  ✓' : '  ✗', name, ok || !note ? '' : '→ ' + note); };
const W = 412, H = 915, DT = 1 / 60;
function table(id, weapon, seed = 0.37) {
  const w = new World(RUB_W, RUB_H), toy = toyFor({ main: id, weapon, sub: [], skills: [] }), got = new Set(), log = [];
  Object.assign(w, { w: W, h: H, seed, opened: 3, plan: blankPlan(W, H), strong: true, age: 0 }); w.salt(seed); toy.fresh(w); let bent = -1;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { w.dt = DT; w.t += DT; w.age += DT; w.quiet += DT; if (w.hand.on) { w.hand.held += DT; w.quiet = 0; } if (!w.segs.length) { w.hand.vx *= 0.8; w.hand.vy *= 0.8; } toy.step(w); w.segs = []; w.taps = []; w.let = -1; w.rolled = 0; for (const a of w.acts) if (a.how === 'crook') bent = a.i; for (const [s, k] of w.eggs) { got.add(s + (k || '')); log.push(w.t.toFixed(1) + s + (k || '')); } w.acts = []; w.eggs = []; w.hum = null; } };
  const T = {
    w, toy, got, log, wait: (s) => step(Math.round(s / DT)), spot: (id2) => (toy.hot?.(w) || []).find((q) => (id2 === undefined ? true : typeof id2 === 'function' ? id2(q) : q[0] === id2)), bent: () => { const q = w.plan.blocks[bent]; return q && [q[0] + q[2] / 2, q[1] + q[3] / 2]; },
    down(x, y) { const h = (toy.hot?.(w) || []).find((q) => Math.hypot(q[1] - x, q[2] - y) < q[3]); Object.assign(w.hand, { on: true, x, y, vx: 0, vy: 0, held: 0, far: 0 }); if (h) w.grab = h[0]; step(); },
    move(x, y) { const h = w.hand, dx = x - h.x, dy = y - h.y; w.segs.push([h.x, h.y, x, y]); h.vx = h.vx * 0.5 + (dx / DT) * 0.5; h.vy = h.vy * 0.5 + (dy / DT) * 0.5; h.x = x; h.y = y; h.far += Math.hypot(dx, dy); step(); },
    up(tap) { const h = w.hand; if (tap) w.taps.push([h.x, h.y]); h.on = false; if (w.grab >= 0) { w.let = w.grab; w.grab = -1; } step(); },
    tap(x, y) { T.down(x, y); step(3); T.up(true); }, hold(x, y, s) { T.down(x, y); T.wait(s); T.up(false); },
    /** 沿着几个点划过去，一共划多少秒 */ drag(P, s) { T.down(...P[0]); const n = Math.max(2, Math.round(s / DT)); for (let i = 1; i <= n; i++) { const f = (i / n) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), u = f - k; T.move(P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u); } T.up(false); },
    zig(y0, y1, gap, s) { const P = []; for (let y = y0, l = true; y <= y1; y += gap, l = !l) P.push([l ? 14 : W - 14, y], [l ? W - 14 : 14, y]); T.drag(P, s); },
  };
  T.wait(1.7); return T;
}
const toss = (T) => { for (let i = 0; i < 40 && !T.spot(1); i++) T.wait(0.2); const [, x, y] = T.spot(1); T.drag([[x, y], [x - 10, y + 60], [x - 120, y + 330]], 0.35); };
const PLAY = {
  circuit: ['bolt', 'whip', { one: (T) => { T.drag([[20, 60], [390, 200], [20, 330], [390, 470], [20, 620]], 1.5); T.wait(4.5); }, two: (T) => { for (let i = 0; i < 5; i++) { const q = T.spot(1); T.tap(q[1], q[2]); T.wait(0.2); } } }],
  gaze: ['light', 'mace', { one: (T) => { const [, x, y] = T.spot(1); T.drag([[x, y], [x - 60, y + 20], [x - 260, y + 70]], 0.22); T.wait(0.2); }, two: (T) => { T.wait(3.5); T.zig(110, 880, 52, 3); } }],
  tide: ['water', 'trident', { one: (T) => { T.zig(24, 760, 34, 7); T.wait(0.5); }, two: (T) => { for (let i = 0; i < 7; i++) { T.tap(90 + i * 34, 893); T.wait(0.3); } }, two1: (T) => { for (let i = 0; i < 7; i++) { T.tap(90 + i * 34, 893); T.wait(0.3); } T.wait(0.5); T.drag([[20, 896], [390, 896], [20, 896]], 1.6); T.wait(0.2); } }],
  lattice: ['ice', 'kunai', { one: (T) => T.hold(206, 640, 2.4), two: (T) => { for (let i = 0; i < 3; i++) toss(T); T.wait(0.4); } }],
  chainfire: ['fire', 'guns', { one: (T) => { T.drag([[30, 300], [380, 330], [30, 380], [380, 420], [30, 470], [380, 520]], 2.4); for (let i = 0; i < 6 && !T.got.has('one'); i++) { T.tap(200, 340 + i * 30); T.wait(1); } }, two: (T) => { const L = T.toy.coals(); for (const [x, y] of L) T.hold(x, y, 0.8); T.wait(2); } }],
  forge: ['metal', 'claw', { one: (T) => { for (let i = 0; i < 3; i++) { const q = T.spot(1); T.tap(q[1], q[2]); T.wait(0.8); } }, two: (T) => { const L = (T.toy.hot(T.w) || []).filter((q) => q[0] >= 100); for (const [, x, y] of L) { T.tap(x, y); T.wait(0.25); } } }],
  stomp: ['earth', 'disc', { one: (T) => { for (let i = 0; i < 60 && !T.got.has('one'); i++) { const q = T.bent(); if (q) T.tap(...q); T.wait(1); } }, two: (T) => { for (let i = 0; i < 6; i++) { T.tap(60 + i * 50, 200 + i * 60); T.wait(0.18); } } }],
  vacuum: ['wind', 'bow', { one: (T) => { T.tap(200, 400); T.wait(8); }, two: (T) => { T.wait(4); T.zig(110, 880, 52, 3); } }],
  overgrow: ['grass', 'scythe', { one: (T) => { T.w.tilt = [0.9, 0.4]; T.wait(0.3); }, two: (T) => { T.wait(1.5); for (const y of [860, 700, 560]) { T.drag([[-20, y], [80, y + 40]], 0.06); T.drag([[W + 20, y - 420], [W - 80, y - 380]], 0.06); T.wait(0.1); } } }],
  rift: ['void', 'sword', { one: (T) => { for (let i = 0; i < 60 && !T.got.has('one'); i++) { const q = T.spot(9); if (q) T.tap(q[1], q[2]); T.wait(0.5); } }, two: (T) => { const a = T.spot(1), b = T.spot(2); T.drag([[a[1], a[2]], [b[1], b[2] + 20], [b[1], b[2] + 30]], 1); T.wait(0.2); } }],
};
for (const [sig, [id, weapon, how]] of Object.entries(PLAY)) for (const [slot, play] of Object.entries(how)) {
  // 每次随机的摆法都不一样：换三种摆法，照着线索玩都得成
  const miss = []; let err = ''; for (const seed of [0.37, 0.71, 0.12]) { try { const T = table(id, weapon, seed); play(T); if (!T.got.has(slot)) miss.push(`${seed}[${T.log.join(' ')}]`); } catch (e) { err = String(e.stack).slice(0, 300); miss.push(seed); } }
  const e = eggsOf(sig)[SLOTS.indexOf(slot.slice(0, 3))]; check(`${SIGS[sig].title} · ${e.title}${slot.length > 3 ? '（后话）' : ''}`, !miss.length, miss.join('、') + ' ' + err);
}
// 平常地看：点两下、慢慢滑一滑，不该冒彩蛋
const wrong = []; for (const [sig, [id, weapon]] of Object.entries(PLAY)) { const T = table(id, weapon, 0.55); T.tap(200, 300); T.wait(1.2); T.w.roll += 200; T.w.rolled += 200; T.wait(0.6); T.tap(120, 520); T.wait(1.4); T.drag([[300, 600], [180, 610]], 0.3); T.wait(1.2); if (T.got.size) wrong.push(sig + ':' + [...T.got]); }
check('随便点两下、滑一滑，不会误报', !wrong.length, wrong.join('、'));
check('每人四个，话和线索都写全了', Object.keys(SIGS).every((s) => eggsOf(s).length === 4 && eggsOf(s).every((e) => e.title && e.say && e.hint)), '');
fs.rmSync(tmp, { recursive: true, force: true });
const ok = results.filter(Boolean).length; console.log(`\n彩蛋：${ok}/${results.length} 通过`); process.exit(ok === results.length ? 0 : 1);
