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
export type Prog = { use(): Prog; f(n: string, v: number): Prog; v2(n: string, a: number, b: number): Prog; v3(n: string, v: V3): Prog; v4(n: string, a: number, b: number, c: number, d: number): Prog; m4(n: string, m: M4): Prog; m3(n: string, m: Float32Array): Prog; i(n: string, v: number): Prog; p: WebGLProgram };
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nfloat sq(float x){return x*x;}\n';
/** 有的手机显卡很较真：负数开方、0 除以 0 会算成“坏点”，坏点一糊就是一大片空白。这几样换成怎么算都不会坏的写法 */
const SAFE = `float pow_(float x,float y){return pow(max(x,1e-20),y);}vec2 pow_(vec2 x,vec2 y){return pow(max(x,1e-20),y);}vec3 pow_(vec3 x,vec3 y){return pow(max(x,1e-20),y);}
float sqrt_(float x){return sqrt(max(x,0.));}vec2 sqrt_(vec2 x){return sqrt(max(x,0.));}vec3 sqrt_(vec3 x){return sqrt(max(x,0.));}
float exp_(float x){return exp(min(x,60.));}vec2 exp_(vec2 x){return exp(min(x,60.));}vec3 exp_(vec3 x){return exp(min(x,60.));}
float asin_(float x){return asin(clamp(x,-1.,1.));}float acos_(float x){return acos(clamp(x,-1.,1.));}float log_(float x){return log(max(x,1e-20));}
float atan_(float y,float x){return atan(y,abs(x)+abs(y)<1e-12?1e-6:x);}float atan_(float x){return atan(x);}
vec2 normalize_(vec2 v){return v/sqrt(max(dot(v,v),1e-20));}vec3 normalize_(vec3 v){return v/sqrt(max(dot(v,v),1e-20));}
float smoothstep_(float a,float b,float x){float d=b-a;x=clamp((x-a)/(abs(d)<1e-6?1e-6:d),0.,1.);return x*x*(3.-2.*x);}
vec2 smoothstep_(vec2 a,vec2 b,vec2 x){return vec2(smoothstep_(a.x,b.x,x.x),smoothstep_(a.y,b.y,x.y));}vec2 smoothstep_(float a,float b,vec2 x){return smoothstep_(vec2(a),vec2(b),x);}
vec3 smoothstep_(vec3 a,vec3 b,vec3 x){return vec3(smoothstep_(a.x,b.x,x.x),smoothstep_(a.y,b.y,x.y),smoothstep_(a.z,b.z,x.z));}vec3 smoothstep_(float a,float b,vec3 x){return smoothstep_(vec3(a),vec3(b),x);}
`;
const safe = (src: string) => HEAD + SAFE + src.replace(/\b(pow|exp|sqrt|asin|acos|log|atan|normalize|smoothstep)\(/g, '$1_(');
/** 再垫一层：万一还有漏网的坏点，在写进画面之前就当它没亮过；太亮的也封个顶，免得叠爆 */
export const guard = (fs: string) => fs.replace(/void main\(\)/, 'void main_()') + `
bool bad_(vec4 v){uvec4 b=floatBitsToUint(v)&0x7f800000u;return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u||b.w==0x7f800000u;}void main(){main_();if(bad_(o))o=vec4(0.);o=clamp(o,0.,64.);}`;

/** 着色器里共用的噪声 */
export const NOISE = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int o){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*vn(p);p=p*2.03+vec3(7.1,3.3,1.7);a*=.5;}return v;}
`;

/** 什么也画不出来的颜料 */
function nothing(gl: WebGL2RenderingContext) { const p = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(2.);gl_PointSize=1.;}'], [gl.FRAGMENT_SHADER, 'out vec4 o;void main(){discard;}']] as [number, string][]) { const x = gl.createShader(t)!; gl.shaderSource(x, HEAD + src); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); return p; }
const blanks = new WeakMap<WebGL2RenderingContext, WebGLProgram>();
const blank = (gl: WebGL2RenderingContext) => { let p = blanks.get(gl); if (!p) blanks.set(gl, (p = nothing(gl))); return p; };
/* 显卡可以在旁边慢慢调颜料，调好没有随时能问、不用干等（少数手机不支持，那就照老样子等） */
const crowds = new WeakMap<WebGL2RenderingContext, Set<WebGLProgram>>();
const crowd = (gl: WebGL2RenderingContext) => { let s = crowds.get(gl); if (!s) crowds.set(gl, (s = new Set())); return s; };
export const brewed = (gl: WebGL2RenderingContext, p: WebGLProgram) => { const x = gl.getExtension('KHR_parallel_shader_compile'); if (x && gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR) === false) return false; crowd(gl).delete(p); return true; };
/** 目前叫过的颜料都调好了没有 */
export const allBrewed = (gl: WebGL2RenderingContext) => [...crowd(gl)].every((p) => brewed(gl, p));
/** soft：锦上添花的光效。这台手机不认的话就不画它，别的照常 */
export function makeProg(gl: WebGL2RenderingContext, vs: string, fs: string, soft = false): Prog {
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, safe(src)); gl.compileShader(s); return s; };
  const p = gl.createProgram()!, a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  // 编译结果等第一次用到再问：一问就得干等，不问的话几个可以同时编
  let asked = false, on = p, mute = false;
  crowd(gl).add(p);
  const ask = () => {
    asked = true;
    if (gl.getProgramParameter(p, gl.LINK_STATUS) || gl.isContextLost()) return;
    if (soft) { console.warn('少画一种光效', gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)); on = nothing(gl); return; }
    throw new Error('着色器没编译成：' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + (gl.getProgramInfoLog(p) || ''));
  };
  const at = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => { let l = at.get(n); if (l === undefined) at.set(n, (l = gl.getUniformLocation(p, n))); return l; };
  const me: Prog = {
    p, use() {
      // 锦上添花的那几种还没调好：这一帧先不画它，别让整个画面停下来等
      if (!asked && soft && !brewed(gl, p)) { mute = true; gl.useProgram(blank(gl)); return me; }
      mute = false;
      if (!asked) ask();
      gl.useProgram(on); return me;
    },
    f(n, v) { if (!mute) gl.uniform1f(u(n), v); return me; }, i(n, v) { if (!mute) gl.uniform1i(u(n), v); return me; },
    v2(n, a, b) { if (!mute) gl.uniform2f(u(n), a, b); return me; }, v3(n, v) { if (!mute) gl.uniform3f(u(n), v[0], v[1], v[2]); return me; }, v4(n, a, b, c, d) { if (!mute) gl.uniform4f(u(n), a, b, c, d); return me; },
    m4(n, m) { if (!mute) gl.uniformMatrix4fv(u(n), false, m); return me; }, m3(n, m) { if (!mute) gl.uniformMatrix3fv(u(n), false, m); return me; },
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

/** 印好的像素 → 贴图 */
export function putPrint(gl: WebGL2RenderingContext, t: WebGLTexture, p: { w: number; h: number; levels: Uint8Array[] }, mip = true) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, p.w, p.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.levels[0]);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
}

export const QUAD = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);

/* ---------- 共用的几种颜料 ---------- */
/** 用到了才调：一上来全调好，进场会卡一下 */
const later = <T>(f: () => T) => { let x: T | undefined; return () => (x ??= f()); };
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
    `in vec4 c;uniform float uDisc;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-r);g=mix(g*g*(1.+g*2.),smoothstep(1.,.86,r)*(.55+.45*r*r),uDisc);o=vec4(c.rgb*c.a*g,0.);}`);
  // 天空：一张事先画好的星云（两层浓淡），按看的方向取，转镜头时跟着转
  const sky = makeProg(gl, `layout(location=0) in vec2 a;out vec2 p;void main(){p=a;gl_Position=vec4(a,.9999,1.);}`,
    `in vec2 p;uniform sampler2D uN;uniform vec3 uR,uU,uF,uC1,uC2,uBase;uniform float uAsp,uTan,uK,uFade;out vec4 o;void main(){vec3 d=normalize(uF+uR*p.x*uAsp*uTan+uU*p.y*uTan);float az=atan(d.x,-d.z)/6.2831853+.5,el=d.y*.5+.5;vec4 n=texture(uN,vec2(az,el));
vec3 c=uBase*(1.15-.4*abs(p.y))+uC1*n.r*n.r*uK+uC2*n.g*n.g*uK;float b=n.b;c+=(uC1*.5+uC2*.5+vec3(.07,.06,.09))*b*b*uK*.9;c+=mix(uC1,vec3(1.,.93,.86),.5)*pow(n.r*n.g,1.5)*uK*1.4;o=vec4(c*uFade,1.);}`);
  // 天光：从上面斜斜照下来的几道光，慢慢摆
  const shafts = later(() => makeProg(gl, `layout(location=0) in vec2 a;out vec2 p;void main(){p=a;gl_Position=vec4(a,.9998,1.);}`,
    NOISE + `in vec2 p;uniform vec3 uC;uniform vec2 uO;uniform float uA,uTime,uAsp,uSpread,uLen,uTurn;out vec4 o;void main(){vec2 d=(p-uO)*vec2(uAsp,1.);float r=length(d),a=atan(d.x,-d.y)+uTurn;if(abs(a)>uSpread)discard;float n=vn(vec3(a*9.,uTime*.13,1.7))*vn(vec3(a*23.+5.,-uTime*.1,4.1))*1.6+.3*vn(vec3(a*60.,uTime*.2,9.));float k=pow(n,1.7)*exp(-r*uLen)*smoothstep(uSpread,uSpread*.25,abs(a))*smoothstep(0.,.25,r);o=vec4(uC*k*uA,0.);}`, true));
  // 法阵：几圈刻度、一颗连笔的多角星、一圈看不懂的小字
  const sigil = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP,uM;out vec2 p;void main(){p=a;gl_Position=uP*uV*uM*vec4(a,0.,1.);}`,
    `in vec2 p;uniform vec3 uC;uniform float uA,uSpin,uHole,uGrow,uTime;uniform int uN;out vec4 o;
float ln(float d,float w){float f=fwidth(d);return smoothstep(w+f*1.2,max(0.,w-f*.4),abs(d))*clamp(w/f*1.6,.25,1.);}
float h1(float n){return fract(sin(n*91.7)*4375.5);}
void main(){float r=length(p);if(r>1.||r<uHole)discard;float a=atan(p.y,p.x),k=(a+uSpin)/6.2831853,k2=(a-uSpin*1.6)/6.2831853,c=0.;
c+=ln(r-.975,.0055)+ln(r-.945,.002)*.7+ln(r-.845,.0035)+ln(r-.72,.005)*.9+ln(r-.7,.002)*.6;
float t=abs(fract(k*90.)-.5);c+=smoothstep(.36,.46,t)*step(.952,r)*step(r,.97)*.9;t=abs(fract(k*30.)-.5);c+=smoothstep(.43,.48,t)*step(.93,r)*step(r,.97);
vec2 g=vec2((fract(k2*36.)-.5)*3.2,(r-.782)*19.);float id=floor(k2*36.);id=mod(id,36.);if(abs(g.y)<1.&&abs(g.x)<1.1){float x=h1(id),y=h1(id+7.3),z=h1(id+3.1);float s=ln(g.x,.07)*step(.25,x)+ln(length(g-vec2(0.,y-.5))-.42,.07)*step(.45,y)+ln(g.y-(z-.5)*1.1,.07)*step(abs(g.x),.6)*step(.35,z)+ln(g.x-g.y*(x-.5)*1.6-.3,.06)*step(.6,z);c+=min(s,1.)*.8;}
if(uN>4&&r<.705){float ap=cos(3.14159265*floor(float(uN)*.5-.6)/float(uN))*.7,m=9.;for(int i=0;i<uN;i++){float b=6.2831853*float(i)/float(uN)+uSpin*.6;m=min(m,abs(dot(p,vec2(cos(b),sin(b)))-ap));}c+=ln(m,.0036)*.85;c+=ln(r-ap,.0025)*.7+ln(r-ap*.42,.004)*.8;}
float w=.55+.45*pow(.5+.5*cos(a*2.-uTime*.9),6.);float e=smoothstep(uGrow,uGrow-.12,r);float edge=exp(-abs(r-uGrow)*26.)*step(uGrow,.999);o=vec4(uC*(c*w*e+edge*1.6)*uA,0.);}`, true));
  // 点到哪儿，哪儿荡开一圈
  const ripple = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform vec2 uO,uS;out vec2 p;void main(){p=a;gl_Position=vec4(uO+a*uS,0.,1.);}`,
    `in vec2 p;uniform vec3 uC;uniform float uK;out vec4 o;void main(){float r=length(p);if(r>1.)discard;float q=1.-uK;float a=exp(-pow((r-uK*.92)*(9.+22.*uK),2.))*q+exp(-pow((r-uK*.6)*16.,2.))*q*q*.5+exp(-r*r*26.)*pow(q,5.);o=vec4(uC*a,0.);}`, true));
  // 跃迁：满屏的光丝往外拉
  const N = 420, W = new Float32Array(N * 3), r = rng(77);
  for (let i = 0; i < N; i++) W.set([r() * Math.PI * 2, 0.12 + r() * 1.5, r()], i * 3);
  const rays = makeMesh(gl, [{ data: new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), layout: [[0, 2]] }, { data: W, layout: [[1, 3]], inst: true }]);
  const warp = later(() => makeProg(gl, `layout(location=0) in vec2 a;layout(location=1) in vec3 s;uniform float uW,uTime,uAsp;uniform vec2 uPx;out float t;out float q;void main(){float z=fract(s.z-uTime);float near=mix(1.,.02,z),far=near+.02+uW*.5*z;float k=mix(near,far,a.x);vec2 d=vec2(cos(s.x),sin(s.x));vec2 p=d*s.y/(k*1.6+.06)*.32;p+=vec2(-d.y,d.x)*a.y*uPx.y*(1.2+z*2.2);p.x/=uAsp;t=1.-a.x;q=z*uW;gl_Position=vec4(p,0.,1.);}`,
    `in float t;in float q;uniform vec3 uC;out vec4 o;void main(){o=vec4(mix(uC,vec3(1.),t)*t*t*q*.9,0.);}`, true));
  // 流星：从 A 划到 B，头亮尾淡
  const streak = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform vec2 uA0,uB0,uS;uniform float uK,uLong;out vec2 p;void main(){vec2 d=(uB0-uA0)*uS;float l=length(d);d/=l;float h=min(uK,1.),t=clamp(uK-uLong,0.,1.);vec2 q=mix(uA0,uB0,mix(t,h,a.x*.5+.5));q+=vec2(-d.y,d.x)*a.y*5./uS;p=a;gl_Position=vec4(q,.9998,1.);}`,
    `in vec2 p;uniform vec3 uC;uniform float uA;out vec4 o;void main(){float t=p.x*.5+.5,w=mix(.04,.42,t*t);float g=smoothstep(w,0.,abs(p.y))*pow(t,2.6)*smoothstep(1.,.985,t);float b=exp(-dot(p*vec2(30.,1.6)-vec2(29.,0.),p*vec2(30.,1.6)-vec2(29.,0.))*3.);o=vec4(mix(uC,vec3(1.),t*t)*(g+b*.9)*uA,0.);}`, true));
  // 星芒：很亮的东西在镜头里拖出的十字
  const flare = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR,uTurn;out vec2 p;void main(){p=a;float c=cos(uTurn),s=sin(uTurn);vec4 v=uV*vec4(uO,1.);v.xy+=vec2(a.x*c-a.y*s,a.x*s+a.y*c)*uR;gl_Position=uP*v;}`,
    `in vec2 p;uniform vec3 uC;uniform float uA;out vec4 o;void main(){vec2 q=abs(p);float f=max(0.,1.-length(p));float x=exp(-q.y*70./(1.2-q.x))*exp(-q.x*3.4),y=exp(-q.x*70./(1.2-q.y))*exp(-q.y*4.6)*.8;float g=exp(-dot(p,p)*90.);o=vec4((uC*(x+y)+vec3(1.)*g*.6)*f*uA,0.);}`, true));
  // 日冕：太阳边上一缕缕往外窜的火
  const corona = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR,uK;out vec2 p;void main(){p=a*uK;vec4 v=uV*vec4(uO,1.);v.xy+=p*uR;gl_Position=uP*v;}`,
    NOISE + `in vec2 p;uniform vec3 uC,uD;uniform float uA,uTime,uK;out vec4 o;void main(){float r=length(p);if(r>uK||r<.9)discard;vec2 d=p/r;float h=r-1.;float n=vn(vec3(d*3.2,uTime*.16-h*.9)),m=vn(vec3(d*9.,uTime*.3-h*2.2)),f=vn(vec3(d*24.,uTime*.4-h*3.));
float ray=exp(-h*(3.1-2.2*n))*(.35+1.1*n*m*1.6),tongue=smoothstep(.0,.05,h+.06)*exp(-h*(16.-12.*pow(m,1.4)))*(.5+f);float e=smoothstep(uK,uK*.45,r);o=vec4((uC*ray*.62+uD*tongue*.85)*e*uA,0.);}`, true));
  // 炸开的火星子：一把光点往四面飞，飞着飞着往下掉
  const spark = later(() => makeProg(gl, `layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR,uK,uPx;out vec4 c;void main(){float q=1.-pow(1.-uK,3.2);vec3 p=uO+a.xyz*uR*q-vec3(0.,.34*uR*uK*uK,0.);vec4 v=uV*vec4(p,1.);gl_Position=uP*v;float l=clamp((1.-uK)*(1.2+b.w*1.4)-.1,0.,1.);gl_PointSize=max(1.4,a.w*uR*uPx/max(-v.z,.1)*(.4+.6*l));c=vec4(b.rgb,l*smoothstep(0.,.16,uK)*(.6+.4*sin(uK*40.*(b.w+.4)+b.w*30.)));}`,
    `in vec4 c;uniform vec3 uC;uniform float uA;out vec4 o;void main(){float g=max(0.,1.-length(gl_PointCoord-.5)*2.);o=vec4(mix(uC,vec3(1.),c.r*.6*g)*c.a*g*g*(.5+1.5*g)*uA,0.);}`, true));
  // 大钟盘：刻度、罗马数字的位置、齿轮边，两根针
  const dial = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP,uM;out vec2 p;void main(){p=a;gl_Position=uP*uV*uM*vec4(a,0.,1.);}`,
    `in vec2 p;uniform vec3 uC,uD;uniform float uA,uH,uMi,uTime;out vec4 o;
