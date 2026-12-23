// 扑克牌：有正反面、有圆角、会弯。一整副牌一次画完，远的先画、近的后画。
import type { V3 } from './scene';

/** 一张牌：在哪儿、怎么转、多大（半高）、弯多少、哪一张（0～11 正面，见 FACES）、浓淡、亮多少 */
export type Leaf = { at: V3; m: Float32Array; size: number; bend?: number; face?: number; k?: number; em?: number; /** 动得快：虚成一道影子 */ blur?: number };
type G = OffscreenCanvasRenderingContext2D;
const CW = 200, CH = 280, COLS = 6;
export const FACES = ['A♠', 'K♥', 'Q♣', 'J♦', '10♠', '9♥', '8♣', '7♦', 'K♠', 'Q♥', 'A♥'] as const;
export const ACE = 0, BACK = 11;
const PIP: Record<string, string> = {
  '♠': 'M0 -1C.36 -.5 .92 -.16 .92 .32C.92 .74 .46 .84 .16 .52L.32 1L-.32 1L-.16 .52C-.46 .84 -.92 .74 -.92 .32C-.92 -.16 -.36 -.5 0 -1Z',
  '♥': 'M0 1C-1.5 -.1 -.86 -1.1 0 -.42C.86 -1.1 1.5 -.1 0 1Z', '♦': 'M0 -1L.72 0L0 1L-.72 0Z',
  '♣': 'M.18 .2L.32 1L-.32 1L-.18 .2C-.5 .74 -1 .5 -.96 .1C-.92 -.24 -.6 -.32 -.36 -.2C-.56 -.6 -.34 -1 0 -1C.34 -1 .56 -.6 .36 -.2C.6 -.32 .92 -.24 .96 .1C1 .5 .5 .74 .18 .2Z',
};
function pip(g: G, s: string, x: number, y: number, r: number, flip = false) { g.save(); g.translate(x, y); g.scale(r, flip ? -r : r); g.fill(new Path2D(PIP[s])); g.restore(); }
const SPOTS: Record<string, [number, number][]> = {
  7: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5]], 8: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5], [0, 0.5]],
  9: [[-1, -1], [1, -1], [-1, -0.34], [1, -0.34], [-1, 0.34], [1, 0.34], [-1, 1], [1, 1], [0, 0]], 10: [[-1, -1], [1, -1], [-1, -0.34], [1, -0.34], [-1, 0.34], [1, 0.34], [-1, 1], [1, 1], [0, -0.67], [0, 0.67]],
};
/** 十一张正面 + 一张牌背，拼成一大张 */
export function drawDeck(): OffscreenCanvas {
  const cv = new OffscreenCanvas(CW * COLS, CH * 2), g = cv.getContext('2d') as G;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    g.save(); g.translate((i % COLS) * CW, Math.floor(i / COLS) * CH);
    g.beginPath(); g.roundRect(3, 3, CW - 6, CH - 6, 16); g.clip();
    const back = i === BACK, l = g.createLinearGradient(0, 0, CW, CH);
    l.addColorStop(0, back ? '#2a1450' : '#fffdf8'); l.addColorStop(1, back ? '#0e0720' : '#e6def0'); g.fillStyle = l; g.fillRect(0, 0, CW, CH);
    if (back) {
      // 牌背：一圈圈交错的弧线
      g.strokeStyle = '#d9b8ff'; g.lineWidth = 2; g.strokeRect(13, 13, CW - 26, CH - 26); g.beginPath(); g.rect(18, 18, CW - 36, CH - 36); g.clip();
      g.globalAlpha = 0.62; g.lineWidth = 1.5;
      for (const [x, y] of [[CW / 2, CH / 2], [18, 18], [CW - 18, 18], [18, CH - 18], [CW - 18, CH - 18]]) for (let r = 12; r < 122; r += 11) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#1b0d38'; g.beginPath(); g.arc(CW / 2, CH / 2, 37, 0, 7); g.fill(); g.strokeStyle = '#f3dcff'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = '#f3dcff'; g.beginPath(); for (let j = 0; j < 16; j++) { const a = (j / 16) * 6.2832 - 1.5708, r = j % 2 ? 9 : j % 4 ? 20 : 30; g.lineTo(CW / 2 + Math.cos(a) * r, CH / 2 + Math.sin(a) * r); } g.fill();
    } else {
      const f = FACES[i], s = f.slice(-1), n = f.slice(0, -1), red = s === '♥' || s === '♦';
      g.fillStyle = red ? '#c4102f' : '#15101f';
      for (const t of [0, 1]) { g.save(); if (t) { g.translate(CW, CH); g.rotate(Math.PI); } g.font = `700 ${n === '10' ? 31 : 36}px Georgia, serif`; g.fillText(n, 27, 33); pip(g, s, 27, 66, 12); g.restore(); }
      if (n === 'A') { pip(g, s, CW / 2, CH / 2, 58); g.fillStyle = red ? '#ffd9df' : '#8d6bd0'; pip(g, s, CW / 2, CH / 2 + 2, 30); g.fillStyle = red ? '#c4102f' : '#15101f'; pip(g, s, CW / 2, CH / 2 + 3, 21); }
      else if (SPOTS[n]) for (const [x, y] of SPOTS[n]) pip(g, s, CW / 2 + x * 36, CH / 2 + y * 78, 17, y > 0.1);
      else {
        g.lineWidth = 2.5; g.strokeStyle = red ? '#c4102f' : '#3a2a63'; g.strokeRect(46, 40, CW - 92, CH - 80);
        g.font = '700 104px Georgia, serif'; g.globalAlpha = 0.95; g.fillText(n, CW / 2, CH / 2 + 5); g.globalAlpha = 1;
        g.fillStyle = '#c79a3e'; g.beginPath(); g.moveTo(66, 92); g.lineTo(62, 62); g.lineTo(82, 78); g.lineTo(100, 54); g.lineTo(118, 78); g.lineTo(138, 62); g.lineTo(134, 92); g.fill(); g.fillStyle = red ? '#c4102f' : '#15101f'; pip(g, s, CW / 2, CH - 72, 16, true);
      }
    }
    g.restore();
  }
  return cv;
}
export const LEAF_N = 20, SEG = 7;
/** 排好先后，摊成一串数 */
export function pack(all: Leaf[]): Float32Array<ArrayBuffer> {
  const L = all.filter((l) => (l.k ?? 1) > 0.01).sort((a, b) => a.at[2] - b.at[2]), d = new Float32Array(L.length * LEAF_N);
  L.forEach((l, i) => d.set([...l.at, l.size, ...l.m, l.bend || 0, l.face ?? 0, l.k ?? 1, l.em || 0, l.blur || 0, 0, 0], i * LEAF_N));
  return d;
}
export const DECK_VS = `layout(location=0) in vec2 a;layout(location=1) in vec4 b;layout(location=2) in vec3 m0;layout(location=3) in vec3 m1;layout(location=4) in vec3 m2;layout(location=5) in vec4 e;layout(location=6) in float bl;uniform vec2 uO,uS;uniform float uR,uCam;out vec2 u;out vec3 N,wp;flat out vec4 v;flat out float vb;
void main(){float w=${(CW / CH).toFixed(4)},y=a.y,k=e.x;vec3 q=vec3(a.x*w,y,0.),n=vec3(0.,0.,1.);if(abs(k)>.01){float t=y*k;q.y=sin(t)/k;q.z=(1.-cos(t))/k;n=vec3(0.,-sin(t),cos(t));}
mat3 M=mat3(m0,m1,m2);vec3 P=M*(q*b.w)+b.xyz;wp=P;N=M*n;u=vec2(a.x*.5+.5,.5-y*.5);v=e;vb=bl;float z=uCam/max(uCam-P.z,.1);gl_Position=vec4((uO+P.xy*z*uR)/uS*2.-1.,0.,1.);}`;
export const DECK_FS = `in vec2 u;in vec3 N,wp;flat in vec4 v;flat in float vb;uniform sampler2D uDk;uniform vec3 cA,cB,cW,uL;uniform float uK,uCam;out vec4 o;
void main(){vec3 V=normalize(vec3(0.,0.,uCam)-wp),n=normalize(N);bool bk=dot(n,V)<0.;if(bk)n=-n;float id=bk?11.:v.y;vec2 q=vec2(bk?1.-u.x:u.x,u.y);vec2 c0=vec2(mod(id,6.),floor(id/6.));vec4 t=textureLod(uDk,(c0+clamp(q,.004,.996))/vec2(6.,2.),vb*4.);if(t.a<.02)discard;
vec3 L=uL-wp;float far=length(L);L/=max(far,.01);float df=max(dot(n,L),0.),sp=pow(max(dot(n,normalize(L+V)),0.),38.),fr=pow(1.-max(dot(n,V),0.),3.),at=1.9/(1.+far*far*.4);
vec2 g=abs(q-.5)*2.;float ed=smoothstep(.93,.995,max(g.x*1.012,g.y));vec3 c=t.rgb*(.07+.62*df*at+v.w*.7)+t.rgb*mix(cA,cW,.3)*.12+cW*sp*at*.55+mix(cA,cW,.4)*(fr*.6+ed*(.4+.9*v.w));
float a=v.z*uK*(1.-vb*.62);o=vec4(c*a,a)*t.a;}`;
