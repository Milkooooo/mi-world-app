// 会做手势的手：每根手指三节，关节位置在这边算好，显卡沿着视线一步步摸过去，摸到的就是皮肤。所以它是立体的，光打在哪儿都对。
// 手自己的坐标：手腕在原点，指尖朝 +y，掌心朝 +z，右手的大拇指在 +x（左手镜像过来）。
import { clamp, type V3 } from './scene';

/** 一根手指：三节各弯多少（弧度，往掌心弯是正的）+ 往旁边张多少 */
export type Bend = [number, number, number, number];
/** 大拇指、食指、中指、无名指、小指 */
export type Pose = [Bend, Bend, Bend, Bend, Bend];
const BASE: V3[] = [[0.3, 0.3, 0.1], [0.27, 0.93, 0], [0.09, 0.98, 0.01], [-0.09, 0.94, 0], [-0.25, 0.84, -0.01]];
const LONG: V3[] = [[0.4, 0.33, 0.25], [0.45, 0.27, 0.2], [0.5, 0.31, 0.21], [0.46, 0.29, 0.2], [0.35, 0.21, 0.18]];
const THICK: [number, number, number, number][] = [[0.15, 0.115, 0.1, 0.078], [0.108, 0.092, 0.08, 0.062], [0.112, 0.095, 0.082, 0.064], [0.106, 0.09, 0.077, 0.06], [0.092, 0.077, 0.066, 0.052]];
export const POSES: Record<string, Pose> = {
  open: [[0.25, 0.1, 0.05, 0.95], [0.08, 0.1, 0.06, 0.22], [0.04, 0.08, 0.05, 0.03], [0.08, 0.12, 0.08, -0.16], [0.14, 0.16, 0.1, -0.38]],
  hold: [[0.75, 0.35, 0.2, 0.5], [0.55, 0.75, 0.4, 0.1], [0.62, 0.8, 0.45, 0.02], [0.68, 0.82, 0.45, -0.06], [0.72, 0.8, 0.45, -0.16]],
  fan: [[0.8, 0.1, -0.1, 0.42], [0.42, 0.5, 0.25, 0.12], [0.5, 0.62, 0.3, 0.02], [0.62, 0.8, 0.4, -0.06], [0.75, 0.9, 0.5, -0.15]],
  /** 食指中指夹一张牌 */
  pinch: [[0.7, 0.7, 0.5, 0.25], [0.12, 0.1, 0.05, 0.05], [0.1, 0.12, 0.06, 0.02], [1.15, 1.5, 0.9, -0.02], [1.2, 1.5, 0.9, -0.08]],
  claw: [[0.5, 0.5, 0.4, 0.95], [0.2, 0.75, 0.55, 0.3], [0.16, 0.8, 0.55, 0.05], [0.2, 0.8, 0.55, -0.2], [0.26, 0.75, 0.55, -0.45]],
  fist: [[1.0, 0.9, 0.5, 0.15], [1.45, 1.6, 1.0, 0.03], [1.45, 1.65, 1.0, 0], [1.45, 1.6, 1.0, -0.03], [1.45, 1.55, 1.0, -0.08]],
};
export const between = (a: Pose, b: Pose, k: number) => a.map((f, i) => f.map((v, j) => v + (b[i][j] - v) * k)) as unknown as Pose;
export type HandOpt = { pose: Pose; at: V3; m: Float32Array; size: number; left?: boolean; /** 只画一部分：rest 手掌和四指，thumb 大拇指。牌夹在中间 */ part?: 'rest' | 'thumb'; k?: number; lit?: V3; /** 指尖冒光 */ tip?: number };

/** 算出二十个关节在台上的位置（xyz + 粗细），前四个是大拇指 */
export function joints(o: HandOpt): Float32Array {
  const d = new Float32Array(96), { m, at, size: S } = o, side = o.left ? -1 : 1;
  const put = (i: number, x: number, y: number, z: number, r: number) => { const X = x * side * S, Y = (y - 0.7) * S, Z = z * S; d.set([at[0] + m[0] * X + m[3] * Y + m[6] * Z, at[1] + m[1] * X + m[4] * Y + m[7] * Z, at[2] + m[2] * X + m[5] * Y + m[8] * Z, r * S], i * 4); };
  for (let f = 0; f < 5; f++) {
    const [b0, b1, b2, sp] = o.pose[f], B = BASE[f]; let [x, y, z] = B, a = 0;
    put(f * 4, x, y, z, THICK[f][0]);
    [b0, b1, b2].forEach((b, i) => {
      a += b;
      const l = LONG[f][i], c = Math.cos(a), s = Math.sin(a);
      // 大拇指是斜着长的：弯的时候往掌心前面横过来
      if (f) { x += Math.sin(sp) * c * l; y += Math.cos(sp) * c * l; z += s * l; } else { const w = sp - a * 0.75; x += Math.sin(w) * 0.86 * l; y += Math.cos(w) * 0.86 * l; z += (0.3 + 0.45 * s) * l; }
      put(f * 4 + i + 1, x, y, z, THICK[f][i + 1]);
    });
  }
  put(20, 0.1, 0.12, 0, 0.17); put(21, -0.1, 0.12, 0, 0.16); put(22, 0, -0.35, -0.03, 0.19); put(23, 0, -1.7, -0.1, 0.26);
  return d;
}
/** 指尖在哪儿（牌要跟着它走） */
export const tipOf = (d: Float32Array, f: number): V3 => [d[f * 16 + 12], d[f * 16 + 13], d[f * 16 + 14]];

