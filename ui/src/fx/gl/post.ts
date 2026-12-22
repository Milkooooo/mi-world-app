// 收尾：泛光、光柱、冲击波把画面推歪、镜片色散、压高光。先按“真实亮度”画，最后才变成屏幕上的颜色，所以亮的地方会溢出光来。
export const FULL_VS = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
/** 缩小一半；第一次缩的时候只留亮的 */
export const DOWN_FS = `in vec2 uv;uniform sampler2D uH;uniform vec2 uPx;uniform float uTh;out vec4 o;void main(){vec3 c=texture(uH,uv+uPx*vec2(-1.,-1.)).rgb+texture(uH,uv+uPx*vec2(1.,-1.)).rgb+texture(uH,uv+uPx*vec2(-1.,1.)).rgb+texture(uH,uv+uPx).rgb;c*=.25;c=clamp(c,vec3(0.),vec3(12.));if(!(c.r+c.g+c.b<99.))c=vec3(0.);if(uTh>0.){float m=max(c.r,max(c.g,c.b));c*=max(0.,m-uTh)/max(m,1e-3);}o=vec4(c,1.);}`;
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
/** 整屏放招的最后一步 */
export const FINAL_FS = TONE + `in vec2 uv;flat in float eye;uniform sampler2D uH,uB,uY,uN;uniform vec2 uS,uC;uniform vec4 uW[4];uniform float uCh,uHeat,uBl,uRa,uEx,uDim,uFl,uT,uGr;uniform vec3 uTint,uFlC;out vec4 o;
void main(){vec2 u=uv,as=vec2(uS.x/uS.y,1.);
for(int i=0;i<4;i++){if(uW[i].w<=0.)continue;vec2 d=(uv-uW[i].xy)*as;float l=length(d)+1e-4,w=(l-uW[i].z)/.055;u-=d/l/as*exp(-w*w)*uW[i].w*(w<0.?1.:.7);}
if(uHeat>0.){vec2 z=uv*vec2(11.,8.)+vec2(0.,-uT*3.4),zi=floor(z),zf=fract(z);zf=zf*zf*zf*(zf*(zf*6.-15.)+10.);vec4 n=texture(uN,(zi+zf+.5)/256.);u+=(n.rg-.5)*uHeat*.03;}
vec2 cd=(u-uC)*uCh;vec3 c=vec3(texture(uH,u+cd).r,texture(uH,u).g,texture(uH,u-cd).b);float cov=texture(uH,u).a;
if(!(c.r+c.g+c.b<999.))c=vec3(0.);c+=vec3(texture(uB,u+cd*1.6).r,texture(uB,u).g,texture(uB,u-cd*1.6).b)*uBl+texture(uY,uv).rgb*uRa;
float r=length((uv-uC)*as);c+=uTint*(1.-smoothstep(.0,1.05,r))*uDim;c*=uEx*eye;c=warm(tone(c));c=mix(c,uFlC,uFl);c*=1.-.5*smoothstep(.4,1.05,r)*uDim;c+=(rnd(uv*uS+uT)-.5)*uGr;
float a=max(uDim,max(clamp(cov,0.,1.),max(c.r,max(c.g,c.b))));o=vec4(max(c,0.),clamp(a,0.,1.));}`;
/** 小卡片的最后一步：贴在卡面上。浅色底上“加光”看不见，就换成更浓的颜色画上去 */
export const CELL_FS = TONE + `in vec2 uv;uniform sampler2D uH;uniform vec2 uS,uC;uniform float uDark,uR,uLoud,uSharp;uniform int uShade;uniform vec4 uHole;uniform float uHr;out vec4 o;
void main(){vec4 h=texture(uH,uv);vec3 c=h.rgb+textureLod(uH,uv,2.).rgb*.30+textureLod(uH,uv,3.5).rgb*.34+textureLod(uH,uv,5.).rgb*.30;float cov=clamp(h.a,0.,1.);
if(uDark>.5){c=warm(tone(c));float a=max(cov,max(c.r,max(c.g,c.b)));o=vec4(c,a);}
else{float m=max(c.r,max(c.g,c.b))+1e-4;vec3 k=c/m;float v=1.-exp(-m*1.5);vec3 deep=pow(k,vec3(1.7))*mix(.86,.6,smoothstep(.2,1.4,m));vec3 sol=tone(c)*.9;vec3 q=mix(deep,sol,cov);float a=max(v*.94,cov);if(uShade==5){q=mix(k,vec3(1.),.3)*mix(1.,.93,v);a*=.66;}o=vec4(q*a,a);}
float s=1.;vec2 px=vec2(uv.x,1.-uv.y)*uS;
if(uShade==1){float x0=uS.x*.16,x1=uS.x-uS.y*.55,k=clamp((px.x-x0)/(x1-x0),0.,1.);s=k<.45?mix(.12+uLoud*.45,.34+uLoud*.45,k/.45):mix(.34+uLoud*.45,1.,(k-.45)/.55);s*=1.-.52*(1.-uLoud*.8)*smoothstep(.42,.72,px.y/uS.y);}
else if(uShade==2){float d=(distance(px,uC)-uR*.5)/(max(uS.x*.8,uR*3.)-uR*.5);s=d<.3?mix(1.,.8,clamp(d/.3,0.,1.)):d<.62?mix(.8,.24+uLoud*.4,(d-.3)/.32):mix(.24+uLoud*.4,.07+uLoud*.2,min(1.,(d-.62)/.38));}
else if(uShade==3){float d=distance(px,vec2(uS.x*.5,uS.y*.36))/(uS.y*.46);float k=d<.55?mix(.9,.66,d/.55):mix(.66,0.,min(1.,(d-.55)/.45));s=1.-k*(1.-uLoud);}
else if(uShade==4)s=1.-smoothstep(.45,1.,px.y/uS.y);
else if(uShade==5){vec2 e=smoothstep(vec2(0.),vec2(70.),min(px,uS-px));s=e.x*e.y;s*=s*(3.-2.*s);}
else if(uShade==6)s=smoothstep(0.,130.,uS.y-px.y);
if(uHole.z>0.){vec2 d=abs(px-uHole.xy)-uHole.zw*.5+uHr;float q=length(max(d,0.))+min(max(d.x,d.y),0.)-uHr;s*=smoothstep(-3.,9.,q);}
o*=s;}`;
