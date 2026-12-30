// 翻页、关页用的颜料。一张真的会弯的纸：正面是拓下来的那一页，背面是纸；卷起来有明暗、有高光、有影子落在底下那页上。
// 松手以后纸变成各人的材质（冰、火、水、石头……），全是从手指松开的那个弯度接着走，不弹平、不换张。
// 坐标都是屏幕像素，页面自己的坐标从页面正中算起；z 朝着眼睛为正。
import type { Flair } from '../manner/taps';

export type Mat = Flair | 'paper';
export const MAT: Record<Mat, number> = { paper: 0, bolt: 1, light: 2, water: 3, ice: 4, fire: 5, metal: 6, earth: 7, wind: 8, grass: 9, void: 10 };

/** 所有颜料共用的：页面在哪儿、纸弯成什么样、过了多久 */
export const COMMON = `
const float PI=3.14159265,GLYPHS=59.99;
uniform vec2 uView;uniform vec4 uR;/* 页面：正中 x、y，宽，高 */uniform vec4 uCurl;/* 从哪边卷：方向 x、y，卷到哪儿，卷多粗 */
uniform vec4 uTm;/* 松手多少秒、走了几成、材质上来几成、还亮几成 */uniform vec4 uAt;/* 手指在页面上的位置、随机种子、第几块 */
uniform vec4 uPath;/* 卷边从哪儿走到哪儿、起步和收尾的快慢 */uniform vec4 uFr;/* 火线、代码这类的前沿：现在在哪儿、从哪儿、到哪儿、快慢 */
uniform vec4 uCut;/* 一刀切在哪儿：过哪一点、朝哪边、开了多宽 */uniform float uMs;
uniform int uMat,uShut;uniform sampler2D uN;
float h11(float x){return fract(sin(x*127.1+uAt.z*31.7)*43758.547);}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030)+uAt.z*.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
/* 水底的光纹 */float caus(vec2 q,float t){vec2 p=q*.034-250.,i=p;float c=1.;for(int n=0;n<3;n++){float T=t*(1.-3.5/float(n+1));i=p+vec2(cos(T-i.x)+sin(T+i.y),sin(T-i.y)+cos(T+i.x));vec2 d=vec2(p.x*.005/(abs(sin(i.x+T))+.0004),p.y*.005/(abs(cos(i.y+T))+.0004));c+=1./(length(d)+.001);}c=1.17-pow(c/3.-.13,1.4);return clamp(pow(abs(c),8.),0.,1.);}
vec4 n4(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/256.,0.);}
float fb(vec2 x){return n4(x).r*.54+n4(x*2.03+7.3).g*.28+n4(x*4.1+3.1).b*.18;}
/* 火烧出来的边有多毛糙 */float rag(vec2 P){return (fb(P*.017)-.5)*96.+(n4(P*.085).g-.5)*20.;}
float backOut(float x){x=clamp(x,0.,1.)-1.;return 1.+2.2*x*x*x+1.2*x*x;}
/* 卷边走到哪儿了：起步的快慢接着手指的 */
float path(float u){u=clamp(u,0.,1.);float a=u*u,b=a*u;return (2.*b-3.*a+1.)*uPath.x+(b-2.*a+u)*uPath.z+(-2.*b+3.*a)*uPath.y+(b-a)*uPath.w;}
float front(float u){return mix(uFr.y,uFr.z,pow(clamp(u,0.,1.),uFr.w));}
vec4 proj(vec3 w){const float D=1500.;vec2 c=uView*.5;return vec4((w.x-c.x)/c.x*D,-(w.y-c.y)/c.y*D,-w.z/1600.*(D-w.z),D-w.z);}
vec3 eye(){return vec3(uView*.5,1500.);}
`;

/** 纸现在是什么形状：给页面上的一点，说它在空间里的哪儿 */
export const SHAPE = `
vec3 curl(vec2 p){
 vec2 n=uCurl.xy;float F=uCurl.z,r=uCurl.w,s=dot(p,n);if(s<=F)return vec3(p,0.);
 vec2 q=p-n*s;float a=(s-F)/r;vec3 b=a<PI?vec3(q+n*(F+r*sin(a)),r*(1.-cos(a))):vec3(q+n*(F-(s-F-PI*r)),2.*r);
 if(uMat==9){/* 草：不是翻过去，是一圈圈往里卷 */float R=r*max(.42,1.-a*.022);b=mix(b,vec3(q+n*(F+R*sin(a)),r-R*cos(a)),uTm.z);}
 return b;}
vec2 rot2(vec2 v,float a){float s=sin(a),c=cos(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
vec3 shape(vec2 p){
 vec3 w=curl(p);float t=uTm.x,u=uTm.y,k=uTm.z;vec2 n=uCurl.xy;float s=dot(p,n);
 if(uMat==3){/* 水：整张软下来，起浪 */
  w.z+=k*(8.*sin(p.x*.024+t*10.)+6.*sin(p.y*.019-t*8.+p.x*.012)+3.*sin(p.y*.06+t*13.));
  if(uShut==1){float z0=uAt.z*20.,c=.5+.24*sin(p.x*.019+z0)+.17*sin(p.x*.043+z0*2.)+.09*sin(p.x*.097+z0*3.),g=max(0.,t-.04-.13*c-.06*(.5-p.y/uR.w));w.y+=1750.*g*g;w.z+=70.*k*sin(clamp(g*5.,0.,3.14));w.x+=10.*k*sin(p.y*.03+t*9.);}
 }
 if(uMat==8){/* 风：先鼓起来，再整张掀走 */
  float e=uShut==1?smoothstep(.16,1.,u):smoothstep(.20,1.,u),g=e*e,L=smoothstep(-uR.z*.6,uR.z*.6,s);
  w.z+=k*(18.+70.*L)*(sin(s*.017+p.y*.008-t*15.)*.7+.5*sin(p.y*.021+s*.006+t*11.));w.y+=k*13.*sin(s*.023-t*17.);
  vec2 go=uShut==1?vec2(uR.z*1.25,-uR.w*.95):vec2(-n.x*uR.z*1.75,-uR.w*.42);float tw=(uShut==1?.62:-n.x*.55)*g;
  w.xy=rot2(w.xy,tw)*(1.-.18*g)+go*g;w.z+=40.*k+300.*e*(1.-.4*e);
 }
 if(uMat==10){/* 暗：一刀两半，再被那道缝一点点抽进去，离缝近的先走 */
  vec2 d=vec2(cos(uCut.z),sin(uCut.z)),m=vec2(-d.y,d.x),c=uCut.xy;float sd=uAt.w<.5?-1.:1.;vec2 q=w.xy-c;float al=dot(q,d),of=dot(q,m),dist=abs(dot(p-c,m));
  float op=uCut.w*backOut((t-.07)/.17);of+=sd*op;al+=sd*op*.55;
  float g=clamp((t-.13-dist/uR.z*.30-.10*n4(vec2(al*.016,dist*.004)).r-.05*n4(vec2(al*.052,dist*.006+5.)).g)/.34,0.,1.),pl=g*g*(3.-2.*g);pl*=pl;
  al=mix(al,al*.86+16.*sin(dist*.02+t*9.),pl);of=mix(of,sd*3.,pl);w.xy=c+d*al+m*of;w.z=mix(w.z+sd*20.*op/20.,-420.,pl);
 }
 if(uMat==1&&uShut==1){/* 电：像老电视断电，压成一条线，再缩成一点 */
  float a=clamp(t/.17,0.,1.);a=a*a*(3.-2.*a);float b=clamp((t-.16)/.15,0.,1.);b=b*b;w.y=mix(w.y,w.y*.004+uCut.y*a,a);w.x*=(1.+.05*sin(a*PI))*(1.-b);w.x+=(1.-a)*k*14.*(h11(floor(p.y/22.)+floor(t*30.)*7.)-.5);
 }
 if(uMat==2&&uShut==1){float a=smoothstep(0.,.9,u);w.xy=mix(w.xy,uCut.xy,.16*a*a);w.z-=60.*a;}
 if(uMat==6&&uShut==1){/* 金：三道爪痕把页面割成四条，割到哪儿哪儿才松开 */
  float i=uAt.w,o=smoothstep(0.,220.,uFr.x-p.y),f=max(0.,t-.20-.035*(i<.5?2.:i>2.5?1.:i>1.5?.0:1.2)),sd=i<.5?-1.:i>2.5?1.:i<1.5?-.35:.45;
  w.x+=sd*o*(i<.5||i>2.5?13.:7.);w.z+=o*(i<.5||i>2.5?10.:46.)+520.*f*(i<.5||i>2.5?.4:1.);
  vec2 c=vec2(uCut.x+(i-1.5)*62.,uR.w*.12);w.xy=rot2(w.xy-c,sd*(.12*o+2.0*f*f*(i<.5||i>2.5?1.1:2.4)))+c;w.y+=2300.*f*f+30.*f;w.x+=sd*260.*f;
  float b=(p.x-c.x)*.03;w.z+=o*18.*b*b*(i<.5||i>2.5?.0:1.);
 }
 return w;}
/* 三道爪痕在这一行的哪儿：上头密、下头疏，带一点弧 */
float claw(float y,float i){float v=y/uR.w;return uCut.x+(i-1.)*62.*(1.+.35*v)-v*uR.w*.24+16.*sin(v*2.6+.4)+3.*(n4(vec2(y*.05,i*7.)).r-.5);}
`;

