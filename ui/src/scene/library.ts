// 档案馆 → 图书馆：每个分区是一排高得看不见顶的书架，书脊就是一份份档案（越厚内容越多）。
// 左右走、上下爬，点一本：抽出来、飞到面前、翻开第一页。
import type { Archive, Row } from '../data/types';
import { cardText, leadOf, plain, titleOf } from '../lib/format';
import { pname, rowsOf, TABLE_TITLE, wname } from '../lib/lookup';
import { SECTIONS } from '../pages/ArchivePage';
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';
import { dotCloud, hsl, makeCard, makeMesh, makeProg, makeTex, mul4, NOISE, putPrint, seedOf, trs, type M4, type V3 } from './gl';
import { board, PAGE, page, SPINE } from './paint';
import { press, printer, toCanvas, type Job, type Print } from './press';
import { ease, type Host, type Label, type Scene, type Stage } from './stage';

const P = 2.62, CW = 2.3, RH = 0.64, DEEP = 0.42, LAMP = 3.2;
const COLS = 51, ROWS = 8, SLOTS = COLS * ROWS;
/** 有正文的分区，一区一排书架 */
export const CASES = Object.entries(SECTIONS).filter(([, s]) => s.table).map(([key, s]) => ({ key, title: s.title, table: s.table! }));
const TINT: Record<string, number> = { chapters: 8, relationships: 338, memories: 36, quotes: 190, lore_entities: 222, writing_rules: 150, plot_threads: 280, setting_overrides: 20, patch_notes: 96, backfill_tasks: 210, sources: 30, archive_checks: 170, search_terms: 256 };

const LEATHER = [6, 18, 28, 214, 158, 342, 236];

type Book = { r: Row; x: number; t: number; h: number; c: V3; lean: number; row: number; i: number };
type Case = { key: string; title: string; table: string; rows: Book[][]; books: Book[]; high: number };

