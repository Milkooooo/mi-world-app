// 小弹簧：手感引擎、卡牌鉴赏、关系拉扯都用它。每帧推一步，停稳了就不再动。
export class Spring {
  v = 0;
  to: number;
  constructor(public x = 0, public k = 190, public c = 19) { this.to = x; }
  step(dt: number) {
    for (let left = Math.min(dt, 0.064); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  }
  set(x: number) { this.x = this.to = x; this.v = 0; }
  /** 差不多停下了；eps：多近算到了 */
  still(eps = 0.05) { return Math.abs(this.to - this.x) < eps && Math.abs(this.v) < eps * 12; }
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 拖过头时越拉越紧 */
export const rubber = (v: number, limit: number) => (limit * v) / (limit + Math.abs(v));