float ln(float d,float w){float f=fwidth(d);return smoothstep(w+f*1.2,max(0.,w-f*.4),abs(d))*clamp(w/f*1.6,.25,1.);}
float sg(vec2 q,vec2 a,vec2 b){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
float gear(float r,float a,float R,float n,float s){float t=smoothstep(-.25,.25,cos(a*n+s));return ln(r-R-t*.022,.0035);}
float hand(float g,float l,float w){vec2 d=vec2(sin(g),cos(g)),q=vec2(dot(p,vec2(d.y,-d.x)),dot(p,d));float b=max(abs(q.x)*(l*.5)+abs(q.y-l*.5)*w*1.0-w*l*.5,-1.)/l;float f=fwidth(b);return smoothstep(f,-f,b)*.55+ln(b,.0016)+ln(length(q-vec2(0.,l*.74))-w*1.25,.003);}
void main(){float r=length(p);if(r>1.)discard;float a=atan(p.x,p.y),k=a/6.2831853,c=0.;
c+=gear(r,a,.95,60.,uTime*2.)*.8+ln(r-.915,.004)+ln(r-.9,.0016)*.6+ln(r-.66,.003)*.8+ln(r-.645,.0014)*.5;
float t=abs(fract(k*60.+.5)-.5);c+=smoothstep(.10,.06,t)*step(.865,r)*step(r,.9)*.8;t=abs(fract(k*12.+.5)-.5);c+=smoothstep(.045,.03,t)*step(.845,r)*step(r,.9);
float id=mod(floor(k*12.+.5),12.);id=id<.5?12.:id;float g=(fract(k*12.+.5)-.5)*6.2831853/12.;vec2 q=vec2(g*r,r-.755)/.052;
float n=0.;if(abs(q.y)<1.2){float one=id<4.?id:id<5.?1.:id<9.?id-5.:id<10.?1.:id-10.,big=id<4.?0.:id<9.?1.:2.,side=(id>3.5&&id<4.5)||(id>8.5&&id<9.5)?-1.:1.;float W=big>0.?1.3:0.,L=(one*.46+W)*.5,x=q.x+L;
 float s=side>0.?W+.23:.23,b0=side>0.?0.:.46;for(int i=0;i<3;i++)if(float(i)<one)n+=ln(x-s-float(i)*.46,.07)*step(abs(q.y),.8);
 if(big>.5){float m=x-b0-.5;if(big<1.5)n+=ln(sg(vec2(abs(m),q.y),vec2(0.,-.8),vec2(.45,.8)),.07);else n+=ln(sg(vec2(abs(m),abs(q.y)),vec2(0.),vec2(.45,.8)),.07);}n+=ln(abs(q.y)-.86,.04)*step(abs(q.x),L+.12);}
c+=min(n,1.)*.95;
float a2=a+uTime*.06;t=abs(fract(a2/6.2831853*8.)-.5);c+=(ln(r-.5-.05*cos(a2*8.),.003)+ln(r-.33,.0025)+gear(r,a2,.24,18.,0.))*.45+smoothstep(.02,.012,t)*step(.35,r)*step(r,.45)*.35;
float h=hand(uH,.56,.05)+hand(uMi,.84,.036)+smoothstep(.034,.026,r);
o=vec4((uC*c+uD*h*1.25)*uA,0.);}`, true));
  // 隧道的壁：贴着飞过去的云和光丝
  const M = 48, tube = new Float32Array((M + 1) * 4);
  for (let i = 0; i <= M; i++) tube.set([i / M, 0, i / M, 1], i * 4);
  const pipe = makeMesh(gl, [{ data: tube, layout: [[0, 2]] }]);
  const wall = later(() => makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform float uR,uZ,uLen;out vec3 p;void main(){float g=a.x*6.2831853;vec3 q=vec3(cos(g)*uR,sin(g)*uR*1.28,uZ-a.y*uLen);p=vec3(a.x,q.z,a.y);gl_Position=uP*uV*vec4(q,1.);}`,
    NOISE + `in vec3 p;uniform sampler2D uN;uniform vec3 uC1,uC2;uniform float uA,uTime,uGo;out vec4 o;void main(){float g=p.x,z=p.y;vec4 n=texture(uN,vec2(g+z*.012,.5+.38*sin(z*.09))),m=texture(uN,vec2(g*2.-z*.02,.5+.3*sin(z*.13+2.)));
float s=vn(vec3(cos(g*6.2831853)*11.,sin(g*6.2831853)*11.,z*.22+uTime*.5)),l=pow(s,5.)*pow(vn(vec3(g*230.,z*.05,7.)),4.)*5.;float e=smoothstep(0.,.12,p.z)*smoothstep(1.,.45,p.z);
o=vec4((uC1*n.r*n.r*1.1+uC2*m.g*m.g*.9+mix(uC1,vec3(1.),.35)*l*(.5+uGo*2.4))*e*uA,0.);}`, true));
  const rare = { shafts, sigil, ripple, warp, streak, flare, corona, spark, dial, wall };
  return {
    /** 先叫人调上：等真要用的时候已经好了 */
    brew(names: (keyof typeof rare)[]) { for (const k of names) rare[k](); },
    quad, strip, glow, curve, dots, sky, rays, pipe,
    get shafts() { return shafts(); }, get sigil() { return sigil(); }, get ripple() { return ripple(); }, get warp() { return warp(); }, get streak() { return streak(); },
    get flare() { return flare(); }, get corona() { return corona(); }, get spark() { return spark(); }, get dial() { return dial(); }, get wall() { return wall(); },
  };
}
export type Inks = ReturnType<typeof makeInks>;