export function library(st: Stage, host: Host, a: Archive, pid: string, id?: string): Scene {
  const gl = st.gl, card = makeCard(gl), full = motionLevel() === 'full';
  const lay = new Map<number, Case>();
  /** 把一区的档案一本本码上去；走到跟前才码 */
  const caseAt = (k: number): Case | null => {
    const s = CASES[k];
    if (!s) return null;
    let c = lay.get(k);
    if (c) return c;
    const all = rowsOf(a, s.table).filter((r) => pid === 'all' || r.project_id === pid), rows: Book[][] = [[]], books: Book[] = [], hue = TINT[s.table] ?? 30;
    let x = 0;
    all.forEach((r, i) => {
      const z = seedOf(String(r.id)), q = (n: number) => ((z >>> n) & 255) / 255, len = plain(leadOf(r)).length;
      const t = 0.1 + Math.min(0.12, Math.sqrt(len) * 0.0034) + q(0) * 0.02, h = 0.43 + q(8) * 0.13;
      if (x + t > CW - 0.1) { rows.push([]); x = 0; }
      const old = r.active === false || r.is_latest === false, lum = 0.17 + q(16) * 0.17;
      // 多数是这一区的颜色，夹着几本别的皮面，才像真的书架
      const skin = q(20) < 0.68 ? hue + (q(4) - 0.5) * 22 : LEATHER[(z >>> 4) % LEATHER.length];
      const b: Book = { r, x: x + t / 2 - CW / 2 + 0.05, t: t - 0.008, h, c: hsl((skin + 360) % 360, old ? 0.1 : 0.3 + q(12) * 0.28, old ? lum * 0.7 : lum), lean: 0, row: rows.length - 1, i };
      rows[rows.length - 1].push(b); books.push(b); x += t;
    });
    // 每排最后空着的地方，末尾那本斜靠着；书少的时候从眼前那一格开始摆
    if (rows.length <= 4) { rows.unshift([], []); for (const b of books) b.row += 2; }
    for (const r of rows) { const b = r[r.length - 1]; if (b && CW / 2 - b.x - b.t / 2 > 0.3) b.lean = 0.2; }
    c = { ...s, rows, books, high: Math.max(7, rows.length) };
    lay.set(k, c);
    return c;
  };

  /* ---------- 书脊上的字：一张大图分成很多小格，看得见的书轮流用 ---------- */
  const [aw, ah] = [COLS * SPINE[0], ROWS * SPINE[1]], atlas = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v);
  const slotOf = new Map<string, number>(), used = new Array<string>(SLOTS).fill('');
  let turn = 0;
  const pageTex = makeTex(gl, board(2, 2)[0], { mip: true });
  let leaf: Extract<Job, { kind: 'page' }>['o'] | null = null, leafed: Print | null = null, gone = false;

  /* ---------- 方块：书、木板、封面都是它 ---------- */
  const cube: number[] = [];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; for (const [u, v] of s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { const p = [0, 0, 0]; p[ax] = s / 2; p[(ax + 1) % 3] = u / 2; p[(ax + 2) % 3] = v / 2; cube.push(...p, ...n); } }
  const C = new Float32Array(cube), box = makeMesh(gl, [{ data: C, layout: [[0, 3], [1, 3]] }, { data: new Float32Array(12), layout: [[2, 4], [3, 4], [4, 4]], inst: true, dynamic: true }]);
  const one = makeMesh(gl, [{ data: C, layout: [[0, 3], [1, 3]] }, { data: new Float32Array(12), layout: [[2, 4], [3, 4], [4, 4]], inst: true, dynamic: true }]);
  const prog = makeProg(gl, `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec4 p;layout(location=3) in vec4 s;layout(location=4) in vec4 c;uniform mat4 uV,uP,uM;out vec3 l;out vec3 w;flat out vec3 n;flat out vec3 fn;flat out vec4 S;flat out vec4 K;
void main(){l=a*s.xyz;vec3 q=l;float g=p.w;if(g!=0.){q.y+=s.y*.5;q=vec3(q.x*cos(g)-q.y*sin(g),q.x*sin(g)+q.y*cos(g),q.z);q.y-=s.y*.5;}vec4 v=uM*vec4(q+p.xyz,1.);w=v.xyz;n=b;fn=normalize((uM*vec4(b,0.)).xyz);S=s;K=c;gl_Position=uP*uV*v;}`,
    NOISE + `in vec3 l;in vec3 w;flat in vec3 n;flat in vec3 fn;flat in vec4 S;flat in vec4 K;uniform sampler2D uT;uniform vec3 uE;uniform float uDim,uA,uTime;uniform vec2 uCell;out vec4 o;
void main(){vec3 c=K.rgb;float sh=0.,gl=0.;vec3 gold=vec3(.95,.76,.42);
if(S.w<.5){if(n.z>.5){float u=l.x/S.x*2.,v=l.y/S.y;c*=1.18-.62*pow(abs(u),2.6);float bd=smoothstep(.012,.006,abs(abs(v)-.43))+smoothstep(.008,.003,abs(abs(v)-.405));c=mix(c,gold*(1.-.5*u*u),bd*.7);gl=bd*.6;
 if(K.w>=0.){float hh=S.y*.76;vec2 t=vec2(l.x/(hh*uCell.y)+.5,.5-l.y/hh);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float col=mod(K.w,51.),row=floor(K.w/51.);vec4 q=texture(uT,(vec2(col,row)+t)/vec2(51.,8.));c=c*(1.-q.a)+q.rgb*1.05;gl=max(gl,q.a);}}sh=.25;}
 else if(n.y>.5){c=vec3(.86,.79,.64)*(.75+.25*sin(l.x*900.));if(abs(l.x)>S.x*.5-.012||l.z<-S.z*.5+.01)c=K.rgb;}else c*=.8;}
else if(S.w<1.5){vec3 q=S.y>S.x?w.yxz:w;float g=vn(vec3(q.x*2.2,q.y*34.,q.z*30.))*.6+vn(vec3(q.x*7.,q.y*90.,q.z*80.))*.4;c*=.55+.8*g;}
else if(S.w>3.5){c*=.9+.9*smoothstep(-.5,.5,l.y/S.y);}
else if(S.w<2.5){c=vec3(.93,.88,.76)*(.86+.14*sin((n.x!=0.?l.z:l.z)*1500.));}
else{float e=min(S.x*.5-abs(l.x),S.y*.5-abs(l.y));if(abs(n.z)>.5){c*=.86+.3*vn(vec3(l.xy*60.,1.));float f=smoothstep(.006,.002,abs(e-.045))+smoothstep(.004,.001,abs(e-.06));float d=length(l.xy);f+=smoothstep(.006,.002,abs(d-.16))+smoothstep(.006,.002,abs(abs(l.x)+abs(l.y)-.12));c=mix(c,gold,clamp(f,0.,1.)*.8);}}
vec3 lp=vec3((floor(w.x/${P.toFixed(2)})+.5)*${P.toFixed(2)},(floor(w.y/${LAMP.toFixed(1)})+.5)*${LAMP.toFixed(1)},.34),L=lp-w;float ld=length(L);float lit=max(0.,dot(fn,L/ld)*.7+.3)*1.5/(1.+ld*ld*1.15);vec3 E=uE-w;float ed=length(E);float hand=(.28+.72*max(0.,dot(fn,E/ed)))*1.55/(1.+ed*ed*.055);
float occ=S.w<1.5&&S.w>.5?1.:smoothstep(-${DEEP.toFixed(2)},.0,w.z)*.55+.45;
vec3 col=c*(vec3(1.,.72,.44)*lit*1.12+vec3(1.,.9,.78)*hand+vec3(.10,.11,.2))*occ;col=col*1.22/(1.+col*.42);float sw=fract((w.x*.8-w.y)*.11-uTime*.075);col+=vec3(1.,.8,.45)*gl*(pow(max(0.,1.-abs(sw-.5)*9.),2.)*1.5+.1);col=mix(col*uDim,vec3(.022,.018,.05),smoothstep(5.,15.,ed));o=vec4(col*uA,uA);}`);
  const I = trs([0, 0, 0]);
  const drawBox = (m: typeof box, M: M4, dim: number) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas); prog.use().m4('uV', st.V).m4('uP', st.P).m4('uM', M).i('uT', 0).v3('uE', st.eye).f('uDim', dim).f('uA', st.fade).f('uTime', st.time).v2('uCell', 0, SPINE[0] / SPINE[1]); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, m.count); };
  const solo = (M: M4, size: V3, kind: number, c: V3, slot = -1, dim = 1) => { one.set(1, new Float32Array([0, 0, 0, 0, ...size, kind, ...c, slot])); one.count = 1; drawBox(one, M, dim); };
  const dust = dotCloud(gl, 420, 63, (r) => ({ p: [(r() - 0.5) * 7, (r() - 0.5) * 7, (r() - 0.5) * 7], s: 0.01 + Math.pow(r(), 5) * 0.035, c: [1, 0.82, 0.55] }));

  /* ---------- 飘着的蜡烛：一根白蜡、一苗火 ---------- */
  const flame = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR;out vec2 p;void main(){p=a;vec4 v=uV*vec4(uO,1.);v.xy+=a*uR*vec2(.55,1.);gl_Position=uP*v;}`,
    NOISE + `in vec2 p;uniform float uTime,uA;out vec4 o;void main(){float y=p.y*.5+.5;float w=(vn(vec3(p.y*1.4-uTime*2.6,uTime*.7,3.))-.5)*.5*y*y;float x=(p.x+w)/(.62*pow(max(0.,1.-y),.7)*smoothstep(-.06,.3,y)+.001);float b=smoothstep(1.,.2,abs(x))*step(0.,y);float h=smoothstep(.85,.0,length(vec2(p.x*1.6,(y-.3)*1.7)));vec3 c=mix(vec3(1.,.42,.1),vec3(1.,.86,.5),h);c=mix(c,vec3(.25,.4,1.),smoothstep(.16,.0,y)*.7);o=vec4(c*b*(.6+1.4*h)*uA,0.);}`);
  const candle = (i: number, j: number) => { const z0 = seedOf('c' + i + '/' + j), q = (n: number) => ((z0 >>> n) & 255) / 255; return { p: [(i + 0.2 + q(0) * 0.6) * 1.5, (j + 0.15 + q(8) * 0.7) * 1.7, 0.75 + q(16) * 0.85] as V3, s: 0.8 + q(4) * 0.5, f: q(12) * 6.28 }; };
  const moon = hsl(222, 0.7, 0.72);
  let ladder = 0.5 * P, seen = '';

  /* ---------- 镜头：人在过道里 ---------- */
  let x = 0, y = 1.75, vx = 0, vy = 0, tx: number | null = 0, ty: number | null = null, z = 4.3, tz = 4.3, held = false, yaw = full ? -1.05 : 0, at = -1, dirty = true, key = '', on: { c: number; b: Book } | null = null, show: { c: number; b: Book } | null = null, k = 0, dragged = 0, want: Book[] = [];
  let palm: { x: number; y: number; w: number; h: number; ry: number } | null = null, lent = false;
  const tall = (c: number) => (caseAt(c)?.high || 7) * RH;
  const find = (rid: string) => { for (let c = 0; c < CASES.length; c++) { const b = caseAt(c)!.books.find((v) => String(v.r.id) === rid); if (b) return { c, b }; } return null; };
  if (full) { x = -1.6; tx = 0; }

  /** 看得见的书和书架 */
  const build = () => {
    const out: number[] = [], c0 = Math.round(x / P), r0 = Math.floor((y - z * 0.62) / RH), r1 = Math.ceil((y + z * 0.62) / RH);
    want = [];
    const wood: V3 = [0.36, 0.22, 0.13], dark: V3 = [0.17, 0.1, 0.065];
    for (let c = c0 - 3; c <= c0 + 4; c++) {
      const s = caseAt(c); if (!s) continue;
      const cx = c * P, lo = Math.max(0, r0), hi = Math.min(s.high, r1), top = s.high * RH;
      const y0 = Math.max(-0.02, lo * RH - 0.5), y1 = Math.min(top, hi * RH + 0.5), mid = (y0 + y1) / 2, len = y1 - y0;
      if (len <= 0) continue;
      out.push(cx, mid, -DEEP - 0.02, 0, CW + 0.2, len, 0.04, 1, ...dark, -1);
      for (const q of [-1, 1]) out.push(cx + q * (CW / 2 + 0.07), mid, -DEEP / 2 + 0.03, 0, 0.15, len, DEEP + 0.1, 1, ...wood, -1);
      for (let r = lo; r <= hi; r++) out.push(cx, r * RH - 0.025, -DEEP / 2 + 0.01, 0, CW, 0.05, DEEP + 0.04, 1, ...wood, -1);
      if (hi === s.high) { out.push(cx, top + 0.07, -DEEP / 2 + 0.06, 0, CW + 0.42, 0.16, DEEP + 0.24, 1, ...wood, -1); out.push(cx, top + 0.18, -DEEP / 2 + 0.06, 0, CW + 0.3, 0.07, DEEP + 0.16, 1, ...dark, -1); }
      for (let r = lo; r < hi; r++) for (const b of s.rows[r] || []) {
        if (show?.b === b) continue;
        const slot = slotOf.get(String(b.r.id)) ?? -1;
        if (slot < 0 && Math.abs(c - c0) < 2) want.push(b);
        const q = ((seedOf(String(b.r.id)) >>> 20) & 15) / 15;
        out.push(cx + b.x + (b.lean ? 0.05 : 0), r * RH + b.h / 2, -0.21 - q * 0.05, b.lean, b.t, b.h, 0.36, 0, ...b.c, slot);
      }
    }
    if (r0 < 1) out.push(x, -0.06, 2.2, 0, 26, 0.08, 7, 1, 0.24, 0.15, 0.1, -1);
    want.sort((p, q) => Math.abs((p.row + 0.5) * RH - y) - Math.abs((q.row + 0.5) * RH - y));
    const d = new Float32Array(out); box.set(1, d); box.count = d.length / 12;
  };
  const letter = (p: [Book, Print]) => {
    // 找一个空格子；没有就用掉最早那一格（还在屏幕上的下一帧会重新排队）
    const rid = String(p[0].r.id);
    inked.delete(rid);
    if (slotOf.has(rid)) return;
    const s = turn++ % SLOTS, old = used[s];
    if (old) slotOf.delete(old);
    used[s] = rid; slotOf.set(rid, s); dirty = true;
    gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (s % COLS) * SPINE[0], Math.floor(s / COLS) * SPINE[1], SPINE[0], SPINE[1], gl.RGBA, gl.UNSIGNED_BYTE, p[1].levels[0]);
  };
  /** 正在后台烫金的书名 */
  const inked = new Set<string>();
  const deck = printer<Book>(10, () => {
    let b = urgent; urgent = null;
    while (!b && want.length) { const x = want.shift()!, rid = String(x.r.id); if (!inked.has(rid) && !slotOf.has(rid)) b = x; }
    if (!b) return null;
    inked.add(String(b.r.id));
    return { key: b, job: { kind: 'spine', title: titleOf(b.r), ink: 'rgb(246,222,168)' } };
  }, (...p) => letter(p));
  let urgent: Book | null = null;
  const S = (v: number) => { const q = clamp(v, 0, 1); return q * q * (3 - 2 * q); };

  let laid = false;
  const scene: Scene = {
    prep() { if (!laid) { laid = true; build(); } deck.turn(8); return slotOf.size > 70 || (!want.length && deck.idle()); },
    mood: { c1: hsl(250, 0.5, 0.26), c2: hsl(24, 0.6, 0.2), base: [0.02, 0.016, 0.045], k: 0.5 },
    draw(t, dt) {
      const max = (CASES.length - 1) * P;
      if (!held) { x += vx * dt; y += vy * dt; const f = Math.exp(-dt * 2.4); vx *= f; vy *= f; if (tx === null && Math.abs(vx) < 0.7) { tx = clamp(Math.round((x + vx * 0.4) / P), 0, CASES.length - 1) * P; vx = 0; } }
      if (tx !== null && !held) x = ease(x, tx, dt, Math.abs(tx - x) > P * 1.5 ? 2.6 : 4.5);
      if (ty !== null) y = ease(y, ty, dt, 4);
      x = clamp(x, -0.7, max + 0.7);
      const c = clamp(Math.round(x / P), 0, CASES.length - 1), lid = Math.max(1.75, tall(c) - 1.1);
      if (y < 1.35) y = held ? 1.35 : ease(y, 1.35, dt, 14); if (y > lid) y = held && y < lid + 0.4 ? y : ease(y, lid, dt, 8);
      // 走得快就退远一点，好看清一整排
      const run = Math.max(Math.abs(vx), tx !== null ? Math.abs(tx - x) * 1.6 : 0);
      z = ease(z, (on ? 4.3 : tz) + Math.min(2.4, run * 0.28), dt, 3); yaw = ease(yaw, on ? 0 : clamp(vx * -0.03, -0.3, 0.3), dt, full ? 2.4 : 9);
      const e: V3 = [x + Math.sin(yaw) * z, y, Math.cos(yaw) * z];
      st.camera(e, [x, y, 0], 0.9);
      if (c !== at) { at = c; host.tell({ at: c, total: CASES.length }); }
      st.sky(1);
      deck.turn(2);
      const nk = [Math.round(x / P), Math.floor((y - z * 0.62) / RH), Math.ceil((y + z * 0.62) / RH)].join();
      if (nk !== key || dirty) { key = nk; dirty = false; build(); }
      k = ease(k, on ? 1 : 0, dt, on ? 2.1 : 4.6); if (on && k > 0.995) k = 1;
      gl.enable(gl.DEPTH_TEST);
      drawBox(box, I, 1 - 0.62 * S(k * 1.4));
      // 靠在书架上的梯子，顺着轨道跟过来，慢半拍
      ladder = ease(ladder, (Math.round(x / P) + 0.5) * P, dt, 1.6);
      if (k < 0.98) {
        const lo = Math.max(0, y - z * 0.75), hi = y + z * 0.75, mid = (lo + hi) / 2, dim = 1 - 0.62 * S(k * 1.4);
        for (const q of [-1, 1]) solo(trs([ladder + q * 0.2, mid, 0.17]), [0.05, hi - lo, 0.05], 1, [0.5, 0.31, 0.17], -1, dim);
        for (let i = Math.floor(lo / 0.4); i <= Math.ceil(hi / 0.4); i++) if (i > 0) solo(trs([ladder, i * 0.4, 0.17]), [0.36, 0.04, 0.045], 1, [0.42, 0.25, 0.14], -1, dim);
      }
      // 灯
      gl.depthMask(false);
      for (let i = c - 3; i <= c + 3; i++) for (let j = Math.floor(y / LAMP) - 1; j <= Math.floor(y / LAMP) + 1; j++) {
        if (i < -1 || i >= CASES.length || (j + 0.5) * LAMP > Math.max(tall(Math.max(0, i)), tall(Math.min(CASES.length - 1, i + 1))) || j < 0) continue;
        const p: V3 = [(i + 0.5) * P, (j + 0.5) * LAMP, 0.3], f = 0.92 + 0.08 * Math.sin(t * 7 + i * 3 + j) * Math.sin(t * 3.1 + i);
        st.glow(p, 0.95, [1, 0.62, 0.26], 0.42 * f * (1 - 0.6 * k), 2.6); st.glow(p, 0.14, [1, 0.9, 0.66], 1.5 * f * (1 - 0.6 * k), 1.6);
      }
      // 月光从高窗斜斜照进来
      gl.disable(gl.DEPTH_TEST);
      st.shafts(moon, 0.44 * (1 - 0.55 * k), { o: [-0.85, 1.35], spread: 0.95, len: 0.42, turn: -0.42 + x * 0.05 });
      gl.enable(gl.DEPTH_TEST);
      st.dots(dust, { wrap: [7, 7, 7], drift: 0.05, a: 0.7 });
      gl.depthMask(true);
      // 蜡烛：近的走得快、远的走得慢，一眼就有前后
      const lit: { p: V3; s: number; f: number }[] = [];
      for (let i = Math.floor(x / 1.5) - 2; i <= Math.floor(x / 1.5) + 2; i++) for (let j = Math.floor(y / 1.7) - 2; j <= Math.floor(y / 1.7) + 2; j++) {
        if (((i * 7 + j * 13) % 3 + 3) % 3 === 0 || j < 0) continue;
        const q = candle(i, j); if (q.p[2] > z - 1.2) continue;
        lit.push({ ...q, p: [q.p[0], q.p[1] + (full ? Math.sin(t * 0.8 + q.f) * 0.04 : 0), q.p[2]] });
      }
      if (k < 0.98) for (const q of lit) solo(trs(q.p), [0.034 * q.s, 0.15 * q.s, 0.034 * q.s], 4, [0.95, 0.88, 0.74], -1, 1 - 0.7 * S(k * 1.4));
      gl.depthMask(false);
      for (const q of lit) {
        const o: V3 = [q.p[0], q.p[1] + 0.128 * q.s, q.p[2]], f = (1 - 0.8 * k) * (0.9 + 0.1 * Math.sin(t * 9 + q.f * 7));
        st.glow(o, 0.5 * q.s, [1, 0.6, 0.25], 0.36 * f, 2.6);
        flame.use().m4('uV', st.V).m4('uP', st.P).v3('uO', o).f('uR', 0.06 * q.s).f('uTime', t + q.f * 9).f('uA', f * st.fade); gl.bindVertexArray(st.ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.depthMask(true);
      if (!on && k < 0.02 && show) { show = null; dirty = true; }
      if (show) {
        // 抽出来 → 飞到面前转过身 → 翻开
        const { b } = show, p1 = S(k / 0.3), p2 = S((k - 0.22) / 0.5), p3 = S((k - 0.62) / 0.38), D = 2.3, W = Math.min(1, D * st.tan * st.w / st.h * 1.7), H = W * PAGE[1] / PAGE[0];
        const from: V3 = [show.c * P + b.x, b.row * RH + b.h / 2, -0.21 + p1 * 0.5], to: V3 = [e[0] + 0.02, e[1] + D * st.tan * 0.3 , e[2] - D];
        const pos: V3 = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * p2) as V3, w = 0.36 + (W - 0.36) * p2, h = b.h + (H - b.h) * p2, d = b.t + (0.09 - b.t) * p2;
        const M = trs([pos[0], pos[1] + Math.sin(p2 * Math.PI) * 0.12 + (p2 >= 1 ? Math.sin(t * 1.1) * 0.008 : 0), pos[2]], (Math.PI / 2) * (1 - p2) + (full ? Math.sin(t * 0.7) * 0.03 * p3 : 0), 0);
        gl.depthMask(false); st.glow(pos, h * 1.5, [1, 0.72, 0.4], 0.42 * p2, 2.2); gl.depthMask(true);
        solo(mul4(M, trs([0.006, 0, 0])), [w - 0.02, h - 0.03, d - 0.012], 2, [1, 1, 1]);
        solo(mul4(M, trs([0, 0, -d / 2])), [w, h, 0.014], 3, b.c);
        // 书脊（竖着贴在左边）
        solo(mul4(M, trs([-w / 2 - 0.004, 0, 0], -Math.PI / 2)), [d + 0.012, h, 0.012], 0, b.c, slotOf.get(String(b.r.id)) ?? -1);
        { const q = st.project([pos[0], M[13], pos[2] + d / 2]), u = st.perPx(Math.max(0.2, q.z)); palm = { x: q.x, y: q.y, w: (w * 0.97) / u, h: (h * 0.97) / u, ry: full ? Math.sin(t * 0.7) * 0.03 * p3 * 57.3 : 0 }; }
        if (p3 > 0 && !lent && leafed) card.draw(st.V, st.P, e, mul4(M, trs([0.004, 0, d / 2 + 0.001], 0, 0, 0, [w * 0.485, h * 0.485, 1])), pageTex, { size: [w, h], c: [0.6, 0.5, 0.4], a: st.fade, rad: 0.012, edge: 0, lit: 0.55 + 0.45 * p3 });
        solo(mul4(M, mul4(trs([-w / 2, 0, d / 2 + 0.004], -p3 * 2.75), trs([w / 2, 0, 0.007]))), [w, h, 0.014], 3, b.c);
      }
      const top = y + st.tan * z * 0.7;
      labels.forEach((l, i) => { l.pos = [i * P, top, 0]; l.hide = !!on; });
    },
    pan(dx, dy) { dragged += dx; if (on) return; tx = ty = null; const s = st.perPx(z); x -= dx * s; y += dy * s; },
    fling(fx, fy) { if (on || motionLevel() === 'off') return; const s = st.perPx(z); if (Math.abs(fx) > Math.abs(fy) * 1.2) vx = clamp(-fx * s * 1.1, -17, 17); else vy = clamp(fy * s * 1.1, -26, 26); },
    down() { held = true; vx = vy = 0; dragged = 0; },
    up() { held = false; if (on && Math.abs(dragged) > 46) { scene.step!(dragged < 0 ? 1 : -1); return; } if (tx === null) tx = Math.abs(vx) > 0.7 ? null : clamp(Math.round(x / P), 0, CASES.length - 1) * P; },
    pinch(f) { tz = clamp(tz / f, 2.3, 7.5); },
    tap(px, py) {
      if (on) { if (Math.abs(px - st.w / 2) < st.w * 0.42 && py < st.h * 0.66 && py > st.h * 0.08) host.open({ table: CASES[on.c].table, id: String(on.b.r.id) }); else host.pick(null); return; }
      const d = st.ray(px, py), q = -st.eye[2] / d[2], hx = st.eye[0] + d[0] * q, hy = st.eye[1] + d[1] * q, c = Math.round(hx / P), s = caseAt(c);
      const b = s?.rows[Math.floor(hy / RH)]?.find((v) => Math.abs(c * P + v.x + (v.lean ? 0.05 : 0) - hx) < v.t / 2 + 0.006 + v.lean * 0.3);
      if (b) host.pick({ table: s!.table, id: String(b.r.id) });
    },
    held(rid) {
      if (!on || String(on.b.r.id) !== rid || !palm || k < 0.6) return null;
      return { ...palm, round: 4, hue: TINT[CASES[on.c].table] ?? 30, depth: st.h / 2 / st.tan, face: () => { if (leafed) return toCanvas(leafed); const [c, g] = board(...PAGE); if (leaf) page(g, leaf); return c; } };
    },
    lend(v) { lent = v; },
    near(rid) { const f = on && String(on.b.r.id) === rid ? on : find(rid), xs = f ? caseAt(f.c)!.books : []; return f && xs.length > 1 ? { prev: xs[f.b.i - 1] && String(xs[f.b.i - 1].r.id), next: xs[f.b.i + 1] && String(xs[f.b.i + 1].r.id), at: f.b.i, total: xs.length } : null; },
    focus(rid, now) {
      const f = rid ? (at >= 0 && caseAt(at)?.books.some((b) => String(b.r.id) === rid) ? { c: at, b: caseAt(at)!.books.find((b) => String(b.r.id) === rid)! } : find(rid)) : null;
      if (f) {
        if (now) k = 1; else if (show && show.b !== f.b) k = 0.12; show = f; dirty = true; tx = f.c * P; ty = clamp((f.b.row + 0.5) * RH + 0.1, 1.35, Math.max(1.75, tall(f.c) - 1.1)); vx = vy = 0; if (now) { x = tx; y = ty; }
        const { r } = f.b, t = CASES[f.c].table;
        if (!slotOf.has(rid!) && !inked.has(rid!)) urgent = f.b;
        const o = { kind: [TABLE_TITLE[t], r.memory_type || r.chapter_type || r.entity_type || r.quote_kind || r.rule_scope || r.thread_status || r.source_type].filter(Boolean).join(' · '), title: titleOf(r), text: cardText(leadOf(r), 420) || '这份档案还没写内容', foot: [r.project_id ? pname(a, r.project_id) : '通用资料', r.world_id ? wname(a, r.world_id) : ''].filter(Boolean).join(' · '), hue: TINT[t] ?? 30 };
        // 书页也在后台写：书抽出来要半秒，等它翻开时字早就有了
        leaf = o; leafed = null;
        void press({ kind: 'page', o }).then((p) => { if (leaf === o && !gone) { putPrint(gl, pageTex, p); leafed = p; } }, () => null);
      } else if (on) ty = null;
      if (f && !now && seen !== rid && st.frames) { st.burst([f.c * P + f.b.x, (f.b.row + 0.5) * RH, 0.1], [1, 0.76, 0.38], 0.75); }
      seen = rid || '';
      on = f;
    },
    step(d) { const c = on ? on.c : at, s = caseAt(c); if (!s?.books.length) return; const i = on ? on.b.i + d : 0; host.pick({ table: s.table, id: String(s.books[(i + s.books.length) % s.books.length].r.id) }); },
    jump(c) { tx = clamp(c, 0, CASES.length - 1) * P; ty = 1.75; vx = vy = 0; if (motionLevel() === 'off') { x = tx; y = 1.75; } },
    drop() { gone = true; deck.drop(); card.drop(); box.drop(); one.drop(); dust.drop(); gl.deleteProgram(prog.p); gl.deleteProgram(flame.p); gl.deleteTexture(atlas); gl.deleteTexture(pageTex); },
    probe: () => { const s = caseAt(Math.max(0, at)); return { kind: 'archive', at, x, y, k, on: on ? String(on.b.r.id) : null, books: s?.books.length || 0, spots: (s?.books || []).slice(0, 60).map((b) => ({ id: String(b.r.id), ...st.project([at * P + b.x, b.row * RH + b.h / 2, 0]) })) }; },
  };
  const count = (table: string) => rowsOf(a, table).filter((r) => pid === 'all' || r.project_id === pid).length;
  const labels: Label[] = CASES.map((s, i) => ({ id: s.key, text: s.title, sub: count(s.table) + ' 份', pos: [i * P, 4, 0] as V3, rank: 30 - i, hue: TINT[s.table] ?? 30, big: true }));
  scene.labels = labels;
  if (id) { const c = CASES.findIndex((s) => s.key === id); if (c >= 0) { x = tx = c * P; } else { const f = find(id); if (f) { x = tx = f.c * P; scene.focus(id); } } }
  return scene;
}
