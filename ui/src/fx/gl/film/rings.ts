// 光壳：一圈圈立在半空的薄光，像恒星一层层剥下来的壳。一条视线一条视线地算，贴到眼前穿过去也不会破
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
import { depthTo } from './air';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uN;uniform vec2 uS,uO;uniform float uR,uCam,uT;uniform vec4 uA[8],uB[8];uniform vec3 uC[8];uniform int uK;out vec4 o;${depthTo.src}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec3 d=vec3((uv*uS-uO)/(uCam*uR),-1.);float zw=W_(uv);vec3 c=vec3(0.);
for(int i=0;i<8;i++){if(i>=uK)break;vec3 n=uB[i].xyz,p=uA[i].xyz-vec3(0.,0.,uCam);float q=dot(d,n);if(abs(q)<1e-3)continue;float t=dot(p,n)/q;if(t<.10||t>zw)continue;vec3 h=d*t-p;vec3 X=normalize(abs(n.y)<.9?cross(vec3(0.,1.,0.),n):cross(vec3(1.,0.,0.),n)),Y=cross(n,X);float r=length(h),R=uA[i].w,a=atan(dot(h,Y),dot(h,X)),w=uB[i].w;
float fu=n1(vec2(a*3.+float(i)*9.,uT*.7)),f2=n1(vec2(a*11.-uT*.9,float(i)*5.)),f3=n1(vec2(a*37.+uT*1.7,r/R*9.));float px=t/(uCam*uR)*1.2,W=max(w,px),e=(r-R*(1.+.012*(fu-.5)+.006*(f2-.5)))/W;float br=smoothstep(.30,.72,n1(vec2(a*5.+float(i)*3.,uT*.5))*.6+n1(vec2(a*14.,uT*.8+float(i)))*.4),core=exp(-e*e)*(w/W)*(.10+1.25*f2*br);
float in_=smoothstep(R*.45,R,r)*step(r,R)*pow(max(0.,f3*.8+fu*.5-.42),1.6)*1.1,out_=exp(-max(r-R,0.)/(w*9.))*step(R,r)*.22,sq=(r-R*(.90+.09*f2))/(w*.7),strand=exp(-sq*sq)*.5*f3;
c+=uC[i]*(core*1.25+in_*.20*(.3+br)+out_*2.4*(.35+br)+strand*(.3+br))*smoothstep(.10,.55,t);}
o=vec4(c,0.);}`;
const PK = brew('rings', FULL, FS);
/** at/n：中心和朝向（台上）；r 多大；w 多细；c 颜色乘亮度 */
export type Halo = { at: V3; n: V3; r: number; w: number; c: V3; /** 已经是镜头跟前的坐标了 */ eye?: boolean };
export function rings(b: Scene, L: Halo[]) {
  L = L.filter((q) => q.c[0] + q.c[1] + q.c[2] > 0.01).slice(0, 8); if (!L.length) return; const m = b.eye?.m, tn = (n: V3): V3 => (m ? [m[0] * n[0] + m[3] * n[1] + m[6] * n[2], m[1] * n[0] + m[4] * n[1] + m[7] * n[2], m[2] * n[0] + m[5] * n[1] + m[8] * n[2]] : n), S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t, cam: b.cam }, Q = L.map((q) => ({ ...q, at: q.eye ? q.at : b.E(q.at), n: q.eye ? q.n : tn(q.n) }));
  b.main.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = P.use(); lab.noiseTo(u); depthTo(lab, u, H); u.v2('uS', H.w, H.h).v2('uO', S.cx * s, (S.h - S.cy) * s).f('uR', S.R * s).f('uCam', S.cam).f('uT', S.t % 100).i('uK', Q.length); Q.forEach((q, i) => { const l = Math.hypot(...q.n) || 1; u.v4(`uA[${i}]`, q.at[0], q.at[1], q.at[2], q.r).v4(`uB[${i}]`, q.n[0] / l, q.n[1] / l, q.n[2] / l, q.w).v3(`uC[${i}]`, q.c); }); gl.bindVertexArray(X.quad); lab.square(); });
}
