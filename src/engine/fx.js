// Частицы: искры, осколки, конфетти. Рисуются в режиме сложения цветов — отсюда «свечение».
export class Particles {
  constructor(max = 4000) { this.max = max; this.p = []; }
  clear() { this.p.length = 0; }
  add(x, y, vx, vy, o = {}) {
    if (this.p.length >= this.max) return;
    const life = o.life ?? 1;
    this.p.push({
      x, y, vx, vy, life, max: life, size: o.size ?? 4, color: o.color ?? '#fff',
      g: o.g ?? 0, drag: o.drag ?? 0, kind: o.kind ?? 0, rot: o.rot ?? 0, vr: o.vr ?? 0,
    });
  }
  /** Радиальный взрыв частиц. */
  burst(rng, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, s = (o.speed ?? 300) * (0.3 + rng() * 0.9);
      this.add(x, y, Math.cos(a) * s + (o.vx ?? 0), Math.sin(a) * s + (o.vy ?? 0), {
        ...o, life: (o.life ?? 0.8) * (0.5 + rng() * 0.8), rot: rng() * 6.28, vr: (rng() - 0.5) * 20,
        color: typeof o.color === 'function' ? o.color(i) : o.color,
      });
    }
  }
  step(h) {
    const p = this.p;
    let j = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[i];
      q.life -= h;
      if (q.life <= 0) continue;
      q.vy += q.g * h;
      if (q.drag) { const k = Math.max(0, 1 - q.drag * h); q.vx *= k; q.vy *= k; }
      q.x += q.vx * h; q.y += q.vy * h; q.rot += q.vr * h;
      p[j++] = q;
    }
    p.length = j;
  }
  render(g) {
    if (!this.p.length) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const q of this.p) {
      const a = q.life / q.max;
      g.globalAlpha = a < 1 ? a : 1;
      if (q.kind === 1) {
        const L = q.size * 1.6, c = Math.cos(q.rot) * L, s = Math.sin(q.rot) * L;
        g.strokeStyle = q.color; g.lineWidth = Math.max(1.5, q.size * 0.55);
        g.beginPath(); g.moveTo(q.x - c, q.y - s); g.lineTo(q.x + c, q.y + s); g.stroke();
      } else if (q.kind === 2) {
        g.fillStyle = q.color;
        g.beginPath(); g.arc(q.x, q.y, q.size * (0.4 + 0.6 * a), 0, 6.283); g.fill();
      } else {
        const s = q.size * (0.5 + 0.5 * a);
        g.fillStyle = q.color; g.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
    }
    g.restore();
  }
}
