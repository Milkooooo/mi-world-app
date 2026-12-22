// 线稿：星座、星兽（九尾狐、狼、鹿……）、武器。都用发光的细线画，像在夜空里连出来的。
import { clamp, out, seg, shapeOf, TAU, type Brush, type Pt } from './kit';
import { skyOf } from './stars';

/** 星座：q 从 0 到 1 一段段连出来，星星随后亮起 */
export function sky(b: Brush, id: string, cx: number, cy: number, r: number, q: number, a = 1, big = 1) {
  const s = skyOf(id);
  if (!s || q <= 0) return;
  const P = s.stars.map((p) => [cx + p.x * r, cy + p.y * r] as Pt), g = b.g;
  s.lines.forEach((l, k) => {
    const v = out(seg(q, (k / s.lines.length) * 0.4, 0.55 + (k / s.lines.length) * 0.45)) * (l.length - 1);
    if (v <= 0) return;
    g.beginPath(); g.moveTo(...P[l[0]]);
    for (let i = 1; i < l.length && v > i - 1; i++) { const f = clamp(v - i + 1), [x0, y0] = P[l[i - 1]], [x1, y1] = P[l[i]]; g.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); }
    b.neon(0.8 * b.z * big, a * 0.55);
  });
  P.forEach(([x, y], i) => {
    const m = s.stars[i].m, on = out(seg(q, 0.1 + (i / P.length) * 0.6, 0.3 + (i / P.length) * 0.7)), tw = 0.72 + 0.28 * Math.sin(b.t * (1.4 + b.r(i, 51) * 2) + i * 3), z = (1.5 + m * 0.36) * b.z * big;
    b.glow(x, y, z * 2.7 * (0.4 + on * 0.6), a * on * tw * (0.35 + m * 0.06), 74);
    if (m > 3) b.shape('spark', x, y, z * on, 0, 92, a * on * tw);
  });
}

