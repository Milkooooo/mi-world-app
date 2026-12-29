// 舞台灯：一束束从上头打下来的光柱，里头看得见飘着的灰；落到哪儿，哪儿就亮一块
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uH,uN;uniform vec2 uS;uniform vec4 uA[8],uB[8];uniform vec3 uCo[8];uniform int uCn;uniform float uT;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float fb(vec2 x){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n1(x);x=x*2.03+17.;a*=.5;}return s;}
void main(){vec2 p=uv*uS/uS.y;vec4 b=texture(uH,uv);vec3 c=b.rgb,add=vec3(0.),mul=vec3(0.);float hz=.45+1.1*fb(p*vec2(5.,3.4)+vec2(uT*.22,-uT*.10))*fb(p*vec2(9.,7.)-vec2(uT*.15,uT*.05)+9.)*1.9;
for(int i=0;i<8;i++){if(i>=uCn)break;vec2 a=uA[i].xy,e=uA[i].zw,d=e-a;float L=length(d);d/=L;vec2 q=p-a;float t=dot(q,d),l=dot(q,vec2(-d.y,d.x)),w=mix(uB[i].x*.16,uB[i].x,clamp(t/L,0.,1.6));if(t<0.)continue;float x=l/w,edge=smoothstep(1.12,.72,abs(x)),core=exp(-x*x*2.6),end=smoothstep(L+uB[i].x*.55,L-uB[i].x*.10,t);
float st=.80+.35*n1(vec2(x*7.+float(i)*13.,uT*.6));add+=uCo[i]*uB[i].z*edge*(.30+.70*core)*st*hz*end*(.95*exp(-t*1.15)+.16);
/* 灯口 */float g=length(q);add+=uCo[i]*uB[i].z*(.020/(g+.020))*.55*exp(-g*7.);
/* 地上那一圈 */vec2 z=(p-e)/vec2(uB[i].x*1.10,uB[i].x*uB[i].y);float r=length(z);mul+=uCo[i]*uB[i].z*(smoothstep(1.10,.80,r)*.95+exp(-r*r*1.2)*.45+smoothstep(.10,.0,abs(r-.98))*.18);}
c=c*(1.+mul*1.7)+mul*.012+add*.36;o=vec4(c,b.a);}`;
const PK = brew('beams', FULL, FS);
export type Beam = { /** 灯在屏幕上哪儿（台上单位，不跟镜头） */ from: [number, number]; to: V3; /** 光圈多宽 */ w: number; /** 地上那一圈多扁 */ flat?: number; c: V3; k: number };
export function beams(b: Scene, L: Beam[]) {
  L = L.filter((q) => q.k > 0.01).slice(0, 8); if (!L.length) return; const S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t }, Q = L.map((q) => ({ ...q, e: b.see(q.to) }));
  b.main.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); const C = X.copy(H); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); const u = P.use(), z = S.R * s / H.h, X_ = (x: number) => S.cx * s / H.h + x * z, Y_ = (y: number) => (S.h - S.cy) * s / H.h + y * z; lab.noiseTo(u); lab.bind(u, 'uH', 1, C.tex); u.v2('uS', H.w, H.h).f('uT', S.t % 100).i('uCn', Q.length); Q.forEach((q, i) => { u.v4(`uA[${i}]`, X_(q.from[0]), Y_(q.from[1]), X_(q.e[0]), Y_(q.e[1])).v4(`uB[${i}]`, q.w * q.e[2] * z, q.flat ?? 0.42, q.k, 0).v3(`uCo[${i}]`, q.c); }); gl.bindVertexArray(X.quad); lab.square(); gl.enable(gl.BLEND); });
}
