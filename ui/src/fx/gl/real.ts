// 实打实的东西怎么画：一团团真的火和烟（一帧帧算好的流体）、雕好的立体件（金属、石头、冰、叶子、花、羽毛）、会折射的水。
// 都是一批一批画的：外面排好每一件在哪儿、多大、怎么转、什么料，这里一次画完。
import type { V3 } from '../../scene/gl';
import type { Blade } from './flora';
import { CARVE, pieceAt, reel, type Piece, type Reel } from './art';

export type Q4 = [number, number, number, number];
/** 一团火 / 烟 / 水花 */
export type Puff = { at: V3; /** 半高 */ size: number; rot?: number; /** 放到第几帧（可以带小数） */ f: number; k?: number; seed?: number; /** 火多旺、烟多浓 */ heat?: number; smoke?: number; flip?: boolean; /** 压扁拉宽 */ wide?: number; c?: V3 };
export const PUFF_N = 16;
export function packPuffs(id: Reel, L: Puff[]) {
  const d = new Float32Array(L.length * PUFF_N), s = reel(id), ar = s.w / s.h;
  L.forEach((p, i) => d.set([p.at[0], p.at[1], p.at[2], p.rot || 0, p.size * (p.f < 0 ? 1 : ar) * (p.wide ?? 1), p.size, p.f, p.k ?? 1, p.seed ?? i * 0.37, p.heat ?? 1, p.smoke ?? 1, p.flip ? -1 : 1, ...(p.c || [1, 1, 1]), id === 'blaze' ? (p.wide ?? 1) : 0], i * PUFF_N));
  return d;
}
const NOISE = `float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec2 n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).rg;}
`;
export const PUFF_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;layout(location=4) in vec4 e;uniform vec2 uO,uS;uniform float uR,uCam;out vec2 q;flat out vec4 vc,vd,ve;
void main(){vec2 p=a*c.xy;float s=sin(b.w),k=cos(b.w);p=vec2(p.x*k-p.y*s,p.x*s+p.y*k);vec3 P=vec3(b.xy+p,b.z);float z=uCam/max(uCam-P.z,.15);q=vec2(a.x*d.w*.5+.5,.5-a.y*.5);vc=c;vd=d;ve=e;gl_Position=vec4((uO+P.xy*z*uR)/uS*2.-1.,0.,1.);}`;
/** uG：几列、几行、几帧、最烫有多烫。uWet：画进水里（只记这儿的水有多厚） */
export const PUFF_FS = `in vec2 q;flat in vec4 vc,vd,ve;uniform sampler2D uAr,uN;uniform vec4 uG;uniform vec3 cA,cB,cW,uSm,uLc;uniform float uK,uT,uWet;uniform int uLoop;out vec4 o;
${NOISE}vec4 cell(float f,vec2 u){f=uLoop==1?mod(f,uG.z):clamp(f,0.,uG.z-1.);vec2 c=vec2(mod(f,uG.x),floor(f/uG.x+1e-3));return texture(uAr,(c+clamp(u,.006,.994))/uG.xy);}
void main(){float k=vc.w*uK;
if(vc.z<-.5){vec2 z=q*2.-1.;float r=dot(z,z);if(r>1.)discard;float h=sqrt(1.-r);if(uWet>0.)o=vec4(h*min(1.,vc.y*9.)*k,0.,0.,0.);else o=vec4(cA*h*k,h*k);return;}
vec2 u=q+(n2(q*4.5+vd.x*9.+vec2(0.,uT*.35))-.5)*.05;float fe=1.;if(ve.w>0.){/* 一长条：横着一直铺，火舌一处高一处低，两头慢慢没了 */float a=q.x*ve.w;u.x=fract(a+vd.x*.317+(u.x-q.x));u.y=1.-(1.-u.y)/(.72+.62*n1(vec2(a*1.6+vd.x*5.,uT*.25)));fe=smoothstep(0.,.10,q.x)*smoothstep(1.,.90,q.x)*smoothstep(0.,.06+.10*n1(vec2(a*7.+vd.x*3.,uT*.7)),1.-q.y-.03);}if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;float f0=floor(vc.z);vec4 s=mix(cell(f0,u),cell(f0+1.,u),vc.z-f0);s.rg*=fe;
/* 放得很大也得有火丝：竖着拉长的细纹往上窜，火苗边上一丝丝烧散 */if(ve.w>0.){vec2 g=vec2(q.x*ve.w*2.2,q.y);float w=n1(g*vec2(5.,3.)+vec2(vd.x*4.,uT*1.3)),r1=1.-abs(n1(g*vec2(15.,5.)+vec2(w*2.6+vd.x*7.,uT*2.6))-.5)*2.,r2=1.-abs(n1(g*vec2(34.,11.)+vec2(w*4.+vd.x*2.,uT*4.4))-.5)*2.,d=r1*r1*.62+r2*r2*.38;s.r=max(0.,s.r-(.30-.34*d)*(1.-s.r*.75))*mix(.80,1.16,d);s.g=max(0.,s.g-(.16-.18*d));}
if(uWet>0.){float h=pow(s.r,1.333)*1.3;if(h<.01)discard;o=vec4(h*k*uWet,0.,0.,0.);return;}
float n=n1(q*8.+vd.x*17.)*.6+n1(q*19.+vd.x*5.+uT*.2)*.4;/* 火团里头一道道翻卷的褶子：褶子缝里亮，鼓起来的地方结了一层暗壳 */float bl=abs(n1(q*6.5+vd.x*7.+(n-.5)*1.4)-.5)*2.,b2=abs(n1(q*14.+vd.x*3.+(n-.5)*1.1)-.5)*2.,cr=uLoop==1?1.:mix(.42,1.75,sq(1.-bl)*.62+sq(1.-b2)*.38);float E=s.r*s.r*uG.w*vd.y*(.62+.76*n)*cr,A=clamp(s.g*(.62+.7*n),0.,1.)*vd.z;float L=s.b;
/* 从暗红、橙一路烧到黄白 */vec3 e=(cA*min(E,1.4)*.85+cB*E*E*.42+cW*E*E*E*.085)*ve.rgb;
/* 烟自己是深色的，靠外头的光和里头的火照亮 */vec3 m=uSm*(.10+1.25*L*L)*uLc+cA*.05;
o=vec4((e+m*A)*k,A*k*min(1.,vd.z));}`;

/* ---------- 立体件 ---------- */
export const MAT = { steel: 0, skin: 1, rock: 2, leaf: 3, petal: 4, feather: 5, ice: 6, mixed: 7, xray: 8, /** 宽羽：圆头、羽轴清楚、边上有几处开叉。形状是算出来的，不用贴图 */ quill: 9 } as const;
export type Solid = { id: Piece; at: V3; /** 半高 */ size: number; /** 先绕 z 转、再左右摆、再前后仰 */ rot?: V3; /** 直接给朝向，就不看 rot 了 */ q?: Q4; /** 羽毛从根到尖换一种颜色；p 是从多高开始换（0 是根，1 是尖） */ tip?: V3; mat: keyof typeof MAT; c?: V3; k?: number; /** 虚成什么样（离焦） */ blur?: number; /** 各种料自己的一个数：钢有多亮、叶子透多少光…… */ p?: number; seed?: number; /** 烧红 / 发光几成 */ hot?: number; /** 散掉几成 */ dis?: number; /** 从底下数，露出来几成；负数是从尖上数（正从缝里往外钻） */ out?: number; flip?: boolean; /** 叶子、羽毛：指定哪一种、往下弯多少、对折多少（见 flora.ts） */ blade?: Blade; bend?: number; fold?: number; trim?: number };
export const SOLID_N = 24;
export const quat = (rx: number, ry: number, rz: number): Q4 => { const a = Math.cos(rx / 2), b = Math.sin(rx / 2), c = Math.cos(ry / 2), d = Math.sin(ry / 2), e = Math.cos(rz / 2), f = Math.sin(rz / 2); return [b * c * e + a * d * f, a * d * e - b * c * f, a * c * f + b * d * e, a * c * e - b * d * f]; };
export function packSolids(L: Solid[]) {
  const d = new Float32Array(L.length * SOLID_N);
  L.forEach((s, i) => { const [x, y, w0, h] = pieceAt(s.id), w = s.mat === 'quill' ? h * 0.30 : w0, r = s.rot || [0, 0, 0]; d.set([...s.at, s.size, ...(s.q || quat(r[0], r[1], r[2])), x, y, s.flip ? -w : w, h, ...(s.c || [1, 1, 1]), s.k ?? 1, MAT[s.mat], s.p ?? 0.5, s.blur ?? 0, s.seed ?? i * 0.61, s.hot ?? 0, s.dis ?? 0, s.out ?? 2, s.tip ? 1 + 65536 * Math.min(255, Math.round(s.tip[0] * 127)) + 256 * Math.min(255, Math.round(s.tip[1] * 127)) + Math.min(255, Math.round(s.tip[2] * 127)) : 0], i * SOLID_N); });
  return d;
}
export const SOLID_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec4 r;layout(location=3) in vec4 t;layout(location=4) in vec4 c;layout(location=5) in vec4 d;layout(location=6) in vec4 e;uniform vec2 uO,uS;uniform float uR,uCam;uniform vec3 uSh;out vec2 q,tc;out vec3 wp;flat out vec4 vr,vc,vd,ve;flat out float vf;
vec3 ro(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){float w=abs(t.z);vec3 P=ro(r,vec3(a.x*w/t.w,a.y,0.)*b.w)+b.xyz;P.xy+=uSh.xy*step(.001,uSh.z);wp=P;float z=uCam/max(uCam-P.z,.12);q=vec2(a.x*.5+.5,.5-a.y*.5);vf=sign(t.z);tc=vec2(t.x+(vf>0.?q.x:1.-q.x)*w,t.y+q.y*t.w)/vec2(${CARVE[0]}.,${CARVE[1]}.);vr=r;vc=c;vd=d;ve=e;gl_Position=vec4((uO+P.xy*z*uR)/uS*2.-1.,0.,1.);}`;
/** 照在金属和冰上的那间屋子：一条大灯、一条侧光、一线地平线，其余都是暗的。金属好不好看全看它 */
export const ENV = `vec3 env(vec3 r,float s,vec3 key,vec3 rim){float a=cos(s),b=sin(s);r.xz=mat2(a,b,-b,a)*r.xz;float y=r.y*.5+.5;vec3 c=mix(vec3(.018,.02,.028),vec3(.17,.185,.22),y*y);c+=key*1.9*exp(-sq((r.x*.8+r.y*.35-.55)*6.2));c+=rim*1.25*exp(-sq((r.x+.62)*9.));c+=(key*.35+rim*.35)*exp(-sq((r.y-.10)*13.));c+=key*.95*exp(-sq((r.y+r.x*.2-.82)*7.5));return c;}
`;
export const SOLID_FS = `in vec2 q,tc;in vec3 wp;flat in vec4 vr,vc,vd,ve;flat in float vf;uniform sampler2D uC,uD,uN,uPg;uniform vec3 uL,uKy,uRm,uSh,cA,cW;uniform vec2 uS;uniform float uK,uT,uSpin,uPk,uDy;out vec4 o;
${NOISE}${ENV}vec3 ro(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 inv(vec3 p){p=clamp(p,0.,.97);vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
/* 宽羽的样子：xy 是朝向，z 是暗缝，w 是有没有；h 是羽丝的明暗 */
vec4 quill(vec2 q,float sd,float aa,out float h){float y=1.-q.y,x=(q.x*2.-1.)*1.06-.11*sin(y*2.4+sd*3.)*y,s=x<0.?-1.:1.,cut=n1(vec2(y*7.5+sd*3.7,s*2.+sd)),w=mix(.15,.94,pow(smoothstep(-.06,.60,y),.8))*sqrt(max(0.,1.-sq(max(0.,(y-.70)/.292))));
w-=.20*smoothstep(.66,.80,cut)*smoothstep(.45,.75,y)*w;float d=w-abs(x),k=abs(x)/max(w,.05),b=n1(vec2(abs(x)*5.-y*34.,abs(x)*16.+y*5.+sd*9.)),f=n1(vec2(abs(x)*7.-y*90.,sd*5.+s)),rib=exp(-sq(x/(.030+.030*(1.-y))));
h=.60+.24*b+.10*f+.22*rib;vec2 g=vec2(s*(.16+.42*k*k)-s*.35*exp(-sq((abs(x)-.09)/.06)),.10*(b-.5)-.25*sq(max(0.,(y-.6)/.4)));return vec4(g*.5+.5,mix(.62,1.,smoothstep(.0,.30,y))*(1.-.30*exp(-sq((abs(x)-.075)/.045))*(1.-y*.5)),smoothstep(0.,aa,d)*step(q.y,1.));}
void main(){bool ql=vd.x>8.5;float qh=0.,qa=max(fwidth(q.x)*3.,exp2(vd.z)*.010);vec4 t=ql?quill(q,vd.w,uSh.z>.001?.34:qa,qh):texture(uC,tc,vd.z);float a=t.a;if(uSh.z>.001){if(!ql)a=textureLod(uC,tc,2.6).a;o=vec4(0.,0.,0.,a*uSh.z*vc.a*uK*(1.-ve.y));return;}if(a<.02||(ve.z<0.?q.y>-ve.z:1.-q.y>ve.z))discard;
float sd=vd.w,bn=0.;if(ve.y>0.){float n=n1(q*vec2(9.,13.)+sd*7.)*.65+n1(q*27.+sd)*.35,th=ve.y*1.25-.12;if(n<th)discard;bn=smoothstep(th+.14,th,n);}
float x=ql?qh:texture(uD,tc,vd.z).r;vec2 g=(t.rg*2.-1.)*vec2(vf,1.);vec3 N=ro(vr,vec3(g,sqrt(max(.02,1.-dot(g,g)))));if(N.z<0.)N=-N;vec3 V=normalize(vec3(0.,0.,3.2)-wp),L=normalize(uL-wp),H=normalize(L+V),R=reflect(-V,N);float ao=t.b,df=dot(N,L),sp=max(dot(N,H),0.),fr=pow(1.-max(dot(N,V),0.),3.);vec3 T=vc.rgb,c=vec3(0.);int m=int(vd.x+.5);float al=a;
if(m==0){float br=.88+.24*n1(vec2(q.x*160.,q.y*5.)+sd*9.);c=env(R,uSpin+sd*.3,uKy,uRm)*T*(.55+vd.y*1.3)*br*mix(.35,1.,ao)+uKy*pow(sp,90.)*2.4+uRm*fr*.55;}
else if(m==1){/* 皮肤：压暗，只让边上那圈光把形体勾出来 */float w=clamp(df*.75+.25,0.,1.);c=T*(w*w*vd.y*uKy+.035)*mix(.4,1.,ao)+vec3(.5,.1,.05)*T*clamp(.35-abs(df),0.,.35)*vd.y+uRm*pow(fr,.75)*1.5*ao+uKy*pow(sp,24.)*.16*vd.y;}
else if(m==2){float n=n1(q*30.+sd*11.)*.5+n1(q*70.)*.5;c=T*(.07+1.15*max(df,0.)*uKy)*mix(.22,1.,ao)*(.72+.56*n)+uRm*fr*.55*ao;}
else if(m==3){/* 叶子：正面有蜡光，背着光的时候透亮 */vec3 b=T*mix(.38,1.4,x)*mix(vec3(1.),vec3(1.25,1.1,.55),smoothstep(.62,1.,x)*.6);c=b*(.10+.80*max(df,0.)*uKy)*mix(.5,1.,ao)+b*vec3(1.05,1.15,.35)*max(-dot(N,normalize(L*vec3(1.,1.,-1.))),0.)*vd.y*1.2*uKy+uKy*pow(sp,26.)*.42+uRm*fr*.35;}
else if(m==4){vec3 b=x<.12?vec3(1.,.62,.12)*1.1:mix(T*T*.75,mix(T,vec3(1.),.35),smoothstep(.35,.95,x));c=b*(.16+.85*max(df,0.)*uKy)*mix(.3,1.,ao)+b*max(-df+.35,0.)*.35*vd.y+uKy*pow(sp,18.)*.12+uRm*fr*.4;}
else if(m==5||m==9){/* 羽毛：根上一个色，往尖上慢慢换成另一个色；换了色的那截带一点绸子似的光 */float y=1.-q.y,g2=0.;if(ve.w>.5){float w=ve.w-1.,r8=floor(w/65536.),g8=floor((w-r8*65536.)/256.);g2=smoothstep(vd.y,vd.y+.36,y+(n1(q*vec2(7.,3.)+sd*5.)-.5)*.10);T=mix(T,vec3(r8,g8,w-r8*65536.-g8*256.)/127.,g2);if(ql)T*=mix(vec3(1.),vec3(.93,.80,.62),g2*smoothstep(.76,1.02,y));}vec3 b=T*mix(.45,1.15,x);c=b*(ql?.40+.72*max(df*.5+.5,0.)*uKy:.18+.85*max(df*.6+.4,0.)*uKy)*ao+b*fr*.5*uRm+uKy*pow(sp,12.)*(.05+.13*max(T.r,max(T.g,T.b)));c+=T*uKy*pow(sp,5.)*.4*g2;}
else if(m==6){/* 冰：背后的画面被掰弯、里头有裂纹和气泡、棱上一线亮 */vec2 s=vec2(gl_FragCoord.x,uS.y-gl_FragCoord.y)/uS;float ck=pow(abs(n1(q*vec2(5.,11.)+N.xy*3.+sd*7.)-.5)*2.,.5),cr=smoothstep(.16,.02,ck),dep=clamp(x*1.3,0.,1.);vec3 bk=uPk>0.?inv(textureLod(uPg,s+N.xy*vec2(-.10,.055)*(.4+dep),.6).rgb)*uPk:vec3(0.);vec3 e=env(R,uSpin+sd,uKy,uRm),e2=env(normalize(N*vec3(-1.,1.,.4)),uSpin*1.7+sd*2.,uKy,uRm);
c=bk*mix(vec3(1.),vec3(.55,.82,.98),.35+.5*dep)*1.15+T*(.05+.20*dep)+e*(.18+.9*fr)+e2*.22*T+vec3(.7,.9,1.)*cr*.22*dep+uKy*pow(sp,70.)*2.6;c+=T*pow(1.-ao,1.)*.2;al=a*(uPk>0.?.96:clamp(.30+.45*dep+fr*.5+lumi(e)*.5,0.,.95));}
else if(m==7){int i=int(x*4.+.5);vec3 e=env(R,uSpin+sd*.3,uKy,uRm);if(i<=1)c=e*vec3(.30,.27,.36)*mix(.4,1.,ao)+vec3(.012,.010,.020)+uKy*pow(sp,60.)*.8;else if(i==2)c=e*vec3(1.35,.92,.38)*mix(.35,1.,ao)+vec3(.10,.055,.012)+uKy*vec3(1.,.8,.45)*pow(sp,60.)*1.8;else if(i==3)c=e*vec3(.45,.18,.9)+T*(.35+1.4*vd.y);else c=e*vec3(1.4,1.1,.62)+vec3(1.,.72,.3)*(.12+.5*fr)+uKy*pow(sp,40.)*2.2;c+=uRm*fr*.5;}
else{/* 透视：皮肉底下的金属骨头，自己带一点光 */vec3 e=env(R,uSpin,uKy,uRm);c=(e*.9+cA*(.10+1.7*pow(1.-max(dot(N,V),0.),2.)))*mix(.4,1.,ao);al=a*.85;}
if(ve.x>0.){float h=ve.x;c=mix(c,vec3(2.6,.62,.10)*h*(.5+h)+vec3(1.2,1.,.7)*pow(h,4.)*2.5,min(1.,h*.9));}
if(uDy>.5&&m!=6)c*=1.12;c+=mix(cA,cW,bn)*bn*4.;o=vec4(c*al,al)*vc.a*uK;}`.replace('void main(){', 'float lumi(vec3 c){return dot(c,vec3(.32,.5,.18));}\nvoid main(){');

