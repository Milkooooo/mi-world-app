// 导演：把一张卡的主招、副招、兵器、星座、星兽排成一幕。
import { back, inn, io, out } from '../kit';
import { castMs, CATALOG, type Aura, type MoveId } from '../catalog';
import { clamp, hump, seg, type Flow, type Scene } from './scene';
import { cutOf } from '../cut';
import { blankPlan } from './page';
import { crackle } from './arcs';
import { flick, slice } from './blade';
import { SIDE, sigFor, sigOf, SIGS, type Sig } from '../sig';
import { ENCORE, LITE, roll } from './sigs';
import { idleOf } from './sig-idle';
import { beast, sky } from './figure';
import { PLAYS } from './plays';
import { knocks } from './knock';
import { rest, wield, type Arm } from './wield';
import { WINDS, type Cam } from './winds';

export type Cast = Aura & { arm?: Arm };
/** 前面这么多用来蓄力，后面放出来 */
export const LET = 0.32;
export const paintInk = (b: Scene, id: MoveId, x?: Aura) => { const m = CATALOG[id] || CATALOG.starry; if (x && id === x.main && sigFor(x) === 'gaze') { /* TA 的光是冷白的，没有温度 */ if (b.day) { b.A = [0.3, 0.45, 0.72]; b.B = [0.24, 0.36, 0.62]; b.W = [0.46, 0.6, 0.84]; } else { b.A = [0.62, 0.78, 1]; b.B = [0.5, 0.63, 0.86]; b.W = [0.95, 0.975, 1]; } } else if (x && id === x.main && x.own !== undefined) b.ink(x.own, x.own + 44, m.sat); else b.ink(m.hue, m.hue2 ?? m.hue, m.sat ?? 80); return PLAYS[id] || PLAYS.starry; };

