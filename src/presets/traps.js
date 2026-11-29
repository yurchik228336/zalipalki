import { TAU, DEG, collideArc, containInCircle, clampSpeed } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';

export default {
  id: 'traps',
  title: 'Ловушки-размножители',
  desc: 'Две ловушки на общей оси крутятся навстречу; зажатый между ними шарик размножается.',
  params: [
    { key: 'count', label: 'Шариков в начале', type: 'range', min: 1, max: 10, step: 1, def: 1, rand: [1, 3] },
    { key: 'interval', label: 'Время до размножения', type: 'range', min: 0.1, max: 3, step: 0.1, def: 0.8, unit: 'с', rand: [0.4, 1.4] },
    { key: 'limit', label: 'Лимит шариков', type: 'range', min: 50, max: 1500, step: 10, def: 700, rand: [300, 1000] },
    { key: 'gap', label: 'Проход ловушки', type: 'range', min: 30, max: 160, step: 1, def: 70, unit: '°', rand: [45, 110] },
    { key: 'colors', label: 'Цвета шариков', type: 'select', def: 'rainbow', options: [['rainbow', 'Радуга'], ['mono', 'Один цвет'], ['duo', 'По ловушкам']] },
    { key: 'radius', label: 'Радиус арены', type: 'range', min: 250, max: 520, step: 1, def: 420, rand: [360, 480] },
    { key: 'trapSize', label: 'Размер ловушек', type: 'range', min: 0.3, max: 0.5, step: 0.01, def: 0.42 },
    { key: 'spin', label: 'Скорость ловушек', type: 'range', min: 10, max: 300, step: 1, def: 90, unit: '°/с', rand: [40, 180] },
    { key: 'gravity', label: 'Гравитация', type: 'range', min: 0, max: 2000, step: 10, def: 700, rand: [300, 1200] },
    { key: 'ballR', label: 'Размер шариков', type: 'range', min: 3, max: 20, step: 1, def: 7, rand: [5, 10] },
    { key: 'speed', label: 'Мин. скорость', type: 'range', min: 100, max: 1200, step: 10, def: 420 },
    { key: 'thick', label: 'Толщина линий', type: 'range', min: 2, max: 16, step: 1, def: 7 },
    { key: 'lineColor', label: 'Цвет ловушек', type: 'color', def: '#e6f0b8' },
    { key: 'ballColor', label: 'Цвет шариков', type: 'color', def: '#33e6a0' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const A = p.radius, tr = A * p.trapSize, half = p.thick / 2;
    const gap = Math.max(p.gap * DEG, (p.ballR * 3 + p.thick) / tr);
    const omega = p.spin * DEG;
    const traps = [{ x: cx - tr, y: cy, dir: 1, base: 0, col: '#ff4fa3' }, { x: cx + tr, y: cy, dir: -1, base: Math.PI, col: '#3ec9ff' }];
    const balls = [];
    let t = 0, created = 0, doneT = -1, flash = [0, 0];
    const mk = (x, y, vx, vy, hue, side) => {
      balls.push({ x, y, vx, vy, r: p.ballR, inT: 0, hue, side });
      created++;
    };
    for (let i = 0; i < p.count; i++) {
      const a = rng() * TAU, s = rng.range(300, 600);
      mk(traps[0].x + rng.range(-20, 20), traps[0].y + rng.range(-20, 20), Math.cos(a) * s, Math.sin(a) * s, rng() * 360, 0);
    }
    const color = (b) => (p.colors === 'mono' ? p.ballColor : p.colors === 'duo' ? traps[b.side].col : hslToHex(b.hue, 95, 60));
    return {
      get finished() { return doneT >= 0 && t - doneT > 2.5; },
      step(h) {
        t += h;
        flash[0] = Math.max(0, flash[0] - h * 4); flash[1] = Math.max(0, flash[1] - h * 4);
        const n = balls.length;
        for (let i = 0; i < n; i++) {
          const b = balls[i];
          b.vy += p.gravity * h;
          b.x += b.vx * h; b.y += b.vy * h;
          let inside = -1;
          for (let k = 0; k < 2; k++) {
            const tp = traps[k];
            const gc = tp.base + tp.dir * omega * t;
            collideArc(b, tp.x, tp.y, tr, half, gc + gap / 2, TAU - gap, tp.dir * omega, 1);
            if (Math.hypot(b.x - tp.x, b.y - tp.y) < tr - half - b.r * 0.5) inside = k;
          }
          if (containInCircle(b, cx, cy, A - half, 1) > 50 && i < 40) api.sound('tick', { i: 2, v: 0.4 });
          clampSpeed(b, p.speed, 2200);
          if (inside >= 0) {
            b.inT += h;
            if (b.inT >= p.interval) {
              b.inT = 0;
              if (balls.length < p.limit) {
                const a = rng() * TAU, s = Math.hypot(b.vx, b.vy);
                mk(b.x, b.y, Math.cos(a) * s, Math.sin(a) * s, (b.hue + 25 + rng() * 20) % 360, inside);
                flash[inside] = 1;
                api.sound('clone', { i: created % 15 });
                if (balls.length < 400) fx.burst(rng, b.x, b.y, 5, { speed: 140, life: 0.4, size: 4, color: color(b), kind: 2 });
              } else if (doneT < 0) doneT = t;
            }
          } else b.inT = 0;
        }
      },
      render(g) {
        g.lineCap = 'round';
        g.lineWidth = p.thick;
        g.strokeStyle = p.lineColor;
        g.beginPath(); g.arc(cx, cy, A, 0, TAU); g.stroke();
        traps.forEach((tp, k) => {
          const gc = tp.base + tp.dir * omega * t;
          g.strokeStyle = p.lineColor;
          g.beginPath(); g.arc(tp.x, tp.y, tr, gc + gap / 2, gc + gap / 2 + TAU - gap); g.stroke();
          if (flash[k] > 0) { g.globalAlpha = flash[k]; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; }
        });
        // шарики: группируем по цвету — так быстрее
        const buckets = new Map();
        for (const b of balls) {
          const c = p.colors === 'rainbow' ? hslToHex(Math.round(b.hue / 12) * 12, 95, 60) : color(b);
          let arr = buckets.get(c);
          if (!arr) buckets.set(c, (arr = []));
          arr.push(b);
        }
        for (const [c, arr] of buckets) {
          g.fillStyle = c;
          g.beginPath();
          for (const b of arr) { g.moveTo(b.x + b.r, b.y); g.arc(b.x, b.y, b.r, 0, TAU); }
          g.fill();
        }
        if (doneT >= 0) banner(g, cx, cy - A - 70, 'МАКСИМУМ!', '#a78bfa');
      },
      stats: () => [['Шариков', balls.length], ['Лимит', p.limit]],
    };
  },
};

export function banner(g, x, y, text, color) {
  g.save();
  g.font = '900 72px Unbounded, Inter, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, x, y);
  g.fillStyle = color; g.fillText(text, x, y);
  g.restore();
}