export const SHEET_VS = `layout(location=0) in vec2 a;${COMMON}${SHAPE}
out vec2 vP;out vec3 vW,vN;out float vA;
void main(){vec2 p=(a-.5)*uR.zw;vec3 w=shape(p),x=shape(p+vec2(1.5,0.)),y=shape(p+vec2(0.,1.5));vN=cross(x-w,y-w)/2.25;vP=p;vA=(dot(p,uCurl.xy)-uCurl.z)/uCurl.w;w.xy+=uR.xy;vW=w;gl_Position=proj(w);}`;

/** 打光：平着的地方一点不变（就是页面本来的颜色），弯起来的地方才有明暗 */
export const LIGHT = `
const vec3 Ld=vec3(-.36,-.52,.775);
/* 背光的一面最暗能暗到哪儿：白天的房间到处是散光，不会黑 */
float dim=.16;
vec3 lit(vec3 c,vec3 N,vec3 V,float k,vec3 sh){float d=max(dot(N,Ld),0.)/Ld.z;vec3 H=normalize(Ld+V);float s=pow(max(dot(N,H),0.),26.)-pow(max(normalize(Ld+vec3(0.,0.,1.)).z,0.),26.);return c*mix(1.,max(min(d,1.22),dim+(1.-dim)*.28*max(d,0.)),k)+sh*max(s,0.);}
/* 页面的边：上面两个角是圆的 */
float edge(vec2 P){vec2 b=uR.zw*.5;const float r=26.;vec2 q=vec2(abs(P.x)-b.x+r,-P.y-b.y+r);float d=q.x>0.&&q.y>0.?length(q)-r:-9.;return smoothstep(.6,-.6,d);}
`;

/** 冻上的、变成石头的皮：碎之前长在纸上，碎了以后长在每一块上，得是同一张皮 */
export const SKIN = `
/* 霜花：一根根往外长的羽枝 */
float frost(vec2 p){float v=0.;for(int i=0;i<3;i++){float f=float(i),A=f*1.05+.3;vec2 q=vec2(cos(A)*p.x+sin(A)*p.y,-sin(A)*p.x+cos(A)*p.y);q+=(n4(q*.022+f*5.).rg-.5)*46.;float a=abs(fract(q.x*.021+f*.33)-.5)*2.,b=abs(fract((q.y+a*29.)*.11)-.5)*2.;v=max(v,max(smoothstep(.92,1.,1.-a),smoothstep(.72,1.,b)*smoothstep(.95,.25,a)*.8)*(.45+.55*n4(q*.05).b));}return v;}
/* 冻到哪儿了、变石头变到哪儿了：B 离手指多远 */
float creep(vec2 P,float B,float w){return smoothstep(-10.,70.,uFr.x-B+(n4(P*.03).r-.5)*w)*uTm.z;}
vec3 iced(vec2 P,vec3 c,float fr,float B){vec3 T=uTi,ice=mix(vec3(.80,.92,1.),T,.24);float lu=dot(c,vec3(.3,.59,.11)),fz=frost(P);c=mix(c,mix(vec3(lu),c,.62)*.66+ice*.36,fr);c+=ice*fz*fr*mix(.46,.30,uDay);c+=ice*(n4(P*.4).g-.4)*.12*fr;float R=uFr.x;c+=vec3(.75,.9,1.)*smoothstep(0.,40.,R-B)*exp(-max(R-B,0.)/60.)*uTm.z*.35;return c;}
vec3 stony(vec2 P,vec3 c,float rk){float g=fb(P*.013+5.),m=fb(P*.06),f=n4(P*.55).r*.6+n4(P*1.1+3.).g*.4;vec3 st=mix(vec3(.43,.39,.35),vec3(.66,.60,.53),g*.75+m*.25);st=mix(st,st*uTi*1.55,.30)*(.84+.30*f)*mix(.86,1.06,uDay);st*=1.-.34*smoothstep(.70,.80,n4(P*.31+9.).b);float lu=dot(c,vec3(.3,.59,.11));vec3 q=mix(c,vec3(lu),.55);c=mix(c,st*mix(.62+.62*lu,.42+.66*lu,uDay)+q*.10,rk*.94);float vein=smoothstep(.026,.0,abs(fb(P*.013+11.)-.5))*.6+smoothstep(.02,.0,abs(fb(P*.03+31.)-.47))*.3;return c*(1.-.55*vein*rk);}
vec3 rough(vec2 P){vec4 a=n4(P*.24),b=n4(P*.09+3.);return vec3((a.rg-.5)*.34+(b.rg-.5)*.34,0.);}
`;

