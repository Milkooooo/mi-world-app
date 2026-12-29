// 真的藤：茎是一根根粗细不均的管子，叶子是从真叶片照片上来的（见 tools/bake/leaf.py），一片片会弯、会卷、会对折的薄片。
// 茎、叶、花瓣一起画在带远近的台子上，谁挡谁、谁钻到谁后头都是真的；还有一盏会投影的灯：叶子的影子落在叶子上、茎上，也落在后头的卡面上。
// 羽毛用的是同一套：也是有轴、有弧度、一层压一层的薄片。
import type { V3 } from '../../scene/gl';
import MAP from '../art/map.json';

export type Blade = keyof (typeof MAP)['leaf']['at'];
export const VINE: Blade[] = ['heart', 'arrow', 'ivy', 'palm', 'ovate', 'tri', 'lance'];
const AT = MAP.leaf.at as unknown as Record<Blade, [number, number, number, number]>, TW = MAP.leaf.w, TH = MAP.leaf.h;
/** 宽是高的几成 */
export const wideOf = (id: Blade) => AT[id][2] / AT[id][3];
/** 0 叶子 1 花瓣 2 羽毛 */
export type Kind = 0 | 1 | 2;
export type Spray = {
  id: Blade; /** 长在哪儿（叶柄的根） */ at: V3; /** 朝哪儿伸 */ d: V3; /** 正面朝哪儿 */ n?: V3; /** 从柄到尖多长 */ size: number;
  /** 往背面弯多少（弧度，正的是尖往下垂） */ bend?: number; /** 顺着主脉对折多少（弧度） */ fold?: number; /** 边上起伏多大 */ wave?: number; /** 拧多少（弧度） */ twist?: number;
  c: V3; /** 从 from 往尖上换成这个颜色 */ tip?: V3; from?: number; /** 被别的挡住了多少光（0 全挡 1 没挡） */ occ?: number; seed?: number; kind?: Kind; flip?: boolean; /** 横着再窄多少 */ slim?: number; /** 还剩几成（枯掉、散掉的时候一块块没了） */ k?: number; /** 根上剪掉几成（羽毛插在肉里的那截） */ trim?: number;
};
export const SPRAY_N = 28, STEM_N = 11;
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 三根轴 → 四元数 */
function quatOf(x: V3, y: V3, z: V3): [number, number, number, number] {
  const t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
export type StemOpt = { /** 0 老木头 1 嫩茎；从根到梢 */ young?: [number, number]; seed?: number; sides?: number; occ?: number; /** 梢上收成一个尖 */ cap?: boolean; /** 整根的颜色（不写就是藤） */ c?: V3; /** 金属的（荆棘、铁丝） */ metal?: boolean; /** 自己在发光，多亮：电芯 */ lit?: number };
/** 一丛：往里添茎、叶子、花瓣，最后一次画完。位置都是台上的坐标 */
export class Grove {
  L: Spray[] = []; v = new Float32Array(4096 * STEM_N); nv = 0; ix = new Uint32Array(16384); ni = 0; lo: V3 = [1e9, 1e9, 1e9]; hi: V3 = [-1e9, -1e9, -1e9];
  get empty() { return !this.L.length && !this.ni; }
  private grow(p: V3, r: number) { for (let i = 0; i < 3; i++) { if (p[i] - r < this.lo[i]) this.lo[i] = p[i] - r; if (p[i] + r > this.hi[i]) this.hi[i] = p[i] + r; } }
  leaf(s: Spray) { if (s.size > 0.002) { if (s.seed === undefined) s.seed = this.L.length * 0.37; /* 后面会按远近重排，花纹得先认好人 */ this.L.push(s); this.grow([s.at[0] + s.d[0] * s.size * 0.5, s.at[1] + s.d[1] * s.size * 0.5, s.at[2] + s.d[2] * s.size * 0.5], s.size * 0.72); } return this; }
  /** 一根茎。r：从头到尾多粗 */
  stem(P: V3[], r: (f: number) => number, o: StemOpt = {}) {
    const n = P.length, m = o.sides ?? 7; if (n < 2) return this; const base = this.nv, need = (this.nv + n * (m + 1)) * STEM_N; if (need > this.v.length) { const b = new Float32Array(Math.max(need, this.v.length * 2)); b.set(this.v); this.v = b; } const more = this.ni + (n - 1) * m * 6; if (more > this.ix.length) { const b = new Uint32Array(Math.max(more, this.ix.length * 2)); b.set(this.ix); this.ix = b; }
    let U: V3 = [0, 0, 1], len = 0; const [y0, y1] = o.young || [0.2, 0.9], c = o.c ? 2 + Math.round(o.c[0] * 255) * 65536 + Math.round(o.c[1] * 255) * 256 + Math.round(o.c[2] * 255) : 0, sg = o.metal ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), f = i / (n - 1), w = Math.max(0.0004, r(f)); if (i) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
      const k = dot(U, T); U = [U[0] - T[0] * k, U[1] - T[1] * k, U[2] - T[2] * k]; if (Math.hypot(...U) < 0.05) U = Math.abs(T[2]) < 0.9 ? cross(T, [0, 0, 1]) : cross(T, [1, 0, 0]); U = norm(U); const S = cross(T, U); this.grow(P[i], w);
      for (let j = 0; j <= m; j++) { const e = (j / m) * Math.PI * 2, x = Math.cos(e), y = Math.sin(e), q = this.nv++ * STEM_N, N: V3 = [U[0] * x + S[0] * y, U[1] * x + S[1] * y, U[2] * x + S[2] * y], v = this.v; v[q] = P[i][0] + N[0] * w; v[q + 1] = P[i][1] + N[1] * w; v[q + 2] = P[i][2] + N[2] * w; v[q + 3] = N[0]; v[q + 4] = N[1]; v[q + 5] = N[2]; v[q + 6] = len; v[q + 7] = j / m; v[q + 8] = c * sg || y0 + (y1 - y0) * f; v[q + 9] = o.lit ? -o.lit : o.occ ?? 1; v[q + 10] = (o.seed ?? 0) + w * 0.001; }
      if (i) for (let j = 0; j < m; j++) { const p = base + (i - 1) * (m + 1) + j, q = p + m + 1; this.ix[this.ni++] = p; this.ix[this.ni++] = p + 1; this.ix[this.ni++] = q; this.ix[this.ni++] = p + 1; this.ix[this.ni++] = q + 1; this.ix[this.ni++] = q; }
    }
    return this;
  }
  /** 藤：老的地方有疙瘩，长叶子的地方鼓一节 */
  vine(P: V3[], w: (f: number) => number, o: StemOpt = {}) { const s = o.seed ?? 0; return this.stem(P, (f) => w(f) * (1 + 0.10 * Math.sin(f * 31 + s * 7) * (1 - f) + 0.07 * Math.sin(f * 71 + s * 3)), o); }
  /** 卷须：一圈圈收进去的小弹簧 */
  curl(at: V3, d: V3, r: number, g: number, side: number, w = 0.006) {
    if (g < 0.05) return this; const D = norm(d), X = norm(cross(D, [0.2, 0.1, 1])), Z = cross(X, D), P: V3[] = []; for (let i = 0; i <= 30; i++) { const f = (i / 30) * g, a = side * f * f * 15, e = r * 0.34 * f ** 0.5 * (1 - f) ** 0.8, u = r * (1.9 * f - 0.75 * f * f), x = Math.sin(a) * e, z = (1 - Math.cos(a)) * e; P.push([at[0] + D[0] * u + X[0] * x + Z[0] * z, at[1] + D[1] * u + X[1] * x + Z[1] * z, at[2] + D[2] * u + X[2] * x + Z[2] * z]); }
    return this.stem(P, (f) => w * (1 - 0.65 * f), { young: [0.8, 1], sides: 5 });
  }
  /** 一朵花：五片真花瓣，o 从 0（花苞）到 1（全开） */
  flower(at: V3, n: V3, size: number, o: number, c: V3, spin = 0, seed = 0) {
    if (size < 0.004) return this; const Z = norm(n), X = norm(cross([0, 1, 0.01], Z)), Y = cross(Z, X), lean = 1.32 * (1 - o) + 0.20;
    for (let i = 0; i < 5; i++) { const a = spin + (i / 5) * Math.PI * 2 + 0.05 * Math.sin(seed + i * 3), x = Math.cos(a), y = Math.sin(a), R: V3 = [X[0] * x + Y[0] * y, X[1] * x + Y[1] * y, X[2] * x + Y[2] * y], cs = Math.cos(lean), sn = Math.sin(lean), d: V3 = [R[0] * cs + Z[0] * sn, R[1] * cs + Z[1] * sn, R[2] * cs + Z[2] * sn], m: V3 = [Z[0] * cs - R[0] * sn, Z[1] * cs - R[1] * sn, Z[2] * cs - R[2] * sn]; this.leaf({ id: 'petal', at: [at[0] + R[0] * size * 0.05, at[1] + R[1] * size * 0.05, at[2] + R[2] * size * 0.05], d, n: m, size: size * (0.94 + 0.10 * Math.sin(seed * 3 + i * 2)), bend: 0.75 * o - 0.55 * (1 - o), fold: -0.26 - 0.25 * (1 - o), wave: 0.10, c, tip: [Math.min(1, c[0] * 1.05), Math.min(1, c[1] * 1.12), Math.min(1, c[2] * 1.08)], from: 0.4, kind: 1, seed: seed + i, occ: 1, slim: 1.34 }); }
    // 蕊：一小撮
    const g = size * 0.055 * (0.4 + 0.6 * o); for (let i = 0; i < 6; i++) { const a = i * 2.4 + seed, e = (0.25 + 0.5 * ((i * 0.618) % 1)) * o, x = Math.cos(a) * e, y = Math.sin(a) * e, d = norm([Z[0] + X[0] * x + Y[0] * y, Z[1] + X[1] * x + Y[1] * y, Z[2] + X[2] * x + Y[2] * y]), l = size * (0.20 + 0.06 * Math.sin(i * 5)); this.stem([at, [at[0] + d[0] * l * 0.8, at[1] + d[1] * l * 0.8, at[2] + d[2] * l * 0.8], [at[0] + d[0] * l, at[1] + d[1] * l, at[2] + d[2] * l]], (f) => g * (f > 0.9 ? 0.75 : f > 0.4 ? 0.9 : 0.35), { sides: 5, c: [0.98, 0.80, 0.30] }); }
    return this;
  }
  /** 互相挡光：头顶上压着几片，自己就暗几成 */
  shade() { const L = this.L, n = L.length; if (n > 420) return; const c = L.map((s): [number, number, number, number] => [s.at[0] + s.d[0] * s.size * 0.55, s.at[1] + s.d[1] * s.size * 0.55, s.at[2] + s.d[2] * s.size * 0.55, s.size * 0.42]); for (let i = 0; i < n; i++) { if (L[i].occ !== undefined) continue; let k = 0; const a = c[i]; for (let j = 0; j < n; j++) { if (j === i) continue; const b = c[j], h = b[2] - a[2]; if (h <= 0.004) continue; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) / (a[3] + b[3]); if (d < 1) k += (1 - d) * Math.min(1, h * 22) * Math.min(1, b[3] / a[3]); } L[i].occ = 1 / (1 + k * 0.55); } }
  pack() {
    const d = new Float32Array(this.L.length * SPRAY_N);
    this.L.forEach((s, i) => { const Y = norm(s.d); let n = s.n || [0, 0, 1]; let X = cross(Y, n); if (Math.hypot(...X) < 0.05) { n = [0, 0.6, 0.8]; X = cross(Y, n); } X = norm(X); const Z = cross(X, Y), a = AT[s.id], fl = s.flip ? 1 : 0, w = a[2] - 1, h = a[3] - 1; d.set([...s.at, s.size, ...quatOf(X, Y, Z), (a[0] + 0.5 + (fl ? w : 0)) / TW, (a[1] + 0.5) / TH, ((fl ? -1 : 1) * w) / TW, (h * (1 - (s.trim ?? 0))) / TH, (a[2] / a[3]) * (s.slim ?? 1), s.bend ?? 0.4, s.fold ?? 0.25, s.wave ?? 0.03, ...s.c, s.occ ?? 1, ...(s.tip || s.c), s.from ?? 0.5, s.seed ?? i * 0.37, s.kind ?? 0, s.twist ?? 0, s.k ?? 1], i * SPRAY_N); });
    return d;
  }
}
export type GroveOpt = { key?: V3; edge?: V3; /** 灯从哪边来（不写就用台上那盏） */ sun?: V3; /** 四周的光多亮 */ amb?: number; /** 散掉几成 */ dis?: number; /** 后头那面墙（卡面、页面）在多深：影子落在它上头；不写就没有墙 */ wall?: number; /** 墙上的影子多深 */ dark?: number; /** 中间立着的卡（左、下、右、上）：钻到它背后的会暗下去，影子也只落在它身上 */ card?: [number, number, number, number]; /** 整丛虚成什么样（像素） */ blur?: number };
/** 画的时候要知道的台上的事 */
export type Sown = { cam: number; cx: number; cy: number; h: number; R: number; t: number; A: V3; W: V3; key: V3; edge: V3 | null; amb: number; sun: V3; eye: { m: Float32Array; at: V3 } | null; full: boolean };
/** 散着的一片：别处按“半高、绕三根轴转”摆好的，换成这里的叶子、花、羽毛 */
export type Loose = { id: string; at: V3; size: number; rot?: V3; q?: [number, number, number, number]; tip?: V3; mat: string; c?: V3; k?: number; p?: number; seed?: number; dis?: number; flip?: boolean; /** 指定用哪一种 */ blade?: Blade; bend?: number; fold?: number; trim?: number; occ?: number };
export const isSoft = (m: string) => m === 'leaf' || m === 'petal' || m === 'feather' || m === 'quill';
const spun = (q: [number, number, number, number], v: V3): V3 => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; };
const about = (rx: number, ry: number, rz: number): [number, number, number, number] => { const a = Math.cos(rx / 2), b = Math.sin(rx / 2), c = Math.cos(ry / 2), d = Math.sin(ry / 2), e = Math.cos(rz / 2), f = Math.sin(rz / 2); return [b * c * e + a * d * f, a * d * e - b * c * f, a * c * f + b * d * e, a * c * e - b * d * f]; };
export function scatter(G: Grove, L: Loose[]) {
  L.forEach((s, i) => {
    const q = s.q || about(...(s.rot || [0, 0, 0])), Y = spun(q, [0, 1, 0]), Z = spun(q, [0, 0, 1]), sd = s.seed ?? i * 0.61, r = (n: number) => { const x = Math.sin(sd * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }, k = (s.k ?? 1) * (1 - (s.dis ?? 0)), c = s.c || [1, 1, 1], at: V3 = [s.at[0] - Y[0] * s.size, s.at[1] - Y[1] * s.size, s.at[2] - Y[2] * s.size]; if (k <= 0.01) return;
    if (s.id === 'flower') { G.flower([s.at[0], s.at[1], s.at[2]], Z, s.size * 1.02, 1, [c[0] * 0.92, c[1] * 0.84, c[2] * 0.84], s.rot?.[2] ?? r(1) * 6, sd); return; }
    if (s.mat === 'leaf') { const y = r(2); G.leaf({ id: s.blade || VINE[Math.floor(r(1) * VINE.length) % VINE.length], at, d: Y, n: Z, size: s.size * 2.05, bend: s.bend ?? 0.35 + 0.8 * r(3), fold: s.fold ?? 0.12 + 0.34 * r(4), wave: 0.02 + 0.045 * r(5), twist: (r(6) - 0.5) * 0.8, c: [c[0] * (0.52 + 0.28 * y), c[1] * (0.50 + 0.20 * y), c[2] * 0.72], tip: r(7) > 0.93 ? [0.62 * c[1], 0.46 * c[1], 0.10 * c[1]] : [c[0] * (0.62 + 0.30 * y), c[1] * (0.58 + 0.20 * y), c[2] * 0.74], from: 0.45, seed: sd, flip: s.flip, k, occ: s.occ }); return; }
    if (s.mat === 'petal') { G.leaf({ id: 'petal', at, d: Y, n: Z, size: s.size * 2, bend: s.bend ?? 0.7, fold: s.fold ?? -0.35, wave: 0.05, c, tip: s.tip || c, from: 0.4, kind: 1, seed: sd, flip: s.flip, k, occ: s.occ }); return; }
    G.leaf({ id: s.blade || (r(1) > 0.70 ? 'down' : r(1) > 0.45 ? 'covert' : s.mat === 'quill' ? 'broad' : r(1) > 0.2 ? 'vane' : 'quill'), at, d: Y, n: Z, size: s.size * 2, bend: s.bend ?? 0.28 + 0.5 * r(3), fold: s.fold ?? -0.10 - 0.16 * r(4), wave: 0.012, twist: (r(6) - 0.5) * 0.35, c, tip: s.tip || c, from: s.p ?? 0.5, trim: s.trim, kind: 2, seed: sd, flip: s.flip, k, occ: s.occ });
  });
  return G;
}
/** 一片叶子横几格、竖几格 */
export const LEAFX = 4, LEAFY = 7;
/** 一片叶子分几格。远处的小叶子（画出来还没指甲盖大）用粗的那张，看不出差别 */
export function leafGrid(nx = LEAFX, ny = LEAFY) { const v: number[] = [], ix: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push((i / nx) * 2 - 1, j / ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return { v: new Float32Array(v), ix: new Uint16Array(ix) }; }

/** 台上 → 镜头前。uEm uEa 是机位；uLm 是从灯那边看过去的；uDp 正在从灯那边画（只记远近） */
const EYE = `uniform vec2 uO,uS;uniform float uR,uCam,uDp;uniform mat3 uEm,uLm;uniform vec3 uEa;uniform vec4 uLb;uniform vec2 uLz;
vec4 put(vec3 p,out vec3 P){P=uEm*p+uEa;if(uDp>.5){vec3 q=uLm*p;return vec4((q.xy-uLb.xy)/uLb.zw,(uLz.x-q.z)/uLz.y*2.-1.,1.);}float w=uCam-P.z;return vec4((uO/uS*2.-1.)*w+P.xy*uCam*uR/uS*2.,1.026*w-.244,w);}
`;
export const LEAF_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec4 r;layout(location=3) in vec4 t;layout(location=4) in vec4 s;layout(location=5) in vec4 c;layout(location=6) in vec4 e;layout(location=7) in vec4 g;
${EYE}out vec3 P,N,T,W;out vec2 q,uv;flat out vec4 vc,ve,vg;
vec3 ro(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
/* 一片薄片：x 是左右，y 从柄到尖。先对折，再起伏，再整片弯下去，最后拧 */
vec3 sh(vec2 p){float x=p.x*s.x*.5,y=p.y,ax=abs(x),f=s.z*(1.-.45*y)*smoothstep(-.05,.25,y),z=ax*sin(f)*(1.-ax*.35/max(s.x,.1));x=x*cos(f);z+=s.w*sin(y*8.+g.x*6.28+sign(p.x)*1.4)*p.x*p.x*smoothstep(.05,.4,y);float w=g.z*y,cw=cos(w),sw=sin(w);vec2 k=vec2(x*cw-z*sw,x*sw+z*cw);float m=s.y*y,b=abs(s.y)<.02?.02:s.y;m=b*y;float Y=sin(m)/b,Z=-(1.-cos(m))/b;return vec3(k.x,Y+k.y*sin(m),Z+k.y*cos(m));}
void main(){float dx=a.x>0.?-.08:.08,dy=a.y>.5?-.04:.04;vec3 o0=sh(a),ox=(sh(a+vec2(dx,0.))-o0)*sign(dx),oy=(sh(a+vec2(0.,dy))-o0)*sign(dy);vec3 w=ro(r,o0*b.w)+b.xyz;W=w;T=uEm*ro(r,normalize(ox));N=uEm*ro(r,normalize(cross(ox,oy)));q=vec2(a.x,a.y);uv=vec2(t.x+(a.x*.5+.5)*t.z,t.y+(1.-a.y)*t.w);vc=c;ve=e;vg=vec4(g.xyz,(t.z<0.?-1.:1.)*max(g.w,.001));gl_Position=put(w,P);}`;
export const STEM_VS = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec2 c;layout(location=3) in vec3 d;
${EYE}out vec3 P,N,W;out vec2 q;out vec3 k;void main(){W=a;N=uEm*b;q=c;k=d;gl_Position=put(a,P);}`;

const LIGHT = `uniform sampler2D uN,uSh,uSky;uniform mat3 uLm;uniform vec4 uLb,uCd;uniform vec2 uLz,uZr;uniform vec3 uL,uLw,uKy,uRm;uniform float uCam,uT,uDp,uNr,uSo,uAmb,uDis,uWall;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec3 sky(vec3 r,float l){r=normalize(r);return (exp2(textureLod(uSky,vec2(atan(r.x,-r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb*8.4959)-1.)/15.;}
/* 从灯那边看，这一点前头有没有东西挡着。挡它的离得越远，影子越虚 */
const vec2 PO[8]=vec2[8](vec2(-.33,.17),vec2(.41,-.29),vec2(.10,.62),vec2(-.62,-.33),vec2(.71,.38),vec2(-.24,-.80),vec2(-.86,.42),vec2(.36,-.92));
float shade(vec3 w,float bias,float wide){if(uSo<=0.)return 1.;bias/=uLz.y;vec3 q=uLm*w;vec2 u=(q.xy-uLb.xy)/uLb.zw*.5+.5;if(u.x<.0||u.y<.0||u.x>1.||u.y>1.)return 1.;float z=min((uLz.x-q.z)/uLz.y,1.);vec2 px=.5/uLb.zw;float j=fract(52.98292*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,cj=cos(j),sj=sin(j);mat2 M=mat2(cj,sj,-sj,cj);if(uSo>1.5){/* 小叶子：四个点就够 */float s=0.;for(int i=0;i<4;i++)s+=step(textureLod(uSh,u+M*PO[i*2]*px*wide*.35,0.).r,z-bias*1.4);return 1.-s*.25;}
float bl=0.,nb=0.;for(int i=0;i<4;i++){float d=textureLod(uSh,u+M*PO[i*2]*px*wide,0.).r;if(d<z-bias){bl+=d;nb+=1.;}}if(nb<.5)return 1.;float gap=(z-bl/nb)*uLz.y,rad=clamp(gap*.34,.004,wide);float s=0.;for(int i=0;i<8;i++)s+=step(textureLod(uSh,u+M*PO[i]*px*rad,0.).r,z-bias*(1.+rad*8.));return 1.-s*.125;}
vec4 high(vec3 w){float h=step(uWall,w.z);return vec4(h,h*clamp((w.z-uWall)*.625,0.,1.),0.,1.);}
/* 钻到卡片背后去的那截，卡片会替它挡光 */
float under(vec3 w){if(uCd.z<=uCd.x||w.z>-.004)return 1.;vec2 p=w.xy-uLw.xy/max(uLw.z,.25)*w.z,a=smoothstep(vec2(-.05),vec2(.03),p-uCd.xy),b=smoothstep(vec2(-.05),vec2(.03),uCd.zw-p);return 1.-.80*a.x*a.y*b.x*b.y;}
void clip_(vec3 w,vec3 P){if(w.z<uZr.x||w.z>=uZr.y||P.z<uNr)discard;}
vec4 fin(vec3 c,float a){c=max(c,0.);float m=max(c.r,max(c.g,c.b));return vec4(sqrt(c/(1.+m))*a,a);}
`;
/** 叶子：蜡面有一点反光，背着光的时候透亮，叶脉不透光；花瓣薄、哑；羽毛有绸子似的光，只在顺着羽枝的方向上亮 */
export const LEAF_FS = `in vec3 P,N,T,W;in vec2 q,uv;flat in vec4 vc,ve,vg;uniform sampler2D uLf,uLm2;
${LIGHT}void main(){int k=int(vg.y+.5);vec4 t=texture(uLf,uv,-.6);float fw=max(fwidth(t.a),.02),al=clamp((t.a-.42)/fw+.5,0.,1.);
if(uDp>.5){if(t.a<.45||abs(vg.w)<.5)discard;o=high(W);return;}if(al<.03)discard;clip_(W,P);float ds=1.-(1.-uDis)*abs(vg.w);if(ds>.004&&n1(q*vec2(5.,8.)+vg.x*7.)*.6+n1(q*17.+vg.x)*.4<ds*1.2-.1)discard;
float v=texture(uLm2,uv,-.4).r;vec3 V=normalize(vec3(0.,0.,uCam)-P),n0=normalize(N),t0=normalize(T);vec3 b0=cross(n0,t0);vec2 g=(t.gb*2.-1.)*vec2(sign(vg.w),1.);vec3 n=normalize(t0*g.x*1.25+b0*g.y*1.25+n0*sqrt(max(.05,1.-dot(g,g))));float bk=dot(n0,V)<0.?1.:0.;if(bk>.5){n0=-n0;n=normalize(n0*1.4-n*.4);}if(dot(n,V)<.04)n=normalize(n+V*(.04-dot(n,V)));
vec3 L=normalize(uL),H=normalize(L+V);float nl=dot(n,L),nv=max(dot(n,V),0.),nh=max(dot(n,H),0.),x=t.r,oc=vc.w;float sh=shade(W,k==2?.030:.010,k==2?.060:.09)*under(W);
vec3 C=mix(vc.rgb,ve.rgb,smoothstep(ve.w,ve.w+.45,q.y+(n1(q*vec2(2.,4.)+vg.x*9.)-.5)*.25)),am=sky(uEmN_(n),5.)*uAmb*.85+uKy*.035,c;
if(k==0){/* 叶肉一块深一块浅，叶脉偏黄 */float m=n1(q*vec2(2.3,3.7)+vg.x*13.)*.65+n1(q*vec2(9.,13.)+vg.x*5.)*.35;vec3 b=C*(.30+1.42*x)*(.78+.46*m);b=mix(b,mix(b,vec3(.62,.72,.30)*(.55+.6*lum_(C)*2.),.62),v*.85);/* 边上晒老了一点 */b=mix(b,b*vec3(1.35,.86,.45),smoothstep(.72,1.,m+abs(q.x)*.25)*.5);b=mix(b,mix(vec3(lum_(b)),b,.72)*1.18+.012,bk);
float root=mix(.45,1.,smoothstep(.0,.42,q.y));vec3 tr=b*vec3(1.55,1.45,.42)*(1.-.62*v)*max(-dot(n0,L)*.85+.15,0.)*1.15;
c=b*(am*oc*root+uKy*max(nl,0.)*1.05*sh)+tr*uKy*mix(.35,1.,sh)*oc;float ro=mix(.34,.58,m)+bk*.25,a2=ro*ro*ro*ro,D=a2/max(1e-4,3.1416*sq(nh*nh*(a2-1.)+1.));float F=.04+.96*pow(1.-nv,5.);c+=uKy*min(D,9.)*.055*max(nl,0.)*sh*(1.-v*.5)+sky(uEmN_(reflect(-V,n)),2.2)*uAmb*(.045+.60*F)*(1.-bk*.7)*oc*root;c+=uRm*pow(1.-nv,3.5)*.16*oc;}
else if(k==1){/* 花瓣：一根根细脉从根上散开，喉口颜色最浓，边上薄得发白 */float fa=atan(q.x*.55,q.y+.22),ln_=pow(abs(sin(fa*19.+n1(vec2(fa*7.,q.y*5.)+vg.x*7.)*1.6)),6.),bl=n1(q*vec2(3.,4.)+vg.x*11.);vec3 b=C*(.36+1.10*x)*(.84+.32*bl);b=mix(b,b*b*vec3(1.05,.62,.80),clamp((v*.6+ln_*.55)*smoothstep(1.02,.25,q.y),0.,1.));b=mix(b*vec3(.86,.30,.50),b,smoothstep(.02,.50,q.y-ln_*.14+(bl-.5)*.1));b=mix(b,mix(b,vec3(1.,.97,.95),.55),smoothstep(.62,1.02,q.y+abs(q.x)*.12+(bl-.5)*.2)*.75);b=mix(vec3(.80,.86,.42),b,smoothstep(.0,.10,q.y));n=normalize(n+b0*(n1(q*vec2(9.,3.)+vg.x*5.)-.5)*.28+t0*(ln_-.4)*.10);nl=dot(n,L);c=b*(am*oc*mix(.55,1.,smoothstep(0.,.35,q.y))+uKy*(max(nl,0.)*.85+max(-dot(n0,L)*.6+.4,0.)*.35)*mix(.30,1.,sh));c+=uRm*pow(1.-nv,3.)*.12+uKy*pow(nh,24.)*.05*sh;}
else{/* 羽毛 */vec3 b=C*(.40+1.14*x);/* 羽毛是透亮的：背光的地方偏冷、不发脏；金的那一截影子里偏暖，冷光压在金上会发褐 */float gd=clamp((C.r-C.b)*2.6,0.,1.);float w=clamp(nl*.56+.44,0.,1.);c=b*(am*1.6*oc+uKy*mix(vec3(.88,.98,1.22),vec3(1.16,1.02,.86),gd)*mix(.20,.30,gd)*oc+uKy*w*1.22*mix(.56+.16*gd,1.,sh))+b*uKy*max(-dot(n0,L),0.)*.40*(1.-v)*mix(.4,1.,sh);/* 羽枝是斜着的一根根细丝，光顺着它拉成一条 */vec3 fd=normalize(t0*sign(q.x+1e-4)*.80+b0*.60);float th=dot(fd,H);float an=pow(max(0.,1.-th*th),14.);c+=mix(b,uKy,.35)*an*(.10+.30*lum_(C))*sh*max(nl+.2,0.);c+=mix(b,vec3(.95,.93,.88),.5)*v*(uKy*max(nl,0.)*.55*sh+uKy*pow(nh,40.)*.5);c+=uRm*pow(1.-nv,3.)*.20*oc;}
o=fin(c,al);}`;
/** 茎：根上是裂开的老皮，往梢上越来越嫩、越来越亮。写了颜色的（花蕊、羽轴）就用自己的颜色 */
export const STEM_FS = `in vec3 P,N,W;in vec2 q;in vec3 k;
${LIGHT}void main(){if(uDp>.5){o=high(W);return;}clip_(W,P);if(uDis>0.&&n1(vec2(q.x*9.,q.y*7.)+k.z*3.)<uDis*1.2-.1)discard;vec3 V=normalize(vec3(0.,0.,uCam)-P),n=normalize(N);if(dot(n,V)<0.)n=-n;float y=clamp(k.x,0.,1.);vec3 b;float ro=.55;
if(abs(k.x)>1.5){float c=floor(abs(k.x)-1.5),r8=floor(c/65536.),g8=floor((c-r8*65536.)/256.);b=vec3(r8,g8,c-r8*65536.-g8*256.)/255.;
if(k.y<0.){/* 电芯：一节一节地亮，亮团顺着往梢上跑 */float nv=max(dot(n,V),0.),a=.5+.5*sin(q.x*7.3+k.z*5.),r=fract(q.x*.42-uT*.62+k.z),p=clamp(a*a*a*.75+exp(-r*r*46.)+exp(-(1.-r)*(1.-r)*46.),0.,1.3)*(.72+.5*n1(vec2(q.x*9.-uT*11.,k.z*7.)));o=fin(mix(b,vec3(1.,.97,1.),clamp(p*.85*nv,0.,1.))*(-k.y)*(.16+1.25*p)*(.45+.65*nv)+b*uKy*.10,1.);return;}
if(k.x<0.){/* 金属：没有底色，全靠映 */vec3 L=normalize(uL),H=normalize(L+V),R=reflect(-V,n);float g=n1(q*vec2(46.,7.)+k.z*9.),r2=.24+.22*g,a2=r2*r2*r2*r2,nh=max(dot(n,H),0.),nl=max(dot(n,L),0.),nv=max(dot(n,V),0.),sh=shade(W,.012,.06)*under(W);vec3 s=sky(uEmN_(R),1.6+1.8*g);s/=1.+lum_(s)*.45;vec3 F=b+(1.-b)*pow(1.-nv,5.);o=fin(F*(s*vec3(1.08,1.,.86)*uAmb*2.3*mix(.45,1.,sh)*k.y+uKy*(.035+min(a2/max(1e-4,3.1416*sq(nh*nh*(a2-1.)+1.)),9.)*.30*nl*sh+.34*nl*sh))+uRm*pow(1.-nv,3.)*.22*k.y,1.);return;}
b*=.8+.4*n1(q*vec2(60.,9.));}
else{/* 老皮一条条竖着裂开，嫩茎光滑，带一点竖棱 */float s=k.z*7.,a=q.y*6.2832,cr=n1(vec2(q.x*5.+s,q.y*9.+sin(q.x*3.+s)*.7)),fi=n1(vec2(q.x*22.+s,q.y*21.)),h=abs(cr-.5)*2.,old=1.-smoothstep(.25,.75,y+(cr-.5)*.35);vec3 wood=mix(vec3(.115,.075,.040),vec3(.30,.225,.125),smoothstep(.05,.55,h))*(.65+.7*fi),gr=mix(vec3(.13,.27,.05),vec3(.34,.52,.12),y)*(.80+.35*n1(vec2(q.x*8.+s,q.y*4.)));gr*=.90+.16*sin(a*5.);b=mix(gr,wood,old);b=mix(b,vec3(.17,.26,.06),old*smoothstep(.58,.80,n1(vec2(q.x*3.+s*2.,q.y*3.)))*.55);ro=mix(.42,.78,old);
vec3 px=dFdx(P),py=dFdy(P),r1=cross(py,n),r2=cross(n,px);float hh=mix(sin(a*5.)*.12,smoothstep(.0,.5,h)+fi*.35,old),d=dot(px,r1);n=normalize(abs(d)*n-sign(d)*(dFdx(hh)*r1+dFdy(hh)*r2)*.0075);if(dot(n,V)<.03)n=normalize(n+V*(.03-dot(n,V)));}
vec3 L=normalize(uL),H=normalize(L+V);float nl=max(dot(n,L),0.),nv=max(dot(n,V),0.),nh=max(dot(n,H),0.),sh=shade(W,.012,.08)*under(W);vec3 c=b*(sky(uEmN_(n),5.)*uAmb*.8*k.y+uKy*.03+uKy*nl*1.05*sh+uKy*max(-dot(n,L)*.4+.12,0.)*.35*y);float a2=ro*ro*ro*ro;c+=uKy*min(a2/max(1e-4,3.1416*sq(nh*nh*(a2-1.)+1.)),6.)*.05*nl*sh+uRm*pow(1.-nv,3.)*.14*k.y;o=fin(c,1.);}`;
/** 影子落在后头那面墙（卡面、页面）上 */
export const WALL_FS = `in vec2 uv;uniform vec2 uO,uS;uniform float uR,uK,uPx;uniform mat3 uEm;uniform vec3 uEa;uniform sampler2D uSa;
${LIGHT}void main(){vec2 p=(gl_FragCoord.xy-uO)/uR;/* 从镜头射一条线，碰到那面墙 */vec3 nz=vec3(uEm[2]),E=vec3(0.,0.,uCam),d=vec3(p,-uCam),c0=uEa+nz*uWall;float s=dot(c0-E,nz)/dot(d,nz);vec3 h=E+d*s-uEa,w=vec3(dot(uEm[0],h),dot(uEm[1],h),uWall);if(P_out(w))discard;
vec2 u=((uLm*w).xy-uLb.xy)/uLb.zw*.5+.5,q=.5/uLb.zw;vec2 m=textureLod(uSa,u,4.5).rg;/* 挡光的离墙越远，影子越虚、越淡 */float g=m.r>.004?m.g/m.r*1.6:.4,rad=clamp(g*.24,.008,.26),l=log2(max(1.,rad*.9/uPx)),a=textureLod(uSa,u,l).r*2.;for(int i=0;i<8;i++){float t=float(i)*.7854;a+=textureLod(uSa,u+vec2(cos(t),sin(t))*q*rad*(.55+.45*float(i&1)),l).r;}a=a*.1*mix(1.,.62,clamp(g*1.3,0.,1.));if(a<.004)discard;o=vec4(0.,0.,0.,a*uK);}`;
/** 两样东西上面用到了、下面才写：朝向从镜头这边换回台上 */
export const fixFlora = (s: string) => s.replace('void main(){', `uniform mat3 uEn;vec3 uEmN_(vec3 n){return n*uEn;}\nfloat lum_(vec3 c){return dot(c,vec3(.32,.5,.18));}\nbool P_out(vec3 w){return uCd.z>uCd.x&&(w.x<uCd.x||w.y<uCd.y||w.x>uCd.z||w.y>uCd.w);}\nvoid main(){`);
/** 灯的三根轴（行是右、上、朝灯） */
export function lampOf(l: V3) { const z = norm(l), x = norm(cross(Math.abs(z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x); return { x, y, z, m: new Float32Array([x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]) }; }
