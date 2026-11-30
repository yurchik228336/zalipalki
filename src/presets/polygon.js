import { TAU, DEG, collideRotSegment, clampSpeed } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';
import { banner } from './traps.js';

export default {
  id: 'polygon',
  cat: 'rings',
  isNew: true,
  title: 'Растущий шарик',
  desc: 'Шарик бьётся во вращающемся многоугольнике и растёт с каждым ударом, пока не заполнит всё. Каждый удар — нота выше.',
  params: [
    { key: 'sides', label: 'Углов', type: 'range', min: 3, max: 10, step: 1, def: 6, rand: [3, 8] },
    { key: 'size', label: 'Размер фигуры', type: 'range', min: 200, max: 500, step: 1, def: 430, rand: [360, 480] },
    { key: 'spin', label: 'Скорость вращения', type: 'range', min: 0, max: 240, step: 1, def: 45, unit: '°/с', rand: [15, 120] },
    { key: 'ballR', label: 'Стартовый размер', type: 'range', min: 5, max: 60, step: 1, def: 14, rand: [8, 24] },
    { key: 'grow', label: 'Рост за удар', type: 'range', min: 0, max: 15, step: 0.5, def: 3, unit: 'px', rand: [1.5, 4] },
    { key: 'balls', label: 'Шариков', type: 'range', min: 1, max: 4, step: 1, def: 1, rand: [1, 2] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 0, max: 2500, step: 10, def: 1100, rand: [500, 1800] },
    { key: 'bounce', label: 'Упругость', type: 'range', min: 0.9, max: 1.1, step: 0.01, def: 1.0 },
    { key: 'fill', label: 'Лопнуть при заполнении', type: 'range', min: 0.4, max: 0.95, step: 0.01, def: 0.85, unit: '×' },
    { key: 'hue', label: 'Оттенок', type: 'range', min: 0, max: 360, step: 1, def: 190, unit: '°' },
    { key: 'rainbow', label: 'Менять цвет при ударе', type: 'toggle', def: true },
    { key: 'trail', label: 'След', type: 'toggle', def: true },
    { key: 'thick', label: 'Толщина стенок', type: 'range', min: 3, max: 24, step: 1, def: 10 },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const n = Math.round(p.sides), R = p.size, omega = p.spin * DEG * (rng() < 0.5 ? 1 : -1);
    const apothem = R * Math.cos(Math.PI / n);
    const balls = [];
    for (let i = 0; i < p.balls; i++) {
      const a = rng() * TAU, s = rng.range(400, 700);
      balls.push({ x: cx + (i - (p.balls - 1) / 2) * 80, y: cy - R * 0.2, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: p.ballR, hue: p.hue + i * 90, trail: [], sq: 0 });
    }
    let t = 0, hits = 0, popped = -1, edgeFlash = new Float32Array(n), lastHue = p.hue;
    const verts = () => {
      const a0 = -Math.PI / 2 + omega * t, v = [];
      for (let k = 0; k < n; k++) v.push([cx + Math.cos(a0 + (k * TAU) / n) * R, cy + Math.sin(a0 + (k * TAU) / n) * R]);
      return v;
    };
    return {
      get finished() { return popped >= 0 && t - popped > 1.8; },
      step(h) {
        t += h;
        for (let k = 0; k < n; k++) edgeFlash[k] = Math.max(0, edgeFlash[k] - h * 4);
        if (popped >= 0) return;
        const v = verts();
        for (const b of balls) {
          b.sq = Math.max(0, b.sq - h * 6);
          const sub = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * h) / 4));
          const hh = h / sub;
          for (let s = 0; s < sub; s++) {
            b.vy += p.gravity * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            for (let k = 0; k < n; k++) {
              const A = v[k], B = v[(k + 1) % n];
              const imp = collideRotSegment(b, A[0], A[1], B[0], B[1], p.thick / 2, cx, cy, omega, p.bounce);
              if (imp > 60) {
                hits++; edgeFlash[k] = 1; b.sq = 1;
                b.r = Math.min(apothem, b.r + p.grow);
                if (p.rainbow) b.hue = (b.hue + 37) % 360;
                lastHue = b.hue;
                api.sound('note', { i: hits, v: Math.min(1, imp / 1200) });
                fx.burst(rng, b.x - (b.x - (A[0] + B[0]) / 2) * 0, b.y, 8, { speed: 200, life: 0.45, size: 5, color: hslToHex(b.hue, 95, 62), kind: 2 });
                clampSpeed(b, 420, 2600);
              }
            }
            // страховка от вылета
            if (Math.hypot(b.x - cx, b.y - cy) > R) { b.x = cx; b.y = cy; }
          }
          if (p.trail) { b.trail.push(b.x, b.y); if (b.trail.length > 40) b.trail.splice(0, 2); }
          if (b.r >= apothem * p.fill) {
            popped = t;
            api.sound('boom'); api.shake(22);
            fx.burst(rng, b.x, b.y, 260, { speed: 900, life: 1.6, size: 8, color: (i) => hslToHex(b.hue + i * 3, 95, 62), kind: 2, drag: 1.2 });
          }
        }
      },
      render(g) {
        const v = verts();
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.lineWidth = p.thick;
        g.strokeStyle = hslToHex(lastHue, 90, 65);
        g.beginPath(); v.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
        g.strokeStyle = '#fff';
        for (let k = 0; k < n; k++) {
          if (edgeFlash[k] <= 0) continue;
          g.globalAlpha = edgeFlash[k];
          g.beginPath(); g.moveTo(...v[k]); g.lineTo(...v[(k + 1) % n]); g.stroke();
        }
        g.globalAlpha = 1;
        if (popped >= 0) { banner(g, cx, cy, 'БАХ!', hslToHex(lastHue, 95, 62)); return; }
        for (const b of balls) {
          const c = hslToHex(b.hue, 95, 60);
          if (p.trail && b.trail.length > 4) {
            g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = c;
            const m = b.trail.length / 2;
            for (let k = 1; k < m; k++) {
              g.globalAlpha = (k / m) * 0.5; g.lineWidth = b.r * 2 * (k / m);
              g.beginPath(); g.moveTo(b.trail[k * 2 - 2], b.trail[k * 2 - 1]); g.lineTo(b.trail[k * 2], b.trail[k * 2 + 1]); g.stroke();
            }
            g.restore();
          }
          g.fillStyle = c;
          g.beginPath(); g.arc(b.x, b.y, b.r * (1 + b.sq * 0.08), 0, TAU); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(2, b.r * 0.08);
          g.stroke();
          if (b.r > 30) {
            g.fillStyle = '#111';
            g.font = `900 ${Math.round(b.r * 0.55)}px Inter, system-ui, sans-serif`;
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(String(hits), b.x, b.y + 2);
          }
        }
      },
      stats: () => [['Ударов', hits], ['Заполнено', Math.round((Math.max(...balls.map((b) => b.r)) / (apothem * p.fill)) * 100) + '%']],
    };
  },
};
