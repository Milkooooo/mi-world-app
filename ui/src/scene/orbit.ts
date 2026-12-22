// 绕着看的镜头：一指转、两指推近拉远、松手有惯性；选中东西时飞过去，并把它让到信息卡上面。
import { clamp } from '../motion/spring';
import { motionLevel } from '../motion/level';
import { add, cross, mulS, norm, sub, type V3 } from './gl';
import { ease, easeV, type Stage } from './stage';

export class Orbit {
  yaw: number; pitch: number; dist: number; at: V3;
  toDist: number; toAt: V3;
  /** 选中东西时转到好看的那一面；手一拖就不管它了 */
  toYaw: number | null = null; toPitch: number | null = null;
  /** 往上让多少（0…1，占半个屏幕的比例） */
  shift = 0; toShift = 0;
  private vy = 0; private vp = 0; private held = false;
  /** 没人碰的时候慢慢转 */
  drift = 0;
  /** 画面斜着放：手机是竖的，斜过来一圈圈轨道能画得更大 */
  roll = 0;
  constructor(o: { yaw?: number; pitch?: number; dist: number; at?: V3; from?: number }, public lim: { near: number; far: number; low?: number; high?: number }) {
    this.yaw = o.yaw ?? 0; this.pitch = o.pitch ?? 0.6; this.at = this.toAt = o.at || [0, 0, 0];
    this.toDist = o.dist; this.dist = motionLevel() === 'full' ? o.dist * (o.from ?? 1) : o.dist;
  }
  down() { this.held = true; this.vy = this.vp = 0; }
  up() { this.held = false; }
  pan(px: number, py: number) { const c = Math.cos(this.roll), s = Math.sin(this.roll), dx = px * c - py * s, dy = px * s + py * c; this.toYaw = this.toPitch = null; this.yaw -= dx * 0.0062; this.pitch = clamp(this.pitch + dy * 0.005, this.lim.low ?? -1.3, this.lim.high ?? 1.35); }
  fling(vx: number, vy: number) { if (motionLevel() === 'off') return; this.vy = clamp(-vx * 0.0042, -5, 5); this.vp = clamp(vy * 0.0026, -3, 3); }
  /** 返回捏过头了没有：1 推得太近，-1 拉得太远 */
  pinch(k: number): number {
    const d = this.toDist / k;
    this.toDist = clamp(d, this.lim.near, this.lim.far);
    this.dist = clamp(this.dist / k, this.lim.near * 0.9, this.lim.far * 1.1);
    return d > this.lim.far * 1.06 ? -1 : d < this.lim.near * 0.94 ? 1 : 0;
  }
  step(dt: number, k = 3.6) {
    if (!this.held) {
      this.yaw += (this.vy + (motionLevel() === 'full' ? this.drift : 0)) * dt;
      this.pitch = clamp(this.pitch + this.vp * dt, this.lim.low ?? -1.3, this.lim.high ?? 1.35);
      const f = Math.exp(-dt * 2.6); this.vy *= f; this.vp *= f;
    }
    if (this.toYaw !== null) { const turn = Math.PI * 2; this.yaw = ease(this.yaw, this.toYaw + Math.round((this.yaw - this.toYaw) / turn) * turn, dt, k * 0.8); }
    if (this.toPitch !== null) this.pitch = ease(this.pitch, this.toPitch, dt, k * 0.8);
    this.at = easeV(this.at, this.toAt, dt, k); this.dist = ease(this.dist, this.toDist, dt, k); this.shift = ease(this.shift, this.toShift, dt, k);
  }
  aim(st: Stage, fov = 0.9) {
    const c = Math.cos(this.pitch), d: V3 = [Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c];
    const f = norm(mulS(d, -1)), r = norm(cross(f, [0, 1, 0])), u0 = cross(r, f), t = Math.tan(fov / 2);
    const u = add(mulS(u0, Math.cos(this.roll)), mulS(r, Math.sin(this.roll)));
    const at = sub(this.at, mulS(u, this.shift * this.dist * t));
    st.camera(add(at, mulS(d, this.dist)), at, fov, u);
  }
}
/** 要把半径 r 的一圈都装进屏幕，镜头得退多远 */
export const fitDist = (st: Stage, r: number, fov = 0.9) => r / (Math.tan(fov / 2) * Math.min(1, st.w / st.h));