/** 星云图：R、G 两层互不相干的云，B 是一条银河，左右接得上 */
export function nebulaTex(gl: WebGL2RenderingContext): { tex: WebGLTexture; /** 颜料好了就画上；画完返回 true */ bake(force?: boolean): boolean } {
  const W = 512, H = 256, p = makeProg(gl, `layout(location=0) in vec2 a;out vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}`,
    NOISE + `in vec2 p;out vec4 o;float cloud(vec3 q){float w=fbm(q*1.3,4)*2.2;return smoothstep(.36,.86,fbm(q*1.6+w,5));}void main(){float g=p.x*6.2831853,y=p.y*2.-1.,r=sqrt(max(.02,1.-y*y));vec3 q=vec3(cos(g)*r,y,sin(g)*r)*1.35;float a=cloud(q+3.1),b=cloud(q*1.15+17.7);float m=y*1.25+.42*sin(g+.7)+.16*sin(g*2.3);float band=exp(-m*m*7.)*(.35+.9*fbm(q*4.1+31.,5));o=vec4(a,b*(1.-a*.5),band*smoothstep(.2,.62,fbm(q*2.3+8.,4)+.12),1.);}`);
  const t = gl.createTexture()!, q = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }]);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  let done = false;
  return {
    tex: t,
    bake(force) {
      if (done) return true;
      if (!force && !brewed(gl, p.p)) return false;
      done = true;
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      p.use(); gl.bindVertexArray(q.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb); gl.deleteProgram(p.p); q.drop();
      return true;
    },
  };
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
