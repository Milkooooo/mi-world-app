// 三维星球：在一张朝着镜头的方片上用公式算出球面，六种地貌都是现算的，近看也不糊。
import type { World } from '../data/types';
import { WORLD_HUE } from '../lib/graph';
import { worldGroupKey } from '../lib/lookup';
import { hueOf } from '../components/Monogram';
import { hsl, makeMesh, makeProg, NOISE, type V3 } from './gl';
import type { Stage } from './stage';

export type Look = { type: number; ring: boolean; h: number; s: number; tip: number; seed: number };
const KIND: Record<string, [number, boolean]> = { 正史主干: [0, false], 正史前史与前传: [1, false], 正史番外与小插曲: [2, false], IF与成人IF: [3, true], 平行世界与特别篇: [4, false], 独立AU与变体: [3, false], 历史稿件与旧设定: [5, false], 待考古与未归类: [5, false] };
/** 和档案里的小星球同一套：哪类世界就是哪种星球，颜色也一样 */
export function lookOf(w: World): Look {
  const g = worldGroupKey(w), [type, ring] = KIND[g] || [5, false], [hue, sat] = WORLD_HUE[g] || [230, 20], n = hueOf(String(w.id));
  return { type, ring, h: (hue + (n % 25) - 12 + 360) % 360, s: sat / 100, tip: ((n % 40) - 26) * Math.PI / 180, seed: (n % 97) + 0.5 };
}