export const SHEET_FS = `in vec2 vP;in vec3 vW,vN;in float vA;${COMMON}${LIGHT}
uniform sampler2D uPg,uGl;uniform vec3 uTi,uPa;uniform float uDay,uLit;out vec4 o;${SKIN}
float claw(float y,float i){float v=y/uR.w;return uCut.x+(i-1.)*62.*(1.+.35*v)-v*uR.w*.24+16.*sin(v*2.6+.4)+3.*(n4(vec2(y*.05,i*7.)).r-.5);}
vec3 pg(vec2 p){return texture(uPg,clamp(p/uR.zw+.5,.001,.999),-.6).rgb;}
vec3 pgb(vec2 p,float l){return textureLod(uPg,clamp(p/uR.zw+.5,.001,.999),l).rgb;}
void main(){
 dim=mix(.20,uMat==7?.36:.52,uDay);vec2 P=vP;float t=uTm.x,u=uTm.y,k=uTm.z,a=edge(P),s=dot(P,uCurl.xy);vec3 V=normalize(eye()-vW),N=normalize(vN);bool bk=dot(N,V)<0.;if(bk)N=-N;
 vec3 T=uTi,hot=mix(vec3(1.),T,.18);
 /* 切成几块的：只画自己那块 */
 if(uMat==10){vec2 m=vec2(-sin(uCut.z),cos(uCut.z));float d=dot(P-uCut.xy,m);if((uAt.w<.5?-d:d)<0.)discard;}
 if(uMat==6&&uShut==1){float i=uAt.w,x0=i<.5?-1e4:claw(P.y,i-1.),x1=i>2.5?1e4:claw(P.y,i);if(P.x<x0||P.x>x1)discard;}
 vec3 c;vec2 q=P;float glow=0.;vec3 add=vec3(0.);
 if(uMat==3)q+=N.xy*42.*k+vec2(4.*sin(P.y*.05+t*9.),3.*sin(P.x*.06-t*8.))*k;
 if(uMat==1&&!bk){/* 电：一条条错位、红蓝分家 */float tk=floor(t*26.),b=floor(P.y/19.+h11(tk)*9.),h=h11(b+tk*3.7),j=step(.62-.2*k,h)*k*(h11(b*1.7+tk)-.5)*74.*(uShut==1?1.6:smoothstep(-2.6,.2,vA));q.x+=j;float z=k*(3.+abs(j)*.12);c=vec3(pg(q+vec2(z,0.)).r,pg(q).g,pg(q-vec2(z,0.)).b);}
 else c=pg(q);
 if(bk){/* 纸背：透出一点正面的影子，有细细的纤维 */vec3 g=pgb(P,4.);float f=n4(P*vec2(.9,.22)).r*.5+n4(P*vec2(.16,.7)+9.).g*.5;c=mix(mix(uPa,mix(T,vec3(1.),.5),mix(.34,.05,uDay)),g,.20)*(.95+.10*f);
  if(uMat==3||uMat==2)c=mix(c,pg(q),k);
  if(uMat==9){vec2 m=vec2(-uCurl.y,uCurl.x);float sd=abs(s),v=abs(fract((dot(P,m)-sd*.62)/46.)-.5)*46.,v2=abs(fract((dot(P,m)*.7+sd*1.1)/13.)-.5)*13.;vec3 lf=mix(T*vec3(.50,.66,.42),T*vec3(.92,.98,.72),.25+.5*f);lf=mix(lf,lf*1.45+.05,smoothstep(1.7,.4,v)*.8+smoothstep(.9,.2,v2)*.16);lf*=.86+.28*smoothstep(0.,18.,v);c=mix(c,mix(lf,g*lf*1.9,.40),k*.88);}if(uMat==8)c=mix(c,vec3(.95,.97,1.)*mix(.62,1.,uDay),k*.4);}
 float amt=uMat==1&&uShut==1?0.:1.;
 if(uMat==4){float B=length(P-uAt.xy),fr=creep(P,B,90.);if(!bk)c=pg(P+(n4(P*.06).rg-.5)*15.*fr*.35);c=iced(P,c,fr,B);amt=1.;}
 if(uMat==7){float rk=creep(P,length(P-uAt.xy),110.);c=stony(P,c,rk);N=normalize(N+rough(P)*rk);}
 if(!bk){/* 纸翻过来压在自己身上：底下那截暗一点 */float mx=dot(abs(uCurl.xy),uR.zw*.5),E=uCurl.z-(mx-uCurl.z-PI*uCurl.w),up=clamp((mx-uCurl.z)/(PI*uCurl.w),0.,1.);if(uMat!=9){float d=s-uCurl.z;c*=1.-.34*smoothstep(.15,1.,up)*(d<0.?exp(-max(min(uCurl.z,E)-s,0.)/(26.+uCurl.w*.5)):exp(-d/(uCurl.w*.45)));}
  else c*=1.-.42*up*exp(-abs(s-uCurl.z)/(uCurl.w*(s<uCurl.z?.55:.3)));}
 vec3 sh=mix(vec3(.20),T*.30,.35)*(bk?.9:.42);c=lit(c,N,V,(uMat==8&&!bk?mix(.86,.50,k):.86)*amt,sh);
 /* 过了线：卷边亮起一道光，告诉手指可以松了 */glow=exp(-sq((vA-.9)/.75))*uLit*(1.-smoothstep(0.,.18,t));c+=mix(T,vec3(1.),.3)*glow*.30;
 float rim=pow(1.-max(dot(N,V),0.),3.)*.22*amt;c+=mix(T,vec3(1.),.5)*rim*(uDay>.5?.35:1.);

 if(uMat==1){
  float tk=floor(t*30.),b0=floor(P.y/14.),hh=mix(3.,14.,sq(h11(b0*1.9+3.))),row=b0*20.+floor(fract(P.y/14.)*14./hh),ln=h21(vec2(row,3.))*.62+h21(vec2(row,tk))*.16+n4(vec2(P.y*.021,tk*.7)).r*.45;
  if(uShut==0){float x=vA-.35-1.35*ln,tip=exp(-sq(min(x+.02,0.)/.09)),sg=step(.42,h21(vec2(floor(s/11.),row+tk)));/* 断口前头还飘着几截 */a*=mix(1.,max(step(x,0.),sg*step(x,.55)*step(.5,h21(vec2(row,tk+5.)))),k);tip=max(tip,step(0.,x)*.8);c=mix(c,mix(T,vec3(1.),.10+.6*tip*tip),clamp(tip+smoothstep(-1.5,.1,x)*.55,0.,1.)*k);add+=T*tip*.5*k;}
  c*=1.-.12*k*step(.5,fract(P.y/3.));
  if(uShut==1){float b=smoothstep(.02,.2,t);c=mix(c,mix(T,vec3(1.),.82),b*.92);c*=1.+b;}
 }
 if(uMat==2){/* 光：卷过去的那截化成光尘 */
  vec3 W=mix(vec3(.90,.95,1.),vec3(.80,.89,1.),uDay);
  float g=fb(P*vec2(.012,.007)+2.),x;if(uShut==0)x=vA-.55-(g-.5)*1.5;else x=(length((P-uCut.xy)*vec2(1.,.86))-uFr.x+(g-.5)*150.)/90.;
  float lum=smoothstep(-2.1,.25,x),fade=1.-smoothstep(-.25,1.55,x);lum*=lum;c=mix(c,W*mix(1.,.93+.07*n4(P*vec2(.5,.08)).r,.8),lum*k);c+=vec3(.55,.70,1.)*exp(-sq((x+.55)/.42))*.16*k*(1.-uDay);
  float ln=exp(-sq((x-.30)/.045))+.5*exp(-sq((x-.78)/.03));a*=mix(1.,clamp(fade*fade+ln*.55,0.,1.),k);c+=ln*.35*k;
 }
 if(uMat==3){/* 水：冷下来、透出反光，边上碎成沫 */
  c=mix(c,c*vec3(.70,.92,1.03)+T*.10,k*.7);float fr=pow(1.-abs(N.z),2.),ca=caus(P+N.xy*60.,2.+t*3.);c+=mix(T,vec3(1.),.62)*(fr*.60+ca*.55)*k;
  vec2 wp=P+(n4(P*.02).rg-.5)*60.;float f=n4(wp*.036+vec2(0.,-t*2.)).g*.72+n4(wp*.11).b*.28,m;if(uShut==0)m=vA*.42-.28+(f-.5)*.75;else{float sr=n4(vec2(P.x*.050+sin(P.y*.02)*.25,P.y*.0075)).r*.62+n4(vec2(P.x*.13,P.y*.018)+7.).g*.38;m=t*1.75-.72+(sr-.5)*1.15+.42*(.5-P.y/uR.w);}m*=k;float e=smoothstep(.36,.42,m),lc=smoothstep(.10,.37,m);c=mix(c,mix(T,vec3(1.),.45)*(.7+.5*lc),lc*.55);c+=vec3(.9,.97,1.)*exp(-sq((m-.345)/.030))*.8*k;a*=mix(1.,.72,lc)*(1.-e);
  a*=mix(1.,.90,k);
 }
 if(uMat==5){/* 火：先焦、再红、最后没了；火线毛毛糙糙 */
  vec2 nb=uShut==1?vec2(0.,1.):uCurl.xy;float x=dot(P,nb)-uFr.x+rag(P);
  float ch=smoothstep(-92.,-20.,x);c=mix(c,c*vec3(.60,.40,.24)+vec3(.03,.012,0.),ch*k);c=mix(c,vec3(.035,.018,.012),smoothstep(-34.,-7.,x)*k);
  float cr=n4(P*.12).r*n4(P*.31+3.).g;add+=vec3(1.,.25,.04)*smoothstep(-46.,-5.,x)*smoothstep(.30,.46,cr)*k*.9*(.6+.4*sin(t*20.+P.y*.2));
  float r=exp(-sq((x+2.5)/3.6));add+=(vec3(1.,.36,.05)*1.5*exp(-sq((x+5.)/11.))+vec3(1.,.86,.52)*1.5*r)*k;a*=k>.01?smoothstep(1.2,-1.2,x):1.;
 }
 if(uMat==6&&uShut==0&&k>0.){/* 金：页面一格格变成代码，顺着往下流走 */
  vec2 z=vec2(8.4,12.6);float col=floor(P.x/z.x),lg=h11(col*1.3)*120.+70.*n4(vec2(col*.21,1.)).r,x=(s-uFr.x+lg-90.-(P.y/uR.w+.5)*330.)/210.;
  if(x>-.16){float X=max(x,0.),fl=X*X*150.*(.6+.8*h11(col*2.7));vec2 Q=vec2(P.x,P.y-fl),id=floor(Q/z),f=fract(Q/z);float hh=h21(id),tk=floor(t*15.+hh*9.),ch=floor(h21(id+tk*.37)*GLYPHS);vec2 g=(vec2(mod(ch,8.),floor(ch/8.))+vec2(.14+.72*f.x,.04+.92*f.y))/8.;float gl=textureLod(uGl,g,1.2).a,gb=textureLod(uGl,g,3.2).a;
   vec3 C=pgb((id+.5)*z,3.4);float lu=max(dot(C,vec3(.3,.59,.11)),0.);C=mix(mix(T,vec3(1.),.25),C/max(lu,.10)*.62,.55);float hd=exp(-sq((x-.02)/.09)),on=smoothstep(0.,.10,1.02-X*1.02-hh*.62),br=(.62+.75*lu)*(.75+.5*h21(id+tk));
   C=mix(C,mix(T,vec3(1.),.12)*.95,.45);vec3 G=mix(C*br,vec3(1.),hd*.9)*(gl*1.25+gb*.5);float bg=.93*smoothstep(.55,.06,X+.24*hh),kk=smoothstep(-.10,.02,x);vec3 cc=mix(c,mix(vec3(.03,.045,.07),T*.10,.5)+C*lu*.12,kk);c=mix(c,cc,k)*mix(1.,bg,kk)+G*on*kk+mix(T,vec3(1.),.6)*exp(-sq((x+.02)/.03))*.30*k;a*=mix(1.,clamp(max(bg,(gl+gb*.3)*on),0.,1.),kk);}
 }
 if(uMat==6&&uShut==1){float d=1e4;for(int i=0;i<3;i++)d=min(d,abs(P.x-claw(P.y,float(i))));float cu=smoothstep(-6.,30.,uFr.x-P.y);c+=vec3(.75,.85,1.)*exp(-d/1.5)*cu*.9;add+=(vec3(1.,.60,.20)*exp(-d/7.)+vec3(1.,.93,.78)*exp(-d/2.))*cu*exp(-max(uFr.x-P.y,0.)/190.)*1.4;c*=1.-.5*smoothstep(.0,1.,cu)*exp(-d/10.)*.6;}
 if(uMat==10){float d=abs(dot(P-uCut.xy,vec2(-sin(uCut.z),cos(uCut.z)))),r=exp(-d/7.)*smoothstep(0.,.05,t);add+=mix(T,vec3(1.),.45)*r*1.2;float dp=clamp(-vW.z/420.,0.,1.);c=mix(c,T*.20,dp*.9);add+=T*dp*(1.-dp)*1.1;a*=1.-smoothstep(.90,1.,dp);}
 if(uMat==9&&!bk)c=mix(c,c*mix(vec3(1.),T*1.3,.25),k*.5);
 a*=uTm.w;if(a<.004)discard;c=max(c,0.);o=vec4(c*a+add*a,a);
}`;

