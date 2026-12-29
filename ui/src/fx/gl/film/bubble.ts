// 一只大水泡：薄薄一层膜，颜色顺着膜往下淌，边上映着窗子的光；破的时候从一点裂开，一圈水珠往外跑
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene } from '../scene';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uH,uN;uniform vec2 uS,uC,uZ;uniform float uT,uK,uPop,uW;uniform vec2 uPo;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float fb(vec2 x){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n1(x);x=x*2.03+17.;a*=.5;}return s;}
float win(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;float w=smoothstep(.030,-.015,max(d.x,d.y));return w*(1.-.75*smoothstep(.014,.004,abs(p.x-c.x)))*(1.-.75*smoothstep(.014,.004,abs(p.y-c.y)));}
void main(){vec2 p=(uv*uS-uC)/uZ;float an=atan(p.y,p.x);p*=1.+uW*(.030*sin(an*3.+uT*4.)+.022*sin(an*5.-uT*5.3)+.014*sin(an*2.+uT*7.));vec2 ap=abs(p);float r=pow(pow(ap.x,2.35)+pow(ap.y,2.35),1./2.35);vec4 bg=texture(uH,uv);float aa=1.6/min(uZ.x,uZ.y);if(r>1.+aa||uK<=0.){o=bg;return;}
float z=sqrt(max(0.,1.-r*r));vec2 d=p/max(length(p),1e-3)*r;vec3 n=vec3(d,z);float ho=length((p-uPo)*uZ/uZ.y),op=smoothstep(uPop,uPop+.012,ho+.05*(fb(vec2(an*3.,uT))-.5)*step(.001,uPop));
/* 边上厚，把后头的画面掰弯 */vec2 q=uv-n.xy*pow(1.-z,2.4)*.10*uZ/uS*.6;vec3 b=texture(uH,q).rgb;b=mix(b,texture(uH,q-n.xy*.004).rgb,vec3(1.,.5,0.));
float fl=fb(p*vec2(1.6,2.2)+vec2(fb(p*2.+uT*.23)*1.6,uT*.16)),th=.55+.75*(1.-p.y*.5-.5)+1.15*fl,ph=th*(.55+.9*z);vec3 ir=.5+.5*cos(6.2832*(ph*vec3(1.55,1.95,2.45)+vec3(0.,.05,.12)));ir=mix(vec3(dot(ir,vec3(.33))),ir,1.35);float F=.035+.80*pow(1.-z,2.6);
vec3 c=b*(1.-F*.42)+max(ir,0.)*F*.85*(.55+.45*smoothstep(-1.,.8,p.y))+vec3(.55,.85,1.)*pow(1.-z,7.)*.55;
/* 窗子：左上一扇正的，右下一扇倒的 */vec2 g=n.xy/(1.+.55*z);float w=win(g*mat2(.95,.31,-.31,.95),vec2(-.44,.50),vec2(.105,.080))*.85+win(g*mat2(.95,-.31,.31,.95),vec2(.50,-.55),vec2(.055,.040))*.30;c+=vec3(.92,.98,1.)*w+vec3(.9,.97,1.)*pow(max(0.,1.-length(g-vec2(-.30,.66))*9.),2.)*.8;
float rim=step(.001,uPop)*smoothstep(.030,.0,abs(ho-uPop-.012));c+=vec3(.9,.98,1.)*rim*1.2;float k=uK*op*smoothstep(1.+aa,1.-aa,r);o=vec4(mix(bg.rgb,c,k),bg.a+(1.-bg.a)*k*.2);}`;
const PK = brew('bubble', FULL, FS);
/** at 屏幕上哪儿（台上坐标）、half 半宽半高、pop 破口多大（0 没破）、po 从哪儿破 */
export function bubble(b: Scene, o: { at: [number, number]; half: [number, number]; k: number; wob: number; pop?: number; po?: [number, number] }) {
  const S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t }; if (o.k <= 0.01) return;
  b.over.push((lab: Lab, k: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); const C = X.copy(H); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); const p = P.use(); lab.noiseTo(p); lab.bind(p, 'uH', 1, C.tex); p.v2('uS', H.w, H.h).v2('uC', (S.cx + o.at[0] * S.R) * k, (S.h - S.cy + o.at[1] * S.R) * k).v2('uZ', o.half[0] * S.R * k, o.half[1] * S.R * k).f('uT', S.t % 100).f('uK', o.k).f('uPop', o.pop || 0).f('uW', o.wob).v2('uPo', ...(o.po || [0.2, 0.3])); gl.bindVertexArray(X.quad); lab.square(); gl.enable(gl.BLEND); });
}
