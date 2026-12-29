// 体积光、火、烟、水、冰、闪电、黑洞……一种一段，全在显卡里一个像素一个像素地算。
// 坐标 p：以主角为圆心、主角的半径为 1，y 朝上。cA 主色，cB 副色，cW 烧到发白的那种亮色。
// uG：有多旺（平时 0.5～1，蓄力往上走，放出来能到 2）；uQ：放出来以后走到几成；uK：浓淡；uX、uY：各种自己的参数。
// 亮度不封顶（最亮能到 6、7），后面统一做泛光和压暗，所以中间亮得发白、往外还有颜色。

export const FIELD_VS = `layout(location=0) in vec2 a;uniform vec2 uO,uS;uniform float uR,uRo;out vec2 p;out vec2 uv;void main(){uv=a*.5+.5;p=(uv*uS-uO)/uR;float c=cos(uRo),s=sin(uRo);p=mat2(c,-s,s,c)*p;gl_Position=vec4(a,0.,1.);}`;

const COMMON = `in vec2 p;in vec2 uv;out vec4 o;
uniform sampler2D uN,uGl;uniform float uT,uQ,uG,uK,uSd;uniform vec3 cA,cB,cW;uniform vec4 uX,uY;uniform vec2 uE;
#define TAU 6.2831853
#define S(a,b,x) smoothstep(a,b,x)
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec4 n4(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.);}
const mat2 M2=mat2(1.6,1.2,-1.2,1.6);
float fb3(vec2 x){float v=.5*n1(x);x=M2*x+3.7;v+=.25*n1(x);x=M2*x+3.7;return (v+.125*n1(x))*1.14;}
float fbm(vec2 x){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n1(x);x=M2*x+3.7;a*=.5;}return v*1.03;}
float ridge(vec2 x){float v=0.,a=.5;for(int i=0;i<4;i++){float n=1.-abs(n1(x)*2.-1.);v+=a*n*n;x=M2*x+1.9;a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(float n){return fract(sin(n*91.7+uSd*17.)*4375.5);}
vec2 h2(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3)))+uSd*7.)*43758.5);}
vec3 ramp(float x){x=max(x,0.);vec3 c=mix(cA*.35,cA,S(.02,.4,x));c=mix(c,cB*1.25,S(.35,.75,x));c=mix(c,cW*1.9,S(.72,1.25,x));return c*x*1.9;}
vec4 voro(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;vec2 id=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),q=g+h2(n+g)*.86+.07-f;float d=dot(q,q);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b)-sqrt(a),h2(id+3.3));}
float ln(float d,float w){return w*w/(d*d+w*w);}
`;

