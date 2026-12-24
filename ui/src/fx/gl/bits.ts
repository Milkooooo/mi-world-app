// 粒子：几千上万颗，位置全由显卡按“第几颗、过了多久”直接算出来，不占处理器。
// 有前后：离镜头近的大而虚，远的小而实；飞得快的拖成一道光；花瓣、羽毛、碎石会翻身，翻到正面才亮。
import type { Prog } from '../../scene/gl';

/** 怎么动 */
export const WAY = { burst: 0, gather: 1, orbit: 2, stream: 3, helix: 4, form: 5, melt: 6, disk: 7, line: 8, fall: 9 } as const;
export type Way = keyof typeof WAY;

export const BITS_VS = `layout(location=0) in vec2 a;
uniform float uT,uAge,uLife,uSpread,uLoop,uV0,uV1,uR0,uR1,uDrag,uGrav,uTurb,uFreq,uS0,uS1,uLong,uSpin,uTw,uFlip,uIn,uOut,uCone,uW,uSd,uBr,uSolid,uR,uK,uMixB,uCam,uArms,uWarm,uGlow;
uniform vec3 uPos,uBox,uDir,c0,c1,c2;uniform mat3 uM;uniform vec2 uO,uS;uniform int uMode,uSpr,uSprN,uPw,uPn;uniform sampler2D uPts,uPc;uniform vec4 uFit;
out vec2 q;out vec4 vc;flat out int spr;out float lit;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(int i,int j){return vec3(pcg(uvec3(uint(i),uint(j),uint(uSd*65535.))))/4294967295.;}
vec3 sph(vec2 h){float z=h.x*2.-1.,a=h.y*6.2831853,r=sqrt(1.-z*z);return vec3(r*cos(a),r*sin(a),z);}
vec3 tb(vec3 q,float t){return vec3(sin(q.y*1.7+t)+sin(q.z*2.3-t*1.3+1.)+.5*sin(q.y*4.1-t*1.9),sin(q.z*1.9+t*1.1)+sin(q.x*2.1-t*.9+2.)+.5*sin(q.x*4.7+t*1.7),sin(q.x*1.5-t*.7)+sin(q.y*2.7+t*1.2+3.))*.45;}
vec3 h,g,e;float L;int I;
vec3 way(float ag){float k=clamp(ag/L,0.,1.);vec3 P=vec3(0.),b=(h*2.-1.)*uBox;
if(uMode==0){vec3 d=sph(g.xy);if(uCone<1.)d=normalize(mix(d,uDir,1.-uCone));float v=mix(uV0,uV1,g.z*g.z);float D=max(uDrag,.01);P=b+d*uR0+d*v*(1.-exp(-D*ag))/D+vec3(0.,-.5*uGrav*ag*ag,0.);}
else if(uMode==1){vec3 d=sph(g.xy)*uBox;float r0=mix(uR0,uR1,h.x),r=r0*(1.-pow(k,uDrag));float s=uW*(1.-r/r0);P=vec3(d.x*cos(s)-d.y*sin(s),d.x*sin(s)+d.y*cos(s),d.z)*r;}
else if(uMode==2){float r=mix(uR0,uR1,pow(g.x,.7)),an=g.y*6.2831853+uW*uT/(.35+r)+g.z*.4;P=vec3(cos(an)*r,b.y,sin(an)*r);}
else if(uMode==3){P=b+uDir*mix(uV0,uV1,g.x)*ag+vec3(sin(ag*uFreq+g.y*40.),cos(ag*uFreq*.7+g.z*40.),sin(ag*uFreq*.8+g.x*30.))*uW*min(1.,ag*2.);P.y-=.5*uGrav*ag*ag;}
else if(uMode==4){float an=floor(g.y*uArms)/uArms*6.2831853+uW*k*6.2831853+(g.z-.5)*uCone,r=mix(uR0,uR1,k)*(1.+(h.x-.5)*.25);P=vec3(cos(an)*r,mix(-uBox.y,uBox.y,k),sin(an)*r);}
else if(uMode==5||uMode==6){int j=int(floor(e.z*float(uPn)));vec4 t=texelFetch(uPts,ivec2(j%uPw,j/uPw),0);vec3 G=vec3(t.xy*uFit.xy+uFit.zw,(g.z-.5)*.06);
 if(uMode==5){float s=1.-pow(1.-k,uDrag);vec3 f=sph(g.xy)*mix(uR0,uR1,h.x);float w=uW*(1.-s);f=vec3(f.x*cos(w)-f.y*sin(w),f.x*sin(w)+f.y*cos(w),f.z);P=mix(f,G,s)+tb(G*2.+h*4.,uT)*uTurb*(1.-s);return P+uM*vec3(0.);}
 vec3 d=normalize(sph(g.xy)+uDir*1.3);P=G+d*mix(uV0,uV1,h.x*h.x)*(1.-exp(-uDrag*ag))/uDrag;P.y-=.5*uGrav*ag*ag;}
else if(uMode==7){float r=pow(g.x,.62)*uR1+uR0,ar=floor(g.y*uArms)/uArms*6.2831853,sp=(g.z+h.x+h.z-1.5)*1.5/(.45+r);float an=ar-log(r+.1)*2.6+sp+uW*uT/(.25+r);P=vec3(cos(an)*r,(h.y-.5)*.12*exp(-r),sin(an)*r);}
else if(uMode==8){P=mix(uPos,uDir,h.x)+(g-.5)*uBox-uPos;P+=tb(vec3(h.x*9.,uT*3.,g.x*4.),uT*6.)*uW;}
else{P=(h*2.-1.)*uBox+uDir*mix(uV0,uV1,g.x)*uT;P+=vec3(sin(uT*uFreq+g.y*40.),0.,cos(uT*uFreq*.8+g.z*40.))*uW;P=mod(P+uBox,2.*uBox)-uBox;}
P=uM*P;if(uTurb>0.)P+=tb(P*uFreq+h*2.,uT*.9)*uTurb*min(1.,k*2.5+(uMode==2||uMode>6?1.:0.));return P+uPos;}
vec3 proj(vec3 P){float z=uCam/max(uCam-P.z,.12);return vec3(uO+P.xy*z*uR,z);}
void main(){I=gl_InstanceID;e=h3(I,3);L=uLife*(.5+.5*e.x);float ag;
if(uMode==2||uMode==7||uMode==9){ag=L*.5;h=h3(I,1);g=h3(I,2);}
else if(uLoop>.5){float c=(uAge+e.y*L*9.)/L;ag=fract(c)*L;int n=int(floor(c));h=h3(I+n*7919,1);g=h3(I+n*7919,2);}
else{ag=uAge-e.y*uSpread;h=h3(I,1);g=h3(I,2);if(uMode==5)ag=min(ag,L*.999);}
gl_Position=vec4(2.,2.,2.,1.);q=vec2(0.);vc=vec4(0.);spr=-1;lit=1.;if(ag<0.||ag>L)return;
float k=ag/L;vec3 P=way(ag),s=proj(P);if(P.z>uCam-.14)return;
float sz=mix(uS0,uS1,h3(I,5).x*h3(I,5).x)*uR*s.z;vec2 ax=vec2(1.,0.);float len=sz;
if(uLong>0.){vec3 s2=proj(way(ag-.018));vec2 v=s.xy-s2.xy;float vl=length(v);if(vl>.02){ax=v/vl;len=sz+min(vl*uLong,uR*.9);}}
else{float r=(g.x-.5)*6.28*step(.001,abs(uSpin))+uSpin*(e.x-.5)*(uMode==9||uMode==2||uMode==7?uT:ag)*2.;ax=vec2(cos(r),sin(r));}
float fx=1.;lit=1.;if(uFlip>0.){float f=cos((uMode==9||uMode==2?uT:ag)*uFlip*(.6+e.y)+g.z*30.);fx=.18+.82*abs(f);lit=.35+.85*max(0.,f)+.35*max(0.,-f);}
vec2 c=a;vec2 of=ax*c.x*len+vec2(-ax.y,ax.x)*c.y*sz*fx;vec2 px=s.xy+of;gl_Position=vec4(px/uS*2.-1.,0.,1.);q=a;
float br=uBr*uK;if(uMode!=2&&uMode<7||uMode==8)br*=smoothstep(0.,uIn,k)*pow(1.-k,uOut);if(uMode==5)br/=pow(max(1.-k,.02),uOut);
br*=mix(1.,.35+1.3*pow(.5+.5*sin(uT*(3.+e.x*9.)+e.y*60.),3.),uTw);
float near=smoothstep(2.5,1.15,s.z);br*=mix(.22,1.,near)*smoothstep(4.2,2.6,s.z);
vec3 col=k<.45?mix(c0,c1,k/.45):mix(c1,c2,(k-.45)/.55);if(uMode==2||uMode==7||uMode==9)col=mix(c0,c1,e.z);col=mix(col,c2,step(1.-uMixB,g.y)*.85);
if((uMode==5||uMode==6)&&uWarm>0.){int j=int(floor(e.z*float(uPn)));vec3 pc=texelFetch(uPc,ivec2(j%uPw,j/uPw),0).rgb;col=mix(col,pc*pc*1.7+c0*.35,uWarm*(uMode==5?k:1.-k*.7));}
if(uMode==7)col=mix(c2,col,smoothstep(0.,.55,g.x));
if(uSolid>0.)col*=.75+uGlow*1.7*exp(-dot(P,P)*.55);vc=uSolid>.9?vec4(col*br,min(1.,br/max(uBr,.01)*min(1.,uBr*4.))):vec4(col*br,min(1.,br));spr=uSpr<0?uSpr:uSpr+int(floor(g.x*float(uSprN)*.999));}`;

