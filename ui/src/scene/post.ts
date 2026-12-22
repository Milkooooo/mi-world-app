// 成片：画面先画到一张“底片”上，再统一冲洗——亮的地方晕开一圈光，过曝的地方柔和地收住，四角压暗，最后撒一层看不见的细沙，
// 暗部的渐变就不会一圈圈分层。五个场景共用；手机吃力时换普通底片，再吃力就省掉晕光那几步。
import { makeMesh, makeProg, QUAD } from './gl';

type Target = { t: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
const VS = 'layout(location=0) in vec2 a;out vec2 p;void main(){p=a*.5+.5;gl_Position=vec4(a,0.,1.);}';

export type Post = { /** fine：用好底片（能存比白还亮的光） */ begin(w: number, h: number, fine: boolean): void; end(o: { glow: number; dark: number; split: number; time: number }): void; drop(): void };

export function makePost(gl: WebGL2RenderingContext): Post {
  // 能存“比白还亮”的格式就用它：光叠光不会糊成一块死白
  const counts = (f: number) => Array.from((gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) as Int32Array | null) || []);
  let canWide = !!gl.getExtension('EXT_color_buffer_float') && counts(gl.R11F_G11F_B10F).some((n) => n >= 2);
  // 没有显卡、全靠处理器硬算的时候（电脑上的模拟器），好底片慢得多
  const info = gl.getExtension('WEBGL_debug_renderer_info'), soft = !!info && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  const quad = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }]);
  const down = makeProg(gl, VS, `in vec2 p;uniform sampler2D uT;uniform vec2 uD;uniform float uMin;out vec4 o;
void main(){vec3 c=(texture(uT,p).rgb*4.+texture(uT,p+uD).rgb+texture(uT,p-uD).rgb+texture(uT,p+vec2(uD.x,-uD.y)).rgb+texture(uT,p+vec2(-uD.x,uD.y)).rgb)/8.;
if(uMin>0.){float m=max(c.r,max(c.g,c.b)),k=clamp(m-uMin+.22,0.,.44);k=max(k*k*1.136,m-uMin);c*=k/max(m,1e-4);c=min(c,vec3(3.));}o=vec4(c,1.);}`);
  const up = makeProg(gl, VS, `in vec2 p;uniform sampler2D uT;uniform vec2 uD;uniform float uK;out vec4 o;
void main(){vec3 c=texture(uT,p+vec2(-uD.x*2.,0.)).rgb+texture(uT,p+vec2(uD.x*2.,0.)).rgb+texture(uT,p+vec2(0.,uD.y*2.)).rgb+texture(uT,p-vec2(0.,uD.y*2.)).rgb+2.*(texture(uT,p+uD).rgb+texture(uT,p-uD).rgb+texture(uT,p+vec2(uD.x,-uD.y)).rgb+texture(uT,p+vec2(-uD.x,uD.y)).rgb);o=vec4(c/12.*uK,0.);}`);
  const wash = makeProg(gl, VS, `in vec2 p;uniform sampler2D uT,uB;uniform float uGlow,uDark,uSplit,uTime;out vec4 o;
void main(){vec2 q=p-.5;vec3 c;if(uSplit>.002){vec2 d=q*dot(q,q)*uSplit;c=vec3(texture(uT,p-d).r,texture(uT,p).g,texture(uT,p+d).b);}else c=texture(uT,p).rgb;
if(uGlow>0.)c+=texture(uB,p).rgb*uGlow;
c*=1.-uDark*smoothstep(.16,.62,dot(q*vec2(1.,.86),q*vec2(1.,.86))*1.5);
float m=max(c.r,max(c.g,c.b));if(m>.78){float n=.78+.22*(1.-exp(-(m-.78)/.42));c=mix(c*(n/m),vec3(n),smoothstep(1.05,3.4,m)*.72);}
float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))));o=vec4(c+(n-.5)/170.,1.);}`);

  let W = 0, H = 0, wide = false, ms: WebGLFramebuffer | null = null, rbC: WebGLRenderbuffer | null = null, rbD: WebGLRenderbuffer | null = null, film: Target | null = null, chain: Target[] = [];
  const target = (w: number, h: number): Target => {
    const t = gl.createTexture()!, fb = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (wide) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.UNSIGNED_INT_10F_11F_11F_REV, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  };
  const clear = () => {
    for (const x of [film, ...chain]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.fb); }
    if (ms) gl.deleteFramebuffer(ms);
    if (rbC) gl.deleteRenderbuffer(rbC);
    if (rbD) gl.deleteRenderbuffer(rbD);
    film = ms = rbC = rbD = null; chain = [];
  };
  const fit = (w: number, h: number, fine: boolean) => {
    const f = fine && canWide && !soft;
    if (w === W && h === H && f === wide) return;
    clear(); W = w; H = h; wide = f;
    const inner = wide ? gl.R11F_G11F_B10F : gl.RGBA8, deep = counts(gl.DEPTH_COMPONENT24), samples = Math.max(0, ...counts(inner).filter((n) => n <= 4 && deep.includes(n)));
    film = target(w, h);
    for (let k = 4; k <= 64 && Math.min(w, h) / k > 3; k *= 2) chain.push(target(Math.ceil(w / k), Math.ceil(h / k)));
    ms = gl.createFramebuffer(); rbC = gl.createRenderbuffer(); rbD = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, inner, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rbC);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbD);
    // 说能用、真用起来又不行的手机也有：退回普通底片
    if (wide && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { canWide = false; fit(w, h, false); }
  };
  const pass = (to: Target | null, from: WebGLTexture) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
    gl.viewport(0, 0, to ? to.w : W, to ? to.h : H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, from);
  };
  const paint = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  return {
    begin(w, h, fine) { fit(w, h, fine); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, w, h); },
    end({ glow, dark, split, time }) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film!.fb);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); // 用完就丢，省手机的带宽
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.bindVertexArray(quad.vao);
      if (glow > 0) {
        down.use().i('uT', 0);
        chain.forEach((x, i) => { const s = i ? chain[i - 1] : film!; pass(x, s.t); down.v2('uD', (i ? 1 : 1.5) / s.w, (i ? 1 : 1.5) / s.h).f('uMin', i ? 0 : wide ? 0.94 : 0.74); paint(); });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        up.use().i('uT', 0);
        for (let i = chain.length - 1; i > 0; i--) { pass(chain[i - 1], chain[i].t); up.v2('uD', 0.5 / chain[i].w, 0.5 / chain[i].h).f('uK', 0.9); paint(); }
        gl.disable(gl.BLEND);
      }
      pass(null, film!.t);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chain[0]?.t || film!.t);
      wash.use().i('uT', 0).i('uB', 1).f('uGlow', chain.length ? glow : 0).f('uDark', dark).f('uSplit', split).f('uTime', time);
      paint();
      gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); // 底片还给下一帧，别一边读一边写
    },
    drop() { clear(); quad.drop(); for (const x of [down, up, wash]) gl.deleteProgram(x.p); },
  };
}
