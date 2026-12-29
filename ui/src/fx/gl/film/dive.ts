// 水底下：脚下是沉着字的池底，光网在上头晃；抬头是水面的背面，正上方一圈亮，外头是整页字的倒影；光柱斜着打下来。水面漫过镜头的那一下，一半在水上一半在水下
import type { Prog } from '../../../scene/gl';
import { brew, graded, stale } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
import { depthTo, sound } from './air';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const LIB = `uniform sampler2D uN;uniform vec2 uS,uO;uniform float uR,uCam,uT,uHt;uniform vec3 uX,uY,uZ,uE;uniform vec4 uC;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec3 ray(vec2 uv){vec3 e=vec3((uv*uS-uO)/(uCam*uR),-1.);return uX*e.x+uY*e.y+uZ*e.z;}
/* 光网 */float ca(vec2 p){vec2 q=mod(p*1.9,6.28318)-250.,i=q;float c=1.;for(int n=0;n<4;n++){float t=uT*1.1*(1.-(3.5/float(n+1)));i=q+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./max(length(vec2(q.x*.005/(sin(i.x+t)+1e-5),q.y*.005/(cos(i.y+t)+1e-5))),1e-3);}c=1.17-pow(max(c/4.,0.),1.4);return pow(abs(c),8.);}
vec2 rp(vec2 p){float r=length(p-uC.xy),a=uT-uC.z;vec2 g=vec2(cos(p.x*2.3+p.y*1.1+uT*1.6)*.8+cos(p.x*5.1-p.y*3.7+uT*2.7)*.6+cos(p.x*11.-p.y*7.+uT*4.1)*.35,cos(p.y*2.9-p.x*1.4+uT*1.9)*.8+cos(p.y*6.1+p.x*4.3-uT*2.3)*.6+cos(p.y*13.+p.x*6.-uT*3.7)*.35)*.055;g+=(vec2(n1(p*7.+uT*.6),n1(p*7.+31.-uT*.5))-.5)*.10;float q=(r-1.5*uC.w)/(.12+.12*uC.w);g+=(p-uC.xy)/max(r,.05)*sin(q*4.)*exp(-q*q)*.42*exp(-uC.w*1.3);return g;}
const vec3 SUN=vec3(.34,.52,.78);const vec3 ABS=vec3(.62,.20,.115);`;
const BACK = `in vec2 uv;out vec4 o;uniform sampler2D uPg;uniform vec4 uP;LIB
vec3 inv(vec3 p){p=clamp(p,0.,.97);vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
vec3 floor_(vec3 p,vec3 d,out float t){t=(-uHt-p.z)/min(d.z,-1e-3);vec2 q=p.xy+d.xy*t;vec2 u=vec2(uP.x+q.x*uP.z,uP.y-q.y*uP.w);vec2 w=(vec2(n1(q*3.+uT*.5),n1(q*3.+17.-uT*.4))-.5)*.010;float lod=clamp(log2(t*.8),0.,4.);vec3 pg=inv(textureLod(uPg,clamp(u+w,0.,1.),lod).rgb);vec2 od=max(-u,u-1.)*vec2(.45,1.);float ob=smoothstep(.0,.004,max(od.x,od.y));float sand=n1(q*22.)*.5+n1(q*57.)*.5,rip=.5+.5*sin(q.y*21.+n1(q*2.2)*7.);vec3 sd=vec3(.085,.115,.120)*(.55+.55*sand)*(.75+.35*rip);
float c1=ca(q*.62+.3),c2=ca(q*.62+.3+.012);vec3 net=vec3(c1,mix(c1,c2,.5),c2)*exp(-t*.10);vec3 c=mix(pg*(1.05+2.0*net)+net*vec3(.05,.085,.10),sd*(.8+3.2*net),ob);return c;}
void main(){vec3 d=normalize(ray(uv)),p=uE,c;float t=1e3;vec3 deep=vec3(.006,.060,.125)+vec3(.020,.17,.24)*smoothstep(-.5,.9,d.z);
if(d.z<0.){c=floor_(p,d,t);c=c*exp(-ABS*(t*1.0+.9))+deep*(1.-exp(-t*.20));}
else{t=-p.z/max(d.z,1e-3);vec2 q=p.xy+d.xy*t;vec2 g=rp(q)*(1./(1.+t*.12));vec3 n=normalize(vec3(g,-1.));vec3 rf=refract(d,n,1.33);float co=abs(dot(d,n));vec3 sky=vec3(0.);float F=1.;if(dot(rf,rf)>.01){float k=max(dot(normalize(rf),normalize(SUN)),0.);sky=vec3(.50,.78,.92)*(.55+.45*rf.z)+vec3(1.,.98,.92)*(pow(k,18.)*1.3+pow(k,220.)*7.);float f0=.02;F=clamp(f0+(1.-f0)*pow(1.-clamp(rf.z,0.,1.),5.),0.,1.);}
/* 过了那个角度就全照回来：水面背面是整页字的倒影 */vec3 rl=reflect(d,n);rl.z=min(rl.z,-.04);float t2;vec3 fl=floor_(vec3(q,-.001),rl,t2);fl=fl*exp(-ABS*(t2+.5))*.95+deep*(1.-exp(-t2*.20));c=mix(sky,fl,F);float gl=pow(max(0.,1.-abs(length(g)-.10)*14.),3.)*.10;c+=vec3(.7,.9,1.)*gl;c=c*exp(-ABS*t*.55)+deep*(1.-exp(-t*.16));}
o=vec4(c,1.);}`;
const FRONT = `in vec2 uv;out vec4 o;uniform sampler2D uH,uA;uniform vec4 uL;uniform float uK;LIB DEPTH
void main(){vec2 px=uv;float wob=.012*sin(uv.x*9.+uT*5.)+.007*sin(uv.x*23.-uT*8.)+.010*(n1(vec2(uv.x*6.,uT*2.))-.5),ln=uv.y-(uL.x+uL.y*(uv.x-.5)+wob*uL.z);vec3 c=texture(uH,uv).rgb;vec3 d=ray(uv);float w0=W_(uv),l=length(d),far=d.z<0.?(-uHt-uE.z)/d.z:-uE.z/max(d.z,1e-3),bg=step(9.1,w0),zw=mix(w0,min(far,30.),bg);
/* 前头的东西也沉在水里 */float md=1.-bg;vec3 deep=vec3(.010,.085,.160)+vec3(.015,.10,.14)*uv.y;c=mix(c,c*exp(-ABS*zw*.42)*1.35+deep*(1.-exp(-zw*.13)),md);
/* 光柱：一步步走过去，看这一点上头的水面漏不漏光 */float jt=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),g=0.,mx_=min(zw*l,6.);vec3 dn=d/l;const int GN=LV==0?20:LV==1?13:9;for(int i=0;i<GN;i++){float t=(float(i)+jt)/float(GN)*mx_;vec3 p=uE+dn*t;if(p.z>0.||p.z<-uHt)continue;vec2 q=p.xy-SUN.xy/SUN.z*p.z*-1.*-1.;float a=n1(q*2.1+vec2(uT*.22,-uT*.16))*n1(q*5.3-vec2(uT*.31,uT*.12)+9.);g+=smoothstep(.22,.62,a)*exp(p.z*.55-t*.20);}g*=mx_/float(GN);g=g/(1.+g*.9);c+=vec3(.42,.78,.92)*g*.30*uK;
/* 悬着的细沙 */for(int k=0;k<2;k++){float s=k==0?26.:48.;vec2 w=uv*vec2(uS.x/uS.y,1.)*s+vec2(uE.x*s*.4+float(k)*7.,uT*.35+uE.z*s*.3),i=floor(w),f=fract(w)-.5;float h=n1(i*7.3+float(k)*3.);f+=vec2(n1(i*3.1)-.5,n1(i*5.7+4.)-.5)*.6;c+=vec3(.6,.9,1.)*exp(-dot(f,f)*(k==0?90.:150.))*step(.70,h)*.13*uK;}
/* 水线：鼓起来的一道边，把两头都折弯 */if(uL.w>.5){float e=ln/.020;vec3 up=texture(uA,uv+vec2(0.,.030*exp(-e*e))).rgb;float m=smoothstep(-.0015,.0015,ln);c=mix(c,up,m);float rim=exp(-pow(abs(ln-.004)/.006,2.)),dk=exp(-pow(abs(ln+.008)/.010,2.));c=c*(1.-.45*dk)+vec3(.80,.95,1.)*rim*.65;}o=vec4(c,1.);}`;
const AK = graded('deepsea', FULL, BACK.replace('LIB', LIB)), FK = graded('veil', FULL, FRONT.replace('LIB', LIB).replace('DEPTH', depthTo.src));
export type Under = { /** 池底多深 */ deep: number; /** 水圈从哪儿荡开、过了几秒 */ ring: [number, number, number]; /** 水线在屏上多高（0 底 1 顶）、歪多少；没有就是整个在水里 */ line?: [number, number]; k?: number };
const cam = (b: Scene) => { const E = b.un([0, 0, b.cam]) as V3, O = b.un([0, 0, 0]) as V3, ax = (v: V3) => { const q = b.un(v) as V3; return [q[0] - O[0], q[1] - O[1], q[2] - O[2]] as V3; }; return { E, X: ax([1, 0, 0]), Y: ax([0, 1, 0]), Z: ax([0, 0, 1]), cx: b.cx, cy: b.cy, h: b.h, w: b.w, R: b.R, t: b.t, cam: b.cam }; };
const put = (p: Prog, lab: Lab, S: ReturnType<typeof cam>, o: Under, s: number, H: any) => { lab.noiseTo(p); p.v2('uS', H.w, H.h).v2('uO', S.cx * s, (S.h - S.cy) * s).f('uR', S.R * s).f('uCam', S.cam).f('uT', S.t % 100).f('uHt', o.deep).v3('uX', S.X).v3('uY', S.Y).v3('uZ', S.Z).v3('uE', S.E).v4('uC', o.ring[0], o.ring[1], (S.t % 100) - o.ring[2], o.ring[2]); };
/** 先把水上的画面存起来，再铺水底的背景；中间画东西；最后 veil 盖上水汽、光柱和水线 */
export function deepBack(b: Scene, o: Under) {
  const S = cam(b); b.dry.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const A = lab.prog(AK());
    if (o.line) { const c = X.buf('above', H.w, H.h, true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, H.w, H.h); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.disable(gl.BLEND); const p = A.use(); put(p, lab, S, o, s, H); lab.bind(p, 'uPg', 6, X.pg?.pic || X.noise); p.v4('uP', S.cx / S.w, S.cy / S.h, S.R / S.w, S.R / S.h); gl.bindVertexArray(X.quad); lab.square(); gl.enable(gl.BLEND); });
}
export function veil(b: Scene, o: Under) {
  const S = cam(b); b.dry.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any, C = X.copy(H); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.disable(gl.BLEND); const p = lab.prog(FK()).use(); put(p, lab, S, o, s, H); lab.bind(p, 'uH', 1, C.tex); depthTo(lab, p, H); lab.bind(p, 'uA', 5, o.line ? X.buf('above', H.w, H.h, true).tex : C.tex); p.v4('uL', o.line ? o.line[0] : 2, o.line ? o.line[1] : 0, 1, o.line ? 1 : 0).f('uK', o.k ?? 1); gl.bindVertexArray(X.quad); lab.square(); gl.enable(gl.BLEND); });
}
/** 水里的兵器画完，把它离镜头多远记下来（光柱、气泡要知道谁挡着谁） */
export function mark(b: Scene) { b.dry.push((lab: Lab, _s: number, H: any) => { const gl = lab.gl; sound(lab, H.w, H.h); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); }); }
/* ---- 气泡：一颗颗圆的，看得见后头倒过来的画面，边上一圈亮 ---- */
const BV = `layout(location=0) in vec4 a;layout(location=1) in vec4 c;uniform vec4 uV;out vec2 q;out vec4 D;void main(){q=a.zw;D=c;gl_Position=vec4(uV.xy+a.xy*uV.zw,0.,1.);}`;
const BF = `in vec2 q;in vec4 D;uniform sampler2D uH,uN,uEv;uniform vec2 uS;uniform float uT;out vec4 o;DEPTH
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec2 uv=gl_FragCoord.xy/uS;if(W_(uv)<D.x)discard;float a=atan(q.y,q.x),r=length(q)*(1.+.05*sin(a*2.+D.y*9.+uT*6.)+.02*sin(a*3.-uT*9.+D.y*5.));if(r>1.)discard;float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(q,z);float aa=smoothstep(1.,1.-D.z,r);vec3 bg=texture(uH,uv).rgb;vec2 k=-q*pow(r,3.)*D.w*vec2(uS.y/uS.x,1.)*1.6;vec3 c=texture(uH,clamp(uv+k,.002,.998)).rgb*(.92-.35*pow(r,8.));float F=pow(1.-z,3.);c+=vec3(.55,.85,1.)*F*(.35+.45*max(n.y,0.));vec2 h=q-vec2(-.34,.44);c+=vec3(1.)*exp(-dot(h,h)*46.)*1.5;h=q-vec2(.30,-.46);c+=vec3(.6,.9,1.)*exp(-dot(h,h)*22.)*.30;o=vec4(mix(bg,c,aa),1.);}`;
stale(() => { va = undefined as never; });
const BK = brew('bubs', BV, BF.replace('DEPTH', depthTo.src));
let va: WebGLVertexArrayObject, vb: WebGLBuffer;
export type Bub = { p: V3; r: number; i: number };
export function bubs(b: Scene, L: Bub[]) {
  const V: number[] = []; const Q = L.map((q) => ({ q, e: b.E(q.p) as V3 })).filter((x) => b.cam - x.e[2] > 0.10 && x.q.r > 0.001).sort((x, y) => x.e[2] - y.e[2]); for (const { q, e } of Q) { const w = b.cam - e[2], s = b.cam / w, x = e[0] * s, y = e[1] * s, r = q.r * s; if (Math.abs(x) > 1.4 + r || Math.abs(y) > 3 + r) continue; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) V.push(x + u * r * 1.08, y + v * r * 1.08, u * 1.08, v * 1.08, w, q.i, Math.min(0.5, 0.012 / r), Math.min(0.12, r * 0.4)); }
  if (!V.length) return; const S = { cx: b.cx, cy: b.cy, w: b.w, h: b.h, R: b.R, t: b.t }, D = new Float32Array(V);
  b.dry.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; void s; const B = lab.prog(BK); if (!va) { va = gl.createVertexArray()!; vb = gl.createBuffer()!; gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }); } const C = X.copy(H); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.disable(gl.BLEND); const p = B.use(); lab.noiseTo(p); lab.bind(p, 'uH', 1, C.tex); depthTo(lab, p, H); p.v2('uS', H.w, H.h).f('uT', S.t % 100).v4('uV', (S.cx / S.w) * 2 - 1, 1 - (S.cy / S.h) * 2, (S.R / S.w) * 2, (S.R / S.h) * 2); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, V.length / 8); gl.bindVertexArray(X.quad); gl.enable(gl.BLEND); });
}
