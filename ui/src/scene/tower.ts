// 人物 → 卡牌塔：一座彩绘玻璃灯塔，外面绕着黑曜石旋梯，一级台阶立一张人物卡，台面照得出卡的倒影。
// 左右划：沿着楼梯一张张往下走；上下划：直接换楼层；停手就“咔哒”一下对准最近的一张。点一张，它就从塔上飞下来停在面前。
import type { Archive, Character } from '../data/types';
import { projectHue, projectLabel } from '../lib/derive';
import { splitName, titleOf } from '../lib/format';
import { cardIndex } from '../lib/indexes';
import { rowBy } from '../lib/lookup';
import { deckOf, tiesOf } from '../lib/people';
import { hasNone, watchCovers } from '../lib/covers';
import { localBlob } from '../lib/pack';
import { hueOf } from '../components/Monogram';
import { buzz } from '../motion/haptic';
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';
import { add, dotCloud, frame4, hsl, makeMesh, makeProg, mixM, mulS, NOISE, norm, putPrint, QUAD, rng, type V3 } from './gl';
import { board, face } from './paint';
import { fit as place } from '../lib/frame';
import { press, printer, toCanvas, type Print } from './press';
import { useMi } from '../store';
import { ease, type Host, type Label, type Scene, type Stage } from './stage';

/** 一圈正好 9 级台阶，转一圈降一层：上下两层的卡、窗户全对得齐 */
const TURN = 9, STEP = (Math.PI * 2) / TURN, RISE = 0.2134, FLOOR = TURN * RISE;
const R = 2.3, W = 0.5, H = 0.73, CORE = 1.15, MAX = 256;
const BIG: [number, number] = [620, 905];
/** 拿着卡往上划这么多像素，松手就翻开（往下是放回去） */
const PULL = 84;
const GOLD: V3 = [1, 0.79, 0.45];

/** 越靠近正前方，卡越往外探、越大。卡片和台阶的着色器都要用，算法得一样 */
const SHARED = `
const float STEP=${STEP.toFixed(7)},RISE=${RISE},FLOOR=${FLOOR.toFixed(5)},R=${R.toFixed(2)},CORE=${CORE.toFixed(2)},CW=${W.toFixed(3)},CH=${H.toFixed(3)};
uniform float uYaw,uY,uPop,uGrow,uTime,uFar,uFade;uniform vec3 uE,uC,uC2,uFog;
float near1(float g,float y){float a=atan(sin(g-uYaw),cos(g-uYaw)),b=y-uY;return uPop*exp(-a*a*9.-b*b*3.4);}
float born(float y){float d=abs(y-uY);return clamp((uGrow-d*.17)*1.5,0.,1.);}
vec3 far1(vec3 c,vec3 w){float d=length(uE-w);return mix(c,uFog,smoothstep(uFar-1.2,uFar+4.6,d)*.9);}
`;

