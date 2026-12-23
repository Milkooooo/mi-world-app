// 页面也是台上的东西：把拓下来的那一页贴上去，水能让它晃、冰能把它冻住、光能照出字的影子，框还能一块块掀起来。
// 没被动过的地方一律透明，露出底下真的页面，所以字永远是清楚的；动到哪儿，才在哪儿换成这一张。
import type { Box, Plan } from '../rub';
import type { V3 } from '../../scene/gl';

export type { Box, Plan };
type M3 = Float32Array;
export const PAGE_VS = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
/** px：从左上角数的屏幕像素；pg() 取页面上的颜色，map() 取浮雕（r 框、g 字、b 框边），rubbed() 手指擦过几成 */
const HEAD = `in vec2 uv;uniform sampler2D uPg,uMp,uTc,uN;uniform vec2 uS;uniform float uT,uDk,uPan;uniform vec3 cA,cB,cW;uniform vec4 uX,uY,uZ,uV,uU;out vec4 o;
/* uPan：拓下来以后，页面又往上滑了多少像素 */vec3 pg(vec2 p){p.y+=uPan;return texture(uPg,p/uS).rgb;}vec3 pgl(vec2 p,float l){p.y+=uPan;return textureLod(uPg,p/uS,l).rgb;}
vec3 map(vec2 p){p.y+=uPan;return texture(uMp,p/uS).rgb;}vec3 mapl(vec2 p,float l){p.y+=uPan;return textureLod(uMp,p/uS,l).rgb;}
float rubbed(vec2 p){return texture(uTc,p/uS).r;}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec2 n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).rg;}
float fbm(vec2 x){return n1(x)*.55+n1(x*2.1+7.3)*.28+n1(x*4.3+3.1)*.17;}
float h1(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}vec2 h2(vec2 q){return vec2(h1(q),h1(q+37.7));}
float lum(vec3 c){return dot(c,vec3(.32,.5,.18));}
#define S(a,b,x) smoothstep(a,b,x)
`;
/** 代码：字表里随便挑的字，自己不停地换。coded() 把一行行字变成一行行指令，从上往下扫（k 几成，y 扫到哪儿） */
const GLY = `uniform sampler2D uGl;float gly(vec2 p,float z,float s){vec2 g=vec2(z*.62,z),i=floor(p/g),f=fract(p/g);float t=floor(uT*(2.+6.*h1(i))+h1(i+2.)*9.);vec2 c=vec2(floor(h1(i+t*.37+s)*8.),floor(h1(i+t*.71+s)*8.));return texture(uGl,(c+f*vec2(.84,.92)+vec2(.08,.04))/8.).a;}
vec3 coded(vec3 c,vec2 p,vec2 q,float k0,float y0){float k=k0*S(y0+14.,y0-26.,p.y+(h1(vec2(floor(p.x/8.),1.))-.5)*36.);if(k0<=0.)return c;float row=S(.08,.3,mapl(q,2.).g),ink=clamp(map(q).g*1.5,0.,1.);vec3 bg=mix(pgl(q,0.),pgl(q,4.5),S(.1,.5,ink+row)),code=mix(cB,cW,.5)*gly(q,11.,0.)*(.7+.8*h1(floor(q/vec2(7.,11.))+floor(uT*3.)));c=mix(c,bg*.8*(lum(c)+.05)/(lum(bg)+.05)*1.0+code*row,k*row);float fl=exp(-abs(p.y-y0)/9.);return c+mix(cB,cW,.7)*fl*(.12+row*.5)*k0;}`;
export const PAGES: Record<string, string> = {
  /** 就是页面本身：给镜头推拉、冲击波用。uX.x 盖住几成，uX.y 虚焦几成（兵器在前，页面就退到后头去），uX.z 颜色退几成，uX.w 四角压暗几成 */
  plain: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec3 c=pg(p);if(uX.y>.01){float r=uX.y*11.,l=log2(max(r*.8,1.))*.9;vec3 s=pgl(p,l)*2.;for(int i=0;i<10;i++){float a=float(i)*2.399963,d=r*sqrt((float(i)+.7)/10.);s+=pgl(p+vec2(cos(a),sin(a))*d,l);}c=mix(c,s/12.,S(0.,.25,uX.y));}c=mix(c,vec3(lum(c)),uX.z);float v=length((uv-.5)*vec2(1.,1.25));c*=1.-uX.w*S(.25,.85,v);o=vec4(c,max(uX.x,S(.01,.12,max(uX.y,max(uX.z,uX.w)))));}`,
  /** 烧：uX.x 烧进来几成，uX.y 边上多红，uX.z 焦黑留几成，uX.w 虚焦；uY.xy 从哪儿烧起（像素），uY.z 烧出去多远（像素） */
  burn: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec2 e=min(p,uS-p)/uS.x;float d=min(e.x,e.y*1.25);float n=fbm(p*.022)*.7+fbm(p*.07+9.)*.3;float edge=(uX.x*.42-d)+(n-.5)*.30*S(0.,.15,uX.x);if(uY.z>0.)edge=max(edge,(uY.z-length(p-uY.xy))/uS.x+(n-.5)*.4);
vec3 c=pg(p);if(uX.w>.01){float r=uX.w*11.,l=log2(max(r*.8,1.))*.9;vec3 s=pgl(p,l)*2.;for(int i=0;i<8;i++){float a=float(i)*2.399963,q=r*sqrt((float(i)+.7)/8.);s+=pgl(p+vec2(cos(a),sin(a))*q,l);}c=mix(c,s/10.,S(0.,.25,uX.w));}
/* 从里到外：好的 → 焦黄 → 焦黑卷起来的边 → 烧红的线 → 没了 */float br=S(-.16,-.02,edge),ch=S(-.055,-.012,edge),go=S(-.004,.006,edge);c*=mix(vec3(1.),vec3(.62,.36,.18),br*uX.z);c=mix(c,vec3(.022,.014,.012)*(.6+n),ch*uX.z);vec3 beh=vec3(.012,.006,.005)+vec3(.30,.05,.01)*pow(fbm(p*.03+vec2(0.,uT*.6)),3.)*uX.y;c=mix(c,beh,go*uX.z);
float gl=exp(-sq((edge+.004)*95.))+.35*exp(-sq((edge+.012)*34.));float tw=.45+.9*n1(p*.12+vec2(uT*1.2,-uT*2.));vec3 em=(vec3(1.,.30,.05)*gl*1.5+vec3(1.,.60,.20)*exp(-sq((edge+.003)*190.))*1.3)*tw*uX.y;float sp=step(.86,n1(p*.33+3.))*S(-.055,-.02,edge)*(1.-go)*(.5+.5*sin(uT*7.+n*40.));em+=vec3(1.,.35,.08)*sp*uX.y*.8;
float a=max(max(br*uX.z,S(0.,.12,uX.w)),clamp(lum(em)*2.,0.,1.));o=vec4(c+em,clamp(a,0.,1.));}`,
  /** 抓痕：uX.x 划到几成，uX.y 张多开（像素），uX.z 边上多烫，uX.w 合回去几成；uY.xy 中间在哪（像素），uY.z 多斜，uY.w 间距；uZ.x 有多长（像素），uZ.y 几道，uZ.z 虚焦，uZ.w 弯多少。uV 再来一道大的：xy 中间、z 多斜、w 划到几成 */
  rend: `${GLY}float gap=0.,hot=0.,li=0.,sh=0.,dep=0.;vec2 q;
void rip(vec2 p,vec2 c,float an,float len,float n,float pitch,float go_,float wide,float bend,float sd0){if(go_<=0.)return;float cs=cos(an),sn=sin(an);vec2 z=p-c,nn=vec2(-sn,cs);float u=(z.x*cs+z.y*sn)/len,v=-z.x*sn+z.y*cs-bend*(1.-u*u)*len*.16;
for(int i=0;i<4;i++){if(float(i)>=n)break;float k=float(i)-(n-1.)*.5,o_=k*pitch,run=S(go_*2.7-1.15+.05,go_*2.7-1.15-.05,u+float(i)*.06),sh_=S(uX.w*2.6-1.3-.08,uX.w*2.6-1.3+.08,u+float(i)*.05);if(uX.w<=0.)sh_=1.;float jag=(n1(vec2(u*len*.09+k*7.+sd0,k*3.))-.5)*.42+(n1(vec2(u*len*.4+k*3.,k+sd0))-.5)*.14;float wd=wide*(1.-.18*abs(k))*pow(max(0.,1.-u*u),.7)*run*sh_*(1.+jag),d=abs(v-o_)-wd*.5,sd=sign(v-o_);
q-=nn*sd*wd*.5*exp(-abs(v-o_)/(pitch*.45));gap=max(gap,S(.9,-.9,d)*step(.4,wd));dep=max(dep,S(-wd*.5,-1.,d)*step(.4,wd));
/* 纸被挑起来的边：一侧亮、一侧暗 */float w=step(.4,wd)*step(0.,d);li+=w*exp(-d/3.4)*(sd<0.?1.:-.55)*min(1.,wd*.12);sh+=w*exp(-d/15.)*.40*min(1.,wd*.09);hot+=step(.3,wd)*(exp(-abs(d)/1.15)*1.7+exp(-abs(d)/7.)*.42);
/* 合上以后那道还红着的焊缝 */if(uX.w>0.){float se=(1.-sh_)*run*step(abs(u),1.);hot+=se*exp(-abs(v-o_)/1.3)*1.6*exp(-max(0.,uX.w*2.6-1.3-u)*1.9);}}}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;q=p;rip(p,uY.xy,uY.z,uZ.x,uZ.y,uY.w,uX.x,uX.y,uZ.w,0.);rip(p,uV.xy,uV.z,uS.y*.62,1.,120.,uV.w,uX.y*1.7,-1.6,5.);
vec3 c=pg(q);if(uZ.z>.01){float r=uZ.z*11.,l=log2(max(r*.8,1.))*.9;vec3 s=pgl(q,l)*2.;for(int i=0;i<8;i++){float a=float(i)*2.399963,e=r*sqrt((float(i)+.7)/8.);s+=pgl(q+vec2(cos(a),sin(a))*e,l);}c=mix(c,s/10.,S(0.,.25,uZ.z));}
c*=1.-clamp(sh,0.,.85);c+=vec3(.5,.52,.58)*max(li,0.)*.8;c*=1.+min(li,0.)*.6;
/* 口子里头：很深的暗，深处有一点熔铁的光 */float n=fbm(p*.03+vec2(uT*.2,uT*.5));if(uU.y>0.)c=coded(c,p,q,uU.y,uU.z);vec3 beh=vec3(.006,.006,.009)+vec3(.75,.15,.03)*pow(n,5.5)*uX.z*(1.-dep*.4)*(1.-uU.x*.75);
/* 口子底下跑着的指令：页面其实是她写的 */if(uU.x>0.){float c0=floor(p.x/8.),rn=pow(fract(h1(vec2(c0,1.))-p.y/uS.y*1.4+uT*(.35+.5*h1(vec2(c0,2.)))),4.);beh+=mix(cB,cW,.35+.5*rn)*gly(p,13.,1.)*(.28+1.9*rn)*uU.x*S(0.,.35,dep);}c=mix(c,beh,gap);
vec3 em=mix(vec3(1.,.24,.04),vec3(1.,.84,.58),clamp(hot*.5*uX.z,0.,1.))*hot*uX.z*(.7+.6*n1(p*.2+uT*3.));o=vec4(c+em,clamp(max(max(S(.2,1.5,length(q-p)),gap),max(max(clamp(sh*2.,0.,1.),S(0.,.12,uZ.z)),max(lum(em)*2.,uU.y))),0.,1.));}`,
  /** 霜：从三个钉子那儿长出来的真冰花。uX.x 长到多远（像素），uX.y 多厚，uX.z 从钉子那儿掉到多远，uX.w 格子化几成；uY.xy uZ.xy uV.xy 三个钉子（像素），uY.z uZ.z uV.z 各自转了多少 */
  frost: `uniform sampler2D uGn;uniform float uGk;float ar(vec2 d,float an,float R){float c=cos(an),s=sin(an);d=mat2(c,-s,s,c)*d/R;if(max(abs(d.x),abs(d.y))>.985)return 0.;return texture(uGn,(d*.5+.5)*288./vec2(680.,288.)).r;}
/* 一朵霜花：从钉子那儿往外长，长到哪儿哪儿才显出来 */float one(vec2 d,float an,float R,float g){float l=length(d);if(l>R*1.02)return 0.;float t=ar(d,an,R);return t*S(g,g-46.,l*(1.+.10*n1(d*.03)));}
float ice_(vec2 p){float g=uX.x,w=uS.x;vec2 z=p+(n2(p*.013)-.5)*20.;float r=max(one(z-uY.xy,uY.z,w*.74,g),max(one(z-uZ.xy,uZ.z,w*.80,g),one(z-uV.xy,uV.z,w*.86,g)));
r=max(r,.8*max(one(z-uY.xy,uY.z+.52,w*.42,g*.8),max(one(z-uZ.xy,uZ.z+.52,w*.46,g*.8),one(z-uV.xy,uV.z+.52,w*.5,g*.8))));
/* 窗边再长几朵，角上最厚 */r=max(r,.9*max(max(one(z-vec2(0.,uS.y*.03),.2,w*.62,g-w*.7),one(z-vec2(w,uS.y*.30),.9,w*.5,g-w*.8)),max(one(z-vec2(0.,uS.y*.62),.5,w*.52,g-w*.8),one(z-vec2(w,uS.y*.97),1.3,w*.72,g-w*.7))));return r;}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;float d=min(length(p-uY.xy),min(length(p-uZ.xy),length(p-uV.xy)));float n=fbm(p*.03);float on=S(uX.x*1.05,uX.x*1.05-80.,d+n*60.)*step(1.,uX.x);on*=S(-8.,8.,length(p-uZ.xy)-uX.z+n*60.-30.);if(on<.004){o=vec4(pg(p),0.);return;}
float w=rubbed(p),bl=(1.-w)*uX.y;float h=ice_(p),hx=ice_(p+vec2(1.8,0.)),hy=ice_(p+vec2(0.,1.8));vec2 e_=min(p,uS-p);float bd=exp(-min(e_.x,e_.y)/46.),m=n1(p*.16)*.55+n1(p*.41)*.45;vec2 lo=n2(p*.017)-.5,g=vec2(hx-h,hy-h);
vec2 q=p-g*30.*bl-lo*11.*bl;float l=(1.1+1.1*h+1.2*bd)*bl;vec3 c=pgl(q,l)*.5+pgl(q+vec2(2.5,1.5)*bl,l)*.25+pgl(q-vec2(1.5,2.5)*bl,l)*.25;float L=lum(c);c=mix(c,vec3(L),.22*bl)*mix(vec3(1.),vec3(.42,.56,.70),bl);
/* 玻璃上一层很薄的白气，贴边更厚 */c+=vec3(.10,.16,.24)*bl*(.22+.35*m)*(.35+.65*bd);
vec3 N=normalize(vec3(-g*4.2,1.)),Li=normalize(vec3(-.5,.72,.45));float df=max(dot(N,Li),0.),sp=pow(max(dot(N,normalize(Li+vec3(0.,0.,1.))),0.),26.);float rime=clamp(pow(h,.85)*1.25+bd*bd*.35*S(.3,.8,m),0.,1.)*bl;c=mix(c,vec3(.72,.89,1.)*(.10+1.25*df*df),rime*.92);c+=cW*sp*h*1.4*bl;
float tw=step(.986,h1(floor(p/2.2)))*pow(.5+.5*sin(uT*3.+h1(floor(p/2.2)+1.)*40.),12.);c+=cW*tw*1.4*bl*(.25+h);
float fr=S(uX.x*1.05-70.,uX.x*1.05-12.,d+n*60.);c+=mix(cA,cW,.6)*fr*.25;if(uX.w>0.){vec2 b=(floor(p/11.)+.5)*11.;vec3 z=floor(pgl(b,2.5)*6.+.5)/6.;c=mix(c,z*vec3(.8,.95,1.1)+ice_(b)*.7*vec3(.7,.9,1.),uX.w);}
o=vec4(c,on*(1.-.75*S(.7,1.,w)));}`,
  /** 裂地：页面当地皮，碎成一块块翻起来的土板。uX.xy 砸在哪儿（像素），uX.z 翻多高，uX.w 波及多远（像素）；uY.x 那条沟在哪儿，uY.y 裂到哪儿（像素，从底往上），uY.z 张多开，uY.w 弯多少；uZ.x 落回去几成（一块一块地落），uZ.y 蒙多少土 */
  quake: `
#define WR(v) (uX.z>0.?vec2(mod((v).x,15.),(v).y):(v))
vec2 hc(vec2 c){return vec2(h1(c+.5),h1(c+17.3));}float way(float y){return uY.x+(n1(vec2(y*.011,3.1))-.5)*uY.w+(n1(vec2(y*.05,7.7))-.5)*uY.w*.22;}
const float NA=15.,CV=1.75;
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS,L=uX.xy;/* 没砸之前是一块块地砖；砸下去以后从砸点往外炸：近处碎，远处大 */bool P=uX.z>0.;vec2 pl=p-L;float rr=max(length(pl),6.),Z=P?rr*6.2832/NA:70.;vec2 g=P?vec2(atan(pl.y,pl.x)/6.2832*NA,log(rr/8.)*CV)+(n2(p*.045)-.5)*min(.12,9./Z):p/Z+(n2(p*.026)-.5)*.3,ig=floor(g),f=g-ig,mr=vec2(0.),mc=ig;float md=9.;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=vec2(float(i),float(j)),r=k+.1+.8*hc(WR(ig+k))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mc=ig+k;}}
float bd=9.;vec2 bn=vec2(0.,1.);for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 k=mc-ig+vec2(float(i),float(j)),r=k+.1+.8*hc(WR(ig+k))-f,e=r-mr;if(dot(e,e)>1e-4){vec2 u=normalize(e);float d=dot(.5*(mr+r),u);if(d<bd){bd=d;bn=u;}}}bd*=Z;
vec2 ce=mc+.1+.8*hc(WR(mc));mc=WR(mc);vec2 C;if(P){float a=ce.x/NA*6.2832;C=L+vec2(cos(a),sin(a))*8.*exp(ce.y/CV);}else C=ce*Z;vec2 rd=C-L;float d=length(rd),ra=h1(mc+3.1),rb=h1(mc+9.7);vec2 dr=rd/max(d,1.);
float cr=uX.z*exp(-sq(d/uX.w))*S(0.,uX.w*.12,d),e=cr;float dx=C.x-way(C.y),tr=uY.z*exp(-sq(dx/52.))*S(uY.y-10.,uY.y+70.,C.y);e=max(e,tr);
float rank=clamp(1.-d/(uX.w*1.9),0.,1.)*.62+ra*.3;e*=1.-S(rank*.92,rank*.92+.075,uZ.x);
vec2 T=dr*cr*(.35+1.1*ra)+vec2(sign(dx)*tr*.8,0.)+(vec2(ra,rb)-.5)*e*1.1;T*=step(.004,e);vec2 l=p-C;
float vo=0.,wl=0.;if(uY.z>.001){float x=p.x-way(p.y),w=uY.z*24.*S(uY.y-6.,uY.y+150.,p.y)*(1.-S(rank*.92,rank*.92+.075,uZ.x)*.0)*(1.-uZ.x),a=abs(x)+(n1(p*.09)-.5)*16.;vo=S(w,w-3.,a)*step(.5,w);wl=S(w+15.*uY.z,w+4.,a)*step(.5,w)*(x>0.?1.:.55);}
if(e<.004&&vo+wl<.01&&uZ.y<.01){o=vec4(pg(p),0.);return;}
float gap=e*(3.5+7.*rb)-1.6*S(.05,.0,e),th=gap+e*(5.+9.*clamp(.5+.6*dot(bn,vec2(.35,.9)),0.,1.));vec2 q=p-dr*cr*16.*(.4+rb)-vec2(sign(dx)*tr*11.,0.)-T*dot(T,l)*.28;
vec3 c=pgl(q,e*.4);float li=1.-dot(T,vec2(.55,.95))*1.5;c*=clamp(li,.14,2.6);c+=vec3(.10,.075,.04)*clamp(li-1.,0.,1.)*.8;
c+=vec3(1.,.86,.62)*.26*S(2.6,0.,abs(bd-th-1.))*clamp(-dot(bn,vec2(.35,.9))+.15,0.,1.)*min(1.,e*4.);
float rk=fbm(p*.05+mc*3.)*.6+n1(p*.24)*.4;vec3 dirt=mix(vec3(.10,.065,.04),vec3(.46,.33,.20),rk)*(.35+.9*clamp(.5+.6*dot(bn,vec2(-.4,-.9)),0.,1.));
c=mix(dirt,c,max(S(th-1.2,th+1.2,bd),1.-S(.004,.04,e)));c=mix(mix(c,vec3(.012,.008,.006),S(.004,.04,e)),c,S(gap-1.4,gap+1.4,bd));
vec3 wa=mix(vec3(.09,.06,.035),vec3(.52,.38,.22),fbm(vec2(p.x*.05,p.y*.11)));c=mix(c,wa,wl);c=mix(c,vec3(.006,.004,.003),vo);
c*=1.-.55*uX.z*(1.-uZ.x)*exp(-sq(length(p-L)/(uX.w*.42)));
float ds=uZ.y*(.35+.65*fbm(p*.012+uT*.05));c=mix(c,vec3(.50,.37,.22)*(.4+lum(c)),ds*.4);o=vec4(c,clamp(max(S(.004,.03,e),max(max(vo,wl),ds)),0.,1.));}`,
  /** 真空：整页打着旋被吸进一个点里，吸空了只剩黑。uX.xy 那个点（像素），uX.z 吸几成（负的是弹回来），uX.w 拧几圈；uY.x 褪色几成，uY.y 点有多大（像素），uY.z 风吹过的纹 */
  whirl: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS,L=uX.xy,d=p-L;float R=length(uS)*.5,r=length(d)+1e-3,u=r/R,k=uX.z;float a=uX.w*exp(-u*2.4)*k;float sr=k>=0.?r*(1.+k*1.15*(.16+exp(-u*1.6))/(u+.16))+k*k*R*.55:r*(1.+k*.55*exp(-sq(u*1.3)));
