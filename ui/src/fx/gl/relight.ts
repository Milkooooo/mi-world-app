// 让光照到画上：先大致分出人物和背景，特效就能从人的身后亮起来、在头发和肩膀上勾一圈光，而不是糊在脸上。
// 分不准也不要紧：蒙版很小、边缘很软，最多是光淡一点。

/** 封面图 → 小图，透明度那一格记着“这里有多像人” */
export function matte(im: ImageData): ImageData {
  const { width: w, height: h, data: s } = im, n = w * h, out = new ImageData(new Uint8ClampedArray(s), w, h);
  // 1. 从上边和两侧往里漫：颜色一点点变过去的都算背景；遇到明显的边就停
  const seeds: number[] = [];
  for (let x = 0; x < w; x++) seeds.push(x);
  for (let y = 1; y < h * 0.72; y++) seeds.push(y * w, y * w + w - 1);
  const gap = (i: number, j: number) => Math.abs(s[i * 4] - s[j * 4]) + Math.abs(s[i * 4 + 1] - s[j * 4 + 1]) + Math.abs(s[i * 4 + 2] - s[j * 4 + 2]);
  // 边上最常见的几种颜色：离它们都太远的，就算是慢慢变过去的也不要
  const keys: number[] = [];
  for (let k = 0; k < seeds.length; k += 5) if (!keys.some((j) => gap(j, seeds[k]) < 70)) keys.push(seeds[k]);
  const bg = new Uint8Array(n), q = new Int32Array(n);
  let a = 0, b = 0;
  for (const i of seeds) if (!bg[i]) { bg[i] = 1; q[b++] = i; }
  while (a < b) {
    const i = q[a++], x = i % w;
    for (let k = 0; k < 4; k++) {
      if ((k === 0 && x === w - 1) || (k === 1 && x === 0)) continue;
      const j = i + [1, -1, w, -w][k];
      if (j < 0 || j >= n || bg[j] || gap(i, j) > 26 || !keys.some((o) => gap(o, j) < 96)) continue;
      bg[j] = 1; q[b++] = j;
    }
  }
  // 2. 信不信得过：中间那一块多半该是人，两上角多半该是背景
  let mid = 0, midN = 0, top = 0, topN = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h, i = y * w + x;
    if (((u / 0.2) ** 2 + ((v - 0.5) / 0.3) ** 2) < 1) { midN++; mid += 1 - bg[i]; }
    if (v < 0.22 && Math.abs(u) > 0.3) { topN++; top += bg[i]; }
  }
  const step = (x: number, p: number, r: number) => { const t = Math.max(0, Math.min(1, (x - p) / (r - p))); return t * t * (3 - 2 * t); };
  const sure = step(mid / midN, 0.55, 0.8) * step(top / topN, 0.45, 0.75);
  // 3. 信不过就按“头在中间偏上、肩膀在下面”猜一个软软的人形
  let m = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = Math.abs((x + 0.5) / w - 0.5), v = (y + 0.5) / h, head = 1 - step(Math.hypot(u / 0.25, (v - 0.36) / 0.27), 0.72, 1.2), body = (1 - step(u, 0.12 + 0.3 * step(v, 0.5, 0.85), 0.24 + 0.36 * step(v, 0.5, 0.85))) * step(v, 0.46, 0.62), guess = Math.max(head, body) * 0.86;
    m[y * w + x] = guess + ((1 - bg[y * w + x]) - guess) * sure;
  }
  for (let k = 0; k < 2; k++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const t = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let r = -2; r <= 2; r++) v += m[Math.max(0, Math.min(h - 1, y + dy * r)) * w + Math.max(0, Math.min(w - 1, x + dx * r))]; t[y * w + x] = v / 5; }
    m = t;
  }
  for (let i = 0; i < n; i++) out.data[i * 4 + 3] = m[i] * 255;
  return out;
}
export const PIC_W = 112;

/** 光照在画上。px：从左上角数的像素；irr：这儿四周有多少光；ld：光从哪边来。返回照亮以后多出来的颜色，a 是“这儿是人”几成 */
export const LIT = `uniform sampler2D uFo;uniform float uFk;
/* 这一点上，挡在人前面的东西盖住了几成 */float fore(vec2 u){if(uFk<=0.)return 0.;vec4 f=texture(uFo,u);return smoothstep(.05,.5,max(f.a,max(f.r,max(f.g,f.b))*.8));}
uniform sampler2D uPic;uniform vec4 uPm;uniform vec2 uPf;uniform float uPk;
vec4 onPic(vec2 px,vec3 irr,vec2 ld){if(uPk<=0.)return vec4(0.);vec2 u=px*uPm.xy+uPm.zw,b=smoothstep(vec2(-.015),vec2(.02),min(u,1.-u));float in_=b.x*b.y;if(uPf.y>0.)in_*=1.-smoothstep(uPf.x,uPf.y,px.y);if(in_<=0.)return vec4(0.);
vec2 e=1.6/vec2(textureSize(uPic,0));vec4 P=texture(uPic,u);vec2 g=vec2(texture(uPic,u+vec2(e.x,0.)).a-texture(uPic,u-vec2(e.x,0.)).a,texture(uPic,u+vec2(0.,e.y)).a-texture(uPic,u-vec2(0.,e.y)).a);
float edge=1.-smoothstep(.45,.98,P.a);float rim=(clamp(-dot(g,ld)*1.7,0.,1.)+.35*clamp(length(g)*1.2,0.,1.))*mix(.12,1.,edge)*smoothstep(.16,.5,length(g));vec3 al=P.rgb*P.rgb;float man=smoothstep(.12,.7,P.a);return vec4((al*mix(.5,.015,man)+(al*.8+.1)*rim*1.9)*irr*in_*uPk,man*in_*uPk);}
float lum(vec3 c){return dot(c,vec3(.32,.5,.18));}
vec2 dirOf(vec2 g){return g/(length(g)+.02);}
`;
