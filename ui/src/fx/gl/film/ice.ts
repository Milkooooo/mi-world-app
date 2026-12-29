// 冰晶：一根根六棱的冰柱，从根上长出来。看得见后头被折弯的画面，棱上有亮线，根上发白
import { brew, stale } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
import { cross, hash, unit } from './sheet';
import { depthTo } from './air';
export type Ice = { /** 根在哪儿（台上） */ p: V3; d: V3; l: number; r: number; seed: number; k?: number };
const VS = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec4 c;uniform vec2 uO,uS;uniform float uR,uCam;out vec3 P,N;out vec4 u;void main(){P=a;N=b;u=c;float w=uCam-a.z;gl_Position=vec4((uO/uS*2.-1.)*w+a.xy*uCam*uR/uS*2.,0.,w);}`;
const FS = `in vec3 P,N;in vec4 u;uniform sampler2D uH,uEv,uN;uniform vec2 uS;uniform float uCam,uT;uniform vec3 uL,uKy,cA;out vec4 o;DEPTH
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec3 st(vec3 r,float l){r=normalize(r);return (exp2(textureLod(uEv,vec2(atan(r.x,r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb*8.4959)-1.)/15.;}
void main(){vec3 V=normalize(vec3(0.,0.,uCam)-P),n=normalize(N);if(dot(n,V)<=0.)discard;vec2 s=gl_FragCoord.xy/uS;if(W_(s)<uCam-P.z-.03)discard;float sd=u.z,h=u.y,ed=min(u.x,1.-u.x);
float g=n1(vec2(u.x*7.+sd*9.,h*3.+sd*5.)),g2=n1(vec2(u.x*22.+sd*3.,h*9.+sd));n=normalize(n+vec3(g-.5,g2-.5,0.)*.22);float nv=max(dot(n,V),.02),F=.03+.97*pow(1.-nv,4.);vec3 rf=refract(-V,n,.76);
vec2 q=s+rf.xy*vec2(uS.y/uS.x,1.)*.085*u.w;vec3 bg=vec3(textureLod(uH,q,0.).r,textureLod(uH,q+n.xy*.004,0.).g,textureLod(uH,q+n.xy*.008,0.).b);
/* 里头：一丝丝的气泡和裂纹，根上发白 */float cl_=smoothstep(.62,.80,n1(vec2(u.x*3.+sd*7.,h*16.+sd*11.))*.6+n1(vec2(u.x*11.,h*40.+sd*3.))*.4)*.55+smoothstep(.40,.0,h)*.62;
vec3 L=normalize(uL),H=normalize(L+V);float df=max(dot(n,L),0.);vec3 body=bg*vec3(.62,.90,1.06)+st(rf,1.6)*vec3(.40,.66,.86)*.55+cA*.035;body=mix(body,vec3(.62,.84,1.)*(.22+.75*df),cl_*.62);
vec3 c=mix(body,st(reflect(-V,n),.3)*1.15,F*.85)+uKy*pow(max(dot(n,H),0.),160.)*2.2;c+=vec3(.75,.93,1.08)*(smoothstep(.055,.0,ed)*.55+smoothstep(.16,.0,ed)*.10)*(.35+.65*df+.4*F);float k=1.;o=vec4(c*k,k);}`;
/** 只转不挪 */
const turn = (b: Scene, v: V3): V3 => { const a = b.E(v) as V3, z = b.E([0, 0, 0]) as V3; return [a[0] - z[0], a[1] - z[1], a[2] - z[2]]; };
stale(() => { va = undefined as never; });
const PK = brew('shard', VS, FS.replace('DEPTH', depthTo.src));
let va: WebGLVertexArrayObject, vb: WebGLBuffer;
export function ice(b: Scene, L: Ice[], o: { light?: V3; bend?: number } = {}) {
  L = L.filter((q) => q.l > 0.004 && q.r > 0.001); if (!L.length) return; const D: number[] = [], S = { cam: b.cam, cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t, key: b.key, A: b.A };
  const Q = L.map((q) => { const d = unit(turn(b, q.d)); return { q, o: b.E(q.p) as V3, d }; }).sort((a, c) => a.o[2] + a.d[2] * a.q.l * 0.5 - c.o[2] - c.d[2] * c.q.l * 0.5);
  for (const { q, o: O, d } of Q) { const X = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), Y = cross(d, X), sd = q.seed, n = 6, off = [(hash(sd, 1) - 0.5) * 0.9, (hash(sd, 2) - 0.5) * 0.9], ph = hash(sd, 3) * 6, rad = (i: number) => q.r * (0.80 + 0.45 * hash(sd * 7 + (i % n), 4)), sh = 0.66 + 0.16 * hash(sd, 5);
    const pt = (i: number, f: number, k: number): V3 => { const a = ph + (i / n) * 6.2832, r = rad(i) * k, h = f * q.l * (f > 0.5 ? 1 - 0.10 * hash(sd * 3 + (i % n), 6) : 1); return [O[0] + d[0] * h + (X[0] * Math.cos(a) + Y[0] * Math.sin(a)) * r, O[1] + d[1] * h + (X[1] * Math.cos(a) + Y[1] * Math.sin(a)) * r, O[2] + d[2] * h + (X[2] * Math.cos(a) + Y[2] * Math.sin(a)) * r]; }, tip: V3 = [0, 1, 2].map((j) => O[j] + d[j] * q.l + (X[j] * off[0] + Y[j] * off[1]) * q.r) as V3;
    const nrm = (A: V3, B: V3, C: V3, m: V3): V3 => { const w = unit(cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]])); return w[0] * m[0] + w[1] * m[1] + w[2] * m[2] < 0 ? [-w[0], -w[1], -w[2]] : w; }, z = Math.min(1, q.r * 9 + q.l * 1.2);
    for (let i = 0; i < n; i++) { const A = pt(i, 0, 0.92), B = pt(i + 1, 0, 0.92), C = pt(i, sh, 1), E = pt(i + 1, sh, 1), a = ph + ((i + 0.5) / n) * 6.2832, m: V3 = [0, 1, 2].map((j) => X[j] * Math.cos(a) + Y[j] * Math.sin(a)) as V3, N1 = nrm(A, B, C, m), N2 = nrm(C, E, tip, [m[0] + d[0] * 0.3, m[1] + d[1] * 0.3, m[2] + d[2] * 0.3]), s2 = sd + i * 0.37, v = (p: V3, N: V3, x: number, h: number) => D.push(...p, ...N, x, h, s2, z); v(A, N1, 0, 0); v(B, N1, 1, 0); v(C, N1, 0, sh); v(B, N1, 1, 0); v(E, N1, 1, sh); v(C, N1, 0, sh); v(C, N2, 0, sh); v(E, N2, 1, sh); v(tip, N2, 0.5, 1); } }
  const V = new Float32Array(D), li = o.light || [-0.45, 0.6, 1.1];
  b.main.push((lab: Lab, k: number, H: any) => { const gl = lab.gl, G = lab as any; const P = lab.prog(PK); if (!va) { va = gl.createVertexArray()!; vb = gl.createBuffer()!; gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); let f = 0; [3, 3, 4].forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, 40, f); f += c * 4; }); }
    const C = G.copy(H), ev = lab.art('shop'); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); const p = P.use(); lab.noiseTo(p); lab.bind(p, 'uH', 1, C.tex); lab.bind(p, 'uEv', 2, ev ? ev.tex : G.noise); depthTo(lab, p, H); p.v2('uO', S.cx * k, (S.h - S.cy) * k).v2('uS', H.w, H.h).f('uR', S.R * k).f('uCam', S.cam).f('uT', S.t % 100).v3('uL', li).v3('uKy', S.key).v3('cA', S.A); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, V.length / 10); });
}
/** 一簇：从 c 往外张，n 根；grow 0→1 */
export const cluster = (c: V3, n: number, z: number, grow: (i: number) => number, seed: number, o: { flat?: number; up?: V3 } = {}): Ice[] => Array.from({ length: n }, (_, i) => { const r = (j: number) => hash(i + seed * 97, j), a = r(1) * 6.2832, q = r(2) ** 0.6, g = grow(i), big = i < 3 ? 1.35 : 1; return { p: [c[0] + Math.cos(a) * q * z * 0.34, c[1] + Math.sin(a) * q * z * 0.34, c[2] - 0.02] as V3, d: [Math.cos(a) * (0.25 + 1.5 * q) * (o.flat ?? 1) + (o.up?.[0] || 0), Math.sin(a) * (0.25 + 1.5 * q) * (o.flat ?? 1) + (o.up?.[1] || 0), 0.75 + (o.up?.[2] || 0)] as V3, l: z * big * (0.35 + 0.75 * r(3)) * (1.1 - 0.5 * q) * g, r: z * (0.055 + 0.075 * r(4)) * Math.min(1, g * 1.6), seed: i + seed * 31 }; });
