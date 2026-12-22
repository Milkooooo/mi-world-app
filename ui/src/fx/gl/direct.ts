// 导演：把一张卡的主招、副招、兵器、星座、星兽排成一幕。
import { back, inn, io, out } from '../kit';
import { castMs, CATALOG, type Aura, type MoveId } from '../catalog';
import { clamp, hump, seg, turn, type Scene } from './scene';
import { crackle } from './arcs';
import { beast, sky } from './figure';
import { PLAYS } from './plays';
import { rest, wield, type Arm } from './wield';

export type Cast = Aura & { arm?: Arm };
/** 前面这么多用来蓄力，后面放出来 */
export const LET = 0.32;
export const paintInk = (b: Scene, id: MoveId, x?: Aura) => { const m = CATALOG[id] || CATALOG.starry; if (x && id === x.main && x.own !== undefined) b.ink(x.own, x.own + 44, m.sat); else b.ink(m.hue, m.hue2 ?? m.hue, m.sat ?? 80); return PLAYS[id] || PLAYS.starry; };

/* ---------- 平时 ---------- */
export type IdleOpt = { k?: number; /** 画不画星座、星兽、兵器 */ figure?: boolean; /** 长出来几成 */ grown?: number; side?: [number, number, number] | null; charge?: number; /** 被按了一下，走到几成（0～1） */ poke?: number; /** 按一下的动静多大 */ punch?: number };
export function idleScene(b: Scene, x: Cast, o: IdleOpt = {}) {
  const { cx, cy, R } = b, k = o.k ?? 1, own = o.figure !== false && (x.arm?.id ? 'arm' : x.sky ? 'sky' : x.beast ? 'beast' : x.arm?.kind ? 'arm' : '');
  b.live = x.main === 'bolt';
  const main = paintInk(b, x.main, x), ch = o.charge || 0;
  b.glow(0, 0, 2.6, 0.12 * k);
  b.k = k * (own === 'arm' ? 0.4 : own ? 0.72 : 1) * (1 + ch * 0.6); main.idle(b); b.k = k;
  if (own) {
    const g = o.grown ?? 1;
    const z = o.poke ?? -1; // 正挥着的时候，飘着的那把先收起来
    if (own === 'arm') { const k = 1 - seg(z, 0, 0.04) * (1 - seg(z, 0.7, 1)); if (k > 0.01) rest(b, x.arm!, clamp(g * 1.4) * k, [0, 0, 0.1], b.w > b.h * 1.8 ? 1.14 : 0.98); }
    else if (own === 'sky') sky(b, x.sky!, 1.02, g, 0.95);
    else beast(b, x.beast!, 0.98, g, 0.9);
  }
  if (ch > 0) { b.k = 1; b.bits({ n: 420 * (0.4 + ch), way: 'gather', life: 0.9 - ch * 0.35, r: [1.3, 2.8], w: 2, drag: 2.2, size: [0.008, 0.03], long: 1.8, br: 2.4 * ch, fin: 0.2, fout: 0.15 }).glow(0, 0, 0.5 + ch * 1.4, ch * 1.3, b.W); if (ch > 0.55) crackle(b, { n: 5, r: 1.5, k: (ch - 0.55) * 1.9, every: 0.3, over: true }); }
  const q = o.poke ?? -1;
  if (q > 0 && q < 1) { const m = paintInk(b, x.main, x); b.k = o.punch ?? 0.9; b.q = q; b.dur = 1.25; b.s = q * 1.25; m.hit(b, q); if (own === 'arm') { b.k = 1; wield(b, x.arm!, 1, q); } b.glow(0, 0, 2.2, Math.exp(-b.s * 9) * 1.8, b.W); b.q = -1; b.k = k; b.post.waves = []; }
  // 副招：只借它一点味道，缩在角落
  const s = x.sub[0];
  if (s && PLAYS[s] && o.side !== null) { const wide = b.w > b.h * 1.8; b.at(...(o.side || [wide ? cx - R * 2.5 : b.w * 0.2, wide ? cy : b.h * 0.2, R * (wide ? 0.62 : 0.5)] as [number, number, number])); const d = b.dense; b.dense = d * 0.5; b.k = k * 0.55; paintInk(b, s, x).idle(b); b.dense = d; b.k = k; b.at(cx, cy, R); paintInk(b, x.main, x); }
}

