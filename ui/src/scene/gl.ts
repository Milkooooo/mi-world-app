// 纵览模式的画笔：一个很小的 WebGL2 封装，加上几种所有场景都要用的“颜料”（光点、光晕、曲线、贴图方片）。
// 没有引三维库：只要这几样，自己写只有几 KB，还能针对手机省电。
export type V3 = [number, number, number];
export type M4 = Float32Array;

/* ---------- 矩阵和向量 ---------- */
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mulS = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => mulS(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function persp(fov: number, aspect: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = (2 * far * near) / (near - far);
  return m;
}
export function lookAt(eye: V3, at: V3, up: V3 = [0, 1, 0]): M4 {
  const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x), m = new Float32Array(16);
  m.set([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  return m;
}
export function mul4(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
/** 平移 × 绕 Y 转 × 绕 X 转 × 绕 Z 转 × 缩放 */
export function trs(p: V3, ry = 0, rx = 0, rz = 0, s: V3 = [1, 1, 1]): M4 {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), m = new Float32Array(16);
  m.set([
    (cy * cz + sy * sx * sz) * s[0], cx * sz * s[0], (-sy * cz + cy * sx * sz) * s[0], 0,
    (-cy * sz + sy * sx * cz) * s[1], cx * cz * s[1], (sy * sz + cy * sx * cz) * s[1], 0,
    sy * cx * s[2], -sx * s[2], cy * cx * s[2], 0,
    p[0], p[1], p[2], 1]);
  return m;
}

export function hsl(h: number, s: number, l: number): V3 {
  const f = (n: number) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
/** 固定种子的随机数：每次打开，星星、书都在老地方 */
export function rng(seed: number) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const seedOf = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };

/* ---------- 着色器 ---------- */
export type Prog = { use(): Prog; f(n: string, v: number): Prog; v2(n: string, a: number, b: number): Prog; v3(n: string, v: V3): Prog; v4(n: string, a: number, b: number, c: number, d: number): Prog; m4(n: string, m: M4): Prog; i(n: string, v: number): Prog; p: WebGLProgram };
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';

/** 着色器里共用的噪声 */
export const NOISE = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int o){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*vn(p);p=p*2.03+vec3(7.1,3.3,1.7);a*=.5;}return v;}
`;

export function makeProg(gl: WebGL2RenderingContext, vs: string, fs: string): Prog {
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, HEAD + src); gl.compileShader(s); return s; };
  const p = gl.createProgram()!, a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('着色器没编译成：' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + (gl.getProgramInfoLog(p) || ''));
  const at = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => { let l = at.get(n); if (l === undefined) at.set(n, (l = gl.getUniformLocation(p, n))); return l; };
  const me: Prog = {
    p, use() { gl.useProgram(p); return me; },
    f(n, v) { gl.uniform1f(u(n), v); return me; }, i(n, v) { gl.uniform1i(u(n), v); return me; },
    v2(n, a, b) { gl.uniform2f(u(n), a, b); return me; }, v3(n, v) { gl.uniform3f(u(n), v[0], v[1], v[2]); return me; }, v4(n, a, b, c, d) { gl.uniform4f(u(n), a, b, c, d); return me; },
    m4(n, m) { gl.uniformMatrix4fv(u(n), false, m); return me; },
  };
  return me;
}

/** 顶点数据：layout 里每项是 [位置编号, 几个数, 每个实例走一步吗] */
export type Mesh = { vao: WebGLVertexArrayObject; n: number; count: number; buf: WebGLBuffer[]; set(i: number, data: Float32Array): void; drop(): void };
export function makeMesh(gl: WebGL2RenderingContext, parts: { data: Float32Array; layout: [number, number][]; inst?: boolean; dynamic?: boolean }[]): Mesh {
  const vao = gl.createVertexArray()!, buf: WebGLBuffer[] = [];
  gl.bindVertexArray(vao);
  let n = 0, count = 0;
  for (const p of parts) {
    const b = gl.createBuffer()!, stride = p.layout.reduce((s, [, k]) => s + k, 0);
    buf.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, p.data, p.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let off = 0;
    for (const [loc, size] of p.layout) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
      if (p.inst) gl.vertexAttribDivisor(loc, 1);
      off += size;
    }
    if (p.inst) count = p.data.length / stride; else n = p.data.length / stride;
  }
  gl.bindVertexArray(null);
  return { vao, n, count, buf, set(i, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf[i]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }, drop() { gl.deleteVertexArray(vao); buf.forEach((b) => gl.deleteBuffer(b)); } };
}

/** 画布 → 贴图 */
export function makeTex(gl: WebGL2RenderingContext, src: TexImageSource, opt: { mip?: boolean; repeat?: boolean } = {}): WebGLTexture {
  const t = gl.createTexture()!;
  putTex(gl, t, src, opt);
  return t;
}
export function putTex(gl: WebGL2RenderingContext, t: WebGLTexture, src: TexImageSource, { mip = false, repeat = false } = {}) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mip) {
    gl.generateMipmap(gl.TEXTURE_2D);
    const x = gl.getExtension('EXT_texture_filter_anisotropic');
    if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
}

export const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/* ---------- 共用的几种颜料 ---------- */
/** 混色一律用“预乘”：颜色里透明度写 0 就是纯发光，写 1 就是盖住后面 */
export function makeInks(gl: WebGL2RenderingContext) {
  const quad = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }]);
  const ts = new Float32Array(130 * 2);
  for (let i = 0; i < 65; i++) ts.set([i / 64, -1, i / 64, 1], i * 4);
  const strip = makeMesh(gl, [{ data: ts, layout: [[0, 2]] }]);

  // 朝着镜头的光晕
  const glow = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR;out vec2 p;void main(){p=a;vec4 v=uV*vec4(uO,1.);v.xy+=a*uR;gl_Position=uP*v;}`,
    `in vec2 p;uniform vec3 uC;uniform float uA,uK;out vec4 o;void main(){float r=length(p);if(r>1.)discard;float g=pow(1.-r,uK);o=vec4(uC*g*uA,0.);}`);
  // 曲线：圆、贝塞尔、螺旋，屏幕上固定粗细
  const curve = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec2 uS;uniform float uW,uR,uT0,uT1;uniform int uM;uniform vec3 uO,uX,uY,uB,uD;out float t;out float e;