float c0=cos(a),s0=sin(a);vec2 e=mat2(c0,-s0,s0,c0)*d/r,q=L+e*sr;q+=(n2(p*.012+uT*vec2(1.6,.4))-.5)*26.*uY.z;
float al=clamp(max(abs(k)*8.,max(uY.x,uY.z)*2.),0.,1.);vec3 c=vec3(0.);float bl=min(abs(k)*2.5,1.);/* 朝那个点拉出来的虚影 */for(int i=0;i<7;i++){float j=(float(i)+fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))/7.;vec2 w=L+(q-L)*(1.+j*.26*bl);/* 页面外头接着照镜子一样铺下去：整个世界都在往里卷 */vec2 g=S(vec2(-6.),vec2(6.),w)*S(vec2(-6.),vec2(6.),uS-w);w=uS-abs(mod(w,2.*uS)-uS);c+=pgl(w,.6*bl)*mix(.5*bl,1.,g.x*g.y);}c/=7.;
float l=lum(c);c=mix(c,vec3(l)*vec3(.90,1.,1.02),uY.x);
/* 一圈圈被拉长的风丝 */float an=atan(d.y,d.x),st=n1(vec2(an*2.6+a*1.2+log(u+.05)*2.2,log(u+.02)*3.+uT*2.6))*n1(vec2(an*9.+a*3.+log(u+.05)*7.,log(u+.02)*2.+uT*3.4));c+=mix(cA,cW,.5)*S(.30,.75,st)*max(k,0.)*.55*S(0.,.12,u);
c*=1.-max(k,0.)*.25*S(.3,1.2,u);c*=S(uY.y*.7,uY.y*1.6+1.,r);o=vec4(c,al);}`,
  /** 通电：uX.x 反相几成；uX.y 整页剩多亮；uY 局部的闪 */
  power: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec3 c=pg(p);vec3 k=1.-c;k=mix(vec3(lum(k)),k,.35)*vec3(.93,.95,1.06);c=mix(c,k,uX.x);c*=uX.y;float a=max(uX.x,1.-uX.y);o=vec4(c,S(0.,.04,a));}`,
  /** 光：uX.xy 光源（像素），uX.z 色彩抽走几成，uX.w 白到几成；uY.x 颜色回来的圈有多大（像素），uY.y 影子多长 */
  gaze: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS,L=uX.xy;vec3 c=pg(p);float l=lum(c),far=length(p-L);
