// 一个个真的字符，摆在镜头跟前的坐标里：可以贴着页面排成代码，也可以飞出来
import { brew, stale } from './brew';
import type { Lab } from '../lab';
import type { Scene, V3 } from '../scene';
export type Gl = { /** 镜头跟前的坐标 */ p: V3; z: number; r?: number; /** 第几个字（0–63） */ i: number; k: number; /** 0 本色 1 发白 2 暖色 */ h?: number };
const VS = `layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform vec2 uO,uS;uniform float uR,uCam;out vec2 q;out vec3 v;void main(){vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);q=(vec2(mod(b.y,8.),floor(b.y/8.))+vec2(c.x,1.-c.y)*.92+.04)/8.;vec2 d=(c-.5)*a.w;float s=sin(b.x),t=cos(b.x),w=uCam-a.z;d=vec2(d.x*t-d.y*s,d.x*s+d.y*t);v=vec3(b.z,b.w,w);gl_Position=vec4((uO/uS*2.-1.)*w+(a.xy+d)*uCam*uR/uS*2.,0.,w);if(w<.12)gl_Position=vec4(9.,9.,9.,1.);}`;
const FS = `in vec2 q;in vec3 v;uniform sampler2D uGl;uniform vec3 cA,cW,cH;out vec4 o;void main(){float a=texture(uGl,q,-.4).a,g=texture(uGl,q,2.6).a;vec3 c=v.y>1.?mix(cW,cH,v.y-1.):mix(cA,cW,v.y);float k=v.x*smoothstep(.12,.4,v.z);o=vec4(c*(a*1.25+g*.22)*k,a*min(1.,k)*.75);}`;
stale(() => { vao = undefined as never; });
const PK = brew('code', VS, FS);
let vao: WebGLVertexArrayObject, vb: WebGLBuffer;
export function code(b: Scene, L: Gl[], o: { a?: V3; w?: V3; h?: V3; over?: boolean } = {}) {
  if (!L.length) return; const S = { cam: b.cam, cx: b.cx, cy: b.cy, h: b.h, R: b.R }, D = new Float32Array(L.length * 8), A = o.a || b.A, W = o.w || [1, 1, 1] as V3, H = o.h || [1, 0.72, 0.3] as V3; L.sort((x, y) => x.p[2] - y.p[2]).forEach((g, i) => D.set([g.p[0], g.p[1], g.p[2], g.z, g.r || 0, g.i % 64, g.k, g.h ?? 0], i * 8)); const n = L.length;
  (o.over ? b.over : b.main).push((lab: Lab, k: number, B: any) => { const gl = lab.gl; const P = lab.prog(PK); if (!vao) { vao = gl.createVertexArray()!; vb = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } }
    const p = P.use(); lab.glyphTo(p, 1); p.v2('uO', S.cx * k, (S.h - S.cy) * k).v2('uS', B.w, B.h).f('uR', S.R * k).f('uCam', S.cam).v3('cA', A).v3('cW', W).v3('cH', H); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); });
}