vec3 at(float k){if(uM==0){float g=k*6.2831853;return uO+uX*cos(g)*uR+uY*sin(g)*uR;}
 if(uM==1){float q=1.-k;return uO*q*q+uB*2.*q*k+uD*k*k;}
 float s=mix(uT0,uT1,k),g=s*uB.x+uB.y;return uO+uX*cos(g)*uR+uY*sin(g)*uR+uD*s*uB.z;}
void main(){t=a.x;e=a.y;vec4 p=uP*uV*vec4(at(a.x),1.),q=uP*uV*vec4(at(a.x+.006),1.);vec2 d=(q.xy/max(q.w,.01)-p.xy/max(p.w,.01))*uS;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);p.xy+=vec2(-d.y,d.x)*a.y*uW/uS*p.w*2.;gl_Position=p;}`,
    `in float t;in float e;uniform vec3 uC;uniform float uA,uDash,uHead,uTail,uFlow,uTime,uEnds;out vec4 o;void main(){float a=1.-abs(e);a=smoothstep(0.,.7,a);
if(uDash>0.){float d=abs(fract(t*uDash)-.5)*2.;a*=smoothstep(.72,.5,d);}
if(uTail>0.){float d=fract(uHead-t);a*=.22+.95*pow(1.-d,uTail);}
if(uFlow>0.){float d=fract(t*uFlow-uTime);a*=.45+1.5*pow(d,6.);}
if(uEnds>0.)a*=smoothstep(0.,uEnds,t)*smoothstep(1.,1.-uEnds,t);
o=vec4(uC*a*uA,0.);}`);
  // 光点（星星、尘埃）
  const dots = makeProg(gl, `layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 uV,uP;uniform float uPx,uTime,uA,uDrift;uniform vec3 uO,uWrap;out vec4 c;
