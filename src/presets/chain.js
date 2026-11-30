import { TAU, DEG, collideArc, collideAll, clampSpeed } from '../engine/physics.js';
import { palette, PALETTE_OPTIONS } from '../engine/color.js';
import { banner } from './traps.js';

export default {
  id: 'chain',
  cat: 'multiply',
  isNew: true,
  title: 'Цепная реакция',
  desc: 'Каждый шарик, выбравшийся из вращающегося круга, превращается в два новых в центре. Сколько их станет?',
  params: [
    { key: 'R', label: 'Радиус круга', type: 'range', min: 200, max: 500, step: 1, def: 400, rand: [320, 470] },
    { key: 'gap', label: 'Размер щели', type: 'range', min: 10, max: 120, step: 1, def: 40, unit: '°', rand: [25, 70] },
    { key: 'spin', label: 'Скорость вращения', type: 'range', min: 0, max: 300, step: 1, def: 70, unit: '°/с', rand: [30, 160] },
    { key: 'spawn', label: 'Новых за побег', type: 'range', min: 1, max: 4, step: 1, def: 2 },
    { key: 'limit', label: 'Лимит шариков', type: 'range', min: 20, max: 800, step: 10, def: 300, rand: [150, 500] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 0, max: 2500, step: 10, def: 900, rand: [400, 1500] },
    { key: 'ballR', label: 'Размер шариков', type: 'range', min: 4, max: 24, step: 1, def: 10, rand: [6, 14] },
    { key: 'collide', label: 'Шарики толкаются', type: 'toggle', def: true },
    { key: 'palette', label: 'Цвета', type: 'select', def: 'neon', options: PALETTE_OPTIONS },
    { key: 'thick', label: 'Толщина круга', type: 'range', min: 3, max: 24, step: 1, def: 10 },
    { key: 'ringColor', label: 'Цвет круга', type: 'color', def: '#ffffff' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const R = p.R, half = p.thick / 2, omega = p.spin * DEG;
    const gap = Math.max(p.gap * DEG, (p.ballR * 2.6 + p.thick) / R);
    const balls = [], out = [];
    let t = 0, made = 0, escapes = 0, doneT = -1, flash = 0;
    const add = () => {
      const a = rng() * TAU, s = rng.range(250, 550);
      balls.push({ x: cx + rng.range(-10, 10), y: cy + rng.range(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: p.ballR, c: palette(p.palette, made * 0.0618) });
      made++;
    };
    add();
    return {
      get finished() { return doneT >= 0 && t - doneT > 2.5; },
      step(h) {
        t += h;
        flash = Math.max(0, flash - h * 3);
        const gc = -Math.PI / 2 + omega * t;
        const sub = 2, hh = h / sub;
        for (let s = 0; s < sub; s++) {
          for (const b of balls) {
            b.vy += p.gravity * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            const imp = collideArc(b, cx, cy, R, half, gc + gap / 2, TAU - gap, omega, 1);
            if (imp > 100 && balls.length < 30) api.sound('bounce', { v: Math.min(1, imp / 1500) });
            clampSpeed(b, 250, 2200);
          }
          if (p.collide) collideAll(balls, p.ballR, 0.95);
        }
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          if (Math.hypot(b.x - cx, b.y - cy) > R + half + b.r + 2) {
            balls.splice(i, 1); out.push(b); escapes++; flash = 1;
            fx.burst(rng, b.x, b.y, 10, { speed: 250, life: 0.5, size: 5, color: b.c, kind: 2 });
            api.sound('clone', { i: escapes % 12 });
            if (doneT < 0) for (let k = 0; k < p.spawn; k++) { if (balls.length < p.limit) add(); }
            if (balls.length >= p.limit && doneT < 0) doneT = t;
          }
        }
        for (let i = out.length - 1; i >= 0; i--) {
          const b = out[i];
          b.vy += p.gravity * h + 300 * h; b.x += b.vx * h; b.y += b.vy * h;
          if (b.y > 2050 || b.x < -60 || b.x > 1140) out.splice(i, 1);
        }
        if (!balls.length && doneT < 0) add();
      },
      render(g) {
        const gc = -Math.PI / 2 + omega * t;
        g.lineCap = 'round'; g.lineWidth = p.thick * (1 + flash * 0.4);
        g.strokeStyle = p.ringColor;
        g.beginPath(); g.arc(cx, cy, R, gc + gap / 2, gc + TAU - gap / 2); g.stroke();
        for (const b of out) { g.globalAlpha = 0.45; g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
        g.globalAlpha = 1;
        for (const b of balls) { g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); }
        if (doneT >= 0) banner(g, cx, cy - R - 70, 'ПЕРЕПОЛНЕНИЕ!', '#ff4fa3');
      },
      stats: () => [['Шариков', balls.length], ['Побегов', escapes]],
    };
  },
};
