// 真的一大片水：甩起来的水弧、砸出来的水冠、扑过来的浪。都是一整块有厚薄的实体，一条视线一条视线地走进去——薄的地方透亮发青，厚的地方沉下去发蓝，边上撕成指头，泡沫像蕾丝一样浮在面上
import { brew, graded, thrift } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
import { depthTo } from './air';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uN,uH,uEv;uniform vec2 uS,uO;uniform float uR,uCam,uT;uniform mat3 uM;uniform vec3 uE,uKy,uL;uniform vec4 uA[3],uB[3],uC[3],uW,uX,uK,uK2;out vec4 o;DEPTH
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float n3(vec3 p){float z=floor(p.z),f=fract(p.z);f=f*f*(3.-2.*f);return mix(n1(p.xy+z*vec2(37.,17.)),n1(p.xy+(z+1.)*vec2(37.,17.)),f);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
vec3 st(vec3 r,float l){r=normalize(r);return (exp2(textureLod(uEv,vec2(atan(r.x,r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb*8.4959)-1.)/15.;}
vec3 sky(vec3 d,float l){/* 上头天光，背后一片亮 */float up=clamp(d.z*.5+.5,0.,1.);vec3 c=mix(vec3(.015,.075,.13),vec3(.20,.42,.58),up*up);c+=vec3(.75,.95,1.05)*1.5*smoothstep(.80,.99,dot(d,normalize(vec3(-.35,.62,.70))));c+=vec3(.5,.8,1.)*.8*smoothstep(.90,.995,dot(d,normalize(vec3(.75,-.15,.65))));return c+st(vec3(d.x,d.z,-d.y),l)*vec3(.35,.45,.52);}
float FO;/* 这一点有多少泡沫 */
/* 甩出来的水弧：里头一条粗的水绳，外头带着一片越甩越薄、边上撕成指头的水帘 */
float arc(vec3 p,vec4 A,vec4 B,vec4 C_){float age=C_.x,hd=C_.y,tl=C_.z,sd=C_.w;vec2 q0=(p.xy-A.xy)/A.zw;float md=(B.x+B.y)*.5,a=atan(q0.y,q0.x)-md;a=md+a-6.2831853*floor(a/6.2831853+.5);float u=clamp((a-B.x)/(B.y-B.x),tl,hd);
float an=mix(B.x,B.y,u);vec2 er0=vec2(cos(an),sin(an));vec3 c=vec3(A.xy+er0*A.zw,B.z+B.w*sin(u*3.02));float tau=max(0.,age-u*.15);vec2 er=normalize(er0*A.zw);vec3 tn=normalize(vec3(-sin(an)*A.z,cos(an)*A.w,B.w*3.02*cos(u*3.02)/(B.y-B.x)));
{float fr=length(p-c-vec3(er*.30*tau,-1.5*tau*tau))-.78;if(fr>.10)return fr;}
float lift=(sd<5.?1.40:.60)+.22*sin(u*5.+sd);vec3 wx=normalize(vec3(er*cos(lift),sin(lift)));wx=normalize(wx-tn*dot(wx,tn));vec3 hx=cross(tn,wx);
c.z-=1.5*tau*tau;c.xy+=er*.30*tau;c+=(vec3(n1(vec2(u*5.+sd,age*1.7)),n1(vec2(u*4.+sd+9.,age*1.5)),n1(vec2(u*6.+sd+4.,age*1.9)))-.5)*.16*min(1.,tau*5.);
vec3 q=p-c;float w=dot(q,wx),h=dot(q,hx),t=dot(q,tn);float ends=smoothstep(hd+.001,hd-.05,u)*smoothstep(tl-.001,tl+.14,u);ends=min(1.,ends+.25);
float W=(.06+.46*(1.-exp(-5.*tau)))*ends,ra=n1(vec2(u*24.+sd*3.,age*2.+sd))*.6+n1(vec2(u*61.+sd,age*3.))*.4;float We=W*(.30+1.20*ra*ra*ra+.40*n1(vec2(u*6.,sd)));
h+=.10*(n1(vec2(u*7.+sd,w*3.+age))-.5)*smoothstep(0.,.25,w)+.045*(n1(vec2(u*19.,w*9.-age*3.+sd))-.5);
float f=clamp(w/max(We,.01),0.,1.),th=(.060*exp(-2.6*tau)+.016)*(1.-.72*f)*ends;float ho=n1(vec2(u*13.+sd*2.,w*8.-age*2.5))*.6+n1(vec2(u*31.+sd,w*17.-age*3.))*.4;th-=.16*smoothstep(.56,.66,ho)*smoothstep(.14,.60,tau)*(.3+f);
float rr=(.074*exp(-1.6*tau)+.012)*ends*(.65+.8*n1(vec2(u*11.+sd,age*2.5)));float rope=length(vec2(w,h))-rr;vec2 e=vec2(abs(h)-th,max(-w,w-We));float sh=length(max(e,0.))+min(max(e.x,e.y),0.);float bead=length(vec2(w-We,h))-(.010+.034*ra*ra)*ends;float d=smin(smin(sh,rope,.05),bead,.028);d=length(vec2(max(d,0.),t))+min(d,0.);
{/* 边上拖出去的两三股细水 */for(int j=0;j<3;j++){float fj=float(j),r0=(.030-.007*fj)*exp(-1.4*tau)*ends*(.35+1.3*n1(vec2(u*(9.+5.*fj)+sd*2.+fj*7.,age*2.)));vec2 o=vec2((.10+.17*fj)*(1.-exp(-6.*tau))+.10*(n1(vec2(u*(5.+fj)+fj*3.,age+sd))-.3),.16*(n1(vec2(u*(4.+2.*fj)+fj*11.+sd,age*1.6))-.5));d=smin(d,length(vec2(length(vec2(w,h)-o),t))-r0,.045);}}FO=max(FO,smoothstep(.60,1.,f)*.42+smoothstep(.10,.6,tau)*.42);return d;}
/* 水冠 */
float crown(vec3 p){vec2 q=p.xy-uK.xy;float t=uK.z,r=length(q);{float fr=max(r-.98*uK2.x,p.z-1.05*uK2.x);if(fr>.10)return fr;}float a=atan(q.y,q.x);vec2 cs=q/max(r,1e-4);/* 过了最高点就整个往水里沉，不把它压扁 */float th0=min(t,.40),H=max(0.,2.45*th0-3.10*th0*th0)*uK2.x,dn=max(t-.40,0.),z=p.z+3.4*dn*dn*uK2.x+.25*dn,R=(.13+.42*(1.-exp(-3.6*t)))*uK2.x,l0=n1(cs*3.4+7.),l1=n1(cs*7.+3.),l=pow(l0*.55+l1*.55,1.5);float top=H*(.46+.95*l),f=clamp(z/max(top,.02),0.,1.);
float rs=R*(.74+.20*f+.42*f*f*(.6+.8*l0))+.022*(n1(vec2(l1*3.+p.z*5.,t*3.))-.5)+.05*(l0-.5);float th=(.050*(1.-f)+.011)*(.7+.6*n1(cs*6.+p.z*7.));th*=1.-.45*smoothstep(.4,.8,t);
vec2 e=vec2(abs(r-rs)-th,max(z-top,-p.z-.06));float d=length(max(e,0.))+min(max(e.x,e.y),0.);float bd=length(vec2(r-rs,z-top))-(.012+.040*l*l);d=smin(d,bd,.035);FO=max(FO,smoothstep(.7,1.,f)*.6);return d;}
/* 浪：后头一座水山，前头卷出一道月牙，月牙尖撕碎 */
float LIP;
float wall(vec3 p){float t=uX.x,x=p.x,big=.80+.34*n1(vec2(x*1.1+3.,t*.35))+.08*sin(x*2.3+1.),H=max(1.42*uW.x*big,.02),root=uW.y+.20*sin(x*1.3+.6)+.32*(n1(vec2(x*1.4,2.))-.5);float u=(p.y-root)/H,v=p.z/H;
{float A0=max(v-1.05*exp(-pow(max(u-.05,0.)/1.15,2.)),-(u+.16)),C0=length(vec2(u,v)-vec2(-.10,.50))-.55,f0=min(A0,C0)*H*.85-.16;if(f0>.10)return f0;}
float an=atan(v-.46,-(u+.26)),tip=smoothstep(1.55,.35,an)*smoothstep(.34,.62,v),fg=n1(vec2(x*7.+n1(vec2(x*3.,t))*1.5,t*.6+an*.8))*.62+n1(vec2(x*19.+an*1.2,t*1.1))*.38;
float cu=.55+.45*uW.x;vec2 co=vec2(-.10,.50),ci=vec2(-.10-.20*cu,.50-.055);float ro=.52,ri=.455+.11*tip*(fg-.36)*1.6;
float A=max(v-1.015*exp(-pow(max(u+.02,0.)/1.15,2.)),-(u+.12)),Co=length(vec2(u,v)-co)-ro,Ci=length((vec2(u,v)-ci)*vec2(.96,1.))-ri;float d=smax(smin(A,Co,.10),-Ci,.035);
/* 水面自己的筋：顺着往上卷的方向拉长 */float s1=n1(vec2(x*4.2+an*.6,an*2.1-t*1.6)),s2=n1(vec2(x*11.+an*1.3,an*3.7-t*2.4)),s3=n3(p*vec3(2.1,2.1,2.4)+vec3(0.,t*.7,-t*.9));d-=.060*(s1-.5)+.026*(s2-.5)+.085*(s3-.5);
d+=uW.w*(.10+.85*smoothstep(.30,.62,n3(p*3.1+vec3(0.,0.,t))*.7+n3(p*8.7)*.3));LIP=tip;FO=max(FO,tip*(.35+.75*fg)+.55*smoothstep(.55,.95,v)*smoothstep(-.45,-.05,u)+uW.w*.7);return d*H*.85;}
float bx(vec3 ro,vec3 rd,vec3 c,vec3 h,out float t1){vec3 m=1./rd,n=m*(ro-c),k=abs(m)*h,a=-n-k,b=-n+k;t1=min(min(b.x,b.y),b.z);float t0=max(max(a.x,a.y),a.z);return t0>t1||t1<0.?1e4:max(t0,0.);}
int ON;float map(vec3 p){float d=9.;FO=0.;LIP=0.;for(int i=0;i<3;i++)if(uC[i].x>0.)d=smin(d,arc(p,uA[i],uB[i],uC[i]),.03);if(uK.z>0.)d=min(d,crown(p));if(uW.x>.01)d=min(d,wall(p));return d;}
vec3 bg(vec3 p,vec3 d,float l){float far=d.z<-.05?min(p.z/-d.z,1.7):1.7;vec3 q=uM*(p+d*max(far,.02))+uE;float w=max(uCam-q.z,.05);vec2 s=(uO+q.xy*uCam*uR/w)/uS;vec2 e=smoothstep(vec2(-.03),vec2(.05),s)*smoothstep(vec2(1.03),vec2(.95),s);return mix(sky(d,l+2.),textureLod(uH,clamp(s,0.,1.),0.).rgb,e.x*e.y);}
void main(){vec3 de=vec3((uv*uS-uO)/(uCam*uR),-1.);mat3 Mt=transpose(uM);vec3 ro=Mt*(vec3(0.,0.,uCam)-uE),rd=Mt*de;float zw=W_(uv);if(zw>9.)zw=9.;float t0=1e4,t1=0.,a,b;
for(int i=0;i<3;i++)if(uC[i].x>0.){vec3 c=vec3(uA[i].xy,uB[i].z+uB[i].w*.5-.05);a=bx(ro,rd,c,vec3(abs(uA[i].zw)+.70,uB[i].w*.5+.65),b);if(a<1e3){t0=min(t0,a);t1=max(t1,b);}}
if(uK.z>0.){a=bx(ro,rd,vec3(uK.xy,.45),vec3(1.05,1.05,.62),b);if(a<1e3){t0=min(t0,a);t1=max(t1,b);}}
if(uW.x>.01){a=bx(ro,rd,vec3(0.,uW.y+.55,.85*uW.x),vec3(3.2,2.0,.95*uW.x+.05),b);if(a<1e3){t0=min(t0,a);t1=max(t1,b);}}
t0=max(t0,.10);t1=min(t1,zw);if(t0>=t1)discard;float L=length(rd),px=1.2/(uCam*uR),t=t0+.02*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),d=0.,best=9.,bt=t;bool hit=false;
for(int i=0;i<(LV==0?96:LV==1?72:52);i++){d=map(ro+rd*t);float e=px*t;if(d<e*.35){hit=true;break;}if(d/e<best&&i>2){best=d/e;bt=t;}t+=max(d*(LV==0?.55:.66)/L,e*(LV==0?.45:.8));if(t>t1)break;}
float al=1.;if(!hit){al=smoothstep(1.5,.4,best);if(al<.02)discard;t=bt;}
vec3 p=ro+rd*t,V=rd/L;map(p);float fo=FO,lip=LIP;float e=max(.0035,px*t*.9);vec2 k=vec2(1.,-1.);vec3 n=normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));
vec3 rp=p*vec3(9.,9.,7.)+vec3(0.,uT*1.4,-uT*1.8);n=normalize(n+(vec3(n3(rp),n3(rp+17.),n3(rp+31.))-.5)*.20+(vec3(n3(rp*2.9),n3(rp*2.9+17.),n3(rp*2.9+31.))-.5)*.10);if(dot(n,V)>-.02)n=normalize(n-V*(dot(n,V)+.05));
float c0=-dot(n,V),F=.02+.98*pow(1.-c0,5.);vec3 Ld=normalize(uL);
/* 折进水里，走到另一边：量出这一处有多厚 */vec3 r1=refract(V,n,1./1.33);float s=.012,md=0.;for(int i=0;i<(LV==0?14:LV==1?10:7);i++){float q=map(p-n*.004+r1*s);if(q>0.)break;s+=max(-q*.9,LV==0?.014:.022);if(s>1.6)break;}
vec3 p1=p+r1*s,n1_=normalize(k.xyy*map(p1+k.xyy*.006)+k.yyx*map(p1+k.yyx*.006)+k.yxy*map(p1+k.yxy*.006)+k.xxx*map(p1+k.xxx*.006)),r2=refract(r1,-n1_,1.33);if(dot(r2,r2)<.01)r2=reflect(r1,-n1_);
/* 光从背后穿进来要走多厚 */float sl=0.;{const int SN=LV==0?4:LV==1?3:2;for(int i=1;i<=SN;i++)sl+=max(0.,-map(p-n*.02+Ld*.45/float(SN)*float(i)))*8./float(SN);}
vec3 ab=vec3(4.6,1.05,.60),T=exp(-ab*s),Tl=exp(-ab*sl*1.3);vec3 col=bg(p1,r2,1.)*T*.96;col+=(1.-exp(-s*3.4))*vec3(.020,.150,.215)*(.55+.9*max(dot(n,Ld),0.));col+=vec3(.10,.62,.66)*Tl*(1.-exp(-s*7.))*(.16+.40*pow(max(dot(V,Ld),0.),2.))*uKy;
col=mix(col,sky(reflect(V,n),.5)*.72,min(F,.75));{vec3 h=normalize(Ld-V);col+=uKy*pow(max(dot(n,h),0.),420.)*3.2;vec3 h2=normalize(normalize(vec3(.6,-.5,1.))-V);col+=uKy*vec3(.7,.9,1.)*pow(max(dot(n,h2),0.),160.)*.55;}
/* 泡沫：先是一张撕开的网，浓的地方连成一片，颗粒细 */vec3 fp=p*6.5+(vec3(n3(p*3.),n3(p*3.+9.),n3(p*3.+21.))-.5)*2.2+vec3(0.,uT*.5,-uT*.8);float w1=abs(n3(fp)-.5)*2.,w2=abs(n3(fp*2.3+7.)-.5)*2.,web=1.-min(1.,min(w1*2.6,w2*3.2+.18)),gr=n3(p*46.+vec3(0.,0.,-uT*2.))*.6+n3(p*103.)*.4;float m=smoothstep(.40,.86,fo*(.30+.80*web)+.45*max(fo-.70,0.)+.55*(gr-.5)*min(1.,fo*2.));
vec3 nf=normalize(n+(vec3(n3(p*38.),n3(p*38.+9.),n3(p*38.+21.))-.5)*1.1);float df=max(dot(nf,Ld),0.);float fd=max(dot(nf,normalize(vec3(.25,-.55,.80))),0.);vec3 fc=vec3(.84,.94,1.)*(.16+.60*df*uKy+.62*fd+.30*Tl)*(.62+.60*gr)+vec3(.0,.05,.08);col=mix(col,fc,m*(.80+.15*gr));
o=vec4(max(col,0.)*al,al);}`;
const PK = graded('wave', FULL, FS.replace('DEPTH', depthTo.src));
/** 水是软的，画小一点再放大也看不出来：先画在小张上，再盖回去 */
const LK = brew('lay', FULL, `in vec2 uv;uniform sampler2D uH;out vec4 o;void main(){o=texture(uH,uv);}`), Z = [0.72, 0.6, 0.5];
export type Arc = { /** 椭圆：中心、两个半径 */ c: [number, number, number, number]; /** 从哪个角度扫到哪个角度、离页面多高、中间再高多少 */ a: [number, number, number, number]; /** 甩出去多久了、头扫到几成、尾巴收到几成、种子 */ t: [number, number, number, number] };
export type Flood = { arcs?: Arc[]; crown?: { at: [number, number]; age: number; size: number }; /** 浪：立起来几成、推到哪儿、碎掉几成、自己的钟 */ wall?: { rise: number; near: number; gone: number; t: number }; light?: V3 };
export function flood(b: Scene, f: Flood) {
  const A = (f.arcs || []).slice(0, 3), c = f.crown, w = f.wall; if (!A.length && !c && !(w && w.rise > 0.01)) return; const S = { cam: b.cam, cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t, key: b.key, m: b.eye ? b.eye.m : new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), at: (b.eye ? b.eye.at : [0, 0, 0]) as V3 };
  b.main.push((lab: Lab, k0: number, H0: any) => { const gl = lab.gl, X = lab as any, P = lab.prog(PK()), C = X.copy(H0), z = X.half(Z[thrift.lv], 0.6), H = X.buf('wavelo', Math.max(8, Math.round(H0.w * z)), Math.max(8, Math.round(H0.h * z))), k = (k0 * H.w) / H0.w; X.into(H); gl.disable(gl.BLEND); const u = P.use(), ev = lab.art('studio'); lab.noiseTo(u); lab.bind(u, 'uH', 1, C.tex); lab.bind(u, 'uEv', 2, ev ? ev.tex : X.noise); depthTo(lab, u, H0);
    u.v2('uS', H.w, H.h).v2('uO', S.cx * k, (S.h - S.cy) * k).f('uR', S.R * k).f('uCam', S.cam).f('uT', S.t % 100).v3('uKy', S.key).v3('uL', f.light || [-0.35, 0.80, 0.62]).v3('uE', S.at); u.m3('uM', S.m); for (let i = 0; i < 3; i++) { const q = A[i]; u.v4(`uA[${i}]`, ...((q ? q.c : [0, 0, 1, 1]) as [number, number, number, number])).v4(`uB[${i}]`, ...((q ? q.a : [0, 1, 0, 0]) as [number, number, number, number])).v4(`uC[${i}]`, ...((q ? q.t : [-1, 0, 0, 0]) as [number, number, number, number])); }
    u.v4('uK', c ? c.at[0] : 0, c ? c.at[1] : 0, c ? c.age : -1, 0).v4('uK2', c ? c.size : 1, 0, 0, 0).v4('uW', w ? w.rise : 0, w ? w.near : 0, 0, w ? w.gone : 0).v4('uX', w ? w.t : 0, 0, 0, 0); gl.bindVertexArray(X.quad); lab.square();
    gl.bindFramebuffer(gl.FRAMEBUFFER, H0.fb); gl.viewport(0, 0, H0.w, H0.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lab.bind(lab.prog(LK).use(), 'uH', 1, H.tex); lab.square(); });
}
