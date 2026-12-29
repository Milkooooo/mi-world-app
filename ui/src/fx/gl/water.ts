// 真的水。三样东西：
// · 水面（POOL）：镜头斜着往下看得到的一整面。每个点从镜头射一条线碰到水面，再按菲涅尔分两路：一路弹出去照见天和卡，一路折进水里看见泡着的那半截。
// · 涟漪（RIPPLE）：波动方程，一格一格真的往外传，几圈撞上会叠起来。算法跟 three.js 官方示例 webgl_gpgpu_water 是同一套。
// · 水带、水珠、水冠（LIQ）：粗细不均的立体网格，照得见屋子里的灯，看得见后面被掰弯的东西，不靠发光。
import { TAU } from '../kit';
import { clamp, type V3 } from './scene';

/** 环境的光：按对数存的，解开就是真实亮度。l 是有多糊 */
const SKY = `vec3 dec_(vec3 v){return (exp2(v*8.4959)-1.)/15.;}
vec3 envm(sampler2D s,vec3 r,float l){r=normalize(r);return dec_(textureLod(s,vec2(atan(r.x,-r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb);}
vec3 inv(vec3 p){p=clamp(p,0.,.97);vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
vec3 spin(vec3 r,float a){float c=cos(a),s=sin(a);return vec3(r.x*c-r.z*s,r.y,r.x*s+r.z*c);}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
/* 水光的网：两张错开着流，取暗的那张。反过来看就是泡沫的花边 */
float web(vec2 p){vec2 a=fract(p*.55+vec2(uT*.031,uT*.023)),b=fract(p*.61+vec2(-uT*.027,uT*.034)+.37),k=vec2(256.,256.)/vec2(680.,288.),z=vec2(292.,0.)/vec2(680.,288.);return min(textureLod(uGn,z+(a*.99+.005)*k,0.).r,textureLod(uGn,z+(b*.99+.005)*k,0.).r);}
`;
/** 涟漪走一步：r 是现在多高，g 是上一步多高。uD：这一步落下来的（在哪儿、多大、多使劲） */
export const RIPPLE_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx;uniform vec4 uD[6];uniform float uAs;out vec4 o;
void main(){vec2 c=texture(uH,uv).rg,a=texture(uH,uv+vec2(uPx.x,0.)).rg+texture(uH,uv-vec2(uPx.x,0.)).rg+texture(uH,uv+vec2(0.,uPx.y)).rg+texture(uH,uv-vec2(0.,uPx.y)).rg-4.*c;
/* .36 是波跑多快，.022 是把最碎的那种抖动抹掉。两个数一起不能大：8×.36 要小于 2×(1+.990-8×.022)，不然最碎的那种会越滚越大，炸成一片雪花 */
float h=c.r+(c.r-c.g)*.990+a.r*.36+(a.r-a.g)*.022;h*=.9985;/* 到边上就吸掉，别弹回来 */vec2 e=smoothstep(vec2(0.),vec2(.10),min(uv,1.-uv));h*=mix(.84,1.,e.x*e.y);
for(int i=0;i<6;i++){if(uD[i].z<=0.)continue;float d=length((uv-uD[i].xy)*vec2(uAs,1.))/uD[i].z;if(d<1.)h-=uD[i].w*(cos(d*3.14159)*.5+.5);}if(!(abs(h)<9.))h=0.;o=vec4(clamp(h,-2.,2.),c.r,0.,1.);}`;

export const POOL_FS = `in vec2 uv;uniform sampler2D uH,uRi,uSw,uSky,uStu,uN,uGn,uPg,uPi;uniform vec2 uO,uS;uniform float uR,uCam,uT,uPk,uAmb,uKo;uniform vec3 uUp,uAx,uFw,uPo,cA,cB,cW,uL;uniform vec4 uBox,uCd,uPm,uAmp,uFar,uSh,uRg;uniform vec2 uZr;out vec4 o;
${SKY}
vec2 at(vec3 q){return vec2(dot(q-uPo,uAx),dot(q-uPo,uFw));}
float sim(vec2 c){vec2 t=(c-uBox.xy)/uBox.zw;vec2 e=step(0.,t)*step(t,vec2(1.));return texture(uRi,t).r*e.x*e.y;}
vec3 swl(vec2 c){vec3 a=texture(uSw,c*uAmp.z+vec2(uT*.021,uT*.016)).rgb,b=texture(uSw,c.yx*uAmp.z*2.3+vec2(-uT*.037,uT*.029)).rgb;return (a-.5)*2.+vec3(b.y-.5,b.x-.5,b.z-.5)*.9;}
float hgt(vec2 c){return sim(c)*uAmp.x+swl(c).z*uAmp.y*.10;}
/* 站在水里的那张卡（或者那一页）：这一点落在它上头没有 */
float on_(vec2 p){vec2 a=smoothstep(vec2(-.012),vec2(.012),p-uCd.xy),b=smoothstep(vec2(-.012),vec2(.012),uCd.zw-p);return a.x*a.y*b.x*b.y;}
vec4 base(vec2 p,float ca){vec2 px=p*uR+uO,u=px/uS;vec2 cl=clamp(u,.001,.999);vec4 h=texture(uH,cl);vec3 b=vec3(0.);float a=0.;if(uPk>1.5){b=inv(texture(uPi,vec2(px.x,uS.y-px.y)*uPm.xy+uPm.zw).rgb);a=1.;}else if(uPk>.5){b=inv(texture(uPg,cl).rgb);a=1.;}b/=1.+max(b.r,max(b.g,b.b))*.38;b*=uAmb*(1.+ca);a*=on_(p);return vec4(h.rgb+b*a*(1.-min(h.a,1.)),h.a+a*(1.-min(h.a,1.)));}
float fres(float c){return .035+.965*pow(1.-clamp(c,0.,1.),4.2);}
/* 水本身的颜色：浅的地方发青，深的地方沉下去 */vec3 body(float l){return mix(cA*vec3(.05,.105,.17),cB*vec3(.16,.17,.27),1.-exp(-l*1.7))*(1.-exp(-l*3.2));}
void main(){vec2 p=(gl_FragCoord.xy-uO)/uR;vec3 E=vec3(0.,0.,uCam),d=normalize(vec3(p,-uCam));float dn=dot(d,uUp),ho=dot(E-uPo,uUp);vec4 H=texelFetch(uH,ivec2(gl_FragCoord.xy),0);o=H;
vec3 dp_=mix(cB*.22,cA*.16,.45),sig=mix(vec3(2.1,.62,.30),vec3(1.2)-cA*.9,.35);
if(ho<0.){/* 镜头已经在水里了：抬头看得见水面的背面，别处是隔着水看这一页 */
 vec3 c;float len=uCam*.55,ca=0.;vec2 g=swl(p*.9+3.).xy;float s=dn>.004?-ho/dn:99.;vec3 q=E+d*s;
 if(q.z>0.&&s<90.){vec2 e=at(q);vec2 gg=swl(e).xy*uAmp.y*1.6+vec2(sim(e+vec2(.03,0.))-sim(e-vec2(.03,0.)),sim(e+vec2(0.,.03))-sim(e-vec2(0.,.03)))*uAmp.x/.06;vec3 N=normalize(uUp-uAx*gg.x-uFw*gg.y),t=refract(d,-N,1.333),r=reflect(d,N);len=s*.55;vec2 hr=q.xy+r.xy*(q.z/max(-r.z,.12));c=base(hr,0.).rgb*exp(-sig*.5)+dp_*.6;if(dot(t,t)>.1){float f=fres(dot(t,N));vec2 hp=q.xy+t.xy*(q.z/max(-t.z,.12));vec3 k=base(hp,0.).rgb*1.12+cW*.05+envm(uSky,vec3(t.x,abs(t.y),t.z),1.)*.22;c=mix(k,c,clamp(f*1.5,0.,1.));}c+=cW*exp(-abs(dot(d,uUp))*38.)*.05;}
 else{float w=web(p*1.6+g*.16);ca=w*w*2.7*(.35+.65*smoothstep(-2.4,1.6,p.y));vec2 pp=p+g*.045*uAmp.w;vec2 cr=g*.004;c=vec3(base(pp+cr,ca).r,base(pp,ca).g,base(pp-cr,ca).b);}
 vec3 ab=exp(-sig*vec3(.95,.92,.62)*len*.62);/* 越往下越暗，头顶透亮 */float up_=smoothstep(-2.2,2.4,p.y);c=c*ab*mix(.62,1.1,up_)+(vec3(.004,.030,.075)+cA*vec3(.05,.085,.115)*up_*up_*1.6)*(1.-exp(-len*.9))+mix(cA,cW,.4)*ca*.035;o=mix(H,vec4(c,1.),uKo);return;}
if(dn>-.0035)return;float s=-ho/dn;vec3 q=E+d*s;vec2 c=at(q);for(int i=0;i<2;i++){s=(hgt(c)*(.6+.4*float(i))-ho)/dn;q=E+d*s;c=at(q);}
float fw=max(fwidth(q.z),1e-4),in_=smoothstep(uZr.x-fw,uZr.x+fw,q.z)*(1.-smoothstep(uZr.y-fw,uZr.y+fw,q.z));if(in_<=0.)return;
/* 水面往哪边斜：涟漪加细浪。远处的细浪糊成一片，不然会闪 */
float e=.028,far=clamp(s/uCam-.6,0.,4.);vec2 g=vec2(sim(c+vec2(e,0.))-sim(c-vec2(e,0.)),sim(c+vec2(0.,e))-sim(c-vec2(0.,e)))*uAmp.x/(2.*e);vec3 sw=swl(c);g+=sw.xy*uAmp.y/(1.+far*.7);
/* 水贴着卡会往上爬一点点 */float hx=max(max(uCd.x-q.x,q.x-uCd.z),0.),dc=length(vec2(hx,q.z)),ds=uSh.z>0.?abs(length((c-uSh.xy)*vec2(1.,1.15))-uSh.z):9.;g.y+=sign(q.z)*exp(-dc/.022)*.55*step(hx,.01);
/* 一汪水的边：弯弯曲曲，边上鼓起来薄薄一道 */float ag=length(g-sw.xy*uAmp.y/(1.+far*.7)),re=0.;if(uRg.z>0.){vec2 rc_=(c-uRg.xy)/uRg.zw;re=length(rc_)+(n1(c*1.7+7.)-.5)*.30+(n1(c*4.3)-.5)*.05;g-=normalize(rc_/uRg.zw+1e-4)*smoothstep(.86,.985,re)*1.5;}
vec3 N=normalize(uUp-uAx*g.x-uFw*g.y);if(dot(N,d)>-.02)N=normalize(N-d*(dot(N,d)+.02));
/* 折进水里 */vec3 t=refract(d,N,.75);float len=1.6;vec4 B=vec4(0.);if(q.z>-.002){float k=max(q.z,0.)/max(-t.z,.08);vec2 hp=q.xy+t.xy*k;float w=web(hp*1.7+g*.3),ca=(w*w*2.2-.42)*exp(-max(0.,uPo.y-hp.y)*.8)*smoothstep(0.,.10,k);B=base(hp,ca);len=mix(1.6,k,clamp(B.a,0.,1.));}
float a0=clamp(B.a,0.,1.);vec3 ab=exp(-sig*(len*1.5+.14)),sc=body(len+.08)*(.30+1.5*sq(clamp(dot(N,normalize(uL)),0.,1.)));
/* 浪尖薄，光透得过来 */sc+=cA*vec3(.25,.46,.62)*.15*smoothstep(-.01,.10,hgt(c)+.03*sw.z)*smoothstep(.02,.35,length(g));vec3 dn_=B.rgb*ab+sc;
/* 弹出去 */vec3 r=reflect(d,N);float ru=dot(r,uUp);if(ru<.02)r=normalize(r+uUp*(.04-ru));float F=clamp(fres(-dot(d,N))*uFar.w,0.,1.);vec3 rc=(envm(uSky,r,.8+far*.5)*1.25+envm(uStu,spin(r,2.4),1.2)*.5)*vec3(.62,.66,1.02);rc/=1.+max(rc.r,max(rc.g,rc.b))*.55;
if(q.z>0.&&r.z<-.02){vec2 hp=q.xy+r.xy*(q.z/-r.z);vec4 b=base(hp,0.);rc=mix(rc,b.rgb*vec3(.55,.70,.88),clamp(b.a,0.,1.));}
/* 身后斜上方的一盏灯：在水面上拖出一条碎碎的光路 */vec3 Ln=normalize(uL),bk=normalize(vec3(uL.x*.55,.86,-.62)),hv=normalize(bk-d);float calm=clamp(length(g)*7.,0.,1.),gl=pow(max(dot(N,hv),0.),mix(1600.,420.,calm))*mix(2.2,5.,calm)+pow(max(dot(N,hv),0.),48.)*.34*calm;vec3 col=dn_*(1.-F)+rc*F+cW*gl*(.30+F);
/* 泡沫：贴着卡边、绕着戟杆、浪头撞碎的地方。用水光的网反过来做花边 */
float act=smoothstep(.40,.95,ag),edge=max(exp(-dc/.022)*step(hx,.03)*.85,exp(-ds/.040)*.9),fm=0.;if(edge+act>.02){float lace=1.-web(c*3.1+sw.xy*.05),bub=n1(c*46.+uT*.3)*.6+n1(c*97.-uT*.2)*.4;edge*=.25+.95*n1(c*5.+uT*.25);fm=clamp(uSh.w*(edge+act*.62),0.,1.);fm=smoothstep(.28,.92,fm*(.55+.75*lace*lace)+.16*(bub-.5)*step(.05,fm));col=mix(col,vec3(.86,.95,1.)*(.42+.40*max(dot(N,Ln),0.)+.12*bub),fm*.88);}col=max(col,0.);
/* 远处化进雾里，画布的边上也收掉 */float fa=exp(-sq(max(-q.z,0.)/uFar.x)),mx=min(uv.x,1.-uv.x)*uS.x;fa*=smoothstep(0.,1.,clamp(mx/max(uFar.y,1.),0.,1.));fa*=in_*uKo;if(uRg.z>0.)fa*=1.-smoothstep(.955,.985,re);float al=max(max(a0,uFar.z),max(F,fm));
if(q.z<0.)o=H+vec4(col*al,al)*fa*(1.-min(H.a,1.));else o=mix(H,vec4(mix(col,col*al,1.-a0),al),fa);}`;

/** 立体的水：一个点十一个数（位置、朝向、多厚、在前头还是后头、泡沫、沿着走了多远、绕了多少） */
export const LIQ_N = 11;
export const LIQ_VS = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec3 c;layout(location=3) in vec2 d;uniform vec2 uO,uS;uniform float uR,uCam;out vec3 P,N,K;out vec2 u;
void main(){P=a;N=b;K=c;u=d;float w=uCam-P.z;gl_Position=vec4((uO/uS*2.-1.)*w+P.xy*uCam*uR/uS*2.,1.026*w-.244,w);}`;
export const LIQ_FS = `in vec3 P,N,K;in vec2 u;uniform sampler2D uBg,uSw,uSky,uStu,uN,uGn,uPg,uPi;uniform vec2 uS,uZr,uO;uniform float uNr,uCam,uR,uT,uPk,uAmb,uSpin,uFlow;uniform vec3 cA,cB,cW,uL;uniform vec4 uPm;out vec4 o;
${SKY}
vec4 back(vec2 p){vec2 px=p*uR+uO,s=clamp(px/uS,.001,.999);vec4 h=texture(uBg,s);vec3 b=vec3(0.);float a=0.;if(uPk>1.5){b=inv(texture(uPi,vec2(px.x,uS.y-px.y)*uPm.xy+uPm.zw).rgb)*uAmb;a=1.;}else if(uPk>.5){b=inv(texture(uPg,s).rgb)*uAmb;a=1.;}return vec4(h.rgb+b*(1.-min(h.a,1.)),h.a+a*(1.-min(h.a,1.)));}
void main(){if(K.y<uZr.x||K.y>=uZr.y||P.z<uNr)discard;vec3 V=normalize(vec3(0.,0.,uCam)-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
/* 水皮上的细纹顺着水流跑 */vec2 q=vec2(u.x*.15-uT*uFlow*.16,u.y*.58);vec3 w=texture(uSw,q).rgb-.5,w2=texture(uSw,q*2.6+vec2(-uT*uFlow*.22,.31)).rgb-.5;vec3 T=normalize(cross(vec3(.13,.9,.31),n)+1e-5),Bt=cross(n,T);n=normalize(n+(T*(w.x+w2.x*.28)+Bt*(w.y+w2.y*.28))*.40);if(dot(n,V)<.03)n=normalize(n+V*(.03-dot(n,V)));
float nv=min(dot(n,V),1.),th=K.x*(.25+.75*nv),F=.02+.98*pow(1.-nv,5.);vec3 t=refract(-V,n,.75);/* 后头的东西隔着一根水柱，是倒过来的 */float k=min(th*3.1,.62)/max(-t.z,.35);vec2 s=(P.xy+t.xy*k)*(uCam/max(uCam-P.z+k*.5,.3)),c1=t.xy*.007*min(th*4.,1.);vec4 G=back(s);G.r=back(s+c1).r;G.rgb/=1.+max(G.r,max(G.g,G.b))*.42;float a0=clamp(G.a,0.,1.);
vec3 ab=exp(-mix(vec3(2.1,.86,.22),vec3(1.2)-cA*.9,.35)*th*2.3);/* 背后空着的地方：折过去照见的是屋子 */vec3 et=envm(uSky,spin(t,uSpin*.4+1.1),1.4)*vec3(.50,.80,1.05)*.55+envm(uStu,spin(t,uSpin-1.9),1.8)*.16;/* 水自己带一点蓝：后头再红也不会染成一片肉色 */vec3 tr=(mix(G.rgb,vec3(dot(G.rgb,vec3(.3,.5,.2))),.38)*vec3(.62,.90,1.10)+et*(1.-a0)*.85)*ab;vec3 sc=mix(cB*.34,cA*vec3(.40,.44,.52),.55)*(1.-exp(-th*4.2))*(.55+.6*max(dot(n,normalize(uL)),0.));
/* 里头漏过来的那一弯光，在灯的对面 */float in2=pow(clamp(dot(refract(-V,n,.75),normalize(uL*vec3(1.,1.,-.6))),0.,1.),7.)*.55;sc+=mix(cA,cW,.5)*in2*.30*(1.-F);
vec3 r=reflect(-V,n),e=envm(uStu,spin(r,uSpin),.2)*1.05+envm(uSky,r,1.)*.18;e/=1.+max(e.r,max(e.g,e.b))*.34;vec3 H=normalize(normalize(uL)+V);vec3 c=(tr+sc)*(1.-F)+e*F*1.35+e*.06+cW*pow(max(dot(n,H),0.),240.)*2.6;
float fm=clamp(K.z,0.,1.);if(fm>.01){vec2 fq=vec2(u.x*1.9-uT*uFlow*.5,u.y*.55);float l=1.-web(fq),l2=1.-web(fq*2.3+3.1),b=n1(vec2(u.x*9.-uT*uFlow*3.,u.y*4.2)),b2=n1(vec2(u.x*23.-uT*uFlow*5.,u.y*10.5)),lace=max(l*l,.75*l2*l2)*.72+.28*b;float e=smoothstep(1.06-fm,1.26-fm,lace+.36*fm);vec3 fn=normalize(n+vec3(b-.5,b2-.5,0.)*.9);float fd=max(dot(fn,normalize(uL)),0.);vec3 fc=vec3(.80,.95,1.06)*(.72+.55*fd)*(.66+.55*b2);c=mix(c,fc,e*.92);fm=e*.95;}float al=max(max(a0,clamp(1.-dot(ab,vec3(.333))*(1.-.42*(1.-nv)),0.,1.)),max(max(F,fm),clamp(max(c.r,max(c.g,c.b))*.9,0.,1.)));al=max(al,.34);/* 快贴到镜头上的那截化开，不切出直边 */float nf=smoothstep(.22,.85,uCam-P.z);al*=nf;c=max(c,0.);float m=max(c.r,max(c.g,c.b));o=vec4(sqrt(c/(1.+m))*al,al);}`;

