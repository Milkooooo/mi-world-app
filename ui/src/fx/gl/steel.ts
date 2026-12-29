// 立体兵器怎么上光：金属照得出屋子里的灯，冰和水晶看得穿，缠绳有纹路，符文和裂缝里自己发光。
// 先在一块带远近的画布上画好（边上抗锯齿），再合进画面：影子、光晕、挥起来的拖影都在合的时候加。
import type { V3 } from '../../scene/gl';

/** 料：0 光金属 1 缠绳 2 水晶/冰 3 自己发光 4 刻了花的金属 5 裂缝里透光的黑壳 6 鳞片 7 叶子 8 玉瓷 9 皮肤 10 液态金属 12 水银（小滴的，更光更圆） 11 抛光的亮银（正对着人的面也亮，奶白和淡紫两种反光） */
export type Stuff = { c: V3; met?: number; rough?: number; em?: V3; kind?: number; /** 花纹多密 */ z?: number; /** 水晶和冰：厚的地方是什么颜色、多厚算厚（薄的地方是 c） */ deep?: V3; thick?: number };
export const MATS = 12;

export const STEEL_VS = `layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec2 c;layout(location=3) in vec2 d;uniform vec2 uO,uS;uniform float uR,uCam,uZ;uniform vec3 uPos;uniform mat3 uM;/* 边上那一丝要取在面里头，不然薄刃的边会冒白点 */centroid out vec3 P,N,Q;out vec2 u;out float ao;flat out int mt;
void main(){Q=a;P=uM*(a*uZ)+uPos;N=uM*b;u=c;ao=d.y;mt=int(d.x+.5);/* 凑到镜头后头去的部分让显卡自己裁掉，别压扁了糊在镜头上 */float w=uCam-P.z;gl_Position=vec4((uO/uS*2.-1.)*w+P.xy*uCam*uR/uS*2.,1.026*w-.244,w);}`;
export const STEEL_FS = `centroid in vec3 P,N,Q;in vec2 u;in float ao;flat in int mt;uniform sampler2D uN,uPg,uEv;uniform mat3 uM;/* 照得见真的影棚：uEk 开没开 */uniform float uEk;uniform vec4 uMa[${MATS}];uniform vec4 uMb[${MATS}];uniform vec3 uMc[${MATS}];uniform vec3 uL,uKy,uRm,cA,cW,uTone;uniform vec2 uS;uniform float uT,uCam,uSpin,uPk,uEm,uSweep,uDis,uFl,uHot,uGh,uSee;/* 从哪儿截断：x 高度，y 留上头（正）还是下头（负），大小是 2 的那道边会流 */uniform vec2 uCut;/* 地面：在它后头的不画（扎进页面里的兵器） */uniform vec4 uGnd;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
/* 照在兵器上的那间屋子：头顶一扇大窗、身后一条冷光、地平线上一道细缝，其余都压黑。黑白分明，金属才硬 */
float bx(vec2 p,vec2 c,vec2 s,float e){vec2 d=abs(p-c)-s;return smoothstep(e,-e,max(d.x,d.y));}
vec3 studio(vec3 r,float l){r=normalize(r);return (exp2(textureLod(uEv,vec2(atan(r.x,r.z+1e-6)*.1591549+.5,asin(clamp(r.y,-1.,1.))*.3183099+.5),l).rgb*8.4959)-1.)/15.;}
vec3 env(vec3 r,float s,vec3 key,vec3 rim,float ro){float a=cos(s),b=sin(s);r.xz=mat2(a,b,-b,a)*r.xz;if(uEk>.5){vec3 h=studio(r,ro*6.);h/=1.+max(h.r,max(h.g,h.b))*.30;float e=.10+ro*.6;/* 身后一道窄的冷光，把轮廓勾出来 */return key*(h*1.25+vec3(.17,.175,.19)*smoothstep(-.5,1.,r.z)*(.62+.55*r.y)*(1.-ro*.3))+rim*1.1*bx(vec2(r.x,r.y+r.z*.12),vec2(-.74,.10),vec2(.06,.62),e)*step(r.z,.55)*(1./(1.+ro*2.2));}float e=.05+ro*.75,g=1./(1.+ro*2.2);vec2 q=vec2(r.x,r.y+r.z*.12);vec3 c=mix(vec3(.012,.014,.022),mix(vec3(.05,.056,.075),vec3(.20,.22,.27),smoothstep(.1,1.,r.y)),smoothstep(-.05-e*.4,.08+e*.4,r.y));
c+=key*3.0*g*bx(q,vec2(.42,.56),vec2(.16,.30),e);c+=key*1.5*g*bx(q,vec2(.02,.66),vec2(.12,.22),e);c+=rim*2.2*g*bx(q,vec2(-.72,.12),vec2(.07,.62),e);c+=(key+rim)*.42*g*bx(q,vec2(0.,-.02),vec2(1.4,.018),e*.6);c+=key*vec3(1.,.82,.66)*.26*g*bx(q,vec2(.30,-.62),vec2(.40,.16),e*1.4);return c;}
float n3(vec3 p){return n1(p.xy+p.z*vec2(.37,.71))*.5+n1(p.yz*1.3+p.x*.53+7.)*.5;}
vec3 inv(vec3 p){p=clamp(p,0.,.97);vec3 b=.03-.59*p,a=2.51-2.43*p;return (sqrt(b*b+a*.56*p)-b)/(2.*a)/.82;}
/* 凹凸：h 在表面上怎么起伏，就把朝向掰过去多少 */
vec3 bump(vec3 n,float h,float k){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g*k);}
void main(){if(uGnd.w>-90.&&dot(uGnd.xyz,P)<uGnd.w)discard;float ct=9.;if(uCut.y!=0.){float y=uCut.x;if(abs(uCut.y)>1.5)y+=(n3(Q*7.+vec3(0.,uT*.5,0.))-.5)*.34+sin(atan(Q.x,Q.z)*3.+uT*4.)*.035;ct=(Q.y-y)*sign(uCut.y);if(ct<0.)discard;}float bn=0.;if(uDis>0.){float n=n3(Q*9.)*.65+n3(Q*27.)*.35,th=uDis*1.3-.15;if(n<th)discard;bn=smoothstep(th+.14,th,n);}
vec4 A=uMa[mt],B=uMb[mt];vec3 E=uMc[mt],V=normalize(vec3(0.,0.,uCam)-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
if(uGh>0.){float f=pow(1.-max(dot(n,V),0.),1.6);o=vec4((mix(cA,cW,.45)*(.10+.9*f)+E*.4)*uGh,0.);return;}
int k=int(B.y+.5);float ro=B.x,me=A.w,z=B.z,em=1.,hg=0.,al=1.;vec3 T=A.rgb*uTone;
if(k==0||k==11){/* 手摸过、磨过的金属：一块亮一块哑，细细的磨痕 */float g=n1(u*vec2(7.,11.)+3.)*.65+n1(u*vec2(23.,31.))*.35,l=n1(vec2(u.x*5.+u.y*3.,u.y*170.-u.x*60.))-.5;T*=.93+.14*g;ro=clamp(ro+.16*(g-.5)+.05*l,.04,1.);n=normalize(n+vec3(l*.018,l*.012,0.));}
else if(k==1){float a=u.x*z+u.y*2.,b=u.x*z-u.y*2.,h1=abs(fract(a)-.5)*2.,h2=abs(fract(b)-.5)*2.,ov=step(.5,fract((floor(a)+floor(b))*.5));float h=max(sqrt(max(0.,1.-h1*h1))*(ov>.5?1.:.72),sqrt(max(0.,1.-h2*h2))*(ov>.5?.72:1.));n=bump(n,h,.010);T*=.35+.75*h*h;}
else if(k==4){vec2 q=vec2(u.x*z,u.y*6.);float w=n1(q*1.2)*2.,v=abs(sin((q.x+w)*3.1)+.7*sin((q.y*1.7-w)*2.3));hg=smoothstep(.34,.10,v);n=bump(n,-hg,.006);T*=1.-.62*hg;}
else if(k==5){float a=n1(Q.xy*z+Q.z*3.),b=n1(Q.xy*z*2.7+9.+Q.z*5.),v=abs(a*.7+b*.3-.5)*2.;hg=smoothstep(.075,.0,v);n=bump(n,-hg,.005);em=hg*(.55+.45*sin(uT*2.6+Q.y*9.+a*6.));T*=1.-.5*hg;}
else if(k==6){vec2 g=vec2(u.x*z,u.y*12.);g.y+=.5*step(1.,mod(g.x,2.));vec2 f=fract(g)-.5;float d=length(f*vec2(1.,.9)+vec2(.28,0.)),s=smoothstep(.75,.3,d);n=bump(n,s,.008);T*=.42+.75*s;}
else if(k==10||k==12){/* 液态金属：一直在流 */float t=uT*.9;vec3 q=k==12?Q*2.4+uT*.2:Q*vec3(9.,5.,9.);vec3 w=vec3(sin(q.y*1.7-t*2.3+sin(q.x*1.3+t)*1.4),sin(q.x*1.1+q.y*.8-t*1.7+sin(q.z+t*.7)),sin(q.z*1.4+q.y*1.2-t*2.));w+=.45*vec3(sin(q.y*3.9+q.x*2.1-t*3.1),sin(q.z*3.1-q.y*2.7+t*2.2),sin(q.x*3.7+t*2.6));n=normalize(n+w*(k==12?.075:.17)+vec3(0.,.9,0.)*exp(-ct*26.)*step(1.5,abs(uCut.y)));}
else if(k==13){/* 漆刃：E 是深处的颜色，A 是薄处的；z 管拉丝多密 */float th=clamp(abs(Q.z)/max(B.w,1e-3),0.,1.),g=n1(Q.xy*vec2(5.,7.)+3.),st=n1(vec2(Q.x*1.3+Q.y*2.1,(Q.x*.62-Q.y*.78)*z*9.))*.6+n1(vec2(Q.x*3.+Q.y*4.,(Q.x*.62-Q.y*.78)*z*27.))*.4;float m=clamp(th*1.1+(g-.5)*.7+(st-.5)*.35,0.,1.);T=mix(A.rgb,E,m);T*=.70+.55*st;ro=clamp(ro+.22*(st-.5),.08,1.);n=normalize(n+vec3((st-.5)*.10,(g-.5)*.16,0.));em=0.;}
else if(k==14){/* 开过锋的刃口：横着一道道磨痕，黑白分明 */float l=n1(vec2(u.x*340.,u.y*9.))-.5,g=n1(Q.xy*vec2(9.,9.))-.5;n=normalize(n+vec3(l*.10+g*.10,l*.07-g*.12,0.));ro=clamp(ro+.10*l,.05,1.);T*=.86+.28*(l+.5);}
else if(k==7){float v=abs(u.y*2.-1.);T*=.55+.6*n1(u*vec2(9.,5.))+.35*smoothstep(.2,.0,abs(fract(u.x*14.+v*2.)-.5));}
vec3 L=normalize(uL-P),H=normalize(L+V),R=reflect(-V,n);float nv=clamp(dot(n,V),0.,1.),df=max(dot(n,L),0.),nh=max(dot(n,H),0.),fr=pow(1.-nv,5.),a2=ro*ro;a2*=a2;float D=a2/max(1e-4,3.1416*sq(nh*nh*(a2-1.)+1.));
vec3 F0=mix(vec3(.045),T,me),F=F0+(1.-F0)*fr*(1.-ro*.7),e=env(normalize(mix(R,n,ro*ro*.6)),uSpin,uKy,uRm,ro);if(k==14){float l=lum_(e);e*=mix(.16,1.25,smoothstep(.05,.70,l));}else if(k==11){/* 亮钢：照进来黑的地方就得是黑的，不能整片发白 */float l=lum_(e);e*=mix(.22,1.12,smoothstep(.06,.62,l));}else if(k==10){/* 液态金属：黑的地方黑下去，亮的地方只留几道；越往肩膀越没进暗处 */float l=lum_(e);e*=mix(.20,1.15,smoothstep(.10,.80,l))*mix(.10,1.,smoothstep(-3.6,-1.5,Q.y));}
/* 大灯的虚光、地上反上来的一点 */vec3 amb=mix(vec3(.05,.055,.075),vec3(.24,.26,.32),n.y*.5+.5)+uKy*.10*(n.x*-.4+.6);float occ=mix(.22,1.,ao),os=mix(.12,1.,ao*ao);
vec3 c;
if(k==2){/* 水晶、冰：薄的地方亮、厚的地方深；背后的东西被掰弯了透过来；里头隔着一层还有裂面和云絮，转起来跟表面错着走；棱上一线亮，薄边挂霜 */
float th=smoothstep(0.,1.,abs(Q.z)/max(B.w,1e-3)),lim=1./max(.35,nv);vec3 v3=V*uM,n3m=n*uM,rd=refract(-v3,n3m,.76);vec3 q1=Q+rd*(.018+.05*th)*lim,q2=Q+rd*(.05+.09*th)*lim;vec2 s=gl_FragCoord.xy/uS;s.y=1.-s.y;vec3 bk=uPk>0.?inv(textureLod(uPg,s+n.xy*vec2(-.09,.05),1.).rgb)*uPk:vec3(0.);
float cl=n3(q1*z*.9+3.),c2=n3(q2*z*1.7+vec3(1.7,5.,2.)),fz=n1(Q.xy*z*9.)*.6+n1(Q.xy*z*23.)*.4;/* 裂面：几张平的面切过去，边上不齐 */float cr=0.;for(int i=0;i<4;i++){float a=float(i)*2.4+.6,h=dot(q2,normalize(vec3(cos(a),sin(a)*.45,.55)))*z*.55+(c2-.5)*.22+float(i)*.37,f=abs(fract(h)-.5);cr+=smoothstep(.030,.0,f)*smoothstep(.42,.66,n3(q2*z*.8+float(i)*4.1));}
vec3 body=mix(T,E*uTone,clamp(th*(.55+.75*cl),0.,1.)),e2=env(normalize(refract(-V,n,.72)+vec3(0.,0.,1e-3)),uSpin*1.6+1.3,uKy,uRm,.10),e3=env(reflect(-V,normalize(n+vec3((c2-.5)*.7,(cl-.5)*.7,0.))),-uSpin+2.1,uKy,uRm,.22);float w=clamp(dot(n,L)*.6+.4,0.,1.);
c=bk*body*(.75-.45*th)+body*(amb*(.34+.45*ao)+uKy*(.05+w*w*.50))*(.55+.75*cl)+body*(e2*.85+e3*.40)*(.35+.65*nv)+e*(F*1.3+.045)+uKy*min(D,30.)*.05;c+=mix(body,vec3(1.),.55)*cr*(.10+.40*w+.25*lum_(e2))*(.4+.6*nv);c+=mix(T,vec3(1.),.35)*pow(1.-nv,2.6)*(.30+.35*w);/* 薄边上的霜 */float fr2=smoothstep(.26,.0,th)*smoothstep(.40,.72,fz);c=mix(c,mix(T,vec3(1.),.75)*(amb*1.5+uKy*(.16+.55*w)),fr2*.55*ao);
E=vec3(0.);al=mix(.90,1.,th);}
else if(k==8){/* 玉：光能透进去一点，边上发润 */float d0=dot(n,L),w=clamp(d0*.72+.28,0.,1.),sk=smoothstep(.0,1.,ao);/* 面跟面要分得出明暗：向光的面白，背光的面透出一点冷的底色，缝里最深 */vec3 lo=T*mix(vec3(.74,.80,.98),vec3(1.),w);c=lo*(amb*occ*1.35+uKy*(w*w*1.02+.085))*mix(.45,1.,sk)+T*pow(1.-nv,2.5)*.16*uKy*w+e*(F*1.9+.075)*os+uKy*F*min(D,40.)*df*1.2;}
else if(k==9){float w=clamp(dot(n,L)*.75+.25,0.,1.);c=T*(w*w*uKy*.62+.05)*occ+vec3(.5,.1,.05)*T*clamp(.35-abs(dot(n,L)),0.,.35)*.7+uKy*pow(nh,24.)*.14*w+uRm*pow(1.-nv,2.4)*.9*occ;}
else{c=T*(1.-me)*(amb*occ+uKy*df*.95*occ)+(e*mix(F,T*1.18+.04,me)*(.42+1.1*me)+uKy*F*D*df*.55)*os;/* 金属自己没有底色，照不到光的地方就该黑下去 */c+=T*me*amb*(.30+1.1*lum_(T))*occ*(k==11?.16:k==10?.10:.55);if(k==11){float w=smoothstep(-.5,.7,R.y+R.x*.35),s=smoothstep(.0,.5,abs(fract(R.x*.9+R.y*.6+uSpin*.12)-.5)*2.-.35);c+=T*mix(vec3(.80,.78,.98),vec3(1.,.985,.93),w)*dot(uKy,vec3(.33))*(.012+.050*nv*nv+.12*df*df)*(.30+.90*s)*mix(.25,1.,ao);}}
if(k==13){vec3 nn=normalize(N);if(dot(nn,V)<0.)nn=-nn;vec3 e2=env(reflect(-V,nn),uSpin,uKy,uRm,.07);c+=e2*(.055+.26*pow(1.-max(dot(nn,V),0.),5.))*os+uKy*pow(max(dot(nn,H),0.),260.)*1.6;E=vec3(0.);}c+=uRm*pow(1.-nv,3.2)*(.18+.5*me)*occ*(k==13?.18:k==14?.55:1.);
c+=E*em*uEm;if(uHot>0.){float h=uHot*smoothstep(-.4,1.,Q.y);c=mix(c,vec3(2.6,.62,.10)*h*(.5+h)+vec3(1.2,1.,.7)*pow(h,4.)*2.5,min(1.,h*.9));}
/* 薄刃背过去的那一面偶尔会从边上露出一点：压暗，不然是一串白点 */if(dot(normalize(N),V)<0.)c*=.12;float sw=exp(-sq((Q.y+Q.x*.35-uSweep)*8.));c+=(cW*.35+T*1.1)*sw*(.25+1.2*nv)*(k==2?.8:1.);c=c*(1.+2.2*uFl)+cW*uFl*(.05+.9*pow(1.-nv,1.5));c+=mix(cA,cW,bn)*bn*5.;if(uCut.y==1.)c+=mix(cA,cW,.5)*1.8*exp(-ct*40.);
c=max(c,0.);float m=max(c.r,max(c.g,c.b));o=vec4(sqrt(c/(1.+m))*al,al);}`.replace('void main(){if(uGnd', 'float lum_(vec3 c){return dot(c,vec3(.32,.5,.18));}\nvoid main(){if(uGnd');

