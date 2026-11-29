// Кольцо из сегментов-«кирпичиков», которые можно разбивать по одному.
import { TAU, mod, collideArc } from '../engine/physics.js';

export class SegRing {
  constructor(r, thick, n, omega, phase, hp = 1, gapPx = 6) {
    this.r = r; this.thick = thick; this.half = thick / 2;
    this.n = n; this.omega = omega; this.phase = phase;
    this.w = TAU / n;
    // визуальный/физический зазор между сегментами + скругление концов
    this.pad = Math.min(this.w * 0.3, (gapPx / 2 + this.half) / r);
    this.alive = new Uint8Array(n).fill(1);
    this.hp = new Float32Array(n).fill(hp);
    this.maxHp = hp;
    this.count = n;
    this.flash = new Float32Array(n);
  }
  rot(t) { return this.phase + this.omega * t; }
  start(j, t) { return this.rot(t) + j * this.w + this.pad; }
  get span() { return Math.max(0.001, this.w - 2 * this.pad); }
  index(angle, t) { return Math.floor(mod(angle - this.rot(t), TAU) / this.w) % this.n; }
  kill(j) { if (this.alive[j]) { this.alive[j] = 0; this.count--; } }
  /** Столкновение шарика; onHit(j, impact) вызывается при касании живого сегмента. */
  collide(b, cx, cy, t, e, solid, onHit) {
    if (!this.count) return false;
    const d = Math.hypot(b.x - cx, b.y - cy);
    if (Math.abs(d - this.r) > this.half + b.r + 2) return false;
    const j = this.index(Math.atan2(b.y - cy, b.x - cx), t);
    for (const k of [j, j - 1, j + 1]) {
      const jj = mod(k, this.n);
      if (!this.alive[jj]) continue;
      const imp = collideArc(b, cx, cy, this.r, this.half, this.start(jj, t), this.span, this.omega, e, solid);
      if (imp >= 0) { onHit(jj, imp); return true; }
    }
    return false;
  }
  step(h) { for (let j = 0; j < this.n; j++) if (this.flash[j] > 0) this.flash[j] = Math.max(0, this.flash[j] - h * 4); }
  draw(g, cx, cy, t, color, showHp = false) {
    if (!this.count) return;
    g.lineCap = 'round';
    g.lineWidth = this.thick;
    g.strokeStyle = color;
    g.beginPath();
    for (let j = 0; j < this.n; j++) {
      if (!this.alive[j]) continue;
      if (showHp && this.hp[j] < this.maxHp) continue;
      const a = this.start(j, t);
      g.moveTo(cx + Math.cos(a) * this.r, cy + Math.sin(a) * this.r);
      g.arc(cx, cy, this.r, a, a + this.span);
    }
    g.stroke();
    if (showHp) {
      for (let j = 0; j < this.n; j++) {
        if (!this.alive[j] || this.hp[j] >= this.maxHp) continue;
        const a = this.start(j, t);
        g.globalAlpha = 0.25 + 0.75 * (this.hp[j] / this.maxHp);
        g.beginPath(); g.arc(cx, cy, this.r, a, a + this.span); g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = '#fff';
    for (let j = 0; j < this.n; j++) {
      if (!this.alive[j] || this.flash[j] <= 0) continue;
      const a = this.start(j, t);
      g.globalAlpha = this.flash[j];
      g.beginPath(); g.arc(cx, cy, this.r, a, a + this.span); g.stroke();
    }
    g.globalAlpha = 1;
  }
  midPoint(j, t, cx, cy) {
    const a = this.start(j, t) + this.span / 2;
    return [cx + Math.cos(a) * this.r, cy + Math.sin(a) * this.r, a];
  }
}
