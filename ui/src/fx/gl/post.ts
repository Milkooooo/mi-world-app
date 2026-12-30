// 收尾：泛光、光柱、冲击波把画面推歪、镜片色散、压高光。先按“真实亮度”画，最后才变成屏幕上的颜色，所以亮的地方会溢出光来。
import { LIT } from './relight';
export const FULL_VS = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
/** 缩小一半；第一次缩的时候只留亮的 */
export const DOWN_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx;uniform float uTh;out vec4 o;void main(){vec4 q=texture(uH,uv+uPx*vec2(-1.,-1.))+texture(uH,uv+uPx*vec2(1.,-1.))+texture(uH,uv+uPx*vec2(-1.,1.))+texture(uH,uv+uPx);q*=.25;vec3 c=q.rgb;c=clamp(c,vec3(0.),vec3(12.));if(!(c.r+c.g+c.b<99.))c=vec3(0.);if(uTh>0.){/* 实打实的东西（不透明的）只有特别亮的那几点才算光，本身不许发糊 */float m=max(c.r,max(c.g,c.b)),a=clamp(q.a,0.,1.);c*=max(0.,m-uTh-a*1.5)/max(m,1e-3);}o=vec4(c,1.);}`;
export const UP_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx;uniform float uK;out vec4 o;void main(){vec3 c=texture(uH,uv).rgb*4.;c+=(texture(uH,uv+uPx*vec2(1.,0.)).rgb+texture(uH,uv-uPx*vec2(1.,0.)).rgb+texture(uH,uv+uPx*vec2(0.,1.)).rgb+texture(uH,uv-uPx*vec2(0.,1.)).rgb)*2.;c+=texture(uH,uv+uPx).rgb+texture(uH,uv-uPx).rgb+texture(uH,uv+uPx*vec2(1.,-1.)).rgb+texture(uH,uv+uPx*vec2(-1.,1.)).rgb;o=vec4(c/16.*uK,0.);}`;
/** 从亮处往外拉出光柱 */
export const RAYS_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uC;uniform float uLen;out vec4 o;void main(){vec2 d=(uC-uv)*uLen/22.;vec3 c=vec3(0.);float w=1.,s=0.;vec2 u=uv+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);for(int i=0;i<22;i++){c+=min(texture(uH,u).rgb,vec3(6.))*w;s+=w;w*=.93;u+=d;}o=vec4(c/s,1.);}`;
/** 最后一步的顶点：顺便估一下整屏有多亮，太亮就把“瞳孔”缩一缩，再大的爆炸也看得清层次 */
export const EYE_VS = `layout(location=0) in vec2 a;uniform sampler2D uAv;out vec2 uv;flat out float eye;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);float s=0.;for(int i=0;i<5;i++)for(int j=0;j<7;j++){vec3 c=textureLod(uAv,vec2((float(i)+.5)/5.,(float(j)+.5)/7.),0.).rgb;s+=min(dot(c,vec3(.3,.55,.15)),4.);}s/=35.;eye=1./(1.+max(0.,s-.2)*1.5);}`;
/** 压高光时保住颜色：先按最亮的那一路压，很亮很亮的才往白里走 */
const TONE = `vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tone(vec3 x){x=max(x,0.)*.82;float m=max(x.r,max(x.g,x.b))+1e-4;vec3 k=x/m*aces(vec3(m)).r;k=mix(k,vec3(max(k.r,max(k.g,k.b))),smoothstep(1.6,9.,m)*.8);return mix(aces(x),k,.62);}
/* 暗下去的黄会发绿，往金棕上带一带 */
vec3 warm(vec3 c){float w=smoothstep(0.,.12,c.r-c.b)*smoothstep(-.12,.04,c.r-c.g);c.g*=1.-.26*w*(1.-smoothstep(.12,.85,c.g));return c;}
float rnd(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}`;
/** 机位歪着的时候，屏幕上这一点看过去是页面上哪一点：从镜头射一条线，碰到离页面 z 那一层 */
const AIM = `uniform vec4 uAo;uniform float uAe;uniform mat3 uAm;uniform vec3 uAt3;
vec3 aim(vec2 px,float z){vec3 D=transpose(uAm)*vec3((px.x-uAo.x)/uAo.z,(uAo.y-px.y)/uAo.z,-uAo.w);float t=(z-uAt3.z)/min(D.z,-1e-3);vec2 P=(uAt3+D*t).xy;return vec3(uAo.x+P.x*uAo.z,uAo.y-P.y*uAo.z,uAt3.z>z&&D.z<-1e-3?1.:0.);}`;
/** 整页当成一块有厚度的玻璃，摆在黑的地方：看得见侧边，面上有一道跟着机位走的反光 */
export const TILT_FS = `in vec2 uv;uniform sampler2D uPg;uniform vec2 uS;uniform vec3 cA,cW;out vec4 o;${AIM}
float rb(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uS;vec2 v=(px-uS*.5)/uS.y;vec3 bg=mix(vec3(.016,.016,.026),cA*.10,.35)*exp(-dot(v,v)*3.2);
vec3 h=aim(px,0.);vec2 c=uS*.5;float r=26.,d=rb(h.xy-c,c,r),px1=max(fwidth(d),.6),in_=h.z*smoothstep(px1*.6,-px1*.6,d);
/* 侧边：一层层往下找 */vec3 col=bg;float th=.055;if(in_<.999){float sh=0.;for(int i=1;i<=9;i++){float z=-th*float(i)/9.;vec3 g=aim(px,z);float e=rb(g.xy-c,c,r);if(g.z>.5&&e<0.){float f=float(i)/9.;col=mix(vec3(.30,.31,.38),vec3(.06,.06,.09),f)+cW*.5*smoothstep(.25,.0,f)+cA*.10;sh=1.;break;}}if(sh<.5&&h.z>.5)col+=cA*.05*exp(-max(d,0.)/60.);}
if(in_>0.){vec3 N=uAm[2];vec3 V=normalize(vec3(-(px.x-uAo.x)/uAo.z,-(uAo.y-px.y)/uAo.z,uAo.w));vec3 R=reflect(-V,N);float g=exp(-pow((R.x*.7+R.y*.7-.34)*5.5,2.))+.6*exp(-pow((R.x*.7+R.y*.7-.62)*13.,2.));vec3 p=texture(uPg,vec2(h.x,uS.y-h.y)/uS).rgb*(.80+.20*clamp(dot(N,normalize(vec3(-.3,.5,1.)))*1.1,0.,1.))+mix(cW,vec3(1.),.5)*g*.05*smoothstep(0.,.16,length(N.xy));p+=cW*.35*smoothstep(3.,0.,abs(d+1.5));col=mix(col,p,in_);}
o=vec4(col,1.);}`;
/** 整屏放招的最后一步 */
export const FINAL_FS = TONE + LIT + AIM + `in vec2 uv;flat in float eye;uniform sampler2D uH,uB,uY,uN,uAv;uniform float uSee;/* 金棕那一道下几成：整张页面都画在里头的，页面自己的颜色不许动 */uniform float uWm;uniform vec2 uS,uC;uniform vec4 uW[4];uniform float uCh,uHeat,uBl,uRa,uEx,uDim,uFl,uT,uGr;uniform vec3 uTint,uFlC,uSA,uSB;uniform vec4 uCa,uCb,uLe;uniform float uMb;/* 拓下来的那一页：uPa.x 有没有，uPa.y 自己还亮几成，uPa.z 被照亮几成，uPa.w 整张不透明 */uniform sampler2D uPg,uMp;uniform vec4 uPa;/* 画得没有交出去的细：放大的时候描一遍边，别让它糊成一片 */uniform float uUp;/* 画在白天的浅底子上：“加光”看不见，换成有颜色的墨 */uniform float uInk;out vec4 o;
float nz(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
vec4 crisp(vec2 u){vec4 a=texture(uH,u);if(uUp<.5)return a;vec2 z=vec2(textureSize(uH,0)),x=u*z,c=floor(x-.5)+.5,f=x-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,p0=(c-1.)/z,p1=(c+w2/w)/z,p3=(c+2.)/z;
vec4 l=texture(uH,vec2(p0.x,p1.y)),r=texture(uH,vec2(p3.x,p1.y)),t=texture(uH,vec2(p1.x,p0.y)),b=texture(uH,vec2(p1.x,p3.y)),m=texture(uH,p1);float kt=w.x*w0.y,kl=w0.x*w.y,km=w.x*w.y,kr=w3.x*w.y,kb=w.x*w3.y;vec4 q=(t*kt+l*kl+m*km+r*kr+b*kb)/(kt+kl+km+kr+kb);
/* 很亮的线旁边别描出黑边：只许在左右上下几点的明暗之间 */vec4 lo=min(m,min(min(l,r),min(t,b))),hi=max(m,max(max(l,r),max(t,b)));return clamp(q,lo,hi);}
/* 缝里的另一片空间：几层星星一层比一层远，中间翻着暗色的云 */
vec3 space(vec2 q){vec3 c=vec3(.004,.003,.012);float m=nz(q*3.+uT*.05)*.55+nz(q*7.+vec2(uT*.09,-uT*.06))*.3+nz(q*15.)*.15,m2=nz(q*4.+vec2(9.,uT*.07));c+=mix(uSA*.55,uSB*.4,m2)*m*m*m*m*1.5;for(float i=0.;i<4.;i++){float z=fract(i*.25+uT*.13);vec2 g=q*(26.-22.*z)+i*17.3,k=floor(g),e=fract(g)-.5;float h=rnd(k),r=length(e-(vec2(rnd(k+3.1),rnd(k+7.7))-.5)*.6);c+=mix(uSB,vec3(1.),.75)*step(.72,h)*exp(-r*r*260.)*sin(z*3.14)*(1.+3.*h);}return c;}
void main(){vec2 u=uv,as=vec2(uS.x/uS.y,1.);
/* 镜头推近、歪一下、甩一下 */{float a=cos(uLe.y),b=sin(uLe.y);vec2 z=(uv-uC)*as;u=uC+vec2(z.x*a-z.y*b,z.x*b+z.y*a)/as*uLe.x+uLe.zw;}
/* 被划开了：页面那两半由界面去挪，这里管缝里和刀口上的光 */float cg=0.,cd_=9.,cl=0.;if(uCb.w>0.){vec2 z=(uv-uCa.xy)*as;cl=dot(z,uCa.zw);cd_=dot(z,vec2(-uCa.w,uCa.z));float ho=uCb.x;cg=smoothstep(.0015,-.0015,abs(cd_)-ho)*step(.0004,ho);}
float ws=0.;for(int i=0;i<4;i++)ws+=abs(uW[i].w);for(int i=0;i<4;i++){if(uW[i].w==0.)continue;vec2 d=(uv-uW[i].xy)*as;float l=length(d)+1e-4,g=max(.055,ws*1.25+.02),w=(l-uW[i].z)/g;u-=d/l/as*exp(-w*w)*uW[i].w*mix(1.,.7,smoothstep(-.8,.8,w))*smoothstep(0.,g,l);}
if(uHeat>0.){vec2 z=uv*vec2(11.,8.)+vec2(0.,-uT*3.4),zi=floor(z),zf=fract(z);zf=zf*zf*zf*(zf*(zf*6.-15.)+10.);vec4 n=texture(uN,(zi+zf+.5)/256.);u+=(n.rg-.5)*uHeat*.03;}
vec2 cd=(u-uC)*uCh;vec4 h0=crisp(u);vec3 c=uCh>1e-4?vec3(crisp(u+cd).r,h0.g,crisp(u-cd).b):h0.rgb;if(uMb>.001){vec3 m=c;/* 往两边也各挪一两个点：细线本身一格亮一格暗，直着拖会拖成梯子 */vec2 dr=normalize((u-uC)*as+1e-5),sd=vec2(-dr.y,dr.x)*1.5/uS;float j=rnd(gl_FragCoord.xy*.731+fract(uT)*61.);for(int i=1;i<16;i++)m+=min(texture(uH,u-(u-uC)*uMb*(float(i)-j)/15.+sd*(mod(float(i),3.)-1.+(j-.5)*.8)).rgb,vec3(5.));c=m/16.;}float cov=h0.a;
if(!(c.r+c.g+c.b<999.))c=vec3(0.);vec3 irr=texture(uB,u).rgb*uBl*.8+texture(uAv,uv).rgb*.5;irr/=1.+lum(irr)*.8;vec2 px=vec2(uv.x,1.-uv.y)*uS;
float man=0.;if(uPk>0.){vec2 e=vec2(.05,.05*as.x);vec2 ld=dirOf(vec2(lum(texture(uAv,uv+vec2(e.x,0.)).rgb)-lum(texture(uAv,uv-vec2(e.x,0.)).rgb),lum(texture(uAv,uv-vec2(0.,e.y)).rgb)-lum(texture(uAv,uv+vec2(0.,e.y)).rgb)));vec4 z=onPic(px,irr,ld)*(1.-fore(u));float hot=smoothstep(2.5,6.,max(c.r,max(c.g,c.b)));man=z.a*(1.-.3*hot);c=mix(c,c/(1.+lum(c)*1.4)*.05,man)+z.rgb;cov*=1.-man;}
c+=(vec3(texture(uB,u+cd*1.6).r,texture(uB,u).g,texture(uB,u-cd*1.6).b)*uBl+texture(uY,uv).rgb*uRa)*(1.-man*.82);
/* 页面：没动过的地方只往上加光、露出底下真的那一页；动过的地方整个换成这一张 */vec3 sheet=vec3(0.);float mv=0.;if(uPa.x>0.){vec4 P=texture(uPg,u);if(uCh>1e-4||uMb>.001){P.r=texture(uPg,u+cd).r;P.b=texture(uPg,u-cd).b;}
if(uMb>.001){vec4 m=P;float j=rnd(gl_FragCoord.xy*.517+fract(uT)*43.);for(int i=1;i<11;i++)m+=texture(uPg,u-(u-uC)*uMb*(float(i)-j)/10.);P=m/11.;}
mv=max(max(P.a,uPa.w),smoothstep(.3,1.5,length((u-uv)*uS)));vec2 q=vec2(u.x,1.-u.y),e=1.6/uS;if(uAe>.5)q=aim(q*uS,0.).xy/uS;vec3 a1=textureLod(uMp,q+vec2(e.x,0.),1.).rgb,a2=textureLod(uMp,q-vec2(e.x,0.),1.).rgb,a3=textureLod(uMp,q+vec2(0.,e.y),1.).rgb,a4=textureLod(uMp,q-vec2(0.,e.y),1.).rgb;const vec3 hw=vec3(1.4,.8,0.);vec2 g=vec2(dot(a1-a2,hw),dot(a3-a4,hw));vec2 k=vec2(.05,.05*as.x);vec2 ld=dirOf(vec2(lum(texture(uAv,uv+vec2(k.x,0.)).rgb)-lum(texture(uAv,uv-vec2(k.x,0.)).rgb),lum(texture(uAv,uv-vec2(0.,k.y)).rgb)-lum(texture(uAv,uv+vec2(0.,k.y)).rgb)));
float bev=clamp(-dot(g,ld),0.,1.);sheet=P.rgb*(uPa.y*mv+irr*uPa.z*1.5*(1.-.8*uInk)*(1.-.72*smoothstep(.25,.95,lum(P.rgb))))+irr*uPa.z*(1.-uInk)*(bev*1.1*(1.-P.a*.6)+.02);sheet*=1.-clamp(cov,0.,1.);}
float r=length((uv-uC)*as);c+=uTint*(1.-smoothstep(.0,1.05,r))*uDim;c*=uEx*eye;
if(uCb.w>0.){float e=abs(abs(cd_)-uCb.x),run=smoothstep(uCb.z+.02,uCb.z-.05,cl),j=nz(vec2(cl*40.,uT*9.));vec2 z=(uv-uCa.xy)*as;/* 从缝里伸出来的实打实的东西挡在前头 */float fr_=1.-clamp(cov,0.,1.);c=mix(c,space(z*1.2+uCa.zw*uCb.y*2.)*(1.-.5*smoothstep(.6,1.,abs(cd_)/max(uCb.x,1e-3)))+c*.7,cg*fr_);c+=(.12+.88*fr_)*(mix(uSB,vec3(1.),.8)*exp(-e*(900.-300.*j))*3.2+mix(uSA,vec3(1.),.25)*exp(-e*90.)*(.5+.5*j)+uSA*exp(-e*22.)*.22)*uCb.w*run;cov=max(cov,cg);}vec3 raw=c;c=tone(c);c=mix(c,warm(c),uWm);c=mix(c,uFlC,uFl*exp(-r*3.6));c*=1.-.5*smoothstep(.4,1.05,r)*uDim;c+=(rnd(uv*uS+uT)-.5)*uGr;
/* 底下的页面也被照亮：越靠近光，压暗得越少 */float d_=uDim*(1.-uSee*clamp(lum(irr)*1.6,0.,1.));float a=max(d_,max(clamp(cov,0.,1.),max(c.r,max(c.g,c.b))));if(uPa.x>0.){c=max(c,0.);c+=clamp(sheet,0.,1.6)*(1.-min(c,1.)*.85);a=max(1.-uPa.y*(1.-mv)*(1.-clamp(cov,0.,1.)),max(uFl*exp(-r*3.6),min(1.,max(c.r,max(c.g,c.b))*0.)));
if(uInk>0.){float K=clamp(cov,0.,1.),m=max(raw.r,max(raw.g,raw.b))+1e-4;vec3 k=raw/m;float wh=min(k.r,min(k.g,k.b)),v=1.-exp(-m*1.7);vec3 deep=pow(k,vec3(1.7))*mix(.9,.66,smoothstep(.2,1.4,m));/* 本来就是白光：用这个人的颜色勾出来，正中间留白 */vec3 hue=pow(uSA/max(uSA.r,max(uSA.g,uSA.b)),vec3(1.8))*.82;deep=mix(deep,hue,smoothstep(.45,.95,wh)*.85);deep=mix(deep,vec3(1.),smoothstep(1.4,3.6,m)*smoothstep(.35,.8,wh));vec3 body=warm(tone(raw));float al=max(v*.86,K);vec3 w_=mix(deep,body,K);c=w_*al+clamp(sheet,0.,1.)*(1.-al)/max(1.-K,.02)*step(K,.98);a=1.-(1.-mv)*(1.-al);}}o=vec4(max(c,0.),clamp(a,0.,1.));}`;
/** 小卡片的最后一步：贴在卡面上。浅色底上“加光”看不见，就换成更浓的颜色画上去 */
export const CELL_FS = TONE + LIT + `in vec2 uv;uniform sampler2D uH;uniform vec2 uS,uC;uniform float uDark,uR,uLoud,uFur,uGw,uWet;uniform vec4 uTone;uniform int uShade;uniform vec4 uHole;uniform float uHr,uCut,uEdge;out vec4 o;
/* 把光晕开：直接取缩小图会露出一块块方的，绕一圈多取几下才是圆的 */
const vec2 RING[6]=vec2[6](vec2(.68,.29),vec2(.09,.73),vec2(-.59,.45),vec2(-.68,-.29),vec2(-.09,-.73),vec2(.59,-.45));
/* 只有光才带光晕：实打实的东西先把自己那份减掉 */
vec3 glow_(vec4 v){return max(v.rgb-v.a*1.15,0.);}
vec4 haze(float l,float r){vec2 t=exp2(l)/vec2(textureSize(uH,0))*r;vec4 c=vec4(0.);for(int i=0;i<6;i++)c+=textureLod(uH,uv+RING[i]*t,l);return c/6.;}
float box(vec2 px,vec4 b,float r){vec2 d=abs(px-b.xy)-b.zw*.5+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uS;vec4 h=texture(uH,uv);
/* 光根本照不到的地方直接空着，省一大半力气 */vec3 mid=textureLod(uH,uv,3.8).rgb;if(h.a+dot(h.rgb+mid,vec3(1.))<.004){o=vec4(0.);return;}
vec4 m2=textureLod(uH,uv,1.6),m3=haze(2.6,1.6),m5=(haze(3.8,2.6)*6.+textureLod(uH,uv,3.8))/7.;float cov=clamp(h.a,0.,1.);vec3 g3=glow_(m3),g5=glow_(m5),c=max(h.rgb+(glow_(m2)*.26+g3*.32+g5*.34)*uGw*(1.-.6*cov),0.),irr=mix(m3.rgb,g3,.6)*.45+mix(m5.rgb,g5,.6)*.75;
/* 铺得太满太亮就整体收一收：细的、星星点点的不受影响 */float ex=1./(1.+max(0.,lum(textureLod(uH,vec2(.5),12.).rgb)-.08)*3.2);/* 毛和羽毛是实打实的东西，不跟着光一起暗 */float ek=max(uFur,.9)*cov;c*=mix(ex,.96,ek);irr*=ex;irr/=1.+lum(irr)*.8;
/* 光从哪边来 */vec2 e=16./uS,ld=vec2(0.);if(uPk>0.)ld=dirOf(vec2(lum(textureLod(uH,uv+vec2(e.x,0.),3.5).rgb)-lum(textureLod(uH,uv-vec2(e.x,0.),3.5).rgb),lum(textureLod(uH,uv-vec2(0.,e.y),3.5).rgb)-lum(textureLod(uH,uv+vec2(0.,e.y),3.5).rgb)));
/* 哪儿要让出来 */float s=1.;
if(uShade==1){float x0=uS.x*.16,x1=uS.x-uS.y*.55,k=clamp((px.x-x0)/(x1-x0),0.,1.);s=k<.45?mix(.08+uLoud*.4,.26+uLoud*.42,k/.45):mix(.26+uLoud*.42,1.,(k-.45)/.55);s*=1.-.58*(1.-uLoud*.8)*smoothstep(.42,.72,px.y/uS.y);}
else if(uShade==2){float d=(distance(px,uC)-uR*.5)/(max(uS.x*.8,uR*3.)-uR*.5);s=d<.3?mix(1.,.8,clamp(d/.3,0.,1.)):d<.62?mix(.8,.24+uLoud*.4,(d-.3)/.32):mix(.24+uLoud*.4,.07+uLoud*.2,min(1.,(d-.62)/.38));}
else if(uShade==3){float d=distance(px,vec2(uS.x*.5,uS.y*.36))/(uS.y*.46);float k=d<.55?mix(.9,.66,d/.55):mix(.66,0.,min(1.,(d-.55)/.45));s=1.-k*(1.-uLoud);}
else if(uShade==4){float x=distance(px,uC)/uR;s=(1.-smoothstep(.42,.92,px.y/uS.y))*mix(1.,.25+.4*uLoud,smoothstep(1.1,3.,x));/* 水面是压在最底下的，不让 */s=mix(s,1.,uWet*cov*.94);/* 可是到了画布底边得淡干净，不能切成一刀平；白天没有封面图的，底下就是字，早点淡 */s*=1.-smoothstep(uDark>.5?.7:.48,uDark>.5?1.:.84,px.y/uS.y);}
else if(uShade==5){vec2 k=smoothstep(vec2(0.),vec2(70.),min(px,uS-px));s=k.x*k.y;s*=s*(3.-2.*s);}
else if(uShade==6)s=smoothstep(0.,130.,uS.y-px.y);
float q=uHole.z>0.?box(px,uHole,uHr):1e3;
if(uShade==7){float far=uS.x*(.15+.16*uLoud);s=mix(exp(-max(q,0.)/far)*.92+.05,1.,uFur*cov*.9);s*=smoothstep(0.,uS.y*mix(.16,.03,uWet),uS.y-px.y);}
if(uDark>.5){vec4 z=onPic(px,irr,ld)*(1.-fore(uv));float hid=1.-z.a*(.96-.12*uLoud*uLoud);
/* 暗下去的地方往这一页的底色上靠，像在同一间屋子里 */float l=max(c.r,max(c.g,c.b));c=mix(c,uTone.rgb*l,uTone.a*exp(-l*1.6)*(1.-ek*.7));c*=s;cov*=s;vec3 lit=z.rgb*mix(1.,s,.5);
/* 贴着卡边：光绕过来一点点，边框自己也被照亮 */if(uCut>0.){float w=smoothstep(-5.,3.,q);c=c*w+irr*(1.-w)*exp(min(q,0.)/3.2)*1.5*s;cov*=w;}
if(uEdge>0.){float d=box(px,vec4(uS*.5,uS),uEdge);lit+=irr*(exp(-(d+.8)*(d+.8)/.81)*1.7+exp(d/6.)*.22)*mix(.35,1.,s);}
c=warm(tone(c))*hid;cov*=hid;vec3 g=warm(tone(lit));c=c+g*(1.-c);float a=max(cov,max(c.r,max(c.g,c.b)));o=vec4(c,a);}
else{float m=max(c.r,max(c.g,c.b))+1e-4;vec3 k=c/m;float v=1.-exp(-m*1.5);vec3 deep=pow(k,vec3(1.55))*mix(.88,.62,smoothstep(.2,1.4,m));deep=mix(deep,uTone.rgb*lum(deep)*1.6,uTone.a*exp(-m*1.4));vec3 sol=tone(c)*.9;vec3 w=mix(deep,sol,cov);float a=max(v*.88,cov);if(uShade==5){w=mix(k,vec3(1.),.3)*mix(1.,.93,v);a*=.66;}a*=s;
if(uCut>0.)a*=smoothstep(-5.,3.,q);
if(uEdge>0.){float d=box(px,vec4(uS*.5,uS),uEdge),r=(1.-exp(-lum(irr)*2.6))*(exp(-(d+.8)*(d+.8)/.81)*.8+exp(d/6.)*.12);w=mix(w,k*.8,r*(1.-a));a=a+r*(1.-a);}
o=vec4(w*a,a);}
}`;