export const BITS_FS = `in vec2 q;in vec4 vc;flat in int spr;in float lit;uniform sampler2D uAt;uniform float uSolid;out vec4 o;
void main(){if(spr==-1){float r=dot(q,q);if(r>1.)discard;float g=1.-sqrt(r);g=g*g*(.45+2.6*g*g);o=vec4(vc.rgb*g,0.);}
else if(spr==-2){float r=length(q);float g=smoothstep(1.,.88,r)*(.42+.58*smoothstep(.55,.95,r));o=vec4(vc.rgb*g*.55,0.);}
else if(spr==-3){float r=length(q);float g=exp(-abs(r-.82)*22.)+.10*step(r,.85)+exp(-length(q-vec2(-.35,.4))*9.)*1.5;o=vec4(vc.rgb*g*step(r,1.),0.);}
else{vec2 c=vec2(float(spr%8),float(spr/8));vec4 t=texture(uAt,(c+vec2(q.x*.5+.5,.5-q.y*.5)*.96+.02)/vec2(8.,4.));float m=t.a*vc.a;o=vec4(vc.rgb*t.rgb*lit,uSolid*m);}}`;

/** 粒子的样子，排成 8×4 一张大贴图。都画成灰度（带明暗），颜色在显卡里上 */
export const SPRITES = ['spark', 'star', 'petal', 'leaf', 'feather', 'shard', 'snow', 'paper', 'coin', 'note', 'heart', 'card', 'bird', 'bat', 'moth', 'rock', 'shell', 'plus', 'cog', 'link', 'zero', 'one', 'smoke', 'ember', 'tri', 'square', 'eye', 'mask', 'ring', 'drop', 'flame', 'wing'] as const;
export type Sprite = (typeof SPRITES)[number];
export const spriteAt = (s: Sprite) => SPRITES.indexOf(s);