/* ---------- 星兽 ---------- */
// 每只一条线稿（-1…1，脸朝左）。九条尾巴、翅膀、蛇身会自己动，另外画
export const BEAST: Record<string, string> = {
  fox: 'M-.68 -.34C-.58 -.42 -.52 -.5 -.45 -.56L-.42 -.94L-.24 -.66L-.08 -.94L-.03 -.54C.03 -.4 0 -.28 -.06 -.2C.12 -.02 .34 .2 .36 .56C.36 .74 .3 .86 .2 .88L-.34 .88C-.42 .84 -.36 .78 -.26 .78L-.27 .3C-.35 .12 -.41 .02 -.36 -.14C-.48 -.16 -.6 -.24 -.68 -.34ZM.06 .88C-.08 .7 0 .42 .2 .38M-.42 -.4L-.32 -.44M-.3 .02L-.2 .12L-.24 .24M-.38 -.86L-.34 -.66',
  wolf: 'M-.6 -.98L-.36 -.92C-.26 -.88 -.18 -.8 -.1 -.74L.12 -.82L.03 -.56C.1 -.36 .15 -.2 .26 .02C.42 .28 .5 .5 .46 .72C.62 .74 .84 .64 .98 .46C.98 .76 .74 .94 .44 .9L-.06 .9C-.12 .84 -.04 .8 .04 .78C-.06 .66 -.1 .5 -.08 .36L-.2 .5L-.21 .9L-.42 .9C-.42 .84 -.36 .82 -.32 .8L-.36 .3C-.46 .08 -.44 -.2 -.34 -.44C-.33 -.56 -.38 -.64 -.44 -.7L-.57 -.8L-.33 -.83ZM.04 .78C.02 .56 .14 .42 .3 .4M-.24 -.76L-.16 -.7M-.3 -.3L-.2 -.16L-.26 -.02L-.16 .1M0 -.3L.02 -.14',
  deer: 'M-.72 -.34C-.64 -.44 -.55 -.5 -.46 -.52L-.26 -.62L-.33 -.45C-.26 -.32 -.22 -.16 -.12 -.04C.1 .02 .34 -.05 .52 .02C.64 .06 .68 .14 .66 .26C.62 .36 .62 .42 .66 .54L.62 .94L.54 .94L.54 .6C.46 .5 .42 .42 .4 .36C.2 .42 .04 .42 -.1 .36L-.14 .6L-.16 .94L-.24 .94L-.26 .5C-.34 .3 -.38 .1 -.42 -.2C-.5 -.2 -.63 -.22 -.72 -.34ZM.42 .42L.38 .64L.4 .94M-.26 .44L-.44 .56L-.38 .78M-.48 -.54C-.52 -.72 -.74 -.74 -.76 -1M-.64 -.78L-.6 -1M-.53 -.66L-.42 -.94M-.4 -.56C-.36 -.78 -.12 -.76 -.06 -1M-.26 -.74L-.26 -.98M-.14 -.8L.04 -.78M.65 .1L.78 .02L.7 .2M-.54 -.38L-.48 -.4',
  hedgehog: 'M-1 .46C-.94 .34 -.84 .26 -.72 .22C-.5 -.22 .56 -.3 .8 .2C.84 .36 .8 .52 .66 .62L.64 .8L.48 .8L.44 .68L-.42 .66L-.46 .76L-.62 .76L-.68 .6C-.8 .6 -.92 .58 -1 .46ZM-.72 .22C-.68 .08 -.56 .08 -.52 .2M-.82 .36L-.76 .34M-.5 .24C-.42 .36 -.44 .5 -.54 .6',
  cheetah: 'M-1 -.14C-.96 -.26 -.87 -.33 -.77 -.33L-.72 -.43L-.65 -.31C-.5 -.22 -.36 -.2 -.2 -.2C0 -.2 .2 -.31 .4 -.22C.54 -.16 .62 -.06 .66 .04C.78 .18 .86 .36 .98 .6L1 .7L.9 .67C.8 .46 .66 .34 .52 .26C.4 .18 .3 .1 .2 .06C0 .04 -.14 .1 -.3 .1C-.4 .2 -.54 .38 -.72 .5L-.94 .62L-.98 .54L-.8 .42C-.66 .3 -.58 .14 -.54 .02C-.64 -.02 -.74 -.02 -.8 -.05C-.88 -.02 -.98 -.03 -1 -.14ZM-.34 .1C-.4 .3 -.5 .5 -.68 .68M.44 .22C.58 .44 .64 .6 .8 .8M.6 -.07C.78 -.1 .84 -.34 .8 -.5C.77 -.64 .86 -.72 .99 -.72M-.85 -.2L-.89 -.08M-.4 -.08L-.36 -.05M-.22 -.1L-.18 -.07M-.04 -.1L0 -.07M.14 -.13L.18 -.1M.3 -.12L.34 -.08M.42 0L.46 .04M-.3 .02L-.26 .04M.06 -.02L.1 0M.52 .1L.56 .14',
  mongoose: 'M-.46 -.76C-.38 -.9 -.24 -.98 -.1 -.94C-.02 -1 .08 -.94 .05 -.85C.08 -.74 .06 -.64 .08 -.5C.2 -.2 .32 .2 .28 .5C.32 .66 .3 .8 .2 .9L-.18 .92C-.22 .86 -.12 .84 -.04 .82C-.12 .6 -.16 .4 -.14 .1C-.2 -.1 -.2 -.3 -.16 -.54C-.26 -.6 -.4 -.66 -.46 -.76ZM-.17 -.3C-.3 -.22 -.36 -.12 -.38 .02L-.26 .04M.02 -.28C-.04 -.12 -.14 -.02 -.26 .04M.27 .8C.54 .92 .86 .86 1 .5C.84 .7 .6 .7 .31 .6M-.32 -.8L-.14 -.84M.1 -.34L.02 -.3M.16 -.16L.07 -.12M.22 .02L.12 .06M.26 .2L.16 .24M.28 .38L.18 .42M0 .82C-.02 .66 .06 .56 .18 .54',
  skunk: 'M-1 .44C-.95 .3 -.85 .2 -.72 .14L-.67 .02L-.58 .11C-.4 .06 -.2 -.05 .06 -.05C.34 -.05 .5 .1 .52 .3C.54 .46 .5 .6 .52 .72L.57 .84L.36 .84C.36 .7 .32 .62 .26 .56C.06 .63 -.16 .63 -.36 .56L-.38 .84L-.59 .84C-.56 .7 -.58 .6 -.62 .54C-.74 .55 -.92 .56 -1 .44ZM-.86 .26C-.6 .16 -.3 .08 .06 .08C.26 .08 .38 .14 .47 .26M-.8 .34L-.74 .33M-.5 .2C-.2 .14 .14 .14 .36 .3',
  griffin: 'M-.88 -.4C-.88 -.56 -.78 -.68 -.64 -.71C-.54 -.74 -.46 -.7 -.4 -.62L-.26 -.7L-.33 -.5C-.28 -.3 -.2 -.14 -.06 -.08C.14 -.02 .34 -.07 .5 0C.64 .06 .68 .2 .64 .36C.6 .48 .66 .6 .64 .72L.72 .92L.5 .92L.5 .7C.44 .56 .4 .46 .36 .4C.16 .44 0 .42 -.14 .36L-.2 .62L-.17 .92L-.4 .92C-.36 .66 -.42 .4 -.46 .16C-.5 0 -.54 -.2 -.58 -.35C-.68 -.33 -.76 -.36 -.8 -.38L-.87 -.27ZM-.44 .26C-.58 .26 -.7 .36 -.68 .52L-.82 .54M-.68 .52L-.64 .66M.65 .14C.82 .16 .9 0 .86 -.2C.84 -.32 .9 -.42 1 -.46M.88 -.3L.98 -.24M-.68 -.55L-.6 -.57M-.48 -.44L-.4 -.3L-.44 -.16L-.32 -.04',
  lion: 'M-.94 -.2C-.98 -.3 -.94 -.42 -.84 -.48L-.88 -.66L-.7 -.6L-.62 -.82L-.5 -.64L-.32 -.78L-.32 -.58L-.12 -.58L-.2 -.4C0 -.24 .3 -.32 .52 -.22C.68 -.14 .72 .04 .68 .24C.64 .4 .7 .6 .68 .72L.76 .92L.54 .92L.52 .66C.46 .5 .42 .4 .36 .34C.16 .4 -.02 .38 -.2 .32L-.24 .6L-.21 .92L-.44 .92C-.4 .66 -.46 .4 -.5 .18L-.62 .1L-.6 -.04C-.72 0 -.88 -.04 -.94 -.2ZM-.8 -.3L-.72 -.32M-.62 -.5C-.5 -.4 -.48 -.24 -.56 -.08M-.38 -.44C-.3 -.28 -.32 -.08 -.44 .06M.69 -.02C.88 0 .94 -.2 .88 -.38C.86 -.5 .92 -.58 1 -.6M.88 -.46L1 -.4',
  cat: 'M-.54 -.9L-.4 -.63C-.3 -.67 -.18 -.67 -.08 -.63L.06 -.9L.09 -.5C.1 -.34 .04 -.2 -.06 -.14C.16 .02 .3 .3 .3 .6C.3 .76 .26 .86 .18 .88L-.46 .88C-.52 .82 -.44 .78 -.38 .78L-.36 .3C-.4 .1 -.42 0 -.36 -.14C-.5 -.22 -.58 -.36 -.56 -.5ZM.27 .8C.52 .92 .78 .8 .76 .5C.74 .34 .84 .24 .96 .3M-.38 -.42L-.36 -.36M-.1 -.42L-.08 -.36M-.26 -.3L-.22 -.26L-.18 -.3M-.44 -.3L-.7 -.34M-.44 -.26L-.68 -.22M0 -.3L.26 -.34M0 -.26L.24 -.22M0 .88C-.08 .7 0 .5 .14 .46',
};
/** 线稿上的转折点：每隔一个点亮一颗星 */
const KNOT: Record<string, Pt[]> = {};
const knots = (id: string) => (KNOT[id] ||= BEAST[id].split(/(?=[MLC])/).map((c) => c.replace('Z', '').slice(1).trim().split(/\s+|(?<=\d)(?=-)/).map(Number).slice(-2) as Pt).filter((_, i) => i % 2 === 0));

