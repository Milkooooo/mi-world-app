// 彗尾：从头上往后扯的一道光，里头一丝丝的，越往后越散、越冷
import { brew } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
const FULL = `layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const FS = `in vec2 uv;uniform sampler2D uN;uniform vec2 uS;uniform vec4 uA,uB;uniform vec3 cA,cB;uniform float uT,uK,uD;out vec4 o;
float n1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
void main(){vec2 p=uv*uS,a=uA.xy,b=uA.zw,v=b-a;float L=max(length(v),1.);v/=L;vec2 q=p-a;float t=dot(q,v)/L,l=dot(q,vec2(-v.y,v.x));if(t<-.25||t>1.05){o=vec4(0.);return;}
float f=clamp(t,0.,1.),w=mix(uB.x,uB.y,pow(f,.8));float x=l/w;/* 远处的那头挤得密：按真的远近来数丝 */float dp=f*uB.x/max(mix(uB.y,uB.x,f),1e-3);float s1=n1(vec2(x*5.+3.,dp*uD-uT*9.)),s2=n1(vec2(x*17.+9.,dp*uD*.55-uT*13.)),s3=n1(vec2(x*41.,dp*uD*.3-uT*16.));
float body=exp(-x*x*2.2)*(.30+.9*s1*s2),core=exp(-x*x*26.)*(.6+.6*s2)*exp(-f*2.6),st=pow(max(0.,s2*.7+s3*.6-.52),1.6)*exp(-x*x*1.1)*2.4;float head=smoothstep(-.02,.03,t),fd=head*pow(1.-f,1.35);
vec3 c=(mix(cB,cA,exp(-f*3.))*body*1.1+vec3(.95,.98,1.05)*core*2.2+mix(cA,vec3(1.),.4)*st)*fd*uK;o=vec4(c,0.);}`;
const PK = brew('comet', FULL, FS);
/** 头在 p，尾在 q（台上）；w 头上多宽；tw 尾巴散多宽 */
export function comet(b: Scene, p: V3, q: V3, w: number, tw: number, k: number, o: { a?: V3; b?: V3; d?: number } = {}) {
  if (k <= 0.01) return; const e = b.E(p); let f = b.E(q); const lim = b.cam - 0.35; if (f[2] > lim && e[2] < lim) { const u = (lim - e[2]) / (f[2] - e[2]); f = [e[0] + (f[0] - e[0]) * u, e[1] + (f[1] - e[1]) * u, lim]; tw = w + (tw - w) * u; } const at = (v: V3) => { const s = b.cam / Math.max(0.2, b.cam - v[2]); return [v[0] * s, v[1] * s, s]; }, A = at(e), B = at(f), S = { cx: b.cx, cy: b.cy, h: b.h, R: b.R, t: b.t };
  b.main.push((lab: Lab, s: number, H: any) => { const gl = lab.gl, X = lab as any; const P = lab.prog(PK); gl.bindFramebuffer(gl.FRAMEBUFFER, H.fb); gl.viewport(0, 0, H.w, H.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const u = P.use(), z = S.R * s; lab.noiseTo(u); u.v2('uS', H.w, H.h).v4('uA', S.cx * s + A[0] * z, (S.h - S.cy) * s + A[1] * z, S.cx * s + B[0] * z, (S.h - S.cy) * s + B[1] * z).v4('uB', Math.max(1, w * A[2] * z), Math.max(1.5, tw * B[2] * z), 0, 0).v3('cA', o.a || [0.55, 0.74, 1.1]).v3('cB', o.b || [0.16, 0.28, 0.62]).f('uT', S.t % 100).f('uK', k).f('uD', o.d ?? 14); gl.bindVertexArray(X.quad); lab.square(); });
}