export const HAND_VS = `layout(location=0) in vec2 a;uniform vec4 uBox;uniform vec2 uO,uS;uniform float uR;out vec2 p;void main(){p=mix(uBox.xy,uBox.zw,a*.5+.5);gl_Position=vec4((uO+p*uR)/uS*2.-1.,0.,1.);}`;
export const HAND_FS = `in vec2 p;uniform vec4 uJ[24];uniform sampler2D uN;uniform vec3 cA,cB,cW,uL;uniform float uK,uT,uCam,uZ,uTip;uniform int uPart;out vec4 o;
float cone(vec3 q,vec4 a,vec4 b){vec3 d=b.xyz-a.xyz,e=q-a.xyz;float h=clamp(dot(e,d)/max(dot(d,d),1e-5),0.,1.);return length(e-d*h)-mix(a.w,b.w,h);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float finger(vec3 q,int i){float k=.035*uZ;return smin(smin(cone(q,uJ[i],uJ[i+1]),cone(q,uJ[i+1],uJ[i+2]),k),cone(q,uJ[i+2],uJ[i+3]),k);}
float map(vec3 q){
if(uPart==2)return finger(q,0);
float k=.13*uZ,d=smin(cone(q,uJ[20],uJ[4]),cone(q,uJ[20],uJ[8]),k);d=smin(d,smin(cone(q,uJ[21],uJ[12]),cone(q,uJ[21],uJ[16]),k),k);
d=smin(d,cone(q,uJ[20],uJ[0]),k);d=smin(d,smin(cone(q,uJ[21],uJ[22]),cone(q,uJ[20],uJ[22]),k),k);d=smin(d,cone(q,uJ[22],uJ[23]),k);
float f=min(min(finger(q,4),finger(q,8)),min(finger(q,12),finger(q,16)));d=smin(d,f,.06*uZ);
if(uPart==0)d=smin(d,finger(q,0),.1*uZ);return d;}
void main(){vec3 ro=vec3(0.,0.,uCam),rd=normalize(vec3(p,-uCam));float t=max(.05,uCam-2.6*uZ-1.6),d=1.,near=9.;vec3 q=ro;
for(int i=0;i<44;i++){q=ro+rd*t;d=map(q);near=min(near,d);if(d<.004*uZ||t>uCam+5.)break;t+=d*.92;}
if(d>.02*uZ){float g=exp(-max(near,0.)*16./uZ);o=vec4(mix(cA,cW,.3)*g*.1*uK,0.);return;}
vec2 e=vec2(.012*uZ,0.);vec3 N=normalize(vec3(map(q+e.xyy)-map(q-e.xyy),map(q+e.yxy)-map(q-e.yxy),map(q+e.yyx)-map(q-e.yyx))+1e-6);
vec3 L=uL-q;float far=length(L);L/=max(far,.01);vec3 V=-rd,H=normalize(L+V);float df=max(dot(N,L),0.),fr=pow(1.-max(dot(N,V),0.),2.4),sp=pow(max(dot(N,H),0.),26.);
/* 缝里暗一点 */float ao=clamp(map(q+N*.09*uZ)/(.09*uZ),0.,1.)*.6+.4;float at=1.6/(1.+far*far*.55);
float back=max(dot(N,normalize(vec3(-.75,.35,-.5))),0.),back2=max(dot(N,normalize(vec3(.8,.1,-.45))),0.);
float skin=.9+.2*n1(q.xy*34.);vec3 c=(mix(vec3(.10,.085,.11),cA,.1)*(.16+1.5*df*at)+mix(vec3(1.,.82,.72),cW,.4)*df*at*.34)*skin*ao;
c+=mix(cA,cW,.45)*(fr*.5+pow(back,2.)*1.35)*ao+mix(cB,cW,.35)*pow(back2,2.2)*1.0*ao+cW*sp*at*.5;
if(uTip>0.){float g=0.;for(int i=0;i<5;i++)g+=exp(-dot(q-uJ[i*4+3].xyz,q-uJ[i*4+3].xyz)*26./(uZ*uZ));c+=mix(cA,cW,.6)*g*uTip;}
/* 手腕往下化进黑里 */float gone=1.-smoothstep(.15,1.,clamp(dot(q-uJ[22].xyz,uJ[23].xyz-uJ[22].xyz)/max(dot(uJ[23].xyz-uJ[22].xyz,uJ[23].xyz-uJ[22].xyz),1e-4),0.,1.)*1.5);
o=vec4(c*uK*gone,uK*gone);}`;
/** 画多大一块：把关节投到屏幕上框起来 */
export function frame(d: Float32Array, cam: number, part?: string): [number, number, number, number] {
  let a = 9, b = 9, c = -9, e = -9;
  for (let i = 0; i < (part === 'thumb' ? 4 : 24); i++) { const z = cam / Math.max(0.35, cam - d[i * 4 + 2] - d[i * 4 + 3]), r = d[i * 4 + 3] * 1.7 * z, x = d[i * 4] * z, y = d[i * 4 + 1] * z; a = Math.min(a, x - r); b = Math.min(b, y - r); c = Math.max(c, x + r); e = Math.max(e, y + r); }
  return [clamp(a, -9, 9), clamp(b, -9, 9), clamp(c, -9, 9), clamp(e, -9, 9)];
}
