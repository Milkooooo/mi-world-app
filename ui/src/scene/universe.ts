// 书房 → 宇宙：一个项目一座旋涡星系。家底越厚星系越大，颜色跟着项目走。点一座飞近看，再飞进去就是它的世界线。
import type { Archive, Project } from '../data/types';
import { projectCounts, projectHue, projectLabel, projectsInOrder } from '../lib/derive';
import { splitName } from '../lib/format';
import { cross, frame4, hsl, mulS, makeMesh, makeProg, norm, rng, seedOf, type Mesh, type V3 } from './gl';
import { fitDist, Orbit } from './orbit';
import { ease, type Host, type Scene, type Stage } from './stage';

/** 一座星系的光点：几条旋臂 + 中间一团 + 几片雾。r 角度 高 大小 / 离中心多远 随机 多亮 */
function arms(gl: WebGL2RenderingContext, n: number, seed: number, wind: number): Mesh {
  const N = 2600, r = rng(seed), d = new Float32Array(N * 8), bell = () => (r() + r() + r() - 1.5) / 1.5;
  for (let i = 0; i < N; i++) {
    const fog = i < 240, core = i > N * 0.72;
    const q = core ? Math.pow(r(), 1.7) * 0.34 : 0.08 + Math.pow(r(), 0.72) * 0.92;
    const g = core ? r() * Math.PI * 2 : (Math.floor(r() * n) / n) * Math.PI * 2 + q * wind + bell() * (0.62 - q * 0.22);
    d.set([q, g, bell() * (core ? 0.16 * (1 - q * 2.2) : 0.035), fog ? 0.16 + r() * 0.3 : 0.012 + Math.pow(r(), 5) * 0.06, q, r(), fog ? 0.085 : core ? 0.55 : 0.5 + r() * 0.5, 0], i * 8);
  }
  return makeMesh(gl, [{ data: d, layout: [[0, 4], [1, 4]] }]);
}