/* 颜色从四周往光那儿流走 */float dr=clamp(uX.z*1.6-(1.-far/length(uS))*.6,0.,1.);vec3 g=vec3(l)*vec3(.95,1.,1.07);vec3 k=mix(c,g*(1.-.35*dr),dr);
float al=dr;
if(uX.w>.001){vec2 dn=normalize(L-p+1e-3),d=dn*uY.y*(.35+.9*far/uS.y)/26.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),sh=0.,w=1.;
for(int i=0;i<26;i++){vec2 q=p+d*(float(i)+j)+dn*2.;vec3 m=mapl(q,.6+float(i)*.07);sh=max(sh,clamp(m.g*1.7+m.b*.55,0.,1.)*w);w*=.955;}
sh*=.95;vec3 m=map(p);float ink=clamp(m.g*1.6,0.,1.),bx=mapl(p,1.5).r*2.;
float fall=1./(1.+sq(far/(uS.y*.62)));float core=exp(-sq(far/(uS.y*.2)));
/* 冷白：纸是月光那种白，影子是很淡的蓝灰，字是影子的根 */vec3 paper=mix(vec3(.62,.70,.82),vec3(.965,.985,1.),fall)+core*.12;paper-=bx*.025;vec3 shade=mix(vec3(.30,.37,.50),vec3(.17,.21,.30),1.-fall);
vec3 w3=mix(paper,shade,sh*.86*(1.-core*.7));w3=mix(w3,vec3(.07,.085,.13),ink);
/* 图片洗成淡淡的冷影 */float im=S(.05,.2,abs(c.r-c.g)+abs(c.g-c.b))*(1.-ink);w3=mix(w3,w3*mix(vec3(1.),g*1.5,.32),im);
float wh=S(0.,1.,uX.w*1.9-far/length(uS)*.9);k=mix(k,w3,wh);al=max(al,wh);}
/* 颜色一圈一圈回来 */if(uY.x>0.){float e=uY.x-far,ring=0.;for(float i=0.;i<4.;i++){float r=uY.x*(1.-i*.17)-i*8.;ring+=exp(-sq((far-r)/(5.+i*3.)))*(.8-i*.17);}float b=S(-30.,26.,e);k=mix(k,c,b);al*=1.-b;k+=vec3(.75,.87,1.)*ring*.5*(1.-b*.4);al=max(al,clamp(ring*.7,0.,1.));}
o=vec4(k,clamp(al*1.6,0.,1.));}`,
  /** 水：uX.x 水面离底多高（像素），uX.y 往哪边歪，uX.z 浪多大，uX.w 搅得多乱；uY.xy 漩涡在哪，uY.z 漩得多深，uY.w 半径；uZ.x 玻璃上糊了几成水，uZ.y 水珠几成，uZ.z 从哪一刻开始；uV 溅起的那一下（x 像素、几秒） */
  tide: `float top(float x){float t=uT;float y=uS.y-uX.x+uX.y*(x/uS.x-.5);y+=(sin(x*.021+t*2.1)*.5+sin(x*.043-t*3.1)*.3+sin(x*.011+t*1.3)*.7)*uX.z;if(uV.y>0.){float d=abs(x-uV.x),w=uV.y*330.;y-=sin(clamp((d-w)*.045,-3.1416,3.1416))*exp(-sq((d-w)/90.))*uV.z*exp(-uV.y*1.6);}return y;}