/* ---------- 平时 ---------- */
/** 余韵用的底色：跟平时一样 */
export const idleInk = (b: Scene, x: Cast) => { paintInk(b, x.main, x); };
export type IdleOpt = { k?: number; /** 画不画星座、星兽、兵器 */ figure?: boolean; /** 长出来几成 */ grown?: number; side?: [number, number, number] | null; charge?: number; /** 被按了一下，走到几成（0～1） */ poke?: number; /** 按一下的动静多大 */ punch?: number; /** 特效前头那张卡在哪儿（像素）：中心、宽高 */ card?: number[]; /** 画的是卡面里头那一层 */ face?: boolean; /** 手里的卡歪了多少、拎起来多高（像素）、晃过之后几秒 */ sway?: { a: number; up: number; fall: number } };
export function idleScene(b: Scene, x: Cast, o: IdleOpt = {}) {
  const { cx, cy, R } = b, k = o.k ?? 1, own = o.figure !== false && (x.arm?.id ? 'arm' : x.sky ? 'sky' : x.beast ? 'beast' : x.arm?.kind ? 'arm' : '');
  b.live = x.main === 'bolt'; b.whip = x.arm?.kind === 'whip';
  const main = paintInk(b, x.main, x), ch = o.charge || 0;
  if (x.main !== 'metal' || !idleOf(x)) b.glow(0, 0, 2.6, 0.12 * k);
  // 有自己平时样子的，不用大家共用的那一套
  const mine = o.figure !== false && idleOf(x);
  if (mine) { b.furry = true; mine(b, x, { k: k * (1 + ch * 0.3), g: o.grown ?? 1, hit: (o.poke ?? -1) > 0 && o.poke! < 1 ? o.poke! * 1.4 : -1, card: o.card, face: o.face, lean: o.sway?.a ?? 0, up: (o.sway?.up ?? 0) / R, fall: o.sway?.fall ?? -1 }); paintInk(b, x.main, x); }
  else { b.k = k * (own === 'arm' ? 0.4 : own ? 0.72 : 1) * (1 + ch * 0.6); main.idle(b); b.k = k; }
  if (own && !mine) {
    const g = o.grown ?? 1;
    const z = o.poke ?? -1; // 正挥着的时候，飘着的那把先收起来
    if (own === 'arm') { const k = 1 - seg(z, 0, 0.04) * (1 - seg(z, 0.7, 1)); if (k > 0.01) rest(b, x.arm!, clamp(g * 1.4) * k, [0, 0, 0.1], b.w > b.h * 1.8 ? 1.14 : 0.98); }
    else if (own === 'sky') sky(b, x.sky!, 1.02, g, 0.95);
    else beast(b, x.beast!, 0.98, g, 0.9);
  }
  if (ch > 0) { b.k = 1; b.bits({ n: 420 * (0.4 + ch), way: 'gather', life: 0.9 - ch * 0.35, r: [1.3, 2.8], w: 2, drag: 2.2, size: [0.008, 0.03], long: 1.8, br: 2.4 * ch, fin: 0.2, fout: 0.15 }).glow(0, 0, 0.5 + ch * 1.4, ch * 1.3, b.W); if (ch > 0.55) crackle(b, { n: 5, r: 1.5, k: (ch - 0.55) * 1.9, every: 0.3, over: true }); }
  const q = o.poke ?? -1;
  if (q > 0 && q < 1 && !mine) { const m = paintInk(b, x.main, x); b.k = o.punch ?? 0.9; b.q = q; b.dur = 1.25; b.s = q * 1.25; const t = b.t; b.t = b.s + b.seed * 3; m.hit(b, q); b.t = t; if (own === 'arm') { b.k = 1; wield(b, x.arm!, 1, q); } b.glow(0, 0, 2.2, Math.exp(-b.s * 9) * 1.8, b.W); b.q = -1; b.k = k; b.post.waves = []; }
  // 副招：只借它一点味道，缩在角落
  const s = x.sub[0];
  if (s && PLAYS[s] && o.side !== null) { const wide = b.w > b.h * 1.8; b.at(...(o.side || [wide ? cx - R * 2.5 : b.w * 0.2, wide ? cy : b.h * 0.2, R * (wide ? 0.62 : 0.5)] as [number, number, number])); const d = b.dense; b.dense = d * 0.5; b.k = k * 0.55; paintInk(b, s, x).idle(b); b.dense = d; b.k = k; b.at(cx, cy, R); paintInk(b, x.main, x); }
}

