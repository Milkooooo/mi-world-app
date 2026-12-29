// 亮点：镜头里真的会有的那种光——正中烧白、外头一圈圈散掉、细细的几道芒，芒的边上带一点点颜色；不是贴上去的四角星
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uN;uniform vec2 uS;uniform vec4 uA,uB;uniform vec3 uC;uniform float uT;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec2 d=(uv*uS-uA.xy)/uA.z;float r=length(d),an=atan(d.y,d.x);vec3 c=vec3(0.);
float core=exp(-r*r*900.)*5.+exp(-r*r*120.)*1.1,halo=.018/(r*r+.012)*exp(-r*1.7);c+=(vec3(1.)*core+uC*halo)*uA.w;
/* 芒：六道，长短不一，靠近中间细得像针 */for(int i=0;i<3;i++){float a=uB.x+float(i)*1.0472+(i==1?.06:0.),L=i==0?1.:i==1?.46:.34;vec2 u=vec2(cos(a),sin(a)),v=vec2(-u.y,u.x);float x=abs(dot(d,u)),y=dot(d,v),f=x/(L*uB.y+1e-4);if(f<1.){float w=.0045+.010*x;vec3 yy=vec3(y-.0016*f,y,y+.0016*f)/w;c+=exp(-yy*yy)*pow(1.-f,2.2)*mix(vec3(1.),uC,f)*uA.w*(i==0?1.5:.8);}}
/* 横着的一长条 */{float x=abs(d.x)/(uB.z+1e-4);if(uB.z>.01&&x<1.){float w=.006+.012*x*x,y=d.y/w;c+=exp(-y*y)*pow(1.-x,1.6)*mix(vec3(1.),uC*vec3(.5,.75,1.3),x)*uA.w*1.6;}}
/* 细碎的放射丝 */float st=pow(n1(vec2(an*22.+40.,uT*1.5))*n1(vec2(an*61.+90.,3.)),2.);c+=uC*st*exp(-r*5.)*1.3*uA.w;
/* 外头一圈很淡的虹 */float q=(r-uB.w)/.03;vec3 rq=vec3(q-.5,q,q+.6);if(uB.w>.01)c+=exp(-rq*rq)*uC*.06*uA.w;o=vec4(c,0.);}`;
const PK = brew('flare', FULL, FS);
/** p 是屏上的位置（b.see 之后的）；k 多亮；r 多大；len 芒多长；bar 横条多长 */
export function flare(b: Scene, p: V3 | number[], r: number, k: number, o: { c?: V3; rot?: number; len?: number; bar?: number; ring?: number } = {}) {
  if (k <= 0.005 || r <= 0.001) return; const S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t };
  b.main.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = P.use(), z = S.R * s; lab.noiseTo(u); u.v2('uS', H.w, H.h).v4('uA', S.cx * s + p[0] * z, (S.h - S.cy) * s + p[1] * z, r * z, k).v4('uB', o.rot ?? 1.5708, o.len ?? 1, o.bar ?? 0, o.ring ?? 0).v3('uC', o.c || [0.55, 0.74, 1.1]).f('uT', S.t % 100); gl.bindVertexArray(X.quad); lab.square(); });
}
