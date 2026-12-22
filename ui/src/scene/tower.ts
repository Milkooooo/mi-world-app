// 人物 → 卡牌塔：所有人物卡沿着一座旋转的塔盘旋而上，左右划转塔、上下划升降。点一张，它就从塔上飞下来停在面前。
import type { Archive, Character } from '../data/types';
import { projectHue, projectLabel } from '../lib/derive';
import { splitName, titleOf } from '../lib/format';
import { cardIndex } from '../lib/indexes';
import { rowBy } from '../lib/lookup';
import { deckOf } from '../lib/people';
import { watchCovers } from '../lib/covers';
import { hueOf } from '../components/Monogram';
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';
import { add, dotCloud, frame4, hsl, makeCard, makeMesh, makeProg, makeTex, mixM, mulS, norm, putTex, QUAD, type V3 } from './gl';
import { board, face } from './paint';
import { useMi } from '../store';
import { ease, type Host, type Label, type Scene, type Stage } from './stage';

const R = 2.15, W = 0.5, H = 0.722, STEP = 0.72, RISE = 0.2, TW = 144, TH = 208, MAX = 256;
const BIG: [number, number] = [468, 676];

export function tower(st: Stage, host: Host, a: Archive, pid: string, id?: string): Scene {
  const gl = st.gl, idx = cardIndex(a), card = makeCard(gl);
  const ids = deckOf(a, pid).slice(0, MAX), people = ids.map((i) => rowBy<Character>(a, 'characters', i)!).filter(Boolean);
  const labels: Label[] = [];
  // 一个项目一段，段和段之间空出一截，挂上项目的名字
  let k = 0, was = '';
  const list = people.map((c) => {
    const p = String(c.project_id || '');
    if (p !== was) { if (was) k += 9; was = p; if (pid === 'all') { const pr = rowBy(a, 'projects', p) as never; labels.push({ id: 'g' + p, text: pr ? projectLabel(pr) : '还没归类', pos: [0, -k * RISE + H + 0.34, 0], rank: 50, hue: pr ? projectHue(pr) : 260, big: true }); } }
    const g = k * STEP, y = -k * RISE; k++;
    const [name] = splitName(titleOf(c));
    return { c, name, role: String(c.role_label || '人物档案'), hue: hueOf(c.id), g, y, pos: [Math.sin(g) * R, y, Math.cos(g) * R] as V3 };
  });
  const n = list.length, bottom = n ? list[n - 1].y : 0, imgs = new Map<string, HTMLImageElement>();

  /* ---------- 卡面贴图：一人一层，进来以后一帧画几张 ---------- */
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, TW, TH, Math.max(1, n));
  for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, 0]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, q, v);
  const [cv, c2] = board(TW, TH), [bigCv, bigC] = board(...BIG), bigTex = makeTex(gl, bigCv);
  const todo = list.map((_, i) => i);
  let mips = false;
  const paint = (i: number) => {
    const x = list[i];
    face(c2, TW, TH, { ...x, img: imgs.get(x.c.id), frame: idx.frame.get(x.c.id) });
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TW, TH, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    mips = true;
  };
  let gone = false;
  /** 每张卡现在画的是哪张图、怎么取景 */
  const drawn = new Map<number, string>();
  const markOf = (id: string) => idx.cover.get(id) + JSON.stringify(idx.frame.get(id) || 0);
  const watch = (which: number[]) => {
    const byCover = new Map(which.map((i) => [idx.cover.get(list[i].c.id), i] as const).filter((x): x is [string, number] => !!x[0]));
    for (const i of which) drawn.set(i, markOf(list[i].c.id));
    return watchCovers(a.ownerId, [...byCover.keys()], (image, src) => {
      const i = byCover.get(image)!, im = new Image();
      im.onload = () => { if (gone || idx.cover.get(list[i].c.id) !== image) return; imgs.set(list[i].c.id, im); todo.push(i); if (on === i) paintBig(i); };
      im.src = src;
    });
  };
  const stops = [watch(list.map((_, i) => i))];
  // 在这儿把卡拿起来换了封面：塔上那张跟着换
  stops.push(useMi.subscribe((s, was) => { if (s.photoRev !== was.photoRev) stops.push(watch(list.map((_, i) => i).filter((i) => drawn.get(i) !== markOf(list[i].c.id)))); }));

  const inst = new Float32Array(n * 8);
  list.forEach((x, i) => inst.set([...x.pos, x.g, i, x.hue / 360, i * 0.37, 1], i * 8));
  const mesh = makeMesh(gl, [{ data: QUAD, layout: [[0, 2]] }, { data: inst, layout: [[1, 4], [2, 4]], inst: true }]);
  const prog = makeProg(gl, `layout(location=0) in vec2 a;layout(location=1) in vec4 p;layout(location=2) in vec4 q;uniform mat4 uV,uP;uniform vec2 uS;uniform float uTime,uHide,uGrow;out vec3 t;out vec3 w;out vec3 n;flat out float h;out float s;
void main(){float g=p.w;float k=q.x==uHide?0.:clamp(uGrow*1.6-q.x*.012,0.,1.);k=k*k*(3.-2.*k);vec3 r=vec3(cos(g),0.,-sin(g)),o=vec3(sin(g),0.,cos(g)),u=normalize(vec3(-o.x*.07,1.,-o.z*.07));vec3 c=p.xyz*vec3(mix(3.2,1.,k),1.,mix(3.2,1.,k))+vec3(0.,sin(uTime*.8+q.z*3.)*.018-(1.-k)*2.,0.);
vec3 v=c+(r*a.x*uS.x+u*a.y*uS.y)*k;w=v;n=o;t=vec3(a.x*.5+.5,.5-a.y*.5,q.x);h=q.y;s=q.z;gl_Position=uP*uV*vec4(v,1.);}`,
  `precision highp sampler2DArray;in vec3 t;in vec3 w;in vec3 n;flat in float h;in float s;uniform sampler2DArray uT;uniform vec3 uE;uniform vec2 uS;uniform float uA,uTime,uFar;out vec4 o;
vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){vec2 q=abs(t.xy-.5)*uS*2.-uS+.055;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.055;float aa=fwidth(d);float cov=smoothstep(aa,-aa,d);if(cov<=0.)discard;vec3 hc=mix(vec3(1.),hue(h),.55);vec3 v=normalize(uE-w);vec3 c;
if(gl_FrontFacing){vec4 x=texture(uT,t);c=x.rgb+hc*.22*(1.-x.a);float k=dot(n,v);float b=t.x*1.2+t.y*.8+k*3.4+s;vec3 r=.5+.5*cos(6.2831*(b+vec3(0.,.33,.67)));c+=r*pow(max(0.,1.-abs(fract(b*.5)-.5)*3.4),2.)*.2;c*=.42+.68*smoothstep(-.1,.9,k);}
else{vec2 g=(t.xy-.5)*uS*13.;float l=smoothstep(.1,.02,abs(fract(g.x+g.y)-.5))+smoothstep(.1,.02,abs(fract(g.x-g.y)-.5));float m=smoothstep(.02,.0,abs(length((t.xy-.5)*uS)-.2)-.004);c=hc*(.1+.12*l+.4*m);}
c+=hc*smoothstep(.022,0.,abs(d+.012))*.75;float dist=length(uE-w);c*=mix(1.,.3,smoothstep(uFar-1.6,uFar+2.6,dist));o=vec4(c,1.)*cov*uA;}`);
  const hue = pid === 'all' ? 268 : projectHue(rowBy(a, 'projects', pid) as never || { id: pid, code: null } as never);
  const dust = dotCloud(gl, 620, 37, (r) => ({ p: [(r() - 0.5) * 12, (r() - 0.5) * 14, (r() - 0.5) * 12], s: 0.012 + Math.pow(r(), 6) * 0.05, c: r() > 0.5 ? hsl(hue, 0.7, 0.8) : [1, 0.9, 0.75] }));

  // 塔顶、塔底别露出太多空的
  const hi = Math.max(-1.3, bottom / 2), lo = Math.min(hi, bottom + 1.1);
  let yaw = 0.35, y = hi, ty: number | null = null, tyaw: number | null = null, vy = 0, vyaw = 0, held = false, zoom = 1, tz = 1, on = -1, last = -1, up = 0, swing = 0, grow = motionLevel() === 'full' ? 0 : 2, dragged = 0;
  const dist = () => (R + 0.72) / (0.483 * Math.min(1, st.w / st.h)) * zoom;
  const paintBig = (i: number) => { const x = list[i]; face(bigC, ...BIG, { ...x, img: imgs.get(x.c.id), frame: idx.frame.get(x.c.id) }); putTex(gl, bigTex, bigCv); };
  const goTo = (i: number) => { const x = list[i]; ty = x.y; const turn = Math.PI * 2; tyaw = x.g + Math.round((yaw - x.g) / turn) * turn; vy = vyaw = 0; };

  const scene: Scene = {
    mood: { c1: hsl(hue, 0.6, 0.34), c2: hsl((hue + 70) % 360, 0.55, 0.26), base: [0.02, 0.015, 0.05], k: 0.7 },
    labels,
    draw(t, dt) {
      grow = Math.min(2, grow + dt * 0.75);
      for (let b = 4; b && todo.length; b--) paint(todo.shift()!);
      if (mips && !todo.length) { mips = false; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 5); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
      if (!held) { yaw += (vyaw + (on < 0 && motionLevel() === 'full' ? 0.09 : 0)) * dt; y += vy * dt; const f = Math.exp(-dt * 2.2); vyaw *= f; vy *= f; }
      if (ty !== null) y = ease(y, ty, dt, 4);
      if (tyaw !== null) yaw = ease(yaw, tyaw, dt, 4);
      y = held ? clamp(y, lo - 0.8, hi + 0.8) : on >= 0 ? y : y > hi ? ease(y, hi, dt, 9) : y < lo ? ease(y, lo, dt, 9) : y; zoom = ease(zoom, tz, dt, 6);
      const D = dist(), e: V3 = [Math.sin(yaw) * D, y + 0.75, Math.cos(yaw) * D];
      st.camera(e, [0, y - 0.35, 0], 0.9);
      st.sky(0.9);
      gl.disable(gl.DEPTH_TEST);
      // 塔心的光柱
      st.arc([0, y + 9, 0], [0, y, 0], [0, y - 9, 0], { c: hsl(hue, 0.8, 0.75), a: 0.8, w: 5, ends: 0.3 });
      st.arc([0, y + 9, 0], [0, y, 0], [0, y - 9, 0], { c: hsl(hue, 0.8, 0.6), a: 0.28, w: 26, ends: 0.3 });
      for (let j = 0; j < 7; j++) { const q = ((t * 0.5 + j * 1.7) % 12) - 6; st.glow([0, y + q, 0], 0.5, hsl(hue, 0.8, 0.8), 0.5 * (1 - Math.abs(q) / 6), 2.4); }
      st.dots(dust, { wrap: [12, 14, 12], drift: 0.12, a: 0.85 });
      gl.enable(gl.DEPTH_TEST);
      const at = Math.round(-y / RISE), T = Math.PI * 2 / STEP;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      prog.use().m4('uV', st.V).m4('uP', st.P).i('uT', 0).v2('uS', W, H).v3('uE', e).f('uTime', t).f('uA', st.fade).f('uHide', up > 0.001 && last >= 0 ? last : -1).f('uFar', D).f('uGrow', grow);
      gl.bindVertexArray(mesh.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.depthMask(false);
      // 托着卡片的光带
      for (let j = -3; j < 3; j++) { const s0 = Math.max(-2, at + j * T), s1 = Math.min(k + 1, at + (j + 1) * T); if (s1 > s0) st.helix([0, -H - 0.09, 0], [0, 0, R], [R, 0, 0], [0, -1, 0], s0, s1, STEP, 0, RISE, { c: hsl(hue, 0.7, 0.72), a: 0.62 * Math.min(1, grow), w: 1.5, flow: 2, speed: 0.4 }); }
      gl.depthMask(true);
      // 飞到面前的那一张
      up = ease(up, on >= 0 ? 1 : 0, dt, on >= 0 ? 4.2 : 6);
      if (up > 0.001 && last >= 0) {
        const x = list[last], g = x.g, u = up * up * (3 - 2 * up), o: V3 = [Math.sin(g), 0, Math.cos(g)];
        const from = frame4(mulS([Math.cos(g), 0, -Math.sin(g)], W), [0, H, 0], o, x.pos);
        const z = 2.5, w = Math.min(0.62, 0.36 * z * st.tan * st.w / st.h * 2), B = mulS(st.F, -1), sw = (motionLevel() === 'full' ? Math.sin(t * 0.9) * 0.16 : 0) + swing + (1 - u) * Math.PI * 2 * (motionLevel() === 'full' ? 1 : 0), X = add(mulS(st.R, Math.cos(sw)), mulS(B, -Math.sin(sw))), Z = norm(add(mulS(st.R, Math.sin(sw)), mulS(B, Math.cos(sw))));
        const to = frame4(mulS(X, w), mulS(st.U, w * H / W), Z, add(e, add(mulS(st.F, z), mulS(st.U, z * st.tan * 0.26))));
        const m = mixM(from, to, u);
        gl.disable(gl.DEPTH_TEST);
        st.glow([m[12], m[13], m[14]], w * 2.6, hsl(x.hue, 0.8, 0.66), 0.5 * u, 2.2);
        card.draw(st.V, st.P, e, m, bigTex, { size: [w, w * H / W], c: hsl(x.hue, 0.7, 0.78), a: st.fade, rad: 0.05, edge: 0.008, foil: 1, time: t });
      }
      if (!held) swing = ease(swing, 0, dt, 5);
    },
    pan(dx, dy) { if (on >= 0) { swing = clamp(swing + dx * 0.006, -0.9, 0.9); dragged += dx; return; } ty = tyaw = null; yaw -= dx * 0.0072; y += dy * 0.0098 * zoom; },
    fling(vx, vy2) { if (on >= 0) return; if (motionLevel() === 'off') return; vyaw = clamp(-vx * 0.0052, -7, 7); vy = clamp(vy2 * 0.0078, -16, 16); },
    pinch(f) { tz = clamp(tz / f, 0.52, 1.5); },
    down() { held = true; vy = vyaw = 0; dragged = 0; },
    up() { held = false; if (on >= 0 && Math.abs(dragged) > 46) scene.step!(dragged < 0 ? 1 : -1); },
    tap(x, y0) {
      if (on >= 0) { const p = st.project(add(st.eye, add(mulS(st.F, 2.5), mulS(st.U, 2.5 * st.tan * 0.26)))), w = 0.36 * st.w; if (Math.abs(x - p.x) < w && Math.abs(y0 - p.y) < w * 1.5) host.open({ table: 'characters', id: list[on].c.id }); else host.pick(null); return; }
      let hit = -1, near = Infinity;
      for (let i = 0; i < n; i++) {
        const q = list[i]; if (Math.sin(q.g) * Math.sin(yaw) + Math.cos(q.g) * Math.cos(yaw) < 0.12) continue;
        const p = st.project(q.pos), s = 1 / st.perPx(Math.max(0.2, p.z)), f = Math.max(0.3, Math.cos(q.g - yaw));
        if (p.z > 0.2 && Math.abs(p.x - x) < W * s * f && Math.abs(p.y - y0) < H * s && p.z < near) { near = p.z; hit = i; }
      }
      if (hit >= 0) host.pick({ table: 'characters', id: list[hit].c.id });
    },
    focus(i) {
      const k2 = i ? list.findIndex((x) => x.c.id === i) : -1;
      if (k2 >= 0) { if (k2 !== on) { up = on >= 0 ? 0.35 : up; } last = k2; paintBig(k2); goTo(k2); } else { ty = tyaw = null; }
      on = k2; for (const l of labels) l.hide = on >= 0;
    },
    step(d) { if (n) host.pick({ table: 'characters', id: list[((on < 0 ? 0 : on + d) + n) % n].c.id }); },
    drop() { gone = true; for (const f of stops) f(); card.drop(); mesh.drop(); dust.drop(); gl.deleteProgram(prog.p); gl.deleteTexture(tex); gl.deleteTexture(bigTex); },
    probe: () => ({ kind: 'people', count: n, on: on >= 0 ? list[on].c.id : null, yaw, y, spots: list.map((x) => ({ id: x.c.id, ...st.project(x.pos), front: Math.cos(x.g - yaw) })) }),
  };
  if (id) scene.focus(id);
  return scene;
}