/** 底下那一页：先垫着下一位的封面和名字，真页面排好了就让开；上面的纸落下来的影子一直留着 */
export const UNDER_VS = `layout(location=0) in vec2 a;${COMMON}out vec2 vP;void main(){vec2 p=(a-.5)*uR.zw;vP=p;gl_Position=proj(vec3(p+uR.xy,0.));gl_Position.z=.999*gl_Position.w;}`;
export const UNDER_FS = `in vec2 vP;${COMMON}${LIGHT}uniform sampler2D uUn;uniform vec3 uPa,uTi;uniform float uBare,uHas,uSha,uDay;out vec4 o;
void main(){vec2 P=vP;float a=edge(P),s=dot(P,uCurl.xy),mx=dot(abs(uCurl.xy),uR.zw*.5),F=uCurl.z,r=uCurl.w,lf=clamp((mx-F)/(r*1.4),0.,1.);
 vec3 c=uHas>.5?texture(uUn,P/uR.zw+.5).rgb:uPa;float k=(1.-uBare)*a;
 /* 影子：贴着纸的地方最深，越往外越淡 */float x=s-F,near=exp(-max(x-r*.75,0.)/(16.+r*.50)),wide=exp(-max(x-r*.75,0.)/(110.+r)),sh=(.42*near+.26*wide)*lf*step(0.,x+r)*uSha;
 if(uMat==5){vec2 nb=uShut==1?vec2(0.,1.):uCurl.xy;float d=dot(P,nb)-uFr.x;vec3 g=vec3(1.,.42,.10)*exp(-abs(d)/70.)*.30*uTm.z*uTm.w;c+=g*k;o=vec4(c*k*(1.-sh)+g*(1.-k)*a,max(k,sh*a+(1.-sh)*k)*1.);o.a=max(o.a,(1.-(1.-k)*(1.-sh))*a);return;}
 o=vec4(c*k*(1.-sh),(1.-(1.-k)*(1.-sh))*a);}`;