float waves(vec2 p){float t=uT;return fbm(p*.012+vec2(t*.25,-t*.18))+fbm(p*.021+vec2(-t*.3,t*.22))*.7+n1(p*.05+t*.6)*.18;}
float caus(vec2 p){float t=uT*.55,c=0.;vec2 q=p*.017;for(int i=0;i<3;i++){float f=float(i);q+=vec2(sin(q.y*1.7+t+f*2.),cos(q.x*1.9-t*1.2+f));c+=.5/(abs(sin(q.x+q.y+t*.6))+.12);}return pow(c*.27,3.);}
/* 玻璃上的水珠：大的往下滑、后面拖一道擦干净的印子，小的趴着不动 */
vec3 drop(vec2 p,float k){vec2 g=vec2(46.,150.),q=p;float col=floor(q.x/g.x),r=h1(vec2(col,3.));q.y-=uT*(26.+60.*r)*uZ.w+r*400.;vec2 id=floor(q/g);float h=h1(id);if(h>.62*k)return vec3(0.);vec2 f=fract(q/g)-.5;float t=fract(uT*(.18+.2*h)+h*7.);float y=.32-.64*(1.-pow(1.-t,3.));float x=(h1(id+.7)-.5)*.5+sin(p.y*.05+h*9.)*.05;vec2 d=(f-vec2(x,-y))*g;d.y*=.86;float R=7.+7.*h;float b=S(R,R*.55,length(d));float up=S(0.,20.,-d.y)*S(120.,0.,-d.y);float tr=S(R*.62,R*.3,abs(d.x+sin(p.y*.09+h*20.)*2.))*up*step(d.y,0.);
vec2 n=d/R*b;return vec3(n,max(b,tr*.55));}
vec3 bead(vec2 p,float k){vec2 q=p/15.,id=floor(q),f=fract(q)-.5;vec2 j=h2(id)-.5;float h=h1(id+5.),R=.1+.26*h;if(h1(id+9.)>.5*k)return vec3(0.);vec2 d=f-j*.5;float b=S(R,R*.5,length(d));return vec3(d/R*b,b);}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec2 q=p;float al=0.;vec3 add=vec3(0.);float y0=top(p.x),dep=p.y-y0;float in_=S(-.8,.8,dep)*step(1.,uX.x);
/* 漩涡：页面跟着拧 */if(uY.z>0.){vec2 d=p-uY.xy;d.y*=1.5;float r=length(d),k=uY.z*exp(-sq(r/uY.w));float a=k*1.7;vec2 e=vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a));e.y/=1.5;q=uY.xy+e*(1.+k*.25);al=S(.004,.04,k);float arm=sin(atan(d.y,d.x)*3.+r*.03-uT*7.);add+=mix(cA,cW,.4)*pow(max(0.,arm),4.)*k*.22;}
if(in_>0.){float e=1.4,h=waves(p),hx=waves(p+vec2(e,0.)),hy=waves(p+vec2(0.,e));vec2 n=vec2(hx-h,hy-h)/e;float amp=(120.+260.*uX.w)*S(0.,46.,dep);q+=n*amp*2.2;q.y-=min(dep*.02,5.);vec3 c=pg(q);float z=clamp(dep/uS.y,0.,1.);
vec3 deep=mix(cA*.34,cB*.10,z);float ab=.30+.34*S(0.,.5,z);c=mix(c*mix(vec3(1.),cA*1.5,.5)*(1.-.4*lum(c)),deep,ab*.72);c+=caus(p+n*200.)*mix(cA,cW,.5)*.34*exp(-z*3.4);float sp=pow(clamp(1.-abs(n.x*60.+n.y*38.-.3),0.,1.),9.);c+=cW*sp*.10;
/* 水面那道亮线：上沿一条高光，底下一层薄薄的弯月 */c+=mix(cA,cW,.65)*(exp(-sq((dep-1.6)/1.5))*1.1+exp(-dep/7.)*.35);c*=1.-.35*exp(-sq((dep-8.)/5.));o=vec4(c+add,1.);float up_=S(-7.,0.,dep)*(1.-in_);o.a=max(in_,al);if(in_<1.)o.rgb=mix(pg(q)+add,o.rgb,in_);if(uZ.x+uZ.y<=0.)return;}
else{vec3 c=pg(q);c+=mix(cA,cW,.6)*exp(-sq((dep+1.2)/1.6))*step(1.,uX.x)*.7;al=max(al,exp(-sq((dep+1.2)/2.4))*step(1.,uX.x));o=vec4(c+add,al);if(uZ.x+uZ.y<=0.)return;}
/* 拍在玻璃上：一整层水往下淌，剩下一颗颗水珠；手指擦过的地方就干净了 */
float w=rubbed(p);float sh=uZ.x;vec2 n=vec2(0.);float clear=0.;vec3 c=o.rgb;
if(sh>0.){float f1=fbm(vec2(p.x*.028,p.y*.006-uT*1.7)),f2=fbm(vec2(p.x*.028+.04,p.y*.006-uT*1.7)),f3=fbm(vec2(p.x*.028,p.y*.006-uT*1.7+.03));n+=vec2(f2-f1,f3-f1)*900.*sh;}
vec3 d=vec3(0.);float k=uZ.y*(1.-w);if(k>.01){vec3 a=drop(p,k),b=drop(p*1.35+vec2(23.,90.),k),e=bead(p,k),e2=bead(p*1.9+7.,k);d=vec3(a.xy*1.+b.xy*.9+e.xy*.7+e2.xy*.5,max(max(a.z,b.z),max(e.z,e2.z)));}
float fog=max(sh*.9,uZ.y*.62)*(1.-w)*(1.-S(.1,.6,d.z));vec2 r=p+n+d.xy*-26.;vec3 cl=pgl(r,.3+fog*3.2);cl=mix(cl,cl*.86+cA*.07+.025,fog);if(uX.x>1.&&in_>0.)cl=mix(cl,o.rgb,.6);
float li=dot(d.xy,normalize(vec2(-.5,-.8)));cl+=cW*(pow(max(li,0.),5.)*.95+pow(max(-li,0.),3.)*.16)*step(.01,d.z)-S(.55,1.,length(d.xy))*.12;cl+=cW*pow(clamp(length(n)*.012,0.,1.),2.)*.4*sh;
float kk=max(clamp(sh*1.5,0.,1.)*(1.-w),clamp(fog*3.+d.z*2.,0.,1.));o=vec4(mix(c,cl,kk),max(o.a,kk));}`,
  /** 拆装：uX.x 字变成指令几成，uX.y 从上往下走到哪儿（像素），uX.z 四道口子划到几成，uX.w 张多开（像素）；uY.xy 口子中间在哪，uY.z 多斜，uY.w 焊到几成；uZ 间距、长度 */
  forge: `${GLY}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec2 q=p;float al=0.;vec3 em=vec3(0.),beh=vec3(0.);float gap=0.;