void main(){vec3 p=a.xyz;if(uWrap.x>0.){p+=vec3(sin(b.w*40.+uTime*.3),uTime*uDrift*(.4+b.w),cos(b.w*23.+uTime*.21))*vec3(.12,1.,.12);p=mod(p-uO+uWrap*.5,uWrap)-uWrap*.5+uO;}
vec4 v=uV*vec4(p,1.);gl_Position=uP*v;float tw=.62+.38*sin(uTime*(.6+b.w*2.4)+b.w*60.);gl_PointSize=max(1.,a.w*uPx/max(-v.z,.1));c=vec4(b.rgb,tw*uA*smoothstep(.15,.9,-v.z));}`,
    `in vec4 c;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-r);g=g*g*(1.+g*2.);o=vec4(c.rgb*c.a*g,0.);}`);
  // 天空：一张事先画好的星云（两层浓淡），按看的方向取，转镜头时跟着转
  const sky = makeProg(gl, `layout(location=0) in vec2 a;out vec2 p;void main(){p=a;gl_Position=vec4(a,.9999,1.);}`,
    `in vec2 p;uniform sampler2D uN;uniform vec3 uR,uU,uF,uC1,uC2,uBase;uniform float uAsp,uTan,uK,uFade;out vec4 o;void main(){vec3 d=normalize(uF+uR*p.x*uAsp*uTan+uU*p.y*uTan);float az=atan(d.x,-d.z)/6.2831853+.5,el=d.y*.5+.5;vec4 n=texture(uN,vec2(az,el));
vec3 c=uBase*(1.1-.35*abs(p.y))+uC1*n.r*n.r*uK+uC2*n.g*n.g*uK;o=vec4(c*uFade,1.);}`);
  // 跃迁：满屏的光丝往外拉
  const N = 420, W = new Float32Array(N * 3), r = rng(77);
  for (let i = 0; i < N; i++) W.set([r() * Math.PI * 2, 0.12 + r() * 1.5, r()], i * 3);
  const rays = makeMesh(gl, [{ data: new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), layout: [[0, 2]] }, { data: W, layout: [[1, 3]], inst: true }]);
  const warp = makeProg(gl, `layout(location=0) in vec2 a;layout(location=1) in vec3 s;uniform float uW,uTime,uAsp;uniform vec2 uPx;out float t;out float q;void main(){float z=fract(s.z-uTime);float near=mix(1.,.02,z),far=near+.02+uW*.5*z;float k=mix(near,far,a.x);vec2 d=vec2(cos(s.x),sin(s.x));vec2 p=d*s.y/(k*1.6+.06)*.32;p+=vec2(-d.y,d.x)*a.y*uPx.y*(1.2+z*2.2);p.x/=uAsp;t=1.-a.x;q=z*uW;gl_Position=vec4(p,0.,1.);}`,
    `in float t;in float q;uniform vec3 uC;out vec4 o;void main(){o=vec4(mix(uC,vec3(1.),t)*t*t*q*.9,0.);}`);
  return { quad, strip, glow, curve, dots, sky, warp, rays };
}
export type Inks = ReturnType<typeof makeInks>;

/** 星云图：R、G 两层互不相干的云，左右接得上 */
export function nebulaTex(gl: WebGL2RenderingContext): WebGLTexture {
  const W = 256, H = 128, p = makeProg(gl, `layout(location=0) in vec2 a;out vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}`,
    NOISE + `in vec2 p;out vec4 o;float cloud(vec3 q){float w=fbm(q*1.3,4)*2.2;return smoothstep(.36,.86,fbm(q*1.6+w,5));}void main(){float g=p.x*6.2831853,y=p.y*2.-1.,r=sqrt(max(.02,1.-y*y));vec3 q=vec3(cos(g)*r,y,sin(g)*r)*1.35;float a=cloud(q+3.1),b=cloud(q*1.15+17.7);o=vec4(a,b*(1.-a*.5),0.,1.);}`);
  const t = gl.createTexture()!, fb = gl.createFramebuffer()!, q = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }]);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  p.use(); gl.bindVertexArray(q.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fb); gl.deleteProgram(p.p); q.drop();
  return t;
}

/** 一把撒开的光点：x y z 大小 + 颜色 随机数 */
export function dotCloud(gl: WebGL2RenderingContext, n: number, seed: number, place: (r: () => number, i: number) => { p: V3; s: number; c: V3 }): Mesh {
  const r = rng(seed), d = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) { const x = place(r, i); d.set([...x.p, x.s, ...x.c, r()], i * 8); }
  return makeMesh(gl, [{ data: d, layout: [[0, 4], [1, 4]] }]);
}

/** 贴图方片：用一个 4×4 矩阵摆到任何地方；圆角、描边、扫光都在着色器里 */
export function makeCard(gl: WebGL2RenderingContext) {
  const mesh = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }]);
  const p = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP,uM;out vec2 t;out vec3 w;out vec3 n;void main(){t=a*.5+.5;vec4 q=uM*vec4(a,0.,1.);w=q.xyz;n=normalize((uM*vec4(0.,0.,1.,0.)).xyz);gl_Position=uP*uV*q;}`,
    `in vec2 t;in vec3 w;in vec3 n;uniform sampler2D uT;uniform vec3 uC,uE;uniform vec2 uS;uniform float uA,uRad,uEdge,uFoil,uTime,uLit;out vec4 o;
void main(){vec2 q=abs(t-.5)*uS*2.-uS+uRad;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uRad;float aa=fwidth(d)*1.2;float cov=smoothstep(aa,-aa,d);if(cov<=0.)discard;
bool f=gl_FrontFacing;vec4 c=f?texture(uT,vec2(t.x,1.-t.y),-.75):vec4(uC*.16+.02,1.);
if(!f){vec2 g=t*uS*7.;float l=smoothstep(.09,.02,abs(fract(g.x+g.y)-.5))+smoothstep(.09,.02,abs(fract(g.x-g.y)-.5));c.rgb+=uC*l*.12;}
c.rgb*=uLit;vec3 v=normalize(uE-w);float k=abs(dot(normalize(n),v));
if(uFoil>0.&&f){float b=t.x*1.3+t.y*.9+k*3.1+uTime*.05;vec3 r=.5+.5*cos(6.2831*(b+vec3(0.,.33,.67)));float s=pow(max(0.,1.-abs(fract(b*.5)-.5)*3.2),2.);c.rgb+=r*s*uFoil*.34*c.a;}
float e=smoothstep(uEdge*2.,0.,abs(d+uEdge));c.rgb=mix(c.rgb,uC,e*.85*step(.0001,uEdge));o=c*cov*uA;}`);
  return {
    draw(V: M4, P: M4, eye: V3, m: M4, tex: WebGLTexture, o: { size: [number, number]; c: V3; a?: number; rad?: number; edge?: number; foil?: number; time?: number; lit?: number }) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      p.use().m4('uV', V).m4('uP', P).m4('uM', m).i('uT', 0).v3('uC', o.c).v3('uE', eye).v2('uS', o.size[0], o.size[1]).f('uA', o.a ?? 1).f('uRad', o.rad ?? 0.05).f('uEdge', o.edge ?? 0.008).f('uFoil', o.foil ?? 0).f('uTime', o.time ?? 0).f('uLit', o.lit ?? 1);
      gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    drop() { mesh.drop(); gl.deleteProgram(p.p); },
  };
}
/** 用三根轴摆一张方片：右、上、朝向各是什么 */
export const frame4 = (x: V3, y: V3, z: V3, o: V3): M4 => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
/** 两个摆法之间过渡（中间不会压扁：三根轴分别插值再拉回原长） */
export function mixM(a: M4, b: M4, t: number): M4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 16; i++) o[i] = a[i] + (b[i] - a[i]) * t;
  for (let c = 0; c < 3; c++) { const j = c * 4, L = (m: M4) => Math.hypot(m[j], m[j + 1], m[j + 2]), want = L(a) + (L(b) - L(a)) * t, k = want / (L(o) || 1); o[j] *= k; o[j + 1] *= k; o[j + 2] *= k; }
  return o;
}