/** 碎成一块块的（冰、石头）：每块都有厚度、有磨出来的斜边，自己翻着滚 */
export const BITS_VS_ = `layout(location=0) in vec4 a;/* 位置 x、y，高低，哪一面 */layout(location=1) in vec2 b;/* 这块的正中 */layout(location=2) in vec4 e;${COMMON}${SHAPE}
uniform float uRig,uShade;out vec2 vP;out vec3 vW;flat out vec4 vE;out float vK,vB;
vec3 turn(vec3 v,vec3 x,float g){float c=cos(g),s=sin(g);return v*c+cross(x,v)*s+x*dot(x,v)*(1.-c);}
void main(){vec2 p=a.xy;vec3 c0=curl(b),cx=curl(b+vec2(2.,0.))-c0,cy=curl(b+vec2(0.,2.))-c0;vec3 X=normalize(cx),Z=normalize(cross(cx,cy)),Y=cross(Z,X);
 float th=uMat==7?15.:6.5,h=a.z*th*uRig;vec2 q=p-b;vec3 rigid=c0+X*q.x+Y*q.y+Z*h,soft=curl(p),w;
 float far=length(b-uAt.xy),t=uTm.x,d0=uMat==7?.15:.17,g=max(0.,t-d0-far*(uMat==7?.00026:.00020)-.05*e.x);
 w=mix(soft+Z*h,rigid,uRig)-c0;vec3 ax=normalize(vec3(e.xy-.5,.35*(e.z-.5))+vec3(1e-3)),v;vec2 dir=(b-uAt.xy)/(far+40.);
 float sp=uMat==7?2.4:5.6;w=turn(w,ax,g*(sp+sp*1.3*e.w)*(e.z<.5?-1.:1.));
 /* 冰：崩开、朝着人飞一点，再掉；石头：重，闷着往下塌 */
 if(uMat==7)v=vec3(dir*60.+vec2((e.x-.5)*90.,-70.*e.w),120.*e.y);else v=vec3(dir*(150.+240.*e.x)+vec2(0.,-190.*e.w),260.+620.*e.y*e.y);
 float G=uMat==7?2600.:2150.;vec3 o_=c0+v*g+vec3(0.,G*g*g,0.);
 /* 还没掉的先抖一抖 */if(uMat==7&&g<=0.)o_+=vec3(sin(t*90.+e.x*40.),cos(t*83.+e.y*40.),0.)*1.6*uTm.z*smoothstep(0.,.1,t);
 w+=o_;w.xy+=uR.xy;vK=a.w;vE=e;vP=p;vB=far;if(uShade>.5){float z=max(w.z,0.);w=vec3(w.xy+vec2(.16,.30)*z+3.,-2.);}vW=w;gl_Position=proj(w);if(uShade>.5)gl_Position.z=.99*gl_Position.w;}`;