/* ---------- 整屏放招 ---------- */
/** p 从 0 走到 1。lite：打开档案时的入场，短、底下的字还看得见 */
/** 命中那一下时间几乎停住，再猛地追回来：拳头到肉的那种顿 */
export function beat(p: number, at = LET + 0.012, len = 0.028) { if (p <= at || p >= at + len * 4) return p; const f = (p - at) / (len * 4); return at + len * 4 * (f < 0.25 ? f * 0.12 : 0.03 + 0.97 * ((f - 0.25) / 0.75) ** 1.15); }
/** 起手已经把前奏演完了的，放出去时就从碰上的那一刻接着演，别让人干等 */
const LEAD: Partial<Record<MoveId, number>> = { stamp: 0.1, fusion: 0.35, theatre: 0.13, chalk: 0.06, medic: 0.16, blossom: 0.1, crossword: 0.05, odin: 0.07 };
const FLOWS: Record<Cam, Flow> = { push: 'front', dolly: 'front', rise: 'up', drop: 'down', quake: 'down', left: 'left', right: 'right', spin: 'spin', pull: 'front', pulse: '', float: '', still: '' };
/** 镜头跟着招式走，每一招走法不同：推近、抬头、往下砸、横着甩、打转、猛冲…… */
function shoot(b: Scene, p: number, cam: Cam, side: number, lite?: boolean) {
  const k = lite ? 0.35 : 1, c = seg(p, 0.03, LET), up = p < LET, s = Math.max(0, p - LET) * 9, e = up ? 0 : Math.exp(-s * 1.5), kick = up ? 0 : Math.exp(-s * 2.6), L = b.lens;
  let zoom = up ? 0.2 * inn(c) : 0.2 * kick + 0.035 * (1 - Math.exp(-s)), roll = side * (up ? 0.03 * io(c) : 0.03 * Math.exp(-s * 1.3) * Math.cos(s * 3.2)), x = side * e * Math.sin(s * 7) * 0.01, y = e * Math.cos(s * 6) * 0.008, blur = up ? 0.05 * seg(c, 0.85, 1) : 0.2 * Math.exp(-s * 3.4);
  if (cam === 'dolly') { zoom = up ? 0.36 * inn(c) : 0.42 * kick; blur = up ? 0.12 * inn(c) : 0.3 * Math.exp(-s * 3); }
  else if (cam === 'rise') { y = up ? -0.075 * (1 - io(c)) : 0.05 * e * Math.cos(s * 2.6); zoom *= 0.8; }
  else if (cam === 'drop') { y = up ? 0.06 * io(c) : -0.075 * e * Math.cos(s * 4.2); blur *= 0.7; }
  else if (cam === 'left' || cam === 'right') { const d = cam === 'left' ? 1 : -1; x = d * (up ? 0.06 * io(c) : -0.085 * e * Math.cos(s * 2.4)); roll = d * (up ? -0.035 * io(c) : 0.06 * e * Math.cos(s * 2.8)); }
  else if (cam === 'spin') { roll = side * (up ? 0.2 * inn(c) : -0.16 * e * Math.cos(s * 1.7)); }
  else if (cam === 'pull') { zoom = up ? 0.2 * (1 - io(c)) : 0.34 * kick; blur = up ? 0 : 0.28 * Math.exp(-s * 3); }
  else if (cam === 'quake') { y = up ? Math.sin(c * 95) * 0.006 * c : e * Math.sin(s * 15) * 0.022; x += up ? Math.cos(c * 77) * 0.004 * c : 0; roll *= 0.6; }
  else if (cam === 'pulse') { const n = (a: number) => (c < a ? 0 : Math.exp(-(c - a) * 11)); zoom = up ? 0.09 * c + 0.05 * (n(0.2) + n(0.5) * 1.3 + n(0.8) * 1.6) : zoom; }
  else if (cam === 'float') { roll = side * 0.07 * Math.sin(p * 5); y = 0.025 * Math.sin(p * 6.5); zoom = 0.07 + (up ? 0.05 * io(c) : 0.05 * Math.exp(-s)); blur *= 0.4; x = side * 0.02 * Math.sin(p * 4); }
  else if (cam === 'still') { zoom = up ? 0 : 0.17 * Math.exp(-s * 4) + 0.03 * (1 - Math.exp(-s)); roll = 0; x = side * e * Math.sin(s * 9) * 0.014; blur = up ? 0 : 0.14 * Math.exp(-s * 5); }
  // 往旁边挪多少就多推近一点，不然会露出画面外头
  L.x = x * k; L.y = y * k; L.roll = roll * k; L.zoom = zoom * k + 0.02 + 2 * Math.max(Math.abs(L.x), Math.abs(L.y)) + Math.abs(L.roll) * 0.9; L.blur = blur * k;
}
/** 专属大招：从头到尾自己排，不走“蓄力、放出去”那一套 */
function signature(b: Scene, x: Cast, id: Sig, p: number, o: { lite?: boolean; ms?: number }) {
  const side = !o.lite && b.combo >= 3 ? ENCORE[id] : undefined, ms = o.ms || (side && SIDE[id]?.ms) || SIGS[id].ms;
  b.t = (p * ms) / 1000 + b.seed * 3; b.full = true; b.live = x.main === 'bolt'; b.whip = x.arm?.kind === 'whip'; b.dur = ms / 1000; b.core = 0.6;
  paintInk(b, x.main, x);
  if (o.lite) { b.k = seg(p, 0, 0.05) * (1 - io(seg(p, 0.86, 1))); b.post.dim = 0.32 * b.k; b.post.bloom = 0.62; b.ahead(() => LITE[id](b, p, x)); return; }
  if (!b.plan) { b.plan = blankPlan(b.w, b.h); b.fake = true; }
  b.mid = io(clamp(Math.min(p, 1 - p) * b.dur / 0.7));
  if (!side) return roll(b, id, p);
  // 开头结尾和真页面一模一样，换过来看不出来
  b.k = 1 - io(seg(p, 0.93, 0.995)); b.lit = b.k; b.sheet('plain');
  side(b, p, x);
  const e = 1 - b.k; b.amb += (1 - b.amb) * e;
}
export function castScene(b: Scene, x: Cast, id: MoveId, p0: number, o: { lite?: boolean; ms?: number } = {}) { play(b, x, id, p0, o); if (b.knock.length) { paintInk(b, id, x); knocks(b, id, b.knock, 1 - seg(p0, 0.92, 0.995)); } }
function play(b: Scene, x: Cast, id: MoveId, p0: number, o: { lite?: boolean; ms?: number }) {
  // 放招用自己的钟，从零走起：不少转速是边转边变的，拿开机以来的总时间去乘，app 开久了就会乱转
  const own_ = sigOf(x, id);
  if (own_) return signature(b, x, own_, p0, o);
  b.t = (p0 * (o.ms || castMs(id))) / 1000 + b.seed * 3;
  const slit = !o.lite && !!cutOf(x, id, x.arm?.kind), p = slit || PLAYS[id]?.bare ? p0 : beat(p0);
  b.live = x.main === 'bolt'; b.whip = x.arm?.kind === 'whip';
  const W = WINDS[id]; if (!slit) shoot(b, p, W?.[0] || 'push', b.seed > 0.5 ? 1 : -1, o.lite || PLAYS[id]?.bare);
  const m = paintInk(b, id, x), own = id === x.main, c = seg(p, 0, LET), q0 = p < LET ? -1 : seg(p, LET, 1), lead = LEAD[id] || 0, q = q0 < 0 ? -1 : lead + (1 - lead) * q0, P = b.post, armed = own && x.arm && (x.arm.id || x.arm.kind), calm = m.calm ?? 1;
  b.full = true;
  const dur = ((o.ms || castMs(id)) * (1 - LET)) / 1000;
  b.dur = dur; b.q = q; b.s = q * dur;
  // 灯先暗下来
  P.dim = seg(p, 0, 0.07) * (1 - io(seg(p, 0.9, 1))) * (o.lite ? 0.3 : 0.94);
  P.tint = [b.A[0] * 0.1, b.A[1] * 0.1, b.A[2] * 0.1];
  b.k = (1 - io(seg(p, 0.9, 1))) * (o.lite ? 0.78 : 1);
  if (o.lite && own && x.main === 'void' && cutOf(x, id, x.arm?.kind)?.gap === 0.1) { b.k = seg(p0, 0, 0.05) * (1 - io(seg(p0, 0.86, 1))); b.core = 0.7; b.lens = { zoom: 0, roll: 0, x: 0, y: 0, blur: 0 }; b.ahead(() => flick(b, p0)); return; }
  // 划开屏幕的那几招从头到尾自己排
  const cut = o.lite ? null : cutOf(x, id, x.arm?.kind);
  if (cut) { b.core = 0.8; slice(b, armed ? x.arm : undefined, cut, p, o.ms || castMs(id)); return; }
  const cx = b.cx, cy = b.cy;
  if (W) b.flow = FLOWS[W[0]];
  if (q >= 0) { const sh = Math.exp(-(q0 * dur) * 4.2) * 0.055 * b.R, j = (q0 * dur) * 34; b.cx += Math.sin(j) * sh + Math.sin(j * 2.3) * sh * 0.5; b.cy += Math.cos(j * 1.3) * sh; }
  // 底子：星空、烟云、浮尘
  b.field('mist', { k: (W ? 0.6 : 1) * (0.5 * io(c) + (q < 0 ? 0 : 0.35 * (1 - q))) * (0.4 + 0.6 * calm), x: [0.9, 0.7, 0.2, 0.1], g: 0.25 + c * 0.7 * (q < 0 ? 1 : 1 - q) }).dust(0.8 * seg(p, 0, 0.15), 110);
  b.core = q < 0 ? c : 0.9 * Math.exp(-(q0 * dur) * 2.4) + 0.35;
  if (q < 0) {
    const vac = seg(c, 0.94, 1);
    if (!W && m.seal !== 0) b.field('sigil', { x: [m.seal || 6, 0.72, 0.8, 1.55 + c * 0.35], at: [0, -1.15], g: out(seg(c, 0.05, 0.6)) * 1.15, k: 0.85 * (1 - vac) });
    if (!W && !m.bare) b.gather(c, { n: 1500, r: 3.6 });
    if (own && x.sky) sky(b, x.sky, 1.5, seg(c, 0, 0.86), 1.1 * (1 - vac), [0, 0.12, -0.3]);
    if (own && x.beast) beast(b, x.beast, armed ? 1.5 : 1.32, seg(c, 0.05, 0.6), (armed ? 0.6 : 1) * (1 - seg(c, 0.9, 1)), [0, armed ? 0.2 : 0.05, armed ? -0.6 : 0]);
    if (m.wind) m.wind(b, c);
    else if (W) { const k = b.k; b.k = k * (own && armed ? 0.5 : own && (x.sky || x.beast) ? 0.8 : 1); W[1](b, c); b.k = k; }
    else if (!own || (!x.sky && !x.beast && !armed)) { const k = b.k; b.k = k * hump(c, 0.05, 0.6, 1.25); m.idle(b); b.k = k; }
    // 光越聚越亮，放出去之前猛地一收
    if (!W && !m.bare) { const e = inn(c); const l = (armed ? 0.3 : 1) * calm; b.glow(0, 0, 0.6 + 1.9 * c, (0.22 + e * 0.75 * (1 - vac)) * l, b.A).glow(0, 0, (0.12 + c * 0.2) * (1 - vac * 0.7), e * 1.3 * l, b.W);
    }
    P.rays = c * 0.7; P.light = 1 - vac * 0.45; P.chroma = c * (o.lite ? 0.0008 : 0.0022);
    if (armed) wield(b, x.arm!, c, -1);
  } else {
    const s = q0 * dur;
    P.flash = Math.exp(-s * 34) * (o.lite ? 0.1 : 0.26) * calm; P.light = (o.lite ? 0.74 : 1) + Math.exp(-s * 9) * (o.lite ? 0.1 : 0.16) * calm; P.chroma = (o.lite ? 0.0014 : 0.0042) * Math.exp(-s * 3.2);
    if (!m.bare && !W) b.field('flare', { k: 0.5 * calm * Math.exp(-s * 9), g: 0.8 + s * 2, over: true });
    if (own && x.sky) sky(b, x.sky, 1.5 + out(q) * 0.5, 1, 0.8 * (1 - seg(q, 0.35, 0.8)), [0, 0.12, -0.4]);
    if (own && x.beast) { const f = 1 - seg(q, 0.18, 0.5); if (f > 0) beast(b, x.beast, (armed ? 1.5 : 1.32) * (1 + back(seg(q, 0, 0.3)) * 0.35), 1, f * (armed ? 0.6 : 1), [0, 0.1 + q * 0.5, armed ? -0.5 : q]); }
    const k0 = b.k; if (armed) { b.k = k0 * 0.5; P.light *= 0.78; } // 兵器才是主角：别的光让一让
    m.hit(b, q); b.k = k0;
    if (armed) wield(b, x.arm!, 1, q);
  }
  b.cx = cx; b.cy = cy;
}