/** 一面水摆在哪儿：过 (x, y, 0) 这一点，往下看 dip，卡歪了 lean 它也不歪。水面上的位置用 [往右, 往里] 说 */
export function basin(cam: number, y: number, dip = 0.35, lean = 0, x = 0) {
  const cd = Math.cos(dip), sd = Math.sin(dip), cl = Math.cos(lean), sl = Math.sin(lean), at: V3 = [x, y, 0], up: V3 = [-sl * cd, cl * cd, sd], ax: V3 = [cl, sl, 0], fw: V3 = [-sl * sd, cl * sd, -cd], dt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], hi = (p: V3) => (p[0] - at[0]) * up[0] + (p[1] - at[1]) * up[1] + (p[2] - at[2]) * up[2], on = (p: V3): [number, number] => { const q: V3 = [p[0] - at[0], p[1] - at[1], p[2] - at[2]]; return [dt(q, ax), dt(q, fw)]; };
  return { at, up, ax, fw, /** 离水面多高（负的是在水里） */ hi, /** 正上方那一点对着水面上哪儿 */ on, /** 水面上的一点（再往上 h） */ pt: (u: number, v: number, h = 0): V3 => [at[0] + ax[0] * u + fw[0] * v + up[0] * h, at[1] + ax[1] * u + fw[1] * v + up[1] * h, at[2] + ax[2] * u + fw[2] * v + up[2] * h],
    /** 手指点在这儿，点中了水面上哪儿（没点中就没有） */ poke: (X: number, Y: number): [number, number] | null => { const e: V3 = [0, 0, cam], d: V3 = [X, Y, -cam], n = dt(d, up), h = hi(e); if (h <= 0 || n >= -1e-3) return null; const s = -h / n; return on([e[0] + d[0] * s, e[1] + d[1] * s, e[2] + d[2] * s]); },
    /** 从 a 到 b 的一根杆子，在水面的哪儿穿过去 */ foot: (a: V3, b: V3): [number, number] | null => { const p = hi(a), q = hi(b); if (p * q > 0) return null; const f = p / (p - q || 1e-6); return on([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } };
}
export type Basin = ReturnType<typeof basin>;
/** 一整面水要的数。朝向都已经是从机位看过去的 */
export type PoolIn = {
  /** 哪一缸水（涟漪接着算） */ id: string; t: number; cam: number; /** 水面过哪一点；up 朝上、ax 往右、fw 往里 */ at: V3; up: V3; ax: V3; fw: V3;
  /** 涟漪算哪一块（水面上的坐标）：左、近、宽、深 */ box: [number, number, number, number]; /** 立在水里的那张卡（或者那一页）在画面上占哪儿：左、下、右、上 */ card: [number, number, number, number];
  /** 涟漪多高、细浪多陡、细浪多密、水下晃得多厉害 */ amp: number; swell: number; fine: number; murk: number; /** 多远化进雾里、边上收多少（像素）、水至少多浓、反光多强 */ far: number; soft: number; thick: number; shine: number;
  /** 立在水里的杆子：在哪儿、多粗、泡沫多少 */ shaft: [number, number, number, number]; /** 一汪水有多大：中心、宽、深（宽是 0 就铺满） */ rim: [number, number, number, number]; /** 只画这一段深浅（正的是卡前头） */ z: [number, number]; k: number;
  /** 这一步有什么落进水里：[x, 深, 多大, 多使劲] */ stir: (t: number, dt: number) => [number, number, number, number][];
};
/** 水面在画布上占哪一块（左、下、宽、高）：只画这一块，别处不用算。镜头在水里就是整张 */
export function poolRect(o: PoolIn, ox: number, oy: number, R: number, w: number, h: number): [number, number, number, number] | 'none' | null {
  const C = o.cam, ho = -o.at[0] * o.up[0] - o.at[1] * o.up[1] + (C - o.at[2]) * o.up[2]; if (ho <= 0 || o.up[1] < 0.05) return null;
  // 水面上深浅是 z 的那条横线，在画面上有多高（x 在左右两边各量一次，水面是歪的）
  const line = (z: number) => { const v = C * o.up[2] - (ho * C) / (C - z), at = (px: number) => oy + ((v - ((px - ox) / R) * o.up[0]) / o.up[1]) * R; return [at(0), at(w)]; }, wavy = (0.08 + Math.abs(o.amp) * 0.55 + o.swell * 0.12) * R;
  let x0 = 0, x1 = w, y0 = 0, y1 = Math.max(...line(Math.max(o.z[0], -2.6 * o.far))) + wavy; if (o.z[1] < C * 0.95) y0 = Math.min(...line(o.z[1])) - wavy;
  if (o.rim[2] > 0) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < 20; i++) { const t = (i / 20) * TAU, u = o.rim[0] + Math.cos(t) * o.rim[2] * 1.24, v = o.rim[1] + Math.sin(t) * o.rim[3] * 1.24, k = C / Math.max(0.1, C - (o.at[2] + o.ax[2] * u + o.fw[2] * v)), X = ox + (o.at[0] + o.ax[0] * u + o.fw[0] * v) * k * R, Y = oy + (o.at[1] + o.ax[1] * u + o.fw[1] * v) * k * R; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); d = Math.max(d, Y); } x0 = Math.max(x0, a - wavy); x1 = Math.min(x1, b + wavy); y0 = Math.max(y0, c - wavy); y1 = Math.min(y1, d + wavy); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1)); return x1 - x0 < 1 || y1 - y0 < 1 ? 'none' : [x0, y0, x1 - x0, y1 - y0];
}
/** 攒着的一堆立体的水：先往里添，最后一次画完 */
export class Body {
  d: number[] = []; ix: number[] = [];
  get n() { return this.d.length / LIQ_N; }
}
const X = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], U = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export type TubeOpt = { /** 从头到尾多粗 */ wide: (f: number) => number; /** 流多快 */ v?: number; seed?: number; /** 压得多扁：0 圆的，1 像条带子 */ flat?: number; /** 鼓包有多大 */ lump?: number; /** 左右甩多少 */ sway?: number; /** 沿路多少泡沫 */ foam?: (f: number) => number; /** 这一段算在前头（正）还是后头（负） */ side?: (f: number, p: V3) => number; /** 一圈几个点 */ round?: number };
/** 一股水：沿着 P 走的管子，一鼓一鼓的，截面有的地方圆、有的地方扁。P 已经是从机位看过去的位置 */
export function tube(B: Body, P: V3[], t: number, o: TubeOpt) {
  const n = P.length, S = o.round ?? 12, sd = (o.seed ?? 0) * 2.399, v = o.v ?? 1.6, lump = o.lump ?? 1, flat = o.flat ?? 0.35, sway = o.sway ?? 0.3; if (n < 3) return;
  const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); if (L[n - 1] < 0.01) return;
  let N: V3 = [0, 0, 1]; const G: number[] = new Array(n * S * 3), C: V3[] = [], R: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], T = U([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2]; let M: V3 = [N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]; if (Math.hypot(...M) < 0.1) M = X(T, [0.3, 0.9, 0.2]); N = U(M); const Q = X(T, N), f = i / (n - 1), l = L[i], w = Math.max(0, o.wide(f)), z = l / Math.max(0.05, o.wide(0.5) * 9), q = z * 5.2 - t * v * 3.1;
    const big = 1 + lump * (0.24 * Math.sin(q + sd + 0.9 * Math.sin(z * 2.1 - t * v * 0.9 + sd)) + 0.10 * Math.sin(q * 2.17 + sd * 1.7)), fl = flat * (0.55 + 0.45 * Math.sin(z * 2.6 - t * v * 0.7 + sd * 2.3)), tw = z * 1.7 + sd + 0.5 * Math.sin(t * 0.8 + z), A = w * big * (1 + 0.75 * fl), D = w * big * (1 - 0.55 * fl), sx = w * sway * Math.sin(z * 4.1 - t * v * 2 + sd * 3), sy = w * sway * Math.cos(z * 3.3 - t * v * 1.7 + sd);
    const o_: V3 = [P[i][0] + N[0] * sx + Q[0] * sy, P[i][1] + N[1] * sx + Q[1] * sy, P[i][2] + N[2] * sx + Q[2] * sy]; C.push(o_); R.push(Math.min(A, D) * 0.6 + Math.max(A, D) * 0.4);
    for (let j = 0; j < S; j++) { const h = (j / S) * TAU, r = 1 + lump * (0.09 * Math.sin(h * 3 + z * 6 - t * v * 2.3 + sd) + 0.07 * Math.sin(h * 2 - z * 9 + t * v * 3.4)), x = Math.cos(h) * A * r, y = Math.sin(h) * D * r, c_ = Math.cos(tw), s_ = Math.sin(tw), p = x * c_ - y * s_, u = x * s_ + y * c_, k = (i * S + j) * 3; G[k] = o_[0] + N[0] * p + Q[0] * u; G[k + 1] = o_[1] + N[1] * p + Q[1] * u; G[k + 2] = o_[2] + N[2] * p + Q[2] * u; }
  }
  const at = B.n, g = (i: number, j: number) => ((Math.max(0, Math.min(n - 1, i)) * S) + ((j % S) + S) % S) * 3;
  for (let i = 0; i < n; i++) { const f = i / (n - 1), fm = o.foam ? o.foam(f) : 0; for (let j = 0; j <= S; j++) { const k = g(i, j), a = g(i, j - 1), b = g(i, j + 1), c = g(i - 1, j), d = g(i + 1, j), e = U(X([G[d] - G[c], G[d + 1] - G[c + 1], G[d + 2] - G[c + 2]], [G[b] - G[a], G[b + 1] - G[a + 1], G[b + 2] - G[a + 2]])), y: V3 = [G[k] - C[i][0], G[k + 1] - C[i][1], G[k + 2] - C[i][2]], s = e[0] * y[0] + e[1] * y[1] + e[2] * y[2] < 0 ? -1 : 1; B.d.push(G[k], G[k + 1], G[k + 2], e[0] * s, e[1] * s, e[2] * s, R[i] * 2, o.side ? o.side(f, C[i]) : C[i][2], fm, L[i], (j / S) * 2); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) { const a = at + i * (S + 1) + j, b = a + S + 1; B.ix.push(a, b, a + 1, a + 1, b, b + 1); }
}
const BALL: { v: V3[]; ix: number[] }[] = [[5, 4], [9, 7]].map(([a, b]) => { const v: V3[] = [], ix: number[] = []; for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) { const y = (i / b) * Math.PI, x = (j / a) * TAU; v.push([Math.sin(y) * Math.cos(x), Math.cos(y), Math.sin(y) * Math.sin(x)]); } for (let i = 0; i < b; i++) for (let j = 0; j < a; j++) { const p = i * (a + 1) + j, q = p + a + 1; ix.push(p, q, p + 1, p + 1, q, q + 1); } return { v, ix }; });
/** 一颗水珠。dir 是往哪儿飞、long 是拉多长：飞得快的前头圆、后头尖 */
export function drop(B: Body, p: V3, r: number, dir: V3 = [0, 1, 0], long = 1, side = p[2]) {
  if (r < 0.0015) return; const M = BALL[r > 0.02 ? 1 : 0], y = U(dir), x = U(X(y, Math.abs(y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), z = X(x, y), at = B.n, w = r / Math.sqrt(long);
  for (const v of M.v) { const e = v[1] < 0 ? 1 + (long - 1) * 1.5 * v[1] * v[1] : 1, h = v[1] * r * e, q = w * (v[1] < 0 ? 1 - 0.28 * (long - 1) * v[1] * v[1] : 1), n = U([v[0] / q, v[1] / (r * e), v[2] / q]); B.d.push(p[0] + x[0] * v[0] * q + y[0] * h + z[0] * v[2] * q, p[1] + x[1] * v[0] * q + y[1] * h + z[1] * v[2] * q, p[2] + x[2] * v[0] * q + y[2] * h + z[2] * v[2] * q, x[0] * n[0] + y[0] * n[1] + z[0] * n[2], x[1] * n[0] + y[1] * n[1] + z[1] * n[2], x[2] * n[0] + y[2] * n[1] + z[2] * n[2], r * 1.5, side, 0, v[1] * r * 3 + p[0], v[0]); }
  for (const i of M.ix) B.ix.push(at + i);
}
/** 悬着的一团水：鼓来鼓去，不是个死圆球 */
export function blob(B: Body, p: V3, r: number, t: number, o: { lump?: number; seed?: number; long?: V3; side?: number } = {}) {
  if (r < 0.01) return; const N = 22, M = 30, at = B.n, l = o.lump ?? 1, s = (o.seed ?? 0) * 3.7, w = o.long || [1, 1, 1], G = (i: number, j: number): V3 => { const a = (i / N) * Math.PI, h = (j / M) * TAU, x = Math.sin(a) * Math.cos(h), y = Math.cos(a), z = Math.sin(a) * Math.sin(h), k = 1 + l * (0.075 * Math.sin(x * 2.3 + t * 4.3 + s + y * 1.4) + 0.055 * Math.sin(y * 3.9 - t * 5.1 + z * 2.2 + s) + 0.045 * Math.sin(z * 5.2 + t * 6.7 - x * 3.0) + 0.022 * Math.sin(x * 9 - y * 7 + t * 9)); return [p[0] + x * r * k * w[0], p[1] + y * r * k * w[1], p[2] + z * r * k * w[2]]; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const e = 0.35, c = G(i, j), q = Math.max(0.3, Math.min(N - 0.3, i)), a = G(q - e, j), b = G(q + e, j), d = G(q, j - e), f = G(q, j + e), n = U(X([f[0] - d[0], f[1] - d[1], f[2] - d[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), g = n[0] * (c[0] - p[0]) + n[1] * (c[1] - p[1]) + n[2] * (c[2] - p[2]) < 0 ? -1 : 1; B.d.push(...c, n[0] * g, n[1] * g, n[2] * g, r * 0.95, o.side ?? p[2], 0, (i / N) * r * 5, (j / M) * 4); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at + i * (M + 1) + j, b = a + M + 1; B.ix.push(a, b, a + 1, a + 1, b, b + 1); }
}
/** 挂在玻璃上的水珠：贴着面的半颗，底下坠一点。long：往下拖多长 */
export function bead(B: Body, p: V3, r: number, long = 1, turn = 0) {
  if (r < 0.002) return; const N = 5, M = 14, at = B.n, c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const e = i / N, a = (j / M) * TAU, q = Math.sin(e * Math.PI * 0.5), y0 = Math.sin(a), sag = y0 < 0 ? 1.12 : 0.92, x = Math.cos(a) * q * r * (1 - 0.10 * y0), y = y0 * q * r * long * sag, z = Math.cos(e * Math.PI * 0.5) * r * 0.55, n = U([Math.cos(a) * q, (y0 * q) / long, Math.cos(e * Math.PI * 0.5) * 1.25]); B.d.push(p[0] + x * c - y * s, p[1] + x * s + y * c, p[2] + z, n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2], r * 1.3 * (0.25 + 0.75 * z / (r * 0.55)), p[2], 0, y * 2 + p[1] * 3, x * 2 + p[0] * 3); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = at + i * (M + 1) + j, b = a + M + 1; B.ix.push(a, b, a + 1, a + 1, b, b + 1); }
}
/** 水冠：砸出来的一圈水墙，往外张、边上冒指头，指头尖上甩出水珠。s 过了几秒；up 往哪儿喷；R 多大 */
export function crown(B: Body, at: V3, s: number, o: { size: number; up?: V3; seed?: number; life?: number; /** 往外张多少 */ flare?: number; fingers?: number; ry?: number; E?: (p: V3) => V3 }) {
  const life = o.life ?? 0.9, q = s / life; if (q <= 0 || q >= 1) return; const z = o.size, sd = (o.seed ?? 0) * 7.13, M = o.size > 1 ? 216 : 96, K = o.size > 1 ? 14 : 10, n = o.fingers ?? 15, up = U(o.up || [0, 1, 0]), x = U(X(up, [0, 0, 1])), y = X(x, up), E = o.E || ((p: V3) => p);
  const rad = z * (0.16 + 0.62 * (1 - Math.exp(-3.4 * q))), hi = z * 1.25 * Math.sin(Math.min(1, q * 1.16) * Math.PI) ** 0.8, thin = 1 - q ** 3, G: V3[] = [], fr: number[] = [];
  const W = (h: number) => 0.5 + 0.5 * Math.sin(h * n + 1.7 * Math.sin(h * 3 + sd) + sd), J = (h: number) => 1 + 0.22 * Math.sin(h * 2 + sd * 1.3) + 0.13 * Math.sin(h * 5 + sd * 2.1);
  for (let i = 0; i <= K; i++) for (let j = 0; j <= M; j++) { const h = (j / M) * TAU, f = i / K, tall = hi * J(h) * (0.62 + 0.55 * W(h) ** 3 * (0.4 + q)), fl = o.flare ?? 0.5, r = rad * (1 + fl * f ** 1.7 * (0.5 + 1.1 * q)) * (1 + 0.05 * Math.sin(h * 7 + f * 4 + sd)), v = tall * f * (1 - 0.18 * f * q), c = Math.cos(h) * r, d = Math.sin(h) * r * (o.ry ?? 1); G.push(E([at[0] + x[0] * c + y[0] * d + up[0] * v, at[1] + x[1] * c + y[1] * d + up[1] * v, at[2] + x[2] * c + y[2] * d + up[2] * v])); fr.push(f); }
  const b0 = B.n, g = (i: number, j: number) => G[Math.max(0, Math.min(K, i)) * (M + 1) + (((j % M) + M) % M)];
  for (let i = 0; i <= K; i++) for (let j = 0; j <= M; j++) { const p = g(i, j), a = g(i, j - 1), b = g(i, j + 1), c = g(i - 1, j), d = g(i + 1, j), e = U(X([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])), f = i / K; B.d.push(p[0], p[1], p[2], e[0], e[1], e[2], z * (0.05 + 0.09 * (1 - f) ** 2) * thin, p[2], clamp(0.55 * (1 - f * 7) + 0.7 * f ** 6 * (0.3 + q)), f * 2 + q, (j / M) * 9); }
  for (let i = 0; i < K; i++) for (let j = 0; j < M; j++) { const a = b0 + i * (M + 1) + j, b = a + M + 1; B.ix.push(a, b, a + 1, a + 1, b, b + 1); }
  // 冠口是一圈粗一点的边，指头的地方鼓出去
  const rim: V3[] = Array.from({ length: M + 1 }, (_, j) => g(K, j)); tube(B, rim, s * 0.4, { wide: (f) => z * 0.030 * thin * (0.5 + 1.1 * W(f * TAU) ** 2), lump: 0.8, sway: 0, flat: 0.1, seed: sd, round: 7, foam: () => 0.25 });
  for (let i = 0; i < n * 2; i++) { const r = (k: number) => { const v = Math.sin(i * 127.1 + sd * 31.7 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, h = ((i / 2 + r(0) * 0.5) / n) * TAU, born = 0.12 + 0.42 * r(1), a = q - born; if (a <= 0) continue; const T = a * life, V = z * (1.1 + 1.7 * r(2)), out = rad * (1 + (o.flare ?? 0.5) * 0.8) + V * 0.55 * T, v = hi * 0.9 * J(h) + V * 0.9 * T - z * 3.2 * T * T; if (v < -0.02 * z) continue; const c = Math.cos(h) * out, d = Math.sin(h) * out * (o.ry ?? 1), vy = V * 0.9 - z * 6.4 * T, dir: V3 = [x[0] * Math.cos(h) * V * 0.55 + up[0] * vy, x[1] * Math.cos(h) * V * 0.55 + up[1] * vy, y[2] * Math.sin(h) * V * 0.55 + up[2] * vy]; drop(B, E([at[0] + x[0] * c + y[0] * d + up[0] * v, at[1] + x[1] * c + y[1] * d + up[1] * v, at[2] + x[2] * c + y[2] * d + up[2] * v]), z * (0.012 + 0.030 * r(3) ** 2) * (1 - 0.6 * a), dir, 1 + Math.min(0.9, Math.abs(vy) * 0.35 / z)); }
}