/** 合进画面。uSm：绕着哪一点（像素）、转过多少、放大多少；uMv 挪了多少（像素）；uSw 影子往哪儿偏、多深；uBl 虚成什么样（像素） */
export const MELD_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx,uMv;uniform vec4 uSm;uniform vec3 uSw,cA,cW;uniform float uK,uHalo,uBl;out vec4 o;
vec4 tap(vec2 p){vec4 t=texture(uH,p*uPx);if(t.a<=.003)return vec4(0.);vec3 c=t.rgb/t.a;c*=c;c/=max(1.-max(c.r,max(c.g,c.b)),.035);return vec4(c*t.a,t.a);}
void main(){vec2 p=gl_FragCoord.xy;vec4 c=vec4(0.);
if(abs(uSm.z)>.001||abs(uSm.w)>.001||dot(uMv,uMv)>1.){float W=0.,j=fract(dot(floor(p),vec2(.754877,.569840)));for(int i=0;i<14;i++){float f=(float(i)+j)/14.,w=1.-f*.72,a=uSm.z*f,s=1.-uSm.w*f,x=cos(a),y=sin(a);vec2 d=(p-uSm.xy)*s;c+=tap(uSm.xy+vec2(d.x*x-d.y*y,d.x*y+d.y*x)-uMv*f)*w;W+=w;}c/=W*.82;c.a=min(c.a,1.);}
else if(uBl>.5){float W=0.;for(int i=0;i<16;i++){float f=float(i)*2.39996,r=sqrt((float(i)+.5)/16.)*uBl;vec4 t=tap(p+vec2(cos(f),sin(f))*r);float w=1.+max(t.r,t.g)*.4;c+=t*w;W+=w;}c/=W;}
else c=tap(p);
float sh=0.,h=0.;if(uSw.z>0.||uHalo>0.){float R=length(uSw.xy)*.55+3.;for(int i=0;i<9;i++){float f=float(i)*2.39996,r=sqrt((float(i)+.5)/9.);vec2 q=vec2(cos(f),sin(f))*r;sh+=texture(uH,(p-uSw.xy+q*R)*uPx).a;h+=texture(uH,(p+q*uSm.xy*0.+q*22.)*uPx).a;}sh=sh/9.*uSw.z;h=h/9.*uHalo;}
o=vec4(c.rgb+(cA*h*.9+mix(cA,cW,.5)*h*h*.6)*(1.-c.a),c.a+sh*(1.-c.a))*uK;}`;