/* ---------- 水 ---------- */
/** 一股水流（顶点用带子那一套）：只记厚度。k.x 浓淡 k.y 半宽 */
export const FLOWW_FS = `in vec2 v;in vec2 k;uniform sampler2D uN;uniform float uT,uK,uLen,uSd;out vec4 o;
${NOISE}void main(){float y=v.y,u=v.x*uLen;float n=n1(vec2(u*2.4-uT*3.1,y*1.3+uSd*9.))*.6+n1(vec2(u*6.-uT*5.2,y*3.1+uSd*4.))*.4,m=n1(vec2(u*1.1-uT*1.9,uSd*31.));float e=1.-abs(y);e=smoothstep(0.,.55,e-(1.-n)*(.42+.35*v.x));float h=e*sqrt(max(0.,1.-y*y*.8))*(.45+.95*n)*(.65+.7*m);float f=smoothstep(.62,.95,n)*e*smoothstep(.15,.7,abs(y));o=vec4(h*k.x*uK*min(1.,k.y*7.),f*k.x*uK*.5,0.,0.);}`;
/** 把水合进画面：水面朝哪边歪，背后的东西就往哪边偏。uSea：水面离底多高（像素）、多歪、浪多大、多浑；uPk 有没有底下那一页 */
export const AQUA_FS = `in vec2 uv;uniform sampler2D uH,uWt,uPg,uN,uGn;uniform vec2 uS;uniform vec4 uSea;uniform vec3 cA,cB,cW,uL;uniform float uT,uPk,uAmb,uGk;out vec4 o;
${NOISE}${ENV}vec3 inv(vec3 p){p=clamp(p,0.,.97);vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
float surf(float x){float X=x*uS.x/uS.y*9.;return uSea.x+uSea.y*(x-.5)+(sin(X*1.1+uT*2.1)*.5+sin(X*2.3-uT*3.1)*.28+sin(X*.6+uT*1.2)*.8+sin(X*4.7+uT*4.4)*.12)*uSea.z;}
float wav(vec2 p){return n1(p*1.6+vec2(uT*.32,-uT*.21))*.55+n1(p*3.7+vec2(-uT*.41,uT*.37))*.3+n1(p*8.3+vec2(uT*.7,uT*.5))*.15;}
float caus(vec2 p){if(uGk<.5)return pow(1.-abs(wav(p*1.3)-.5)*2.,6.)*.6;vec2 a=fract(p*.55+vec2(uT*.031,uT*.023)),b=fract(p*.61+vec2(-uT*.027,uT*.034)+.37);vec2 k=vec2(256.,256.)/vec2(680.,288.),z=vec2(292.,0.)/vec2(680.,288.);float c=min(texture(uGn,z+(a*.996+.002)*k).r,texture(uGn,z+(b*.996+.002)*k).r);return c*c*2.6;}
void main(){vec2 px=1.2/vec2(textureSize(uWt,0));vec4 w=texture(uWt,uv);vec2 asp=vec2(uS.x/uS.y,1.);float h=w.r;vec2 g=vec2(texture(uWt,uv+vec2(px.x,0.)).r-texture(uWt,uv-vec2(px.x,0.)).r,texture(uWt,uv+vec2(0.,px.y)).r-texture(uWt,uv-vec2(0.,px.y)).r);
float y=uv.y*uS.y,s0=surf(uv.x),dp=s0-y,sea=uSea.x>.5?smoothstep(-1.2,1.2,dp):0.;vec2 q=uv*asp*4.;
if(h<.012&&w.g<.01&&sea<.004){o=texture(uH,uv);return;}
float cv=smoothstep(.02,.16,h);vec2 sg=vec2(0.);if(sea>0.){float e=.16;vec2 z=q*.42;float a=wav(z);sg=vec2(wav(z+vec2(e,0.))-a,wav(z+vec2(0.,e))-a)/e;sg*=sea*(1.+uSea.w)*.20;}
vec3 N=normalize(vec3(-g*2.6-sg*1.6,1.));vec2 rf=N.xy*(.035+.055*min(h,1.4))*cv+sg*.055;vec2 u=uv-rf/asp;u.y-=sea*.004*sin(uv.x*30.+uT*3.);
vec4 H=texture(uH,u);H.r=texture(uH,u-rf*.12).r;H.b=texture(uH,u+rf*.12).b;vec3 pg=vec3(0.);float al=1.;if(uPk>0.){pg=vec3(texture(uPg,u-rf*.10).r,texture(uPg,u).g,texture(uPg,u+rf*.10).b)*uAmb;pg=inv(pg);}
/* 越厚越蓝：红先被吃掉 */float dph=sea*(.35+1.5*clamp(dp/uS.y,0.,1.))*(.6+uSea.w)+h*.85;vec3 ab=exp(-dph*mix(vec3(1.5,.55,.26),vec3(1.)-cA*.75,.35)*1.5);vec3 sc=mix(cB*.30,cA*.42,.5)*(1.-exp(-dph*.9))*(.55+.45*uv.y);
float cs=sea>0.?caus(q*.5+sg*1.6)*sea*exp(-max(dp,0.)/uS.y*1.3):0.;vec3 bg=pg*(1.+cs*2.6)+mix(cA,cW,.45)*cs*.16;vec3 c=(H.rgb+bg*(1.-clamp(H.a,0.,1.)))*ab+sc;
vec3 V=vec3(0.,0.,1.),R=reflect(-V,N);float fr=.02+.98*pow(1.-max(N.z,0.),3.2);vec3 e=env(R,.0,cW,mix(cA,cW,.45));vec3 L=normalize(uL),Hv=normalize(L+V);c+=e*fr*1.25*cv+cW*pow(max(dot(N,Hv),0.),70.)*2.2*cv;
/* 水团的边上一圈暗、里头一弯亮，才像一滴有厚度的水 */c*=1.-.34*cv*smoothstep(.10,.55,length(g))*(1.-smoothstep(.5,1.6,length(g)));c+=mix(cA,cW,.7)*cv*max(0.,dot(N.xy,-L.xy))*.42;
/* 水面那道亮边 */if(sea>0.){c+=mix(cA,cW,.7)*(exp(-sq((dp-2.)/1.7))*1.6+exp(-max(dp,0.)/9.)*.32)*step(-1.5,dp);c*=1.-.4*exp(-sq((dp-9.)/5.));}
/* 泡沫 */float fm=clamp(w.g*1.3,0.,1.);fm*=.35+.95*n1(uv*asp*90.+uT*.6);c=mix(c,vec3(.95,1.,1.05)*(.55+.6*max(N.y*.5+.5,0.)),clamp(fm,0.,.9));
float k=max(max(cv,sea),clamp(fm,0.,1.));if(uPk<=0.){float m=max(c.r,max(c.g,c.b));al=clamp(.26*cv+.30*sea+m*.5,0.,.96);c+=H.rgb*(1.-al)*0.;vec4 z=texture(uH,uv);o=mix(z,vec4(c,max(al,z.a)),k);return;}
o=mix(texture(uH,uv),vec4(c,1.),k);}`;