if(uX.z>0.){float cs=cos(uY.z),sn=sin(uY.z);vec2 z=p-uY.xy;float u=z.x*cs+z.y*sn,v=-z.x*sn+z.y*cs;vec2 nn=vec2(-sn,cs);float L=uZ.y;float sh=0.;
for(int i=0;i<4;i++){float o_=(float(i)-1.5)*uZ.x,f=u/L,run=S(uX.z*2.5-1.1+.04,uX.z*2.5-1.1-.04,f+float(i)*.05);float wd=uX.w*sqrt(max(0.,1.-f*f))*run*(1.-S(uY.w*2.4-1.2+.05,uY.w*2.4-1.2-.05,f+float(i)*.06));float d=abs(v-o_)-wd*.5;gap=max(gap,S(.8,-.8,d)*step(.3,wd));float s=clamp((v-o_)/max(uZ.x*.5,1.),-1.,1.);q-=nn*sign(v-o_)*wd*.5*exp(-abs(v-o_)/(uZ.x*.34));sh+=S(16.,0.,d)*step(.5,wd)*.32;
em+=(mix(cB,cW,.75)*exp(-abs(d)/1.1)*1.5+cB*exp(-abs(d)/6.)*.3)*step(.4,wd)*S(1.,.9,abs(f));
/* 焊缝：还红着，慢慢凉 */float we=S(uY.w*2.4-1.2+.03,uY.w*2.4-1.2-.03,f+float(i)*.06)*step(abs(f),1.)*run*step(.001,uY.w);float hot=exp(-max(0.,uY.w*2.4-1.2-f-float(i)*.06)*3.2);em+=vec3(1.,.42,.1)*exp(-abs(v-o_)/1.6)*we*hot*1.6+vec3(1.,.8,.5)*exp(-abs(v-o_)/.8)*we*hot*1.2;}
al=S(.2,1.4,length(q-p));al=max(al,clamp(sh,0.,1.));
/* 口子后面：页面底下跑着的指令 */vec2 b=p*1.0+vec2(0.,uT*46.);float c0=floor(p.x/9.),rain=pow(fract(h1(vec2(c0,1.))-p.y/uS.y*1.4+uT*(.35+.5*h1(vec2(c0,2.)))),5.);beh=vec3(.008,.014,.020)+mix(cB,cW,.35)*gly(p,14.,1.)*(.18+1.6*rain);al=max(al,gap);em*=1.-gap*.3;
vec3 c=pg(q)*(1.-clamp(sh,0.,1.)*.6);c=mix(c,beh,gap)+em;o=vec4(c,clamp(max(al,lum(em)*2.),0.,1.));}else o=vec4(pg(p),0.);
/* 字变成一行行指令：从上往下扫 */if(uX.x>0.){float k=uX.x*S(uX.y+14.,uX.y-26.,p.y+ (h1(vec2(floor(p.x/8.),1.))-.5)*36.);if(k>0.&&gap<.5){vec3 m1=mapl(q,2.),m=map(q);float row=S(.08,.3,m1.g);vec3 c=o.rgb;vec3 flat_=pgl(q+vec2(0.,0.),0.);float ink=clamp(m.g*1.5,0.,1.);vec3 bg=mix(flat_,pgl(q,4.5),S(.1,.5,ink+row));vec3 code=mix(cB,cW,.55)*gly(q,11.,0.)*(.55+.6*h1(floor(q/vec2(7.,11.))+floor(uT*3.)));c=mix(c,bg*.8+code*row,k*row);float fl=exp(-abs(p.y-uX.y)/9.)*step(.01,1.-abs(uX.x-1.)*.5);c+=mix(cB,cW,.7)*fl*(.12+row*.5)*uX.x;o=vec4(c,max(o.a,max(k*row,fl*.5*uX.x)));}}}`,
  /** 一脚：uX.x 震波走到离底多高（像素），uX.y 多高的浪，uX.z 第二道；uY 每一行字跳多高 */
  stomp: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;float d=0.,al=0.,lg=0.;for(int i=0;i<2;i++){float f=i==0?uX.x:uX.z,a=i==0?uX.y:uX.w;if(a<=0.)continue;float y=uS.y-p.y-f-sq((p.x/uS.x-.5)*2.)*-34.;float w=exp(-sq(y/54.));d+=w*a;lg+=y/54.*w*a;}vec2 q=p+vec2(0.,d);vec3 c=pg(q)*(1.+lg*.05);c=mix(c,c*vec3(1.05,.98,.88),clamp(abs(d)*.04,0.,1.));o=vec4(c,S(.3,1.6,abs(d)));}`,
  /** 代码：空的地方淡淡地下着代码雨；手指抹过的字变回源码，过一会儿自己编译回来；有一块框还没编译，里头全是代码。
   *  uX.x 雨多浓，uX.y 抹过的字变几成，uX.z 雨下得多快；uY 没编译的那块框（像素），uZ.x 它还剩几成没编译，uZ.y 编译扫到哪儿了（像素），uZ.z 圆角 */
  code: `${GLY}float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec3 c=pg(p),m=map(p);float day=S(.45,.62,lum(pgl(p,5.))),a=0.;vec3 lit=mix(mix(cB,cW,.35),vec3(.05,.24,.42),day);
/* 空处的雨：字格子大一点，拖着一串暗下去的尾巴；越靠两边越密，有字有图的地方不下 */
if(uX.x>0.){float z=12.,gw=z*.62,c0=floor(p.x/gw),sp=.05+.10*h1(vec2(c0,2.)),ph=fract(p.y/uS.y*1.15-uT*sp*uX.z+h1(vec2(c0,1.))),tail=pow(ph,7.),head=S(.965,.985,ph);float side=1.-S(0.,.34,min(uv.x,1.-uv.x)),on=step(h1(vec2(c0,9.)),.34+.5*side);float free=(1.-S(.02,.22,mapl(p,3.).g))*(1.-.86*S(.1,.6,m.r));float k=gly(p,z,1.)*(tail*.75+head*1.4)*on*free*uX.x*(.45+.75*side);k=min(k,1.);c=mix(c,lit*(1.+.8*head)+c*(1.-day)*.35,k);a=max(a,S(0.,.05,k));}
/* 抹过的字：露出底下的源码，边上带一圈还在闪的字 */
float w=rubbed(p);if(w>.01&&uX.y>0.){float cell=h1(floor(p/vec2(6.8,11.))+3.),k=S(cell*.75,cell*.75+.25,w)*uX.y,row=S(.05,.26,mapl(p,2.).g),ink=clamp(m.g*1.5,0.,1.);vec3 bg=mix(c,pgl(p,4.5),S(.03,.4,ink+row));float g=gly(p,11.,0.)*(.75+.7*h1(floor(p/vec2(6.8,11.))+floor(uT*4.)));vec3 t=mix(bg*mix(1.-.35*row,1.-.05*row,day),lit*1.35+bg*(1.-day)*.2,min(1.,g*1.25)*max(row,.12));float edge=S(.02,.3,w)*S(.95,.4,w)*gly(p,11.,2.)*.8*(1.-row);t=mix(t,lit,edge*.55);c=mix(c,t,k);a=max(a,k);}
/* 没编译的框：一整块都是源码，扫过去的上半截已经编译好了 */
if(uZ.x>0.){vec2 b=uY.zw*.5;float d=rb(p-uY.xy-b,b,uZ.z),ins=S(.8,-.8,d);float ln=floor((p.y-uY.y)/12.),un=S(uZ.y-2.,uZ.y+10.,p.y+(h1(vec2(floor(p.x/8.),1.))-.5)*22.)*uZ.x*ins;if(un>.004){vec2 q=p-uY.xy;float ind=floor(h1(vec2(ln,5.))*3.)*13.+12.,wd=ind+(.25+.65*h1(vec2(ln,6.)))*(uY.z-ind-14.);float has=step(ind,q.x)*step(q.x,wd)*step(.12,h1(vec2(ln,7.)));vec3 bg=mix(vec3(.020,.030,.052),vec3(.90,.94,.98),day);bg+=pgl(p,5.)*.10*(1.-day);float g=gly(vec2(q.x,q.y),12.,3.)*has;/* 有几截是亮的：关键字 */float key=step(.72,h1(vec2(floor(q.x/38.),ln)));vec3 tc=mix(lit*.62,mix(cW,vec3(.02,.12,.30),day),key*.8);float cur=step(abs(q.x-wd-5.),3.2)*step(fract(q.y/12.),.8)*step(.92,h1(vec2(ln,8.)))*step(.5,fract(uT*1.3));vec3 t=mix(bg,tc*1.15,min(1.,g+cur));t+=lit*.05*(1.-day)*S(.5,.0,abs(fract(q.y/uY.w*1.-uT*.11)-.5)*8.);/* 换进来的时候一格一格地坏掉 */float on=step(h1(floor(q/vec2(20.,12.))+.5),un*1.3);c=mix(c,t,on);a=max(a,on*ins);}
float fl=exp(-abs(p.y-uZ.y)/5.)*ins*uZ.x*S(uY.y-3.,uY.y+4.,uZ.y)*S(uY.y+uY.w+3.,uY.y+uY.w-6.,uZ.y);c+=lit*fl*1.5;a=max(a,min(1.,fl*1.4));}
o=vec4(c,a);}`,
  /** 窗花：只长在玻璃边角上的霜，手指捂化了还会长回来。uX.x 长到几成，uX.y 多厚，uX.z 第四朵（飞刀那儿）长到几成；uY uZ uV uU 四朵：xy 在哪儿（像素）、z 转多少、w 多大 */
  rime: `uniform sampler2D uGn;uniform float uGk;float ar(vec2 d,float an,float R){float c=cos(an),s=sin(an);d=mat2(c,-s,s,c)*d/R;if(max(abs(d.x),abs(d.y))>.985)return 0.;return texture(uGn,(d*.5+.5)*288./vec2(680.,288.)).r;}
float one(vec2 d,vec4 v,float g){if(v.w<1.||g<=0.)return 0.;float R=v.w,l=length(d);if(l>R*1.02)return 0.;float q=g*R*1.25;return max(ar(d,v.z,R)*S(q,q-R*.22,l*(1.+.10*n1(d*.03))),.8*ar(d,v.z+.52,R*.6)*S(q*.7,q*.7-R*.22,l));}
float ice_(vec2 p){vec2 z=p+(n2(p*.013)-.5)*14.;return max(max(one(z-uY.xy,uY,uX.x),one(z-uZ.xy,uZ,uX.x)),max(one(z-uV.xy,uV,uX.x),one(z-uU.xy,uU,uX.z)));}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec2 e_=min(p,uS-p);float bd=exp(-min(e_.x,e_.y)/20.)*uX.x,h=ice_(p);if(h<.004&&bd<.03){o=vec4(pg(p),0.);return;}
float w=S(.05,.7,rubbed(p)+(n1(p*.17)-.5)*.2*step(.02,rubbed(p))),bl=(1.-w)*uX.y;float hx=ice_(p+vec2(1.8,0.)),hy=ice_(p+vec2(0.,1.8)),m=n1(p*.16)*.55+n1(p*.41)*.45;vec2 g=vec2(hx-h,hy-h);float on=max(S(.0,.35,h),S(.05,.5,bd))*bl;
vec2 q=p-g*26.*bl;float l=(.4+1.3*h+1.5*bd)*bl;vec3 c=pgl(q,l)*.5+pgl(q+vec2(2.2,1.3)*bl,l)*.25+pgl(q-vec2(1.3,2.2)*bl,l)*.25;c=mix(c,c*vec3(.62,.76,.90),on*.6)+vec3(.09,.15,.22)*bd*bl*(.4+.7*m);
vec3 N=normalize(vec3(-g*4.2,1.)),Li=normalize(vec3(-.5,.72,.45));float df=max(dot(N,Li),0.),sp=pow(max(dot(N,normalize(Li+vec3(0.,0.,1.))),0.),26.),rime=clamp(pow(h,.85)*1.3+bd*bd*.5*S(.3,.8,m),0.,1.)*bl;c=mix(c,vec3(.74,.90,1.)*(.14+1.2*df*df),rime*.9);float tw=pow(n1(p*.5+uT*.25),9.)*5.;c+=cW*(sp*1.3+tw*h)*h*bl;
/* 化开的边上一圈水光 */float ed=S(.0,.4,w)*S(1.,.5,w)*max(h,bd);c+=vec3(.30,.45,.55)*ed*uX.y;o=vec4(c,clamp(max(on,ed),0.,1.));}`,
  /** 提灯：手里拿着一颗星走，走到哪儿哪儿亮，字拖着影子。uX.xy 星在哪儿（像素），uX.z 四周暗下去几成，uX.w 照多远（像素），uY.x 影子多长（像素） */
  lamp: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS,L=uX.xy;vec3 c=pg(p);float k=uX.z,far=length(p-L);if(k<.004){o=vec4(c,0.);return;}