/* ---------- 整屏放招 ---------- */
/** p 从 0 走到 1。lite：打开档案时的入场，短、底下的字还看得见 */
export function castScene(b: Scene, x: Cast, id: MoveId, p: number, o: { lite?: boolean; ms?: number } = {}) {
  b.live = x.main === 'bolt';
  const m = paintInk(b, id, x), own = id === x.main, c = seg(p, 0, LET), q = p < LET ? -1 : seg(p, LET, 1), P = b.post, armed = own && x.arm && (x.arm.id || x.arm.kind), calm = m.calm ?? 1;
  b.full = true;
  const dur = ((o.ms || castMs(id)) * (1 - LET)) / 1000;
  b.dur = dur; b.q = q; b.s = q * dur;
  // 灯先暗下来
  P.dim = seg(p, 0, 0.07) * (1 - io(seg(p, 0.9, 1))) * (o.lite ? 0.3 : 0.94);
  P.tint = [b.A[0] * 0.1, b.A[1] * 0.1, b.A[2] * 0.1];
  b.k = (1 - io(seg(p, 0.9, 1))) * (o.lite ? 0.78 : 1);
  const cx = b.cx, cy = b.cy;
  if (q >= 0) { const sh = Math.exp(-b.s * 4.2) * 0.055 * b.R, j = b.s * 34; b.cx += Math.sin(j) * sh + Math.sin(j * 2.3) * sh * 0.5; b.cy += Math.cos(j * 1.3) * sh; }
  // 底子：星空、烟云、浮尘
  b.field('mist', { k: (0.5 * io(c) + (q < 0 ? 0 : 0.35 * (1 - q))) * (0.4 + 0.6 * calm), x: [0.9, 0.7, 0.2, 0.1], g: 0.25 + c * 0.7 * (q < 0 ? 1 : 1 - q) }).dust(0.8 * seg(p, 0, 0.15), 110);
  b.core = q < 0 ? c : 1.6 * Math.exp(-b.s * 1.6) + 0.35;
  if (q < 0) {
    const vac = seg(c, 0.94, 1);
    if (m.seal !== 0) b.field('sigil', { x: [m.seal || 6, 0.72, 0.8, 1.55 + c * 0.35], at: [0, -1.15], g: out(seg(c, 0.05, 0.6)) * 1.15, k: 0.85 * (1 - vac) });
    b.gather(c, { n: 1500, r: 3.6 });
    if (own && x.sky) sky(b, x.sky, 1.5, seg(c, 0, 0.86), 1.1 * (1 - vac), [0, 0.12, -0.3]);
    if (own && x.beast) beast(b, x.beast, armed ? 1.5 : 1.32, seg(c, 0.05, 0.6), (armed ? 0.6 : 1) * (1 - seg(c, 0.9, 1)), [0, armed ? 0.2 : 0.05, armed ? -0.6 : 0]);
    if (!own || (!x.sky && !x.beast && !armed)) { const k = b.k; b.k = k * hump(c, 0.05, 0.6, 1.25); m.idle(b); b.k = k; }
    // 光越聚越亮，放出去之前猛地一收
    const e = inn(c); const l = (armed ? 0.3 : 1) * calm; b.glow(0, 0, 0.6 + 1.9 * c, (0.22 + e * 0.75 * (1 - vac)) * l, b.A).glow(0, 0, (0.12 + c * 0.2) * (1 - vac * 0.7), e * 1.3 * l, b.W);
    if (c > 0.5 && !armed) { const z = seg(c, 0.5, 0.95); b.field('orb', { k: 1.15 * z * (1 - vac) * calm, x: [0, 0.3 + 0.26 * z], g: 1 }); crackle(b, { n: 5, r: 1.5, k: 0.85 * z * (1 - vac), every: 0.3, over: true }); for (let i = 0; i < 3; i++) b.hoop((0.75 + i * 0.22) * (1 - vac * 0.8), turn(b.t * 2.2 + i * 2.1, b.t * 1.7 + i, 0), [0, 0, 0], 0.035, 1.1 * z); }
    P.rays = c * 0.7; P.light = 1 - vac * 0.45; P.chroma = c * (o.lite ? 0.0008 : 0.0022);
    if (armed) wield(b, x.arm!, c, -1);
  } else {
    const s = b.s;
    P.flash = Math.exp(-s * 26) * (o.lite ? 0.12 : 0.8) * calm; P.light = (o.lite ? 0.74 : 1) + Math.exp(-s * 7) * (o.lite ? 0.12 : 0.5) * calm; P.chroma = (o.lite ? 0.0014 : 0.0042) * Math.exp(-s * 3.2);
    b.field('flare', { k: 1.5 * calm * Math.exp(-s * 5.5), g: 1 + s * 2, over: true });
    if (own && x.sky) sky(b, x.sky, 1.5 + out(q) * 0.5, 1, 0.8 * (1 - seg(q, 0.35, 0.8)), [0, 0.12, -0.4]);
    if (own && x.beast) { const f = 1 - seg(q, 0.18, 0.5); if (f > 0) beast(b, x.beast, (armed ? 1.5 : 1.32) * (1 + back(seg(q, 0, 0.3)) * 0.35), 1, f * (armed ? 0.6 : 1), [0, 0.1 + q * 0.5, armed ? -0.5 : q]); }
    const k0 = b.k; if (armed) { b.k = k0 * 0.5; P.light *= 0.78; } // 兵器才是主角：别的光让一让
    m.hit(b, q); b.k = k0;
    if (armed) wield(b, x.arm!, 1, q);
  }
  b.cx = cx; b.cy = cy;
}