/** 一对翅膀：open 张开多少，n 根羽毛 */
export function wings(b: Brush, x: number, y: number, r: number, open: number, a = 1, n = 9, dh = 0, fire = false) {
  const flap = Math.sin(b.t * 2.2) * 0.07;
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const f = i / (n - 1), ang = -1.35 + f * 1.75 * open + flap * (1 - f), len = r * (1 - f * 0.55) * (0.35 + 0.65 * open), sx = x + side * r * 0.08, ex = sx + side * Math.cos(ang) * len, ey = y + Math.sin(ang) * len, mx = sx + side * Math.cos(ang - 0.35) * len * 0.62, my = y + Math.sin(ang - 0.35) * len * 0.62, g = b.g;
    g.beginPath(); g.moveTo(sx, y); g.quadraticCurveTo(mx, my, ex, ey); g.quadraticCurveTo(mx + side * r * 0.02, my + r * 0.16, sx, y); g.closePath();
    b.fill(58, a * 0.1, dh + f * 24); b.neon(0.8 * b.z, a * (0.75 - f * 0.35), dh + f * 24);
    if (fire) b.glow(ex, ey, r * 0.13 * (0.7 + 0.3 * Math.sin(b.t * 9 + i)), a * 0.55, 60, dh + 14);
  }
}
/** 一条会摆的尾巴 / 触须：从 (x,y) 往 ang 方向长 */
export function tail(b: Brush, x: number, y: number, ang: number, len: number, i: number, q: number, a: number, fat = 0.16, dh = 0) {
  const L: Pt[] = [], Rr: Pt[] = [], n = 12, m = Math.max(2, Math.round(n * q));
  let px = x, py = y, t = ang;
  for (let k = 0; k <= m; k++) {
    const f = k / n, wd = len * fat * Math.sin(Math.min(1, f * 1.06) ** 0.75 * Math.PI) * 0.5;
    L.push([px + Math.cos(t + 1.57) * wd, py + Math.sin(t + 1.57) * wd]); Rr.unshift([px - Math.cos(t + 1.57) * wd, py - Math.sin(t + 1.57) * wd]);
    t += (0.09 * Math.sign(Math.cos(ang) || 1) + Math.sin(b.t * 1.5 + i * 0.7 - f * 3) * 0.075) * (f + 0.3); px += Math.cos(t) * (len / n); py += Math.sin(t) * (len / n);
  }
  b.line([...L, ...Rr], true); b.fill(66, a * 0.12, dh); b.neon(0.8 * b.z, a * 0.75, dh);
  b.glow(px, py, len * 0.1, a * 0.6 * q, 70, dh);
}
export function beast(b: Brush, kind: string, cx: number, cy: number, r: number, q: number, a = 1) {
  if (q <= 0 || a <= 0) return;
  if (kind === 'ninetail') for (let i = 0; i < 9; i++) tail(b, cx + r * 0.2, cy + r * 0.7, -2.2 + (i / 8) * 2.05, r * (1.42 - Math.abs(i - 4) * 0.03), i, out(seg(q, i * 0.05, 0.55 + i * 0.05)), a * 0.9);
  if (kind === 'griffin' || kind === 'wing') wings(b, cx + (kind === 'wing' ? 0 : r * 0.05), cy + (kind === 'wing' ? r * 0.1 : -r * 0.12), r * (kind === 'wing' ? 1.15 : 0.95), out(q), a * 0.85, 9);
  if (kind === 'skunk') for (let i = 0; i < 3; i++) tail(b, cx + r * 0.46, cy + r * 0.24, -1.15 - i * 0.16, r * (1.25 - i * 0.12), i, out(q), a * (0.9 - i * 0.2), 0.34);
  if (kind === 'hedgehog') { const g = b.g; g.beginPath(); for (let i = 0; i < 34; i++) { const f = i / 33, an = Math.PI * (1.02 + f * 0.98), k = out(seg(q, f * 0.4, f * 0.4 + 0.5)), r0 = r * 0.62, r1 = r * (0.62 + (0.24 + b.r(i, 61) * 0.2) * k); g.moveTo(cx + r * 0.12 + Math.cos(an) * r0, cy + r * 0.46 + Math.sin(an) * r0 * 0.82); g.lineTo(cx + r * 0.12 + Math.cos(an + 0.1) * r1, cy + r * 0.46 + Math.sin(an + 0.1) * r1 * 0.86); } b.neon(0.9 * b.z, a * 0.8); }
  if (kind === 'snake' || kind === 'dragon') { serpent(b, cx, cy, r, q, a, kind === 'dragon'); return; }
  if (kind === 'wing') { b.shape('bird', cx, cy + r * 0.16, r * 0.16, 0, 90, a * q); return; }
  const id = kind === 'ninetail' ? 'fox' : kind;
  if (!BEAST[id]) return;
  const p = shapeOf(BEAST[id]), body = shapeOf('M' + BEAST[id].split('M')[1]), g = b.g, z = r * 0.9;
  g.save(); g.translate(cx, cy); g.scale(z, z);
  // 先垫一层暗的，身后的尾巴和翅膀就不会穿帮
  b.over(() => { g.fillStyle = `hsla(${b.dark ? '255,40%,8%' : '42,45%,95%'},${a * 0.72 * seg(q, 0.5, 1)})`; g.fill(body); });
  g.fillStyle = b.col(60, a * 0.12 * q); g.fill(body); g.setLineDash([q * 10, 20]); g.lineJoin = 'round';
  for (const [w, l, v] of [[5, 58, 0.13], [2.4, 66, 0.3], [1, 92, 0.85]]) { g.lineWidth = (w * b.z) / z; g.strokeStyle = b.col(l, a * v); g.stroke(p); }
  g.setLineDash([]); g.restore();
  const K = knots(id); K.forEach(([x, y], i) => { const on = seg(q, (i / K.length) * 0.8, (i / K.length) * 0.8 + 0.2), tw = 0.7 + 0.3 * Math.sin(b.t * 2 + i * 2.4); b.glow(cx + x * z, cy + y * z, r * 0.055, a * on * tw * 0.85, 78); });
}
/** 盘着游的蛇 / 龙；从下往上绕 */
export function serpent(b: Brush, cx: number, cy: number, r: number, q: number, a: number, dragon = false, turns = 2.2) {
  const n = 70, m = Math.round(n * clamp(q)), P: [number, number, number][] = [];
  for (let i = 0; i <= m; i++) { const f = i / n, an = f * TAU * turns - 0.6 + b.t * 0.35, rr = r * (0.78 - f * 0.34) * (1 + 0.06 * Math.sin(b.t * 1.6 + f * 12)); P.push([cx + Math.cos(an) * rr, cy + r * (0.92 - f * 1.75) + Math.sin(an) * rr * 0.3, Math.sin(an)]); }
  const g = b.g;
  for (let i = 1; i < P.length; i++) {
    const f = i / n, wd = r * (dragon ? 0.085 : 0.06) * Math.sin(Math.min(1, f * 1.3 + 0.08) * 1.7) , front = 0.45 + 0.55 * (P[i][2] * 0.5 + 0.5);
    g.beginPath(); g.moveTo(P[i - 1][0], P[i - 1][1]); g.lineTo(P[i][0], P[i][1]);
    b.ink(wd * 2.4, 54, a * 0.12 * front); b.ink(wd, 66, a * 0.5 * front); b.ink(wd * 0.3, 92, a * 0.7 * front);
    if (i % 3 === 0) { g.beginPath(); g.moveTo(P[i][0], P[i][1] - wd * 0.4); g.lineTo(P[i][0] - (P[i][0] - P[i - 1][0]) * 0.8, P[i][1] - wd * (dragon ? 1.5 : 0.8)); b.ink(b.z * 0.8, 80, a * 0.6 * front); }
  }
  const e = P.at(-1), d = P.at(-3);
  if (!e || !d) return;
  const an = Math.atan2(e[1] - d[1], e[0] - d[0]), hr = r * (dragon ? 0.17 : 0.11);
  g.save(); g.translate(e[0], e[1]); g.rotate(an); g.scale(hr, hr);
  const head = shapeOf(dragon ? 'M-.8 -.5L-.2 -.62L-.9 -1.4L.1 -.72L.5 -.4L1.3 -.24L1.5 .02L1.1 .1L1.36 .3L.6 .42L-.1 .6L-.8 .5L-1.3 .9L-1 .2L-1.5 0Z' : 'M-.9 -.42C-.2 -.8 .7 -.5 1.2 0C.7 .5 -.2 .8 -.9 .42Z');
  g.lineWidth = b.z / hr; g.fillStyle = b.col(60, a * 0.45); g.fill(head); g.strokeStyle = b.col(92, a); g.stroke(head); g.restore();
  b.glow(e[0], e[1], hr * 2.2, a * 0.7, 66);
  if (dragon) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(e[0] + Math.cos(an) * hr * 1.3, e[1] + Math.sin(an) * hr * 1.3); g.quadraticCurveTo(e[0] + Math.cos(an + s * 0.9) * hr * 3, e[1] + Math.sin(an + s * 0.9) * hr * 3, e[0] + Math.cos(an + s * 1.5 + Math.sin(b.t * 2) * 0.2) * hr * 3.6, e[1] + Math.sin(an + s * 1.5) * hr * 3.6); b.neon(0.8 * b.z, a * 0.7); }
}