export const BITS_FS_ = `in vec2 vP;in vec3 vW;flat in vec4 vE;in float vK,vB;${COMMON}${LIGHT}uniform sampler2D uPg;uniform vec3 uTi,uPa;uniform float uDay,uRig,uShade;out vec4 o;${SKIN}
vec3 pg(vec2 p,float l){return textureLod(uPg,clamp(p/uR.zw+.5,.001,.999),l).rgb;}
void main(){dim=mix(.20,uMat==4?.66:.36,uDay);float t=uTm.x,a=edge(vP);if(uShade>.5){o=vec4(0.,0.,0.,uShade-1.)*a;return;}
 vec3 N=normalize(cross(dFdx(vW),dFdy(vW))),V=normalize(eye()-vW);if(dot(N,V)<0.)N=-N;vec3 N0=mix(vec3(0.,0.,1.),N,clamp(uRig*1.4,0.,1.)),c,T=uTi;float top=step(vK,.5)+step(2.5,vK),bev=step(.5,vK)*step(vK,1.5),B=length(vP-uAt.xy);
 if(uMat==4){float fr=creep(vP,B,90.);vec3 ice=mix(vec3(.80,.92,1.),T,.24);vec2 q=vP+(N.xy*26.*uRig+(n4(vP*.06).rg-.5)*15.)*fr*(.35+uRig*.65);c=iced(vP,pg(q,fr*uRig*1.3),fr,B);
  if(vK>2.5)c=mix(c,ice*(.45+.55*c),.45*uRig);else if(top<.5){/* 断面：里头是透的，有气泡和白絮 */float n=n4(vP*.09+vW.xy*.02).r;c=mix(c,mix(T*.55,ice,.45)+ice*.4*n,(bev>.5?.55:.74)*uRig);}
  float f=pow(1.-max(dot(N,V),0.),3.);vec3 rf=reflect(-V,N);float sky=smoothstep(-.3,.9,-rf.y+rf.z*.4),st=smoothstep(.82,.90,-rf.y*.8+rf.x*.35)+.5*smoothstep(.93,.97,rf.x);c=lit(c,N0,V,.78,vec3(.8)*(.3+fr));c+=mix(T,vec3(1.),.65)*(f*.65+bev*.34*max(dot(N,Ld),0.)+sky*.06+st*.42)*uRig;a*=mix(1.,mix(mix(.40,.62,uDay),1.,clamp(f*1.5+bev*.8+st*.8+(1.-top)*.5,0.,1.)),clamp((uRig-.35)*1.5,0.,1.)*smoothstep(.0,.16,t-.20));
 }else{float rk=creep(vP,B,110.);c=stony(vP,pg(vP,0.),rk);if(top<.5){float g=fb(vP*.05+vW.z*.03);vec3 st=mix(vec3(.36,.32,.28),vec3(.60,.54,.47),g)*(.8+.4*n4(vP*.5+vW.z*.4).r)*mix(.86,1.06,uDay);st=mix(st,st*T*1.55,.30);c=mix(c,st*(bev>.5?1.22:.86),uRig);}c=lit(c,normalize(N0+rough(vP+vW.z)*rk*(top>.5?1.:1.6)),V,.92,vec3(.10));}
 a*=uTm.w;if(a<.004)discard;o=vec4(max(c,0.)*a,a);}`;

/** 细碎的：火星、灰、光尘、水珠、冰碴、尘土、羽毛、叶子、铁花。每一粒自己算自己走到哪儿 */
export const DUST_VS = `layout(location=0) in vec4 h;${COMMON}uniform int uKind;uniform float uDpr;out vec2 q;out vec4 vC;flat out vec4 vH;
void main(){vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;q=k;vH=h;float T=uTm.x,ms=uMs;vec2 n=uCurl.xy,m=vec2(-n.y,n.x);vec3 w=vec3(0.);float z=0.,al=0.,ro=0.;vec2 st=vec2(1.);
 vec2 nf=uShut==1?vec2(0.,1.):n,mf=vec2(-nf.y,nf.x);float L=dot(abs(m),uR.zw),b=h.x*.86*ms,g=T-b;/* 什么时候生出来、活了多久 */vec2 nb=uShut==1?vec2(0.,1.):n,mb=vec2(-nb.y,nb.x);float Lb=dot(abs(mb),uR.zw);
 if(uKind==0){/* 火星 */float lf=.30+.45*h.w,s=front(clamp(b/ms+.02,0.,1.));s-=rag(nf*s+mf*(h.y-.5)*Lb);w.xy=nb*(s-14.*h.z)+mb*(h.y-.5)*Lb;w.y-=(150.+330.*h.z)*g+60.*g*g;w.x+=26.*sin(g*9.+h.w*20.)*g*2.;w.z=30.+190.*g*h.w;z=(1.1+2.3*h.z*h.z)*(1.-g/lf);al=step(0.,g)*step(g,lf);ro=g/lf;}
 else if(uKind==1){/* 火苗：跟着火线走 */float s=uFr.x-3.;s-=rag(nf*s+mf*(h.y-.5)*Lb);w.xy=nb*s+mb*(h.y-.5)*Lb;float br=.72+.28*sin(T*19.+h.w*50.);z=(15.+95.*h.z*h.z*h.z*h.z)*br*smoothstep(0.,.12,T);w.y-=z*.80;w.xy+=nb*z*(uShut==1?-.30:.52);w.x+=sin(T*11.+h.x*30.)*4.;st=vec2(.46,1.34);ro=uShut==1?0.:-.62*nb.x;w.z=14.;al=(1.-smoothstep(.88,1.,uTm.y))*step(abs(dot(w.xy,nb)),dot(abs(nb),uR.zw)*.5+20.);}
 else if(uKind==2){/* 灰 */float lf=.55+.4*h.w,s=front(clamp(b/ms,0.,1.));s-=rag(nf*s+mf*(h.y-.5)*Lb);w.xy=nb*s+mb*(h.y-.5)*Lb;w.y-=(70.+110.*h.z)*g;w.x+=30.*sin(g*5.+h.w*9.);w.z=40.*h.w;z=2.5+4.5*h.z;al=.8*step(0.,g)*smoothstep(lf,lf*.5,g);ro=g*5.*(h.w-.5)+h.y*6.;}
 else if(uKind==3){/* 光尘 */float lf=.30+.42*h.w;if(uShut==0){float s=path(b/ms);w.xy=n*(s+uCurl.w*(.5+.7*h.z))+m*(h.y-.5)*L;w.z=uCurl.w*(1.+.6*h.w);w.xy+=n*(30.+150.*h.w)*g;w.y-=(20.+120.*h.z)*g;}else{float an=h.y*6.2832,r0=length(uR.zw)*.5*(.25+.8*h.z),e=clamp(T/(ms*(.45+.35*h.x)),0.,1.);an+=e*e*1.6;w.xy=uCut.xy+vec2(cos(an),sin(an)*1.15)*r0*(1.-e*e*(3.-2.*e));w.z=60.;g=T;lf=ms*(.45+.35*h.x);}
  z=(h.w>.93?7.:1.1+1.7*h.z)*(1.-g/lf*.7);al=step(0.,g)*step(g,lf)*(.55+.45*sin(T*30.+h.y*40.));}
 else if(uKind==4){/* 水珠 */float lf=.42+.3*h.w;vec2 v;if(uShut==0){float s=path(b/ms);w.xy=n*(s+uCurl.w*.9)+m*(h.y-.5)*L;w.z=uCurl.w;v=n*(60.+260.*h.z)+vec2(0.,-120.-260.*h.w);}else{g=T-.10-.42*h.x;w.xy=vec2((h.y-.5)*uR.z,(h.w-.5)*uR.w*.95);v=vec2((h.z-.5)*120.,220.*h.z);w.z=20.;}w.xy+=v*g+vec2(0.,1100.*g*g);vec2 vv=v+vec2(0.,2200.*g);ro=atan(vv.x,vv.y);z=2.+4.6*h.z*h.z;st=vec2(1.,1.+min(length(vv)/900.,.9));al=step(0.,g)*smoothstep(lf,lf*.7,g);}
 else if(uKind==5){/* 冰碴 */g=T-.17-.10*h.x;vec2 p0=vec2((h.y-.5)*uR.z,(h.z-.5)*uR.w),d=(p0-uAt.xy)/(length(p0-uAt.xy)+60.);w.xy=p0+(d*(140.+300.*h.w)+vec2(0.,-170.*h.x))*g+vec2(0.,1500.*g*g);w.z=20.+(200.+500.*h.w)*g;z=1.6+3.8*h.w*h.x;ro=h.y*9.+g*16.*(h.z-.5);al=step(0.,g)*smoothstep(.62,.4,g);}
 else if(uKind==6){/* 尘土 */g=T-.24-.24*h.x;w.xy=vec2((h.y-.5)*uR.z*1.1,uR.w*(.5-.62*h.z*h.z)-60.*g);w.x+=(h.w-.5)*150.*g;w.z=60.*h.w;z=(30.+66.*h.w)*(.45+1.6*min(g,.5));al=step(0.,g)*.42*smoothstep(0.,.08,g)*smoothstep(.56,.12,g);ro=h.x*6.+g;}
 else if(uKind==7){/* 羽毛 */g=T-.05-.20*h.x;float e=clamp(g/.62,0.,1.);vec2 p0=uShut==1?vec2(-uR.z*.55,(h.y-.2)*uR.w*.7):n*uR.z*.62+m*(h.y-.5)*L,go=uShut==1?vec2(uR.z*1.5,-uR.w*.62):vec2(-n.x*uR.z*1.6,-uR.w*.26);w.xy=p0+go*(e*.4+.6*e*e)*(.7+.5*h.z);w.y+=26.*sin(e*8.+h.w*9.);w.z=60.+240.*h.w;z=15.+14.*h.z;ro=(uShut==1?.9:-n.x*1.35)+.7*sin(e*6.+h.y*20.);st=vec2(.30+.12*sin(e*9.+h.x*20.),1.);al=step(0.,g)*smoothstep(1.,.86,e);}
 else if(uKind==8){/* 叶子 */float s;if(uShut==0){s=path(b/ms);w.xy=n*(s+uCurl.w*sin(h.z*6.))+m*(h.y-.5)*L;}else{s=path(b/ms);w.xy=n*(s+uCurl.w)+m*(h.y-.5)*L;}float lf=.46+.3*h.w;w.z=uCurl.w*(1.6+.6*h.z)+120.*g*h.w;w.x+=(h.w-.5)*170.*g+n.x*50.*g;w.y+=(-130.*h.z)*g+430.*g*g;z=7.5+8.*h.z;ro=h.x*20.+g*6.*(h.w-.5);st=vec2(.35+.65*abs(cos(g*7.+h.y*9.)),1.);al=step(0.,g)*smoothstep(lf,lf*.75,g);}
 else if(uKind==9){/* 铁花 */b=.22*h.x;g=T-b;float y=mix(-uR.w*.5,uR.w*.5,b/.22),i=floor(h.y*2.999),v=y/uR.w;w.xy=vec2(uCut.x+(i-1.)*62.*(1.+.35*v)-v*uR.w*.24+16.*sin(v*2.6+.4),y);vec2 vv=vec2((h.z-.5)*760.,-120.-420.*h.w);w.xy+=vv*g+vec2(0.,900.*g*g);vv.y+=1800.*g;w.z=50.+500.*g*h.w;float lf=.18+.24*h.w;ro=atan(vv.x,vv.y);st=vec2(1.,3.+length(vv)*.012);z=.75+.75*h.z;al=step(0.,g)*step(g,lf);vH.w=g/lf;}
 else if(uKind==10){/* 被缝吸走的碎光 */vec2 d=vec2(cos(uCut.z),sin(uCut.z)),mm=vec2(-d.y,d.x);g=T-.10-.32*h.x;float e=clamp(g/.34,0.,1.),ee=e*e;w.xy=uCut.xy+d*(h.y-.5)*length(uR.zw)*.86*(1.-.4*ee)+mm*(h.z-.5)*2.*200.*(1.-ee);w.z=60.*(1.-ee)-120.*ee;z=(1.6+3.4*h.w)*(1.-ee*.7);ro=T*7.+h.x*9.;al=step(0.,g)*step(e,.999)*smoothstep(0.,.15,e);}
 else{/* 飞出来的字 */b=h.x*.62*ms;g=T-b;float s=front(b/ms),lf=.36;w.xy=n*(s-40.*h.w)+m*(h.y-.5)*L;w.y+=(40.+190.*h.z)*g;w.z=30.+520.*g*h.w;z=6.5+6.*h.z;al=step(0.,g)*smoothstep(lf,0.,g);vH.z=h.z*7.3;}
 float c=cos(ro),s_=sin(ro);vec2 d=k*z*st;if(uKind==0||uKind==3||uKind==6)c=1.,s_=0.;d=vec2(d.x*c+d.y*s_,-d.x*s_+d.y*c);w.xy+=uR.xy+d;vC=vec4(ro,z,g,al*uTm.w);gl_Position=al<=0.?vec4(2.,2.,2.,1.):proj(w);}`;