export function tower(st: Stage, host: Host, a: Archive, pid: string, id?: string): Scene {
  const gl = st.gl, idx = cardIndex(a), ids = deckOf(a, pid).slice(0, MAX), people = ids.map((i) => rowBy<Character>(a, 'characters', i)!).filter(Boolean);
  const labels: Label[] = [];
  const hueAt = (p: string) => { const pr = rowBy(a, 'projects', p) as never; return pr ? projectHue(pr) : 262; };
  // 一个项目一段；段和段之间空出整整一层，挂上项目的名字，灯光也换成它的颜色
  type Part = { pid: string; name: string; hue: number; from: number; to: number; k0: number; k1: number };
  const parts: Part[] = [];
  let k = 0;
  const list = people.map((c, i) => {
    const p = String(c.project_id || '');
    if (!parts.length || parts[parts.length - 1].pid !== p) {
      if (parts.length) k += TURN;
      const pr = rowBy(a, 'projects', p) as never;
      parts.push({ pid: p, name: pr ? projectLabel(pr) : '还没归类', hue: hueAt(p), from: i, to: i, k0: k, k1: k });
    }
    const part = parts[parts.length - 1], g = k * STEP, y = -k * RISE;
    part.to = i; part.k1 = k; k++;
    return { c, name: splitName(titleOf(c))[0], role: String(c.role_label || '人物档案'), hue: hueOf(c.id), g, y, part, pos: [Math.sin(g) * R, y, Math.cos(g) * R] as V3 };
  });
  const n = list.length, last = n ? list[n - 1].y : 0, ground = last - TURN * RISE - H - 0.12, top = H + 1.42;
  if (pid === 'all') for (const p of parts) labels.push({ id: 'g' + p.pid, text: p.name, sub: `${p.to - p.from + 1} 位`, pos: [0, -p.k0 * RISE + FLOOR * 0.62, 0], rank: 50, hue: p.hue, big: true });
  const pics = new Map<string, string>();
  const cardOf = (x: (typeof list)[number]) => ({ name: x.name, role: x.role, hue: x.hue, tone: x.part.hue, frame: idx.frame.get(x.c.id) });

  /* ---------- 卡面贴图：一人一层，在后台从眼前的印起，印好了贴上来 ---------- */
  const [TW, TH] = n <= 90 ? [232, 338] : [184, 268];
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, gl.RGBA8, TW, TH, Math.max(1, n));
  for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, 6]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, q, v);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  const todo = new Set(list.map((_, i) => i)), printed = new Set<number>();
  const coverOf = (i: number) => idx.cover.get(list[i].c.id);
  /** 封面还在路上：先等等，省得印两遍 */
  const due = (i: number) => { const c = coverOf(i); return !!c && !pics.has(list[i].c.id) && !hasNone(a.ownerId, c); };
  let patience = 45;
  const deck = printer<number>(6, () => {
    let best = -1, m = 1e9;
    for (const i of todo) { const d = Math.abs(list[i].y - y) + (due(i) ? (patience > 0 ? 1e9 : 3) : 0); if (d < m) { m = d; best = i; } }
    if (best < 0) return null;
    todo.delete(best);
    return { key: best, job: { kind: 'face', w: TW, h: TH, o: cardOf(list[best]), pic: pics.get(list[best].c.id), mips: true } };
  }, (i, p) => {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    p.levels.forEach((px, k) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, k, 0, 0, i, Math.max(1, TW >> k), Math.max(1, TH >> k), 1, gl.RGBA, gl.UNSIGNED_BYTE, px));
    printed.add(i);
  });
  // 清楚的大图只备三张：正前方那张、拿在手里的、刚放回去的。印好之前先用小的顶着
  type Big = { t: WebGLTexture; i: number; at: number; fine: boolean; p: Print | null };
  const big: Big[] = [0, 1, 2].map(() => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return { t, i: -1, at: 0, fine: false, p: null }; });
  const making = new Set<string>(), dud = new Set<number>();
  /** fine：手机里有原图，就用原图印（拿在手里的那张才舍得） */
  const order = (i: number, fine: boolean) => {
    const key = i + (fine ? 'f' : ''), cover = coverOf(i), was = markOf(list[i].c.id);
    if (making.has(key)) return;
    making.add(key);
    void (async () => {
      const pic = fine && cover ? await localBlob(a.ownerId, cover) : pics.get(list[i].c.id);
      const p = fine && !pic ? null : await press({ kind: 'face', w: BIG[0], h: BIG[1], o: cardOf(list[i]), pic }).catch(() => null);
      making.delete(key);
      if (gone || markOf(list[i].c.id) !== was) return;
      const old = big.find((x) => x.i === i);
      if (!p) { if (old) old.fine = true; else dud.add(i); return; }
      if (old?.fine && !fine) return;
      const b = old || big.filter((x) => x.i < 0 || !fly.some((f) => f.i === x.i)).sort((x, y2) => x.at - y2.at)[0] || big[0];
      putPrint(gl, b.t, p);
      b.i = i; b.at = st.frames; b.fine = fine; b.p = p;
    })();
  };
  const sharp = (i: number): Big | null => {
    const b = big.find((x) => x.i === i);
    if (!b) { if (!due(i) && !dud.has(i)) order(i, false); return null; }
    b.at = st.frames;
    if (i === on && !b.fine) order(i, true);
    return b;
  };
  let gone = false;
  /** 每张卡现在画的是哪张图、怎么取景 */
  const drawn = new Map<number, string>();
  /** 手里这张卡面上的图：放招时特效要站到人身后去，得知道人在图里的哪儿 */
  let art: HTMLImageElement | null = null, artId = '';
  const artOf = (i: number) => {
    const id = list[i].c.id, src = pics.get(id);
    if (src && artId !== id + src) { artId = id + src; art = new Image(); art.src = src; }
    if (!src || !palm || !art?.complete || !art.naturalWidth) return null;
    const f = place(idx.frame.get(id), W / H), h = (palm.w * H) / W, k = Math.max(palm.w / art.naturalWidth, h / art.naturalHeight) * f.z, w1 = art.naturalWidth * k, h1 = art.naturalHeight * k;
    return { img: art, at: [palm.x - palm.w / 2 + (palm.w - w1) * f.x, palm.y - h / 2 + (h - h1) * f.y, w1, h1] as [number, number, number, number] };
  };
  const markOf = (id: string) => idx.cover.get(id) + JSON.stringify(idx.frame.get(id) || 0);
  const watch = (which: number[]) => {
    const byCover = new Map<string, number[]>(); // 联动卡和本尊会用同一张图：一张图可能要发给好几个人
    for (const i of which) { const c = coverOf(i); if (c) (byCover.get(c) || byCover.set(c, []).get(c)!).push(i); }
    for (const i of which) { const was = drawn.get(i); drawn.set(i, markOf(list[i].c.id)); if (was) { pics.delete(list[i].c.id); todo.add(i); for (const b of big) if (b.i === i) b.i = -1; } }
    return watchCovers(a.ownerId, [...byCover.keys()], (image, src) => {
      for (const i of byCover.get(image)!) {
        if (gone || coverOf(i) !== image) continue;
        pics.set(list[i].c.id, src); todo.add(i);
        for (const b of big) if (b.i === i) b.i = -1;
      }
    });
  };
  const stops = [() => deck.drop()];
  // 在这儿把卡拿起来换了封面：塔上那张跟着换
  stops.push(useMi.subscribe((s, was) => { if (s.photoRev !== was.photoRev) stops.push(watch(list.map((_, i) => i).filter((i) => drawn.get(i) !== markOf(list[i].c.id)))); }));

  /* ---------- 卡片 ---------- */
  const inst = new Float32Array(n * 8);
  list.forEach((x, i) => inst.set([...x.pos, x.g, i, x.hue / 360, i * 0.37, 0], i * 8)); // 最后一格：和拿起来的那位有没有关系
  const cards = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }, { data: inst, layout: [[1, 4], [2, 4]], inst: true, dynamic: true }]);
  // 塔外面慢慢飘着的卡，只看得见卡背
  const r0 = rng(91), stray = new Float32Array(26 * 8);
  for (let i = 0; i < 26; i++) stray.set([r0() * 6.283, (r0() - 0.5) * 15, 4.6 + r0() * 4.6, r0(), r0(), 0, 0, 0], i * 8);
  const strays = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }, { data: stray, layout: [[1, 4], [2, 4]], inst: true }]);
  const cardP = makeProg(gl, SHARED + `layout(location=0) in vec2 a;layout(location=1) in vec4 p;layout(location=2) in vec4 q;uniform mat4 uV,uP,uM;uniform float uHide,uHide2,uSpeed;uniform int uMode;out vec3 t;out vec3 w;out vec3 n;out vec3 b;flat out float h;flat out float e;flat out float kin;
void main(){vec3 v;kin=q.w;h=q.y;e=0.;t=vec3(a.x*.5+.5,.5-a.y*.5,q.x);
if(uMode==1){v=(uM*vec4(a,0.,1.)).xyz;n=normalize(uM[2].xyz);b=normalize(uM[0].xyz);e=1.;}
else if(uMode==2){float g=p.x+uTime*.05*(.5+q.x),y=mod(p.y+uTime*.09*(.4+p.w)-uY+7.5,15.)-7.5+uY,s=uTime*(.25+p.w*.4)+q.x*9.;vec3 c=vec3(sin(g)*p.z,y,cos(g)*p.z),r=vec3(cos(s),.25*sin(s*.7),sin(s)),u=normalize(vec3(.3*sin(s*.6+2.),1.,.2));r=normalize(r-u*dot(r,u));v=c+(r*a.x*CW+u*a.y*CH)*.62*smoothstep(3.6,6.4,length(c-uE));n=cross(r,u);b=r;t.z=-1.;e=smoothstep(7.5,5.,abs(y-uY));}
else{float g=p.w;e=near1(g,p.y);float o1=born(p.y),k=q.x==uHide||q.x==uHide2?0.:o1;float back=1.-k;back=back*back*(1.+1.6*k);float tw=g+uSpeed*.05*(1.-e)+back*1.9;vec3 o0=vec3(sin(g),0.,cos(g)),r=vec3(cos(tw),0.,-sin(tw)),o=vec3(sin(tw),0.,cos(tw)),u=normalize(vec3(-o.x*.05,1.,-o.z*.05));float s=1.+.15*e+.05*kin;
vec3 c=o0*(R+.3*e+back*3.4+abs(uSpeed)*.012)+vec3(0.,p.y+(s-1.)*CH+sin(uTime*.9+q.z*3.)*.012*(1.-e)+back*1.1,0.);v=c+(r*a.x*CW+u*a.y*CH)*s*(k>0.?mix(.5,1.,k):0.);n=o;b=r;}
w=v;gl_Position=uP*uV*vec4(v,1.);}`,
  'precision highp sampler2DArray;' + SHARED + `in vec3 t;in vec3 w;in vec3 n;in vec3 b;flat in float h;flat in float e;flat in float kin;uniform sampler2DArray uT;uniform sampler2D uBig;uniform float uBigId,uA,uDim,uFoil;uniform int uMode;out vec4 o;
vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
float ln(float d,float w0){float f=fwidth(d);return smoothstep(w0+f,max(0.,w0-f*.5),abs(d));}
void main(){vec2 S=vec2(CW,CH),q=abs(t.xy-.5)*S*2.-S+.05;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05,aa=fwidth(d),cov=smoothstep(aa,-aa,d);if(cov<=0.)discard;
vec3 v=normalize(uE-w),nn=normalize(n),gold=vec3(1.,.79,.45);bool f=gl_FrontFacing&&uMode!=2;if(!gl_FrontFacing)nn=-nn;float k=dot(nn,v);vec3 c;
// 金边：迎着光的那一段亮，转的时候高光沿着边走
float rim=smoothstep(.019,.007,-d),sw=dot(b,v)*2.4+t.y*.9+t.x*.5;float gl1=pow(.5+.5*cos(sw*6.2831),10.);
if(f){vec4 x=uBigId>=0.&&t.z==uBigId?texture(uBig,t.xy,-.5):texture(uT,t,-.35);c=x.rgb;
 float bd=t.x*1.25+t.y*.8+k*1.6+dot(b,v)*1.5;vec3 r=.5+.5*cos(6.2831*(bd+vec3(0.,.33,.67)));float s=pow(max(0.,1.-abs(fract(bd*.5)-.5)*3.6),2.2);c+=(r*.75+.25)*s*(.1+.12*e+uFoil)*(.35+c*.6);
 float lit=.34+.52*smoothstep(.05,.92,k)+.14*e;c*=lit;c+=gold*rim*(.12+gl1*(1.+.7*e));
 float gl2=exp(-pow((t.x+t.y*.45-fract(uTime*.16+h)*3.2+.5)*7.,2.));c+=vec3(1.,.96,.9)*gl2*.13*e;}
else{vec2 g=(t.xy-.5)*S*2.;float a=atan(g.y,g.x),l=length(g);float m=ln(l-.3,.006)+ln(l-.27,.003)+ln(l-.1,.004);for(int i=0;i<4;i++){float an=float(i)*.7853982;m+=ln(dot(g,vec2(cos(an),sin(an))),.003)*step(.1,l)*step(l,.27)*.7;}float ap=.27*cos(3.14159*3./8.);for(int i=0;i<8;i++){float an=float(i)*.7853982+.3927;m+=ln(dot(g,vec2(cos(an),sin(an)))-ap,.003)*step(l,.27)*.45;}
 m+=ln(max(abs(g.x)-S.x+.09,abs(g.y)-S.y+.09),.004);m+=ln(abs(g.x)+abs(abs(g.y)-S.y+.16)-.05,.004);
 c=mix(vec3(.035,.026,.07),uC*.22,.4+.4*t.y)+gold*m*(.3+.5*gl1)+gold*rim*(.16+gl1*.6);c*=.45+.6*k;
 // 背着光的卡，被塔里的灯从背后照亮一圈
 if(uMode==0)c+=uC*.2*exp(d*9.);}
if(kin>0.)c+=mix(gold,uC,.35)*kin*(.55*exp(d*26.)+.07)*(.8+.2*sin(uTime*3.+h*20.));
float dim=mix(1.,uDim,uMode==1?0.:1.-kin*.85);c=far1(c*dim,w);if(uMode==2)c=mix(uFog*1.5+uC*.1,c*1.5,.55*e);o=uMode==1?vec4(c,1.)*cov*uA*uFade:vec4(c*uFade,cov);}`);

  /* ---------- 台阶：一级一块，黑曜石台面、金镶边 ---------- */
  const sv: number[] = [], SEG = 5;
  {
    const v = (s: number, r: number, h: number, nr: number, ny: number, ns: number) => sv.push(s, r, h, nr, ny, ns);
    const quad4 = (a1: number[], b1: number[], c1: number[], d1: number[], N: [number, number, number]) => { for (const p of [a1, b1, c1, c1, b1, d1]) v(p[0], p[1], p[2], ...N); };
    for (let i = 0; i < SEG; i++) {
      const s0 = i / SEG - 0.5, s1 = (i + 1) / SEG - 0.5;
      quad4([s0, 1, 1], [s1, 1, 1], [s0, 0, 1], [s1, 0, 1], [0, 1, 0]);
      quad4([s0, 1, 0], [s1, 1, 0], [s0, 0, 0], [s1, 0, 0], [0, -1, 0]);
      quad4([s0, 1, 0], [s1, 1, 0], [s0, 1, 1], [s1, 1, 1], [1, 0, 0]);
    }
    for (const s of [-0.5, 0.5]) quad4([s, 1, 0], [s, 0, 0], [s, 1, 1], [s, 0, 1], [0, 0, s * 2]);
  }
  const first = -TURN, steps = Math.max(1, k + TURN - first), si = new Float32Array(steps * 3), at = new Map(list.map((x, i) => [Math.round(-x.y / RISE), i]));
  for (let i = 0; i < steps; i++) si.set([first + i, at.get(first + i) ?? -1, 0], i * 3);
  const stairs = makeMesh(gl, [{ data: new Float32Array(sv), layout: [[0, 3], [1, 3]] }, { data: si, layout: [[2, 3]], inst: true }]);
  const stairP = makeProg(gl, SHARED + `layout(location=0) in vec3 a;layout(location=1) in vec3 m;layout(location=2) in vec3 q;uniform mat4 uV,uP;out vec3 w;out vec3 n;out vec3 s;flat out vec4 k;
void main(){float g0=q.x*STEP,y0=-q.x*RISE,b=born(y0);b=1.-pow(1.-b,3.);float g=g0+a.x*STEP*.93,r=mix(CORE+.03,2.72,a.y*b),y=y0-CH-.095+a.z*.065;vec3 o=vec3(sin(g),0.,cos(g)),x=vec3(cos(g),0.,-sin(g));w=o*r+vec3(0.,y,0.);n=o*m.x+vec3(0.,m.y,0.)+x*m.z;s=vec3(a.x,r,a.z);k=vec4(g0,y0,q.y,b);gl_Position=uP*uV*vec4(w,1.);}`,
  'precision highp sampler2DArray;' + SHARED + `in vec3 w;in vec3 n;in vec3 s;flat in vec4 k;uniform sampler2DArray uT;uniform float uHide,uDim;out vec4 o;
float ln(float d,float w0){float f=fwidth(d);return smoothstep(w0+f,max(0.,w0-f*.5),abs(d))*clamp(w0*2./f,.3,1.);}
void main(){if(k.w<.02)discard;vec3 v=normalize(uE-w),nn=normalize(n),gold=vec3(1.,.79,.45);float r=s.y,e=near1(k.x,k.y);vec3 lamp=uC*exp(-(r-CORE)*2.1),c=vec3(.02,.016,.036)+uC*.012;
float arc=s.x*STEP*r,half1=.5*STEP*.93*r,side=half1-abs(arc);float walk=pow(fract((k.x/STEP+s.x)/18.-uTime*.09),9.);
if(n.y>.5){float fr=.24+.76*pow(1.-max(0.,v.y),4.);vec3 ox=vec3(sin(k.x),0.,cos(k.x)),x=vec3(cos(k.x),0.,-sin(k.x)),d=reflect(-v,vec3(0.,1.,0.));float z=1.+.15*e;vec3 cp=ox*(R+.3*e)+vec3(0.,k.y+(z-1.)*CH,0.);float t=dot(cp-w,ox)/dot(d,ox);
 // 台面照出卡的倒影：越往上越淡
 if(t>0.&&k.z>=0.&&k.z!=uHide){vec3 q=w+d*t-cp;vec2 h=vec2(dot(q,x)/(CW*z),q.y/(CH*z));if(abs(h.x)<1.&&h.y>-1.1&&h.y<1.)c+=textureLod(uT,vec3(h*vec2(.5,-.5)+.5,k.z),1.2).rgb*fr*smoothstep(1.,-.9,h.y)*.95*k.w;}
 c+=lamp*(.16+.5*fr);
 float m=ln(r-2.62,.007)+ln(r-2.56,.003)*.8+ln(side-.05,.005)*step(r,2.62)*step(1.27,r)+ln(r-1.27,.005);
 float tk=abs(fract((s.x+.5)*12.)-.5);m+=smoothstep(.4,.47,tk)*step(2.575,r)*step(r,2.612)*.9;
 c+=gold*m*(.16+.5*e+walk*1.6+.35*exp(-(r-CORE)*2.));
 // 卡脚下一小片光
 vec2 f=vec2(arc/.62,(r-R-.3*e)/.3);c+=mix(gold,uC2,.4)*exp(-dot(f,f)*2.2)*(.05+.5*e)*step(0.,k.z);}
else if(n.y<-.5){c+=lamp*.75+uC*.03;float m=ln(r-2.6,.006)+ln(side-.06,.005)+ln(r-1.9,.004)*.6;c+=gold*m*.13+uC*ln(length(vec2(arc,r-2.1))-.18,.005)*.5;}
else{float sp=pow(max(0.,dot(reflect(-v,nn),normalize(vec3(nn.x*.5+.2,.62,nn.z*.5)))),7.),ed=max(smoothstep(.76,.86,s.z),smoothstep(.2,.1,s.z));c=mix(vec3(.05,.036,.06)+uC*.05,gold*(.34+.4*e+sp*1.1),ed);
 vec2 l=vec2((fract((s.x+.5)*6.)-.5)*.2,(s.z-.48)*.065);float dt=length(l);c+=mix(gold,uC2,.25)*(smoothstep(.011,.006,dt)*(1.1+walk*3.+e)+exp(-dt*dt*2600.)*.3)*step(.5,n.x*n.x+n.z*n.z);c+=gold*walk*.9*ed;}
c=far1(c*uDim,w);o=vec4(c*uFade,1.);}`);

  /* ---------- 塔芯：九面彩绘玻璃，尖拱窗，里面的光一直在流 ---------- */
  const cols = 81, tube = new Float32Array((cols + 1) * 2 * 3 * 2);
  { let o = 0; for (let j = 0; j < 3; j++) for (let i = 0; i <= cols; i++) { tube.set([i / cols, j, i / cols, j + 1], o); o += 4; } }
  const core = makeMesh(gl, [{ data: tube, layout: [[0, 2]] }]);
  const coreP = makeProg(gl, SHARED + `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec4 uYs;out vec3 w;out vec3 n;out float roof;void main(){float g=a.x*6.2831853,y=a.y<.5?uYs.x:a.y<1.5?uYs.y:a.y<2.5?uYs.z:uYs.w,r=a.y<1.5?CORE:a.y<2.5?CORE*1.16:.02;roof=a.y<1.5?0.:a.y-1.;w=vec3(sin(g)*r,y,cos(g)*r);n=vec3(sin(g),a.y>1.5?.55:0.,cos(g));gl_Position=uP*uV*vec4(w,1.);}`,
  SHARED + NOISE + `in vec3 w;in vec3 n;in float roof;uniform float uPow,uDim;out vec4 o;
float ln(float d,float w0){float f=fwidth(d);return smoothstep(w0+f,max(0.,w0-f*.5),abs(d))*clamp(w0*2./f,.35,1.);}
void main(){vec3 v=normalize(uE-w),nn=normalize(n),gold=vec3(1.,.79,.45);float a=atan(w.x,w.z),i=floor(a/STEP+.5),u=(a/STEP-i)*STEP*CORE,fc=max(0.,dot(nn,v));vec3 c;
if(roof>.02){float y=fract(w.y*5.);float row=floor(w.y*5.),x=abs(fract(a/STEP*3.+row*.5)-.5);c=vec3(.05,.035,.09)+uC*.06;c+=gold*(ln(y-x*x*2.2-.12,.05)*.24)*fc;c+=gold*ln(abs(u)-.4*clamp(2.2-roof,0.,1.),.012)*(.5+.6*fc);if(roof<1.06)c=gold*(.25+.7*pow(fc,2.));}
else{float V=w.y+i*RISE+CH+.03,q=mod(V,FLOOR),row=floor(V/FLOOR),x=abs(u),hw=.285,v0=.98;float d=q<v0?x-hw:length(vec2(x+hw*.95,q-v0))-hw*1.95;d=max(d,.17-q);
 if(d<0.){vec2 g=vec2(u,q);float f1=(u+q*.62)*6.4,f2=(u-q*.62)*6.4;float ro=length(vec2(u,q-1.1));float lead=max(ln(abs(fract(f1)-.5)-.5,.022),ln(abs(fract(f2)-.5)-.5,.022));float id=h31(vec3(floor(f1),floor(f2),i+row*9.));
  if(ro<.17){float pa=atan(u,q-1.1);lead=max(ln(ro-.165,.008),ln(ro-.06,.006));lead=max(lead,ro>.06?ln(abs(fract(pa/6.2831853*8.)-.5)-.5,.03):0.);id=ro<.06?.93:fract(floor(pa/6.2831853*8.)*.37+.2);}
  lead=max(lead,ln(u,.007)*step(.17,ro));lead=max(lead,ln(d+.035,.006));
  vec3 tint=mix(uC,uC2,smoothstep(.45,.8,id));tint=mix(tint,vec3(1.,.72,.36),smoothstep(.8,.9,id));tint=mix(tint,vec3(1.,.93,.86),smoothstep(.955,.96,id));
  float fl=fbm(vec3(u*2.2,w.y*1.5-uTime*.32,i*3.+uTime*.05),3),lit=(.2+1.25*fl*fl*1.9)*(.72+.5*id)*(1.15-.35*q)*(.45+.55*fc);
  c=tint*lit*uPow*1.25;c+=tint*tint*uPow*1.5*exp(-x*x*26.)*fl;c=mix(c,vec3(.012,.008,.02),lead*.88);}
 else{c=vec3(.03,.022,.05)+uC*.02;c+=gold*(ln(d-.016,.011)*.75+ln(d-.05,.004)*.35)*(.3+.7*fc);float co=smoothstep(.345,.352,x);c=mix(c,gold*(.1+.5*pow(max(0.,1.-abs(x-.375)/.03),1.5))*(.35+.75*fc),co);
  float bd=min(q,FLOOR-q);c+=gold*(ln(bd-.03,.008)+ln(bd-.075,.004)*.7)*.6*(.3+.7*fc);}
}
c=far1(c*uDim,w);o=vec4(c*uFade,1.);}`);

  /* ---------- 塔尖的水晶 ---------- */
  const gem: number[] = [];
  for (let i = 0; i < 6; i++) { const a1 = (i / 6) * Math.PI * 2, a2 = ((i + 1) / 6) * Math.PI * 2, P = [Math.sin(a1), 0, Math.cos(a1)], Q = [Math.sin(a2), 0, Math.cos(a2)], m = [Math.sin((a1 + a2) / 2), Math.cos((a1 + a2) / 2)]; for (const s of [1, -1]) { const N = norm([m[0], s * 0.42, m[1]] as V3); for (const p of [P, Q, [0, s * (s > 0 ? 2.1 : 2.8), 0]]) gem.push(p[0], p[1], p[2], ...N); } }
  const gemM = makeMesh(gl, [{ data: new Float32Array(gem), layout: [[0, 3], [1, 3]] }]);
  const gemP = makeProg(gl, `layout(location=0) in vec3 a;layout(location=1) in vec3 m;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR,uSpin;out vec3 n;out vec3 w;out vec3 l;void main(){float c=cos(uSpin),s=sin(uSpin);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);w=uO+r*a*uR;n=r*m;l=a;gl_Position=uP*uV*vec4(w,1.);}`,
    `in vec3 n;in vec3 w;in vec3 l;uniform vec3 uE,uC;uniform float uFade;out vec4 o;void main(){vec3 v=normalize(uE-w),N=normalize(n);if(!gl_FrontFacing)N=-N;float f=pow(1.-abs(dot(N,v)),1.6),s=pow(max(0.,dot(reflect(-v,N),normalize(vec3(-.4,.8,.5)))),18.);vec3 c=mix(uC*.5,vec3(1.,.95,.9),f*.8)*(.7+.5*fract(sin(dot(floor(N*3.),vec3(12.9,78.2,37.7)))*4375.5))+s*2.+uC*exp(-abs(l.y)*1.3)*.8;o=vec4(c*uFade,1.);}`);

  const dust = dotCloud(gl, 420, 37, (r) => ({ p: [(r() - 0.5) * 11, (r() - 0.5) * 13, (r() - 0.5) * 11], s: 0.012 + Math.pow(r(), 6) * 0.05, c: r() > 0.45 ? [1, 0.84, 0.56] : hsl(parts[0]?.hue ?? 268, 0.7, 0.82) }));
  const bokeh = dotCloud(gl, 22, 71, (r) => ({ p: [(r() - 0.5) * 8, (r() - 0.5) * 12, (r() - 0.5) * 8], s: 0.16 + r() * 0.26, c: r() > 0.5 ? [1, 0.78, 0.5] : [0.78, 0.66, 1] }));

  /* ---------- 状态 ---------- */
  const full = () => motionLevel() === 'full';
  let yaw = 0, y = 0, ty: number | null = null, tyaw: number | null = null, vy = 0, vyaw = 0, held = false, zoom = 1, tz = 1;
  let on = -1, front = 0, idle = 0, grow = full() ? 0 : 4, up1 = 0, swing = 0, lift = 0, tx = 0, dragged = 0, rose = 0, dim = 1, power = 1, told = 0, hue = parts[0]?.hue ?? 268;
  /** 手里那张在屏幕上的位置；借出去翻开了没有；往上拎到几成 */
  let palm: { x: number; y: number; w: number; rx: number; ry: number } | null = null, lent = false, going = false, arm = 0, armed = false;
  const setArm = (v: number) => { const was = armed; arm = v; armed = v >= 1; host.arm?.(v); if (armed !== was) { buzz('tick'); if (armed) { ring = 0.35; st.blink(GOLD, 0.35); } } };
  let mover = false, wasYaw = 0, speed = 0, ring = 9;
  /** 抽一张：从哪儿转到哪儿 */
  let roll: { t: number; y0: number; w0: number; y1: number; w1: number; i: number } | null = null;
  /** 正在飞的卡：u 是离开塔多远（0 在塔上，1 在面前） */
  let fly: { i: number; u: number; dir: number }[] = [];
  let kin: number[] = [];
  // 进场：先看见整座塔，镜头绕着推近
  if (full()) { yaw = -2.1; tyaw = 0; ty = 0; zoom = 2.5; }

  const reach = () => { const unit = 0.32 * Math.min(st.w, st.h * 0.62); return st.h / (2 * st.tan * unit) + R; };
  const nearest = () => { let best = -1, m = 1e9; for (let i = 0; i < n; i++) { const g = Math.atan2(Math.sin(list[i].g - yaw), Math.cos(list[i].g - yaw)) / STEP, d = (list[i].y - y) / RISE, q = g * g + (d * d) / 12; if (q < m) { m = q; best = i; } } return best; };
  const angle = (g: number) => g + Math.round((yaw - g) / (Math.PI * 2)) * Math.PI * 2;
  const goTo = (i: number) => { ty = list[i].y; tyaw = angle(list[i].g); vy = vyaw = 0; };
  const mark = () => { for (let i = 0; i < n; i++) inst[i * 8 + 7] = kin.includes(i) ? 1 : 0; cards.set(1, inst); gl.bindBuffer(gl.ARRAY_BUFFER, null); };

  let wow = 0; // 抽中了，等它飞到面前
  // 要等 y 这些都有了才能开始印
  stops.push(watch(list.map((_, i) => i)));
  const close = () => { const at = id ? list.find((x) => x.c.id === id)?.y ?? 0 : 0; return list.map((_, i) => i).sort((p, q) => Math.abs(list[p].y - at) - Math.abs(list[q].y - at)).slice(0, 24); };
  const ring1 = close();
  const scene: Scene = {
    prep() { patience--; deck.turn(9); return ring1.every((i) => printed.has(i)); },
    mood: { c1: hsl(hue, 0.6, 0.36), c2: hsl((hue + 60) % 360, 0.55, 0.26), base: [0.016, 0.012, 0.04], k: 0.85 },
    labels, low: 262,
    draw(t, dt) {
      grow = Math.min(4, grow + dt * 1.05);
      patience--;
      deck.turn(2.5);

      if (pid === 'all') parts.forEach((p, j) => { const a0 = p.k0 - TURN - 0.5, kk = a0 + ((((yaw / STEP - a0) % TURN) + TURN) % TURN); labels[j].pos = [Math.sin(yaw) * R, -kk * RISE + 0.12, Math.cos(yaw) * R]; });
      /* 往哪儿走 */
      if (roll) {
        roll.t += dt / 2.5;
        const q = Math.min(1, roll.t), s = q < 0.35 ? 3.05 * q * q : 1 - Math.pow((1 - q) / 0.65, 2.6) * (1 - 3.05 * 0.35 * 0.35);
        yaw = roll.w0 + (roll.w1 - roll.w0) * s; y = roll.y0 + (roll.y1 - roll.y0) * s;
        if (q >= 1) { const i = roll.i; roll = null; mover = false; ty = tyaw = null; st.blink(hsl(list[i].part.hue, 0.7, 0.75), 0.9); buzz('thud'); host.pick({ table: 'characters', id: list[i].c.id }); wow = 0.55; }
      } else if (n) {
        if (!held) {
          yaw += vyaw * dt; y += vy * dt;
          const f = Math.exp(-dt * 2.1); vyaw *= f; vy *= f;
          // 慢下来了：最近的那张把镜头吸过去，“咔哒”对准
          if (on < 0 && ty === null && Math.abs(vyaw) < 1.5 && Math.abs(vy) < 1.3) { const i = nearest(), k2 = 1 - Math.min(1, Math.abs(vyaw) / 1.5); yaw = ease(yaw, angle(list[i].g), dt, 2.5 + 5 * k2); y = ease(y, list[i].y, dt, 2.5 + 5 * k2); }
          // 没人碰：每隔一会儿自己往下走一张
          if (full() && on < 0 && ty === null && (idle += dt) > 7) { idle = 3.6; mover = false; goTo((front + 1) % n); }
        }
        if (ty !== null) { y = ease(y, ty, dt, 3.6); if (on < 0 && Math.abs(y - ty) < 0.004 && (tyaw === null || Math.abs(yaw - tyaw) < 0.004)) ty = tyaw = null; }
        if (tyaw !== null) yaw = ease(yaw, tyaw, dt, 3.6);
        y = held ? clamp(y, last - 0.7, 0.7) : y > 0 ? ease(y, 0, dt, 9) : y < last ? ease(y, last, dt, 9) : y;
      }
      // 抽中的那张飞到面前时，金粉和本色的火星各炸一把
      if (wow > 0 && (wow -= dt) <= 0 && on >= 0) { const o = add(st.eye, add(mulS(st.F, 2.6), mulS(st.U, 0.3))); st.burst(o, GOLD, 1.5); st.burst(o, hsl(hue, 0.8, 0.7), 1.1); buzz('tick'); }
      zoom = ease(zoom, tz, dt, grow < 2.4 && !mover ? 1.9 : 6);
      speed = ease(speed, clamp((yaw - wasYaw) / dt, -14, 14), dt, 9); wasYaw = yaw;
      const f0 = n ? nearest() : -1;
      if (f0 >= 0 && f0 !== front) { front = f0; if (mover) buzz('tick'); }
      if (n && (front !== told - 1) && st.frames % 4 === 0) { told = front + 1; host.tell({ at: front, total: n }); }
      const busy = on >= 0 ? 1 : 0;
      up1 = ease(up1, busy, dt, 4); dim = ease(dim, on >= 0 ? 0.3 : 1, dt, 4);
      power = ease(power, roll ? 1.9 : 1, dt, 3); ring = ease(ring, busy ? 1.3 : 0, dt, busy ? 2.6 : 8);
      // 灯光换成眼前这一段的颜色
      const want = list[Math.max(0, front)]?.part.hue ?? 268, dh = ((want - hue + 540) % 360) - 180;
      hue = (hue + dh * (1 - Math.exp(-dt * 2.2)) + 360) % 360;
      scene.mood.c1 = hsl(hue, 0.6, 0.36); scene.mood.c2 = hsl((hue + 60) % 360, 0.55, 0.26);
      const C = hsl(hue, 0.78, 0.62), C2 = hsl((hue + 48) % 360, 0.75, 0.66), FOG = mulS(hsl(hue, 0.5, 0.2), 0.42);

      const D = reach() * zoom, side = up1 * 0.5, e0: V3 = [Math.sin(yaw) * D, y + 0.5 + zoom * 0.28 - side * 0.4, Math.cos(yaw) * D];
      st.camera(e0, [0, y - 0.26 * zoom, 0], 0.86);
      const e = st.eye;
      const shared = (p: typeof cardP, dd = dim) => p.use().m4('uV', st.V).m4('uP', st.P).f('uYaw', yaw).f('uY', y).f('uPop', 1 - up1 * 0.8).f('uGrow', grow).f('uTime', t).f('uFar', D).f('uFade', st.fade).v3('uE', e).v3('uC', C).v3('uC2', C2).v3('uFog', FOG).f('uDim', dd);
      const cardU = (mode: number, dd = dim) => shared(cardP, dd).i('uMode', mode).i('uT', 0).i('uBig', 1).f('uA', 1).f('uFoil', 0).f('uBigId', -1).f('uHide', fly[0]?.i ?? -1).f('uHide2', fly[1]?.i ?? -1).f('uSpeed', full() ? speed : 0);
      gl.enable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, big[0].t);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      // 实心的从前往后画：卡片、台阶、塔芯
      gl.disable(gl.BLEND);
      // 卡片。正前方那张停稳了就换成清楚的大图
      const calm = !held && Math.abs(speed) < 0.05 && printed.has(front) && on < 0 && front >= 0, sh = calm ? sharp(front) : null;
      if (sh) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sh.t); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); // 边缘的半透明交给抗锯齿去分，后画的东西才不会在卡边上留黑线
      cardU(2); gl.bindVertexArray(strays.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, strays.count);
      cardU(0).f('uBigId', sh ? front : -1);
      gl.bindVertexArray(cards.vao); if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const s0 = clamp(Math.floor((-y - 8) / RISE) - first, 0, steps - 1), s1 = clamp(Math.ceil((-y + 8) / RISE) - first, 1, steps);
      shared(stairP).i('uT', 0).f('uHide', fly.length ? fly[0].i : -1);
      gl.bindVertexArray(stairs.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, stairs.buf[1]); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 12, s0 * 12);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, stairs.n, s1 - s0);
      // 塔身
      shared(coreP).f('uPow', (0.92 + 0.08 * Math.sin(t * 1.3)) * power * (0.55 + 0.45 * Math.min(1, grow))).v4('uYs', Math.max(ground, y - 9), top, top + 0.09, top + 1.7);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      gl.bindVertexArray(core.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, core.n);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      // 天空、天光、星盘：只补塔没挡住的地方
      st.sky(0.9, true);
      st.shafts(hsl((hue + 20) % 360, 0.55, 0.72), 0.34 * (0.5 + 0.5 * dim) * power, { o: [-0.25, 1.5], spread: 0.95, len: 0.42, turn: yaw * 0.12 });
      st.glow([0, y + 1.2, 0], 6.4, hsl(hue, 0.7, 0.5), 0.24 * dim * power, 1.7);
      // 远处的大星盘
      const X = (q: number, w: number): [V3, V3] => [[Math.cos(q), Math.sin(q) * w, 0], [0, Math.sin(w) * 0.5, 1]];
      for (const [r, q, w, v] of [[7.6, 0.35, 1, 0.02], [8.5, -0.5, 0.8, -0.015], [6.6, 0.12, 1, 0.03]]) { const [p, z] = X(q, w); st.circle([0, y + 0.6, 0], r, p, z, { c: GOLD, a: 0.24 * dim, w: 0.9, tail: 2, head: (t * v + q + 10) % 1 }); st.circle([0, y + 0.6, 0], r * 0.975, p, z, { c: C, a: 0.12 * dim, w: 1.6, dash: 120 }); }
      // 塔尖
      if (y > top - 9) {
        const o: V3 = [0, top + 2.05, 0];
        gl.depthMask(true);
        gemP.use().m4('uV', st.V).m4('uP', st.P).v3('uO', o).f('uR', 0.2).f('uSpin', t * 0.5).v3('uE', e).v3('uC', C2).f('uFade', st.fade);
        gl.bindVertexArray(gemM.vao); gl.drawArrays(gl.TRIANGLES, 0, gemM.n);
        gl.depthMask(false);
        st.glow(o, 1.7, C2, 0.55 * dim, 2.6); st.flare(o, 1.5 + 0.12 * Math.sin(t * 1.6), C2, 0.5 * dim);
        st.sigil(frame4([1.15, 0, 0], [0, 0.18, 1.13], [0, 1, 0], o), GOLD, 0.6 * dim, { spin: t * 0.12, star: 0, hole: 0.6 });
      }
      gl.depthMask(false);
      // 塔底：地上的法阵
      if (y < ground + 9) {
        const g0: V3 = [0, ground, 0];
        st.sigil(frame4([5.2, 0, 0], [0, 0, 5.2], [0, 1, 0], g0), GOLD, 0.8 * dim, { spin: t * 0.05, star: 9, hole: 0.2 });
        st.glow(g0, 5, C, 0.3 * dim, 1.8);
      }
      // 换世界的那一层：一圈光环
      for (const p of parts) { const yy = -p.k0 * RISE + FLOOR * 0.5; if (Math.abs(yy - y) < 7 && pid === 'all') st.sigil(frame4([3.5, 0, 0], [0, 0, 3.5], [0, 1, 0], [0, yy, 0]), mixGold(p.hue), 0.62 * dim, { spin: -t * 0.08, star: 0, hole: 0.68 }); }
      st.dots(dust, { wrap: [11, 13, 11], drift: 0.16, a: 0.9 * (0.4 + 0.6 * dim) });
      gl.disable(gl.DEPTH_TEST);

      /* 和 TA 有关的人：从 TA 空出来的台阶牵出光丝 */
      if (on >= 0 && up1 > 0.05) {
        const p0 = list[on], from: V3 = [p0.pos[0] * 1.1, p0.y, p0.pos[2] * 1.1];
        for (const i of kin) { const q = list[i], m: V3 = mulS(add([from[0], 0, from[2]], [q.pos[0], 0, q.pos[2]]), 0.5), l = Math.hypot(m[0], m[2]) || 1, out = R * 1.9; if (Math.abs(q.y - y) < 7) st.arc(from, [(m[0] / l) * out, (from[1] + q.y) / 2, (m[2] / l) * out], [q.pos[0] * 1.03, q.y, q.pos[2] * 1.03], { c: C2, a: 0.75 * up1, w: 1.3, flow: 2, speed: 0.4, ends: 0.06 }); }
      }
      st.dots(bokeh, { wrap: [8, 12, 8], drift: 0.1, a: 0.05, disc: 1 });

      /* 飞在外面的卡 */
      for (const f of fly) f.u = ease(f.u, f.i === on ? 1 : 0, dt, f.i === on ? 3.8 : 5.4);
      fly = fly.filter((f) => f.i === on || f.u > 0.004);
      if (!held && !going && arm) setArm(arm < 0.03 ? 0 : ease(arm, 0, dt, 9) * 0.999);
      if (!held) { swing = ease(swing, 0, dt, 6); lift = ease(lift, 0, dt, 6); tx = ease(tx, 0, dt, 6); }
      const z = 2.5, asp = st.w / st.h, w = Math.min(0.355 * z * st.tan * asp * 2, 0.31 * z * st.tan * 2 * (W / H)), room = 0.2;
      const seat = add(e, add(mulS(st.F, z), mulS(st.U, z * st.tan * room)));
      if (up1 > 0.01) {
        const B = mulS(st.F, -1), back = add(seat, mulS(st.F, 0.5));
        st.sigil(frame4(mulS(st.R, w * 2.12), mulS(st.U, w * 2.12), B, back), GOLD, 0.5 * up1, { spin: t * 0.1, grow: Math.min(1.2, ring), star: 7 });
        st.glow(back, w * 3.1, C, 0.4 * up1, 2);
        if (arm > 0.02) { st.glow(back, w * 3.6, GOLD, 0.5 * arm * up1, 2.4); st.glow(back, w * 1.9, [1, 0.94, 0.8], (armed ? 0.5 : 0.18) * arm * up1, 1.7); }
      }
      for (const f of [...fly].sort((p, q) => p.u - q.u)) {
        const x = list[f.i], g = x.g, u = f.u * f.u * (3 - 2 * f.u), b = sharp(f.i), mine = f.i === on, o: V3 = [Math.sin(g), 0, Math.cos(g)];
        const from = frame4(mulS([Math.cos(g), 0, -Math.sin(g)], W * 1.15), [0, H * 1.15, 0], o, add(x.pos, add(mulS(o, 0.3), [0, H * 0.15, 0])));
        const sway = full() && mine ? Math.sin(t * 0.8) * 0.13 : 0, ax = sway + (mine ? swing : 0) + st.lean[0] * 0.3 + (1 - u) * Math.PI * 2 * (full() ? f.dir : 0), ay = (mine ? lift * 0.5 : 0) + st.lean[1] * 0.22 + (full() && mine ? Math.sin(t * 0.63 + 1) * 0.05 : 0);
        const B = mulS(st.F, -1), Xr = add(mulS(st.R, Math.cos(ax)), mulS(B, -Math.sin(ax))), Z0 = add(mulS(st.R, Math.sin(ax)), mulS(B, Math.cos(ax))), Yr = add(mulS(st.U, Math.cos(ay)), mulS(Z0, Math.sin(ay))), Zr = add(mulS(Z0, Math.cos(ay)), mulS(st.U, -Math.sin(ay)));
        const to = frame4(mulS(Xr, w), mulS(Yr, (w * H) / W), norm(Zr), add(seat, add(mulS(st.R, mine ? tx : 0), mulS(st.U, (mine ? -lift * 0.42 : 0) * w))));
        const m = mixM(from, to, u), arc = Math.sin(Math.PI * u) * 0.5;
        m[12] += st.R[0] * arc * f.dir * 0.5; m[13] += arc * 0.6; m[14] += st.R[2] * arc * f.dir * 0.5;
        if (mine) { const q = st.project([m[12], m[13], m[14]]), a2 = ((ax / (Math.PI * 2) + 0.5) % 1 + 1) % 1 - 0.5; palm = { x: q.x, y: q.y, w: (Math.hypot(m[0], m[1], m[2]) * 2) / st.perPx(Math.max(0.2, q.z)), rx: (ay * 180) / Math.PI, ry: a2 * 360 }; if (lent) continue; }
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (b || big[0]).t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        cardU(1, 1).m4('uM', m).f('uBigId', b ? f.i : -1).f('uFoil', 0.1 * u).f('uFar', 90);
        gl.bindVertexArray(cards.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cards.buf[1]);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, f.i * 32); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, f.i * 32 + 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      }
      gl.depthMask(true);
      if (Math.abs(speed) > 7) { st.rush = Math.max(st.rush, Math.min(0.35, (Math.abs(speed) - 7) * 0.06)); st.rushC = C2; }
    },
    pan(dx, dy) {
      if (roll) return;
      if (on >= 0) { swing = clamp(swing + dx * 0.007, -1, 1); tx = clamp(tx + dx * 0.0016, -0.4, 0.4); lift = clamp(lift + dy * 0.006, -1, 1); dragged += dx; rose += dy; const k2 = -rose > Math.abs(dragged) * 1.2 ? clamp(-rose / PULL, 0, 1) : 0; if (k2 !== arm) setArm(k2); return; }
      ty = tyaw = null; mover = true; idle = 0;
      // 横着划：沿楼梯走，转多少降多少；竖着划：原地上下楼
      const g = -dx * 0.0066 * zoom; yaw += g; y += (-g / STEP) * RISE + dy * 0.0066 * zoom;
    },
    fling(vx, vy2) {
      if (on >= 0 || roll || motionLevel() === 'off') return;
      vyaw = clamp(-vx * 0.0046, -8, 8); vy = clamp(vy2 * 0.0056, -13, 13) - (vyaw / STEP) * RISE;
      if (Math.abs(vx) > Math.abs(vy2) * 2) vy = (-vyaw / STEP) * RISE; else if (Math.abs(vy2) > Math.abs(vx) * 2) vyaw = 0;
    },
    pinch(f) { tz = clamp(tz / f, 0.72, 2.3); idle = 0; },
    down() { held = true; vy = vyaw = 0; dragged = rose = 0; idle = 0; },
    up(off) {
      held = false; idle = 0;
      if (on < 0 || off) return;
      const id2 = list[on].c.id;
      if (Math.abs(rose) > Math.abs(dragged) * 1.2 && Math.abs(rose) > PULL) { if (rose > 0) host.pick(null); else going = true, host.open({ table: 'characters', id: id2 }); } else if (Math.abs(dragged) > 46) scene.step!(dragged < 0 ? 1 : -1);
    },
    tap(x, y0) {
      if (roll) return;
      if (on >= 0) { const p = st.project(add(st.eye, add(mulS(st.F, 2.5), mulS(st.U, 2.5 * st.tan * 0.2)))), w = 0.36 * st.w; if (Math.abs(x - p.x) < w && Math.abs(y0 - p.y) < w * 1.5) host.open({ table: 'characters', id: list[on].c.id }); else host.pick(null); return; }
      let hit = -1, near = Infinity;
      for (let i = 0; i < n; i++) {
        const q = list[i]; if (Math.cos(q.g - yaw) < 0.12) continue;
        const p = st.project(q.pos), s = 1 / st.perPx(Math.max(0.2, p.z)), f = Math.max(0.3, Math.cos(q.g - yaw)), k2 = i === front ? 1.16 : 1;
        if (p.z > 0.2 && Math.abs(p.x - x) < W * s * f * k2 && Math.abs(p.y - y0) < H * s * k2 && p.z < near) { near = p.z; hit = i; }
      }
      if (hit >= 0) host.pick({ table: 'characters', id: list[hit].c.id });
    },
    held(i) {
      if (on < 0 || list[on].c.id !== i || !palm) return null;
      const x = list[on];
      artOf(on); // 先读好，等会儿放招要用
      return { ...palm, h: (palm.w * H) / W, round: palm.w * 0.05, hue: x.part.hue, depth: st.h / 2 / st.tan, art: () => artOf(on), face: () => { const b = big.find((q) => q.i === on); if (b?.p) return toCanvas(b.p); const [c, g] = board(...BIG); face(g, ...BIG, cardOf(x)); return c; } };
    },
    lend(v) { if (!v) going = false; if (lent && !v) { ring = 0.5; swing = 0.35; if (on >= 0 && full()) st.burst(add(st.eye, add(mulS(st.F, 2.6), mulS(st.U, 2.6 * st.tan * 0.2))), GOLD, 0.8); setArm(0); } lent = v; },
    near(i) { const at = list.findIndex((x) => x.c.id === i); return at < 0 ? null : { prev: list[at - 1]?.c.id, next: list[at + 1]?.c.id, at, total: n }; },
    focus(i, now) {
      const k2 = i ? list.findIndex((x) => x.c.id === i) : -1;
      if (k2 >= 0 && k2 !== on) {
        const dir = on >= 0 && ((k2 - on + n) % n) > n / 2 ? -1 : 1;
        if (now) fly = [];
        const old = fly.find((f) => f.i === k2);
        if (!old) fly.push({ i: k2, u: now ? 1 : 0, dir });
        while (fly.length > 2) fly.splice(fly.findIndex((f) => f.i !== k2 && f.i !== on), 1);
        fly.sort((p) => (p.i === k2 ? -1 : 1));
        goTo(k2); ring = 0; mover = false;
        kin = tiesOf(a, list[k2].c, 12).map((x) => list.findIndex((y2) => y2.c.id === x.who.id)).filter((x) => x >= 0);
        if (now) { y = ty!; yaw = wasYaw = tyaw!; front = k2; hue = list[k2].part.hue; }
        else {
          st.blink(hsl(list[k2].part.hue, 0.6, 0.7), 0.35);
          if (st.frames) st.burst(list[k2].pos, mixGold(list[k2].part.hue), 0.75);
        }
      } else if (k2 < 0) { ty = tyaw = null; kin = []; }
      on = k2; roll = null; idle = 0; mark();
      for (const l of labels) l.hide = on >= 0;
    },
    step(d) { if (n) host.pick({ table: 'characters', id: list[((on < 0 ? front : on + d) + n) % n].c.id }); },
    jump(i) { if (!n || roll) return; if (on >= 0) host.pick(null); mover = true; idle = 0; goTo(clamp(Math.round(i), 0, n - 1)); },
    lucky() {
      if (n < 2 || roll) return;
      if (on >= 0) host.pick(null);
      let i = Math.floor(Math.random() * (n - 1)); if (i >= front) i++;
      if (!full()) { host.pick({ table: 'characters', id: list[i].c.id }); return; }
      const w1 = list[i].g, y1 = list[i].y, turns = Math.ceil((yaw - w1) / (Math.PI * 2)) + 3;
      roll = { t: 0, y0: y, w0: yaw, y1, w1: w1 + turns * Math.PI * 2, i }; mover = true; vy = vyaw = 0; ty = tyaw = null; tz = 1; buzz('tap');
    },
    drop() { gone = true; for (const f of stops) f(); for (const m of [cards, strays, stairs, core, gemM, dust, bokeh]) m.drop(); for (const p of [cardP, stairP, coreP, gemP]) gl.deleteProgram(p.p); gl.deleteTexture(tex); for (const b of big) gl.deleteTexture(b.t); },
    probe: () => ({ kind: 'people', count: n, on: on >= 0 ? list[on].c.id : null, front: list[front]?.c.id, yaw, y, rolling: !!roll, kin: kin.length, flying: fly.length, spots: list.map((x, i) => ({ id: x.c.id, pic: pics.has(x.c.id) && printed.has(i) && !todo.has(i), ...st.project(x.pos), front: Math.cos(x.g - yaw) })) }),
  };
  if (id) scene.focus(id);
  return scene;
}
const mixGold = (h: number): V3 => { const c = hsl(h, 0.7, 0.72); return [(c[0] + GOLD[0] * 1.6) / 2.6, (c[1] + GOLD[1] * 1.6) / 2.6, (c[2] + GOLD[2] * 1.6) / 2.6]; };
