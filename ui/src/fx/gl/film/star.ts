// 一颗人造的恒星：表面有翻滚的米粒，边上发暗；外头一圈日冕，丝丝缕缕往外扯。冷白的
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uN;uniform vec2 uS;uniform vec3 uC;uniform float uT,uK,uCo;uniform vec3 cA;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float n3(vec3 p){float z=floor(p.z),f=fract(p.z);f=f*f*(3.-2.*f);return mix(n1(p.xy+z*37.17),n1(p.xy+(z+1.)*37.17),f);}
float fb(vec3 x){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(x);x=x*2.03+17.;a*=.5;}return s;}
void main(){vec2 d=(uv*uS-uC.xy)/uC.z;float r=length(d);if(r>9.){o=vec4(0.);return;}float px=1.2/uC.z;vec3 c=vec3(0.);
if(r<1.+px){float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(d,z);float ca=cos(uT*.22),sa=sin(uT*.22);vec3 q=vec3(ca*n.x+sa*n.z,n.y,-sa*n.x+ca*n.z);vec3 w=q*3.+vec3(0.,uT*.12,0.);float f0=fb(w+fb(w*1.7+4.)*1.3),gr=fb(q*13.+vec3(uT*.35,0.,f0*2.)),cell=smoothstep(.30,.72,gr),sp=smoothstep(.36,.26,f0);float lb=.32+.68*pow(z,.55);vec3 s=mix(cA*.42,vec3(.95,.98,1.04),cell*.75+.25*f0)*lb*(1.45-.95*sp);s+=vec3(1.,1.,1.02)*pow(max(0.,f0*1.55-.55),2.)*2.2;s+=cA*pow(1.-z,3.)*1.1;c=mix(c,s*1.25,smoothstep(1.+px,1.-px,r));}
float a=atan(d.y,d.x),e=max(r-1.,0.),out_=smoothstep(1.-px,1.+px,r);vec2 dir=d/max(r,1e-3);
float st=fb(vec3(dir*2.6,r*.35-uT*.30)),st2=fb(vec3(dir*8.,r*.9-uT*.55)),ray=pow(max(0.,st*1.5-.28),2.2)*(.45+1.1*st2);
c+=out_*uCo*(vec3(.92,.96,1.05)*exp(-e*7.)*1.5+cA*ray*exp(-e*1.15)*1.5+vec3(.8,.9,1.05)*pow(max(0.,st2*1.35-.35),2.)*exp(-e*3.2)*1.6+cA*exp(-e*.85)*.13);
/* 贴着边甩出来的一圈圈亮弧 */{float lp=0.;for(float i=0.;i<4.;i++){float aa=i*1.73+.6,cc=cos(aa),ss=sin(aa);vec2 p=vec2(cc*d.x+ss*d.y-1.,-ss*d.x+cc*d.y)/vec2(.34+.12*sin(uT*.7+i*2.),.17);float l=length(p)-1.;lp+=exp(-l*l*160.)*(.4+.8*n1(vec2(atan(p.y,p.x)*3.+uT*2.,i)));}c+=vec3(.75,.88,1.08)*lp*out_*uCo*.85;}
o=vec4(c*uK,smoothstep(1.+px,1.-px,r)*uK);}`;
const PK = brew('star', FULL, FS);
/** p：台上哪儿；r：多大（台上）；co：日冕多旺 */
export function star(b: Scene, p: V3, r: number, k = 1, co = 1) {
  if (k <= 0.01 || r <= 0.003) return; const q = b.see(p), S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t };
  b.main.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = P.use(); lab.noiseTo(u); u.v2('uS', H.w, H.h).v3('uC', [(S.cx + q[0] * S.R) * s, (S.h - S.cy + q[1] * S.R) * s, Math.max(1.5, r * q[2] * S.R * s)]).f('uT', S.t % 100).f('uK', k).f('uCo', co).v3('cA', [0.52, 0.72, 1.08]); gl.bindVertexArray(X.quad); lab.square(); });
}