export const DUST_FS = `in vec2 q;in vec4 vC;flat in vec4 vH;${COMMON}uniform int uKind;uniform vec3 uTi;uniform float uDay;uniform sampler2D uGl;out vec4 o;
void main(){float r=length(q),a=0.;vec3 c=vec3(1.);float al=vC.w,ad=0.;
 if(uKind==0){float f=vC.x;a=exp(-r*r*3.2);c=mix(vec3(1.,.90,.58),vec3(1.,.30,.05),clamp(f*1.3,0.,1.));ad=.55;}
 else if(uKind==1){float y=q.y*.5+.5,t=uTm.x;vec2 x=vec2(q.x*(1.+.9*(1.-y)*(1.-y)),y);float n=n4(vec2(q.x*1.7+vH.w*40.,y*2.2+t*6.5+vH.x*30.)).r-.5;x.x+=n*.9*(1.-y);float b=smoothstep(1.,.15,abs(x.x)*1.7+(1.-y)*(.75+n))*smoothstep(0.,.22,1.-y+.18)*smoothstep(1.02,.72,y);a=b*.86;c=mix(vec3(.95,.20,.03),vec3(1.,.78,.32),smoothstep(.25,.95,b*y+.15));c=mix(c,vec3(1.,.95,.76),smoothstep(.74,1.,b*y*1.2));ad=.45;}
 else if(uKind==2){float d=max(abs(q.x)+.35*abs(q.y),abs(q.y))+.4*(n4(q*2.+vH.xy*50.).r-.5);a=smoothstep(.72,.55,d);c=mix(vec3(.10,.08,.08),vec3(1.,.34,.08),smoothstep(.35,.62,d)*max(0.,1.-vC.z*3.));}
 else if(uKind==3){float b=exp(-r*r*(vC.y>5.?9.:3.));if(vC.y>4.5)b+=.9*exp(-abs(q.x)*22.)*exp(-abs(q.y)*2.6)+.9*exp(-abs(q.y)*22.)*exp(-abs(q.x)*2.6);a=min(b,1.);c=mix(vec3(.93,.97,1.),vec3(.55,.70,.98),uDay*.75);ad=.5*(1.-uDay);}
 else if(uKind==4){a=smoothstep(1.,.86,r);vec3 N=vec3(q,sqrt(max(1.-r*r,0.)));float s=pow(max(dot(N,normalize(vec3(-.45,-.6,.66))),0.),22.),f=pow(1.-N.z,2.);c=mix(uTi,vec3(1.),.55)*(.55+.55*f)+s*1.3+.25*smoothstep(.2,1.,q.y)*vec3(.8,.95,1.);a*=.34+.5*f+s;a=min(a,1.);}
 else if(uKind==5){vec2 p=q;float d=max(max(-p.y-.45,p.y*.5+abs(p.x+.1)*.95-.42),-1.);a=smoothstep(.05,-.05,d);float s=pow(abs(sin(vC.x*1.7+vH.w*7.)),14.);c=mix(vec3(.80,.92,1.),uTi,.22)*(.72+.35*step(0.,p.x))+s*1.1;a*=.92;}
 else if(uKind==6){float n=n4(q*1.7+vH.xy*60.+vC.z).r*.65+n4(q*4.3+vH.zw*40.).g*.35;a=smoothstep(1.,.15,r+.55*(n-.45))*.9;c=mix(vec3(.46,.41,.37),vec3(.78,.72,.65),n)*mix(.72,1.06,uDay);}
 else if(uKind==7){/* 一根飞羽：有羽轴，两边一宽一窄，边上有小缺口 */vec2 p=q;float y=p.y*.5+.5,bend=.22*sin(y*2.4);p.x+=bend;float w=(p.x>0.?.86:.50)*pow(max(sin(clamp(y*.93+.05,0.,1.)*PI),0.),.55)*(1.-.25*y),d=abs(p.x)-w,nk=smoothstep(.93,1.,sin(p.y*9.+p.x*5.+vH.x*9.))*.16;a=smoothstep(.07,-.03,d+nk);float bb=.86+.14*sin((p.y*1.+abs(p.x)*1.4)*52.),sh=exp(-abs(p.x)*22.);vec3 wt=vec3(.93,.96,1.),bl=vec3(.10,.11,.15);c=(vH.z>.72?bl:wt)*bb*(.80+.2*step(0.,p.x))+sh*.12;a=max(a*.97,smoothstep(.07,.03,abs(p.x))*step(y,1.)*step(.02,y)*.95);}
 else if(uKind==8){float y=q.y*.5+.5,w=.86*pow(max(sin(clamp(y,0.,1.)*PI),0.),.8)*(1.05-.55*y),d=abs(q.x)-w;a=smoothstep(.07,-.05,d);float v=smoothstep(.07,.0,abs(q.x))+.5*smoothstep(.16,.0,abs(fract((y-abs(q.x)*.42)*6.)-.5)-.32);vec3 g=mix(uTi*vec3(.52,.60,.40),uTi*vec3(1.02,.92,.60),vH.z);c=g*(.72+.36*step(0.,q.x))+v*.13;c=mix(c,vec3(.80,.68,.28),step(.86,vH.w)*.6);}
 else if(uKind==9){a=exp(-q.x*q.x*4.)*smoothstep(-1.,.9,q.y)*smoothstep(1.,.8,q.y);c=mix(vec3(1.,.95,.80),vec3(1.,.42,.08),vH.w);ad=.6;}
 else if(uKind==10){vec2 p=q;float d=max(abs(p.x)*1.2+p.y*.6,-p.y)-.5;a=smoothstep(.08,-.08,d);c=mix(uTi,vec3(1.),.35+.5*vH.z);ad=.3;}
 else{float ch=floor(vH.x*GLYPHS);vec2 g=(vec2(mod(ch,8.),floor(ch/8.))+q*vec2(.42,.46)+.5)/8.;a=texture(uGl,g).a;c=mix(uTi,vec3(1.),.55+.4*vH.w);ad=.2;}
 a*=al;o=vec4(c*a,a*(1.-ad));}`;