export function universe(st: Stage, host: Host, a: Archive, _pid: string, id?: string): Scene {
  const gl = st.gl, projects = projectsInOrder(a);
  const shapes = [arms(gl, 2, 11, 4.6), arms(gl, 3, 29, 3.8), arms(gl, 4, 53, 3.1)];
  const prog = makeProg(gl, `layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 uV,uP;uniform vec3 uO,uX,uY,uN,uC1,uC2,uC3;uniform float uS,uTime,uPx,uA,uRot;out vec4 c;
void main(){float g=a.y+uRot;vec3 p=uO+(uX*cos(g)*a.x+uY*sin(g)*a.x+uN*a.z)*uS;vec4 v=uV*vec4(p,1.);gl_Position=uP*v;gl_PointSize=clamp(a.w*uS*uPx/max(-v.z,.1),1.3,260.);float tw=.7+.3*sin(uTime*(.5+b.y*2.)+b.y*70.);vec3 k=mix(uC1,mix(uC2,uC3,b.y),smoothstep(.05,.42,b.x));c=vec4(k*b.z*tw*uA*(1.-.45*b.x),1.);}`,
    `in vec4 c;out vec4 o;void main(){float g=max(0.,1.-length(gl_PointCoord-.5)*2.);o=vec4(c.rgb*g*g*(1.+g),0.);}`);

  const list = projects.map((p: Project, i) => {
    const n = projectCounts(a, p.id), r = rng(seedOf(p.id)), size = 0.62 + Math.min(1, Math.log2(2 + n.events + n.people + n.worlds * 3) / 8) * 0.62;
    // 手机屏幕是竖的：星系们上下错开，围成一根粗柱子，怎么转都装得下
    const g = i * 2.39996 + 0.6, q = i ? 1.5 + (i % 3) * 0.55 : 0, lift = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) / Math.ceil(projects.length / 2) : 0;
    const N = norm([(r() - 0.5) * 1.1, 1, (r() - 0.5) * 1.1] as V3), X = norm(cross(N, [0, 0, 1]));
    const h = projectHue(p);
    return { p, n, size, pos: [Math.cos(g) * q, lift * Math.min(4.2, projects.length * 0.62), Math.sin(g) * q] as V3, N, X, Y: cross(N, X), shape: shapes[Math.floor(r() * 3)], turn: (r() > 0.5 ? 1 : -1) * (0.05 + r() * 0.05), h, name: splitName(projectLabel(p))[0], k: 1, c1: hsl((h + 30) % 360, 0.55, 0.86), c2: hsl(h, 0.78, 0.62), c3: hsl((h + 42) % 360, 0.7, 0.55) };
  });
  const far = Math.max(1.7, ...list.map((x) => Math.hypot(x.pos[0], x.pos[2]) + x.size * 0.3));
  const cam = new Orbit({ yaw: 0.3, pitch: 0.2, dist: fitDist(st, far) * 1.02, from: 1.6 }, { near: 1.6, far: fitDist(st, far) * 1.5, low: -1.1, high: 1.3 });
  cam.drift = 0.03;
  const home = cam.toDist;
  let on: string | null = null, seen = 0;

  const scene: Scene = {
    mood: { c1: hsl(272, 0.62, 0.36), c2: hsl(218, 0.7, 0.3), base: [0.018, 0.014, 0.045], k: 0.7 },
    draw(t, dt) {
      cam.step(dt); cam.aim(st);
      st.sky(1);
      gl.disable(gl.DEPTH_TEST);
      for (const x of list) {
        x.k = ease(x.k, on && on !== x.p.id ? 0.3 : 1, dt, 4);
        st.glow(x.pos, x.size * 1.05, x.c2, 0.2 * x.k, 2.4);
        prog.use().m4('uV', st.V).m4('uP', st.P).v3('uO', x.pos).v3('uX', x.X).v3('uY', x.Y).v3('uN', x.N).v3('uC1', x.c1).v3('uC2', x.c2).v3('uC3', x.c3).f('uS', x.size).f('uTime', t).f('uPx', (st.h * st.dpr) / st.tan / 2).f('uA', x.k * st.fade * 0.9).f('uRot', t * x.turn);
        gl.bindVertexArray(x.shape.vao); gl.drawArrays(gl.POINTS, 0, x.shape.n);
        st.glow(x.pos, x.size * 0.3, x.c1, 0.75 * x.k, 2.8);
        st.flare(x.pos, x.size * (0.62 + 0.07 * Math.sin(t * 1.7 + x.h)) * (on === x.p.id ? 1.5 : 1), x.c1, 0.75 * x.k);
      }
      // 选中的那座：外面套一圈星盘，跟着星系的盘面躺着
      seen = ease(seen, on ? 1 : 0, dt, on ? 2.2 : 6);
      const g = on && list.find((x) => x.p.id === on);
      if (g && seen > 0.02) { const r = g.size * (1.32 + 0.1 * (1 - seen)); st.sigil(frame4(mulS(g.X, r), mulS(g.Y, r), g.N, g.pos), g.c1, 0.42 * seen, { spin: t * 0.12, grow: seen * 1.15, star: 0, hole: 0.68 }); }
      if (!on) scene.labels = labels;
    },
    pan: (dx, dy) => cam.pan(dx, dy), fling: (x, y) => cam.fling(x, y), down: () => cam.down(), up: () => cam.up(),
    pinch(k) { if (cam.pinch(k) > 0 && on) host.enter('worlds', on); },
    tap(x, y) {
      let best: string | null = null, near = Infinity;
      for (const g of list) { const p = st.project(g.pos); if (p.z < 0.1) continue; const d = Math.hypot(p.x - x, p.y - y), r = Math.max(34, (g.size * 0.75) / st.perPx(p.z)); if (d < r && d / r < near) { near = d / r; best = g.p.id; } }
      if (best && best === on) return host.enter('worlds', best);
      if (!best && !on) return st.meteor(x, y); // 点空的地方：划过一颗流星
      host.pick(best ? { table: 'projects', id: best } : null);
    },
    focus(i) {
      on = i;
      const g = list.find((x) => x.p.id === i);
      if (g && st.frames) st.burst(g.pos, g.c1, g.size * 1.1);
      cam.toAt = g ? g.pos : [0, 0, 0]; cam.toDist = g ? g.size * 4.1 : home; cam.toShift = g ? 0.34 : 0.07;
      labels = list.map((x, k) => ({ id: x.p.id, text: x.name, sub: `${x.n.worlds} 条世界线 · ${x.n.people} 人`, pos: x.pos, dy: 26, rank: 100 - k, hue: x.h, hide: !!g, big: k === 0 }));
      scene.labels = labels;
    },
    step(d) { const i = list.findIndex((x) => x.p.id === on), g = list[(i + d + list.length) % list.length]; if (g) host.pick({ table: 'projects', id: g.p.id }); },
    drop() { shapes.forEach((s) => s.drop()); gl.deleteProgram(prog.p); },
    probe: () => ({ kind: 'home', count: list.length, on, spots: list.map((x) => ({ id: x.p.id, ...st.project(x.pos) })) }),
  };
  let labels: NonNullable<Scene['labels']> = [];
  scene.focus(null);
  if (id && list.some((x) => x.p.id === id)) { const g = list.find((x) => x.p.id === id)!; cam.at = g.pos; cam.dist = g.size * 1.4; }
  return scene;
}