/* ---------- 武器 ---------- */
const W: Record<string, string> = {
  scythe: 'M-.42 1L.34 -.86M.34 -.86C-.1 -1.12 -.72 -.92 -1 -.3C-.62 -.62 -.12 -.68 .27 -.62M.1 -.2L.26 -.14',
  trident: 'M0 1L0 -.42M-.36 -.86L-.36 -.52C-.36 -.3 .36 -.3 .36 -.52L.36 -.86M0 -.42L0 -1M-.36 -.86L-.44 -.68M-.36 -.86L-.28 -.68M.36 -.86L.44 -.68M.36 -.86L.28 -.68M0 -1L-.09 -.8M0 -1L.09 -.8M-.12 -.3L.12 -.3',
  guns: 'M-1 -.42L-.12 -.42L-.12 -.2L-.62 -.2L-.76 .3L-.98 .3L-.86 -.2L-1 -.2ZM-.62 -.2L-.56 -.04L-.7 .02M1 -.12L.12 -.12L.12 .1L.62 .1L.76 .6L.98 .6L.86 .1L1 .1ZM.62 .1L.56 .26L.7 .32',
  disc: 'M-.6 0A.6 .6 0 1 0 .6 0A.6 .6 0 1 0 -.6 0M-.2 0A.2 .2 0 1 0 .2 0A.2 .2 0 1 0 -.2 0M.6 0L.98 -.24L.52 -.3M0 .6L.24 .98L.3 .52M-.6 0L-.98 .24L-.52 .3M0 -.6L-.24 -.98L-.3 -.52M.42 .42L.66 .7L.42 .6M-.42 -.42L-.66 -.7L-.42 -.6',
  kunai: 'M0 -1L.2 -.12L0 .12L-.2 -.12ZM0 .12L0 .7M-.05 .2L.05 .3M-.05 .35L.05 .45M-.05 .5L.05 .6M-.12 .84A.12 .12 0 1 0 .12 .84A.12 .12 0 1 0 -.12 .84',
  bow: 'M-.3 -1C.1 -.86 .62 -.5 .62 0C.62 .5 .1 .86 -.3 1M-.3 -1L-.62 0L-.3 1M-.62 0L1 0M1 0L.82 -.1M1 0L.82 .1M-.62 0L-.76 -.1M-.62 0L-.76 .1M.52 -.1L.68 -.1M.52 .1L.68 .1',
  claw: 'M-.7 -.9C-.4 -.2 -.3 .3 -.42 .9M-.1 -1C.16 -.3 .24 .3 .1 1M.5 -.9C.72 -.2 .74 .3 .6 .9M-.7 -.9C-.5 -.3 -.44 .2 -.42 .9M-.1 -1C.06 -.3 .1 .3 .1 1M.5 -.9C.62 -.3 .64 .3 .6 .9',
  mace: 'M0 -1L.08 -.82L.08 .4L-.08 .4L-.08 -.82ZM0 -.82L0 .4M-.26 .4L.26 .4M-.26 .4L-.3 .5M.26 .4L.3 .5M0 .4L0 .86M-.08 .92A.08 .08 0 1 0 .08 .92A.08 .08 0 1 0 -.08 .92',
  sword: 'M0 -1L.1 -.8L.1 .42L-.1 .42L-.1 -.8ZM0 -.74L0 .42M-.34 .42L.34 .42L.3 .52L-.3 .52ZM-.05 .52L-.05 .84M.05 .52L.05 .84M-.09 .92A.09 .09 0 1 0 .09 .92A.09 .09 0 1 0 -.09 .92',
  foil: 'M0 -1L0 .5M-.26 .5C-.26 .3 .26 .3 .26 .5C.26 .66 -.26 .66 -.26 .5M0 .6L0 .94M-.12 .94L.12 .94M-.2 .56C-.36 .7 -.2 .84 0 .82',
  lyre: 'M-.34 .8C-.9 .3 -.4 -.3 -.62 -.9M.34 .8C.9 .3 .4 -.3 .62 -.9M-.68 -.72L.68 -.72M-.34 .8L.34 .8M-.3 .72L-.36 -.72M-.1 .8L-.12 -.72M.1 .8L.12 -.72M.3 .72L.36 -.72M-.62 -.9C-.74 -1 -.8 -.86 -.72 -.8M.62 -.9C.74 -1 .8 -.86 .72 -.8',
  rifle: 'M-1 -.02L-.62 -.12L-.3 -.12L-.3 -.2L.3 -.2L.3 -.12L.72 -.12L.72 -.07L1 -.07M1 -.03L.72 -.03L.72 .02L.1 .04L.16 .4L.02 .44L-.08 .04L-.26 .04L-.34 .32L-.46 .3L-.4 .04L-.64 .06L-1 .2ZM-.16 -.2L-.16 -.3L.12 -.3L.12 -.2',
  sniper: 'M-1 0L-.66 -.1L-.2 -.12L.4 -.1L1 -.09M1 -.05L.4 -.04L-.1 .02L-.3 .04L-.38 .26L-.48 .24L-.44 .04L-.68 .08L-1 .2ZM-.4 -.22L-.4 -.34L.2 -.34L.2 -.22ZM-.24 -.22L-.24 -.12M.06 -.22L.06 -.11M.5 -.04L.4 .36M.5 -.04L.64 .36M-.02 .02L0 .16L-.12 .16L-.14 .03',
  lmg: 'M-1 -.04L-.6 -.14L-.24 -.16L-.24 -.24L.28 -.24L.28 -.14L.7 -.12L1 -.12M1 -.04L.7 -.02L.2 .04L-.26 .04L-.34 .3L-.46 .28L-.4 .06L-.64 .06L-1 .18ZM-.2 .04L-.2 .36L.16 .36L.16 .04M.62 -.02L.5 .42M.62 -.02L.78 .42',
};
export function weapon(b: Brush, kind: string, x: number, y: number, r: number, rot: number, a: number, q = 1) {
  if (a <= 0.01) return;
  const g = b.g;
  if (kind === 'whip') {
    const P: Pt[] = []; for (let i = 0; i <= 40; i++) { const f = i / 40; if (f > q) break; const an = rot - 1.2 + f * 3.4 + Math.sin(f * 7 - b.t * 7) * 0.22 * f, rr = r * (0.15 + f * 1.05); P.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.8]); }
    if (P.length > 1) { b.line(P).neon(1.7 * b.z, a); const [ex, ey] = P.at(-1)!; b.glow(ex, ey, r * 0.18, a, 74); }
    return;
  }
  const p = shapeOf(W[kind] || W.sword);
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(r, r);
  if (kind === 'sword' || kind === 'mace' || kind === 'kunai') { g.fillStyle = b.col(70, a * 0.22); g.fill(p); }
  for (const [w, l, v] of [[7, 60, 0.14], [3, 66, 0.32], [1.2, 94, 1]]) { g.lineWidth = (w * b.z) / r; g.strokeStyle = b.col(l, a * v); g.stroke(p); }
  g.restore();
}