/** 一条条的带子：电弧、风丝、藤、裂隙。形状在外头算好，这里只管颜色 */
export const BAND_VS_ = `layout(location=0) in vec4 a;/* x、y、z，横着的哪边 */layout(location=1) in vec4 b;/* 亮几成、哪一种、顺着走到哪儿、多宽 */${COMMON}out vec4 vB;out float vS;void main(){vS=a.w;vB=b;gl_Position=proj(vec3(a.xy+uR.xy,a.z));}`;
export const BAND_FS_ = `in vec4 vB;in float vS;${COMMON}uniform vec3 uTi;uniform float uDay;out vec4 o;
void main(){float x=vS,k=vB.x*uTm.w,y=vB.y;vec3 T=uTi;
 if(y<.5){/* 电弧：中间一根白的细芯，外头一层薄光 */float w=max(vB.w,1.),px=abs(x)*w,cr=smoothstep(1.7,.5,px),g=exp(-px*px/(w*w*.10));vec3 c=mix(T,vec3(1.),.35)*g*.62+vec3(1.)*cr;float a=clamp(g*.55+cr,0.,1.);if(uDay>.5)c=mix(T*.72,vec3(1.),cr)*a;o=vec4(c*k,a*k*(uDay>.5?1.:.55));}
 else if(y<1.5){float g=exp(-x*x*5.);vec3 c=mix(vec3(.90,.96,1.),T*.8,uDay*.8);o=vec4(c*g*k,g*k*.8);}
 else if(y<2.5){/* 藤：当成圆的来打光 */float z=sqrt(max(1.-x*x,0.)),d=clamp(.35+.75*z-.38*x,0.,1.3),n=n4(vec2(vB.z*.16,x*2.)).r;vec3 c=mix(vec3(.30,.24,.14),T*vec3(.62,.82,.48),.55)*d*(.75+.5*n)+pow(z,9.)*.10;float a=smoothstep(1.,.86,abs(x))*k;o=vec4(c*a,a);}
 else{/* 裂隙：里头是空的，边上一圈光 */float e=1.-abs(x),n=n4(vec2(vB.z*.03,uTm.x*4.)).r;vec3 c=vec3(.012,.006,.03)+T*.14*n4(vec2(vB.z*.02+uTm.x*2.,x*3.)).g;float r=exp(-e*vB.w*.16),h=exp(-e*vB.w*.7);c+=mix(T,vec3(1.),.25)*r*.95*(.6+.7*n)+vec3(1.)*h*.8;float a=smoothstep(0.,.05,e)*k;o=vec4(c*a,a);}}`;