vec2 dn=(L-p)/max(far,1.);float st=min(far,uY.x*(.4+far/uX.w))/18.,j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),sh=0.,w=1.;for(int i=0;i<18;i++){vec3 m=mapl(p+dn*(st*(float(i)+j)+1.5),.4+float(i)*.09);sh=max(sh,clamp(m.g*1.7+m.b*.5,0.,1.)*w);w*=.95;}
vec3 m=map(p);float ink=clamp(m.g*1.6,0.,1.);sh*=1.-ink;float f=1./(1.+sq(far/uX.w)),core=exp(-sq(far/(uX.w*.45)));float day=S(.45,.62,lum(pgl(p,5.)));
/* 冷白：光照到的地方提亮，影子是压下去的蓝灰；框边朝着光的那一道最亮 */vec3 dimd=c*mix(vec3(.20,.23,.30),vec3(.42,.46,.55),day),lit=c*(1.02+.55*core)+vec3(.80,.90,1.)*(.055+.10*core)*f*(1.-day*.6);vec3 r=mix(dimd,lit,clamp(f*1.45,0.,1.)*(1.-.86*sh));r+=vec3(.85,.93,1.)*m.b*f*.55*(1.-day*.7);o=vec4(mix(c,r,k),S(0.,.25,k));}`,
  /** 没烧透的框角：uX.xyzw 四处各焦几成；uY uZ uV uU 四处：xy 在哪儿（像素）、z 烧进去多远（像素）、w 边上多红 */
  singe: `float e_=-9.,h_=0.,k_=0.;void at(vec2 p,vec4 c,float k,float n){if(abs(c.z)<1.)return;/* 纸烧了才有洞：只烧框里头那一角，c.z 的正负是右上角还是左上角 */if((p.x-c.x)*sign(c.z)>5.5||p.y<c.y-5.5)return;float d=(abs(c.z)*(1.+(n-.5)*1.25)-length((p-c.xy)*vec2(.86,1.1)))/22.;if(d>e_){e_=d;h_=c.w;k_=k;}}
void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;float n=fbm(p*.055)*.65+fbm(p*.16+5.)*.35;at(p,uY,uX.x,n);at(p,uZ,uX.y,n);at(p,uV,uX.z,n);at(p,uU,uX.w,n);vec3 c=pg(p);if(e_<-1.6){o=vec4(c,0.);return;}
/* 从外往里：烤黄 → 焦黑 → 灰里透着红 */float br=S(-1.5,-.1,e_)*k_,ch=S(-.25,.30,e_)*k_;vec3 k=c*mix(vec3(1.),vec3(.60,.36,.18),br);k=mix(k,vec3(.035,.026,.024)*(.5+n),ch*.94);float ln=exp(-sq((e_-.04)*7.)),in_=S(.1,.9,e_)*pow(n1(p*.13+vec2(uT*.35,-uT*.6)),2.6);vec3 em=(vec3(1.,.24,.04)*(ln*1.1+in_*1.25)+vec3(1.,.66,.28)*exp(-sq((e_-.04)*17.))*.95)*(.55+.75*n1(p*.10+vec2(uT*.9,-uT*1.3)))*h_;o=vec4(k+em,clamp(max(br,lum(em)*2.4),0.,1.));}`,
  /** 哈气：玻璃四边蒙着一层白雾，手指抹过的地方就清楚了。uX.x 多浓，uX.y 有多宽（像素），uX.z 从底往上到多高算水下（像素，水下没有雾），uX.w 当中也蒙几成 */
  mist: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS;vec2 e=min(p,uS-p);float n=fbm(p*.013+vec2(uT*.02,0.))*.7+fbm(p*.045)*.3;float d=min(e.x*1.15,p.y*.8+20.)-(n-.5)*uX.y*1.5;d=min(d,length(max(vec2(uX.y*1.6)-e,0.))>0.?uX.y*1.6-length(max(vec2(uX.y*1.6)-e,0.))*1.0:d);float k=uX.x*max(S(uX.y,uX.y*.12,d),uX.w*(.5+n));float w=rubbed(p);w=S(.12,.75,w+(n1(p*.21)-.5)*.22);k*=1.-w;k*=S(-2.,16.,uS.y-uX.z-p.y);if(k<.006){o=vec4(pg(p),0.);return;}
float g=h1(floor(p*1.7));float l=k*3.1;vec3 c=pgl(p,l)*.4+pgl(p+vec2(2.6,1.4)*k,l)*.2+pgl(p-vec2(1.4,2.6)*k,l)*.2+pgl(p+vec2(-2.2,2.)*k,l)*.2;c=mix(c,mix(cA*.5+.42,vec3(.80,.88,.93),.5)*(.62+.10*g),k*(.36+.16*n));/* 抹过的边上挂着一溜更密的水 */float ed=S(.0,.35,w)*S(1.,.55,w);c+=vec3(.10,.13,.15)*ed*uX.x;o=vec4(c,S(0.,.10,k));}`,
  /** 草木：uX.x 整页染绿几成，uX.y 一刀：斜着错开多少（像素），uX.z 刀口过哪儿（占高），uX.w 多斜；uY.xy 落子在哪，uY.z 根须走到多远（像素），uY.w 多亮 */
  grow: `void main(){vec2 p=vec2(uv.x,1.-uv.y)*uS,q=p;float al=0.;vec3 em=vec3(0.);if(uX.y!=0.){float c=cos(uX.w),s=sin(uX.w);vec2 z=p-vec2(uS.x*.5,uS.y*uX.z);float v=-z.x*s+z.y*c,g=abs(uX.y)*.35;float sd=sign(v);q-=vec2(c,s)*sd*uX.y*.5;q-=vec2(-s,c)*sd*g*.5;float in_=S(1.,-1.,abs(v)-g*.5);em+=mix(cA,cW,.7)*exp(-abs(abs(v)-g*.5)/2.2)*.9*clamp(g*.6,0.,1.);vec3 c1=pg(q);o=vec4(mix(c1,cA*.05,in_)+em,1.);al=1.;}else o=vec4(pg(p),0.);
if(uY.w>0.){/* 根从框和框的缝里走：避开框，缝里亮 */vec3 m=map(q),ml=mapl(q,3.);float d=length(p-uY.xy),gap_=(1.-S(.02,.3,m.r+m.g))*S(.02,.16,ml.r+ml.b);float n=fbm(p*.03+3.),v=pow(clamp(1.-abs(n-.5)*9.,0.,1.),2.)+pow(clamp(1.-abs(fbm(p*.055+9.)-.5)*12.,0.,1.),2.)*.7;float on=S(uY.z,uY.z-70.,d),fr=exp(-sq((d-uY.z+20.)/34.));vec3 g=(cA*.55+cW*.25*fr)*(v*(.25+gap_*1.2))*on*uY.w;o.rgb+=g;o.a=max(o.a,clamp(lum(g)*4.,0.,1.));}
if(uX.x>0.){o.rgb=mix(o.rgb,o.rgb*mix(vec3(1.),cA*1.35+.12,.7),uX.x);o.a=max(o.a,uX.x);}}`,
};

export const pageSrc = (id: string) => HEAD + PAGES[id];

