import { TAU, collideSegment, collideAll, clampSpeed } from '../engine/physics.js';
import { hslToHex } from '../engine/color.js';

export default {
  id: 'shaft',
  title: 'Шахта с шипами',
  desc: 'Фигуры плавают между шипами, вылет через выход — две новые сверху.',
  params: [
    { key: 'spikes', label: 'Количество шипов', type: 'range', min: 3, max: 16, step: 1, def: 8, rand: [5, 12] },
    { key: 'width', label: 'Ширина', type: 'range', min: 360, max: 1000, step: 1, def: 600, rand: [480, 800] },
    { key: 'len', label: 'Длина шипов', type: 'range', min: 20, max: 200, step: 1, def: 80, rand: [40, 130] },
    { key: 'shape', label: 'Форма', type: 'select', def: 'triangle', options: [['triangle', 'Треугольник'], ['square', 'Квадрат'], ['circle', 'Круг'], ['star', 'Звезда'], ['mix', 'Микс']] },
    { key: 'start', label: 'Фигур в начале', type: 'range', min: 1, max: 20, step: 1, def: 3, rand: [1, 6] },
    { key: 'size', label: 'Размер фигур', type: 'range', min: 8, max: 50, step: 1, def: 18, rand: [12, 28] },
    { key: 'speed', label: 'Скорость фигур', type: 'range', min: 100, max: 1500, step: 10, def: 420, rand: [250, 800] },
    { key: 'fall', label: 'Скорость падения', type: 'range', min: 0, max: 1500, step: 10, def: 260, rand: [100, 600] },
    { key: 'exitW', label: 'Ширина выхода', type: 'range', min: 40, max: 300, step: 1, def: 110, rand: [70, 170] },
    { key: 'limit', label: 'Лимит фигур', type: 'range', min: 10, max: 400, step: 1, def: 160, rand: [80, 250] },
    { key: 'height', label: 'Высота шахты', type: 'range', min: 600, max: 1300, step: 10, def: 1060 },
    { key: 'rainbow', label: 'Разноцветные фигуры', type: 'toggle', def: true },
    { key: 'wallColor', label: 'Цвет стен', type: 'color', def: '#e9f5b0' },
    { key: 'shapeColor', label: 'Цвет фигур', type: 'color', def: '#ffffff' },
    { key: 'exitColor', label: 'Цвет выхода', type: 'color', def: '#22e06b' },
  ],
  create(p, api) {
    const { cx, cy, rng, fx } = api;
    const w = p.width, xl = cx - w / 2, xr = cx + w / 2;
    const top = cy - p.height / 2, bottom = cy + p.height / 2;
    const spikeBottom = bottom - Math.min(260, p.height * 0.25);
    const len = Math.min(p.len, w * 0.32);
    const exitW = Math.min(p.exitW, w * 0.6);
    const n = Math.round(p.spikes), step = (spikeBottom - top) / n;
    const left = [[xl, top]];
    for (let i = 0; i < n; i++) { left.push([xl + len, top + step * (i + 0.5)]); left.push([xl, top + step * (i + 1)]); }
    left.push([cx - exitW / 2, bottom]);
    const right = left.map(([x, y]) => [2 * cx - x, y]);
    const segs = [];
    for (const poly of [left, right]) for (let i = 0; i < poly.length - 1; i++) segs.push([...poly[i], ...poly[i + 1]]);
    segs.push([xl, top, xr, top]);
    const shapes = ['triangle', 'square', 'circle', 'star'];
    const items = [];
    let t = 0, exits = 0, exitFlash = 0, hue = rng() * 360;
    const spawn = () => {
      const a = rng.range(0.2, Math.PI - 0.2);
      items.push({
        x: rng.range(xl + len + p.size * 1.5, xr - len - p.size * 1.5), y: top + p.size + 8 + rng() * 30,
        vx: Math.cos(a) * p.speed, vy: Math.sin(a) * p.speed * 0.5, r: p.size,
        rot: rng() * TAU, vr: rng.range(-4, 4), hue: (hue += 23) % 360,
        shape: p.shape === 'mix' ? rng.pick(shapes) : p.shape, hit: 0,
      });
    };
    for (let i = 0; i < p.start; i++) spawn();
    return {
      finished: false,
      step(h) {
        t += h;
        exitFlash = Math.max(0, exitFlash - h * 3);
        let maxV = 0;
        for (const b of items) maxV = Math.max(maxV, Math.abs(b.vx) + Math.abs(b.vy));
        const sub = Math.min(8, Math.max(2, Math.ceil((maxV * h) / (p.size * 0.7)))), hh = h / sub;
        for (let s = 0; s < sub; s++) {
          for (const b of items) {
            b.vy += p.fall * hh;
            b.x += b.vx * hh; b.y += b.vy * hh;
            b.rot += b.vr * hh;
            b.hit = Math.max(0, b.hit - hh * 4);
            for (const sg of segs) {
              const imp = collideSegment(b, sg[0], sg[1], sg[2], sg[3], 3, 1);
              if (imp > 80) {
                b.hit = 1; b.vr = rng.range(-8, 8);
                if (items.length < 60) api.sound('tick', { i: Math.floor(b.hue / 40), v: 0.5 });
                if (items.length < 120) fx.burst(rng, b.x, b.y, 3, { speed: 150, life: 0.3, size: 4, color: p.wallColor });
              }
            }
            clampSpeed(b, p.speed * 0.7, p.speed * 2.2 + p.fall);
          }
          collideAll(items, p.size, 0.95);
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const b = items[i];
          if (b.y > bottom + b.r * 2 || b.y < top - 400 || b.x < xl - 200 || b.x > xr + 200) {
            items.splice(i, 1);
            exits++; exitFlash = 1;
            api.sound('exit');
            fx.burst(rng, b.x, bottom + 10, 14, { speed: 260, life: 0.6, size: 5, color: p.exitColor, g: 600 });
            const k = items.length + 2 <= p.limit ? 2 : items.length + 1 <= p.limit ? 1 : 0;
            for (let j = 0; j < Math.max(1, k); j++) spawn();
          }
        }
        if (!items.length) spawn();
      },
      render(g) {
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.strokeStyle = p.wallColor; g.lineWidth = 6;
        for (const poly of [left, right]) {
          g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
        }
        g.beginPath(); g.moveTo(xl, top); g.lineTo(xr, top); g.stroke();
        g.strokeStyle = p.exitColor; g.lineWidth = 12 + exitFlash * 10;
        g.beginPath(); g.moveTo(cx - exitW / 2 + 8, bottom + 14); g.lineTo(cx + exitW / 2 - 8, bottom + 14); g.stroke();
        for (const b of items) {
          const c = p.rainbow ? hslToHex(b.hue, 95, 62) : p.shapeColor;
          g.save();
          g.translate(b.x, b.y); g.rotate(b.rot);
          g.strokeStyle = b.hit > 0 ? '#fff' : c; g.lineWidth = 4;
          g.fillStyle = c; g.globalAlpha = 1;
          drawShape(g, b.shape, b.r);
          g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.stroke();
          g.restore();
        }
      },
      stats: () => [['Фигур', items.length], ['Вылетов', exits]],
    };
  },
};

export function drawShape(g, shape, r) {
  g.beginPath();
  if (shape === 'circle') g.arc(0, 0, r * 0.9, 0, TAU);
  else if (shape === 'square') g.rect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
  else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r * 1.05, a = (i / 10) * TAU - Math.PI / 2;
      i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - Math.PI / 2;
      i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
  }
}
