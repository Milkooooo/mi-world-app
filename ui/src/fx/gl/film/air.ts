// 空气层：把台子上的远近拿出来用。缝里暗一点、远处蒙一层雾、光从缝里漏成一束束、对焦以外的虚掉。
import { brew, brews, stale, thrift } from './brew';
import type { Prog } from '../../../scene/gl';
import type { Lab } from '../lab';
import type { V3 } from '../scene';
export type Air = {
  /** 缝里暗几成、多大范围算挨着 */ ao?: number; aoR?: number;
  /** 雾：从离镜头多远开始、多浓、什么颜色、最深处（什么都没有的地方）蒙几成 */ fog?: number; fogAt?: number; fogC?: V3; sky?: number;
  /** 漏光：光在屏幕上哪儿（台上坐标看过去的 x、y）、多亮、什么颜色、比多远还远的才算漏光的地方 */ ray?: number; rayAt?: [number, number]; rayC?: V3; rayW?: number; rayL?: number;
  /** 虚实：对焦在离镜头多远、虚多大（屏幕像素） */ focus?: number; soft?: number; softMax?: number; near?: number };
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const DEP = `uniform highp sampler2D uD;uniform vec2 uDs;float W_(vec2 u){float d=textureLod(uD,u*uDs,0.).r;return .244/max(1.026-(d*2.-1.),1e-4);}`;
/** 缝里的暗（红）、漏进来的光（绿） */
const AO = `in vec2 uv;uniform sampler2D uN;uniform vec2 uS,uO,uRp;uniform float uR,uCam,uAr,uRy,uRw,uRl,uT;out vec4 o;${DEP}
vec3 Q(vec2 u){float w=W_(u);return vec3((u*uS-uO)*w/(uCam*uR),uCam-w);}
void main(){vec3 p=Q(uv);float w=uCam-p.z;vec2 e=1./uS;float ao=0.;float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
if(w<9.2&&uAr>0.){vec3 r=Q(uv+vec2(e.x,0.)),l=Q(uv-vec2(e.x,0.)),t=Q(uv+vec2(0.,e.y)),b=Q(uv-vec2(0.,e.y));vec3 X=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,Y=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=normalize(cross(X,Y));float R=uAr*uCam*uR/w;R=min(R,uS.y*.16);
for(int i=0;i<AN;i++){float f=(float(i)+g)/float(AN),a=float(i)*2.39996+g*6.2832;vec2 q=uv+vec2(cos(a),sin(a))*R*f*e;vec3 v=Q(q)-p;float d2=dot(v,v),dn=dot(v,n);ao+=max(0.,dn-.012*w)/(d2+.0012)*max(0.,1.-d2/(uAr*uAr));}ao=clamp(1.-ao*uAr*1.15/float(AN)*2.2,0.,1.);}else ao=1.;
float ry=0.;if(uRy>0.){vec2 st=(uRp-uv)/float(RN)*uRl;vec2 q=uv+st*g;float k=1.;for(int i=0;i<RN;i++){float z=W_(q);float v=smoothstep(uRw-.06,uRw+.06,z);vec2 c=(q-uRp)*uS/uS.y;v*=exp(-dot(c,c)*5.)*(.65+.7*texture(uN,q*vec2(1.3,2.1)+uT*.013).r);ry+=v*k;k*=1.-.98/float(RN);q+=st;}ry/=float(RN);}
o=vec4(ao,ry,0.,1.);}`;
const MIX = `in vec2 uv;uniform sampler2D uH,uA,uN;uniform vec2 uS,uPx,uRp;uniform float uAo,uFg,uFa,uSk,uRy,uT,uCam;uniform vec3 uFc,uRc;out vec4 o;${DEP}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec4 h=texture(uH,uv);float w=W_(uv),a=0.,r=0.,s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 q=uv+vec2(i,j)*uPx;vec2 v=texture(uA,q).rg;float z=W_(q),k=exp(-abs(z-w)*26./w)+.001;a+=v.x*k;s+=k;r+=v.y;}a/=s;r/=9.;
float lm=dot(h.rgb,vec3(.3,.5,.2)),k=uAo/(1.+lm*lm*1.2);h.rgb*=mix(vec3(1.),mix(vec3(pow(a,1.25)),vec3(1.),vec3(.10,.07,.05)*(1.-a)),k);
if(uFg>0.){vec2 q=(uv-.5)*uS/uS.y;float c=.72+.56*(n1(q*7.+vec2(uT*.35,uT*.1))*.6+n1(q*17.-vec2(uT*.5,0.))*.4);float f=w>9.2?uSk:1.-exp(-max(0.,w-uFa)*uFg*c);h=mix(h,vec4(uFc*(.8+.4*c),1.),clamp(f,0.,1.));}
h.rgb+=uRc*r*uRy;o=h;}`;
/** 对焦以外的虚：先在小一半的画布上晕开（alpha 记着这一点有多虚），再跟清楚的那张按虚实兑在一起 */
const COC = `float C(float w){float c=(1./uF-1./w)*uF*uSo;return clamp(c<0.?c*uNr:c,-uMx,uMx);}`;
const DOF = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx;uniform float uF,uSo,uMx,uNr;out vec4 o;${DEP}
${COC}
void main(){vec4 c0=texture(uH,uv);float w0=W_(uv),a0=abs(C(w0)),g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.9;vec4 s=c0;float n=1.;
for(int i=0;i<DN;i++){float f=sqrt((float(i)+.6)/float(DN)),r=f*uMx,a=float(i)*2.39996+g;vec2 q=uv+vec2(cos(a),sin(a))*r*uPx;float w=W_(q),c=C(w),k=abs(c);if(w>w0+.02)k=min(k,a0*1.6);/* 对准了的那些点一点都不往外晕：画布不够细的时候，不拦这一道，清楚的页面也会被抹糊 */float m=smoothstep(r-1.3,r+.8,k)*smoothstep(.25,.8,k);vec4 t=texture(uH,q);float lm=dot(t.rgb,vec3(.33));m*=1.+min(lm,3.)*.8;s+=t*m;n+=m;}
o=vec4(s.rgb/n,clamp((n-1.)/float(DN)*1.6,0.,1.));}`;
const SOFT = `in vec2 uv;uniform sampler2D uH,uB;uniform float uF,uSo,uMx,uNr;out vec4 o;${DEP}
${COC}
void main(){vec4 a=texture(uH,uv),b=texture(uB,uv);float k=abs(C(W_(uv)));o=vec4(mix(a.rgb,b.rgb,max(smoothstep(.7,2.4,k),b.a*smoothstep(.10,.55,b.a))),a.a);}`;
stale(() => { dt = null; df = null; dw = dh = 0; });
let dt: WebGLTexture | null = null, df: WebGLFramebuffer | null = null, dw = 0, dh = 0;
/** 看几个点、走几步写死在颜料里：手机省力气的时候换一支 */
const AK = brews('ao', (q) => { const [a, r] = q.split('.'); return [FULL, AO.replaceAll('AN', a).replaceAll('RN', r)]; }), MK = brew('mix', FULL, MIX), DK = brews('dof', (n) => [FULL, DOF.replaceAll('DN', n)]), OK = brew('soft', FULL, SOFT);
/** 台子上的画还没合之前：把远近拓下来 */
export function sound(lab: Lab, w: number, h: number) {
  const gl = lab.gl, T = (lab as any).anvil; if (!T) return;
  if (dw !== T.w || dh !== T.h) { if (dt) gl.deleteTexture(dt); if (!df) df = gl.createFramebuffer(); dt = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, dt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, T.w, T.h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, df); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0); dw = T.w; dh = T.h; }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, df); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms);
}
/** 合进画面以后：过一层空气 */
export function breathe(lab: Lab, S: { cam: number; cx: number; cy: number; h: number; R: number; t: number }, s: number, H: any, o: Air) {
  const gl = lab.gl, X = lab as any; if (!dt) return; const ds: [number, number] = [H.w / dw, H.h / dh], ox = S.cx * s, oy = (S.h - S.cy) * s, R = S.R * s, ra = o.rayAt || [0, 0], rp: [number, number] = [(ox + ra[0] * R) / H.w, (oy + ra[1] * R) / H.h]; gl.disable(gl.BLEND);
  const z2 = X.half(), A = X.buf8('airao', Math.max(4, Math.round(H.w * z2)), Math.max(4, Math.round(H.h * z2))); X.into(A); { const p = lab.prog(AK((o.ao ? thrift.ao : 1) + '.' + (o.ray ? thrift.ray : 1))).use(); lab.noiseTo(p); lab.bind(p, 'uD', 7, dt); p.v2('uDs', ...ds).v2('uS', A.w, A.h).v2('uO', ox * A.w / H.w, oy * A.h / H.h).v2('uRp', ...rp).f('uR', R * A.w / H.w).f('uCam', S.cam).f('uAr', o.ao ? o.aoR ?? 0.22 : 0).f('uRy', o.ray ?? 0).f('uRw', o.rayW ?? 3).f('uRl', o.rayL ?? 0.9).f('uT', S.t % 100); lab.square(); }
  const dof = (o.soft ?? 0) > 0.2 && thrift.dof > 0; let C = X.copy(H); const M = dof ? X.buf('airm', H.w, H.h) : H; X.into(M, false); { const p = lab.prog(MK).use(); lab.noiseTo(p); lab.bind(p, 'uD', 7, dt); lab.bind(p, 'uH', 1, C.tex); lab.bind(p, 'uA', 2, A.tex); p.v2('uDs', ...ds).v2('uS', H.w, H.h).v2('uPx', 1 / A.w, 1 / A.h).v2('uRp', ...rp).f('uAo', o.ao ?? 0).f('uFg', o.fog ?? 0).f('uFa', o.fogAt ?? S.cam).f('uSk', o.sky ?? 0).f('uRy', o.ray ?? 0).f('uT', S.t % 100).f('uCam', S.cam).v3('uFc', o.fogC || [0.1, 0.1, 0.12]).v3('uRc', o.rayC || [1, 1, 1]); lab.square(); }
  if (dof) {
    const B = X.buf('airb', Math.max(4, Math.round(H.w * z2)), Math.max(4, Math.round(H.h * z2)), true), lens = (p: Prog, k: number) => { lab.bind(p, 'uD', 7, dt!); lab.bind(p, 'uH', 1, M.tex); p.v2('uDs', ...ds).f('uF', o.focus ?? S.cam).f('uSo', (o.soft ?? 0) * s * k).f('uMx', (o.softMax ?? 16) * s * k).f('uNr', o.near ?? 1); return p; };
    X.into(B, false); lens(lab.prog(DK(String(thrift.dof))).use(), z2).v2('uPx', 1 / B.w, 1 / B.h); lab.square();
    X.into(H, false); lab.bind(lens(lab.prog(OK).use(), 1), 'uB', 2, B.tex); lab.square();
  }
  gl.enable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h);
}
/** 别的画也要问远近：谁在前头 */
export function depthTo(lab: Lab, p: Prog, H: { w: number; h: number }) { lab.bind(p, 'uD', 7, dt!); p.v2('uDs', H.w / dw, H.h / dh); }
depthTo.src = DEP;