export const FIELDS: Record<string, string> = {
  /** 会翻滚、被中间的光照亮的烟云。uX：疏密、压扁、收多紧、挡住后面几成 */
  mist: `void main(){vec2 q=p*uX.x+uSd*9.;float t=uT*.17;vec2 w=vec2(fb3(q+t),fb3(q+vec2(5.2,1.3)-t*.8));float d=fbm(q+2.7*w+vec2(t*.5,-t));float e=fb3(q*2.3-2.*w.yx+t);
float r=length(p*vec2(1.,uX.y)),f=exp(-r*r*uX.z),s=S(.32,.86,d);vec3 c=mix(cA,cB,S(.36,.66,w.x))*s*s*1.3+cW*pow(s*e*1.25,4.)*2.;c*=.55+exp(-r*2.1)*uG*2.3;o=vec4(c*f*uK,s*f*uX.w*uK);}`,

  /** 火。uX.x：0 一柱、1 贴着底边一排、2 一圈往外烧；uX.y 窜多快 */
  fire: `float fl(vec2 q,float t){vec2 w=vec2(fb3(q*1.6+vec2(uSd*5.,-t*.9)),fb3(q*1.6+vec2(4.,-t*1.15)))-.5;return fbm(q*vec2(2.1,1.15)+w*1.7+vec2(0.,-t*1.7));}
void main(){float t=uT*uX.y,f;
if(uX.x<.5){vec2 q=p;q.y+=1.;float h=q.y/(2.3*uG+.01),n=fl(q,t);float w=(.62*uG+.12)*(1.-h*.42);float x=(q.x+(n1(vec2(q.y*1.4-t*1.8,uSd*9.))-.5)*h*1.2)/w;f=(1.-x*x)*1.12-h*1.25+(n-.46)*2.5*(.5+h*1.1);f*=S(-.06,.34,q.y-x*x*.22);}
else if(uX.x<1.5){vec2 q=vec2(p.x,p.y+uE.y);float n=fl(q*1.25,t);f=.62-q.y/(1.5*uG)+(n-.5)*2.4;f*=(.55+.75*n1(vec2(q.x*.9+t*.2,3.)))*S(.04,.5,uG);}
else{float r=length(p),a=atan(p.y,p.x),R=uX.z;vec2 q=vec2(cos(a),sin(a))*2.4;float n=fbm(q*1.3+vec2(r*1.6-t*2.,t*.4)),m=fbm(q*2.6-r*2.2+t);f=1.-abs(r-R)/(uX.w*(.45+n*1.3))+(m-.5)*1.5;f*=uG;}
o=vec4(ramp(f)*uK,clamp(f,0.,1.)*.35*uK);}`,

  /** 炸开的火球：里面烧着，外面卷着烟 */
  boom: `void main(){float r=length(p),R=uX.x*(1.-pow(1.-uQ,4.)),a=atan(p.y,p.x);vec2 q=p/max(R,.05);float t=uT*.6;vec2 w=vec2(fb3(q*2.+uSd*9.+t),fb3(q*2.+4.-t))-.5;float n=fbm(q*2.2+w*2.2),m=fbm(q*5.+w*3.-t);
float d=1.-r/max(R,.05)+(n-.5)*1.15;float hot=clamp(1.-uQ*1.5,0.,1.);float f=d*(.35+1.7*hot)+(m-.5)*.8*hot;vec3 c=ramp(f*S(0.,.25,d))*(.25+hot*1.3);
float sm=S(.02,.4,d)*(1.-hot*.7);vec3 lit=mix(cA*.05,cB*.32,S(.35,.75,n+q.y*.12))*sm;o=vec4((c+lit*(1.-uQ))*uK,sm*(1.-uQ)*.8*uK);}`,

  /** 黑洞：吸积盘、被弯过来的光、中间一点光都逃不出来 */
  hole: `void main(){float sc=uX.x;vec2 u=p/sc;u=rot(uX.y)*u;float r=length(u),sh=.46;
float bend=1.+.22/(r*r+.12);vec2 q=vec2(u.x,u.y/uX.z);float d=length(q),a=atan(q.y,q.x),sw=a*1.+3.2/(d+.25)-uT*1.7;
float n=fbm(vec2(cos(sw),sin(sw))*2.4+d*3.1),n2=ridge(vec2(sw*1.9,d*7.-uT*.3));float band=S(.6,.86,d)*exp(-max(d-.86,0.)*1.5);
float dop=1.-.42*u.x/max(d,.4);float disk=band*(.12+1.7*n*n*n+.75*n2*n2)*dop*dop;
float front=step(u.y,.0);disk*=mix(S(sh-.02,sh+.05,r),1.,front);
float up=atan(u.y,u.x)-uT*.8;float lens=S(sh-.01,sh+.03,r)*exp(-(r-sh)*7.)*(.45+1.2*fb3(vec2(cos(up),sin(up))*3.+r*5.));float ring=exp(-abs(r-sh-.02)*46.);
vec3 c=mix(cA,cB,S(.9,2.,d))*disk*1.7+cW*pow(min(disk,1.6),2.4)*.4+mix(cA,cW,.5)*lens*1.5+cW*ring*2.;
float halo=exp(-r*1.5)*.32;c+=cA*halo;float dark=S(sh+.02,sh-.03,r)*(1.-front*min(disk*2.,1.));o=vec4(c*uG*uK*(1.-dark),dark*uK);}`,

  /** 小小一道空间裂隙：折线撕开的口子，断口往里退两层，里头是另一片天，边上带几条支缝。uX：半长、半宽、朝哪边斜 */
  tear: `float pl(float x,float s){float i=floor(x),f=x-i;return mix(h1(i+s*13.),h1(i+1.+s*13.),f);}
float md(float x){return uX.x*(.20*(pl(x*2.6+20.,1.)-.5)+.07*(pl(x*8.+40.,2.)-.5));}
float lp(float x,float s){float q=max(0.,1.-abs(x));return uX.y*pow(q,.72)*(.55+.9*pl(x*4.+30.+s*50.,3.)+.4*(pl(x*13.+60.+s*50.,4.)-.5));}
void main(){vec2 e=rot(uX.z)*p;float L=max(uX.x,.001),x=e.x/L,aa=fwidth(e.y)*1.2+1e-5,y=e.y-md(x),s=step(0.,y),d=abs(y)-lp(x,s);if(abs(x)>=1.)d=max(d,(abs(x)-1.)*L);
if(abs(x)>1.5||abs(e.y)>L*.75){o=vec4(0.);return;}float in_=S(aa,-aa,d);vec3 c=vec3(0.);
if(in_>0.){vec2 q=e/L;float n=fbm(q*1.7+vec2(uT*.10,uSd)),m=fb3(q*3.6-vec2(uSd,uT*.16)+n*2.);c=mix(cB*.6,vec3(.80,.18,.72),m)*pow(n*1.42,4.)*.55+cW*pow(n*m*2.3,5.)*.35;vec2 g=q*9.+vec2(uT*.35,0.),id=floor(g),h=h2(id);c+=cW*step(.72,h.y)*exp(-length(fract(g)-.2-h*.6)*16.)*(.6+.4*sin(uT*3.+h.x*40.))*1.6;
for(int k=2;k>=1;k--){float f=float(k)*.5,d2=abs(y)-lp(x,s)*(1.-.42*f)-L*.02*(pl(x*7.+float(k)*17.,6.)-.5),o2=S(-aa,aa,d2);c=mix(c,mix(cB*.10,cB*.03,f)*(.6+.9*pl(x*15.+float(k)*5.,7.))*(s>.5?1.4:.6),o2);c+=mix(cA,cW,.25)*exp(-abs(d2)/aa)*(.55-.38*f);}}
float al=0.;for(int j=0;j<5;j++){float f=float(j),h=h1(f*7.+51.),h_=h1(f*7.+61.),up=mod(f,2.)*2.-1.,sx=-.78+1.56*(f+.2+.6*h)/5.;vec2 b=e-vec2(sx*L,md(sx)+up*lp(sx,step(0.,up))*.85);float an=up*(.7+.9*h_),l=L*(.16+.24*h_);vec2 D=vec2(cos(an)*(h>.5?1.:-1.),sin(an));float u=dot(b,D)/l,v=b.x*-D.y+b.y*D.x-l*.22*(pl(u*4.+f*9.,8.)-pl(f*9.,8.));if(u<0.||u>1.)continue;float hw=uX.y*.10*(1.-u),de=abs(v)-hw;al=max(al,S(aa,-aa,de));c+=(mix(cA,cW,.45)*exp(-abs(de)/aa)*.6+cA*exp(-max(de,0.)/(L*.05))*.06)*(1.-u)*(1.-in_);}
float ed=exp(-abs(d)/(aa*1.1))*step(abs(x),1.),hz=exp(-max(d,0.)/(uX.y*.55+.004))*S(1.25,.6,abs(x))*(1.-in_);c+=mix(cA,cW,.8)*ed*(.8+.7*s)+cA*hz*.20;o=vec4(c*uG*uK,clamp(in_+al*.9,0.,1.)*uK);}`,

  /** 旋涡星系 */
  spiral: `void main(){vec2 u=rot(uX.y)*p/uX.x;u.y/=uX.z;float r=length(u),a=atan(u.y,u.x),w=uT*uY.x;vec2 q=rot(-w-1.6*log(r+.12))*u;float n=fbm(q*3.4+uSd*9.),m=fb3(q*8.);
float arm=pow(.5+.5*cos(a*2.+log(r+.08)*5.4-w*2.),2.2);float body=exp(-r*1.35);float d=arm*body*S(.02,.42,r)*(.18+2.4*n*n);float dust=S(.62,.3,n)*arm*S(.15,.5,r);
vec3 c=mix(cA,cB,S(.3,.62,m))*d*2.6;c+=vec3(1.,.42,.62)*pow(n*m*1.9,5.)*arm*body*3.;c*=1.-dust*.6;float cz=uX.x*uX.x;float core=exp(-r*r*(40.+cz*26.))*3.2+exp(-r*(6.5+uX.x*2.2))*.95;c+=mix(cW,vec3(1.,.86,.66),.5)*core;o=vec4(c*uG*uK,0.);}`,

  /** 空间裂口：里头是另一片星空，边上烧着光。uX.x 张多大、uX.y 高 */
  rift: `void main(){vec2 u=p;float y=u.y/uX.y,j=(n1(vec2(u.y*3.4,uT*.6))-.5)*.34+(n1(vec2(u.y*11.,uT*1.3+4.))-.5)*.12;float w=uX.x*uG*pow(max(0.,1.-y*y),.8)*(.75+.5*n1(vec2(u.y*2.2,7.)));if(uX.z>.5){j=0.;w=uX.x*uG*sin(clamp((u.y-uX.w)/1.6,0.,1.)*1.5708)*sqrt(max(.03,1.-y*y));}float d=abs(u.x-j)-w;
vec3 c=vec3(0.);float in_=S(.02,-.03,d)*step(abs(y),1.);
vec2 q=(u-vec2(j,0.))*1.6;float z=fract(uT*.12);for(int i=0;i<3;i++){float k=fract(z+float(i)/3.),s=mix(5.,.7,k);vec2 g=q*s+float(i)*7.3,id=floor(g);vec2 h=h2(id);float b=exp(-length(fract(g)-.2-h*.6)*mix(18.,9.,h.x))*step(.55,h.y);c+=mix(cB,cW,h.x)*b*k*(1.-k)*9.;}
float n=fbm(q*1.1+vec2(uT*.1,0.)),m=fbm(q*2.+n*2.);c+=mix(cA,cB,m)*pow(n,2.)*2.2;c*=in_;
float e=exp(-abs(d)*26.)*2.6+exp(-abs(d)*7.)*.55;e*=S(1.08,.9,abs(y));c+=mix(cA,cW,exp(-abs(d)*30.))*e*(.6+.7*n1(vec2(u.y*7.,uT*4.)));
vec4 v=voro(p*2.1+uSd*5.);float cr=exp(-v.y*34.)*exp(-max(d,0.)*(2.6-uG))*S(.0,.3,d);c+=cA*cr*1.6*uG;o=vec4(c*uK,in_*uK*.9);}`,

  /** 冰晶：一根根棱柱从中间长出来，有明暗两面 */
  ice: `void main(){float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0.);float al=0.;
for(int l=0;l<3;l++){float fl=float(l),n=uX.x+fl*4.,aa=a+fl*.7+uX.y,k=floor(aa/TAU*n+.5),da=(aa/TAU*n-k)*TAU/n;float h=h1(k+fl*31.),h_=h1(k*3.1+fl*7.);float L=(.55+.95*h)*uG*(1.-fl*.18);da+=(h_-.5)*.12;vec2 q=vec2(cos(da)*r,sin(da)*r);
float w=(.055+.07*h_)*(1.+fl*.2),t=q.x/L,wd=w*S(0.,.12,t)*(t<.72?1.:max(0.,(1.-t)/.28));float s=abs(q.y)/max(wd,1e-4);if(s<1.&&t>0.&&t<1.){float side=step(0.,q.y),fc=mix(.28,.95,side)*(.7+.5*n1(vec2(q.x*7.+k*3.,q.y*20.)));float ed=S(.8,1.,s)+S(.12,0.,abs(q.y)/w)*.7;float gl=pow(.5+.5*sin(q.x*5.-uT*2.4+k),16.);vec3 b=mix(cA*.55,cW,fc*.62)*fc*.75+cW*(ed*.85+gl*1.5)+cB*.35*(1.-t);float vis=.55+.45*(1.-fl*.3);c=mix(c,b*vis,.86);al=max(al,.62);}else{c+=cA*exp(-max(abs(q.y)-wd,0.)*26.)*step(t,1.)*step(0.,t)*.05;}}
float core=exp(-r*r*9.)*2.2;c+=cW*core*uG;float fr=ridge(p*3.4+uSd*3.);c+=mix(cA,cW,.5)*pow(fr,4.)*exp(-r*1.3)*.9*uG;o=vec4(c*uK,al*uK);}`,

  /** 六角雪晶：六面对称，一层层长出枝杈 */
  flake: `float seg(vec2 q,vec2 a,vec2 b){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
void main(){vec2 u=rot(uX.y)*p/uX.x;float r=length(u),a=atan(u.y,u.x);a=abs(mod(a+TAU/12.,TAU/6.)-TAU/12.);vec2 q=vec2(cos(a),sin(a))*r;float g=uG;float d=seg(q,vec2(0.),vec2(g,0.));for(int i=1;i<6;i++){float f=float(i)*.17+.06*h1(float(i));float l=(.42-.3*f)*(.6+.6*h1(float(i)+4.))*S(f,f+.25,g);if(l>.01)d=min(d,seg(q,vec2(f*1.,0.),vec2(f+l*.5,l*.866)));}
float hx=abs(max(q.x*.866+q.y*.5,q.y)-.26);d=min(d,hx+(1.-S(0.,.3,g)));float li=ln(d,.011)*1.5+ln(d,.045)*.35;float sp=.6+.6*n1(u*9.+uT*.7);vec3 c=mix(cA,cW,.65)*li*sp*S(1.06,.98,r/max(g,.01)*.98);c+=cA*exp(-r*2.4)*.35;o=vec4(c*uK*S(0.,.2,g),0.);}`,

  /** 玻璃上的一枝真霜花（烤好的冰晶纹路），从角上往外长。uX.x 多大、uX.y 转多少；uG 长到几成；uY 手指捂化的那一块：xy 在哪儿、z 化了几成、w 多大 */
  fern: `float ar(vec2 d,float an){d=rot(an)*d;if(max(abs(d.x),abs(d.y))>.985)return 0.;return texture(uGl,(d*.5+.5)*288./vec2(680.,288.)).r;}
float ic(vec2 d,float l){float q=uG*1.25;return max(ar(d,uX.y)*S(q,q-.24,l),.8*ar(d/.62,uX.y+.52)*S(q*.7,q*.7-.24,l));}
void main(){vec2 d=p/uX.x;float l=length(d);if(l>1.05){o=vec4(0.);return;}d+=(vec2(n1(d*7.+uSd),n1(d*7.+uSd+9.))-.5)*.05;l*=1.+.16*n1(d*9.);
float e=1.3*max(length(vec2(dFdx(p.x),dFdy(p.x))),1e-4)/uX.x,h=ic(d,l),m=n1(p*31.)*.55+n1(p*83.)*.45;vec2 g=vec2(ic(d+vec2(e,0.),l)-h,ic(d+vec2(0.,e),l)-h);
vec3 N=normalize(vec3(-g*2.6,1.)),Li=normalize(vec3(-.5,.72,.45));float df=max(dot(N,Li),0.),sp=pow(max(dot(N,normalize(Li+vec3(0.,0.,1.))),0.),26.);
float bl=1.-uY.z*S(uY.w,uY.w*.45,length(p-uY.xy)+.12*uY.w*(m-.5)),hz=S(.62,.0,l)*S(0.,.3,uG)*(.35+.65*m);float al=clamp(pow(h,.85)*1.15*S(1.02,.55,l)+hz*.34,0.,.94)*bl*uK;
o=vec4(vec3(.72,.89,1.)*(.13+1.15*df*df)*al+cW*sp*h*1.1*bl*uK,al);}`,

  /** 碎玻璃 / 水晶墙 / 镜面。uX：格子大小、炸多散、有多反光、转角 */
  glass: `void main(){float r=length(p);vec2 u=rot(uX.w)*p;float push=uX.y;u=u*(1.-push*.42/(r+.35));vec4 v=voro(u*uX.x+uSd*3.);float id=v.z;vec2 nn=v.zw*2.-1.;float t=uT*.9;
float fac=pow(max(0.,dot(normalize(vec3(nn*.9,1.)),normalize(vec3(cos(t+id*3.)*.8,sin(t*.8)*.8,1.)))),22.);float ed=exp(-v.y*30.),ed2=exp(-v.y*8.);float on=S(uG*2.2+.12,uG*2.2-.3,r+v.w*.4);float gone=step(push*.9,.3+v.w);
vec2 s=u*2.6+nn*1.6;float refl=n1(s+t*.2)*.6+.4*n1(s*2.7);vec3 c=mix(cA,cB,id)*(.1+.34*refl*uX.z)+cW*fac*1.5*uX.z+mix(cA,cW,.6)*(ed*1.7+ed2*.24);o=vec4(c*on*gone*uK,on*gone*.3*uK*uX.z);}`,

  /** 从高处照下来的一束束光 + 一根光柱。uX：光源高低、散多开、光柱粗细（0 就没有）、光束浓淡 */
  beam: `void main(){vec2 s=vec2(0.,uX.x);vec2 d=p-s;float r=length(d),a=atan(d.x,-d.y);float n=n1(vec2(a*9.+uSd*7.,uT*.22))*n1(vec2(a*23.-uT*.17,4.))*1.9+.25*n1(vec2(a*51.,uT*.4));float fan=S(uX.y,uX.y*.25,abs(a));vec3 c=mix(cA,cW,.35)*n*fan*exp(-r*.32)*uX.w*1.4;
if(uX.z>0.){float w=uX.z*uG,x=abs(p.x),fl=.82+.3*n1(vec2(p.x*9.,p.y*1.6-uT*5.)),y=S(-1.7,-1.1,p.y);c+=(cW*3.2*exp(-x*x/(w*w*.09))+mix(cA,cW,.4)*1.35*exp(-x/w*2.4)+cA*.4*exp(-x/w*.8))*fl*mix(.35,1.,y);float g=exp(-sq((p.y+1.15)*5.))*exp(-x*1.5/max(w*3.,.2));c+=mix(cA,cW,.6)*g*1.9;}
o=vec4(c*uK,0.);}`,

  /** 能量球 / 护罩。uX.x：0 等离子、1 六角护盾、2 气泡、3 太阳；uX.y 半径 */
  orb: `vec2 hx(vec2 q){vec2 s=vec2(1.,1.732),a=mod(q,s)-s*.5,b=mod(q+s*.5,s)-s*.5;return dot(a,a)<dot(b,b)?a:b;}
void main(){vec2 u=p/uX.y;float r=length(u);vec3 c=vec3(0.);float al=0.;if(r<1.){float z=sqrt(1.-r*r);vec3 n=vec3(u,z);float ro=uT*.5;vec3 m=vec3(n.x*cos(ro)+n.z*sin(ro),n.y,n.z*cos(ro)-n.x*sin(ro));float fr=pow(1.-z,2.2);vec2 q=m.xy*2.2+m.z*1.3;
if(uX.x<.5){float a=ridge(q*1.5+uT*.32),b=ridge(q*3.1-uT*.5);c=mix(cA,cB,b)*pow(a,2.4)*3.+cW*pow(a*b*1.5,5.)*4.+cA*fr*2.2+mix(cA,cW,.6)*exp(-r*r*5.)*1.4*uG;}
else if(uX.x<1.5){vec2 g=(u/(.55+z*.6))*5.2;vec2 h=hx(g);vec2 id=g-h;float e=max(abs(h.x),dot(abs(h),vec2(.5,.866)));float l=S(.4,.5,e);float pu=pow(.5+.5*sin(length(id)*1.6-uT*3.+uQ*16.),6.);float hv=h2(floor(id*3.)).x;c=cA*(l*.85+.08)+cW*l*pu*1.7+cA*pu*.35*hv+mix(cA,cW,.5)*fr*2.4;al=.12;}
else if(uX.x<2.5){float s=fb3(u*2.+uT*.2);vec3 ir=.5+.5*cos(TAU*(s+r*.8+vec3(0.,.33,.67)));c=mix(cA,ir,.4)*fr*1.8+cW*pow(max(0.,dot(n,normalize(vec3(-.5,.6,.6)))),40.)*3.+cA*.06;al=.05;}
else{float a=fbm(q*2.6+uT*.12),b=ridge(q*4.-uT*.2);float w=S(.35,.7,a);c=(mix(cA*.45,mix(cA,cB,b),w)+cW*pow(b*a*1.5,4.)*1.6)*(.5+.9*z)*(.7+.5*uG)+mix(cA,cW,.45)*pow(fr,1.5)*1.7;c+=uX.z*(mix(cB,cW,.35)*1.5+cW*pow(z,3.)*1.6);al=1.;}
c*=S(1.,.97,r);}
float g=max(r-1.,0.);float a=atan(u.y,u.x);float fl=.45+1.1*fb3(vec2(cos(a),sin(a))*2.3+vec2(uT*.4,-g*2.));c+=mix(cA,cW,.2)*exp(-g*(uX.x>2.5?3.6:6.5))*fl*(r>1.?1.:.0)*1.3;o=vec4(c*uK*(.4+.6*uG),al*uK);}`,

  /** 法阵：躺在空间里的几圈符文。uX：角数、躺多平、转多快、半径 */
  sigil: `float l2(float d,float w){float f=fwidth(d)+1e-4;return S(w+f*1.3,max(0.,w-f*.4),abs(d))*clamp(w/f*1.5,.3,1.);}
void main(){float tl=uX.y;vec2 u=p;float z=1.-u.y*tl*.42;u.y/=max(.05,1.-tl);u/=z*uX.w;if(z<.1){o=vec4(0.);return;}float r=length(u);if(r>1.25){o=vec4(cA*exp(-(r-1.)*5.)*.12*uK*uG,0.);return;}float sp=uT*uX.z,a=atan(u.y,u.x),k=(a+sp)/TAU,k2=(a-sp*1.6)/TAU,c=0.;
c+=l2(r-.98,.006)+l2(r-.945,.0025)*.7+l2(r-.83,.004)+l2(r-.7,.005)*.9+l2(r-.675,.002)*.6;float t=abs(fract(k*72.)-.5);c+=S(.34,.44,t)*step(.952,r)*step(r,.975)*.9;
vec2 g=vec2((fract(k2*30.)-.5)*3.2,(r-.766)*17.);float id=mod(floor(k2*30.),30.);if(abs(g.y)<1.&&abs(g.x)<1.1){float x=h1(id),y=h1(id+7.3),w=h1(id+3.1);float s=l2(g.x,.09)*step(.25,x)+l2(length(g-vec2(0.,y-.5))-.42,.09)*step(.45,y)+l2(g.y-(w-.5)*1.1,.09)*step(abs(g.x),.7)*step(.3,w);c+=min(s,1.)*.95;}
float N=uX.x;if(N>2.&&r<.68){float ap=cos(3.14159265*floor(N*.5-.6)/N)*.675,m=9.;for(float i=0.;i<9.;i++){if(i>=N)break;float b=TAU*i/N+sp*.6;m=min(m,abs(dot(u,vec2(cos(b),sin(b)))-ap));}c+=l2(m,.005)*.85+l2(r-ap,.003)*.7+l2(r-ap*.45,.005)*.8;}
float grow=S(0.,1.,uG),e=S(grow*1.15,grow*1.15-.14,r),edge=exp(-abs(r-grow*1.1)*18.)*step(grow,.995);float wv=.6+.7*pow(.5+.5*cos(a*2.-uT*2.2),5.);vec3 col=mix(cA,cW,.45);vec3 q=col*c*wv*e*1.9+mix(cA,cW,.5)*edge*1.0+cA*exp(-abs(r-.83)*8.)*.2*e+cA*exp(-r*2.4)*.35*e;o=vec4(q*uK*S(1.25,1.,r),0.);}`,

  /** 龙卷：一层层气流绕着轴转 */
  wind: `void main(){vec3 c=vec3(0.);float al=0.;for(int i=0;i<3;i++){float f=float(i),y=(p.y+1.25)/2.7;if(y<0.||y>1.15)continue;float w=(.12+.95*pow(y,1.35))*(.72+f*.24)*uG;float cx=sin(p.y*1.7-uT*2.1+f)*.13*(1.-y*.3);float x=(p.x-cx)/w;if(abs(x)>1.)continue;float th=asin(x),z=cos(th);
float n=fbm(vec2(th*1.4+uT*(2.8-f*.5)+f*3.,p.y*3.2-uT*.5-th*.5)),m=n1(vec2(th*3.+uT*4.4,p.y*13.+f*5.));float st=pow(n,2.2)*(.5+m);float ed=pow(1.-z,1.5);float v=(st*1.9+ed*.8)*S(0.,.12,y)*S(1.15,.75,y);c+=mix(cA,cW,st*.8)*v*(.62-f*.1);al+=v*.10;}
float g=exp(-sq((p.y+1.2)*4.))*exp(-p.x*p.x*1.6)*pow(fb3(vec2(p.x*2.2-uT*1.6,p.y*7.+uT*.6)),2.)*2.2;c+=cA*g;o=vec4(c*uK,min(al,.5)*uK);}`,

  /** 裂开的大地：从脚下往外裂，缝里透着光 */
  quake: `void main(){float hz=uX.x;float y=hz-p.y;if(y<=.02){o=vec4(0.);return;}float z=.62/y;vec2 g=vec2(p.x*z*1.6,z*2.3-1.5);float r=length(g-vec2(0.,-.55));vec4 v=voro(g*1.7+uSd*9.);vec4 v2=voro(g*4.3+uSd*3.);float fr=uG*2.7;float on=S(fr,fr-.7,r);float w=1./(1.+z*.35);float cr=exp(-v.y*(24.-12.*uG))*1.6+exp(-v2.y*34.)*.5*S(fr*.7,fr*.3,r);float n=fbm(g*3.);
vec3 rock=mix(vec3(.05),cA*.16,n)*(.5+.8*v.z);float hot=on*cr*(.6+.8*n1(g*3.+uT*.6));vec3 c=ramp(min(hot,1.15)*1.05)*w+cB*exp(-v.y*4.)*on*.34*w;float fade=S(3.4,.6,r)*S(.02,.16,y);o=vec4((c*exp(-r*.4)+rock*.8)*fade*uK,fade*.75*uK);}`,

  /** 液态金属：像水银一样流动，映着周围的光。uX.x 半径 */
  chrome: `float hh(vec2 q){return fb3(q*1.25+vec2(uT*.16,-uT*.11))+.42*fb3(q*2.6-uT*.17);}
void main(){vec2 q=p+uSd*7.;float r=length(p),e=.035;float a=hh(q),dx=hh(q+vec2(e,0.))-a,dy=hh(q+vec2(0.,e))-a;vec3 n=normalize(vec3(-dx,-dy,e*1.05));float an=atan(p.y,p.x);float edge=uX.x*uG*(.72+.62*fb3(vec2(cos(an),sin(an))*1.7+uT*.3));float m=S(edge,edge-.09,r);float rim=S(edge-.26,edge-.02,r)*m;n=normalize(n+vec3(p/max(r,.01)*rim*1.6,0.));
vec3 R=reflect(vec3(0.,0.,-1.),n);float sky=S(-.15,.5,R.y),hor=exp(-sq(R.y*5.)),st=pow(.5+.5*sin(R.x*7.+R.y*4.),8.);vec3 c=mix(vec3(.03,.035,.05),mix(cB,vec3(1.),.5)*.62,sky)+cA*hor*.95+cW*st*.55+cW*pow(max(0.,dot(R,normalize(vec3(-.4,.7,.6)))),26.)*4.;o=vec4((c*m+mix(cA,cW,.4)*exp(-max(r-edge,0.)*9.)*(1.-m)*.35)*uK,m*uK*.95);}`,

  /** 全息：uX.x 0 代码雨、1 雷达、2 瞄准镜、3 扫描、4 格子 */
  holo: `float gly(vec2 g,float id){vec2 c=clamp(g,0.,1.);float i=floor(id*63.99);vec2 cell=vec2(mod(i,8.),floor(i/8.));return texture(uGl,(cell+vec2(c.x,1.-c.y))/8.).a*step(abs(g.x-.5),.5)*step(abs(g.y-.5),.5);}
float l2(float d,float w){float f=fwidth(d)+1e-4;return S(w+f*1.3,max(0.,w-f*.4),abs(d));}
void main(){vec3 c=vec3(0.);float al=0.;
if(uX.x<.5){for(float l=0.;l<3.;l++){float s=mix(4.2,9.5,l/2.)*uX.y;vec2 g=p*s;g.x+=l*.37;float col=floor(g.x),h=h1(col+l*50.),sp=3.+h*7.;float y=g.y*.8+uT*sp+h*70.;float cy=floor(y),fy=fract(y);float head=fract(-(g.y*.8/(18.))-uT*sp/18.*.0+h*7.+uT*(.16+h*.22));float row=(floor(g.y*.8)+h*30.);float pos=mod(row+floor(uT*sp),26.)/26.;float br=pow(pos,3.2);float ch=h1(row*1.3+col*7.+floor(uT*(2.+h*5.))*step(.7,h1(row+col)));vec2 q=vec2(fract(g.x)*1.25-.12,fract(g.y*.8));float t=gly(q,ch);float hd=step(.955,pos);c+=(mix(cA,cW,hd)*t*(br*1.35+hd*2.4))*(1.-l*.26);}c*=uG;}
else if(uX.x<1.5){vec2 u=p;float z=1.;float r=length(u);if(r<1.12){float a=atan(u.y,u.x);float sw=mod(-a+uT*2.1,TAU)/TAU;float t=pow(1.-sw,5.)*step(r,1.);c+=cA*t*.95;c+=cA*(l2(r-1.,.008)*1.5+l2(r-.66,.004)+l2(r-.33,.004)+l2(u.x,.003)*.5+l2(u.y,.003)*.5)*step(r,1.02);float tk=abs(fract(a/TAU*72.)-.5);c+=cA*S(.38,.46,tk)*step(.955,r)*step(r,1.);for(float i=0.;i<7.;i++){float b=h1(i+3.)*TAU,d=.2+.7*h1(i+9.);vec2 q=vec2(cos(b),sin(b))*d;float s2=mod(-b+uT*2.1,TAU)/TAU;c+=mix(cB,cW,.4)*exp(-length(u-q)*42.)*pow(1.-s2,2.)*5.;}}}
else if(uX.x<2.5){float r=length(p),a=atan(p.y,p.x);float z=uX.y;c+=cA*(l2(r-z,.012)*1.6+l2(r-z*.97,.004)*.8+l2(r-z*.42,.003)*.7);float m=step(r,z);c+=cW*(l2(p.x,.0035)*step(.07,abs(p.y))+l2(p.y,.0035)*step(.07,abs(p.x)))*m*.9;float t=abs(fract(p.x*9.)-.5);c+=cA*S(.42,.47,t)*step(abs(p.y),.03)*m;t=abs(fract(p.y*9.)-.5);c+=cA*S(.42,.47,t)*step(abs(p.x),.03)*m;c+=cB*exp(-r*46.)*4.;float out_=S(z,z+.08,r);al=out_*.72*uX.z;c+=cA*S(.10,.0,abs(r-z-.02))*.35;float br=l2(abs(p.x)-z*.62,.006)*step(abs(abs(p.y)-z*.55),z*.08)+l2(abs(p.y)-z*.62,.006)*step(abs(abs(p.x)-z*.55),z*.08);c+=cB*br*1.4*m;}
else if(uX.x<3.5){float y=fract(uT*.42)*2.6-1.3;float d=p.y-y;float tr=exp(-max(d,0.)*3.)*step(0.,d);vec2 g=p*7.;vec2 gg=abs(fract(g)-.5);float gr=S(.46,.5,max(gg.x,gg.y));c+=cW*exp(-abs(d)*60.)*1.7+cA*tr*(.16+gr*.95);float dt=exp(-length(fract(g)-.5)*9.)*h2(floor(g)).x;c+=cB*dt*tr*1.6;c*=S(1.6,.7,length(p*vec2(1.,.8)));}
else{vec2 g=p*uX.y;vec2 id=floor(g),f=fract(g)-.5;float h=h2(id).x,b=max(abs(f.x),abs(f.y));float on=step(.42,h2(id+9.).y);float l=S(.42,.47,b)*step(b,.485);float pu=pow(.5+.5*sin(uT*1.6-length(id)*.9+uQ*14.),8.);c+=on*(cA*l*1.1+cA*step(b,.42)*(.07+pu*.8)+cW*l*pu);float t=gly(f*1.35+.5,h1(dot(id,vec2(7.,13.))));c+=on*cW*t*.75;c*=S(1.7*uG,.6*uG,length(p));}
o=vec4(c*uK*uG,al*uK);}`,

  /** 舞台：几道追光在雾里扫，地上落着光斑 */
  stage: `void main(){vec3 c=vec3(0.);float hz=fbm(p*1.6+vec2(uT*.15,-uT*.05));for(float i=0.;i<6.;i++){float f=(i-2.5)/2.5;vec2 s=vec2(f*uE.x*.95,uE.y+.25);float aim=sin(uT*(.55+.13*i)+i*1.9)*.5-f*.42;vec2 d=p-s;float r=length(d),a=atan(d.x,-d.y)-aim;float w=.085+.02*sin(i);vec3 k=mod(i,2.)<.5?cA:cB;float cone=exp(-sq(a/w)*1.3);float b=cone*exp(-r*.28)*(.42+1.1*hz)*uG;c+=mix(k,cW,.18)*b*.8;c+=cW*exp(-r*9.)*1.6;
float gx=s.x+tan(aim)*(s.y+1.25);vec2 e=(p-vec2(gx,-1.25))*vec2(1.7,6.);c+=mix(k,cW,.4)*exp(-dot(e,e))*.5*uG;}o=vec4(c*uK,0.);}`,

  /** 眼睛：虹膜一根根的纹、瞳孔会缩、眼皮压下来的影子、两点高光。uX：睁多大、往哪儿看 xy、半宽 */
  eye: `void main(){vec3 cL=uY.x>.5?vec3(.66,.80,1.):cA;vec2 u=p/uX.w;float m=max(0.,1.-u.x*u.x),top=.62*uX.x*pow(m,.72),bot=-.44*uX.x*pow(m,.9);float in_=S(-.012,.012,top-u.y)*S(-.012,.012,u.y-bot)*step(abs(u.x),1.);vec2 g=u-uX.yz*.3;float r=length(g),a=atan(g.y,g.x);vec2 d2=vec2(cos(a),sin(a));const float R=.43;float pr=.13+.025*sin(uT*1.7)+.05*(1.-uG);
vec3 c=mix(cL*.12,mix(cL,cW,.55)*.5,S(1.05,.3,length(u*vec2(.95,1.1))));float vein=ridge(u*vec2(2.6,5.)+3.);c+=cL*pow(vein,6.)*.5*S(.45,.95,abs(u.x));
if(r<R){float f1=fbm(d2*8.+r*1.1+3.),f2=n1(d2*23.+r*2.),fi=pow(clamp(f1*1.25,0.,1.),2.2)*2.4+f2*.35;float z=S(pr,R,r);vec3 k=mix(mix(cW,cB,.75),mix(cA,cB,.25),S(.0,.55,z+(f1-.5)*.5));c=k*(.16+fi*(1.15-.45*z));c+=mix(cB,cW,.4)*exp(-abs(r-pr-.055)*34.)*(.4+f2);c*=S(R,R-.075,r)*.92+.08;c*=S(pr-.012,pr+.018,r);c+=cA*exp(-length(g-vec2(.05,-.24))*7.)*S(pr,R,r)*1.3;}
c*=.28+.9*S(0.,.34,top-u.y);vec2 h=u-vec2(-.13,.17)-uX.yz*.16;c+=cW*exp(-dot(h,h)*230.)*5.+cW*exp(-dot(h-vec2(.27,-.3),h-vec2(.27,-.3))*900.)*2.;c*=in_;
float e=min(abs(top-u.y),abs(u.y-bot)),ed=exp(-e*46.)*step(abs(u.x),1.02);c+=mix(cL,cW,.55)*ed*(1.5+.8*S(0.,.1,u.y))*pow(m,.25);float out_=max(max(u.y-top,bot-u.y),0.)+max(abs(u.x)-1.,0.);c+=cL*exp(-out_*4.6)*(1.-in_)*.42*uG;float li=max(0.,u.y-top);c+=cL*(uY.x>.5?.45:1.)*S(.5,.9,n1(vec2(u.x*17.+u.x*li*9.,3.)))*exp(-li*13.)*(1.-in_)*step(0.,u.y)*1.1*pow(m,.5);
o=vec4(c*uK,in_*uK);}`,

  /** 月亮：坑坑洼洼的球面，云从前面飘过。uX.x 半径、uX.yz 位置、uX.w 缺多少 */
  moon: `void main(){vec2 u=(p-uX.yz)/uX.x;float r=length(u);vec3 c=vec3(0.);float al=0.;if(r<1.){float z=sqrt(1.-r*r);vec2 q=u/(.55+.55*z);float n=fbm(q*2.1+uSd*4.);vec4 v=voro(q*2.1+uSd*8.);float cw=.12+.2*v.z*v.z;float cr=S(cw,cw*.55,v.x)*.12-S(cw*1.35,cw,v.x)*S(cw*.8,cw,v.x)*.16;float b=.62+(n-.5)*2.1-cr;float li=S(-.35,.75,dot(vec3(u,z),normalize(vec3(uX.w,.35,1.))));c=mix(cA*.75,cW,S(.35,.8,b))*b*(.18+1.25*li)*(.55+.45*z);al=S(1.,.98,r);c*=al;}
c+=mix(cA,cW,.15)*exp(-max(r-1.,0.)*2.3)*.62*step(1.,r)+cA*exp(-max(r-1.,0.)*9.)*.8*step(1.,r);float cl=S(.45,.8,fbm(p*vec2(1.1,2.6)+vec2(uT*.12,3.)));c=mix(c,cA*.16+c*.25,cl*.75*S(.9,-.5,u.y));o=vec4(c*uG*uK,al*uK);}`,

  /** 极光：一幅幅光帘 */
  veil: `void main(){vec3 c=vec3(0.);for(float i=0.;i<4.;i++){float x=p.x*.9+i*2.3+uSd*5.;float y=uX.x+i*.16+(fb3(vec2(x*.8+uT*.07,i*3.+uT*.05))-.5)*1.5;float d=p.y-y;float st=.35+1.3*n1(vec2(x*7.+(fb3(vec2(x*2.,uT*.3))-.5)*5.,i*7.+uT*.35))*n1(vec2(x*19.,uT*.6+i));float b=step(0.,d)*exp(-d*1.75)+step(d,0.)*exp(d*17.);c+=mix(cA,cB,S(0.,1.2,d+.25*i))*b*st*(.95-.15*i);}o=vec4(c*uK*uG,0.);}`,

  /** 光速：光丝从正中间往外拉。uX：密度、多快、中间空多大 */
  warp: `void main(){float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0.);for(float l=0.;l<3.;l++){float n=uX.x*(1.8+l*1.1),k=floor(a/TAU*n),h=h1(k+l*77.),h_=h1(k*1.7+l*13.);float da=abs(fract(a/TAU*n)-.5)*2.;float z=fract(h_-uT*uX.y*(.5+h));float R=uX.z+pow(1.-z,2.6)*3.4;float len=.12+R*.42*uG;float t=(r-R)/len;float ww=1.-abs(t*1.35-.95);float b=step(0.,t)*step(t,1.)*pow(max(t,0.),1.3)*smoothstep(1.,.72,t)*1.5*smoothstep(max(.02,ww*.46),0.,da);c+=mix(mix(cA,cB,h_),cW,t*t*.8)*b*step(.35,h)*S(uX.z,uX.z+.5,r)*2.6;}o=vec4(c*uK*uG,0.);}`,

  /** 彩墨在水里化开 */
  ink: `void main(){float t=uT*.14;vec2 q=p*1.1+uSd*8.;vec2 w=vec2(fbm(q+t),fbm(q+vec2(3.1,7.7)-t));vec2 w2=vec2(fbm(q+3.2*w+1.7),fbm(q+3.2*w+vec2(8.3,2.8)+t*.6));float d=fbm(q+3.4*w2),r=length(p);float R=uX.x*uG*(.55+.9*w.x);float m=S(R,R-.42,r+(d-.5)*.9);float h=w2.x*1.7+w.y*.8+d;vec3 k=mix(mix(cA,cB,S(.6,1.2,h)),.5+.5*cos(TAU*(h*.8+vec3(0.,.33,.62))),uX.y);float fil=pow(1.-abs(d*2.-1.),7.);float ed=S(.0,.3,m)*S(1.,.45,m);vec3 c=k*(m*(.22+.7*d)+ed*.65)+mix(k,cW,.55)*fil*m*1.6;o=vec4(c*uK*1.25,m*.4*uK);}`,

  /** 声波：一圈圈荡开，外圈是跳动的频谱。uX：几圈、频谱高、粗细 */
  sound: `void main(){float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0.);for(float i=0.;i<5.;i++){if(i>=uX.x)break;float k=fract(uT*.42+i/uX.x),R=.15+k*2.1*uG;float wob=(n1(vec2(a*3.,uT*2.+i*4.))-.5)*.05*k;c+=mix(cA,cW,1.-k)*ln(r-R-wob,uX.z*(1.+k*2.))*(1.-k)*S(0.,.1,k)*1.25;}
if(uX.y>0.){float n=72.,k=floor((a/TAU+.5)*n),am=n1(vec2(abs(k-n*.5)*.55,uT*5.))*n1(vec2(k*1.7,uT*3.+7.))*2.;float d=abs(fract((a/TAU+.5)*n)-.5)*2.,R=.66,h=uX.y*am*uG;float b=step(R,r)*step(r,R+.03+h)*S(.72,.55,d);c+=mix(cA,cB,S(R,R+.6,r))*b*1.5+cW*exp(-abs(r-R-.03-h)*60.)*S(.75,.55,d)*1.4;}o=vec4(c*uK*uG,0.);}`,

  /** 刀光：一道道月牙。uX.x 几道、uX.y 走到哪儿、uX.z 半径、uX.w 起手角度；uY.x 每道错开多少、uY.y 间隔、uY.z 三道平行（爪痕） */
  slash: `void main(){vec3 c=vec3(0.);float al=0.;for(float i=0.;i<6.;i++){if(i>=uX.x)break;float q=clamp((uX.y-i*uY.y)/(1.-uY.y*(uX.x-1.)*.9),0.,1.);if(q<=0.||q>=1.)continue;float s=mod(i,2.)<.5?1.:-1.;vec2 u=rot(uX.w+i*uY.x)*p;if(uY.z>.5){u=rot(uX.w)*p;u.y+=(i-(uX.x-1.)*.5)*.36;}u.x*=s;float R=uX.z*(1.+q*.25);
vec2 e=vec2(u.x,u.y*1.55+R*.62);float r=length(e),a=atan(e.x,e.y);float sw=mix(-1.5,1.9,1.-pow(1.-min(q*2.1,1.),3.));float tail=1.5+1.2*q;float t=(sw-a)/tail;if(t<0.||t>1.)continue;float w=(.44*sin(min(1.,(a+1.6)/3.2)*3.14159)*(1.-t*.55)*(1.-q*.55)+.012)*(.06+.94*S(0.,.34,t));float d=(R-r)/w;if(d<-.25||d>1.)continue;float st=.35+1.1*n1(vec2(a*2.5-q*3.,(R-r)*46.+i*9.))*n1(vec2(a*7.,(R-r)*90.));float body=(1.-d)*(1.-d)*step(0.,d)*st;float ed=exp(-abs(d)*13.);float f=pow(1.-t,1.7)*(1.-S(.5,1.,q))*S(0.,.05,t);c+=(mix(cA,cB,d)*body*2.7+cW*ed*4.2+cA*exp(-abs(d)*3.)*.5)*f;}o=vec4(c*uK,0.);}`,

  /** 冲击波：一道环，带着毛边。uX.x 半径、uX.y 粗细、uX.z 压扁 */
  shock: `void main(){vec2 u=p;u.y/=uX.z;float r=length(u),a=atan(u.y,u.x),n=fb3(vec2(cos(a),sin(a))*3.+uSd*9.+uX.x);float R=uX.x*(.96+.08*n),d=r-R,w=uX.y;float b=exp(-abs(d)/w*3.4)*2.3+step(d,0.)*exp(min(d,0.)/w*.9)*(.35+.9*n)*.75;float ray=pow(n1(vec2(a*21.+uSd*9.,1.)),3.)*exp(-abs(d)*1.4)*.9;o=vec4((mix(cA,cW,exp(-abs(d)/w*5.))*b+cA*ray)*uK,0.);}`,

  /** 镜头光斑：横贯画面的一条光、十字星芒、几个光圈 */
  flare: `void main(){float r=length(p);float h=exp(-abs(p.y)*(30./uG))*exp(-abs(p.x)*.62)*1.5,v=exp(-abs(p.x)*60.)*exp(-abs(p.y)*2.4)*.8;float a=atan(p.y,p.x);float st=pow(abs(cos(a*4.+.4)),80.)*exp(-r*2.)*.8+pow(abs(cos(a*7.)),200.)*exp(-r*2.8)*.6;float core=exp(-r*r*22.)*4.+exp(-r*3.)*.65;float ha=exp(-sq((r-.92)*9.))*.12;vec3 c=cW*(core+v+st)+mix(cA,cW,.3)*h+(.5+.5*cos(TAU*(r*1.1+vec3(0.,.33,.67))))*ha;for(float i=1.;i<4.;i++){vec2 q=p+vec2(.55,-.75)*i*.8;float d=length(q);c+=mix(cA,cB,i/3.)*S(.14*i*.6+.05,.1*i*.6,d)*(.10+.12*S(.0,.12*i*.6,d));}o=vec4(c*uK*uG,0.);}`,

  /** 大浪：一层压着一层，浪尖翻着白沫。uX.x 水面高低、uX.y 浪高 */
  sea: `void main(){vec3 c=vec3(0.);float al=0.;for(float i=0.;i<5.;i++){float f=i/4.,x=p.x*(1.5-f*.55)+i*3.7;float t=uT*(.5+f*.65);float y=uX.x-f*.52+uX.y*(1.-f*.35)*((n1(vec2(x*.9+t,i))-.5)*1.1+.42*abs(sin(x*1.25+t*1.3))*n1(vec2(x*.5-t*.4,i+5.))+(n1(vec2(x*3.4+t*1.8,i+9.))-.5)*.22);float d=y-p.y;if(d>-.12){float m=S(-.004,.02,d);float cau=pow(ridge(vec2(p.x*2.2+t*.5,d*4.2-t*.4)+i),3.);float fo=exp(-max(d,0.)*20.)*S(.25,.75,n1(vec2(x*9.+t*2.,d*24.+i)));vec3 k=mix(cA*(.10+.34*f),cB*.26,S(.0,1.3,d))+mix(cA,cW,.5)*cau*exp(-d*1.6)*.75+mix(cA,cW,.75)*(fo*1.6+exp(-abs(d)*46.)*1.1);c=mix(c,k,m);al=max(al,m);}}o=vec4(c*uK*uG,al*uK*.96);}`,

  /** 灵焰：贴着底边慢慢飘的一排火苗，边上淡 */
  aura: `void main(){float r=length(p*vec2(1.,.8)),a=atan(p.y,p.x);float t=uT*uX.y;vec2 k=vec2(cos(a),sin(a));float n=fbm(k*1.8+vec2(uSd*7.,-t)+p*vec2(.6,.9)-vec2(0.,t)),m=fb3(k*4.-vec2(0.,t*1.6)+p*1.7);float R=uX.x*uG*(.75+.65*n+.35*max(p.y,0.));float d=r-R;float f=exp(-abs(d)*(5.+4.*m))*(.4+1.3*m)+S(.1,-.8,d)*.10;o=vec4((mix(cA,cB,m)*f*1.5+cW*pow(f*m*1.4,3.))*uK,0.);}`,

  /** 鳞片闪光般的网：蛛网、情报网、连线。uX.x 稀密 */
  net: `void main(){vec2 q=p*uX.x;vec4 v=voro(q+uSd*4.+vec2(uT*.05,0.));float e=exp(-v.y*26.)*1.3+exp(-v.y*7.)*.16,n=exp(-v.x*13.)*2.6;float pu=pow(.5+.5*sin(length(p)*5.-uT*2.4),6.);float f=exp(-dot(p,p)*.8/uG);vec3 c=cA*e*(.45+1.3*pu)+mix(cB,cW,.55)*n*(.6+pu);o=vec4(c*f*uK,0.);}`,
};
/** 这几种糊一点看不出来，用一半的精细度画，省一大半力气 */
export const SOFT = new Set(['mist', 'fire', 'boom', 'wind', 'veil', 'beam', 'stage', 'ink', 'aura', 'spiral']);
export const fieldSrc = (id: string) => COMMON + FIELDS[id];