/* ---------- 一块块掀起来的页面 ---------- */
/** 一块：本来在哪儿（像素），挪到哪儿、怎么转；厚多少（像素）；shape 0 圆角方 1 六边形 2 一块坑 3 影子 4 补丁（把字抹平） */
export type Slab = { box: Box; at?: V3; m?: M3; size?: number; thick?: number; shape?: 0 | 1 | 2 | 3 | 4; k?: number; /** 正面多亮 */ lit?: number; /** 染成金属 / 冰 几成 */ mat?: number; /** 边上发光几成 */ em?: number; /** 动得快：虚一点 */ blur?: number; /** 烧掉几成 */ dis?: number };
export const SLAB_N = 24, LAYERS = 7;
/** 排好先后，一块要连画几层才有厚度 */
export function packSlabs(all: Slab[], flat: M3): { one: Float32Array<ArrayBuffer>; many: Float32Array<ArrayBuffer> } {
  const L = all.filter((s) => (s.k ?? 1) > 0.005), low = L.filter((s) => (s.shape || 0) > 1), top = L.filter((s) => (s.shape || 0) < 2).sort((a, b) => (a.at?.[2] || 0) - (b.at?.[2] || 0));
  const put = (P: Slab[]) => { const d = new Float32Array(P.length * SLAB_N); P.forEach((s, i) => d.set([s.box[0], s.box[1], s.box[2], s.box[3], ...(s.at || [0, 0, 0]), s.size ?? 1, ...(s.m || flat), s.box[4], s.thick ?? 5, s.shape || 0, s.k ?? 1, s.lit ?? 1, s.mat || 0, s.em || 0], i * SLAB_N)); return d; };
  return { one: put(low), many: put(top) };
}
/** at 是离开原位多少（以半径为 1），y 朝上 */
export const SLAB_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec3 m0;layout(location=4) in vec3 m1;layout(location=5) in vec3 m2;layout(location=6) in vec4 d;layout(location=7) in vec3 e;uniform vec2 uO,uS;uniform float uR,uCam;uniform int uLay;out vec2 q;flat out vec4 vb,vd;flat out vec3 ve,N;flat out float lay;
void main(){float L=uLay>1?float(gl_InstanceID%uLay)/float(uLay-1):1.;lay=L;vb=b;vd=d;ve=e;float pad=d.z>2.5&&d.z<3.5?1.7:1.03;q=a*b.zw*.5*pad;mat3 M=mat3(m0,m1,m2);vec3 P=M*(vec3(q.x,-q.y,(L-1.)*d.y)/uR*c.w);vec2 o0=(b.xy+b.zw*.5-uO)/uR;P+=vec3(o0.x,-o0.y,0.)+c.xyz;N=M[2];float z=uCam/max(uCam-P.z,.12);vec2 s=uO+vec2(P.x,-P.y)*z*uR;gl_Position=vec4(s.x/uS.x*2.-1.,1.-s.y/uS.y*2.,0.,1.);}`;
export const SLAB_FS = `in vec2 q;flat in vec4 vb,vd;flat in vec3 ve,N;flat in float lay;uniform sampler2D uPg,uMp,uN;uniform vec2 uS;uniform vec3 cA,cB,cW,uL;uniform float uT;out vec4 o;
float rb(vec2 p,vec2 h,float r){vec2 d=abs(p)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float hx(vec2 p,float r){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x)-r;}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec2 h=vb.zw*.5;float sh=vd.z,k=vd.w;float d=sh>.5&&sh<1.5?hx(q,h.x):rb(q,h,max(vd.x,.5));
if(sh>2.5&&sh<3.5){float s=1.-smoothstep(-min(h.x,h.y)*.35,min(h.x,h.y)*.65,rb(q,h*.96,vd.x));o=vec4(0.,0.,0.,s*k*.62);return;}
vec2 p=vb.xy+h+q;float a=smoothstep(.7,-.7,d);if(a<=0.)discard;
if(sh>3.5){/* 抹掉字：拿正上方没字的那一行像素铺下来 */vec3 c=mix(texture(uPg,vec2(p.x,vb.y-1.5)/uS).rgb,texture(uPg,vec2(p.x,vb.y+vb.w+1.5)/uS).rgb,clamp((q.y+h.y)/vb.w,0.,1.));o=vec4(c*k*a,k*a);return;}
if(sh>1.5){/* 掀走以后留下的坑：黑的，上沿有影子，下沿接到一点光 */float in_=clamp(-d/14.,0.,1.);float up=clamp((q.y+h.y)/26.,0.,1.);vec3 c=mix(vec3(.010,.009,.016),vec3(.035,.033,.05),up*.7+.3*in_)+cA*.02*ve.x;c+=mix(cA,cW,.4)*exp(-abs(d+1.)/1.4)*(.05+ve.z*1.2)*smoothstep(-.2,1.,q.y/h.y);c*=.75+.5*n1(p*.11);o=vec4(c*k*a,k*a);return;}
vec3 n=normalize(N);if(lay<.999){/* 侧面：一层层叠出来的厚度 */float t=lay;float e=clamp(dot(normalize(vec3(q.x/h.x,-q.y/h.y,.4)),normalize(vec3(-.4,.7,.5))),0.,1.);vec3 c=mix(texture(uPg,p/uS).rgb*.22+vec3(.018,.017,.028),mix(vec3(.16,.175,.21),vec3(.66,.72,.80),e),ve.y);if(sh>.5&&sh<1.5)c=mix(vec3(.12,.24,.36),vec3(.62,.82,.96),e);c*=(.35+.75*t)*(.6+.8*e);c+=mix(cA,cW,.3)*ve.z*.8*exp(d*.25);o=vec4(c*k*a,k*a);return;}
vec3 c=texture(uPg,p/uS).rgb;vec3 L=normalize(uL);float df=dot(n,L);float li=mix(1.,clamp(.45+.75*max(df,0.),0.,1.6),clamp((1.-n.z)*7.,0.,1.));vec3 H=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(n,H),0.),40.)*clamp((1.-n.z)*9.,0.,1.);
float be=smoothstep(-3.2,-.6,d),dir=clamp(dot(normalize(vec2(q.x/h.x,q.y/h.y)+1e-4),vec2(-.5,-.85)),-1.,1.);
if(sh>.5&&sh<1.5){float l=dot(c,vec3(.32,.5,.18));c=mix(c,vec3(l),.5)*vec3(.74,.92,1.12)+vec3(.05,.10,.15);float e=smoothstep(-9.,-.5,d+n1(p*.2)*4.);c=mix(c,vec3(.80,.91,.98),e*.55);sp+=.5*pow(max(0.,dot(n,H)),12.);}
else if(ve.y>0.){vec3 g=mix(vec3(.13,.14,.17),vec3(.62,.67,.74),smoothstep(-1.,1.,sin(p.x*.02+p.y*.035+n.x*9.+n.y*7.)));float l=dot(c,vec3(.32,.5,.18));c=mix(c,g*(.95+l*.7),ve.y);sp+=ve.y*.25*pow(max(0.,sin(p.y*.05+n.y*12.+uT)),18.);}
c=c*li*ve.x+cW*sp*.35+(dir*.5+.3)*be*step(.01,vd.y)*vec3(.16,.17,.2);c+=mix(cA,cW,.45)*ve.z*(be*1.2+exp(d*.12)*.35);o=vec4(max(c,0.)*k*a,k*a);}`;

/* ---------- 一撮撮的毛、羽毛、叶子 ---------- */
/** 一撮：根在哪儿、朝哪个方向（弧度）、多长多宽、受光几成、颜色、什么样（0 毛 1 羽毛 2 叶子 3 花瓣）、弯多少 */
export type Tuft = { at: V3; ang: number; long: number; wide: number; lit: number; c: V3; k?: number; rim?: number; bend?: number; seed?: number; tip?: number };
export const TUFT_N = 16;
export function packTufts(L: Tuft[]): Float32Array<ArrayBuffer> { const d = new Float32Array(L.length * TUFT_N); for (let i = 0, j = 0; i < L.length; i++, j += TUFT_N) { const s = L[i]; d[j] = s.at[0]; d[j + 1] = s.at[1]; d[j + 2] = s.at[2]; d[j + 3] = s.ang; d[j + 4] = s.long; d[j + 5] = s.wide; d[j + 6] = s.lit; d[j + 7] = s.k ?? 1; d[j + 8] = s.c[0]; d[j + 9] = s.c[1]; d[j + 10] = s.c[2]; d[j + 11] = s.rim ?? 0; d[j + 12] = s.bend ?? 0; d[j + 13] = s.seed ?? i * 0.37; d[j + 14] = s.tip ?? 0; } return d; }
export const TUFT_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;layout(location=3) in vec4 d;layout(location=4) in vec4 e;uniform vec2 uO,uS;uniform float uR,uCam;out vec2 u;flat out vec4 vc,vd,ve;
void main(){float y=a.y*.5+.5,x=a.x;u=vec2(x,y);vc=c;vd=d;ve=e;float an=b.w+e.x*y,l=c.x*y;vec2 dir=vec2(cos(b.w+e.x*y*.5),sin(b.w+e.x*y*.5)),nr=vec2(-sin(an),cos(an));vec2 P=b.xy+dir*l+nr*x*c.y;float z=uCam/max(uCam-b.z,.15);gl_Position=vec4((uO+P*z*uR)/uS*2.-1.,0.,1.);}`;
export const TUFT_FS = `in vec2 u;flat in vec4 vc,vd,ve;uniform sampler2D uN;uniform vec3 cA,cB,cW;uniform float uT,uK;uniform int uKind;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}float h(float x){return fract(sin(x*127.1)*43758.5);}
#define S(a,b,x) smoothstep(a,b,x)
void main(){float x=u.x,y=u.y,sd=ve.y;vec3 c;float a;
if(uKind==0){/* 毛：根上连着，往尖上散成七八绺，每一绺自己收尖 */float w=mix(1.,.42,y*y);float X=x/w;if(abs(X)>1.)discard;float N=6.,g=(X*.5+.5)*N+sin(y*3.+sd*9.)*.35*y,i=floor(g),f=fract(g)-.5;float r=h(i+sd*17.),len=.62+.38*r-.22*X*X;float th=.5*(1.-pow(clamp(y/len,0.,1.),2.4))+.02;float s=smoothstep(th,th-.16,abs(f))*step(y,len);float body=smoothstep(.62,.18,y)*(1.-smoothstep(.72,1.,abs(X)));a=max(s,body)*smoothstep(0.,.10,y);
float st=n1(vec2(g*2.6+sd*31.,y*2.2+sd*7.)),st2=n1(vec2(g*7.+sd*13.,y*3.));float lt=vc.z*(.62+.5*y)*(.72+.42*st+.2*st2-.10*smoothstep(.2,.5,abs(f))*y);c=vd.rgb*lt;c=mix(c,vd.rgb*vec3(.50,.55,.72)*lt,smoothstep(.55,0.,y)*.55);c+=mix(cA,cW,.45)*vd.w*(smoothstep(.35,1.,y)*.55+.45*smoothstep(.55,1.,abs(X)))*(.5+.8*st);}
else if(uKind==1&&ve.z>.5){/* 单根飘着的绒羽：一截光杆，根上是蓬松的绒，往上才是整齐的羽片，尖上圆圆地收 */float w=S(.08,.30,y)*pow(max(0.,1.-pow(y,2.6)),.62)*(x>0.?1.:.72);float sl=y*26.-abs(x)*7.;float fl=S(.62,.22,y);float fr=n1(vec2(sl*(.8+fl),x*2.+sd*9.));float X=abs(x)/max(w*(1.-.55*fl*fr-.10*fr),.02);float cr=S(.80,.95,n1(vec2(floor(sl*.4)+sd*7.,step(0.,x)*9.)))*S(.25,.8,abs(x)/max(w,.02));a=S(1.,.80-.35*fl,X)*(1.-cr*.9)*step(.08,y)*(1.-.35*fl);float st=S(.055,.015,abs(x)*(.6+y));float bar=.5+.5*sin(sl*6.2832);c=vd.rgb*vc.z*(.80+.16*bar*(1.-fl)+.12*(x>0.?1.:-1.)+.1*y);c=mix(c,vd.rgb*vec3(.62,.70,.88)*vc.z,fl*.45);a=max(a,st*S(1.,.9,y));c=mix(c,vd.rgb*1.05*vc.z,st*.7);c+=mix(cA,cW,.6)*vd.w*S(.6,1.,X)*.8;}
else if(uKind==1){/* 羽毛：一根羽轴，两边是斜着的羽枝，边上偶尔裂开一道 */float w=pow(sin(clamp(y*.93+.05,0.,1.)*3.1416),.55)*(y<.5?1.:mix(1.,.86,(y-.5)*2.));float X=x/max(w,.02);if(abs(X)>1.)discard;float sl=y*30.-abs(X)*5.;float cr=smoothstep(.92,1.,n1(vec2(floor(sl*.34)+sd*9.,step(0.,x)*5.))+.12)*smoothstep(.35,.9,abs(X));a=smoothstep(1.,.93,abs(X))*(1.-cr*.85)*smoothstep(0.,.03,y);float bar=.5+.5*sin(sl*6.2832);float side=x>0.?1.06:.9;c=vd.rgb*vc.z*side*(.80+.13*bar*(1.-y*.3)+.12*(1.-abs(X)));c=mix(c,vd.rgb*vec3(.55,.62,.80)*vc.z,smoothstep(.35,0.,y)*.6);c+=vd.rgb*.22*exp(-abs(x)*42.);c+=mix(cA,cW,.6)*vd.w*(smoothstep(.72,1.,abs(X))*.8+smoothstep(.8,1.,y)*.5);}
else if(uKind==2){/* 叶子：中间一条主脉，两边对着长侧脉 */float w=pow(sin(pow(clamp(y,0.,1.),.82)*3.1416),.9);float X=x/max(w,.02);if(abs(X)>1.)discard;a=smoothstep(1.,.9,abs(X));float v=smoothstep(.86,1.,cos((y*7.-abs(x)*2.2)*6.2832))*smoothstep(.0,.2,abs(X));c=vd.rgb*vc.z*(x>0.?1.12:.78)*(.8+.35*n1(vec2(x*3.+sd*9.,y*5.)));c+=vd.rgb*.5*(exp(-abs(x)*26.)+v*.35)*vc.z;c+=mix(cA,cW,.4)*vd.w*smoothstep(.7,1.,abs(X));}
else{/* 花瓣 */float w=pow(sin(pow(clamp(y,0.,1.),1.35)*2.9),.75);float X=x/max(w,.02);if(abs(X)>1.)discard;float n=smoothstep(.12,.0,1.-y-.05*cos(x*4.));a=smoothstep(1.,.92,abs(X))*(1.-n);c=mix(vd.rgb*.72,vec3(1.),smoothstep(.2,1.,y)*.55)*vc.z*(.86+.2*n1(vec2(x*6.+sd,y*2.)));c+=vd.rgb*exp(-abs(x)*20.)*.18+mix(cA,cW,.6)*vd.w*.4;}
a*=vc.w*uK;if(a<.004)discard;c=mix(c,vec3(dot(c,vec3(.33))),0.);o=vec4(max(c,0.)*a,a);}`;
/** 一整条毛茸茸的尾巴：带子的形状，毛在里面算。一绺压一绺地往尖上顺，长短不齐，边上的毛尖自己冒出去 */
export const FUR_FS = `in vec2 v;in vec2 k;uniform sampler2D uN;uniform vec3 cA,cW,uC,uSh;uniform vec4 uF;uniform float uK,uSd;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float hh(float n){return fract(sin(n*91.7+uSd*17.)*4375.5);}
#define S(a,b,x) smoothstep(a,b,x)
/* uF：绺子有多密、整体受光、边上被光勾亮几成、尾巴长是宽的几倍。k.x 是离中线多远、k.y 是这儿有多宽 */
void main(){float y=k.x/max(k.y,1e-5),u=v.x;const float B=.70;float yy=clamp(y/B,-1.,1.);vec2 g=vec2(dFdx(y),dFdy(y));g/=max(length(g),1e-6);
float z=sqrt(max(0.,1.-yy*yy));vec3 L=normalize(vec3(-.42,.70,.60));float df=dot(normalize(vec3(g*yy,z*1.1+.1)),L);
float lite=.30+.78*S(-.6,.98,df);lite*=mix(.36,1.,S(0.,.36,u));
vec3 c=mix(uSh,uC,S(.30,1.0,lite))*(.32+.72*lite);float al=S(1.,.80,abs(y)/B);float U=u*uF.w*6.2;
for(int j=0;j<5;j++){float r=floor(U)-float(j),f0=(U-r)/5.,ro=hh(r);if(f0<0.)continue;
float C=y*exp(-f0*(.46+.30*ro)),M=uF.x*(.8+.5*hh(r+3.3));float q=(C/B*.5+.5)*M+ro*7.+(n1(vec2(U*.35+uSd*9.,C*2.+r*.3))-.5)*1.3;float id=floor(q),h=hh(id*1.7+r*17.),h2=hh(id*3.1+r*5.);
float f=f0-h*.22,len=.50+.28*h2;if(f<=0.)continue;float e=f/len;if(e>=1.)continue;
float x=fract(q)-.5+(h2-.5)*.5*e;float w=.62*pow(1.-e,.55)*S(0.,.12,e+.03);float m=S(w,w-.30,abs(x))*S(B,B*.86,abs(C));if(m<=0.)continue;
float st=n1(vec2(q*4.7+h*9.,f*4.+r*2.1)),s2=n1(vec2(q*11.+h*5.,f*3.+r));
float a=lite*(.74+.42*e)*(.84+.20*st+.16*s2+.16*(h2-.5))*(1.-.16*S(.12,.5,abs(x)));
vec3 k1=mix(uSh,uC,S(.24,.92,a))*(.32+.74*a);float ao=S(0.,.30,e);
c=mix(c,k1,m*ao*.9);al=max(al,m*S(0.,.2,e));}
float ed=S(.55,1.05,abs(y)/B);c+=mix(cA,cW,.5)*uF.z*(ed*.8+.10)*(.3+.9*n1(vec2(U*1.6,y*7.+uSd*5.)));
c*=uF.y;al*=S(0.,.05,u)*S(1.,.985,u)*uK;if(al<.004)discard;o=vec4(max(c,0.)*al,al);}`;
/** 没拓到页面时用的那一页：几块空框 */
export function blankPlan(w: number, h: number): Plan {
  const blocks: Box[] = [], lines: Box[] = [], g = 14; let y = h * 0.1, i = 0;
  while (y < h - 60) { const tall = [96, 66, 120, 84][i % 4], two = i % 3 === 1; if (two) { const q = (w - g * 3) / 2; blocks.push([g, y, q, tall, 14], [g * 2 + q, y, q, tall, 14]); } else blocks.push([g, y, w - g * 2, tall, 16]); for (let j = 0; j < (two ? 1 : 2); j++) lines.push([g + 16, y + 18 + j * 24, (w - g * 2) * (0.7 - j * 0.2), 12, 0]); y += tall + g; i++; }
  return { w, h, blocks, inner: [], lines, hero: null, bg: '#0b0a14', ink: '#e8e4f4' };
}
export function blankPics(p: Plan): { pic: OffscreenCanvas; map: OffscreenCanvas } {
  const pic = new OffscreenCanvas(p.w, p.h), map = new OffscreenCanvas(p.w >> 1, p.h >> 1), g = pic.getContext('2d', { alpha: false })!, m = map.getContext('2d', { alpha: false })!;
  g.fillStyle = '#0a0912'; g.fillRect(0, 0, p.w, p.h); m.scale(0.5, 0.5); m.globalCompositeOperation = 'lighter';
  for (const b of p.blocks) { for (const c of [g, m]) { c.beginPath(); c.roundRect(...b); } g.fillStyle = '#161523'; g.fill(); g.strokeStyle = '#332f48'; g.stroke(); m.fillStyle = '#700'; m.fill(); m.strokeStyle = '#00f'; m.stroke(); }
  for (const l of p.lines) { g.fillStyle = '#4b4763'; g.fillRect(l[0], l[1], l[2], l[3]); m.fillStyle = '#0a0'; m.fillRect(l[0], l[1], l[2], l[3]); }
  return { pic, map };
}