type G = OffscreenCanvasRenderingContext2D;
export function drawSprites(): OffscreenCanvas {
  const c = new OffscreenCanvas(1024, 512), g = c.getContext('2d') as G;
  const P = (d: string) => new Path2D(d), wht = (a = 1) => `rgba(255,255,255,${a})`, gray = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
  const lin = (x0: number, y0: number, x1: number, y1: number, ...s: [number, string][]) => { const r = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([k, v]) => r.addColorStop(k, v)); return r; };
  const rad = (x: number, y: number, r: number, ...s: [number, string][]) => { const q = g.createRadialGradient(x, y, 0, x, y, r); s.forEach(([k, v]) => q.addColorStop(k, v)); return q; };
  const halo = (a: number, r = 1) => { g.fillStyle = rad(0, 0, r, [0, wht(a)], [0.35, wht(a * 0.32)], [1, wht(0)]); g.fillRect(-1, -1, 2, 2); };
  const DRAW: Record<Sprite, () => void> = {
    spark() { halo(0.55, 0.55); const d = P('M0 -.98C.012 -.2 .03 -.03 .98 0C.03 .03 .012 .2 0 .98C-.012 .2 -.03 .03 -.98 0C-.03 -.03 -.012 -.2 0 -.98Z'); g.fillStyle = wht(); g.fill(d); g.save(); g.scale(0.5, 0.5); g.fillStyle = wht(0.7); g.fill(P('M0 -.98C.05 -.12 .12 -.05 .98 0C.12 .05 .05 .12 0 .98C-.05 .12 -.12 .05 -.98 0C-.12 -.05 -.05 -.12 0 -.98Z')); g.restore(); g.rotate(Math.PI / 4); g.scale(0.36, 0.36); g.fillStyle = wht(0.55); g.fill(P('M0 -.98C.05 -.12 .12 -.05 .98 0C.12 .05 .05 .12 0 .98C-.05 .12 -.12 .05 -.98 0C-.12 -.05 -.05 -.12 0 -.98Z')); },
    star() { halo(0.35); g.scale(0.72, 0.72); g.lineJoin = 'round'; g.fillStyle = lin(-1, -1, 1, 1, [0, wht()], [1, gray(150)]); g.fill(P('M0 -1L.27 -.35L.95 -.31L.43 .13L.59 .81L0 .45L-.59 .81L-.43 .13L-.95 -.31L-.27 -.35Z')); g.fillStyle = wht(0.5); g.fill(P('M0 -1L.27 -.35L0 0ZM.95 -.31L.43 .13L0 0ZM.59 .81L0 .45L0 0ZM-.59 .81L-.43 .13L0 0ZM-.95 -.31L-.27 -.35L0 0Z')); },
    petal() { g.scale(0.92, 0.92); const p = P('M0 -1C.32 -.92 .78 -.35 .62 .28C.5 .72 .2 .92 0 1C-.2 .92 -.5 .72 -.62 .28C-.78 -.35 -.3 -.9 0 -1Z'); g.fillStyle = lin(-0.6, -0.9, 0.5, 1, [0, wht()], [0.5, gray(205)], [1, gray(105)]); g.fill(p); g.save(); g.clip(p); g.strokeStyle = gray(130, 0.5); g.lineWidth = 0.03; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(0, 1); g.quadraticCurveTo(i * 0.16, 0.2, i * 0.22, -0.9); g.stroke(); } g.fillStyle = lin(-0.7, 0, 0.7, 0, [0, wht(0.45)], [0.5, wht(0)]); g.fillRect(-1, -1, 2, 2); g.restore(); },
    leaf() { g.rotate(0.5); const p = P('M0 -.98C.42 -.62 .62 -.1 .5 .32C.4 .66 .16 .82 0 .9C-.16 .82 -.4 .66 -.5 .32C-.62 -.1 -.42 -.62 0 -.98Z'); g.fillStyle = lin(-0.5, 0, 0.5, 0, [0, wht()], [0.49, gray(200)], [0.51, gray(120)], [1, gray(165)]); g.fill(p); g.strokeStyle = wht(0.75); g.lineWidth = 0.045; g.beginPath(); g.moveTo(0, -0.9); g.lineTo(0, 1); for (let i = 0; i < 5; i++) { const y = -0.5 + i * 0.27; g.moveTo(0, y + 0.18); g.lineTo(0.36, y); g.moveTo(0, y + 0.18); g.lineTo(-0.36, y); } g.stroke(); },
    feather() { const p = P('M-.05 1L-.02 .62C-.36 .44 -.42 -.3 .06 -1C.44 -.4 .4 .4 .06 .62L.05 1Z'); g.fillStyle = lin(-0.4, 0, 0.42, 0, [0, wht()], [0.45, gray(215)], [0.55, gray(150)], [1, gray(205)]); g.fill(p); g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; g.lineWidth = 0.03; for (let i = 0; i < 7; i++) { const y = -0.4 + i * 0.15; g.beginPath(); g.moveTo(0.42, y - 0.12); g.lineTo(0.1, y + 0.05); g.moveTo(-0.42, y - 0.05); g.lineTo(-0.12, y + 0.1); g.globalAlpha = 0.55; g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.strokeStyle = wht(); g.lineWidth = 0.04; g.beginPath(); g.moveTo(0, 1); g.quadraticCurveTo(0.02, 0, 0.06, -0.9); g.stroke(); },
    shard() { const a = P('M-.12 -.98L.4 -.12L.02 .1Z'), b = P('M.4 -.12L.14 .98L.02 .1Z'), c2 = P('M-.12 -.98L.02 .1L-.44 .2Z'), d = P('M-.44 .2L.02 .1L.14 .98Z'); for (const [p, v] of [[a, 255], [b, 120], [c2, 180], [d, 80]] as [Path2D, number][]) { g.fillStyle = gray(v, 0.92); g.fill(p); } g.strokeStyle = wht(0.9); g.lineWidth = 0.03; g.stroke(P('M-.12 -.98L.4 -.12L.14 .98L-.44 .2ZM-.12 -.98L.02 .1L.14 .98M-.44 .2L.4 -.12')); },
    snow() { halo(0.16); g.strokeStyle = wht(); g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.lineWidth = 0.055; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.92); g.stroke(); g.lineWidth = 0.034; g.beginPath(); for (const [y, l] of [[0.24, 0.13], [0.42, 0.24], [0.58, 0.19], [0.74, 0.10]]) for (const q of [-1, 1]) { g.moveTo(0, -y); g.lineTo(q * l * 0.866, -y - l * 0.5); } g.moveTo(0, -0.20); g.lineTo(0.173, -0.10); g.stroke(); } },
    paper() { g.rotate(0.12); g.fillStyle = lin(-0.6, -0.8, 0.6, 0.8, [0, wht()], [1, gray(170)]); g.fill(P('M-.6 -.84L.34 -.84L.6 -.58L.6 .84L-.6 .84Z')); g.fillStyle = gray(120); g.fill(P('M.34 -.84L.34 -.58L.6 -.58Z')); g.fillStyle = gray(90, 0.7); for (let i = 0; i < 6; i++) g.fillRect(-0.42, -0.4 + i * 0.19, i % 3 === 2 ? 0.5 : 0.84, 0.055); },
    coin() { g.fillStyle = rad(-0.3, -0.35, 1.4, [0, wht()], [0.6, gray(165)], [1, gray(70)]); g.beginPath(); g.arc(0, 0, 0.86, 0, 7); g.fill(); g.strokeStyle = gray(80); g.lineWidth = 0.06; g.beginPath(); g.arc(0, 0, 0.66, 0, 7); g.stroke(); g.strokeStyle = wht(0.9); g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.83, 3, 5.2); g.stroke(); g.fillStyle = gray(90); g.fill(P('M0 -.42L.12 -.13L.42 -.12L.19 .07L.27 .36L0 .2L-.27 .36L-.19 .07L-.42 -.12L-.12 -.13Z')); },
    note() { halo(0.25); g.fillStyle = wht(); g.fill(P('M-.2 .52A.34 .25 -20 1 1 -.24 .5L.02 .46L.02 -.92C.36 -.72 .74 -.62 .68 -.06C.54 -.32 .34 -.4 .17 -.4L.17 .58A.34 .25 -20 1 1 -.2 .52Z')); },
    heart() { halo(0.3); g.scale(0.8, 0.8); g.fillStyle = rad(-0.35, -0.4, 1.5, [0, wht()], [0.4, gray(225)], [1, gray(110)]); g.fill(P('M0 .85C-1.5 -.2 -.75 -1.1 0 -.35C.75 -1.1 1.5 -.2 0 .85Z')); },
    card() { g.fillStyle = lin(-0.6, -0.9, 0.6, 0.9, [0, wht()], [1, gray(180)]); g.beginPath(); g.roundRect(-0.62, -0.9, 1.24, 1.8, 0.12); g.fill(); g.strokeStyle = gray(120); g.lineWidth = 0.04; g.beginPath(); g.roundRect(-0.5, -0.78, 1, 1.56, 0.07); g.stroke(); g.fillStyle = gray(60); g.fill(P('M0 -.42C.16 -.16 .42 0 .42 .2C.42 .38 .2 .42 .07 .28L.14 .5L-.14 .5L-.07 .28C-.2 .42 -.42 .38 -.42 .2C-.42 0 -.16 -.16 0 -.42Z')); },
    bird() { g.fillStyle = lin(0, -0.6, 0, 0.5, [0, wht()], [1, gray(110)]); g.fill(P('M-1 -.34C-.66 -.66 -.22 -.42 -.06 -.02C-.04 -.12 .04 -.12 .06 -.02C.22 -.42 .66 -.66 1 -.34C.72 -.3 .62 -.2 .5 -.08C.42 -.1 .36 -.04 .3 .04C.22 .04 .14 .12 .1 .24L.16 .52L0 .42L-.16 .52L-.1 .24C-.14 .12 -.22 .04 -.3 .04C-.36 -.04 -.42 -.1 -.5 -.08C-.62 -.2 -.72 -.3 -1 -.34Z')); },
    bat() { g.fillStyle = lin(0, -0.5, 0, 0.45, [0, wht()], [1, gray(110)]); g.fill(P('M0 -.18C.08 -.36 .14 -.36 .18 -.2C.45 -.5 .8 -.5 1 -.3C.8 -.18 .74 0 .76 .2C.6 .06 .44 .1 .36 .3C.24 .16 .1 .2 0 .45C-.1 .2 -.24 .16 -.36 .3C-.44 .1 -.6 .06 -.76 .2C-.74 0 -.8 -.18 -1 -.3C-.8 -.5 -.45 -.5 -.18 -.2C-.14 -.36 -.08 -.36 0 -.18Z')); },
    moth() { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.fillStyle = rad(0.1, 0, 1.05, [0, wht()], [0.5, gray(190)], [0.8, gray(90)], [1, gray(200)]); g.fill(P('M.04 -.1C.3 -.9 .95 -.95 .94 -.46C.93 -.1 .5 .04 .06 .04Z')); g.fill(P('M.05 .06C.5 .06 .78 .3 .66 .62C.56 .88 .2 .72 .05 .1Z')); g.fillStyle = gray(40, 0.7); g.beginPath(); g.arc(0.66, -0.5, 0.1, 0, 7); g.arc(0.42, 0.46, 0.08, 0, 7); g.fill(); g.restore(); } g.fillStyle = gray(70); g.fillRect(-0.035, -0.4, 0.07, 0.75); },
    rock() { for (const [d, v] of [['M-.7 -.1L-.2 -.72L.1 .02L-.36 .3Z', 235], ['M-.2 -.72L.48 -.56L.1 .02Z', 190], ['M.48 -.56L.78 .12L.1 .02Z', 120], ['M.78 .12L.34 .68L.1 .02Z', 75], ['M.34 .68L-.36 .3L.1 .02Z', 100], ['M-.7 -.1L-.36 .3L.34 .68L-.44 .6Z', 60]] as [string, number][]) { g.fillStyle = gray(v); g.fill(P(d)); } },
    shell() { g.fillStyle = lin(-0.3, 0, 0.3, 0, [0, gray(110)], [0.3, wht()], [0.6, gray(170)], [1, gray(70)]); g.fill(P('M-.2 -.95L.2 -.95L.26 -.62L.3 -.5L.3 .82L.34 .86L.34 .95L-.34 .95L-.34 .86L-.3 .82L-.3 -.5L-.26 -.62Z')); },
    plus() { halo(0.3); g.fillStyle = wht(); g.beginPath(); g.roundRect(-0.2, -0.7, 0.4, 1.4, 0.08); g.roundRect(-0.7, -0.2, 1.4, 0.4, 0.08); g.fill(); },
    cog() { g.fillStyle = rad(-0.3, -0.3, 1.4, [0, wht()], [0.6, gray(150)], [1, gray(80)]); g.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = i % 4 < 2 ? 0.95 : 0.74; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.arc(0, 0, 0.3, 0, 7, true); g.fill('evenodd'); g.strokeStyle = gray(70); g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.55, 0, 7); g.stroke(); },
    link() { g.strokeStyle = lin(0, -0.5, 0, 0.5, [0, wht()], [0.5, gray(150)], [1, gray(70)]); g.lineWidth = 0.24; g.beginPath(); g.roundRect(-0.78, -0.4, 1.56, 0.8, 0.4); g.stroke(); g.strokeStyle = wht(0.8); g.lineWidth = 0.05; g.beginPath(); g.roundRect(-0.84, -0.46, 1.68, 0.8, 0.4); g.stroke(); },
    zero() { halo(0.3); g.fillStyle = wht(); g.font = '700 1.7px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', 0, 0.06); },
    one() { halo(0.3); g.fillStyle = wht(); g.font = '700 1.7px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', 0, 0.06); },
    smoke() { for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.42 * Math.sqrt(i / 16), x = Math.cos(a) * r, y = Math.sin(a) * r, z = 0.4; const q = g.createRadialGradient(x, y, 0, x, y, z); q.addColorStop(0, gray(255 - (y + 0.5) * 120, 0.24)); q.addColorStop(1, gray(200, 0)); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); } },
    ember() { g.fillStyle = rad(0, 0, 0.9, [0, wht()], [0.3, wht(0.8)], [0.5, wht(0.22)], [1, wht(0)]); g.fillRect(-1, -1, 2, 2); },
    tri() { halo(0.2); g.strokeStyle = wht(); g.lineWidth = 0.09; g.lineJoin = 'round'; g.stroke(P('M0 -.76L.7 .5L-.7 .5Z')); g.fillStyle = wht(0.22); g.fill(P('M0 -.76L.7 .5L-.7 .5Z')); },
    square() { halo(0.2); g.strokeStyle = wht(); g.lineWidth = 0.09; g.strokeRect(-0.6, -0.6, 1.2, 1.2); g.fillStyle = wht(0.25); g.fillRect(-0.6, -0.6, 1.2, 1.2); },
    eye() { g.fillStyle = wht(0.9); g.fill(P('M-.95 0C-.5 -.62 .5 -.62 .95 0C.5 .62 -.5 .62 -.95 0Z')); g.fillStyle = gray(40); g.beginPath(); g.arc(0, 0, 0.36, 0, 7); g.fill(); g.fillStyle = wht(); g.beginPath(); g.arc(-0.1, -0.12, 0.11, 0, 7); g.fill(); },
    mask() { g.fillStyle = lin(-0.7, 0, 0.7, 0, [0, wht()], [0.5, gray(225)], [1, gray(120)]); g.fill(P('M-.7 -.72C-.3 -.86 .3 -.86 .7 -.72C.76 .1 .5 .72 0 .94C-.5 .72 -.76 .1 -.7 -.72Z')); g.fillStyle = gray(25); g.fill(P('M-.48 -.22C-.36 -.4 -.18 -.38 -.1 -.2C-.22 -.12 -.36 -.12 -.48 -.22ZM.48 -.22C.36 -.4 .18 -.38 .1 -.2C.22 -.12 .36 -.12 .48 -.22ZM-.32 .3C-.1 .56 .1 .56 .32 .3C.16 .4 -.16 .4 -.32 .3Z')); },
    ring() { g.strokeStyle = wht(); g.lineWidth = 0.1; g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke(); halo(0.12); },
    drop() { g.fillStyle = rad(-0.18, 0.1, 1.2, [0, wht()], [0.5, gray(150)], [1, gray(60)]); g.fill(P('M0 -.95C.4 -.2 .56 .1 .54 .4A.54 .52 0 1 1 -.54 .4C-.56 .1 -.4 -.2 0 -.95Z')); g.fillStyle = wht(); g.beginPath(); g.ellipse(-0.2, 0.3, 0.1, 0.2, 0.3, 0, 7); g.fill(); },
    flame() { g.fillStyle = lin(0, -1, 0, 1, [0, wht(0)], [0.4, wht(0.6)], [1, wht()]); g.fill(P('M0 -1C.12 -.5 .62 -.3 .6 .28C.58 .78 .28 1 0 1C-.28 1 -.6 .78 -.6 .3C-.6 0 -.4 -.12 -.32 -.4C-.14 -.24 -.1 -.5 0 -1Z')); halo(0.2); },
    wing() { g.fillStyle = lin(-1, 0, 1, 0, [0, gray(140)], [0.5, wht()], [1, gray(170)]); g.fill(P('M-1 .1C-.5 -.34 .5 -.4 1 -.04C.6 .02 .3 .26 -.1 .24C-.5 .22 -.8 .14 -1 .1Z')); },
  };
  SPRITES.forEach((s, i) => { g.save(); g.beginPath(); g.rect((i % 8) * 128, (i >> 3) * 128, 128, 128); g.clip(); g.translate((i % 8) * 128 + 64, (i >> 3) * 128 + 64); g.scale(60, 60); DRAW[s](); g.restore(); });
  return c;
}
/** 代码雨、字谜里那些字：8×8 一张 */
export function drawGlyphs(): OffscreenCanvas {
  const c = new OffscreenCanvas(512, 512), g = c.getContext('2d') as G, T = [...'0123456789ABCDEFアイウエオカキクケコサシスセソタチツテトナニ<>{}[]=+*/&#%$@!?米世界星光風火水木金土雷空0101'];
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 46px monospace';
  for (let i = 0; i < 64; i++) g.fillText(T[i % T.length], (i % 8) * 64 + 32, (i >> 3) * 64 + 34);
  return c;
}
/** 噪声：四个互不相干的通道，左右上下都接得上 */
export function noiseBytes(): Uint8Array {
  const d = new Uint8Array(256 * 256 * 4);
  let s = 20261222;
  for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = (s ^ (s >>> 15)) >>> 11 & 255; }
  return d;
}
export type BitsProg = Prog;