export function makePlanets(st: Stage) {
  const gl = st.gl;
  const ball = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO;uniform float uR;out vec2 p;void main(){p=a*1.03;vec4 v=uV*vec4(uO,1.);v.xy+=p*uR;gl_Position=uP*v;}`,
    NOISE + `in vec2 p;uniform vec3 uC,uD,uE,uL,uX,uY,uZ;uniform float uSpin,uTip,uSeed,uA,uSoft,uTime;uniform int uT;out vec4 o;
void main(){float r2=dot(p,p),r=sqrt(r2);float cov=smoothstep(1.,1.-uSoft,r);if(cov<=0.)discard;
vec3 n=vec3(p,sqrt(max(0.,1.-r2)));vec3 w=uX*n.x+uY*n.y+uZ*n.z;
float ct=cos(uTip),s1=sin(uTip);vec3 q=vec3(w.x*ct+w.y*s1,-w.x*s1+w.y*ct,w.z);float cs=cos(uSpin),ss=sin(uSpin);q=vec3(q.x*cs+q.z*ss,q.y,-q.x*ss+q.z*cs);vec3 k=q+uSeed;vec3 c;float em=0.,city=0.;
if(uT==0){float a=fbm(k*2.2+uTime*.03,4);float b=fbm(k*3.4+a*3.2-uTime*.05,4);float v=1.-abs(fbm(k*5.+b*2.,3)-.5)*4.;c=mix(uD,uC,smoothstep(.28,.62,b));c=mix(c,vec3(1.,.97,.88),smoothstep(.62,.95,v)*.75);float limb=pow(1.-n.z,2.2);c=c*(1.15-.25*limb)+uC*limb*.9;o=vec4(c*cov*uA,cov*uA);return;}
if(uT==1){float a=fbm(k*2.6,5);float b=vn(k*5.2),d2=vn(k*9.5+4.);c=mix(uD*.45,uC,a*1.2);c*=1.-.42*smoothstep(.6,.74,b)+.3*smoothstep(.54,.6,b)*smoothstep(.66,.6,b);c*=1.-.3*smoothstep(.62,.76,d2);c*=.74+.55*vn(k*19.);}
else if(uT==2){float a=fbm(k*2.1,5);float land=smoothstep(.49,.53,a);c=mix(mix(uD*.35,uD*.75,smoothstep(.3,.5,a)),mix(uC,uE,smoothstep(.55,.72,a)),land);c=mix(c,vec3(.94,.97,1.),smoothstep(.84,.91,abs(q.y)+(a-.5)*.5));float cw=fbm(k*1.8+uTime*.01,3);float cl=smoothstep(.5,.72,fbm(vec3(k.x*2.6+cw*2.4+uTime*.02,k.y*5.2+cw,k.z*2.6),5));c=mix(c,vec3(1.),cl*.85);city=smoothstep(.6,.78,vn(k*17.))*smoothstep(.45,.7,vn(k*44.))*land*(1.-cl);}
else if(uT==3){float wv=fbm(vec3(k.x*1.5,k.y*2.,k.z*1.5),3)-.5;float b=sin((q.y*6.5+wv*2.1)*3.14159);c=mix(uD,uC,b*.5+.5);c=mix(c,uE,smoothstep(.55,.95,vn(vec3(k.x*3.,k.y*17.,k.z*3.)))*.6);vec2 e=vec2(atan(q.x,q.z)-.6,(q.y+.32)*2.6);float sp=length(e*vec2(1.,1.3));c=mix(c,uE*1.15,smoothstep(.34,.18,sp)*.8);}
else if(uT==4){float a=abs(fbm(k*2.6,4)-.5),b=abs(vn(k*6.5)-.5);c=mix(uC,vec3(.95,.99,1.),fbm(k*2.,3)*.8);float cr=smoothstep(.035,.0,a)+smoothstep(.02,0.,b)*.5;c=mix(c,uD*.55,min(1.,cr)*.75);em=smoothstep(.02,.0,a)*.35;}
else{float a=fbm(vec3(k.x*2.,k.y*3.6,k.z*2.),5);c=mix(uD*.35,uC*.95,a*1.1);}
float df=dot(n,uL),li=smoothstep(-.18,.95,df);float rim=pow(1.-n.z,3.2);
c=c*(.15+1.08*li)+uC*em*(1.-li)+uE*rim*(.18+.95*smoothstep(-.35,.6,df));c+=vec3(1.,.78,.42)*city*1.5*smoothstep(.12,-.2,df);c+=mix(uE,vec3(1.),.25)*pow(rim,2.)*smoothstep(-.5,.9,df)*.8;vec3 hf=normalize(uL+vec3(0,0,1));c+=pow(max(0.,dot(n,hf)),40.)*(uT==2||uT==4?.35:.08);
o=vec4(c*cov*uA,cov*uA);}`);
  const segs = 96, R = new Float32Array((segs + 1) * 4);
  for (let i = 0; i <= segs; i++) R.set([i / segs, 0, i / segs, 1], i * 4);
  const rim = makeMesh(gl, [{ data: R, layout: [[0, 2]] }]);
  const ring = makeProg(gl, `layout(location=0) in vec2 a;uniform mat4 uV,uP;uniform vec3 uO,uX,uY;uniform float uR0,uR1;out vec2 t;void main(){float g=a.x*6.2831853;float r=mix(uR0,uR1,a.y);t=a;gl_Position=uP*uV*vec4(uO+(uX*cos(g)+uY*sin(g))*r,1.);}`,
    NOISE + `in vec2 t;uniform vec3 uC;uniform float uA,uSeed;out vec4 o;void main(){float b=vn(vec3(t.y*22.,uSeed,1.))*.7+vn(vec3(t.y*60.,uSeed,5.))*.4;float a=smoothstep(0.,.08,t.y)*smoothstep(1.,.9,t.y)*b*(1.-.85*smoothstep(.03,.0,abs(t.y-.62)-.015));o=vec4(uC*a*1.1,a*.55)*uA;}`);

  return {
    /** 实心的球（先画，写深度） */
    ball(p: V3, r: number, k: Look, light: V3, a = 1, spin = st.time * 0.12) {
      const lit = k.type === 0 ? 0.62 : 0.6, px = r / st.perPx(Math.max(0.1, st.project(p).z)) ;
      // 太阳光方向换到镜头坐标
      const l: V3 = [light[0] - p[0], light[1] - p[1], light[2] - p[2]], m = Math.hypot(...l) || 1, V = st.V;
      const L: V3 = [(V[0] * l[0] + V[4] * l[1] + V[8] * l[2]) / m, (V[1] * l[0] + V[5] * l[1] + V[9] * l[2]) / m, (V[2] * l[0] + V[6] * l[1] + V[10] * l[2]) / m];
      const c = hsl(k.h, k.s, lit), d = k.type === 0 ? hsl((k.h + 340) % 360, Math.min(1, k.s + 0.15), 0.44) : hsl((k.h + 28) % 360, k.s * 0.85, 0.36), e = k.type === 2 ? hsl((k.h + 300) % 360, k.s * 0.6, 0.68) : hsl((k.h + 335) % 360, Math.min(1, k.s + 0.1), 0.78);
      ball.use().m4('uV', st.V).m4('uP', st.P).v3('uO', p).f('uR', r).v3('uC', c).v3('uD', d).v3('uE', e).v3('uL', L)
        .v3('uX', st.R).v3('uY', st.U).v3('uZ', [-st.F[0], -st.F[1], -st.F[2]]).f('uSpin', spin + k.seed).f('uTip', k.tip).f('uSeed', k.seed).f('uA', a * st.fade).f('uSoft', Math.min(0.5, 2 / Math.max(2, px))).f('uTime', st.time).i('uT', k.type);
      gl.bindVertexArray(st.ink.quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    ring(p: V3, r: number, k: Look, a = 1) {
      const c = Math.cos(k.tip + 0.35), s = Math.sin(k.tip + 0.35);
      ring.use().m4('uV', st.V).m4('uP', st.P).v3('uO', p).v3('uX', [c, s, 0]).v3('uY', [-s * 0.3, c * 0.3, 0.95]).f('uR0', r * 1.35).f('uR1', r * 2.25).v3('uC', hsl(k.h, k.s * 0.8, 0.76)).f('uSeed', k.seed).f('uA', a * st.fade);
      gl.bindVertexArray(rim.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (segs + 1) * 2);
    },
    drop() { rim.drop(); gl.deleteProgram(ball.p); gl.deleteProgram(ring.p); },
  };
}
