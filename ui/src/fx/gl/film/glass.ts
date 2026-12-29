// 手机那层玻璃：被捅穿的那一下，一道道往外裂，正中间崩飞；每一片都歪一点点，底下的画面跟着错位
import { brew, stale } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
import { depthTo } from './air';
import { cl, hash, mx, sm, spinM, unit, type P2 } from './sheet';
const VS = `layout(location=0) in vec4 a;layout(location=1) in vec3 b;layout(location=2) in vec4 c;layout(location=3) in vec2 d;uniform vec4 uV;out vec2 p,g;out vec3 N;out vec4 D;out vec2 Q;void main(){p=a.xy;g=a.zw;N=b;D=c;Q=d;gl_Position=vec4(uV.xy+a.xy*uV.zw,0.,1.);}`;
const FS = `in vec2 p,g;in vec3 N;in vec4 D;in vec2 Q;uniform sampler2D uH,uN,uEv;uniform vec2 uS;uniform vec4 uV;uniform float uT,uZ,uHeat,uFlow,uRg,uSee;uniform vec2 uCe;uniform vec4 uSd;uniform vec2 uSw;uniform vec3 uL;out vec4 o;${depthTo.src}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec3 studio(vec3 r,float l){r=normalize(r);return (exp2(textureLod(uEv,vec2(atan(r.x,r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb*8.4959)-1.)/15.;}
void main(){vec2 uv=gl_FragCoord.xy/uS;bool fl=Q.y>.5;/* 飞在前头的那几片 */if(!fl&&W_(uv)<uZ)discard;vec2 q=g-uCe;float r=length(q),an=atan(q.y,q.x);if(!fl&&r>Q.x)discard;
vec3 n=normalize(N);float e=min(min(D.x,D.y),min(D.z,D.w)),px=1./(uS.x*uV.z*.5);float bev=smoothstep(.013,.0,e),tip=fl?1.:smoothstep(Q.x,Q.x-.10,r);
/* 边上磨出来的斜面：折得更狠 */vec2 k=n.xy*(.10+.30*bev)*tip*(fl?1.6:1.);k*=vec2(1.,uS.x/uS.y);vec2 kc=k*min(.035,.0016/max(length(k),1e-4));vec3 bg=vec3(texture(uH,uv+k-kc).r,texture(uH,uv+k).g,texture(uH,uv+k+kc).b);
vec3 V=normalize(vec3(-p*.25,1.)),R=reflect(-V,n);float F=.045+.75*pow(1.-max(dot(n,V),0.),3.);vec3 rf=studio(R,1.)*F*.75;
float ln=smoothstep(.0016+px*1.1,.0004,e),ln2=smoothstep(.009,.002,abs(e-.006)),jn=n1(vec2(an*9.,r*7.-uT*3.));
/* 光从裂缝里漏出来：先顺着往外窜，再慢慢匀下来 */float rq=(r-uFlow)/.16,run=exp(-rq*rq),leak=uHeat*(.55*exp(-r*1.5)+.22+1.6*run*jn);
float dust=smoothstep(.30,.02,r)*n1(p*90.)*n1(p*210.+7.)*(fl?0.:1.)*tip;
vec3 c=bg*(1.-.30*ln)*(fl?.86:1.)+rf+uL*ln*leak*1.9+uL*ln2*leak*.16+vec3(.80,.90,1.05)*bev*.050*(1.+2.*leak)*(.4+max(n.y,0.)*3.)+vec3(.75,.85,1.)*dust*.55*(.4+leak);
c=mix(bg,c,tip);if(!fl&&uSw.y>0.){vec2 a=uSd.xy,v=uSd.zw-a;float L=max(dot(v,v),1e-5),t=clamp(dot(p-a,v)/L,0.,1.),dd=length(p-a-v*t),w=uSw.x*(1.-.75*t);c*=1.-uSw.y*(1.-.35*t)*smoothstep(w*(1.25+1.6*t),w*.35,dd);}if(fl)c+=uL*bev*.10+rf*.8;o=vec4(c,1.)*uSee;}`;
type Cell = { P: P2[]; c: P2; r: number; i: number; /** 第几瓣 */ s: number; n: V3 };
export type Pane = { c: P2; /** 每条裂纹的角度 */ A: number[]; cells: Cell[]; far: number };
/** 先想好怎么裂：一道道直的往外窜，有疏有密、有长有短；两道之间横着断，左右两边谁也不跟谁接上（接上就成蜘蛛网了） */
export function pane(c: P2, seed: number, n = 23, far = 1.16): Pane {
  const A: number[] = []; { let a = 0; for (let i = 0; i < n; i++) { A.push(a); a += 0.35 + 1.65 * hash(i, seed) ** 1.7; } for (let i = 0; i < n; i++) A[i] *= 6.28318 / a; }
  const cells: Cell[] = [], ray = (j: number, r: number): P2 => { const a = A[j % n], w = 0.012 * Math.sin(r * 5 + j * 2.3) * Math.min(1, r * 2); return [c[0] + Math.cos(a) * r - Math.sin(a) * w * r, c[1] + Math.sin(a) * r + Math.cos(a) * w * r]; };
  for (let i = 0; i < n; i++) {
    const gap = ((A[(i + 1) % n] - A[i] + 6.28318) % 6.28318) || 0.1; let r = 0, e: P2 = [0, 0], k = 0;
    while (r < far * 2.6) { const h = (j: number) => hash(i * 37 + k, seed + 11 + j), step = k === 0 ? 0.07 + 0.09 * h(0) : (0.06 + r * 0.50) * (0.55 + 1.3 * h(1)) * (gap < 0.2 ? 1.7 : 1), r1 = r + step, sk = 0.42 * (h(2) - 0.5) * step, f: P2 = [r1 + sk, r1 - sk], P: P2[] = k ? [ray(i, e[0]), ray(i, f[0]), ray(i + 1, f[1]), ray(i + 1, e[1])] : [c, ray(i, f[0]), ray(i + 1, f[1])], C: P2 = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length], q = Math.hypot(C[0] - c[0], C[1] - c[1]); cells.push({ P, c: C, r: q, i: cells.length, s: i, n: [h(3) - 0.5 + ((C[0] - c[0]) / (q + 0.2)) * 0.35, h(4) - 0.5 + ((C[1] - c[1]) / (q + 0.2)) * 0.35, 0] }); r = r1; e = f; k++; }
  }
  return { c, A, cells, far };
}
stale(() => { vao = undefined as never; });
const PK = brew('glass', VS, FS);
let vao: WebGLVertexArrayObject, vb: WebGLBuffer, ib: WebGLBuffer;
export type Crack = { /** 裂到多远 */ reach: number; /** 歪多少 */ tilt: number; /** 崩飞的那几片离开多远（0 在原位，1 全飞开） */ burst: number; /** 飞开的在半空转了多少 */ spin?: number; /** 裂缝里漏多少光 */ heat: number; /** 光窜到哪儿了 */ flow?: number; /** 玻璃离眼睛多远：比它近的东西在玻璃外头 */ z: number; light?: V3; /** 多大范围里的会崩飞 */ hole?: number; /** 捅出来那截落在玻璃上的影子：从哪儿到哪儿、多宽、多深 */ shade?: [number, number, number, number, number, number] };
export function crack(b: Scene, G: Pane, o: Crack) {
  if (o.reach <= 0.01) return; const V: number[] = [], IX: number[] = [], [cx, cy] = G.c, H0 = o.hole ?? 0.20, rim = (q: Cell) => o.reach * (0.34 + 1.05 * hash(q.s, 5) ** 1.5);
  for (const q of G.cells) {
    const inner = Math.min(...q.P.map((p) => Math.hypot(p[0] - cx, p[1] - cy))); if (inner > rim(q)) continue; const fly = q.r < H0 || (q.r < H0 * 2.3 && hash(q.i, 77) < 0.30), g = fly ? o.burst : 0, r1 = (j: number) => hash(q.i, 60 + j);
    let M: Float32Array | null = null, off: V3 = [0, 0, 0]; if (g > 0.001) { const a = Math.atan2(q.c[1] - cy, q.c[0] - cx) + 0.5 * (r1(1) - 0.5), sp = 0.35 + 1.15 * r1(2); off = [Math.cos(a) * sp * g, Math.sin(a) * sp * g + 0.10 * g, (0.5 + 1.5 * r1(3)) * g]; M = spinM(unit([r1(4) - 0.5, r1(5) - 0.5, 0.3 * (r1(6) - 0.5)]), (2.0 + 3.5 * r1(7)) * g + (o.spin || 0) * (0.5 + r1(8))); }
    const tl = o.tilt * (0.35 + 0.65 * Math.exp(-q.r * 1.3)) ; let N: V3 = [q.n[0] * tl, q.n[1] * tl, 1]; if (M) N = [M[0] * N[0] + M[3] * N[1] + M[6] * N[2], M[1] * N[0] + M[4] * N[1] + M[7] * N[2], M[2] * N[0] + M[5] * N[1] + M[8] * N[2]]; if (N[2] < 0) N = [-N[0], -N[1], -N[2]];
    const n = q.P.length, E = q.P.map((p, i) => { const w = q.P[(i + 1) % n], l = Math.hypot(w[0] - p[0], w[1] - p[1]) || 1e-6, nx = -(w[1] - p[1]) / l, ny = (w[0] - p[0]) / l, s = Math.sign((q.c[0] - p[0]) * nx + (q.c[1] - p[1]) * ny) || 1; return (x: P2) => ((x[0] - p[0]) * nx + (x[1] - p[1]) * ny) * s; }), base = V.length / 13;
    for (const p of q.P) { let x = p[0], y = p[1]; if (M) { const a = p[0] - q.c[0], d = p[1] - q.c[1], X = q.c[0] + off[0] + M[0] * a + M[3] * d, Y = q.c[1] + off[1] + M[1] * a + M[4] * d, Z = off[2] + M[2] * a + M[5] * d, s = 3.2 / Math.max(0.4, 3.2 - Z); x = X * s; y = Y * s; } const d = [0, 1, 2, 3].map((j) => (j < n ? E[j](p) : 9)); V.push(x, y, p[0], p[1], N[0], N[1], N[2], d[0], d[1], d[2], d[3], rim(q), g > 0.02 ? 1 : 0); }
    for (let i = 1; i < n - 1; i++) IX.push(base, base + i, base + i + 1);
  }
  if (!IX.length) return; const S = { cx: b.cx, cy: b.cy, h: b.h, w: b.w, R: b.R, t: b.t }, D = new Float32Array(V), J = new Uint32Array(IX);
  b.main.push((lab: Lab, _s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); if (!vao) { vao = gl.createVertexArray()!; vb = gl.createBuffer()!; ib = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); let f = 0; [4, 3, 4, 2].forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 52, f); f += c * 4; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); }
    const C = X.copy(H); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.disable(gl.BLEND); const u = P.use(), e = lab.art('studio'); lab.noiseTo(u); depthTo(lab, u, H); lab.bind(u, 'uH', 1, C.tex); lab.bind(u, 'uEv', 2, e ? e.tex : X.noise); u.v2('uS', H.w, H.h).v4('uV', (S.cx / S.w) * 2 - 1, 1 - (S.cy / S.h) * 2, (S.R / S.w) * 2, (S.R / S.h) * 2).v2('uCe', cx, cy).f('uT', S.t % 100).f('uZ', o.z).f('uHeat', o.heat).f('uFlow', o.flow ?? 9).f('uRg', G.far).f('uSee', 1).v4('uSd', ...((o.shade || [0, 0, 0, 0]).slice(0, 4) as [number, number, number, number])).v2('uSw', o.shade?.[4] || 0, o.shade?.[5] || 0).v3('uL', o.light || [0.80, 0.90, 1.12]);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, J, gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, J.length, gl.UNSIGNED_INT, 0); gl.bindVertexArray(X.quad); gl.enable(gl.BLEND); });
}
void cl; void mx; void sm;
